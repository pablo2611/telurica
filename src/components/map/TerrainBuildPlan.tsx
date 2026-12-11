import { useId, useState, type CSSProperties } from "react";
import { MapPinned, Shovel, Leaf, Stamp, KeyRound, Plus, X } from "lucide-react";
import { buildingGuide } from "@/features/terrain/building-guide";
import type { ConstructionUse } from "@/features/terrain/construction";
const VISUAL_STEPS = [
  { icon: MapPinned, label: "Ubicación y uso", color: "--primary" },
  { icon: Shovel, label: "Suelo y diseño", color: "--warn" },
  { icon: Leaf, label: "Revisión ambiental", color: "--ok" },
  { icon: Stamp, label: "Permiso de obra", color: "--danger" },
  { icon: KeyRound, label: "Entrega y ocupación", color: "--chart-4" },
];
export function TerrainBuildPlan({ project }: { project: ConstructionUse }) {
  const guide = buildingGuide(project), id = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const step = selected == null ? null : guide.steps[selected];
  return <section className="terrain-build-plan" aria-labelledby="terrain-build-title">
    <header><p className="terrain-step-label">04 · Preparación de tu obra</p><h2 id="terrain-build-title">Cinco pasos para avanzar.</h2><p>Toca una etapa para ver qué preparar.</p></header>
    <ol className="terrain-build-cards">{guide.steps.map((step, index) => { const visual = VISUAL_STEPS[index]!, Icon = visual.icon; return <li key={step.id} style={{ "--step-color": `var(${visual.color})` } as CSSProperties}><button type="button" aria-expanded={selected === index} aria-controls={id} onClick={() => setSelected(selected === index ? null : index)}><span className="terrain-build-card-top"><span>{String(index + 1).padStart(2,"0")}</span><Plus aria-hidden="true" /></span><Icon className="terrain-build-card-icon" aria-hidden="true" /><strong>{visual.label}</strong><span>{step.tag}</span></button></li>; })}</ol>
    <div id={id} hidden={!step} className="terrain-build-selected" role="region" aria-label={step?.title ?? "Detalle de la etapa"}>{step && <><button type="button" onClick={() => setSelected(null)} aria-label="Cerrar etapa"><X aria-hidden="true" /></button><h3>{step.title}</h3><p>{step.short}</p><p>{step.action}</p><p className="terrain-build-rule">{step.rule}</p></>}</div>
    <p className="terrain-build-note">Etapas por revisar · los colores no indican permisos aprobados.</p>
  </section>;
}
