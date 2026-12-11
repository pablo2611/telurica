import { useId } from "react";
import { Activity, Repeat2, Route, Mountain, FlaskConical, AlertTriangle, Ban, Building, Building2, CheckCircle2, CircleHelp, Hammer, Home, Hospital, ListChecks, ShieldAlert, Store, XCircle, type LucideIcon } from "lucide-react";
import { CONSTRUCTION_USES, type ConstructionUse } from "@/features/terrain/construction";
import { HAZARD_INFO, VERDICT_INFO, type Verdict } from "@/features/terrain/verdict";
import { cn } from "@/lib/utils";

export const PROJECT_ICON: Record<ConstructionUse, LucideIcon> = {
  unspecified: CircleHelp, home: Home, home2: Home, business: Store, building: Building, tower: Building2, essential: Hospital,
};
const CONDITION_ICON: Record<string, LucideIcon> = { shaking: Activity, frequency: Repeat2, fault: Route, slope: Mountain, "soft-soil": FlaskConical };
const VERDICT_ICON = { si: CheckCircle2, "si-condiciones": AlertTriangle, especializado: ShieldAlert, "no-recomendable": XCircle, pendiente: CircleHelp } as const;

/** Elegir la obra: el mismo terreno exige cosas distintas según lo que se construya. */
export function ProjectPicker({ value, onChange }: { value: ConstructionUse; onChange: (p: ConstructionUse) => void }) {
  const name = useId();
  return <fieldset className="tv-projects" aria-label="Tipo de construcción">
    {(Object.keys(CONSTRUCTION_USES) as ConstructionUse[]).filter(id => id !== "unspecified").map(id => {
      const Icon = PROJECT_ICON[id];
      return <label key={id} className="tv-project"><input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} required /><Icon aria-hidden="true" /><span>{CONSTRUCTION_USES[id].label}</span></label>;
    })}
  </fieldset>;
}

/** Respuesta directa a «¿puedo construir aquí?»: veredicto, peligros y qué hacer. */
export function TerrainVerdict({ verdict, project, onProject, onReview, children, compact = false }: { verdict: Verdict; project: ConstructionUse; onProject: (p: ConstructionUse) => void; onReview?: () => void; children?: React.ReactNode; compact?: boolean }) {
  const Icon = VERDICT_ICON[verdict.id];
  const ProjectIcon = PROJECT_ICON[project];
  const tone = VERDICT_INFO[verdict.id].tone;
  const undetermined = compact && verdict.title.includes("sin determinar");
  return (
    <section className="tv" aria-labelledby="tv-title" id="veredicto">
      {compact && <p className="terrain-step-label">02 · Lectura de Telúrica</p>}
      <h2 id="tv-title">{compact ? "Lo que indica este punto." : "¿Puedo construir aquí?"}</h2>
      {onReview ? <p className="tv-ask"><ProjectIcon aria-hidden="true" /> Proyecto: {CONSTRUCTION_USES[project].label}. <button type="button" onClick={onReview} className="savia-text-button">Cambiar proyecto</button></p> : <><p className="tv-ask">Elige qué quieres construir:</p><ProjectPicker value={project} onChange={onProject} /></>}

      <div className={cn("tv-verdict", `is-${tone}`)} role="status" aria-live="polite">
        <Icon className="tv-verdict-icon" aria-hidden="true" />
        <div>
          <p className="tv-verdict-title">{undetermined ? "Viabilidad pendiente de estudio" : verdict.title}</p>
          <p>{undetermined ? "Falta estudiar el suelo y revisar el proyecto. Los datos disponibles todavía no permiten confirmar si puedes construir." : verdict.summary}</p>
        </div>
        {verdict.hazard && (
          <div className={cn("tv-hazard", `is-${HAZARD_INFO[verdict.hazard].tone}`)}>
            <span>Peligro sísmico del terreno</span>
            <strong>{HAZARD_INFO[verdict.hazard].label}</strong>
            <span className="tv-hazard-bar" aria-hidden="true">{["bajo", "moderado", "alto", "muy-alto"].map((h, i) => <i key={h} data-on={i <= ["bajo", "moderado", "alto", "muy-alto"].indexOf(verdict.hazard!)} />)}</span>
          </div>
        )}
      </div>

      {verdict.complete && (
        <details className="terrain-result-details" open={compact ? undefined : true}><summary>Ver condiciones y próximos estudios</summary><div className="tv-grid">
          <article className="tv-col is-danger">
            <h3><AlertTriangle className="size-5" aria-hidden="true" />Condiciones que requieren revisión</h3>
            {verdict.dangers.length ? <ul>{verdict.dangers.map(d => { const ConditionIcon = CONDITION_ICON[d.id] ?? AlertTriangle; return <li key={d.id} data-level={d.level} className="tv-condition"><ConditionIcon aria-hidden="true" /><div><strong>{d.title}</strong><span>{d.detail}</span></div></li>; })}</ul>
              : <p className="tv-none">No hay condiciones destacadas en esta selección de datos regionales. Esto no descarta peligro ni confirma aptitud para construir.</p>}
          </article>
          <article className="tv-col is-ok">
            <h3><Hammer className="size-5" aria-hidden="true" />Qué puedes hacer</h3>
            <ul>{verdict.canDo.map((s) => <li key={s}>{s}</li>)}</ul>
          </article>
          <article className="tv-col is-primary">
            <h3><ListChecks className="size-5" aria-hidden="true" />Qué debes hacer, en orden</h3>
            <ol>{verdict.mustDo.map((s) => <li key={s}>{s}</li>)}</ol>
          </article>
          <article className="tv-col is-warn">
            <h3><Ban className="size-5" aria-hidden="true" />Evita</h3>
            <ul>{verdict.avoid.map((s) => <li key={s}>{s}</li>)}</ul>
          </article>
        </div></details>
      )}
      {children}
      {!compact && <p className="tv-foot">Orientación preliminar para el punto elegido; no es una autorización de construcción.</p>}
    </section>
  );
}
