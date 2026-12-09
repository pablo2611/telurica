import { pointProblem } from "@/features/terrain/assessment";
import { assistantHelp } from "./help";
import { CONSTRUCTION_USE_IDS } from "@/features/terrain/construction";
import type { SpatialActivity } from "@/features/seismic/spatial-activity";
import { z } from "zod";
import type { PeriodId } from "@/features/seismic/periods";
import type { SeismicEvent } from "@/features/seismic/types";

export const terrainEvidence = z.object({
  latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180),
  catalogRevision: z.string().regex(/^[0-9a-f]{8}$/).default("00000000"),
  radiusKm: z.union([z.literal(5), z.literal(25), z.literal(50)]),
  ground: z.enum(["unknown", "rock", "soft", "fill"]).default("unknown"),
  projectType: z.enum(CONSTRUCTION_USE_IDS).default("unspecified"),
  reading: z.object({ elevation: z.number().min(-500).max(9000), slopeDegrees: z.number().min(0).max(90), sampleSpanMeters: z.literal(300), sampledAt: z.string().datetime() }).strict().nullable(),
  surroundings: z.object({ minSlope: z.number().min(0).max(90), maxSlope: z.number().min(0).max(90), samples: z.literal(9) }).strict().refine(value => value.minSlope <= value.maxSlope).nullable(),
  landKind: z.enum(["urban", "rural", "vegetated", "mixed", "other", "unknown"]),
  landSource: z.enum(["osm", "satellite2025", "unknown"]),
}).strict().refine(point => pointProblem(point) === null, "El punto debe estar en territorio panameño.");
export type TerrainEvidence = z.infer<typeof terrainEvidence>;

export const assistantInput = z.object({
  question: z.string().trim().min(1).max(12000),
  period: z.enum(["24h", "7d", "30d", "90d", "365d"]),
  terrain: terrainEvidence.optional(),
  history: z.array(z.string().max(3000)).max(4).default([]),
}).strict();

export type AssistantInput = z.infer<typeof assistantInput>;
export interface AssistantReply {
  answer: string;
  /** Cifras verificadas en el servidor; se muestran solo en preguntas de datos. */
  facts?: string[];
  /** Período consultado, p. ej. «Últimos 7 días · hora de Panamá». */
  periodLabel?: string;
  presentation?: Presentation;
  period?: PeriodId;
  mode: "ai" | "catalog";
  generatedAt: string;
  range: { start: string; end: string };
  total: number;
  maxMagnitude: number | null;
  provinces: [string, number][];
  days: { day: string; panama: number; maritima: number }[];
  events: SeismicEvent[];
  activity?: SpatialActivity;
  sources: { name: string; url: string; state: string }[];
  mapTruncated: boolean;
  terrainContext?: { latitude: number; longitude: number; radiusKm: number; count: number; maxMagnitude: number | null; faultName: string | null; faultDistanceKm: number | null; ground?: "unknown" | "rock" | "soft" | "fill"; projectType?: import("@/features/terrain/construction").ConstructionUse };
}

export const SUGGESTIONS = [
  { text: "¿Cuál fue el sismo más fuerte esta semana?", hint: "Dato puntual" },
  { text: "¿Dónde tembló más en Chiriquí este mes?", hint: "Con mapa" },
  { text: "¿Cómo evolucionó la actividad en los últimos 30 días?", hint: "Con gráfica" },
  { text: "¿Por qué tiembla tanto en Panamá?", hint: "Explicación" },
] as const;

export function isSeismicQuestion(question: string) {
  if (assistantHelp(question)) return true;
  return /constru|terreno|ladera|pendiente|licuefac|geot[eé]c|inundaci|tabla|mapa|gr[aá]fic|compara|resume|estad[ií]stic|datos|distribuc|fuente|bolet[ií]n|profundidad|intensidad|sism|terremot|tembl|epicentr|magnitud|tect[oó]nic|falla|tsunami|panam[aá]|chiriqu[ií]|veraguas|azuero|los santos|cocl[eé]|dari[eé]n|usgs|emsc|noaa|sinaproc|geociencia|cat[aá]logo|provinci|riesgo.*terreno/i.test(question);
}

export type ViewKind = "table" | "map" | "chart";
/** concept: se explica sin datos ni visuales. data: se responde con cifras del catálogo. */
export type QuestionIntent = "concept" | "data";
export interface Presentation {
  intent: QuestionIntent;
  views: ViewKind[];
  tableKind: "events" | "provinces" | "sources" | "daily";
  chartKind: "provinces" | "daily";
  regions: string[];
}
export type ChatPhase = "planning" | "sources" | "analyzing" | "presenting";
export const PHASES: { id: ChatPhase; label: string; detail: string }[] = [
  { id: "planning", label: "Preparando tu consulta", detail: "Identificando el período y la visualización." },
  { id: "sources", label: "Consultando las fuentes", detail: "Recuperando el catálogo de USGS y EMSC." },
  { id: "analyzing", label: "Pensando con los datos", detail: "Preparando una explicación basada en los registros." },
  { id: "presenting", label: "Preparando el resultado", detail: "Organizando la respuesta y sus visualizaciones." },
];
