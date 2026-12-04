import { describe, expect, it } from "vitest";
import { constructionEvidence, consultationBounds, consultationCircle } from "@/features/terrain/construction";
import { haversineKm } from "@/features/seismic/dedupe";
import type { SeismicEvent } from "@/features/seismic/types";
const point = { latitude: 9.03, longitude: -79.6 };
const range = { start: "2026-11-04T12:00:00Z", end: "2026-12-04T12:00:00Z" };
const event = (id: string, date: string, magnitude: number | null, offset = 0): SeismicEvent => ({ id, classification: "panama", province: "Panamá", nearestProvince: null, reports: [], receivedAt: date, primary: { sourceId: "usgs", externalId: id, magnitude, magnitudeType: "Mw", latitude: point.latitude + offset, longitude: point.longitude, depthKm: null, occurredAtUtc: date, updatedAt: date, placeReported: "Panamá", reviewStatus: null, author: null, sourceUrl: "https://earthquake.usgs.gov/" } });

describe("construction site seismic observations", () => {
  it("separates most recent, strongest and closest without counting future or out-of-radius records", () => {
    const result = constructionEvidence(point, [event("recent", "2026-12-04T11:00:00Z", 3.2), event("strong", "2026-11-30T12:00:00Z", 4.2, .1), event("outside", "2026-12-04T10:00:00Z", 6, 1), event("future", "2026-12-05T00:00:00Z", 7)], 25, range);
    expect(result.count).toBe(2); expect(result.last24h).toBe(1); expect(result.last7d).toBe(2);
    expect(result.latest?.event.id).toBe("recent"); expect(result.closest?.event.id).toBe("recent"); expect(result.strongest?.event.id).toBe("strong");
    expect(result.strongest?.event.primary.depthKm).toBeNull();
    expect(result.faults).toHaveLength(3);
    expect(result.faults[0]!.distanceKm).toBeLessThanOrEqual(result.faults[1]!.distanceKm);
  });
  it("does not turn missing magnitude into zero or absence of events", () => {
    const result = constructionEvidence(point, [event("unknown", "2026-12-04T11:00:00Z", null)], 25, range);
    expect(result.count).toBe(1); expect(result.maxMagnitude).toBeNull(); expect(result.strongest).toBeNull();
  });
  it.each([5,25,50])("draws the actual %s km consultation boundary, not a risk buffer", radius => {
    const ring = consultationCircle(point, radius).features[0]!.geometry.coordinates[0]!;
    expect(ring[0]).toEqual(ring.at(-1));
    for (const c of ring) expect(haversineKm(point.latitude, point.longitude, c[1]!, c[0]!)).toBeCloseTo(radius, 5);
    const bounds = consultationBounds(point, radius);
    expect(bounds[0][0]).toBeLessThan(point.longitude); expect(bounds[1][1]).toBeGreaterThan(point.latitude);
  });
});
