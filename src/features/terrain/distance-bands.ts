import { consultationCircle } from "./construction";
import type { TerrainPoint } from "./assessment";
import { haversineKm } from "@/features/seismic/dedupe";
import type { SeismicEvent } from "@/features/seismic/types";
import centres from "@/data/urban-centres.json";

export type CatalogRange = { start: string; end: string };
export const distanceRadii = (radius: number) => radius <= 5 ? [1, 2, 5] : radius <= 25 ? [5, 10, 25] : [5, 10, 25, 50];
function withinPeriod(events: SeismicEvent[], range: CatalogRange) {
  const start = Date.parse(range.start), end = Date.parse(range.end);
  return events.filter(event => { const at = Date.parse(event.primary.occurredAtUtc); return at >= start && at <= end; });
}
function observations(events: SeismicEvent[]) {
  const magnitudes = events.flatMap(event => event.primary.magnitude == null ? [] : [event.primary.magnitude]);
  return { count: events.length, maxMagnitude: magnitudes.length ? Math.max(...magnitudes) : null };
}
/** Disjoint annuli: boundary records belong to the inner band, never counted twice. */
export function distanceBands(point: TerrainPoint, radius: number, events: SeismicEvent[] | undefined, range: CatalogRange | undefined) {
  const available = events !== undefined && range !== undefined;
  const rows = available ? withinPeriod(events, range).map(event => ({ event, distance: haversineKm(point.latitude, point.longitude, event.primary.latitude, event.primary.longitude) })) : [];
  return distanceRadii(radius).map((outerKm, index, radii) => {
    const innerKm = radii[index - 1] ?? 0;
    const members = rows.filter(row => row.distance <= outerKm + 1e-6 && (index === 0 || row.distance > innerKm + 1e-6)).map(row => row.event);
    return { innerKm, outerKm, ...observations(members), count: available ? members.length : null };
  });
}
export function distanceRingGeoJSON(point: TerrainPoint, bands: ReturnType<typeof distanceBands>) {
  return { type: "FeatureCollection" as const, features: bands.map(band => ({ ...consultationCircle(point, band.outerKm).features[0]!, properties: { ...band, label: `${band.outerKm} km` } })) };
}
/** All centres use the same 25 km window. Overlapping buffers must not be summed. */
export function cityActivity(point: TerrainPoint | null, events: SeismicEvent[] | undefined, range: CatalogRange | undefined, days: 7 | 30) {
  const available = events !== undefined && range !== undefined;
  const rows = available ? withinPeriod(events, { start: new Date(Math.max(Date.parse(range.start), Date.parse(range.end) - days * 86400000)).toISOString(), end: range.end }) : [];
  return centres.cities.map(city => {
    const near = rows.filter(event => haversineKm(city.latitude, city.longitude, event.primary.latitude, event.primary.longitude) <= 25);
    return { ...city, ...observations(near), count: available ? near.length : null, distanceKm: point ? haversineKm(point.latitude, point.longitude, city.latitude, city.longitude) : null };
  });
}
