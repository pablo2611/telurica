import { haversineKm } from "@/features/seismic/dedupe";
import { coastDistanceKm } from "@/features/seismic/geo";
import { regionalFaultDistances, type TerrainPoint, type TerrainReading } from "./assessment";
import type { ConstructionUse } from "./construction";
import type { SiteHistoryEvent, SiteHistoryPayload } from "./site-history.functions";

/**
 * Pre-diagnóstico del sitio a partir de datos públicos.
 *
 * Qué SÍ hace: resume la sacudida que el sitio probablemente experimentó en sismos registrados desde 1960,
 * la cercanía a fallas regionales, la pendiente y un indicador de suelos blandos, y con eso ordena qué
 * estudios pedir y con qué prioridad.
 * Qué NO hace: no es un permiso, no certifica seguridad, no predice sismos ni sustituye los parámetros
 * de diseño del REP-2021 ni el estudio geotécnico.
 */

/* ───────── Intensidad estimada (Allen, Wald y Worden, 2012 · regiones corticales activas · distancia hipocentral) ─────────
 * MMI = c0 + c1·M + c2·ln(√(R² + Rm²)) [+ c4·ln(R/50) si R > 50 km], Rm = m1 + m2·e^(M−5)
 * Coeficientes de la versión Rhypo implementada en OpenQuake (AllenEtAl2012Rhypo).
 * Sin amplificación de sitio ni calibración local; no representa una medición del predio. Desviación típica ≈ 0,8–1,2 grados. */
const IPE = { c0: 2.085, c1: 1.428, c2: -1.402, c4: 0.078, m1: -0.209, m2: 2.042, s1: 0.82, s2: 0.37, s3: 22.9 } as const;

export function estimateIntensity(magnitude: number, epicentralKm: number, depthKm: number | null) {
  const r = Math.max(1, Math.hypot(epicentralKm, depthKm ?? 10));
  const rm = IPE.m1 + IPE.m2 * Math.exp(magnitude - 5);
  let mmi = IPE.c0 + IPE.c1 * magnitude + IPE.c2 * Math.log(Math.sqrt(r * r + rm * rm));
  if (r > 50) mmi += IPE.c4 * Math.log(r / 50);
  const sigma = IPE.s1 + IPE.s2 / (1 + (r / IPE.s3) ** 2);
  return { mmi: Math.min(10, Math.max(1, mmi)), sigma, hypocentralKm: r };
}

/** Escala de Mercalli Modificada en los términos de USGS ShakeMap. */
const MMI_SCALE = [
  { min: 1, roman: "I", shaking: "No sentido", damage: "Ninguno" },
  { min: 1.5, roman: "II–III", shaking: "Débil", damage: "Ninguno" },
  { min: 3.5, roman: "IV", shaking: "Ligero", damage: "Ninguno" },
  { min: 4.5, roman: "V", shaking: "Moderado", damage: "Muy leve" },
  { min: 5.5, roman: "VI", shaking: "Fuerte", damage: "Leve" },
  { min: 6.5, roman: "VII", shaking: "Muy fuerte", damage: "Moderado" },
  { min: 7.5, roman: "VIII", shaking: "Severo", damage: "Moderado a fuerte" },
  { min: 8.5, roman: "IX", shaking: "Violento", damage: "Fuerte" },
  { min: 9.5, roman: "X+", shaking: "Extremo", damage: "Muy fuerte" },
] as const;
export function mmiLabel(mmi: number) {
  let out: (typeof MMI_SCALE)[number] = MMI_SCALE[0];
  for (const row of MMI_SCALE) if (mmi >= row.min) out = row;
  return out;
}

/* ───────── Historial en el sitio ───────── */
export interface ShakingRow { event: SiteHistoryEvent; distanceKm: number; mmi: number; sigma: number }

export function siteShaking(point: TerrainPoint, history: SiteHistoryPayload) {
  const rows: ShakingRow[] = history.events.map((event) => {
    const distanceKm = haversineKm(point.latitude, point.longitude, event.latitude, event.longitude);
    const { mmi, sigma } = estimateIntensity(event.magnitude, distanceKm, event.depthKm);
    return { event, distanceKm, mmi, sigma };
  }).filter((r) => r.distanceKm <= history.query.radiusKm);
  const since = Date.parse(history.query.since);
  const years = Math.max(1, (Date.parse(history.generatedAt) - since) / (365.25 * 86400_000));
  const within = (km: number, m: number) => rows.filter((r) => r.distanceKm <= km && r.event.magnitude >= m).length;
  const damaging = rows.filter((r) => r.mmi >= 5.5);
  const strongShaking = rows.filter((r) => r.mmi >= 6.5);
  const byShaking = [...rows].sort((a, b) => b.mmi - a.mmi);
  const strongest = [...rows].sort((a, b) => b.event.magnitude - a.event.magnitude)[0] ?? null;
  return {
    years, total: rows.length, rows: byShaking, strongest, max: byShaking[0] ?? null,
    counts: { m5in50: within(50, 5), m6in100: within(100, 6), m7in150: within(150, 7), m6in150: within(150, 6) },
    damaging: damaging.length, strong: strongShaking.length,
  };
}
export type SiteShaking = ReturnType<typeof siteShaking>;

/* ───────── Factores ───────── */
export type FactorLevel = "alto" | "moderado" | "bajo" | "sin-dato";
export interface SiteFactor { id: string; label: string; level: FactorLevel; value: string; why: string; source: string }

const fmt1 = (n: number) => n.toLocaleString("es-PA", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

export function siteFactors(point: TerrainPoint, reading: TerrainReading | null, shaking: SiteShaking | null): SiteFactor[] {
  const factors: SiteFactor[] = [];

  if (shaking?.max) {
    const m = shaking.max, l = mmiLabel(m.mmi);
    factors.push({
      id: "shaking", label: "Sacudida más fuerte estimada (desde 1960)",
      level: m.mmi >= 7.5 ? "alto" : m.mmi >= 5.5 ? "moderado" : "bajo",
      value: `${l.roman} · ${l.shaking}`,
      why: `Por el sismo de magnitud ${fmt1(m.event.magnitude)} de ${new Date(m.event.occurredAtUtc).getUTCFullYear()} a ${Math.round(m.distanceKm)} km. Daño potencial típico: ${l.damage.toLowerCase()}. Estimación con margen de ±${fmt1(m.sigma)} grados; No incorpora una medición del suelo del predio.`,
      source: "USGS ComCat + modelo de intensidad Allen, Wald y Worden (2012)",
    });
    factors.push({
      id: "frequency", label: "Eventos con sacudida estimada ≥ VI",
      level: shaking.damaging >= 3 ? "alto" : shaking.damaging >= 1 ? "moderado" : "bajo",
      value: shaking.damaging ? `${shaking.damaging} en ${Math.round(shaking.years)} años` : `Ninguna en ${Math.round(shaking.years)} años`,
      why: "Recuento de intensidades calculadas con un modelo regional, no de daños observados. La cobertura del catálogo no permite estimar un plazo de recurrencia ni cuándo ocurrirá otro sismo.",
      source: "USGS ComCat desde 1960, sismos de magnitud 4.5 o más a 150 km o menos",
    });
  } else {
    factors.push({ id: "shaking", label: "Sacudida histórica estimada", level: "sin-dato", value: "Sin dato", why: "El historial de USGS no está disponible ahora. No se interpreta como ausencia de sismos.", source: "USGS ComCat" });
  }

  const fault = regionalFaultDistances(point)[0];
  if (fault) factors.push({
    id: "fault", label: "Falla cortical regional más cercana",
    level: fault.distanceKm < 5 ? "alto" : fault.distanceKm < 20 ? "moderado" : "bajo",
    value: `${fault.distanceKm < 1 ? "< 1" : Math.round(fault.distanceKm)} km · ${fault.name}`,
    why: fault.distanceKm < 5 ? "Muy cerca de una traza regional: conviene descartar ruptura superficial con geología de detalle antes de ubicar la obra." : fault.distanceKm < 20 ? "A distancia intermedia: la distancia no predice la sacudida ni descarta ruptura; la traza es simplificada (error de varios km)." : "Lejos de las trazas corticales conocidas en esta base; la sacudida puede venir de otras fuentes.",
    source: "Trazas regionales simplificadas (Telúrica, UP, IGC)",
  });

  if (reading) {
    const s = reading.slopeDegrees;
    factors.push({
      id: "slope", label: "Pendiente del terreno (modelo regional)",
      level: s >= 15 ? "alto" : s >= 8 ? "moderado" : "bajo",
      value: `${fmt1(s)}° (${Math.round(reading.slopePercent)} %)`,
      why: s >= 15 ? "Ladera marcada: un sismo o lluvia intensa puede movilizar taludes, cortes y rellenos." : s >= 8 ? "Pendiente apreciable: revisar cortes, rellenos y drenaje." : "Terreno suave en la escala regional (ventana de 300 m); no detecta taludes locales.",
      source: "AWS Terrain Tiles, ventana de 300 m",
    });
    const coastKm = coastDistanceKm(point.longitude, point.latitude);
    factors.push({
      id: "soft-soil", label: "Suelo y licuefacción no verificados",
      level: "sin-dato",
      value: `${Math.round(reading.elevation)} m de altitud · ${coastKm < 1 ? "< 1" : Math.round(coastKm)} km de la costa`,
      why: "La elevación, la cercanía a la costa y la pendiente no identifican el suelo ni su potencial de licuefacción. Faltan sondeos, composición y nivel freático. Unos metros de diferencia en el relieve regional no justifican cambiar la aptitud de construcción.",
      source: "Sin estudio geotécnico del predio; el relieve solo aporta contexto",
    });
  } else {
    factors.push({ id: "slope", label: "Pendiente y suelos", level: "sin-dato", value: "Sin dato", why: "La elevación del punto aún no está disponible.", source: "AWS Terrain Tiles" });
  }
  return factors;
}

/* ───────── Nivel de estudio y estudios ───────── */
export type StudyLevel = "ampliado" | "reforzado" | "estandar" | "incompleto";
export const STUDY_LEVEL: Record<StudyLevel, { label: string; summary: string }> = {
  ampliado: { label: "Estudio ampliado", summary: "Hay al menos un factor alto: pide los estudios marcados como prioritarios antes de comprar, diseñar o construir." },
  reforzado: { label: "Estudio reforzado", summary: "Varios factores moderados: además del estudio de suelos básico, conviene caracterizar la respuesta sísmica del suelo." },
  estandar: { label: "Estudio estándar", summary: "Sin factores altos en los datos públicos: aplica el estudio de suelos y el diseño sismorresistente que exige la norma." },
  incompleto: { label: "Datos incompletos", summary: "Faltan datos públicos para ordenar prioridades; aplica como mínimo el estudio de suelos y el diseño según la norma." },
};

export function studyLevel(factors: SiteFactor[]): StudyLevel {
  if (factors.some((f) => f.level === "alto")) return "ampliado";
  if (factors.every((f) => f.level === "sin-dato")) return "incompleto";
  if (factors.filter((f) => f.level === "moderado").length >= 2) return "reforzado";
  if (factors.some((f) => f.level === "sin-dato" && f.id !== "soft-soil")) return "incompleto";
  return "estandar";
}

export interface StudyItem { id: string; title: string; detail: string; why: string; priority: "prioritario" | "requerido" | "recomendado" }

export function recommendedStudies(factors: SiteFactor[], project: ConstructionUse): StudyItem[] {
  const lvl = (id: string) => factors.find((f) => f.id === id)?.level ?? "sin-dato";
  const isHigh = (id: string) => lvl(id) === "alto";
  const atLeast = (id: string) => lvl(id) === "alto" || lvl(id) === "moderado";
  const building = project === "building" || project === "tower" || project === "essential", business = project === "business";
  const items: StudyItem[] = [];

  items.push({
    id: "geotech", priority: "requerido", title: "Estudio geotécnico con sondeos",
    detail: "Sondeos con ensayo SPT (o CPT), perfil del suelo, capacidad portante, asentamientos y nivel freático. Pide que el informe indique la clase de sitio sísmico que usa el REP-2021 para el espectro de diseño.",
    why: "Es la única forma de saber qué hay bajo el terreno; ningún mapa lo sustituye.",
  });
  if (building || atLeast("soft-soil") || isHigh("shaking"))
    items.push({
      id: "vs30", priority: building || isHigh("soft-soil") ? "prioritario" : "recomendado", title: "Velocidad de ondas de corte (Vs30)",
      detail: "Medición geofísica (MASW, ReMi o refracción) de los primeros 30 m para clasificar el sitio con dato medido en lugar de correlaciones.",
      why: building ? "En edificios, la clase de sitio cambia directamente las fuerzas sísmicas de diseño." : "Los indicadores sugieren suelo que puede amplificar la sacudida.",
    });
  if (atLeast("soft-soil"))
    items.push({
      id: "liquefaction", priority: isHigh("soft-soil") ? "prioritario" : "recomendado", title: "Evaluación de licuefacción",
      detail: "Análisis con SPT/CPT y nivel freático medido; si hay potencial, mejoramiento del suelo o cimentación profunda.",
      why: "La evaluación requiere composición, compactación y nivel freático medidos; la ubicación no confirma rellenos ni arenas saturadas.",
    });
  if (atLeast("slope"))
    items.push({
      id: "slope", priority: isHigh("slope") ? "prioritario" : "recomendado", title: "Estabilidad de taludes y drenaje",
      detail: "Levantamiento topográfico del predio, análisis de estabilidad (incluido el caso sísmico) y diseño de drenaje, muros y cortes.",
      why: "La pendiente orienta una revisión de estabilidad; deben verificarse resistencia del suelo o roca, drenaje e historial de deslizamientos. No determina por sí sola el riesgo del sitio.",
    });
  if (atLeast("fault"))
    items.push({
      id: "fault", priority: isHigh("fault") ? "prioritario" : "recomendado", title: isHigh("fault") ? "Estudio geológico de fallamiento superficial" : "Revisión geológica del entorno",
      detail: isHigh("fault") ? "Cartografía geológica de detalle y, si se justifica, trincheras para descartar que una falla activa cruce el predio." : "Un geólogo debe confirmar la posición real de la traza; la cartografía regional tiene error de varios km.",
      why: "Una ruptura en superficie no se resiste con diseño estructural: se evita con la ubicación.",
    });
  if (building && (isHigh("shaking") || atLeast("soft-soil")))
    items.push({
      id: "site-response", priority: "recomendado", title: "Análisis de respuesta de sitio",
      detail: "Modelo de cómo el perfil de suelo filtra y amplifica la sacudida, para ajustar el espectro de diseño.",
      why: "Edificio en un sitio con sacudidas fuertes o suelos potencialmente blandos.",
    });
  items.push({
    id: "structural", priority: "requerido", title: "Diseño estructural sismorresistente (REP-2021)",
    detail: project === "home" || project === "home2"
      ? "Plano estructural firmado por un ingeniero idóneo: cimentación, muros confinados o pórticos, conexiones y refuerzo. Evita la autoconstrucción sin diseño."
      : building
        ? "Análisis sísmico (dinámico según altura y uso), control de derivas, detallado dúctil y anclaje de elementos no estructurales, con revisión independiente."
        : business
          ? "Estructura según ocupación y uso, más anclaje de equipos, estanterías, tanques e instalaciones para no interrumpir la operación."
          : "Define uso, altura y sistema estructural; el diseño debe hacerlo un ingeniero idóneo con los parámetros del REP-2021 del distrito.",
    why: "Los parámetros sísmicos de diseño del distrito y la clase de sitio salen de la norma vigente.",
  });
  const order = { prioritario: 0, requerido: 1, recomendado: 2 } as const;
  return items.sort((a, b) => order[a.priority] - order[b.priority]);
}

export const ENGINEER_QUESTIONS = [
  "¿Qué clase de sitio sísmico resultó y con qué ensayo se determinó (SPT, Vs30 medido)?",
  "¿Qué aceleraciones de diseño del REP-2021 aplican a este distrito y cómo se ajustan por la clase de sitio?",
  "¿A qué profundidad está el nivel freático y hay potencial de licuefacción o asentamientos?",
  "¿La cimentación considera cortes, rellenos o la pendiente del predio?",
  "¿Quién firma el diseño estructural (idoneidad JTIA) y quién lo revisa?",
] as const;

export function siteStudy(point: TerrainPoint, reading: TerrainReading | null, history: SiteHistoryPayload | null, project: ConstructionUse) {
  const shaking = history ? siteShaking(point, history) : null;
  const factors = siteFactors(point, reading, shaking);
  const regionalLevel = studyLevel(factors);
  const coastal = coastDistanceKm(point.longitude, point.latitude) < 5;
  // Screening priorities, not mapped hazard thresholds or legal classifications.
  const needsSpecialist = project === "essential" || project === "tower";
  const needsReinforced = project === "building" || coastal;
  const level: StudyLevel = needsSpecialist ? "ampliado" : needsReinforced && regionalLevel === "estandar" ? "reforzado" : regionalLevel;
  const levelInfo = needsSpecialist
    ? { label: "Revisión especializada", summary: "El uso o altura del proyecto exige revisión especializada. No es una medición de peligro: faltan verificar suelo, amenaza local, proyecto y evacuación." }
    : coastal && level === "reforzado"
      ? { label: "Revisión del entorno costero", summary: "La cercanía a la costa exige verificar inundación, tsunami, evacuación y condiciones del terreno con estudios locales. No identifica arena ni calcula una zona de inundación." }
      : STUDY_LEVEL[level];
  const studies = recommendedStudies(factors, project);
  if (coastal) studies.unshift({ id: "coastal", title: "Evaluación del entorno costero y evacuación", priority: needsSpecialist ? "prioritario" : "recomendado", detail: "Verificar mapas oficiales de inundación por tsunami, rutas de evacuación y restricciones del lote con las autoridades; estudiar el terreno con sondeos. El mapa regional no determina si hay arena, relleno, agua subterránea ni licuefacción.", why: "Punto a menos de 5 km de la costa simplificada: filtro de revisión, no un límite de peligro ni una prohibición de construir." });
  return { level, levelInfo, factors, shaking, studies, history };
}
export type SiteStudy = ReturnType<typeof siteStudy>;
