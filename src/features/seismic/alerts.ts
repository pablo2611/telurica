import type { GeoClass, SeismicEvent, SourceId } from "./types";
import type { SoundStyle } from "./alert-sound";

export interface AlertRule {
  id: string;
  name: string;
  enabled: boolean;
  minMagnitude: number;
  zones: Exclude<GeoClass, "fuera">[];
  province: string | null; // null = cualquiera
  maxDepthKm: number | null; // null = cualquiera
  sources: SourceId[];
}

export interface AlertPrefs {
  enabled: boolean;
  sound: boolean;
  soundStyle: SoundStyle;
  /** 0 a 1. */
  volume: number;
  vibrate: boolean;
  browser: boolean;
  rules: AlertRule[];
}

export interface DeliveredAlert {
  key: string; // ruleId|eventId
  ruleId: string;
  ruleName: string;
  eventId: string;
  magnitude: number | null;
  place: string;
  occurredAtUtc: string;
  deliveredAt: string;
  channels: string[];
  result: "entregada" | "error";
  error?: string;
}

export const DEFAULT_PREFS: AlertPrefs = {
  enabled: false,
  sound: true,
  soundStyle: "campana",
  volume: 0.7,
  vibrate: true,
  browser: false,
  rules: [
    { id: "r-default", name: "Sismos sentibles en Panamá", enabled: true, minMagnitude: 4, zones: ["panama", "maritima"], province: null, maxDepthKm: null, sources: ["usgs", "emsc"] },
  ],
};

export function matchesRule(e: SeismicEvent, r: AlertRule): boolean {
  if (!r.enabled) return false;
  if (e.classification === "fuera" || !r.zones.includes(e.classification)) return false;
  const p = e.primary;
  if (p.magnitude == null || p.magnitude < r.minMagnitude) return false;
  if (r.province && e.province !== r.province) return false;
  if (r.maxDepthKm != null && (p.depthKm == null || p.depthKm > r.maxDepthKm)) return false;
  if (!e.reports.some((x) => r.sources.includes(x.sourceId))) return false;
  return true;
}

/**
 * Decide qué notificaciones generar. Solo considera eventos recibidos por primera vez (no presentes en `seen`)
 * y nunca repite la misma combinación regla+evento (claves en `delivered`).
 */
export function planNotifications(events: SeismicEvent[], prefs: AlertPrefs, seen: Set<string>, delivered: Set<string>) {
  const out: { rule: AlertRule; event: SeismicEvent; key: string }[] = [];
  if (!prefs.enabled) return out;
  for (const e of events) {
    if (seen.has(e.id)) continue;
    // Un solo aviso por sismo aunque cumpla varias reglas: la primera que coincida.
    const r = prefs.rules.find((rule) => matchesRule(e, rule));
    if (!r) continue;
    const key = `${r.id}|${e.id}`;
    if (!delivered.has(key) && !prefs.rules.some((rule) => delivered.has(`${rule.id}|${e.id}`))) out.push({ rule: r, event: e, key });
  }
  return out;
}

/** Presets para crear reglas con un toque. */
export const RULE_PRESETS: { label: string; detail: string; rule: Omit<AlertRule, "id"> }[] = [
  { label: "Solo sismos fuertes", detail: "Magnitud 5 o más, tierra y mar", rule: { name: "Sismos fuertes", enabled: true, minMagnitude: 5, zones: ["panama", "maritima"], province: null, maxDepthKm: null, sources: ["usgs", "emsc"] } },
  { label: "Sentibles en tierra", detail: "Magnitud 4 o más con epicentro en tierra", rule: { name: "Sentibles en tierra", enabled: true, minMagnitude: 4, zones: ["panama"], province: null, maxDepthKm: null, sources: ["usgs", "emsc"] } },
  { label: "Superficiales cercanos", detail: "Magnitud 3.5 o más, hasta 30 km de profundidad", rule: { name: "Superficiales", enabled: true, minMagnitude: 3.5, zones: ["panama", "maritima"], province: null, maxDepthKm: 30, sources: ["usgs", "emsc"] } },
  { label: "Todo lo registrado", detail: "Magnitud 2.5 o más (muchos avisos)", rule: { name: "Todo", enabled: true, minMagnitude: 2.5, zones: ["panama", "maritima"], province: null, maxDepthKm: null, sources: ["usgs", "emsc"] } },
];

/** Cuántos sismos del catálogo habría avisado una regla (vista previa en vivo). */
export function previewRule(events: SeismicEvent[], rule: AlertRule) {
  return events.filter((e) => matchesRule(e, { ...rule, enabled: true })).length;
}
