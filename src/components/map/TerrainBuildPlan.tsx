import { MapPinned, Shovel, Leaf, Stamp, KeyRound } from "lucide-react";
import { buildingGuide } from "@/features/terrain/building-guide";
import type { ConstructionUse } from "@/features/terrain/construction";
const STEP_ICONS = [MapPinned, Shovel, Leaf, Stamp, KeyRound];
export function TerrainBuildPlan({ project }: { project: ConstructionUse }) {
  const guide = buildingGuide(project);
  return <section className="terrain-build-plan" aria-labelledby="terrain-build-title">
    <header><p className="terrain-step-label">03 · Tu camino para construir</p><h2 id="terrain-build-title">Qué necesitas preparar.</h2><p>Una guía para {project === "unspecified" ? "tu proyecto" : guide.project.toLowerCase()}. Los trámites concretos deben confirmarse para el lote.</p></header>
    <ol className="terrain-build-steps">{guide.steps.map((step, index) => { const Icon = STEP_ICONS[index] ?? Stamp; return <li key={step.id}><details><summary><span className="terrain-build-symbol"><Icon aria-hidden="true" /><span>{index + 1}</span></span><span className="terrain-build-copy"><strong>{step.title}</strong><span>{step.short}</span></span><span className="terrain-build-tag">{step.tag}</span></summary><div className="terrain-build-detail"><h3>Qué hacer</h3><p>{step.action}</p><h3>Regla que debes revisar</h3><p>{step.rule}</p></div></details></li>; })}</ol>
    <p className="terrain-build-note">El mapa orienta el análisis. Los estudios del suelo, el proyecto firmado y las autorizaciones se verifican por separado.</p>
  </section>;
}
