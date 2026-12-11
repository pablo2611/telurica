import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Database, Filter, Fingerprint, Layers, Radio, ScanLine, Monitor } from "lucide-react";
import { StateDot } from "@/components/seismic/bits";
import { useSeismicPeriod, syncLogQuery, tsunamiQuery } from "@/features/seismic/queries";
import { SOURCE_LABEL, fmtDate, fmtNum, fmtRelative, fmtTime } from "@/features/seismic/format";
import { DEFAULT_TOLERANCE } from "@/features/seismic/dedupe";
import { MARITIME_BUFFER_KM } from "@/features/seismic/geo";
import { FAULT_STUDIES, FAULT_RESEARCH_REVIEWED, IGC_REPORTS_URL } from "@/data/fault-research";

import { GROUND_SOURCE } from "@/features/terrain/ground-context";

import { BUILDING_GUIDE_REVIEWED, BUILDING_REFERENCES } from "@/features/terrain/building-guide";
import { TerrainGroundEvidence } from "@/components/map/TerrainGroundEvidence";
import { TerrainFaultResearch } from "@/components/map/TerrainFaultResearch";
import { TerrainSiteStudy } from "@/components/map/TerrainSiteStudy";
import { getSiteHistory } from "@/features/terrain/site-history.functions";
import { siteStudy } from "@/features/terrain/site-study";
import { pointProblem, type TerrainPoint } from "@/features/terrain/assessment";
import { useHydrated } from "@/hooks/use-hydrated";

export const Route = createFileRoute("/fuentes")({
  validateSearch: (search: Record<string, unknown>): { lat?: number; lon?: number } => { const lat = Number(search["lat"]), lon = Number(search["lon"]); return Number.isFinite(lat) && Number.isFinite(lon) && !pointProblem({ latitude: lat, longitude: lon }) ? { lat, lon } : {}; },
  head: () => ({
    meta: [
      { title: "Fuentes y sincronización · Telúrica" },
      { name: "description", content: "Estado real de USGS, EMSC, NOAA y fuentes nacionales, con el flujo de procesamiento y el registro de consultas." },
      { property: "og:title", content: "Procedencia de los datos sísmicos" },
      { property: "og:description", content: "Transparencia sobre fuentes, normalización, filtro geográfico y deduplicación." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Fuentes,
});

const DATA_STEPS = [
  { id: "agencies", title: "Catálogos públicos", label: "01 · Consultar", detail: "USGS y EMSC se consultan en paralelo. NOAA tiene un canal independiente para boletines; no se mezcla con el catálogo de sismos.", icon: Radio },
  { id: "validate", title: "Datos consistentes", label: "02 · Validar", detail: "Los adaptadores validan la estructura y normalizan fechas, coordenadas y magnitudes. Los datos desconocidos se mantienen como no informados.", icon: ScanLine },
  { id: "geography", title: "Dentro de cobertura", label: "03 · Ubicar", detail: `Se contrasta cada epicentro con los polígonos de Panamá y su zona marítima de ${MARITIME_BUFFER_KM} km. La clasificación no depende del texto del lugar.`, icon: Filter },
  { id: "dedupe", title: "Un sismo, varios reportes", label: "04 · Consolidar", detail: `La deduplicación compara tiempo, distancia y magnitud. Tolerancia inicial: ${DEFAULT_TOLERANCE.maxSeconds} segundos y ${DEFAULT_TOLERANCE.maxKm} km; se conservan los reportes de cada agencia.`, icon: Fingerprint },
  { id: "cache", title: "Consulta compartida", label: "05 · Reutilizar", detail: "El servidor reutiliza la respuesta durante 60 segundos. La caché reduce llamadas a las agencias y puede variar entre instancias del servidor.", icon: Database },
  { id: "view", title: "Información para explorar", label: "06 · Mostrar", detail: "El mismo catálogo alimenta el Monitor, Historial, Análisis y las cifras de Savia. Las visualizaciones no son una predicción ni una alerta temprana.", icon: Monitor },
];

function SourcesFlow() {
  const [selected, setSelected] = useState("agencies");
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => setVisible(!!entries[0]?.isIntersecting));
    if (root.current) observer.observe(root.current);
    const visibility = () => setVisible(!document.hidden && !!root.current && root.current.getBoundingClientRect().bottom > 0);
    document.addEventListener("visibilitychange", visibility);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", visibility); };
  }, []);
  const active = DATA_STEPS.find(step => step.id === selected)!;
  return <div ref={root} className="sources-flow sources-flow-animated" data-paused={paused || !visible}>
    <div className="sources-flow-heading"><div><p>TRAZABILIDAD DEL CATÁLOGO</p><h2>Del reporte al mapa.</h2></div><span><Layers aria-hidden="true" /> Seis etapas, una misma evidencia</span></div>
    <p className="sources-flow-intro">Selecciona una etapa para ver cómo trabaja Telúrica. Este esquema explica el proceso; el estado real de las fuentes aparece debajo.</p>
    <div className="sources-flow-controls"><span>Recorrido ilustrativo · no simula la ejecución del servidor</span><button type="button" onClick={() => setPaused(value => !value)}>{paused ? "Reanudar animación" : "Pausar animación"}</button></div>
    <ol className="sources-flow-track" aria-label="Etapas de procesamiento">
      {DATA_STEPS.map((step, index) => <li key={step.id} style={{ "--stage-delay": `${index * 1.5}s` } as CSSProperties}><span className="sources-flow-packet" aria-hidden="true" /><button type="button" onClick={() => setSelected(step.id)} aria-pressed={selected === step.id} aria-controls="sources-stage-detail"><span className="sources-step-top"><span>{step.label}</span><step.icon aria-hidden="true" /></span><strong>{step.title}</strong><span className="sources-step-activity" aria-hidden="true" /><span className="sources-step-bottom">{selected === step.id ? "Etapa seleccionada" : "Ver cómo funciona"}</span></button></li>)}
    </ol>
    <div id="sources-stage-detail" className="sources-stage-detail" role="region" aria-label="Detalle de la etapa" aria-live="polite"><active.icon aria-hidden="true" /><div><h3>{active.title}</h3><p>{active.detail}</p></div></div>
    <div className="sources-independent"><span>Canal independiente</span><strong>NOAA · boletines de tsunami</strong><p>Se presenta su contenido publicado. Un sismo del catálogo no se convierte automáticamente en un aviso.</p></div>
  </div>;
}

function TerrainSourcePoint({ point }: { point: TerrainPoint }) {
  const hydrated = useHydrated();
  const history = useQuery({ queryKey: ["source-site-history", point.latitude, point.longitude], queryFn: () => getSiteHistory({ data: point }), enabled: hydrated, staleTime: 6 * 3600000, retry: false });
  const study = history.data ? siteStudy(point, null, history.data, "unspecified") : null;
  return <section className="mx-auto mt-14 max-w-[1600px] px-4 lg:px-8" aria-label="Documentación del terreno consultado"><h2 className="font-display text-3xl">Documentación de tu punto</h2><p>{point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</p><TerrainGroundEvidence point={point} /><TerrainFaultResearch point={point} /><details className="terrain-export-disclosure"><summary>Historial, método y mediciones regionales</summary><TerrainSiteStudy study={study} loading={history.isPending} error={history.isError ? "No se pudo consultar el historial de este punto." : null} /></details></section>;
}

function Fuentes() {
  const { lat, lon } = Route.useSearch();
  const { data, isLoading, isError, error } = useSeismicPeriod("7d");
  const tsunami = useQuery(tsunamiQuery);
  const log = useQuery(syncLogQuery);
  const sources = [...(data?.sources ?? []), ...(tsunami.data ? [tsunami.data.source] : [])].sort((a, b) => {
    const order = ["usgs", "emsc", "noaa", "up", "sinaproc"];
    return order.indexOf(a.id) - order.indexOf(b.id);
  });

  return (
    <main className="pb-20">
      <header className="mx-auto max-w-[1600px] px-4 pt-12 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-hairline pb-8">
          <h1 className="font-display text-4xl leading-none sm:text-6xl">Procedencia<span className="text-primary">.</span></h1>
          <p className="max-w-lg text-muted-foreground">Qué se consulta, cómo se procesa y en qué estado está cada fuente en este momento. Ningún estado se marca como operativo sin una respuesta real.</p>
        </div>
      </header>

      <section className="mx-auto max-w-[1600px] px-4 pt-10 lg:px-8" aria-label="Flujo de datos">
        <SourcesFlow />
        <p className="max-w-3xl text-sm text-muted-foreground">
          El servidor centraliza las consultas: todos los visitantes comparten la misma respuesta durante 60 segundos, por lo que las fuentes no reciben una petición por cada navegador. No hay base de datos propia: el historial se consulta directamente en los catálogos de las agencias, que conservan sus registros.
        </p>
      </section>

      <section className="mx-auto mt-14 max-w-[1600px] px-4 lg:px-8" aria-labelledby="panama-research-title">
        <h2 id="panama-research-title" className="font-display text-3xl">Investigación sobre fallas de Panamá</h2>
        <p className="mt-3 max-w-3xl">Referencias utilizadas en Terrenos y en el contexto de Savia. Bibliografía revisada el {FAULT_RESEARCH_REVIEWED}; no es un indicador en vivo del estado de una falla.</p>
        <div className="fault-source-grid">{Object.entries(FAULT_STUDIES).map(([id, study]) => <article key={id}><p>{study.kind} · {study.date}</p><h3><a href={study.url} target="_blank" rel="noreferrer">{study.title}</a></h3><p>{study.authors}</p></article>)}</div>
        <details className="terrain-export-disclosure"><summary>Fuente nacional y límites de las APIs</summary><p><a href={IGC_REPORTS_URL} target="_blank" rel="noreferrer">Abrir el listado oficial del Instituto de Geociencias · UP</a></p><p>Publica reportes revisados y preliminares de los últimos siete días. Verificamos este visor público, pero no una API pública documentada para integrarlo directamente: se abre como consulta externa. El catálogo automático sigue utilizando USGS y EMSC; no se presenta el visor del IGC como una integración activa ni se cuentan sus reportes otra vez.</p><p>No encontramos una API que mida cuánto lleva inactiva cada falla o pronostique su siguiente terremoto. Las estimaciones de recurrencia describen modelos y períodos largos; no un reloj de predicción.</p></details>
      </section>

      <section className="mx-auto mt-14 max-w-[1600px] px-4 lg:px-8" aria-labelledby="ground-source-title">
        <h2 id="ground-source-title" className="font-display text-3xl">Geología y agua subterránea</h2>
        <p className="mt-3 max-w-3xl">Terrenos consulta la formación y los materiales del punto en la capa oficial de MiAmbiente. Edición hidrogeológica 2025, escala regional 1:250.000. Savia recibe estos datos del servidor cuando analiza una ubicación.</p>
        <details className="terrain-export-disclosure"><summary>Consultar procedencia y alcance</summary><p><a href={GROUND_SOURCE} target="_blank" rel="noreferrer">MiAmbiente · capa de unidades hidrogeológicas y atributos geológicos</a></p><p><a href="https://geoportal.miambiente.gob.pa/server/rest/services/Unidad_Hidrogeologica_250k_2025_po/MapServer/info/iteminfo" target="_blank" rel="noreferrer">Metadatos oficiales · escala y edición</a></p><p>Se consulta el punto exacto y su entorno de 300 m para advertir límites entre unidades. La edición del mapa no es la fecha de un ensayo del suelo. La capa no aporta sondeos SPT/CPT, Vs30 medido, capacidad portante ni nivel freático parcelario. Las clases agrícolas y la cobertura satelital no se utilizan como certificación geotécnica.</p></details>
      </section>

      <section className="mx-auto mt-14 max-w-[1600px] px-4 lg:px-8" aria-labelledby="building-sources-title"><h2 id="building-sources-title" className="font-display text-3xl">Construcción y evaluación ambiental de Panamá</h2><p className="mt-3">Referencias revisadas el {BUILDING_GUIDE_REVIEWED}. La guía de Terrenos prepara consultas; no decide la aplicabilidad municipal ni ambiental de una obra.</p><div className="fault-source-grid">{BUILDING_REFERENCES.map(reference => <article key={reference.url}><h3><a href={reference.url} target="_blank" rel="noreferrer">{reference.title}</a></h3><p>{reference.scope}</p></article>)}</div><p>No se presentan los decretos ambientales 1 de 2023 y 2 de 2024 como vigentes: la norma de 2026 los derogó. Las reglas de transición de un expediente deben verificarse con la autoridad. Los trámites del Municipio de Panamá no se extrapolan a todos los distritos.</p></section>
      {lat != null && lon != null && <TerrainSourcePoint point={{ latitude: lat, longitude: lon }} />}

      <section className="mx-auto mt-14 max-w-[1600px] px-4 lg:px-8" aria-label="Estado de las fuentes">
        <h2 className="font-display text-3xl">Estado de las fuentes</h2>
        {isLoading && <p className="mt-4 meta">Consultando fuentes…</p>}
        {isError && <p className="mt-4 text-destructive">Error de sincronización: {(error as Error).message}</p>}
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-foreground/30 meta">
              <tr><th className="py-2 pr-4 font-normal">Fuente</th><th className="pr-4 font-normal">Estado</th><th className="pr-4 font-normal">Servicio / método</th><th className="pr-4 font-normal">Última respuesta correcta</th><th className="pr-4 font-normal">Duración</th><th className="pr-4 font-normal">Registros</th><th className="font-normal">Detalle</th></tr>
            </thead>
            <tbody>
              {sources.map((s) => (
                <tr key={s.id} className="border-b border-hairline align-top">
                  <td className="py-3 pr-4"><a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-primary">{s.name}<ExternalLink className="size-3" /></a></td>
                  <td className="pr-4 py-3"><StateDot state={s.state} /></td>
                  <td className="pr-4 py-3 text-muted-foreground">{s.serviceType}<br /><span className="meta">{s.method}</span></td>
                  <td className="pr-4 py-3 num font-mono text-xs">{s.lastSuccessAt ? <>{fmtDate(s.lastSuccessAt)} {fmtTime(s.lastSuccessAt, true)}<br /><span className="text-muted-foreground">{fmtRelative(s.lastSuccessAt)}</span></> : "—"}</td>
                  <td className="pr-4 py-3 num font-mono text-xs">{s.durationMs != null ? `${fmtNum(s.durationMs)} ms` : "—"}</td>
                  <td className="pr-4 py-3 num font-mono text-xs">{s.received != null ? fmtNum(s.received) : "—"}</td>
                  <td className="py-3 text-xs text-muted-foreground">{s.error ? <span className="text-destructive">{s.error}</span> : s.note ?? (s.id === "noaa" ? "Boletines leídos de los canales Atom" : "Consulta de los últimos 7 días en el recuadro del istmo")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mx-auto mt-16 grid max-w-[1600px] gap-14 px-4 lg:grid-cols-2 lg:px-8">
        <div>
          <h2 className="font-display text-3xl">Registro de sincronización</h2>
          <p className="mt-1 text-sm text-muted-foreground">Intentos de consulta de esta instancia del servidor desde su último arranque.</p>
          <ol className="mt-6 max-h-[28rem] overflow-y-auto border-t border-hairline font-mono text-xs">
            {(log.data?.entries ?? []).map((e, i) => (
              <li key={`${e.at}${e.sourceId}${i}`} className="grid grid-cols-[9.5rem_4rem_1fr_auto] gap-3 border-b border-hairline py-2">
                <span className="text-muted-foreground">{fmtDate(e.at)} {fmtTime(e.at, true)}</span>
                <span>{SOURCE_LABEL[e.sourceId] ?? e.sourceId}</span>
                <span className={e.ok ? "text-ok" : "text-destructive"}>{e.ok ? `OK · ${fmtNum(e.received)} registros` : e.error}</span>
                <span className="text-muted-foreground">{fmtNum(e.durationMs)} ms</span>
              </li>
            ))}
            {log.data && !log.data.entries.length && <li className="py-4 text-muted-foreground">Sin intentos registrados todavía.</li>}
          </ol>
        </div>
        <div>
          <h2 className="font-display text-3xl">Boletines de tsunami (NOAA)</h2>
          <p className="mt-1 text-sm text-muted-foreground">Último contenido publicado por los centros de alerta. Se muestra tal cual; no se deduce ningún aviso a partir de la magnitud.</p>
          {tsunami.isLoading && <p className="mt-6 meta">Consultando NOAA…</p>}
          {tsunami.data && !tsunami.data.bulletins.length && <p className="mt-6 text-muted-foreground">No hay boletines publicados en los canales consultados.</p>}
          <ul className="mt-6 space-y-5">
            {(tsunami.data?.bulletins ?? []).map((b) => (
              <li key={b.id} className="border-l-2 border-primary/50 pl-4">
                <div className="meta">{b.center} · {b.updated ? `${fmtDate(b.updated)} ${fmtTime(b.updated)}` : "fecha no informada"}</div>
                <div className="mt-1 font-medium">{b.title}</div>
                {b.summary && <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{b.summary}</p>}
                {b.link && <a href={b.link} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-sm text-primary hover:underline">Boletín original <ExternalLink className="size-3" /></a>}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
