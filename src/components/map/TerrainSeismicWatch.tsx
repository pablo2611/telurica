import { useEffect, useState } from "react";
import type { SeismicPayload } from "@/features/seismic/types";
import type { GroundMaterial, SeismicSurfaceMetric } from "@/features/terrain/seismic-context";
import { GROUND_CONTEXT } from "@/features/terrain/seismic-context";
import { nearestRegionalFault, nearbySeismicity, type TerrainPoint } from "@/features/terrain/assessment";
import { fmtDateTime, fmtMag, placeOf } from "@/features/seismic/format";

interface Props { point: TerrainPoint; data: SeismicPayload | undefined; fetching: boolean; failed: boolean; radius: number; enabled: boolean; onToggle: () => void; metric: SeismicSurfaceMetric; onMetric: (metric: SeismicSurfaceMetric) => void; onRefresh: () => void }
export function TerrainSeismicWatch({ point, data, fetching, failed, radius, enabled, onToggle, metric, onMetric, onRefresh }: Props) {
  const [ground, setGround] = useState<GroundMaterial>("unknown");
  useEffect(() => setGround("unknown"), [point.longitude, point.latitude]);
  const activeSources = data?.sources.filter(source => ["usgs", "emsc"].includes(source.id) && ["operativa", "con_retraso"].includes(source.state)).length ?? 0;
  const usable = !!data && activeSources > 0 && !failed;
  const stats = usable ? nearbySeismicity(point, data.events, radius) : null;
  const fault = nearestRegionalFault(point);
  const latest = stats?.nearby[0];
  return <section className="terrain-seismic-watch" aria-labelledby="terrain-seismic-title">
    <div className="terrain-watch-heading"><div><p className="terrain-kicker">Seguimiento sísmico · página abierta</p><h2 id="terrain-seismic-title">El entorno cambia. La ficha se actualiza.</h2></div><button type="button" onClick={onRefresh} disabled={fetching}>{fetching ? "Sincronizando…" : "Actualizar ahora"}</button></div>
    <p className="terrain-watch-status" role="status">{!usable ? fetching ? "Consultando el catálogo consolidado…" : "Sin datos confirmados disponibles; no equivale a ausencia de sismos." : `${activeSources}/2 fuentes disponibles · última consulta ${fmtDateTime(data.generatedAt)} · hora de Panamá${fetching ? " · actualizando" : ""}`}</p>
    <div className="terrain-watch-grid">
      <article><h3>Actividad observada en {radius} km</h3><strong>{stats ? `${stats.count} registros` : "Sin dato"}</strong><p>Magnitud máxima: {stats ? fmtMag(stats.maxMagnitude) : "sin dato"}. El número de registros no es una probabilidad de un próximo sismo.</p>{latest && <p>Más reciente: {placeOf(latest.event)} · M {fmtMag(latest.event.primary.magnitude)} · {latest.distanceKm.toFixed(1)} km del punto · {fmtDateTime(latest.event.primary.occurredAtUtc)}.</p>}</article>
      <article><h3>Traza cortical regional más cercana</h3><strong>{fault?.name ?? "Sin dato"}</strong><p>{fault ? `Distancia aproximada: ${Math.round(fault.distanceKm)} km. ` : ""}La distancia a una traza simplificada no identifica una ruptura futura ni una franja apta para construir. Verifica la cartografía local.</p></article>
      <article><label htmlFor="terrain-ground">Material del suelo · declarado por ti</label><select id="terrain-ground" value={ground} onChange={event => setGround(event.target.value as GroundMaterial)}><option value="unknown">No lo sé / sin estudio</option><option value="rock">Roca aparente</option><option value="soft">Sedimentos blandos</option><option value="fill">Relleno artificial</option></select><strong>{GROUND_CONTEXT[ground].title}</strong><p>{GROUND_CONTEXT[ground].detail}</p></article>
    </div>
    <div className="terrain-watch-map-controls"><button type="button" aria-pressed={enabled} onClick={onToggle}>{enabled ? "Ocultar capa sísmica" : "Mostrar capa sísmica"}</button><label htmlFor="terrain-seismic-metric">Colores del mapa<select id="terrain-seismic-metric" value={metric} onChange={event => onMetric(event.target.value as SeismicSurfaceMetric)}><option value="activity">Recuento observado · celdas de 1 km</option><option value="faults">Distancia a trazas regionales</option></select></label></div>
    <p>La capa cubre 7 × 7 km alrededor del punto; se recalcula con el catálogo y el período elegidos. Selecciona una celda en el mapa para ver sus valores. El color rojo significa más registros o menor distancia, según la leyenda; no una prohibición de construir.</p>
    <details><summary>Qué repercusiones se pueden evaluar</summary><p>La sacudida depende de la magnitud, distancia a la ruptura y condiciones del suelo, entre otros factores. Sin modelo de movimiento del suelo y caracterización local no se calcula intensidad en tu parcela ni daño de un edificio. Las alturas OSM no informan materiales, cimentación, vulnerabilidad ni cumplimiento de normas.</p><p>El seguimiento actualiza observaciones cada 60 segundos mientras la página está visible y tras señales nuevas de EMSC/USGS. Hay latencia de publicación; no es alerta temprana ni detección de sacudida en el predio.</p><a href="https://www.usgs.gov/programs/earthquake-hazards/science/2023-national-seismic-hazard-model-whats-shaking" target="_blank" rel="noopener noreferrer">USGS · magnitud, distancia y condiciones del suelo</a><a href="https://maps.openquake.org/map/gshm-v2026_1/" target="_blank" rel="noopener noreferrer">GEM · amenaza probabilística a largo plazo</a></details>
  </section>;
}
