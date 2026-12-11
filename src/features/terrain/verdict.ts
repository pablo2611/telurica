import { CONSTRUCTION_USES, type ConstructionUse } from "./construction";
import { mmiLabel, type SiteStudy } from "./site-study";

/**
 * Veredicto de construcción: reglas fijas y explicables sobre los datos públicos del punto
 * y la exigencia del tipo de obra. Responde a «¿puedo construir aquí?» de forma directa,
 * sin sustituir el estudio de suelos ni el diseño firmado que exige la norma.
 *
 * Peligro del sitio (factores de site-study):
 *   muy alto: dos o más factores altos, o una falla regional a menos de 1 km
 *   alto:     un factor alto
 *   moderado: dos o más factores moderados
 *   bajo:     el resto
 * Veredicto = peligro × exigencia de la obra (1 casa de una planta … 4 edificio alto o esencial).
 */
export type Hazard = "bajo" | "moderado" | "alto" | "muy-alto";
export type VerdictId = "si" | "si-condiciones" | "especializado" | "no-recomendable" | "pendiente";

export const HAZARD_INFO: Record<Hazard, { label: string; tone: "ok" | "warn" | "danger" }> = {
  bajo: { label: "Bajo", tone: "ok" },
  moderado: { label: "Moderado", tone: "warn" },
  alto: { label: "Alto", tone: "danger" },
  "muy-alto": { label: "Muy alto", tone: "danger" },
};

export const VERDICT_INFO: Record<VerdictId, { title: string; tone: "ok" | "warn" | "danger" | "muted" }> = {
  si: { title: "Sí puedes construir", tone: "ok" },
  "si-condiciones": { title: "Sí, con condiciones", tone: "warn" },
  especializado: { title: "Solo con estudios especializados antes de diseñar", tone: "danger" },
  "no-recomendable": { title: "No recomendable en este punto", tone: "danger" },
  pendiente: { title: "Elige qué quieres construir", tone: "muted" },
};

export interface Danger { id: string; title: string; detail: string; level: "alto" | "moderado" }
export interface Verdict {
  id: VerdictId; title: string; summary: string; hazard: Hazard | null; project: ConstructionUse;
  dangers: Danger[]; canDo: string[]; mustDo: string[]; avoid: string[]; complete: boolean;
}

export function siteHazard(study: SiteStudy): Hazard {
  const high = study.factors.filter((f) => f.level === "alto");
  const moderate = study.factors.filter((f) => f.level === "moderado");
  const faultKm = Number.parseFloat(study.factors.find((f) => f.id === "fault")?.value.replace("< 1", "0.5") ?? "99");
  if (high.length >= 2 || faultKm < 1) return "muy-alto";
  if (high.length === 1) return "alto";
  if (moderate.length >= 2) return "moderado";
  return "bajo";
}

function decide(hazard: Hazard, demand: number): Exclude<VerdictId, "pendiente"> {
  if (hazard === "muy-alto") return demand >= 2 ? "no-recomendable" : "especializado";
  if (hazard === "alto") return demand >= 4 ? "no-recomendable" : "especializado";
  if (hazard === "moderado") return demand >= 3 ? "especializado" : "si-condiciones";
  return demand >= 4 ? "si-condiciones" : "si";
}

function dangersOf(study: SiteStudy): Danger[] {
  const out: Danger[] = [];
  for (const f of study.factors) {
    if (f.level !== "alto" && f.level !== "moderado") continue;
    const level = f.level;
    if (f.id === "shaking" && study.shaking?.max) {
      const m = study.shaking.max, l = mmiLabel(m.mmi);
      out.push({ id: f.id, level, title: `Sacudida ${l.shaking.toLowerCase()} estimada`, detail: `El modelo estima una intensidad ${l.roman} (${l.shaking.toLowerCase()}) para el sismo de magnitud ${m.event.magnitude.toFixed(1)} de ${new Date(m.event.occurredAtUtc).getUTCFullYear()}. No es una medición de esta parcela ni un registro de daños.` });
    } else if (f.id === "frequency") {
      const n = study.shaking?.damaging ?? 0;
      out.push({ id: f.id, level, title: "Antecedentes de sacudida estimada", detail: `El catálogo usado desde 1960 contiene ${n} ${n === 1 ? "evento con intensidad estimada" : "eventos con intensidad estimada"} VI o mayor en este punto. Es un cálculo regional, no un registro de daños ni un plazo para el próximo sismo.` });
    } else if (f.id === "fault") {
      out.push({ id: f.id, level, title: level === "alto" ? "Falla muy cerca" : "Falla a distancia media", detail: level === "alto" ? `La falla ${f.value.split("·")[1]?.trim() ?? ""} pasa a ${f.value.split("·")[0]!.trim()}: si se rompe en superficie, ninguna estructura lo resiste. Hay que confirmar con un geólogo que no cruza la parcela.` : `Falla a ${f.value.split("·")[0]!.trim()}: aporta sacudida fuerte, no ruptura directa.` });
    } else if (f.id === "slope") {
      out.push({ id: f.id, level, title: level === "alto" ? "Ladera con riesgo de deslizamiento" : "Pendiente apreciable", detail: `Pendiente de ${f.value.split(" (")[0]}. Un sismo o una lluvia fuerte pueden mover cortes, rellenos y taludes.` });
    } else if (f.id === "soft-soil") {
      out.push({ id: f.id, level, title: level === "alto" ? "Suelo blando que puede licuarse" : "Posible suelo blando", detail: level === "alto" ? "Zona baja, plana y junto a la costa: los rellenos y arenas saturadas amplifican la sacudida y pueden perder resistencia (licuefacción)." : "Zona baja y plana: puede haber sedimentos blandos y agua cerca de la superficie que amplifican la sacudida." });
    }
  }
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === "alto" ? -1 : 1));
}

export function constructionVerdict(study: SiteStudy | null, project: ConstructionUse): Verdict {
  const use = CONSTRUCTION_USES[project];
  const empty = { dangers: [], canDo: [], mustDo: [], avoid: [] };
  if (project === "unspecified") return { id: "pendiente", title: VERDICT_INFO.pendiente.title, summary: "Dinos si es una casa, un edificio, un local o una escuela: el mismo terreno exige cosas distintas según la obra.", hazard: study && !study.factors.some(f => f.level === "sin-dato") ? siteHazard(study) : null, project, complete: false, ...empty };
  if (study?.factors.some(f => f.id === "soft-soil" && f.level === "sin-dato")) return {
    id: "pendiente", title: "Aptitud para construir: sin determinar", hazard: null, project,
    summary: "No hay datos geotécnicos verificados de esta parcela. El relieve, las fallas regionales y los sismos ayudan a preparar los estudios; no permiten aprobar ni descartar una construcción. Un punto cercano tampoco certifica este terreno.",
    dangers: dangersOf(study), canDo: ["Solicitar una inspección del predio y definir el uso y la altura del proyecto."],
    mustDo: ["Verificar el perfil de suelo y el nivel freático mediante un estudio geotécnico.", "Evaluar la amenaza y respuesta sísmica local con un profesional.", "Diseñar la estructura y cimentación con los estudios del sitio."],
    avoid: ["Interpretar un indicador verde como permiso de construcción.", "Comparar puntos cercanos como parcelas seguras o peligrosas a partir de un modelo regional."],
    complete: !!study.shaking && study.factors.some(f => f.id === "slope" && f.level !== "sin-dato"),
  };
  if (!study || study.level === "incompleto") return { id: "pendiente", title: "Calculando con los datos del punto…", summary: "Faltan el historial sísmico o la elevación del punto. En cuanto lleguen, verás el veredicto.", hazard: null, project, complete: false, ...empty };

  const hazard = siteHazard(study);
  const id = decide(hazard, use.demand);
  const has = (fid: string, level?: "alto" | "moderado") => study.factors.some((f) => f.id === fid && (level ? f.level === level : f.level === "alto" || f.level === "moderado"));
  const tall = project === "building" || project === "tower" || project === "essential";
  const home = project === "home" || project === "home2";

  const summary = {
    si: `El peligro sísmico del terreno es ${HAZARD_INFO[hazard].label.toLowerCase()} para ${use.short}. Construye con estudio de suelos y diseño sismorresistente normal.`,
    "si-condiciones": `Puedes construir ${use.short}, pero el terreno tiene puntos débiles que hay que resolver antes de diseñar.`,
    especializado: `El terreno tiene un peligro ${HAZARD_INFO[hazard].label.toLowerCase()} para ${use.short}. Solo es viable si los estudios especializados confirman que se puede y el diseño los incorpora.`,
    "no-recomendable": `Con un peligro ${HAZARD_INFO[hazard].label.toLowerCase()}, no se aconseja ${use.short} en este punto. Valora otra ubicación o pide un estudio de sitio específico que demuestre lo contrario.`,
  }[id];

  const canDo: string[] = [];
  if (id === "no-recomendable") {
    canDo.push("Buscar otra parcela o la zona del terreno más alejada de la falla, la ladera o el borde costero.");
    if (!home) canDo.push("Reducir la obra: menos plantas o un uso que no sea esencial bajan mucho la exigencia.");
    canDo.push("Encargar un estudio de sitio específico: si demuestra que el peligro real es menor, el veredicto puede cambiar.");
  } else {
    if (home) canDo.push(project === "home" ? "Construir una casa de una planta con muros de bloque confinados (columnas y vigas de amarre) o pórticos de concreto." : "Construir hasta tres plantas con pórticos de concreto o muros confinados continuos de arriba abajo, sin plantas débiles.");
    if (project === "business") canDo.push("Construir una nave o local con estructura metálica o de concreto, anclando estanterías, tanques y equipos.");
    if (tall) canDo.push(project === "essential" ? "Construir la edificación esencial con un sistema estructural que siga funcionando tras el sismo (diseño por desempeño)." : "Construir el edificio con un sistema de pórticos o muros de concreto diseñado con análisis dinámico.");
    if (has("slope")) canDo.push("Escalonar la obra siguiendo el terreno en lugar de rellenar; drenar el agua lejos de la ladera.");
    if (has("soft-soil")) canDo.push("Usar losa de cimentación o pilotes si la geotecnia lo indica, y elevar el nivel del piso.");
    if (id === "si") canDo.push("Seguir el proceso normal: estudio de suelos, plano estructural y permiso municipal.");
  }

  const mustDo: string[] = [];
  const priority = study.studies.filter((s) => s.priority === "prioritario").map((s) => s.title);
  if (has("fault", "alto")) mustDo.push("Antes de comprar o diseñar: un geólogo debe confirmar que ninguna falla activa cruza la parcela.");
  mustDo.push("Hacer un estudio geotécnico con sondeos que indique la clase de sitio sísmico.");
  for (const title of priority) if (!/geot|falla|fallamiento/i.test(title)) mustDo.push(`Encargar: ${title.toLowerCase()}.`);
  mustDo.push(tall ? "Diseño estructural con análisis dinámico según el REP-2021 y revisión de un segundo ingeniero." : "Plano estructural firmado por un ingeniero idóneo según el REP-2021.");
  mustDo.push("Tramitar el permiso de construcción en el municipio con esos estudios.");
  mustDo.push("Que un profesional inspeccione la obra: cimientos, acero de refuerzo y conexiones.");

  const avoid = ["Autoconstruir sin plano estructural: es la causa más común de daño en sismos."];
  if (has("slope")) avoid.push("Rellenos sueltos sin compactar y cortes verticales en la ladera.");
  if (has("soft-soil")) avoid.push("Cimientos superficiales sin saber a qué profundidad está el agua.");
  if (has("fault", "alto")) avoid.push("Ubicar la obra encima de la traza de la falla.");
  if (home) avoid.push("Plantas bajas abiertas (garaje o tienda) bajo pisos con muros: se derrumban primero.");

  return { id, title: VERDICT_INFO[id].title, summary, hazard, project, dangers: dangersOf(study), canDo, mustDo, avoid, complete: true };
}
