import { nearestRegionalFault, type TerrainPoint } from "./assessment";
import type { SeismicEvent } from "@/features/seismic/types";

export type SeismicSurfaceMetric = "activity" | "faults";
export type GroundMaterial = "unknown" | "rock" | "soft" | "fill";
export const GROUND_CONTEXT: Record<GroundMaterial, { title: string; detail: string }> = {
  unknown: { title: "Material del suelo sin verificar", detail: "No hay sondeos ni mediciones de velocidad de ondas del sitio. No se puede estimar amplificación local ni susceptibilidad a licuefacción." },
  rock: { title: "Roca declarada · requiere comprobación", detail: "La roca puede responder de forma distinta a sedimentos blandos, pero fracturas, meteorización y capas superficiales pueden modificar el comportamiento. No confirma una cimentación adecuada ni ausencia de sacudida." },
  soft: { title: "Revisar posible amplificación en sedimentos blandos", detail: "Los sedimentos blandos pueden amplificar la sacudida. Solicita caracterización geotécnica y respuesta del sitio. La licuefacción requiere además condiciones de granulometría y saturación que aquí no están verificadas." },
  fill: { title: "Priorizar caracterización del relleno", detail: "Comprueba origen, espesor, compactación y nivel freático del relleno. Asentamientos y respuesta sísmica requieren ensayos; no se puede deducir su comportamiento de una imagen del edificio." },
};

/** Fixed 1-km cells within a 7×7-km view. Counts describe observations, never forecasts. */
export function seismicSurface(point: TerrainPoint, events: SeismicEvent[], metric: SeismicSurfaceMetric) {
  const dy = 1 / 111.195, dx = dy / Math.cos(point.latitude * Math.PI / 180);
  const counts = new Map<string, number>();
  for (const event of events) {
    if (event.classification === "fuera" || !Number.isFinite(event.primary.longitude) || !Number.isFinite(event.primary.latitude)) continue;
    const column = Math.floor((event.primary.longitude - point.longitude) / dx + 0.5);
    const row = Math.floor((event.primary.latitude - point.latitude) / dy + 0.5);
    if (Math.abs(column) <= 3 && Math.abs(row) <= 3) counts.set(`${column}:${row}`, (counts.get(`${column}:${row}`) ?? 0) + 1);
  }
  const features = [];
  for (let row = -3; row <= 3; row++) for (let column = -3; column <= 3; column++) {
    const longitude = point.longitude + column * dx, latitude = point.latitude + row * dy;
    const count = counts.get(`${column}:${row}`) ?? 0;
    const distanceKm = nearestRegionalFault({ longitude, latitude })?.distanceKm ?? null;
    features.push({ type: "Feature" as const, properties: { id: `${column}:${row}`, count, distanceKm, metric, longitude, latitude }, geometry: { type: "Polygon" as const, coordinates: [[[longitude-dx/2,latitude-dy/2],[longitude+dx/2,latitude-dy/2],[longitude+dx/2,latitude+dy/2],[longitude-dx/2,latitude+dy/2],[longitude-dx/2,latitude-dy/2]]] } });
  }
  return { type: "FeatureCollection" as const, features };
}
