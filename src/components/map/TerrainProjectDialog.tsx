import { useEffect, useId, useRef, useState } from "react";
import { CONSTRUCTION_USES, type ConstructionUse } from "@/features/terrain/construction";
import type { TerrainPoint } from "@/features/terrain/assessment";

export function TerrainProjectDialog({ point, project, onConfirm, onCancel }: { point: TerrainPoint; project: ConstructionUse; onConfirm: (project: ConstructionUse) => void; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [selected, setSelected] = useState(project);
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close(); }, []);
  return <dialog ref={ref} className="terrain-project-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} onCancel={onCancel}>
    <form onSubmit={event => { event.preventDefault(); if (selected !== "unspecified") onConfirm(selected); }}>
      <h1 id={`${id}-title`}>¿Qué quieres construir aquí?</h1>
      <p id={`${id}-description`}>Elige el proyecto para orientar los estudios del punto seleccionado.</p>
      <p className="terrain-dialog-coordinates">{point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</p>
      <label htmlFor={`${id}-project`}>Tipo de construcción</label>
      <select id={`${id}-project`} autoFocus required value={selected === "unspecified" ? "" : selected} onChange={event => setSelected(event.target.value as ConstructionUse)}>
        <option value="" disabled>Selecciona una opción</option>
        {Object.entries(CONSTRUCTION_USES).filter(([key]) => key !== "unspecified").map(([key, use]) => <option key={key} value={key}>{use.label}</option>)}
      </select>
      <p>Después verás la carga y el nivel de estudio regional. La aptitud depende de estudios locales del suelo.</p>
      <div className="terrain-dialog-actions"><button type="button" onClick={onCancel}>Cancelar</button><button type="submit" className="terrain-primary" disabled={selected === "unspecified"}>Analizar este punto</button></div>
    </form>
  </dialog>;
}
