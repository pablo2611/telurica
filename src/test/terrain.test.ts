import { landContextFromTags, landContextFromSamples, observationTone, TERRAIN_LEGENDS } from "@/features/terrain/visual-context";
import { GROUND_CONTEXT } from "@/features/terrain/seismic-context";
import { describe, expect, it } from "vitest";
import { terrainConclusion, slopeZoneGeoJSON, nearbySeismicity, nearestRegionalFault, pointProblem, terrainRecommendations, TERRAIN_PLACES } from "@/features/terrain/assessment";
import { decodeTerrarium, terrainGradient, tilePixel } from "@/features/terrain/elevation.client";
import type { SeismicEvent } from "@/features/seismic/types";

describe("terrain observations are not construction approvals", () => {
  it("accepts real reference locations in Panama, rejecting invalid and foreign points", () => {
    for (const place of TERRAIN_PLACES) expect(pointProblem(place), place.name).toBeNull();
    expect(pointProblem({ longitude: -84.09, latitude: 9.93 })).not.toBeNull();
    expect(pointProblem({ longitude: NaN, latitude: 8 })).not.toBeNull();
  });
  it("decodes the official Terrarium example and uses a camera-independent grid", () => {
    expect(decodeTerrarium(137, 219, 68)).toBeCloseTo(2523.265625, 5);
    expect(tilePixel({ longitude: 0, latitude: 0 })).toEqual({ x: 4096, y: 4096, px: 0, py: 0 });
  });
  it("computes a 20-percent planar gradient across a 300-metre window", () => {
    const result = terrainGradient(100, 130, 70, 100, 100);
    expect(result.slopePercent).toBeCloseTo(20);
    expect(result.slopeDegrees).toBeCloseTo(11.3099, 3);
    expect(result.sampleSpanMeters).toBe(300);
    expect(() => terrainGradient(NaN, 0, 0, 0, 0)).toThrow();
  });
  it("keeps zero observations distinct from unavailable measurements", () => {
    const point = { longitude: -79.518, latitude: 8.985 };
    const empty = nearbySeismicity(point, [], 25);
    expect(empty.count).toBe(0);
    expect(empty.maxMagnitude).toBeNull();
    expect(empty.closest).toBeNull();
    const event = { id: "test", primary: { longitude: point.longitude, latitude: point.latitude + 0.1, occurredAtUtc: "2026-11-24T12:00:00Z", magnitude: null } } as SeismicEvent;
    expect(nearbySeismicity(point, [event], 5).count).toBe(0);
    expect(nearbySeismicity(point, [event], 25).count).toBe(1);
    expect(nearbySeismicity(point, [event], 25).maxMagnitude).toBeNull();
  });
  it("reports only regional cortical proximity and always requires local studies", () => {
    expect(nearestRegionalFault({ longitude: -79.6, latitude: 9.03 })?.id).toBe("pm");
    const pending = terrainRecommendations(null);
    expect(pending[0]?.title).toContain("geotécnico");
    expect(pending).toHaveLength(4);
    expect(terrainRecommendations({ elevation: 100, slopeDegrees: 25, slopePercent: 46, sampleSpanMeters: 300, sampledAt: "2026-11-24T12:00:00Z" })[1]?.title).toContain("estabilidad");
  });
});


describe("terrain evidence conclusions", () => {
  it("does not turn missing or low slope into construction permission", () => {
    expect(terrainConclusion(null).title).toContain("insuficiente");
    expect(terrainConclusion({ elevation: 100, slopeDegrees: 2, slopePercent: 3.5, sampleSpanMeters: 300, sampledAt: "2026-12-03T12:00:00Z" }).detail).toContain("no puede concluirse");
  });
  it("prioritizes a measured steep slope without claiming instability", () => {
    expect(terrainConclusion({ elevation: 100, slopeDegrees: 25, slopePercent: 46, sampleSpanMeters: 300, sampledAt: "2026-12-03T12:00:00Z" }).title).toContain("desfavorable");
    const data = slopeZoneGeoJSON([{ longitude: -82.43, latitude: 8.77, slope: 25, elevation: 100 }]);
    expect(data.features[0]?.properties.slope).toBe(25);
    expect(data.features[0]?.properties.longitude).toBe(-82.43);
    expect(data.features[0]?.properties.latitude).toBe(8.77);
    expect(data.features[0]?.properties.elevation).toBe(100);
    const ring = data.features[0]?.geometry.coordinates[0];
    expect(ring?.[0]).toEqual(ring?.[4]);
  });
});


describe("live seismic observations do not produce safety cells", () => {
  it("keeps unknown soil and rock declarations distinct from a construction approval", () => {
    expect(GROUND_CONTEXT.unknown.detail).toContain("No se puede estimar");
    expect(GROUND_CONTEXT.rock.detail).toContain("No confirma");
    expect(TERRAIN_LEGENDS.faults.bands).toHaveLength(1);
    expect(TERRAIN_LEGENDS.faults.note).toMatch(/no delimitan/i);
  });
});

describe("visual terrain labels preserve the meaning of each measurement", () => {
  it("never labels missing map tags as rural or converts vegetation into geology", () => {
    expect(landContextFromTags([]).kind).toBe("unknown");
    expect(landContextFromTags([{ class: "rock" }]).kind).toBe("unknown");
    expect(landContextFromTags([{ class: "wood" }]).kind).toBe("vegetated");
    expect(landContextFromTags([{ class: "farmland" }]).kind).toBe("rural");
    expect(landContextFromTags([{ class: "residential" }]).kind).toBe("urban");
  });
  it("uses the same boundary values as the map and leaves missing measurements unknown", () => {
    expect(observationTone("faults", null)).toBe("unknown");
    expect(observationTone("activity", 0)).toBe("unknown");
    expect(observationTone("activity", 1)).toBe("low");
    expect(observationTone("activity", 5)).toBe("high");
    expect(observationTone("faults", 1.99)).toBe("unknown");
    expect(observationTone("faults", 2)).toBe("unknown");
    expect(observationTone("faults", 5)).toBe("unknown");
    expect(observationTone("slope", 15)).toBe("medium");
    expect(observationTone("slope", 30)).toBe("high");
    expect(TERRAIN_LEGENDS.faults.note).toMatch(/no delimitan/i);
  });
});


describe("satellite land cover fallback is dated, bounded and distinct from geotechnics", () => {
  it("labels predominant cover from exactly nine valid samples", () => {
    expect(landContextFromSamples(Array(9).fill(7)).kind).toBe("urban");
    const crops = landContextFromSamples([5, 5, 5, 5, 5, 2, 2, 11, 11]);
    expect(crops.kind).toBe("rural");
    expect(crops.sourceLabel).toContain("2025");
    expect(crops.evidence).toContain("5 de 9");
    expect(landContextFromSamples(Array(9).fill(2)).label).toBe("Cobertura arbolada");
  });
  it("does not convert mixed, cloudy or missing samples into an urban/rural certainty", () => {
    expect(landContextFromSamples([2, 2, 2, 7, 7, 7, 5, 5, 5]).kind).toBe("mixed");
    expect(landContextFromSamples([10, 2, 2, 2, 2, 2, 2, 2, 2]).kind).toBe("unknown");
    expect(landContextFromSamples([]).kind).toBe("unknown");
    expect(landContextFromSamples([NaN]).kind).toBe("unknown");
  });
});
