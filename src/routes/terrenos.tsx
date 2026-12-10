import { TerrainConstruction } from "@/components/map/TerrainConstruction";
import { TerrainProjectDialog } from "@/components/map/TerrainProjectDialog";
import { TerrainGroundEvidence } from "@/components/map/TerrainGroundEvidence";
import { TerrainFaultResearch } from "@/components/map/TerrainFaultResearch";
import { CityActivityChart, DistanceChart, MagnitudeDistanceChart, ShakingHistoryChart, SlopeHeatmap, StudiesGrid, TerrainSitePanel } from "@/components/map/TerrainVisuals";
import { CONSTRUCTION_USES, type ConstructionUse } from "@/features/terrain/construction";
import { TerrainSavia } from "@/components/map/TerrainSavia";
import { terrainReportSnapshot, type MapCapture, type TerrainReportInput } from "@/features/terrain/report";
import type { AssistantReply } from "@/features/assistant/contract";
import { TerrainOverview } from "@/components/map/TerrainOverview";
import { TerrainSlopeGrid } from "@/components/map/TerrainSlopeGrid";
import { TerrainLegend } from "@/components/map/TerrainLegend";
import { UNKNOWN_LAND, type LandContext } from "@/features/terrain/visual-context";
import type { SeismicSurfaceMetric } from "@/features/terrain/seismic-context";
import { createClientOnlyFn } from "@tanstack/react-start";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Bot, Building2, Download, LocateFixed, MapPin, Printer } from "lucide-react";
import { TerrainExplorer } from "@/components/map/TerrainExplorer";
import { seismicQuery } from "@/features/seismic/queries";
import { periodStart, type PeriodId } from "@/features/seismic/periods";
import { findProvince } from "@/features/seismic/geo";
import { fmtDateTime, fmtMag } from "@/features/seismic/format";
import { terrainConclusion, nearbySeismicity, nearestRegionalFault, pointProblem, terrainRecommendations, TERRAIN_PLACES, type SlopeZone, type TerrainPoint, type TerrainReading } from "@/features/terrain/assessment";
import { useHydrated } from "@/hooks/use-hydrated";
import { getSiteHistory } from "@/features/terrain/site-history.functions";
import { siteStudy } from "@/features/terrain/site-study";
import { TerrainSiteStudy } from "@/components/map/TerrainSiteStudy";
import { TerrainVerdict } from "@/components/map/TerrainVerdict";
import { constructionVerdict } from "@/features/terrain/verdict";

const createTerrainPdf = createClientOnlyFn(async (report: Parameters<typeof import("@/features/terrain/pdf.client").terrainPdf>[0], image: MapCapture) => (await import("@/features/terrain/pdf.client")).terrainPdf(report, image));

export const Route = createFileRoute("/terrenos")({
  validateSearch: (search: Record<string, unknown>): { lat?: number; lon?: number } => {
    const lat = search["lat"] == null ? NaN : Number(search["lat"]), lon = search["lon"] == null ? NaN : Number(search["lon"]);
    return Number.isFinite(lat) && Number.isFinite(lon) && !pointProblem({ latitude: lat, longitude: lon }) ? { lat, lon } : {};
  },
  head: () => ({ meta: [{ title: "Explorar terrenos de Panamá · Telúrica" }, { name: "description", content: "Evaluación sísmica previa a construir: fallas regionales, eventos recientes y estudios pendientes para casas, edificios y empresas en Panamá." }] }),
  component: Terrenos,
});

const readElevation = createClientOnlyFn(async (point: TerrainPoint, signal: AbortSignal) => (await import("@/features/terrain/elevation.client")).readTerrain(point, signal));

const readCover = createClientOnlyFn(async (point: TerrainPoint, signal: AbortSignal) => (await import("@/features/terrain/landcover.client")).readLandCover(point, signal));

const readZones = createClientOnlyFn(async (point: TerrainPoint, signal: AbortSignal) => (await import("@/features/terrain/elevation.client")).readSlopeZones(point, signal));

const EMPTY_EVENTS: import("@/features/seismic/types").SeismicEvent[] = [];

function Terrenos() {
  const hydrated = useHydrated();
  const navigate = useNavigate({ from: "/terrenos" });
  const search = Route.useSearch();
  const [point, setPoint] = useState<TerrainPoint | null>(() => search.lat != null && search.lon != null ? { latitude: search.lat, longitude: search.lon, zoom: 16 } : { ...TERRAIN_PLACES[0] });
  const [latitude, setLatitude] = useState(() => (search.lat ?? TERRAIN_PLACES[0].latitude).toString());
  const [longitude, setLongitude] = useState(() => (search.lon ?? TERRAIN_PLACES[0].longitude).toString());
  const [error, setError] = useState("");
  const [gpsPending, setGpsPending] = useState(false);
  const alive = useRef(true);
  const [seismicOverlay, setSeismicOverlay] = useState(true);
  const [seismicMetric, setSeismicMetric] = useState<SeismicSurfaceMetric>("activity");
  const [satellite, setSatellite] = useState(true);
  const [landContext, setLandContext] = useState<LandContext>(UNKNOWN_LAND);
  const [coverContext, setCoverContext] = useState<LandContext>(UNKNOWN_LAND);
  const [slopeVisible, setSlopeVisible] = useState(false);
  const [buildings, setBuildings] = useState(true);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [project, setProject] = useState<ConstructionUse>("unspecified");
  const [pendingPoint, setPendingPoint] = useState<TerrainPoint | null>(null);
  const [scanRevision, setScanRevision] = useState(0);
  const [period, setPeriod] = useState<PeriodId>("30d");
  const [radius, setRadius] = useState<5 | 25 | 50>(25);
  const captureRef = useRef<(() => Promise<MapCapture>) | null>(null);
  const analysisRef = useRef<(() => Promise<AssistantReply | null>) | null>(null);
  const [analysis, setAnalysis] = useState<AssistantReply | null>(null);
  const [exportStage, setExportStage] = useState("");
  const [exportError, setExportError] = useState("");
  const selectionVersion = useRef(""); selectionVersion.current = point ? `${point.latitude}:${point.longitude}` : "";
  const latestReport = useRef<TerrainReportInput | null>(null);
  const [zones, setZones] = useState<SlopeZone[]>([]);
  const [zonesState, setZonesState] = useState("");
  const zoneRequest = useRef<AbortController | null>(null);
  const [pointReading, setReading] = useState<(TerrainReading & { locationKey: string }) | null>(null);
  const locationKey = point ? `${point.latitude}:${point.longitude}` : "";
  const reading = pointReading?.locationKey === locationKey ? pointReading : null;
  const [elevationState, setElevationState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [elevationError, setElevationError] = useState("");
  const catalog = useQuery({ ...seismicQuery(periodStart(period)), enabled: !!point, refetchInterval: 60_000, refetchIntervalInBackground: false, refetchOnWindowFocus: true, staleTime: 30_000, placeholderData: () => undefined, retry: false });
  const sourcesAvailable = !!catalog.data?.sources.some(source => ["usgs", "emsc"].includes(source.id) && ["operativa", "con_retraso"].includes(source.state));
  const statistics = useMemo(() => point && sourcesAvailable && catalog.data ? nearbySeismicity(point, catalog.data.events, radius) : null, [point, sourcesAvailable, catalog.data, radius]);
  const fault = useMemo(() => point ? nearestRegionalFault(point) : null, [point]);
  const mapEvents = useMemo(() => statistics?.nearby.map(row => row.event) ?? EMPTY_EVENTS, [statistics]);
  const recommendations = terrainRecommendations(reading);
  // Historial sísmico desde 1960 (servidor, caché compartida ~5 km / 6 h) para el pre-diagnóstico del sitio.
  const historyKey = point ? [Math.round(point.latitude * 20) / 20, Math.round(point.longitude * 20) / 20] as const : null;
  const siteHistory = useQuery({
    queryKey: ["site-history", historyKey?.[0] ?? null, historyKey?.[1] ?? null],
    queryFn: () => getSiteHistory({ data: { latitude: point!.latitude, longitude: point!.longitude } }),
    enabled: hydrated && !!point, staleTime: 6 * 3600_000, gcTime: 6 * 3600_000, retry: false, refetchOnWindowFocus: false,
  });
  const study = useMemo(() => point ? siteStudy(point, reading, siteHistory.data ?? null, project) : null, [point, reading, siteHistory.data, project]);
  const verdict = useMemo(() => constructionVerdict(study, project), [study, project]);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    if (!point) return;
    const controller = new AbortController();
    zoneRequest.current?.abort(); setZones([]); setZonesState("");
    setCoverContext(UNKNOWN_LAND);
    setReading(null); setElevationState("loading"); setElevationError("");
    // The point is already confirmed: start both independent reads immediately.
    void Promise.resolve(readCover(point, controller.signal)).then(value => { if (value && !controller.signal.aborted) setCoverContext(value); }).catch(() => { /* Unknown remains explicit if coverage is unavailable. */ });
      void Promise.resolve(readElevation(point, controller.signal))
        .then(value => { if (value && !controller.signal.aborted) { setReading({ ...value, locationKey: `${point.latitude}:${point.longitude}` }); setElevationState("ready"); } })
        .catch(reason => { if (!controller.signal.aborted) { setElevationState("error"); setElevationError(reason instanceof Error ? reason.message : "La elevación no está disponible."); } });
    return () => { controller.abort(); };
  }, [point, scanRevision]);

  useEffect(() => () => zoneRequest.current?.abort(), []);
  /** Mide las nueve celdas de pendiente. Con showOnMap también cambia el mapa a la capa de pendientes. */
  async function analyzeZones(showOnMap = true) {
    if (!point) return;
    zoneRequest.current?.abort();
    const controller = new AbortController(); zoneRequest.current = controller;
    if (showOnMap) { setSeismicOverlay(false); setSlopeVisible(true); }
    setZonesState("Calculando pendientes del entorno…");
    try { const result = await readZones(point, controller.signal); if (result && !controller.signal.aborted) { setZones(result); setZonesState("Nueve áreas coloreadas a partir de mediciones regionales. Toca un cuadro para ver su condición."); } }
    catch { if (!controller.signal.aborted) setZonesState("No se completó el análisis de pendientes. No se muestran zonas parciales como resultado completo."); }
  }
  // La cuadrícula de pendientes se mide sola cuando el relieve del punto está listo.
  useEffect(() => {
    if (elevationState === "ready" && zones.length === 0 && !zonesState) void analyzeZones(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elevationState, point]);
  function choose(next: TerrainPoint) {
    const problem = pointProblem(next);
    if (problem) { setError(problem); return; }
    setPendingPoint(next);
  }
  function confirmPoint(next: TerrainPoint, use: ConstructionUse) {
    setPendingPoint(null); setProject(use); setScanRevision(value => value + 1);
    zoneRequest.current?.abort(); setZones([]); setZonesState("");
    setAnalysis(null); setLandContext(UNKNOWN_LAND); setCoverContext(UNKNOWN_LAND); setSlopeVisible(false);
    setError(""); setReading(null); setElevationState("loading"); setPoint(next); setLatitude(next.latitude.toFixed(6)); setLongitude(next.longitude.toFixed(6));
    void navigate({ search: { lat: Number(next.latitude.toFixed(6)), lon: Number(next.longitude.toFixed(6)) }, replace: true, resetScroll: false });
  }
  function locate() {
    if (!navigator.geolocation) { setError("Este navegador no ofrece ubicación. Puedes escribir las coordenadas."); return; }
    setGpsPending(true); setError("");
    navigator.geolocation.getCurrentPosition(position => {
      if (!alive.current) return;
      setGpsPending(false); choose({ longitude: position.coords.longitude, latitude: position.coords.latitude, zoom: 15 });
    }, () => { if (alive.current) { setGpsPending(false); setError("No se pudo obtener tu ubicación. Puedes elegir un punto o escribir sus coordenadas."); } }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!latitude.trim() || !longitude.trim()) { setError("Escribe ambas coordenadas."); return; }
    choose({ latitude: Number(latitude.replace(",", ".")), longitude: Number(longitude.replace(",", ".")), zoom: 15 });
  }
  const province = point ? findProvince(point.longitude, point.latitude) : null;
  const prompt = point ? `Ayúdame a preparar los estudios necesarios antes de construir en ${province ?? "Panamá"}. Uso previsto: ${CONSTRUCTION_USES[project].label}. Punto de referencia: ${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}. Prioriza fallas próximas, historial de eventos, magnitudes, profundidades y distancias para orientar suelo, cimentación y estructura. No dispongo de sondeos ni microzonificación. No certifiques aptitud ni probabilidades para este terreno.` : "";

  latestReport.current = point ? { point, province, radius, reading, zones, study, land: landContext.kind !== "unknown" ? landContext : coverContext, projectType: project, catalog: catalog.data, dataAvailable: sourcesAvailable && !catalog.isError, analysis, layer: seismicOverlay ? seismicMetric === "faults" ? "Trazas regionales de falla" : "Radio de consulta, fallas regionales y eventos registrados" : slopeVisible ? "Zonas orientativas de inclinación" : "Sin observaciones superpuestas" } : null;
  async function exportPdf(openViewer = false) {
    if (!point || exportStage) return;
    const version = selectionVersion.current;
    const viewer = openViewer ? window.open("about:blank", "_blank") : null;
    if (viewer) { viewer.opener = null; viewer.document.title = "Preparando informe de Telúrica"; viewer.document.body.textContent = "Preparando el mapa, los datos y el análisis de Savia. Puedes volver a Telúrica mientras termina."; }
    setExportError("");
    try {
      setExportStage("Preparando el análisis del punto…");
      const answer = analysisRef.current ? await analysisRef.current() : null;
      if (selectionVersion.current !== version) throw new Error("Cambiaste la ubicación durante la exportación. Descarga el informe del nuevo punto.");
      const input = latestReport.current;
      if (!input || !captureRef.current) throw new Error("Espera a que el mapa termine de cargar antes de descargar el informe.");
      const snapshot = terrainReportSnapshot({ ...input, analysis: answer });
      setExportStage("Capturando automáticamente el área seleccionada…");
      const image = await captureRef.current();
      if (selectionVersion.current !== version) throw new Error("La ubicación cambió durante la captura. Vuelve a descargar el informe.");
      setExportStage("Creando el PDF con imagen, observaciones y fuentes…");
      const bytes = await createTerrainPdf(snapshot, image);
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
      if (viewer && !viewer.closed) viewer.location.href = url;
      else { const link = document.createElement("a"); link.href = url; link.download = `telurica-terreno-${snapshot.point.latitude.toFixed(5)}-${snapshot.point.longitude.toFixed(5)}.pdf`; link.click(); }
      window.setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch (reason) { viewer?.close(); setExportError(reason instanceof Error ? reason.message : "No se pudo generar el PDF. No se descargó un informe incompleto."); }
    finally { setExportStage(""); }
  }

  function download() {
    if (!point) return;
    const report = { title: "Telúrica · Ficha preliminar de terreno", status: "incompleta", generatedAt: new Date().toISOString(), location: point, province, projectType: project, mappedLandContext: landContext.kind !== "unknown" ? landContext : coverContext,
      slopeZones: zones, conclusion: terrainConclusion(reading), topography: reading, topographyStatus: elevationState, regionalFault: fault,
      seismicity: statistics && catalog.data ? { period: catalog.data.range, radiusKm: radius, count: statistics.count, maxMagnitude: statistics.maxMagnitude, nearestEpicenterKm: statistics.closest?.distanceKm ?? null } : null,
      siteStudy: study ? { level: study.levelInfo.label, summary: study.levelInfo.summary, factors: study.factors, studies: study.studies,
        history: study.shaking ? { sinceYear: 1960, radiusKm: 150, minMagnitude: 4.5, counts: study.shaking.counts, damagingShaking: study.shaking.damaging,
          topShaking: study.shaking.rows.slice(0, 10).map(r => ({ year: new Date(r.event.occurredAtUtc).getUTCFullYear(), magnitude: r.event.magnitude, distanceKm: Math.round(r.distanceKm), depthKm: r.event.depthKm, estimatedMMI: Number(r.mmi.toFixed(1)), url: r.event.url })) } : null,
        method: "Intensidad estimada con Allen, Wald y Worden (2012), distancia hipocentral; sin efecto de sitio." } : null,
      pending: ["Geotecnia y sondeos del predio", "Parámetros normativos y microzonificación", "Geología local y nivel freático", "Licuefacción, inundación y deslizamientos", "Uso de suelo y restricciones"],
      recommendations, limitations: "No determina aptitud constructiva ni probabilidad de un próximo sismo. Pendiente regional aproximada; las trazas de falla no tienen precisión predial. Edificios OSM no representan un levantamiento ni un inventario completo.",
      sources: ["https://registry.opendata.aws/terrain-tiles/", "https://openfreemap.org/", "https://maps.openquake.org/map/gshm-v2026_1/", "https://www.ipde.gob.pa/geoservicios/", ...(catalog.data?.sources.map(source => source.url) ?? [])] };
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "telurica-ficha-terreno.json"; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const liveEvents = sourcesAvailable && !catalog.isError ? catalog.data?.events : undefined;
  function openDetails() {
    setDetailsOpen(true);
    window.setTimeout(() => document.getElementById("terrain-details")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }

  return <main className="terrain-page">
    {pendingPoint && <TerrainProjectDialog point={pendingPoint} project={project} onCancel={() => setPendingPoint(null)} onConfirm={use => confirmPoint(pendingPoint, use)} />}
    <header className="terrain-header"><div><h1>Explora el lugar antes de construir.</h1></div></header>

    <div className="terrain-workspace">
      <section className="terrain-controls" aria-label="Elegir ubicación y contexto">
        <div className="terrain-location-row">
          <div className="terrain-location-field"><label htmlFor="terrain-place">Lugar de referencia</label><select id="terrain-place" disabled={!hydrated} value={TERRAIN_PLACES.find(place => place.latitude === point?.latitude && place.longitude === point?.longitude)?.name ?? "custom"} onChange={event => { const place = TERRAIN_PLACES.find(item => item.name === event.target.value); if (place) { choose(place); setBuildings(true); } }}><option value="custom" disabled>Punto elegido en el mapa</option>{TERRAIN_PLACES.map(place => <option value={place.name} key={place.name}>{place.name}</option>)}</select></div>
          <div className="terrain-location-field"><label htmlFor="terrain-radius">Radio de consulta</label><select id="terrain-radius" value={radius} onChange={event => setRadius(Number(event.target.value) as 5 | 25 | 50)}><option value={5}>5 km</option><option value={25}>25 km</option><option value={50}>50 km</option></select></div>
          <button type="button" className="terrain-location" aria-label="Usar mi ubicación" disabled={!hydrated || gpsPending} onClick={locate}><LocateFixed aria-hidden="true" />{gpsPending ? "Obteniendo ubicación…" : "Mi ubicación"}</button>
        </div>
          <div className="terrain-context"><div><label htmlFor="terrain-project">¿Qué quieres construir?</label><select id="terrain-project" value={project} onChange={event => { setAnalysis(null); setProject(event.target.value as ConstructionUse); }}>{Object.entries(CONSTRUCTION_USES).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}</select></div><div><label htmlFor="terrain-period">Catálogo sísmico</label><select id="terrain-period" value={period} onChange={event => setPeriod(event.target.value as PeriodId)}><option value="30d">30 días</option><option value="90d">90 días</option><option value="365d">1 año</option></select></div></div>
        <p className="terrain-reference-note">Toca el mapa para cambiar el punto de referencia.</p>
        <details className="terrain-control-details"><summary>Coordenadas exactas</summary>
          <form onSubmit={submit} className="terrain-coordinate-form">
            <label htmlFor="terrain-latitude">Latitud<input id="terrain-latitude" inputMode="decimal" required value={latitude} onChange={event => setLatitude(event.target.value)} /></label>
            <label htmlFor="terrain-longitude">Longitud<input id="terrain-longitude" inputMode="decimal" required value={longitude} onChange={event => setLongitude(event.target.value)} /></label>
            <button type="submit" className="terrain-primary" disabled={!hydrated}><MapPin aria-hidden="true" /> Ubicar coordenadas</button>
          </form>

          <p className="terrain-privacy">Los proveedores del mapa reciben las teselas consultadas. No guardamos tu ubicación en una cuenta. Savia se ejecuta cuando solicitas un análisis o su informe.</p>
        </details>
        {error && <p role="alert" className="terrain-error">{error}</p>}
      </section>

    </div>

    <div className="terrain-dashboard">
      <section className="terrain-map-section" aria-label="Visor de relieve y edificios">
        <div className="terrain-layer-options" aria-label="Filtros del mapa">
          <div className="terrain-map-toolbar"><div role="group" aria-label="Fondo del mapa"><button type="button" aria-pressed={satellite} onClick={() => setSatellite(true)}>Satélite</button><button type="button" aria-pressed={!satellite} onClick={() => setSatellite(false)}>Calles</button></div><button type="button" aria-pressed={buildings} onClick={() => setBuildings(value => !value)}><Building2 aria-hidden="true" /> Casas y edificios</button></div>
          <div className="terrain-layer-tabs" role="group" aria-label="Capas sísmicas del mapa"><button type="button" aria-pressed={seismicOverlay && seismicMetric === "activity"} onClick={() => { setSeismicMetric("activity"); setSeismicOverlay(true); setSlopeVisible(false); }}>Sismos y fallas</button><button type="button" aria-pressed={seismicOverlay && seismicMetric === "faults"} onClick={() => { setSeismicMetric("faults"); setSeismicOverlay(true); setSlopeVisible(false); }}>Solo fallas</button><button type="button" aria-pressed={!seismicOverlay && !slopeVisible} onClick={() => { setSeismicOverlay(false); setSlopeVisible(false); }}>Mapa limpio</button></div>
        </div>
        <div className="terrain-map-main"><TerrainExplorer radiusKm={radius} captureRef={captureRef} seismicOverlay={seismicOverlay} seismicMetric={seismicMetric} seismicEvents={sourcesAvailable && !catalog.isError ? catalog.data?.events : undefined} slopeZones={slopeVisible ? zones : []} point={point} events={mapEvents} onPick={choose} satellite={satellite} buildings={buildings} onLandContext={next => setLandContext(previous => previous.label === next.label ? previous : next)} /></div>
        <div className="terrain-visual-guide" aria-label="Guía visual del mapa"><span><i className="guide-point" aria-hidden="true" />Tu punto</span><span><i className="guide-ring" aria-hidden="true" />Anillos = distancia</span><span><i className="guide-fault" aria-hidden="true" />Falla regional</span><span><i className="guide-building" aria-hidden="true" />Casas y edificios</span><small>Los colores no califican la seguridad para construir.</small></div>
        {point && (seismicOverlay || slopeVisible) && <details className="terrain-map-legend-details"><summary>Detalle de magnitudes y capas</summary><TerrainLegend metric={seismicOverlay ? seismicMetric : "slope"} radiusKm={radius} zones={slopeVisible ? zones : []} /></details>}


      </section>
      <TerrainSitePanel scanKey={`${locationKey}:${project}:${period}:${radius}:${scanRevision}`} scanStages={{ relief: elevationState === "ready" || elevationState === "error", history: !siteHistory.isPending, catalog: !catalog.isPending, failed: elevationState === "error" || siteHistory.isError || catalog.isError }} study={study} loading={siteHistory.isLoading || elevationState === "loading"} reading={reading} radius={radius} fault={fault} nearbyCount={statistics?.count ?? null} maxMagnitude={statistics?.maxMagnitude ?? null} onDetails={openDetails} verdict={verdict} />
    </div>

    {point && <TerrainGroundEvidence point={point} />}
    <TerrainVerdict verdict={verdict} project={project} onProject={setProject} onReview={() => { if (point) setPendingPoint(point); }}>
      {point && <TerrainSavia key={`${point.latitude}:${point.longitude}:${project}`} point={point} period={period} radius={radius} reading={reading} zones={zones} land={landContext.kind !== "unknown" ? landContext : coverContext} catalog={catalog.data} available={sourcesAvailable && !catalog.isError} project={project} onResult={setAnalysis} analysisRef={analysisRef} visible={verdict.complete} />}
    </TerrainVerdict>

    <div className="terrain-charts">
      <ShakingHistoryChart study={study} loading={siteHistory.isLoading} />
      <DistanceChart point={point} events={liveEvents} range={catalog.data?.range} radius={radius} />
      <MagnitudeDistanceChart point={point} events={liveEvents} radius={radius} />
      <CityActivityChart point={point} events={liveEvents} range={catalog.data?.range} onChoose={next => { choose(next); setBuildings(true); }} />
      <SlopeHeatmap zones={zones} measuring={zonesState.startsWith("Calculando")} onMeasure={() => void analyzeZones()} />
    </div>

    <StudiesGrid studies={study?.studies ?? []} />

    <details id="terrain-details" className="terrain-details" open={detailsOpen} onToggle={event => setDetailsOpen(event.currentTarget.open)}>
      <summary>Análisis completo, Savia, informe PDF y fuentes</summary>
      <div className="terrain-details-body">
        {point && <details className="terrain-export-disclosure"><summary>Informe y descarga del punto</summary><div className="terrain-export-actions"><button type="button" className="terrain-primary" disabled={!!exportStage} onClick={() => void exportPdf()}><Download aria-hidden="true" /> Descargar informe PDF</button><button type="button" disabled={!!exportStage} onClick={() => void exportPdf(true)}><Printer aria-hidden="true" /> Abrir PDF para imprimir</button><p role="status">{exportStage || "Incluye captura automática del mapa, datos del punto y el análisis disponible de Savia. El PDF conserva la fecha de los datos; no se actualiza después de descargarlo."}</p>{exportError && <p className="terrain-error" role="alert">{exportError}</p>}</div></details>}
        {point && <TerrainFaultResearch point={point} />}
        <TerrainSiteStudy study={study} loading={siteHistory.isLoading} error={siteHistory.isError ? (siteHistory.error instanceof Error ? siteHistory.error.message : "No se pudo consultar el historial de USGS") : null} />
        {point && <TerrainConstruction point={point} data={catalog.data} failed={catalog.isError} fetching={catalog.isFetching} radius={radius} period={period} project={project} onRefresh={() => void catalog.refetch()} />}
        {point && <details className="terrain-secondary-details terrain-complementary"><summary>Información complementaria: cobertura y relieve</summary><TerrainOverview point={point} reading={reading} land={landContext.kind !== "unknown" ? landContext : coverContext} data={catalog.data} fetching={catalog.isFetching} failed={catalog.isError} radius={radius} onRefresh={() => void catalog.refetch()} /><TerrainSlopeGrid zones={zones} /></details>}

    {point && <section className="terrain-report" aria-labelledby="terrain-report-title">
      <div className="terrain-report-header"><div><p className="terrain-kicker">02 · Ficha del entorno</p><h2 id="terrain-report-title">{province ?? "Ubicación seleccionada"}</h2><p className="terrain-coordinate-display">{point.latitude.toFixed(5)}° N · {Math.abs(point.longitude).toFixed(5)}° O</p></div><div className="terrain-report-actions"><button type="button" onClick={download}><Download aria-hidden="true" /> Datos JSON</button></div></div>
      <details className="terrain-secondary-details"><summary>Ver ficha técnica, estudios y fuentes</summary>
      <div className="terrain-decision"><p className="terrain-kicker">Lectura topográfica complementaria</p><h3>{terrainConclusion(reading).title}</h3><p>{terrainConclusion(reading).detail}</p><strong>{terrainConclusion(reading).priority}</strong><p>¿Puedo construir? No determinado. ¿Se puede descartar peligro? No, faltan estudios locales.</p><a href="https://www.usgs.gov/faqs/what-a-landslide-hazard-map" target="_blank" rel="noopener noreferrer">Cómo se evalúa la susceptibilidad a deslizamientos · USGS</a></div>
      <div className="terrain-assessment-status"><strong>Evaluación preliminar incompleta</strong><p>Esta ficha reúne observaciones públicas. La aptitud constructiva requiere estudios del predio y revisión profesional. No asignamos porcentajes de seguridad ni una autorización para construir.</p></div>

      {zones.length > 0 && <div className="savia-table-scroll" role="region" aria-label="Pendientes por zona" tabIndex={0}><table className="savia-table"><caption>Pendientes calculadas · celdas de 300 m · no es una clasificación de aptitud</caption><thead><tr><th scope="col">Centro de zona</th><th scope="col">Pendiente</th><th scope="col">Elevación</th></tr></thead><tbody>{zones.map(zone => <tr key={`${zone.latitude}:${zone.longitude}`}><th scope="row">{zone.latitude.toFixed(5)}, {zone.longitude.toFixed(5)}</th><td>{zone.slope.toFixed(1)}°</td><td>{Math.round(zone.elevation)} m</td></tr>)}</tbody></table></div>}
      <div className="terrain-metrics">
        <article><p>Elevación aproximada</p><strong>{reading ? `${Math.round(reading.elevation)} m` : elevationState === "loading" ? "Consultando…" : "Sin dato"}</strong><small>AWS Terrain Tiles · modelo regional</small></article>
        <article><p>Pendiente regional</p><strong>{reading ? `${reading.slopeDegrees.toFixed(1)}°` : elevationState === "loading" ? "Consultando…" : "Sin dato"}</strong><small>{reading ? `${reading.slopePercent.toFixed(1)} % · ventana de 300 m` : "No sustituye la topografía del predio"}</small></article>
        <article><p>Sismos en {radius} km</p><strong>{statistics ? statistics.count : catalog.isFetching ? "Consultando…" : "Sin dato"}</strong><small>{statistics ? `Magnitud máxima ${fmtMag(statistics.maxMagnitude)}` : "Requiere al menos una fuente operativa"}</small></article>
        <article><p>Epicentro más cercano del catálogo</p><strong>{statistics?.closest ? `${statistics.closest.distanceKm.toFixed(1)} km` : statistics ? "Sin registros" : "Sin dato"}</strong><small>Distancia al epicentro; no mide amenaza</small></article>
      </div>
      {elevationState === "error" && <p className="terrain-error" role="status">{elevationError} La ficha continúa con la topografía pendiente.</p>}
      {(catalog.isError || catalog.data && !sourcesAvailable) && <p className="terrain-error" role="status">El catálogo sísmico no está disponible. Esto no significa que no hayan ocurrido sismos. Puedes seguir revisando el terreno y las fuentes.</p>}
      <p className="terrain-method-note">La pendiente se calcula a partir de cinco muestras de elevación en una ventana de 300 m, independiente de la inclinación de la cámara. No detecta cortes, muros, rellenos ni la estabilidad de una parcela. {catalog.data && <>Catálogo: {fmtDateTime(catalog.data.range.start)} — {fmtDateTime(catalog.data.range.end)} · hora de Panamá.</>}</p>

      <div className="terrain-evidence-grid"><article className="terrain-evidence"><h3>Referencia tectónica</h3>{fault && <><p className="terrain-evidence-name">{fault.name}</p><p>Traza cortical regional más cercana: {fault.distanceKm < 1 ? "menos de 1 km" : `aprox. ${Math.round(fault.distanceKm)} km`}.</p><p>No es una distancia predial ni establece una franja edificable. La cartografía local debe verificarse.</p><Link to="/monitor" search={{ fault: fault.id }}>Explorar la traza regional</Link></>}</article><article className="terrain-evidence"><h3>Amenaza publicada</h3><p className="terrain-evidence-name">Modelo GEM · consulta externa</p><p>El modelo global muestra PGA en roca con 10 % de probabilidad de excedencia en 50 años. No disponemos aquí de un valor PGA verificado para este punto.</p><a href="https://maps.openquake.org/map/gshm-v2026_1/" target="_blank" rel="noopener noreferrer">Consultar el visor oficial de GEM</a></article><article className="terrain-evidence"><h3>Información que falta</h3><ul><li>Geología y sondeos del predio</li><li>Nivel freático y licuefacción</li><li>Inundación y estabilidad de laderas</li><li>Microzonificación y uso de suelo</li></ul><a href="https://www.ipde.gob.pa/geoservicios/" target="_blank" rel="noopener noreferrer">Revisar fuentes oficiales de Panamá</a></article></div>

      <section className="terrain-next-steps" aria-labelledby="terrain-next-title"><div><p className="terrain-kicker">03 · Próximos pasos</p><h2 id="terrain-next-title">Qué solicitar antes de decidir.</h2><p>Prioridades de consulta para este punto, sin convertir observaciones regionales en un dictamen.</p></div><ol>{recommendations.map((recommendation, index) => <li key={recommendation.title}><span>{String(index + 1).padStart(2, "0")}</span><div><h3>{recommendation.title}</h3><p>{recommendation.body}</p></div></li>)}</ol><Link to="/savia" search={{ question: prompt }} className="terrain-savia-link"><Bot aria-hidden="true" /> Preparar una consulta con Savia</Link><p className="terrain-hint">Abrirá tu pregunta para revisarla. La IA no se ejecuta automáticamente al mover el mapa.</p></section>

      <details className="terrain-sources"><summary>Fuentes, precisión y consumo de recursos</summary><ul><li><a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noopener noreferrer">AWS / Mapzen Terrain Tiles</a>: relieve global; resolución de origen variable. Lectura a zoom fijo 13, muestra de 300 m; no precisión topográfica certificada.</li><li><a href="https://openfreemap.org/" target="_blank" rel="noopener noreferrer">OpenFreeMap / OpenStreetMap</a>: edificios y calles; cobertura incompleta y alturas aproximadas. No es fotogrametría ni catastro.</li><li><a href="https://ic.imagery1.arcgis.com/arcgis/rest/services/Sentinel2_10m_LandCover/ImageServer" target="_blank" rel="noopener noreferrer">Sentinel-2 10 m · Impact Observatory, Microsoft y Esri</a>: cobertura de 2025; nueve muestras en un entorno de 200 × 200 m. Respaldo cuando falta una etiqueta OSM; no identifica subsuelo ni materiales de edificios.</li><li>Esri: imágenes satelitales y etiquetas, con la atribución del visor. Las imágenes pueden tener distinta antigüedad según la zona.</li><li>USGS y EMSC: catálogo compartido de Telúrica. Los cálculos de proximidad se realizan en tu navegador.</li><li>Las trazas tectónicas están simplificadas a escala regional. GEM se consulta en su visor; no se inventan valores locales.</li><li>La ficha y el relieve no requieren llamadas a la IA ni bases de datos adicionales. La elevación descarga solo las teselas necesarias y conserva una caché local acotada.</li></ul></details>
      </details>
    </section>}
      </div>
    </details>
  </main>;
}
