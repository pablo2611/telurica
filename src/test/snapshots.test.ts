import { afterEach, describe, expect, it, vi } from "vitest";
import { loadSnapshot, saveSnapshot, SNAPSHOT_MAX_AGE_MS } from "@/features/seismic/snapshots";
import type { SourceReport } from "@/features/seismic/types";

function fakeRedis() {
  const store = new Map<string, string>();
  const fetch = vi.fn(async (_url: string, init: RequestInit) => {
    const [cmd, ...args] = JSON.parse(init.body as string) as string[];
    if (cmd === "SET") { store.set(args[0]!, args[1]!); return Response.json({ result: "OK" }); }
    if (cmd === "MGET") return Response.json({ result: args.map((k) => store.get(k) ?? null) });
    return Response.json({ error: "unsupported" });
  });
  vi.stubEnv("KV_REST_API_URL", "https://redis.example");
  vi.stubEnv("KV_REST_API_TOKEN", "token");
  vi.stubGlobal("fetch", fetch);
  return { store, fetch };
}

const report = (id: string, time: string): SourceReport => ({
  sourceId: "emsc", externalId: id, magnitude: 4.3, magnitudeType: "mb", latitude: 7.5, longitude: -80.1, depthKm: 10,
  occurredAtUtc: time, updatedAt: null, placeReported: "PANAMA", reviewStatus: null, author: "UPA",
  sourceUrl: `https://www.seismicportal.eu/eventdetails.html?unid=${id}`,
});

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("copias de respaldo de las agencias", () => {
  const now = Date.parse("2026-12-06T03:00:00Z");
  const start = "2026-11-29T03:00:00.000Z", end = "2026-12-06T03:00:00.000Z";

  it("guarda la respuesta de un rango en vivo y la recupera filtrada por el rango pedido", async () => {
    fakeRedis();
    await saveSnapshot("emsc", start, end, [report("a", "2026-12-06T02:36:45.000Z"), report("b", "2026-11-30T10:00:00.000Z")], now);
    const day = await loadSnapshot("emsc", "2026-12-05T03:00:00.000Z", end, now + 3600_000);
    expect(day?.reports.map((r) => r.externalId)).toEqual(["a"]);
    expect(day?.reports[0]).toEqual(report("a", "2026-12-06T02:36:45.000Z"));
    expect(day?.savedAt).toBe(now);
  });

  it("no usa una copia que no cubre el inicio del rango ni una demasiado antigua", async () => {
    fakeRedis();
    await saveSnapshot("emsc", start, end, [report("a", "2026-12-06T02:36:45.000Z")], now);
    expect(await loadSnapshot("emsc", "2026-11-01T00:00:00.000Z", end, now)).toBeNull();
    expect(await loadSnapshot("emsc", start, end, now + SNAPSHOT_MAX_AGE_MS + 1)).toBeNull();
  });

  it("no hace nada sin Redis configurado", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await saveSnapshot("emsc", start, end, [report("a", end)], now);
    expect(await loadSnapshot("emsc", start, end, now)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
