import { expect, it } from "vitest";
import { mergeLiveHistory } from "@/features/terrain/live-history";
import type { SiteHistoryPayload } from "@/features/terrain/site-history.functions";
import type { SeismicPayload, SeismicEvent } from "@/features/seismic/types";
const point = { latitude: 8.98, longitude: -79.51 };
const history: SiteHistoryPayload = { generatedAt: "2026-12-11T00:00:00Z", query: { since: "1960-01-01", radiusKm: 150, minMagnitude: 4.5, limit: 800, ...point, url: "https://earthquake.usgs.gov/" }, truncated: false, events: [{ id: "old", magnitude: 4.6, magnitudeType: "Mw", occurredAtUtc: "2026-12-10T12:00:00Z", ...point, depthKm: 10, place: "Panamá", url: "https://earthquake.usgs.gov/earthquakes/eventpage/old" }] };
const event = (id: string, magnitude: number | null, sourceId: "usgs" | "emsc" = "usgs", longitude = point.longitude): SeismicEvent => { const report = { sourceId, externalId: id, magnitude, magnitudeType: "Mw", latitude: point.latitude, longitude, depthKm: 12, occurredAtUtc: "2026-12-10T12:00:00Z", updatedAt: "2026-12-11T01:00:00Z", placeReported: "Panamá", reviewStatus: null, author: null, sourceUrl: "https://earthquake.usgs.gov/" }; return { id: `${sourceId}:${id}`, primary: report, reports: [report], province: "Panamá", nearestProvince: null, classification: "panama", receivedAt: "2026-12-11T01:00:00Z" }; };
const recent = (...events: SeismicEvent[]): SeismicPayload => ({ events, sources: [], generatedAt: "2026-12-11T01:00:00Z", excludedOutside: 0, range: { start: "2026-12-01T00:00:00Z", end: "2026-12-11T01:00:00Z" } });
it("updates known reports and appends newly consolidated events without mutating the historical base", () => {
 const merged = mergeLiveHistory(history, recent(event("old", 4.9), event("new", 5.1)), point)!;
 expect(merged.events).toHaveLength(2); expect(merged.events.find(e => e.id === "old")?.magnitude).toBe(4.9);
 expect(history.events[0]?.magnitude).toBe(4.6); expect(merged.generatedAt).toBe(history.generatedAt);
});
it("does not duplicate alternate-agency reports or substitute missing magnitudes", () => {
 expect(mergeLiveHistory(history, recent(event("alternate", 4.6, "emsc")), point)?.events).toHaveLength(1);
 expect(mergeLiveHistory(history, recent(event("old", null)), point)?.events[0]?.magnitude).toBe(4.6);
});
it("respects magnitude and radius, revisions below the threshold, and newer historical snapshots", () => {
 expect(mergeLiveHistory(history, recent(event("small", 3.0), event("distant", 5, "usgs", -82)), point)?.events).toHaveLength(1);
 expect(mergeLiveHistory(history, recent(event("old", 4.0)), point)?.events).toHaveLength(0);
 const older = { ...recent(event("old", 4.9)), generatedAt: "2026-12-10T23:00:00Z" };
 expect(mergeLiveHistory(history, older, point)?.events[0]?.magnitude).toBe(4.6);
 expect(mergeLiveHistory(null, recent(event("new",5)), point)).toBeNull();
});
