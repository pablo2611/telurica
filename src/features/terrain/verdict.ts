import type { ConstructionUse } from "./construction";
import { mmiLabel, type SiteStudy } from "./site-study";

/** Regional observations guide studies; they never determine construction suitability. */
export type VerdictId = "pendiente";
export const VERDICT_INFO = { pendiente: { title: "Elige qué quieres construir", tone: "muted" } } as const;
export interface Danger { id: string; title: string; detail: string; level: "alto" | "moderado" }
export interface Verdict {
  id: VerdictId; title: string; summary: string; hazard: null; project: ConstructionUse;
  dangers: Danger[]; canDo: string[]; mustDo: string[]; avoid: string[]; complete: boolean;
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
      out.push({ id: f.id, level, title: level === "alto" ? "Falla muy cerca" : "Falla a distancia media", detail: level === "alto" ? `La falla ${f.value.split("·")[1]?.trim() ?? ""} pasa a ${f.value.split("·")[0]!.trim()}: la posición regional es aproximada. Un geólogo debe verificar la traza y evaluar posible ruptura superficial antes de diseñar.` : `Falla a ${f.value.split("·")[0]!.trim()}: la distancia por sí sola no determina la sacudida ni descarta ruptura superficial. Verifica la traza con geología de detalle.` });
    } else if (f.id === "slope") {
      out.push({ id: f.id, level, title: level === "alto" ? "Pendiente marcada: revisar estabilidad" : "Pendiente apreciable", detail: `Pendiente de ${f.value.split(" (")[0]}. Es una aproximación regional. La pendiente por sí sola no demuestra inestabilidad: deben verificarse suelo, roca, drenaje, cortes y rellenos en el sitio.` });

    }
  }
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === "alto" ? -1 : 1));
}

export function constructionVerdict(study: SiteStudy | null, project: ConstructionUse): Verdict {
  const empty = { dangers: [], canDo: [], mustDo: [], avoid: [] };
  if (project === "unspecified") return { id: "pendiente", title: VERDICT_INFO.pendiente.title, summary: "Dinos si es una casa, un edificio, un local o una escuela: el mismo terreno exige cosas distintas según la obra.", hazard: null, project, complete: false, ...empty };
  if (study) return {
    id: "pendiente", title: "Aptitud para construir: sin determinar", hazard: null, project,
    summary: "No hay datos geotécnicos verificados de esta parcela. El relieve, las fallas regionales y los sismos ayudan a preparar los estudios; no permiten aprobar ni descartar una construcción. Un punto cercano tampoco certifica este terreno.",
    dangers: dangersOf(study), canDo: ["Solicitar una inspección del predio y definir el uso y la altura del proyecto."],
    mustDo: [...study.studies.filter(item => item.id === "coastal").map(item => item.detail), "Verificar el perfil de suelo y el nivel freático mediante un estudio geotécnico.", "Evaluar la amenaza y respuesta sísmica local con un profesional.", "Diseñar la estructura y cimentación con los estudios del sitio."],
    avoid: ["Interpretar un indicador verde como permiso de construcción.", "Comparar puntos cercanos como parcelas seguras o peligrosas a partir de un modelo regional."],
    complete: !!study.shaking && study.factors.some(f => f.id === "slope" && f.level !== "sin-dato"),
  };
  return { id: "pendiente", title: "Calculando con los datos del punto…", summary: "Faltan el historial sísmico o la elevación del punto. Cuando lleguen, verás las prioridades de estudio; no determinan viabilidad de construcción.", hazard: null, project, complete: false, ...empty };

}
