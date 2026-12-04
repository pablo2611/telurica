import { BookOpen, Clock3 } from "lucide-react";
import { nearestRegionalFault, type TerrainPoint } from "@/features/terrain/assessment";
import { faultResearch, FAULT_RESEARCH_REVIEWED, FAULT_STUDIES, IGC_REPORTS_URL } from "@/data/fault-research";

export function TerrainFaultResearch({ point }: { point: TerrainPoint }) {
  const fault = nearestRegionalFault(point);
  const research = fault && faultResearch(fault.id);
  if (!fault || !research) return null;
  return <section className="terrain-fault-research" aria-label="Historia y estudios de la falla cercana">
    <div className="fault-research-heading"><BookOpen aria-hidden="true" /><div><p>La falla cercana · investigación disponible</p><h3>{fault.name}</h3><span>A unos {fault.distanceKm < 1 ? "menos de 1" : fault.distanceKm.toFixed(1)} km de la traza regional · {research.status}</span></div></div>
    <p className="fault-research-answer"><Clock3 aria-hidden="true" /><strong>Próximo sismo: fecha no determinable.</strong> No hay un tiempo de inactividad confirmado.</p>
    <details><summary>Ver movimientos documentados y estimaciones</summary><div className="fault-research-evidence">
      <article><h4>¿Cuál fue el último movimiento?</h4><p>{research.lastMovement}</p></article>
      <article><h4>¿Cada cuánto podría ocurrir?</h4><p>{research.recurrence}</p></article>
      <article><h4>Qué sigue sin resolverse</h4><p>{research.uncertainty}</p></article>
      <div><h4>Leer las investigaciones</h4>{research.studies.length ? <ul>{research.studies.map(key => { const study = FAULT_STUDIES[key]; return <li key={key}><a href={study.url} target="_blank" rel="noreferrer">{study.title}</a><span>{study.authors} · {study.date} · {study.kind}</span></li>; })}</ul> : <p>No hay un estudio específico verificado en esta selección.</p>}
        <p><a href={IGC_REPORTS_URL} target="_blank" rel="noreferrer">IGC-UP: sismos revisados y preliminares de los últimos siete días</a></p>
        <small>Bibliografía revisada el {FAULT_RESEARCH_REVIEWED}. Los estudios son referencias fechadas; el catálogo de eventos se actualiza aparte cada minuto con la página abierta. No se atribuyen los sismos a una falla por cercanía.</small>
      </div>
    </div></details>
  </section>;
}
