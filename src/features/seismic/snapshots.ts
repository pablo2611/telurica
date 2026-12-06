import { kv, kvConfigured } from "@/lib/kv";
import type { SourceId, SourceReport } from "./types";

/**
 * Copia de respaldo persistente (Redis) de la última respuesta válida de cada agencia.
 * La memoria de una función serverless se pierde en cada arranque; esta copia no,
 * y permite seguir mostrando el catálogo cuando una agencia cae durante horas.
 */
export const SNAPSHOT_MAX_AGE_MS = 48 * 3600_000;
const BUCKETS = [1, 7, 30, 90, 365, 400] as const;
const LIVE_END_TOLERANCE_MS = 2 * 3600_000;
const lastWrite = new Map<string, number>();

type Row = [string, number | null, string | null, number, number, number | null, number, number | null, string | null, string | null, string | null];
interface Snapshot { savedAt: number; start: number; end: number; rows: Row[] }

const key = (source: SourceId, bucket: number) => `telurica:snap:v1:${source}:${bucket}`;
const bucketFor = (spanDays: number) => BUCKETS.find((b) => b >= spanDays - 0.05) ?? null;

function sourceUrl(source: SourceId, id: string) {
  return source === "emsc" ? `https://www.seismicportal.eu/eventdetails.html?unid=${id}` : `https://earthquake.usgs.gov/earthquakes/eventpage/${id}`;
}

function toRow(r: SourceReport): Row {
  return [r.externalId, r.magnitude, r.magnitudeType, r.latitude, r.longitude, r.depthKm, Date.parse(r.occurredAtUtc), r.updatedAt ? Date.parse(r.updatedAt) : null, r.placeReported, r.reviewStatus, r.author];
}

function fromRow(source: SourceId, [id, magnitude, magnitudeType, latitude, longitude, depthKm, time, updated, place, review, author]: Row): SourceReport {
  return {
    sourceId: source, externalId: id, magnitude, magnitudeType, latitude, longitude, depthKm,
    occurredAtUtc: new Date(time).toISOString(), updatedAt: updated == null ? null : new Date(updated).toISOString(),
    placeReported: place, reviewStatus: review, author, sourceUrl: sourceUrl(source, id),
  };
}

/** Guarda la respuesta de un rango que termina ahora. Escritura espaciada para no gastar cuota. */
export async function saveSnapshot(source: SourceId, startIso: string, endIso: string, reports: SourceReport[], now = Date.now()) {
  const start = Date.parse(startIso), end = Date.parse(endIso);
  if (!kvConfigured() || now - end > LIVE_END_TOLERANCE_MS) return;
  const bucket = bucketFor((end - start) / 86400_000);
  if (!bucket) return;
  const k = key(source, bucket);
  const every = bucket <= 30 ? 5 * 60_000 : 30 * 60_000;
  if (now - (lastWrite.get(k) ?? 0) < every) return;
  lastWrite.set(k, now);
  const snap: Snapshot = { savedAt: now, start, end, rows: reports.map(toRow) };
  await kv(["SET", k, JSON.stringify(snap), "EX", Math.round(SNAPSHOT_MAX_AGE_MS / 1000)], 4000).catch(() => lastWrite.delete(k));
}

/** Busca la copia más reciente que cubra el rango pedido y devuelve solo los registros de ese rango. */
export async function loadSnapshot(source: SourceId, startIso: string, endIso: string, now = Date.now()): Promise<{ reports: SourceReport[]; savedAt: number } | null> {
  if (!kvConfigured()) return null;
  const start = Date.parse(startIso), end = Date.parse(endIso);
  const values = await kv<(string | null)[]>(["MGET", ...BUCKETS.map((b) => key(source, b))]).catch(() => null);
  if (!values) return null;
  const best = values
    .map((v) => { try { return v ? (JSON.parse(v) as Snapshot) : null; } catch { return null; } })
    .filter((s): s is Snapshot => !!s && now - s.savedAt < SNAPSHOT_MAX_AGE_MS && s.start <= start + 3600_000)
    .sort((a, b) => b.savedAt - a.savedAt)[0];
  if (!best) return null;
  const reports = best.rows.filter((r) => r[6] >= start && r[6] <= end).map((r) => fromRow(source, r));
  return { reports, savedAt: best.savedAt };
}
