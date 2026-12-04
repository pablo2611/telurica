export type ObservationTone = "low" | "medium" | "high" | "unknown";
export type TerrainMetric = "activity" | "faults" | "slope";
export interface LandContext { kind: "urban" | "rural" | "vegetated" | "unknown"; label: string; evidence: string }
export const UNKNOWN_LAND: LandContext = { kind: "unknown", label: "Entorno sin clasificar", evidence: "Sin etiqueta OSM verificada en este punto. No se deduce campo por ausencia de edificios." };
export function landContextFromTags(tags: { class?: unknown; subclass?: unknown }[]): LandContext {
  const values = tags.flatMap(tag => [tag.class, tag.subclass]).filter((value): value is string => typeof value === "string");
  if (values.some(value => ["residential", "commercial", "industrial", "retail", "suburb", "quarter", "neighbourhood"].includes(value))) return { kind: "urban", label: "Entorno urbano", evidence: "Uso residencial, comercial o industrial cartografiado en OpenStreetMap. No es zonificación oficial." };
  if (values.some(value => ["farmland", "farm", "orchard", "vineyard"].includes(value))) return { kind: "rural", label: "Entorno agrícola", evidence: "Uso agrícola cartografiado en OpenStreetMap. No confirma uso de suelo autorizado." };
  if (values.some(value => ["wood", "forest", "grass", "grassland", "meadow", "scrub"].includes(value))) return { kind: "vegetated", label: "Cobertura vegetal", evidence: "Vegetación cartografiada en OpenStreetMap. No determina si el lugar es urbano o rural." };
  return UNKNOWN_LAND;
}
export function observationTone(metric: TerrainMetric, value: number | null): ObservationTone {
  if (value === null || !Number.isFinite(value) || value < 0) return "unknown";
  if (metric === "faults") return value < 2 ? "high" : value < 5 ? "medium" : "low";
  if (metric === "slope") return value >= 30 ? "high" : value >= 15 ? "medium" : "low";
  return value === 0 ? "unknown" : value >= 5 ? "high" : value >= 2 ? "medium" : "low";
}
export const TERRAIN_LEGENDS = {
  activity: { title: "Sismos registrados · por celda", note: "Más registros no significa más peligro. Gris = ninguno registrado.", bands: [{ tone: "high", label: "Más registros", value: "5 o más" }, { tone: "medium", label: "Intermedios", value: "2–4" }, { tone: "low", label: "Pocos registros", value: "1" }] },
  faults: { title: "Cercanía a fallas regionales", note: "Verde = más alejado de las trazas; no significa terreno seguro.", bands: [{ tone: "high", label: "Más cerca", value: "menos de 2 km" }, { tone: "medium", label: "Intermedia", value: "2–5 km" }, { tone: "low", label: "Más lejos", value: "5 km o más" }] },
  slope: { title: "Inclinación del terreno", note: "Verde = pendiente suave; no confirma estabilidad ni aptitud.", bands: [{ tone: "high", label: "Muy marcada", value: "30° o más" }, { tone: "medium", label: "Marcada", value: "15–30°" }, { tone: "low", label: "Suave", value: "menos de 15°" }] },
} as const;
