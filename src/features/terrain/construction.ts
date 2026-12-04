import { nearbySeismicity, regionalFaultDistances, type TerrainPoint } from "./assessment";
import type { SeismicEvent } from "@/features/seismic/types";

export const CONSTRUCTION_USES = {
  unspecified: { label: "Proyecto por definir", focus: "Definir uso, ocupación, dimensiones y sistema estructural antes de estudiar cimentación y respuesta sísmica." },
  home: { label: "Casa o vivienda", focus: "Revisar suelo y cimentación, sistema resistente y continuidad de muros y conexiones con un profesional de estructuras." },
  building: { label: "Edificio", focus: "Definir altura, ocupación y sistema estructural; estudiar respuesta del sitio, cimentaciones, derivas y elementos no estructurales." },
  business: { label: "Local o instalación de empresa", focus: "Revisar ocupación y continuidad de operación, estructura, cimentación y anclaje de equipos, estanterías e instalaciones." },
} as const;
export type ConstructionUse = keyof typeof CONSTRUCTION_USES;

/** Catalog observations, never a prediction, damage model or construction approval. */
export function constructionEvidence(point: TerrainPoint, events: SeismicEvent[], radius: number, range: { start: string; end: string }) {
  const start = Date.parse(range.start), end = Date.parse(range.end);
  const valid = events.filter(event => { const time = Date.parse(event.primary.occurredAtUtc); return time >= start && time <= end; });
  const nearby = nearbySeismicity(point, valid, radius);
  const rows = nearby.nearby;
  const strongest = rows.filter(row => row.event.primary.magnitude != null).sort((a, b) => b.event.primary.magnitude! - a.event.primary.magnitude! || Date.parse(b.event.primary.occurredAtUtc) - Date.parse(a.event.primary.occurredAtUtc))[0] ?? null;
  return { ...nearby, latest: rows[0] ?? null, strongest,
    last24h: rows.filter(row => Date.parse(row.event.primary.occurredAtUtc) >= end - 86400000).length,
    last7d: rows.filter(row => Date.parse(row.event.primary.occurredAtUtc) >= end - 7 * 86400000).length,
    faults: regionalFaultDistances(point).slice(0, 3),
  };
}

/** Great-circle consultation boundary. This circle is not a risk/safety boundary. */
export function consultationCircle(point: TerrainPoint, radiusKm: number) {
  const lat = point.latitude * Math.PI / 180, lon = point.longitude * Math.PI / 180, angle = radiusKm / 6371;
  const ring = Array.from({ length: 73 }, (_, i) => {
    const bearing = (i % 72) / 72 * Math.PI * 2;
    const y = Math.asin(Math.sin(lat) * Math.cos(angle) + Math.cos(lat) * Math.sin(angle) * Math.cos(bearing));
    const x = lon + Math.atan2(Math.sin(bearing) * Math.sin(angle) * Math.cos(lat), Math.cos(angle) - Math.sin(lat) * Math.sin(y));
    return [x * 180 / Math.PI, y * 180 / Math.PI];
  });
  return { type: "FeatureCollection" as const, features: [{ type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [ring] } }] };
}
export function consultationBounds(point: TerrainPoint, radiusKm: number): [[number, number], [number, number]] {
  const ring = consultationCircle(point, radiusKm).features[0]!.geometry.coordinates[0]!;
  return [[Math.min(...ring.map(c => c[0]!)), Math.min(...ring.map(c => c[1]!))], [Math.max(...ring.map(c => c[0]!)), Math.max(...ring.map(c => c[1]!))]];
}
