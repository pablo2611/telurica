import { periodById, periodStart } from "@/features/seismic/periods";
import type { AssistantInput, Presentation, QuestionIntent, ViewKind } from "./contract";
import type { SeismicEvent } from "@/features/seismic/types";

const REGIONS = ["Chiriquí", "Los Santos", "Herrera", "Veraguas", "Coclé", "Bocas del Toro", "Darién", "Colón", "Panamá Oeste", "Comarca Emberá-Wounaan", "Comarca Ngäbe-Buglé", "Guna Yala"];
const normalized = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const DATA_WORDS = /cuant|cual fue|mas fuerte|mayor|ultim|reciente|resum|registr|tabla|lista|mapa|graf|donde|zonas? (?:con|de) mas|compar|provincia|\bhoy\b|\bayer\b|semana|\bmes\b|\bano\b|\bdias?\b|\bhoras?\b|estadistic|evolucion|tendencia|magnitud maxima|cerca de/;
const CONCEPT_START = /^(?:¿\s*)?(?:que es|que son|que significa|que hago|que hacer|que debo|por que|como (?:se|funciona|prepar|actuar|proteg|me)|cual es la diferencia|explica|diferencia entre|es (?:posible|cierto)|se pueden?|consejos|recomendaciones)/;

/** Pregunta conceptual (se explica) o de datos (se responde con el catálogo). */
export function intentFor(question: string): QuestionIntent {
  const text = normalized(question).trim();
  return CONCEPT_START.test(text.replace(/^¿/, "")) && !DATA_WORDS.test(text) ? "concept" : "data";
}

export function presentationFor(question: string, previous = ""): Presentation {
  const text = normalized(question);
  const intent = intentFor(question);
  const regionText = /^(y\b|ahora\b|eso\b|muestra|haz|pon|agrega|tambien|quiero|dame|puedes)/.test(text) ? normalized(previous + " " + question) : text;
  const regions = REGIONS.filter(name => regionText.includes(normalized(name)));
  if (/provincia de panama(?! oeste)/.test(regionText)) regions.push("Panamá");
  // Solo se abre una visualización si la pregunta la pide o la sugiere; el resto queda como opción.
  const views: ViewKind[] = [];
  if (intent === "data") {
    if (/tabla|tabular|listado|lista\b|ultimos? sismos|sismos.*(?:ayer|hoy)|(?:ayer|hoy).*sismos/.test(text)) views.push("table");
    if (/mapa|calor|donde|zonas?\b|ubica|cerca de/.test(text)) views.push("map");
    if (/graf|evolucion|tendencia|serie|diari|por dia|compara.*provincia|provincias.*compara/.test(text) && !views.includes("table")) views.push("chart");
  }
  return {
    intent,
    views,
    regions,
    tableKind: /fuente/.test(text) ? "sources" : /diari|por dia|evolucion/.test(text) ? "daily" : /provincia|compara/.test(text) ? "provinces" : "events",
    chartKind: /diari|por dia|evolucion|tiempo|tendencia/.test(text) ? "daily" : "provinces",
  };
}

export function requestedPeriod(input: AssistantInput): AssistantInput["period"] {
  const text = normalized(input.question);
  if (/365|un ano|ultimo ano|anual/.test(text)) return "365d";
  if (/90\s*(?:dias|d)|tres meses|trimestre/.test(text)) return "90d";
  if (/30\s*(?:dias|d)|ultimo mes|este mes|mensual/.test(text)) return "30d";
  if (/7\s*(?:dias|d)|semana/.test(text)) return "7d";
  if (/24\s*(?:horas|h)|hoy|ultimo dia/.test(text)) return "24h";
  return input.period;
}

export function filterRegion(events: SeismicEvent[], regions: string[]) {
  if (!regions.length) return events;
  return events.filter(event => regions.some(region =>
    normalized(event.province ?? event.nearestProvince ?? "") === normalized(region)));
}


/** Calendar days in Panama (UTC−5), not a rolling 24-hour window. End is exclusive. */
export function requestedRange(input: AssistantInput, now = Date.now()) {
  const text = normalized(input.question);
  const localDay = new Date(now - 5 * 3600_000).toISOString().slice(0, 10);
  const midnight = Date.parse(`${localDay}T00:00:00-05:00`);
  const offset = /\banteayer\b/.test(text) ? 2 : /\bayer\b/.test(text) ? 1 : /\bhoy\b/.test(text) ? 0 : null;
  if (offset != null) {
    const start = new Date(midnight - offset * 86400_000).toISOString();
    const end = offset === 0 ? null : new Date(midnight - (offset - 1) * 86400_000).toISOString();
    const date = new Intl.DateTimeFormat("es", { timeZone: "America/Panama", day: "2-digit", month: "long", year: "numeric" }).format(new Date(start));
    return { start, end, label: `${offset === 0 ? "Hoy" : offset === 1 ? "Ayer" : "Anteayer"}: ${date} · hora de Panamá` };
  }
  const period = periodById(requestedPeriod(input)).long;
  return { start: periodStart(requestedPeriod(input), now), end: null, label: `${period[0]!.toUpperCase()}${period.slice(1)} · hora de Panamá` };
}
