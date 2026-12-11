import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Historial sísmico de largo plazo alrededor de un punto (catálogo USGS ComCat desde 1960, M ≥ 4.5, 150 km).
 * Se consulta en el servidor y se comparte entre visitantes: la clave se redondea a ~5 km y dura 6 h,
 * porque el catálogo histórico cambia muy poco.
 */
export const SITE_HISTORY = { since: "1960-01-01", radiusKm: 150, minMagnitude: 4.5, limit: 800 } as const;

export interface SiteHistoryEvent {
  id: string;
  magnitude: number;
  magnitudeType: string | null;
  occurredAtUtc: string;
  latitude: number;
  longitude: number;
  depthKm: number | null;
  place: string | null;
  url: string;
}
export interface SiteHistoryPayload {
  events: SiteHistoryEvent[];
  generatedAt: string;
  query: typeof SITE_HISTORY & { latitude: number; longitude: number; url: string };
  /** true si USGS devolvió el límite de registros: el historial puede omitir sismos menores. */
  truncated: boolean;
}

const TTL_MS = 6 * 3600_000;
const TIMEOUT_MS = 20_000;
const cache = new Map<string, { at: number; promise: Promise<SiteHistoryPayload> }>();

const input = z.object({ latitude: z.number().min(5).max(11), longitude: z.number().min(-84.5).max(-76) });

interface UsgsFeature {
  id?: string;
  properties?: { mag?: number | null; magType?: string | null; time?: number | null; place?: string | null; url?: string | null; type?: string | null };
  geometry?: { coordinates?: (number | null)[] };
}

/** Carga (con caché) el historial; el chat lo usa en el servidor para calcular el mismo veredicto. */
export async function loadSiteHistory(latitude: number, longitude: number): Promise<SiteHistoryPayload> {
  const url = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&eventtype=earthquake&orderby=magnitude&limit=${SITE_HISTORY.limit}&starttime=${SITE_HISTORY.since}&minmagnitude=${SITE_HISTORY.minMagnitude}&latitude=${latitude}&longitude=${longitude}&maxradiuskm=${SITE_HISTORY.radiusKm}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/geo+json, application/json", "User-Agent": "Telurica/1.0 (+https://telurica-panama.vercel.app)" } });
    if (!res.ok) throw new Error(`USGS respondió ${res.status}`);
    const body = (await res.json()) as { features?: UsgsFeature[] };
    const events: SiteHistoryEvent[] = [];
    for (const f of body.features ?? []) {
      const p = f.properties, c = f.geometry?.coordinates;
      if (!f.id || !p || typeof p.mag !== "number" || typeof p.time !== "number" || !c) continue;
      if (p.type && p.type !== "earthquake") continue;
      const [lon, lat, depth] = c;
      if (typeof lon !== "number" || typeof lat !== "number") continue;
      events.push({
        id: f.id, magnitude: p.mag, magnitudeType: p.magType ?? null, occurredAtUtc: new Date(p.time).toISOString(),
        latitude: lat, longitude: lon, depthKm: typeof depth === "number" ? Math.max(0, depth) : null,
        place: p.place ?? null, url: p.url ?? `https://earthquake.usgs.gov/earthquakes/eventpage/${f.id}`,
      });
    }
    return { events, generatedAt: new Date().toISOString(), query: { ...SITE_HISTORY, latitude, longitude, url }, truncated: events.length >= SITE_HISTORY.limit };
  } catch (e) {
    throw new Error(ctrl.signal.aborted ? `USGS no respondió en ${TIMEOUT_MS / 1000} s` : e instanceof Error ? e.message : "No se pudo consultar el historial");
  } finally {
    clearTimeout(timer);
  }
}

export const getSiteHistory = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => input.parse(d))
  .handler(async ({ data }) => {
    // Redondeo a 0,05° (~5 km): el historial de 150 km apenas cambia y se comparte entre consultas cercanas.
    const lat = Math.round(data.latitude * 20) / 20, lon = Math.round(data.longitude * 20) / 20;
    const key = `${lat}|${lon}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL_MS) return hit.promise;
    const promise = loadSiteHistory(lat, lon);
    cache.set(key, { at: Date.now(), promise });
    if (cache.size > 200) cache.delete(cache.keys().next().value as string);
    promise.catch(() => { if (cache.get(key)?.promise === promise) cache.delete(key); });
    return promise;
  });
