import { describe, expect, it } from "vitest";
import { cityActivity, distanceBands, distanceRingGeoJSON } from "@/features/terrain/distance-bands";
import { consultationCircle } from "@/features/terrain/construction";
import type { SeismicEvent } from "@/features/seismic/types";
const point = { latitude: 9, longitude: -79.5 };
const range = { start: "2026-11-04T12:00:00Z", end: "2026-12-04T12:00:00Z" };
function event(id: string, km: number, magnitude: number | null = 4, date = "2026-12-04T11:00:00Z"): SeismicEvent {
  const coordinates = consultationCircle(point, km).features[0]!.geometry.coordinates[0]![0]!;
  return { id, classification: "panama", province: null, nearestProvince: null, reports: [], receivedAt: date, primary: { sourceId: "usgs", externalId: id, latitude: coordinates[1]!, longitude: coordinates[0]!, magnitude, magnitudeType: "Mw", depthKm: null, occurredAtUtc: date, updatedAt: date, placeReported: null, reviewStatus: null, author: null, sourceUrl: "https://earthquake.usgs.gov/" } };
}
describe("distance-ring observations", () => {
  it("counts boundary events exactly once and excludes old, future and distant events", () => {
    const bands = distanceBands(point, 25, [event("centre", 0), event("five", 5), event("ten", 10, 5), event("twentyfive", 25, null), event("far", 26), event("old", 1, 7, "2026-10-04T00:00:00Z"), event("future", 1, 7, "2026-12-05T00:00:00Z")], range);
    expect(bands.map(b => b.count)).toEqual([2, 1, 1]);
    expect(bands.map(b => b.maxMagnitude)).toEqual([4, 5, null]);
    expect(distanceRingGeoJSON(point, bands).features.map(f => f.properties.outerKm)).toEqual([5,10,25]);
  });
  it("distinguishes unavailable, zero events and unknown magnitudes", () => {
    expect(distanceBands(point, 5, undefined, range).every(b => b.count === null)).toBe(true);
    expect(distanceBands(point, 5, [], range).map(b => b.count)).toEqual([0,0,0]);
    expect(distanceBands(point, 50, [event("unknown", 1, null)], range).map(b => b.count)).toEqual([1,0,0,0]);
  });
});
describe("comparable city observations", () => {
  it("uses one 25 km radius and excludes records outside the requested dates", () => {
    const cities = cityActivity(point, [], range, 7);
    const panama = cities.find(c => c.name === "Ciudad de Panamá")!;
    const atCity = event("city", 0); atCity.primary.latitude = panama.latitude; atCity.primary.longitude = panama.longitude;
    const older = structuredClone(atCity); older.id = "older"; older.primary.occurredAtUtc = "2026-11-15T00:00:00Z";
    const far = event("far", 100);
    const week = cityActivity(point, [atCity, older, far], range, 7).find(c => c.id === panama.id)!;
    const month = cityActivity(point, [atCity, older, far], range, 30).find(c => c.id === panama.id)!;
    expect(week.count).toBe(1); expect(month.count).toBe(2);
    expect(week.maxMagnitude).toBe(4);
    expect(cityActivity(null, undefined, range, 7).every(c => c.count === null && c.distanceKm === null)).toBe(true);
  });
  it("has unique documented centres and ten major reference localities", () => {
    const cities = cityActivity(point, [], range, 7);
    expect(cities).toHaveLength(18); expect(new Set(cities.map(c => c.id)).size).toBe(18);
    expect(cities.filter(c => c.majorReference)).toHaveLength(10);
    for (const city of cities) { expect(city.latitude).toBeGreaterThan(7); expect(city.latitude).toBeLessThan(10); expect(city.populationReference).toBeGreaterThan(0); }
  });
});
