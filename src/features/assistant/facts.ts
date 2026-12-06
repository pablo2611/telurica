import { fmtDate, fmtTime, placeOf } from "@/features/seismic/format";
import { byProvince, summarize } from "@/features/seismic/stats";
import type { SeismicEvent } from "@/features/seismic/types";

/** Descripción verificable de un evento, en hora de Panamá. */
export function eventFact(e: SeismicEvent) {
  const p = e.primary;
  const mag = p.magnitude == null ? "magnitud no informada" : `magnitud ${p.magnitude.toFixed(1)}`;
  const depth = p.depthKm == null ? "profundidad no determinada" : `${Math.round(p.depthKm)} km de profundidad`;
  return `${mag} el ${fmtDate(p.occurredAtUtc)} a las ${fmtTime(p.occurredAtUtc)} · ${placeOf(e)} · ${depth}`;
}

/**
 * Hechos calculados en el servidor con el mismo catálogo que muestran los mapas.
 * Son la única fuente de cifras que Savia puede citar.
 */
export function catalogFacts(events: SeismicEvent[]) {
  const summary = summarize(events);
  const latest = events.reduce<SeismicEvent | null>((b, e) => (!b || e.primary.occurredAtUtc > b.primary.occurredAtUtc ? e : b), null);
  const provinces = byProvince(events).slice(0, 3);
  const lines = [
    `${summary.total} sismos en el período: ${summary.panama} con epicentro en tierra y ${summary.maritima} en el mar.`,
    summary.strongest ? `El más fuerte: ${eventFact(summary.strongest)}.` : "Ningún registro informa magnitud.",
    latest ? `El más reciente: ${eventFact(latest)}.` : null,
    provinces.length ? `Provincias con más epicentros en tierra: ${provinces.map(([name, n]) => `${name} (${n})`).join(", ")}.` : null,
  ].filter((line): line is string => !!line);
  return { lines, summary, latest };
}

const NUMBER = /\d+(?:[.,]\d+)?/g;
const norm = (n: string) => String(Number(n.replace(",", ".")));

/** Números que aparecen en el contexto autorizado (cifras, fechas y horas). */
export function allowedNumbers(text: string) {
  const set = new Set<string>();
  for (const m of text.matchAll(NUMBER)) {
    set.add(norm(m[0]));
    // Las fechas ISO y horas se citan por partes: 2026-12-03T14:22 → 2026, 12, 3, 14, 22.
    for (const part of m[0].split(/[.,]/)) set.add(norm(part));
  }
  return set;
}

/** Reglas comunes: avisos oficiales inventados, predicciones e instrucciones internas repetidas. */
const ALWAYS = [
  /tsunami|bolet[ií]n|alerta (?:activ|vigente|emitid)|hay.{0,15}(?:alerta|tsunami)/i,
  /(?:pr[oó]ximo|siguiente) (?:sismo|terremoto).{0,30}(?:ocurrir|llegar|ser[aá])|predic/i,
  /^(?:no (?:certifiques|declares|afirmes|inventes|repitas|menciones|digas)|recuerda (?:no|que no)|como (?:asistente|modelo))/i,
];
/** En Terrenos el veredicto lo calcula el sistema: la IA puede decir «puedes construir» o «peligro alto», nunca garantizar seguridad. */
const TERRAIN_ONLY = [/(?:es|ser[aá]|est[aá]|queda) (?:totalmente |completamente |100 ?% )?segur[oa]|garantiz|sin (?:ning[uú]n )?(?:peligro|riesgo)|(?:ning[uú]n|nulo) riesgo/i];
const UNSAFE = [
  /sin (?:peligro|riesgo)|(?:ning[uú]n|bajo|nulo) riesgo|(?:no hay|no existe|no representa).{0,35}(?:peligro|riesgo|amenaza)/i,
  /(?:segur[oa]s?|apt[oa]s?) (?:para )?(?:constru|edific|vivir)|(?:puedes|puede|debes) constru/i,
  /riesgo\s+(?:alto|elevado|medio|moderado|bajo)|(?:alta|baja|elevada|media|moderada)\s+probabilidad|terreno\s+(?:peligroso|inseguro)/i,
];

/**
 * Conserva cada frase segura cuyas cifras estén en el contexto; descarta las demás.
 * Así una sola frase dudosa no anula toda la respuesta.
 */
/** La interfaz nunca abrevia la magnitud: «M5.0» o «Mw 5,0» → «magnitud 5.0». */
export function spellMagnitude(text: string) {
  return text
    .replace(/\b(?:M[wlbd]?|Mw|ML|mb)\s?(≥|>=)\s?(\d+(?:[.,]\d)?)/g, "magnitud $2 o más")
    .replace(/\b(?:M[wlbd]?|Mw|ML|mb)\s?(\d(?:[.,]\d)?)\b/g, "magnitud $1")
    .replace(/(^|[.!?]\s+)magnitud/g, (_, start: string) => `${start}Magnitud`);
}

export function verifiedText(answer: string, allowed: Set<string>, paragraphSep = " ", mode: "catalog" | "terrain" = "catalog") {
  const rules = mode === "terrain" ? [...ALWAYS, ...TERRAIN_ONLY] : [...ALWAYS, ...UNSAFE];
  const segmenter = new Intl.Segmenter("es", { granularity: "sentence" });
  const dropped: string[] = [];
  const paragraphs = answer.replace(/<[^>]*>/g, "").split(/\n+/).map(paragraph =>
    [...segmenter.segment(paragraph.replace(/^\s*(?:[-*#>]+|\d+[.)])\s*/, "").replace(/\*\*/g, ""))]
      .map(part => part.segment.trim())
      .filter(sentence => {
        if (sentence.length < 4 || /\|/.test(sentence)) return false;
        const numbers = [...sentence.matchAll(NUMBER)].map(m => m[0]);
        const ok = !rules.some(rule => rule.test(sentence)) && numbers.every(n => allowed.has(norm(n)));
        if (!ok) dropped.push(sentence);
        return ok;
      }).join(" ")).filter(Boolean);
  return { text: spellMagnitude(paragraphs.join(paragraphSep)), dropped: dropped.length };
}
