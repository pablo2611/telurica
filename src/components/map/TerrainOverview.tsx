import { Activity, Building2, Trees, MapPin, HelpCircle } from "lucide-react";
import { describeSlope } from "@/features/terrain/slope-reading";
import { SlopeIllustration } from "./TerrainSlopeReading";
import type { TerrainPoint, TerrainReading } from "@/features/terrain/assessment";
import { nearestRegionalFault, nearbySeismicity } from "@/features/terrain/assessment";
import { observationTone, type LandContext } from "@/features/terrain/visual-context";
import type { SeismicPayload } from "@/features/seismic/types";
import { fmtDate, fmtDateTime, fmtMag } from "@/features/seismic/format";

interface Props { point: TerrainPoint; reading: TerrainReading | null; land: LandContext; data: SeismicPayload | undefined; failed: boolean; fetching: boolean; radius: number; onRefresh: () => void }
export function TerrainOverview({ point, reading, land, data, failed, fetching, radius, onRefresh }: Props) {
  const available = !failed && data?.sources.some(source => ["usgs", "emsc"].includes(source.id) && ["operativa", "con_retraso"].includes(source.state));
  const stats = available && data ? nearbySeismicity(point, data.events, radius) : null;
  const fault = nearestRegionalFault(point);
  const slopeTone = observationTone("slope", reading?.slopeDegrees ?? null);
  const slope = reading ? describeSlope(reading.slopeDegrees) : null;
  const faultTone = observationTone("faults", fault?.distanceKm ?? null);
  const Icon = land.kind === "urban" ? Building2 : ["unknown", "mixed", "other"].includes(land.kind) ? HelpCircle : Trees;
  const start = data ? Date.parse(data.range.start) : 0, end = data ? Date.parse(data.range.end) : 0;
  const bins = Array<number>(12).fill(0);
  for (const row of stats?.nearby ?? []) {
    const time = Date.parse(row.event.primary.occurredAtUtc);
    if (end > start && time >= start && time <= end) bins[Math.min(11, Math.floor((time - start) / (end - start) * 12))]!++;
  }
  const max = Math.max(1, ...bins);
  return <section className="terrain-overview" aria-labelledby="terrain-overview-title">
    <div className="terrain-watch-heading"><div><p className="terrain-kicker">Lectura rápida del entorno</p><h2 id="terrain-overview-title">Qué sabemos de este lugar.</h2></div><button type="button" disabled={fetching} onClick={onRefresh}>{fetching ? "Sincronizando…" : "Actualizar ahora"}</button></div>
    <p className="terrain-watch-status" role="status">{available && data ? `Catálogo actualizado: ${fmtDateTime(data.generatedAt)} · Panamá` : fetching ? "Consultando las fuentes…" : "Catálogo sin datos disponibles; no equivale a cero sismos."}</p>
    <div className="terrain-readout-grid">
      <article className="terrain-readout" data-tone="unknown"><Icon aria-hidden="true" /><h3>Tipo de entorno</h3><strong>{land.label}</strong><span className="terrain-status-chip">{land.kind === "unknown" ? "Sin clasificar" : land.sourceLabel ?? "Cartografía OSM"}</span><p>{land.evidence}</p></article>
      <article className="terrain-readout" data-tone={slopeTone}><h3>Inclinación del suelo</h3><strong>{slope?.label ?? "Sin dato"}</strong>{reading && slope && <><div className="terrain-slope-summary-art"><SlopeIllustration degrees={reading.slopeDegrees} /></div><p>Equivale a <b>{slope.riseText} de desnivel por cada 10 m horizontales</b>.</p><details><summary>Ver medición técnica</summary><p>{reading.slopeDegrees.toFixed(1)}° · modelo regional sobre 300 m. No mide la estabilidad del suelo.</p></details></>}</article>
      <article className="terrain-readout" data-tone={faultTone}><MapPin aria-hidden="true" /><h3>Falla regional más cercana</h3><strong>{fault ? fault.distanceKm < 1 ? "Menos de 1 km" : `~${Math.round(fault.distanceKm)} km` : "Sin dato"}</strong><span className="terrain-status-chip">Distancia orientativa</span><p>{fault?.name ?? "Traza no disponible"}. Distancia orientativa; no predice una ruptura.</p></article>
    </div>
    <div className="terrain-activity-chart"><div><Activity aria-hidden="true" /><h3>Sismos registrados cerca</h3><strong>{stats ? stats.count : "—"}<small>en {radius} km</small></strong><p>Magnitud máxima: {stats ? fmtMag(stats.maxMagnitude) : "sin dato"}</p></div><div><div className="terrain-chart-bars" role="img" aria-label={stats ? `Sismos en doce intervalos iguales del período: ${bins.join(", ")}. No son probabilidades.` : "Gráfica sin datos disponibles"}>{bins.map((count, index) => <div key={index}><span>{stats ? count : "—"}</span><i style={{ height: `${stats ? count / max * 100 : 0}%` }} /></div>)}</div><div className="terrain-chart-dates"><span>{data ? fmtDate(data.range.start) : "Inicio"}</span><span>{data ? fmtDate(data.range.end) : "Fin"}</span></div><p>Altura de las barras = registros del catálogo, no peligro futuro.</p></div></div>
    <div className="terrain-pending-decision"><HelpCircle aria-hidden="true" /><div><strong>¿Puedo construir aquí? · Sin determinar</strong><p>Faltan estudios del suelo y amenaza local. La distancia a una falla y la pendiente no bastan para evaluar un terreno.</p></div></div>
  </section>;
}
