import { useQuery } from "@tanstack/react-query";
import { getGroundContext } from "@/features/terrain/ground-context.functions";
import { GROUND_SOURCE } from "@/features/terrain/ground-context";
import { fmtDateTime } from "@/features/seismic/format";
import type { TerrainPoint } from "@/features/terrain/assessment";
import { useHydrated } from "@/hooks/use-hydrated";

export function TerrainGroundEvidence({ point }: { point: TerrainPoint }) {
  const hydrated = useHydrated();
  const query = useQuery({ queryKey: ["ground-context", point.latitude, point.longitude], queryFn: () => getGroundContext({ data: { latitude: point.latitude, longitude: point.longitude } }), enabled: hydrated, staleTime: query => query.state.data?.status === "unavailable" ? 60000 : 6 * 3600000, gcTime: 6 * 3600000, retry: false });
  const data = query.data;
  return <section className="terrain-ground-evidence" aria-label="Materiales del terreno según MiAmbiente">
    <h3>Materiales cartografiados</h3>
    {query.isPending ? <p role="status">Consultando MiAmbiente…</p> : data?.status === "available" ? <>
      <p><strong>{[...new Set(data.units.map(unit => unit.formation ?? unit.symbol ?? "Unidad sin nombre"))].join(" · ")}</strong></p>
      <p>MiAmbiente · mapa regional 1:250.000 · edición hidrogeológica 2025.</p>
      <details><summary>Ver composición, agua y fuentes</summary>
        {data.units.map(unit => <article key={unit.id}><h4>{unit.formation ?? "Unidad cartográfica"} {unit.symbol && `· ${unit.symbol}`}</h4><p>{unit.materials ?? "La fuente no describe los materiales."}</p><p>Período geológico: {unit.period ?? "no informado"}.</p><p><strong>Unidad hidrogeológica {unit.hydroCode ?? "sin código"}:</strong> {unit.hydroDescription ?? "Sin descripción publicada."}</p></article>)}
        {data.nearbyUnits.length > 1 && <p>El entorno de 300 m intersecta varias unidades: {data.nearbyUnits.join(" · ")}. Puede haber un límite cartográfico próximo; no es una frontera de seguridad.</p>}
        {!data.neighborhoodComplete && <p>No se confirmó toda la consulta del entorno. No se interpreta como uniformidad del terreno.</p>}
        <p>La formación regional describe materiales cartografiados, no el perfil de suelo bajo la obra. La unidad hidrogeológica no informa la profundidad del agua en esta parcela. Faltan sondeos, SPT/CPT o Vs30 y nivel freático medido.</p>
        <p>Consulta: {fmtDateTime(data.retrievedAt)} · Panamá. La edición del mapa no es la fecha de una inspección del terreno; la antigüedad específica de su base geológica no está detallada en el servicio.</p>
        <a href={GROUND_SOURCE} target="_blank" rel="noreferrer">Capa oficial y campos publicados</a>
      </details>
    </> : <p>{data?.status === "no-coverage" ? "La capa oficial no devolvió una unidad en estas coordenadas." : "MiAmbiente no respondió. No se inventa un material ni se reutiliza el del punto anterior."} <button type="button" onClick={() => void query.refetch()}>Reintentar</button></p>}
    <p className="terrain-ground-limit">Cartografía regional disponible ≠ suelo de cimentación ensayado.</p>
  </section>;
}
