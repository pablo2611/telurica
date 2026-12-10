import { afterEach, describe, expect, it, vi } from "vitest";
import { GROUND_SOURCE, parseRegionalMaterials } from "@/features/terrain/ground-context";
const feature = (formation = "Río Hato", id = 788) => ({ attributes: { OBJECTID: id, formacion: formation, simbolo: "QR-Aha", periodo: "Cuaternario", leyenda: "Areniscas no consolidadas", uh: "A2", desc_uh: "Unidad hidrogeológica regional" } });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.resetModules(); });
describe("official regional ground evidence", () => {
  it("keeps missing fields unknown and rejects service errors or malformed features", () => {
    expect(parseRegionalMaterials({ features: [] })).toEqual([]);
    expect(parseRegionalMaterials({ features: [{ attributes: { OBJECTID: 1, formacion: "Unidad" } }] })[0]!.materials).toBeNull();
    expect(() => parseRegionalMaterials({ error: { message: "failed" }, features: [] })).toThrow();
    expect(() => parseRegionalMaterials({ features: [{ attributes: { OBJECTID: "invalid" } }] })).toThrow();
  });
  it("queries exact points and nearby boundaries, shares in-flight work and never certifies soil", async () => {
    const fetch = vi.fn(async (url: URL) => { expect(url.origin).toBe("https://geoportal.miambiente.gob.pa"); expect(url.searchParams.get("inSR")).toBe("4326"); expect(url.searchParams.get("returnGeometry")).toBe("false"); return Response.json({ features: url.searchParams.has("distance") ? [feature(), feature("Otra unidad", 789)] : [feature()] }); });
    vi.stubGlobal("fetch", fetch);
    const { loadGroundContext } = await import("@/features/terrain/ground-context.functions");
    const point = { latitude: 8.636826, longitude: -79.715282 };
    const [a, b] = await Promise.all([loadGroundContext(point), loadGroundContext(point)]);
    expect(fetch).toHaveBeenCalledTimes(2); expect(a).toEqual(b);
    expect(a.status).toBe("available"); expect(a.source).toBe(GROUND_SOURCE);
    expect(a.nearbyUnits).toHaveLength(2); expect(a.geotechnicalVerified).toBe(false);
    await loadGroundContext({ latitude: 8.636697, longitude: -79.716532 });
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(fetch.mock.calls[2]![0].searchParams.get("geometry")).toBe("-79.716532,8.636697");
  });
  it("distinguishes no coverage, failed lookup and partial neighborhood without borrowing old data", async () => {
    const fetch = vi.fn(async (url: URL) => url.searchParams.has("distance") ? Response.json({ error: { message: "unavailable" } }) : Response.json({ features: [] }));
    vi.stubGlobal("fetch", fetch);
    const { loadGroundContext } = await import("@/features/terrain/ground-context.functions");
    const empty = await loadGroundContext({ latitude: 8.636826, longitude: -79.715282 });
    expect(empty.status).toBe("no-coverage"); expect(empty.neighborhoodComplete).toBe(false);
    fetch.mockImplementation(async () => new Response("down", { status: 503 }));
    const failed = await loadGroundContext({ latitude: 8.636697, longitude: -79.716532 });
    expect(failed.status).toBe("unavailable"); expect(failed.units).toEqual([]);
  });
});
