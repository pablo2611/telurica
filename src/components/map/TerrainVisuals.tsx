import { useMemo } from "react";
import type { EChartsOption } from "echarts";
import {
  ChartNoAxesCombined, CalendarDays, Activity, Building, ChevronRight, Droplets, FlaskConical, Gauge, GitFork, Layers, Mountain, Radar, Ruler, Waves, type LucideIcon,
} from "lucide-react";
import { EChart } from "@/components/charts/EChart";
import { baseChart } from "@/components/charts/theme";
import { cssColor } from "@/lib/css-color";
import { cn } from "@/lib/utils";
import { haversineKm } from "@/features/seismic/dedupe";
import { countByDay } from "@/features/seismic/stats";
import { nearbySeismicity } from "@/features/terrain/assessment";
import { fmtMag } from "@/features/seismic/format";
import type { SeismicEvent } from "@/features/seismic/types";
import { TERRAIN_PLACES, type SlopeZone, type TerrainPoint, type TerrainReading } from "@/features/terrain/assessment";
import { cityActivity, distanceBands, type CatalogRange } from "@/features/terrain/distance-bands";
import { mmiLabel, type FactorLevel, type SiteStudy, type StudyItem } from "@/features/terrain/site-study";
import { CONSTRUCTION_USES } from "@/features/terrain/construction";
import { VERDICT_INFO, type Verdict } from "@/features/terrain/verdict";
import { TerrainScanProgress, type ScanStages } from "./TerrainScanProgress";

const LEVEL_COLOR: Record<FactorLevel, string> = { alto: "var(--danger, #f0614f)", moderado: "var(--warn)", bajo: "var(--ok)", "sin-dato": "var(--muted-foreground)" };
const LEVEL_FILL: Record<FactorLevel, number> = { bajo: 1, moderado: 2, alto: 3, "sin-dato": 0 };
const LEVEL_TEXT: Record<FactorLevel, string> = { alto: "Alto", moderado: "Moderado", bajo: "Bajo", "sin-dato": "Sin dato" };
const FACTOR_META: Record<string, { label: string; icon: LucideIcon }> = {
  shaking: { label: "Sacudida", icon: Activity },
  frequency: { label: "Frecuencia", icon: Radar },
  fault: { label: "Falla", icon: GitFork },
  slope: { label: "Pendiente", icon: Mountain },
  "soft-soil": { label: "Suelo sin verificar", icon: Droplets },
};
const STUDY_LEVEL_STEP = { estandar: 1, reforzado: 2, ampliado: 3, incompleto: 0 } as const;
const STUDY_LEVEL_COLOR = { estandar: "var(--ok)", reforzado: "var(--warn)", ampliado: "var(--danger, #f0614f)", incompleto: "var(--muted-foreground)" } as const;

/** Medidor semicircular de tres tramos con aguja: estándar, reforzado, ampliado. */
function LevelGauge({ study }: { study: SiteStudy | null }) {
  const step = study ? STUDY_LEVEL_STEP[study.level] : 0;
  const angle = step === 0 ? -90 : -60 + (step - 1) * 60; // centro de cada tramo
  const arc = (from: number, to: number) => {
    const p = (deg: number) => { const r = (deg - 90) * Math.PI / 180; return `${100 + 80 * Math.cos(r)} ${100 + 80 * Math.sin(r)}`; };
    return `M ${p(from)} A 80 80 0 0 1 ${p(to)}`;
  };
  return (
    <svg viewBox="0 0 200 116" className="terrain-gauge" role="img" aria-label={study ? `Nivel de estudio: ${study.levelInfo.label}` : "Calculando el nivel de estudio"}>
      {[[-90, -31, "var(--ok)"], [-29, 29, "var(--warn)"], [31, 90, "var(--danger, #f0614f)"]].map(([a, b, color], i) => (
        <path key={i} d={arc(a as number, b as number)} fill="none" stroke={color as string} strokeWidth="14" strokeLinecap="round" opacity={step === i + 1 ? 1 : 0.25} />
      ))}
      <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: "100px 100px", transition: "transform .6s cubic-bezier(.22,1,.36,1)" }}>
        <line x1="100" y1="100" x2="100" y2="38" stroke="var(--foreground)" strokeWidth="3" strokeLinecap="round" />
      </g>
      <circle cx="100" cy="100" r="7" fill="var(--foreground)" />
    </svg>
  );
}

function Stat({ icon: Icon, label, value, hint }: { icon: LucideIcon; label: string; value: string; hint?: string | undefined }) {
  return (
    <div className="terrain-stat">
      <Icon className="size-4" aria-hidden="true" />
      <span className="terrain-stat-label">{label}</span>
      <strong className="num">{value}</strong>
      {hint && <span className="terrain-stat-hint">{hint}</span>}
    </div>
  );
}

interface PanelProps {
  scanKey: string; scanStages: ScanStages;
  study: SiteStudy | null; loading: boolean; reading: TerrainReading | null; radius: number;
  fault: { name: string; distanceKm: number } | null; nearbyCount: number | null; maxMagnitude: number | null; onDetails: () => void; verdict: Verdict;
}

/** Panel junto al mapa: medidor del nivel de estudio, factores en barras y cifras clave. */
export function TerrainSitePanel({ study, loading, reading, radius, fault, nearbyCount, maxMagnitude, onDetails, verdict, scanKey, scanStages }: PanelProps) {
  const max = study?.shaking?.max;
  return (
    <aside className="terrain-site-panel" aria-labelledby="terrain-answer-title" aria-busy={loading}>
      <TerrainScanProgress key={scanKey} {...scanStages} />
      <div className="terrain-gauge-wrap">
        <LevelGauge study={study} />
        <h2 id="terrain-answer-title">
          {study ? <>Nivel de estudio: <span style={{ color: STUDY_LEVEL_COLOR[study.level] }}>{study.levelInfo.label.replace("Estudio ", "")}</span></> : "Preparando el pre-diagnóstico…"}
        </h2>
        <p className="terrain-priority-note">Prioridad según los datos regionales disponibles. Suelo sin verificar; no determina aptitud ni seguridad.</p>
      </div>

      <a href="#veredicto" className={cn("terrain-panel-verdict", `is-${VERDICT_INFO[verdict.id].tone}`)}>
        <span>{verdict.complete ? CONSTRUCTION_USES[verdict.project].label : "¿Puedo construir aquí?"}</span>
        <strong>{loading ? "Actualizando este punto…" : verdict.title}</strong>
      </a>

      <ul className="terrain-factors" aria-label="Factores del sitio">
        {(study?.factors ?? []).filter((f, i, all) => all.findIndex((x) => x.id === f.id) === i).map((factor) => {
          const meta = FACTOR_META[factor.id] ?? { label: factor.label, icon: Layers };
          const Icon = meta.icon;
          return (
            <li key={factor.id} title={factor.why}>
              <Icon className="size-4 shrink-0" aria-hidden="true" style={{ color: LEVEL_COLOR[factor.level] }} />
              <span className="terrain-factor-name">{meta.label}</span>
              <span className="terrain-factor-bar" aria-hidden="true">
                {[1, 2, 3].map((n) => <i key={n} style={{ background: n <= LEVEL_FILL[factor.level] ? LEVEL_COLOR[factor.level] : undefined }} />)}
              </span>
              <span className="terrain-factor-level" style={{ color: LEVEL_COLOR[factor.level] }}>{LEVEL_TEXT[factor.level]}</span>
            </li>
          );
        })}
        {!study && [0, 1, 2, 3].map((i) => <li key={i} className="terrain-factor-skeleton" aria-hidden="true" />)}
      </ul>

      <div className="terrain-stats">
        <Stat icon={Activity} label="Sacudida máx." value={max ? mmiLabel(max.mmi).roman : loading ? "…" : "—"} hint={max ? mmiLabel(max.mmi).shaking : "desde 1960"} />
        <Stat icon={GitFork} label="Falla regional" value={fault ? (fault.distanceKm < 1 ? "<1 km" : `${Math.round(fault.distanceKm)} km`) : "—"} hint={fault?.name} />
        <Stat icon={Radar} label={`Sismos ≤ ${radius} km`} value={nearbyCount == null ? "…" : String(nearbyCount)} hint={maxMagnitude == null ? "en el período" : `magnitud máx. ${fmtMag(maxMagnitude)}`} />
        <Stat icon={Mountain} label="Pendiente" value={reading ? `${Math.round(reading.slopeDegrees)}°` : "…"} hint={reading ? `${Math.round(reading.elevation)} m de altura` : undefined} />
      </div>

      <button type="button" className="terrain-panel-more" onClick={onDetails}>Ver análisis completo<ChevronRight className="size-4" aria-hidden="true" /></button>
      <p className="terrain-panel-note">Orienta qué estudiar; no es un permiso ni certifica seguridad.</p>
    </aside>
  );
}

const escapeChartText = (value: string) => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

const MMI_COLORS = ["--mag-1", "--mag-2", "--mag-3", "--mag-4", "--mag-5"] as const;
const mmiColor = (mmi: number) => cssColor(MMI_COLORS[Math.min(4, Math.max(0, Math.floor(mmi) - 3))]!);

function ChartCard({ title, caption, children, id }: { title: string; caption: string; children: React.ReactNode; id?: string }) {
  const Icon = id === "chart-shaking" ? Waves : id === "chart-daily" ? Activity : id === "chart-cities" ? Building : id === "chart-slope" ? Mountain : id === "distance-title" ? Radar : ChartNoAxesCombined;
  return (
    <section className="terrain-chart-card" data-chart={id} aria-labelledby={id}>
      <h3 id={id}><Icon aria-hidden="true" />{title}</h3>
      <p>{caption}</p>
      {children}
    </section>
  );
}

/** Current catalog by Panama calendar day, filtered to the selected point and radius. */
export function DailyTerrainChart({ point, events, range, radius }: { point: TerrainPoint | null; events: SeismicEvent[] | undefined; range: CatalogRange | undefined; radius: number }) {
  const days = useMemo(() => point && events && range ? countByDay(nearbySeismicity(point, events, radius).nearby.map(row => row.event), range.start, range.end) : [], [point, events, range, radius]);
  const option = useMemo<EChartsOption>(() => { const b = baseChart(); return { textStyle: b.textStyle, grid: { left: 36, right: 12, top: 18, bottom: 32 }, tooltip: { ...b.tooltip, trigger: "axis" }, xAxis: { ...b.axis, type: "category", data: days.map(row => `${row.day.slice(8,10)}/${row.day.slice(5,7)}`), axisLabel: { ...b.axis.axisLabel, hideOverlap: true } }, yAxis: { ...b.axis, type: "value", minInterval: 1 }, series: [{ type: "bar", name: "Sismos del día", data: days.map(row => row.panama + row.maritima), itemStyle: { color: cssColor("--primary"), borderRadius: [4,4,0,0] }, barMaxWidth: 24 }] } as EChartsOption; }, [days]);
  return <ChartCard id="chart-daily" title="Cómo cambia la actividad" caption={`${radius} km alrededor de tu punto · cada barra representa un día.`}>{events !== undefined && range ? <EChart option={option} className="h-56" ariaLabel="Sismos por día alrededor del punto seleccionado" /> : <p className="terrain-chart-empty">Esperando registros del período…</p>}<span className="terrain-daily-total"><CalendarDays aria-hidden="true" /><strong>{events === undefined ? "—" : days.reduce((sum, row) => sum + row.panama + row.maritima, 0)}</strong> registros en el período</span></ChartCard>;
}

/** Cada punto es un sismo histórico: año, sacudida estimada en el sitio y magnitud (tamaño). */
export function ShakingHistoryChart({ study, loading }: { study: SiteStudy | null; loading: boolean }) {
  const rows = study?.shaking?.rows ?? [];
  const option = useMemo<EChartsOption>(() => {
    const b = baseChart();
    return {
      textStyle: b.textStyle, grid: { left: 44, right: 12, top: 18, bottom: 30 },
      tooltip: { ...b.tooltip, trigger: "item", formatter: (p: unknown) => {
        const d = (p as { data: [number, number, number, number, string] }).data;
        return `${d[0]} · magnitud ${d[2].toFixed(1)}<br/>Sacudida estimada ${mmiLabel(d[1]).roman} (${mmiLabel(d[1]).shaking})<br/>A ${Math.round(d[3])} km${d[4] ? `<br/>${escapeChartText(d[4])}` : ""}`;
      } },
      xAxis: { ...b.axis, type: "value", min: 1960, max: new Date().getFullYear() + 1, interval: 10, axisLabel: { ...b.axis.axisLabel, hideOverlap: true, formatter: (v: number) => (v % 20 === 0 || typeof window === "undefined" || window.innerWidth >= 640 ? String(v) : "") } },
      yAxis: { ...b.axis, type: "value", min: 1, max: 10, interval: 1, axisLabel: { ...b.axis.axisLabel, formatter: (v: number) => ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X+"][v] ?? "" } },
      series: [{
        type: "scatter",
        data: rows.map((r) => [new Date(r.event.occurredAtUtc).getUTCFullYear() + new Date(r.event.occurredAtUtc).getUTCMonth() / 12, Number(r.mmi.toFixed(2)), r.event.magnitude, r.distanceKm, r.event.place ?? ""]),
        symbolSize: (d: number[]) => Math.max(6, (d[2]! - 4) * 9),
        itemStyle: { color: (p: { data: number[] }) => mmiColor(p.data[1]!), opacity: 0.85, borderColor: cssColor("--background"), borderWidth: 1 },
        markLine: { silent: true, symbol: "none", lineStyle: { color: cssColor("--warn"), type: "dashed" }, label: { color: cssColor("--warn"), formatter: "Referencia estimada VI", position: "insideEndTop" }, data: [{ yAxis: 6 }] },
      }],
    } as EChartsOption;
  }, [rows]);
  return (
    <ChartCard id="chart-shaking" title="Sacudidas estimadas en el punto desde 1960" caption={loading ? "Consultando el historial del punto…" : !study?.shaking ? "Histórico pendiente; no significa ausencia de sismos." : `${rows.length} registros · 150 km · histórico complementado con los eventos recientes disponibles.`}>
      <EChart option={option} className="h-64" ariaLabel="Historial de sacudidas estimadas en el punto desde 1960" />
    </ChartCard>
  );
}

/** Sismos del catálogo por anillo de distancia (los mismos anillos del mapa). */
export function DistanceChart({ point, events, range, radius }: { point: TerrainPoint | null; events: SeismicEvent[] | undefined; range: CatalogRange | undefined; radius: number }) {
  const bands = useMemo(() => point ? distanceBands(point, radius, events, range) : [], [point, radius, events, range]);
  const option = useMemo<EChartsOption>(() => {
    const b = baseChart();
    return {
      textStyle: b.textStyle, grid: { left: 36, right: 12, top: 18, bottom: 30 }, tooltip: { ...b.tooltip, trigger: "axis" },
      xAxis: { ...b.axis, type: "category", data: bands.map((band) => band.innerKm === 0 ? `≤${band.outerKm}` : `${band.innerKm}–${band.outerKm}`), name: "km", nameGap: 6, axisLabel: { ...b.axis.axisLabel, interval: 0 } },
      yAxis: { ...b.axis, type: "value", minInterval: 1 },
      series: [{ type: "bar", name: "Sismos", barWidth: "52%", data: bands.map((band, i) => ({ value: band.count ?? 0, itemStyle: { color: cssColor("--primary", 1 - i * 0.2), borderRadius: [6, 6, 0, 0] } })),
        label: { show: true, position: "top", color: b.text, fontFamily: "IBM Plex Mono" } }],
    } as EChartsOption;
  }, [bands]);
  return (
    <ChartCard id="distance-title" title="Actividad por distancia" caption="Sismos del período en cada anillo del mapa.">
      {events === undefined ? <p className="terrain-chart-empty">Esperando el catálogo del período…</p> : <EChart option={option} className="h-56" ariaLabel="Número de sismos por anillo de distancia" />}
      <dl className="sr-only">{bands.map((band) => <div className="terrain-band" key={band.outerKm}><dt>{band.outerKm} km</dt><dd>{band.count ?? "pendiente"}</dd></div>)}</dl>
    </ChartCard>
  );
}

/** Magnitud frente a distancia al punto: lo cercano y fuerte destaca arriba a la izquierda. */
export function MagnitudeDistanceChart({ point, events, radius }: { point: TerrainPoint | null; events: SeismicEvent[] | undefined; radius: number }) {
  const rows = useMemo(() => !point || !events ? [] : events.flatMap((e) => {
    if (e.primary.magnitude == null) return [];
    const km = haversineKm(point.latitude, point.longitude, e.primary.latitude, e.primary.longitude);
    return km <= Math.max(radius, 50) ? [[Number(km.toFixed(1)), e.primary.magnitude, e.primary.depthKm]] : [];
  }), [point, events, radius]);
  const option = useMemo<EChartsOption>(() => {
    const b = baseChart();
    return {
      textStyle: b.textStyle, grid: { left: 40, right: 12, top: 18, bottom: 34 },
      tooltip: { ...b.tooltip, trigger: "item", formatter: (p: unknown) => { const d = (p as { data: number[] }).data; return `Magnitud ${d[1]!.toFixed(1)} a ${d[0]} km<br/>Profundidad ${d[2] == null ? "sin dato" : `${Math.round(d[2])} km`}`; } },
      xAxis: { ...b.axis, type: "value", name: "km", nameLocation: "end", min: 0, max: Math.max(radius, 50) },
      yAxis: { ...b.axis, type: "value", name: "Magnitud", min: (v: { min: number }) => Math.max(0, Math.floor(v.min)), splitNumber: 4 },
      visualMap: { show: false, dimension: 1, min: 2, max: 6, inRange: { color: MMI_COLORS.map((c) => cssColor(c)) } },
      series: [{ type: "scatter", data: rows, symbolSize: (d: number[]) => 5 + d[1]! * 2.2, itemStyle: { opacity: 0.85 },
        markArea: { silent: true, itemStyle: { color: cssColor("--primary", 0.06) }, data: [[{ xAxis: 0 }, { xAxis: radius }]] } }],
    } as EChartsOption;
  }, [rows, radius]);
  return (
    <ChartCard id="chart-magdist" title="Magnitud y distancia" caption={`${rows.length} sismos del período a menos de ${Math.max(radius, 50)} km. Zona sombreada = tu radio.`}>
      {rows.length ? <EChart option={option} className="h-56" ariaLabel="Magnitud de cada sismo frente a su distancia al punto" />
        : <p className="terrain-chart-empty">{events === undefined ? "Esperando el catálogo…" : "Sin sismos con magnitud cerca del punto en este período."}</p>}
    </ChartCard>
  );
}

/** Ciudades con más sismos a 25 km (30 días). Tocar una barra mueve el mapa a esa ciudad. */
export function CityActivityChart({ point, events, range, onChoose }: { point: TerrainPoint | null; events: SeismicEvent[] | undefined; range: CatalogRange | undefined; onChoose: (p: TerrainPoint) => void }) {
  const cities = useMemo(() => cityActivity(point, events, range, 30).filter((c) => (c.count ?? 0) > 0).sort((a, b) => (b.count ?? 0) - (a.count ?? 0)).slice(0, 8).reverse(), [point, events, range]);
  const option = useMemo<EChartsOption>(() => {
    const b = baseChart();
    return {
      textStyle: b.textStyle, grid: { left: 8, right: 36, top: 8, bottom: 8, containLabel: true }, tooltip: { ...b.tooltip, trigger: "axis" },
      xAxis: { ...b.axis, type: "value", show: false },
      yAxis: { ...b.axis, type: "category", data: cities.map((c) => c.name), axisLabel: { ...b.axis.axisLabel, fontFamily: "IBM Plex Sans, system-ui, sans-serif", fontSize: 13, color: cssColor("--foreground") } },
      series: [{ type: "bar", name: "Sismos a 25 km", barWidth: "60%", cursor: "pointer", data: cities.map((c) => ({ value: c.count, itemStyle: { color: cssColor("--chart-2"), borderRadius: [0, 6, 6, 0] } })),
        label: { show: true, position: "right", color: b.text, fontFamily: "IBM Plex Mono" } }],
    } as EChartsOption;
  }, [cities]);
  return (
    <ChartCard id="chart-cities" title="Ciudades con más actividad" caption="Sismos a 25 km de cada centro en 30 días. Toca una barra para ir a esa ciudad.">
      {cities.length ? <EChart option={option} className="h-64" ariaLabel="Sismos cerca de cada ciudad en 30 días" onClick={({ name }) => {
        const place = TERRAIN_PLACES.find((p) => p.name === name) ?? cities.find((c) => c.name === name);
        if (place) onChoose({ latitude: place.latitude, longitude: place.longitude, zoom: 14, name } as TerrainPoint);
      }} /> : <p className="terrain-chart-empty">{events === undefined ? "Esperando el catálogo…" : "Sin sismos cerca de las ciudades en 30 días."}</p>}
    </ChartCard>
  );
}

/** Cuadrícula 3 × 3 de pendientes alrededor del punto (celdas de 300 m). */
export function SlopeHeatmap({ zones, onMeasure, measuring }: { zones: SlopeZone[]; onMeasure: () => void; measuring: boolean }) {
  const ordered = [...zones].sort((a, b) => b.latitude - a.latitude || a.longitude - b.longitude);
  const color = (s: number) => s < 5 ? "var(--ok)" : s < 15 ? "var(--warn)" : "var(--danger, #f0614f)";
  return (
    <ChartCard id="chart-slope" title="Pendiente alrededor del punto" caption="Nueve celdas de 300 m alrededor del punto (centro). Verde: casi plano · ámbar: moderada · rojo: empinada.">
      {ordered.length === 9 ? (
        <div className="terrain-slope-heat" role="img" aria-label="Pendiente de las nueve celdas alrededor del punto">
          {ordered.map((z, i) => (
            <div key={i} style={{ background: `color-mix(in oklab, ${color(z.slope)} ${Math.min(85, 30 + z.slope * 2.5)}%, var(--surface))` }} className={cn(i === 4 && "is-center")}>
              <strong className="num">{Math.round(z.slope)}°</strong><span className="num">{Math.round(z.elevation)} m</span>
            </div>
          ))}
        </div>
      ) : (
        <button type="button" className="terrain-measure" onClick={onMeasure} disabled={measuring}><Ruler className="size-4" aria-hidden="true" />{measuring ? "Midiendo las pendientes…" : "Medir pendientes del entorno"}</button>
      )}
    </ChartCard>
  );
}

const STUDY_ICON: Record<string, LucideIcon> = { geotech: FlaskConical, vs30: Waves, liquefaction: Droplets, slope: Mountain, fault: GitFork, "site-response": Gauge, structure: Building };
const PRIORITY_LABEL = { prioritario: "Prioritario", requerido: "Requerido", recomendado: "Recomendado" } as const;

/** Estudios a pedir, como tarjetas con icono y prioridad; el detalle se abre al pulsar. */
export function StudiesGrid({ studies }: { studies: StudyItem[] }) {
  if (!studies.length) return null;
  return (
    <section className="terrain-studies" aria-labelledby="terrain-studies-title">
      <h2 id="terrain-studies-title">Estudios que debes pedir</h2>
      <ul>
        {studies.map((s) => {
          const Icon = STUDY_ICON[s.id] ?? FlaskConical;
          return (
            <li key={s.id} data-priority={s.priority}>
              <details>
                <summary>
                  <span className="terrain-study-icon" aria-hidden="true"><Icon className="size-5" /></span>
                  <span className="terrain-study-title">{s.title}</span>
                  <span className="terrain-study-priority">{PRIORITY_LABEL[s.priority]}</span>
                </summary>
                <p>{s.detail}</p>
                <p className="terrain-study-why">{s.why}</p>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
