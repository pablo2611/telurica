import { haversineKm, isSameEvent } from "@/features/seismic/dedupe";
import type { SeismicPayload, SourceReport } from "@/features/seismic/types";
import type { TerrainPoint } from "./assessment";
import type { SiteHistoryEvent, SiteHistoryPayload } from "./site-history.functions";
const reportOf = (event: SiteHistoryEvent): SourceReport => ({ sourceId: event.id.startsWith("emsc:") ? "emsc" : "usgs", externalId: event.id.replace(/^emsc:/, ""), magnitude: event.magnitude, magnitudeType: event.magnitudeType, occurredAtUtc: event.occurredAtUtc, latitude: event.latitude, longitude: event.longitude, depthKm: event.depthKm, placeReported: event.place, sourceUrl: event.url, updatedAt: null, reviewStatus: null, author: null });
/** Complement the historical snapshot with consolidated current reports, without extra API requests. */
export function mergeLiveHistory(history: SiteHistoryPayload | null, recent: SeismicPayload | undefined, point: TerrainPoint): SiteHistoryPayload | null {
  if (!history || !recent) return history;
  const events = [...history.events];
  for (const event of recent.events) {
    const report = event.reports.find(report => report.sourceId === "usgs") ?? event.primary;
    if (report.magnitude == null) continue;
    const match = events.findIndex(old => isSameEvent(reportOf(old), report));
    if (match >= 0 && report.sourceId !== "usgs" && reportOf(events[match]!).sourceId === "usgs") continue;
    if (match >= 0 && Date.parse(recent.generatedAt) <= Date.parse(history.generatedAt)) continue; // Do not overwrite a fresher historical snapshot.
    const valid = report.magnitude != null && report.magnitude >= history.query.minMagnitude && Date.parse(report.occurredAtUtc) >= Date.parse(history.query.since) && haversineKm(point.latitude, point.longitude, report.latitude, report.longitude) <= history.query.radiusKm;
    if (!valid) { if (match >= 0 && report.sourceId === "usgs") events.splice(match, 1); continue; }
    const next: SiteHistoryEvent = { id: report.sourceId === "emsc" ? `emsc:${report.externalId}` : report.externalId, magnitude: report.magnitude!, magnitudeType: report.magnitudeType, occurredAtUtc: report.occurredAtUtc, latitude: report.latitude, longitude: report.longitude, depthKm: report.depthKm, place: report.placeReported, url: report.sourceUrl };
    if (match >= 0) events[match] = next; else events.push(next);
  }
  return { ...history, events }; // Keep the acquisition time of the historical base truthful.
}
