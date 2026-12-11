import { useEffect, useId, useRef, useState } from "react";
import { type ConstructionUse } from "@/features/terrain/construction";
import { ProjectPicker } from "./TerrainVerdict";
import { MapPin, Database } from "lucide-react";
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
      <p className="terrain-dialog-coordinates"><MapPin aria-hidden="true" /> {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</p>
      <ProjectPicker value={selected} onChange={setSelected} />
      <p className="terrain-dialog-public"><Database aria-hidden="true" /> Consulta de datos públicos · no ejecuta Savia.</p>
      <div className="terrain-dialog-actions"><button type="button" onClick={onCancel}>Cancelar</button><button type="submit" className="terrain-primary" disabled={selected === "unspecified"}>Consultar este punto</button></div>
    </form>
  </dialog>;
}
