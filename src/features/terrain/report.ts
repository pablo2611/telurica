import type { AssistantReply } from "@/features/assistant/contract";
import type { SeismicPayload } from "@/features/seismic/types";
import type { TerrainPoint, TerrainReading, SlopeZone } from "./assessment";
import { nearestRegionalFault, nearbySeismicity, terrainRecommendations } from "./assessment";
import type { LandContext } from "./visual-context";
import { constructionEvidence, type ConstructionUse } from "./construction";
import type { SiteStudy } from "./site-study";

export interface MapCapture {
  jpeg: string; width: number; height: number; capturedAt: string;
  selectedPoint: TerrainPoint; center: [number, number]; zoom: number;
  bounds: [[number, number], [number, number]];
}
export interface TerrainReportInput {
  point: TerrainPoint; province: string | null; radius: number;
  reading: TerrainReading | null; zones: SlopeZone[]; land: LandContext;
  catalog: SeismicPayload | undefined; dataAvailable: boolean;
  analysis: AssistantReply | null; layer: string;
  projectType?: ConstructionUse;
  /** Pre-diagnóstico del sitio (historial desde 1960, factores y estudios a pedir). */
  study?: SiteStudy | null;
}
export function terrainReportSnapshot(input: TerrainReportInput) {
  const observed = input.dataAvailable && input.catalog ? nearbySeismicity(input.point, input.catalog.events, input.radius) : null;
  return {
    ...input, generatedAt: new Date().toISOString(),
    analysis: input.analysis?.terrainContext && (input.analysis.terrainContext.projectType ?? "unspecified") === (input.projectType ?? "unspecified") && input.analysis.terrainContext.radiusKm === input.radius && Math.abs(input.analysis.terrainContext.latitude - input.point.latitude) < 0.000001 && Math.abs(input.analysis.terrainContext.longitude - input.point.longitude) < 0.000001 ? input.analysis : null,
    construction: input.dataAvailable && input.catalog ? constructionEvidence(input.point, input.catalog.events, input.radius, input.catalog.range) : null,
    fault: nearestRegionalFault(input.point),
    observations: observed ? { count: observed.count, maxMagnitude: observed.maxMagnitude, closestKm: observed.closest?.distanceKm ?? null,
      latest: observed.nearby.slice(0, 20).map(row => ({ distanceKm: row.distanceKm, event: row.event })) } : null,
    recommendations: terrainRecommendations(input.reading),
  };
}
export type TerrainReportSnapshot = ReturnType<typeof terrainReportSnapshot>;
