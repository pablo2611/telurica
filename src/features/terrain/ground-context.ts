export const GROUND_SOURCE = "https://geoportal.miambiente.gob.pa/server/rest/services/Unidad_Hidrogeologica_250k_2025_po/MapServer/0";
export interface RegionalMaterial { id: number; formation: string | null; symbol: string | null; period: string | null; materials: string | null; hydroCode: string | null; hydroDescription: string | null }
export interface GroundContext {
  point: { latitude: number; longitude: number }; status: "available" | "no-coverage" | "unavailable";
  units: RegionalMaterial[]; nearbyUnits: string[]; neighborhoodComplete: boolean; retrievedAt: string;
  source: typeof GROUND_SOURCE; edition: "2025"; scale: "1:250.000"; geotechnicalVerified: false;
}
export function parseRegionalMaterials(value: unknown): RegionalMaterial[] {
  if (!value || typeof value !== "object" || !("features" in value) || !Array.isArray(value.features) || "error" in value) throw new Error("Respuesta cartográfica no válida");
  const text = (value: unknown) => typeof value === "string" && value.trim() ? value.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 400) : null;
  const units = value.features.slice(0, 8).flatMap((feature: unknown) => {
    if (!feature || typeof feature !== "object" || !("attributes" in feature) || !feature.attributes || typeof feature.attributes !== "object") return [];
    const a = feature.attributes as Record<string, unknown>;
    if (!Number.isInteger(a["OBJECTID"]) || (!text(a["formacion"]) && !text(a["leyenda"]) && !text(a["uh"]))) return [];
    return [{ id: a["OBJECTID"] as number, formation: text(a["formacion"]), symbol: text(a["simbolo"]), period: text(a["periodo"]), materials: text(a["leyenda"]), hydroCode: text(a["uh"]), hydroDescription: text(a["desc_uh"]) }];
  });
  if (value.features.length && !units.length) throw new Error("Atributos cartográficos no válidos");
  return units;
}
