import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bot, RefreshCw, MousePointerClick, MapPin, FileText, CircleAlert, Clock3 } from "lucide-react";
import type { AssistantReply, ChatPhase, TerrainEvidence } from "@/features/assistant/contract";
import { PHASES } from "@/features/assistant/contract";
import { readAssistant } from "@/features/assistant/stream";
import type { SeismicPayload } from "@/features/seismic/types";
import type { PeriodId } from "@/features/seismic/periods";
import { fmtDateTime } from "@/features/seismic/format";
import { type SlopeZone, type TerrainPoint, type TerrainReading } from "@/features/terrain/assessment";
import type { LandContext } from "@/features/terrain/visual-context";
import { PROJECT_ICON } from "./TerrainVerdict";
import { CONSTRUCTION_USES, constructionEvidence, type ConstructionUse } from "@/features/terrain/construction";

interface Props {
  point: TerrainPoint; period: PeriodId; radius: 5 | 25 | 50; reading: TerrainReading | null; zones: SlopeZone[]; land: LandContext;
  catalog: SeismicPayload | undefined; available: boolean;
  onResult: (reply: AssistantReply | null) => void;
  project: ConstructionUse;
  visible: boolean;
}
export function TerrainSavia({ point, period, radius, reading, zones, land, catalog, available, onResult, project, visible }: Props) {
  const [question, setQuestion] = useState("Analiza únicamente el punto elegido y mi construcción: qué indican sus datos, qué falta verificar y cuál es el primer paso para preparar el proyecto en Panamá.");
  const [ground, setGround] = useState<TerrainEvidence["ground"]>("unknown");
  const [reply, setReply] = useState<AssistantReply | null>(null);
  const [answeredSignature, setAnsweredSignature] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [phase, setPhase] = useState<ChatPhase>("planning");
  const [seconds, setSeconds] = useState(0);
  const flight = useRef<{ key: string; controller: AbortController; promise: Promise<AssistantReply | null> } | null>(null);
  const completed = useRef<{ key: string; reply: AssistantReply } | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; flight.current?.controller.abort(); }; }, []);
  useEffect(() => { if (!pending) return; const timer = window.setInterval(() => setSeconds(value => value + 1), 1000); return () => clearInterval(timer); }, [pending]);
  const eventSignature = useMemo(() => {
    if (!available || !catalog) return "null";
    const site = constructionEvidence(point, catalog.events, radius, catalog.range);
    return JSON.stringify({ records: site.nearby.map(row => [row.event.id, row.event.primary.updatedAt, row.event.primary.magnitude, row.event.primary.depthKm, row.event.primary.latitude, row.event.primary.longitude]), last24h: site.last24h, last7d: site.last7d });
  }, [point, radius, catalog, available]);
  const revision = useMemo(() => { let hash = 2166136261; for (const char of eventSignature) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619); return (hash >>> 0).toString(16).padStart(8, "0"); }, [eventSignature]);
  const evidence = useMemo<TerrainEvidence>(() => ({ latitude: point.latitude, longitude: point.longitude, radiusKm: radius, ground, projectType: project, catalogRevision: revision,
    reading: reading ? { elevation: reading.elevation, slopeDegrees: reading.slopeDegrees, sampleSpanMeters: 300, sampledAt: reading.sampledAt } : null,
    surroundings: zones.length === 9 ? { minSlope: Math.min(...zones.map(zone => zone.slope)), maxSlope: Math.max(...zones.map(zone => zone.slope)), samples: 9 } : null,
    landKind: land.kind, landSource: land.kind === "unknown" ? "unknown" : land.sourceLabel ? "satellite2025" : "osm",
  }), [point, radius, ground, project, reading, zones, land, revision]);
  const evidenceSignature = JSON.stringify([period, evidence, eventSignature]);
  const signature = JSON.stringify([evidenceSignature, question]);
  const run = useCallback((): Promise<AssistantReply | null> => {
    if (!available) { setError("El catálogo está pendiente. Espera a las fuentes para analizar el punto con sus registros."); return Promise.resolve(null); }
    if (completed.current?.key === signature) { setReply(completed.current.reply); setAnsweredSignature(signature); onResult(completed.current.reply); return Promise.resolve(completed.current.reply); }
    if (flight.current?.key === signature) return flight.current.promise;
    flight.current?.controller.abort();
    const controller = new AbortController();
    setPending(true); setPhase("planning"); setSeconds(0); setError("");
    const current = () => mounted.current && flight.current?.controller === controller && !controller.signal.aborted;
    const promise = (async () => {
      try {
        const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json", Accept: "text/event-stream" }, body: JSON.stringify({ question, period, terrain: evidence }), signal: AbortSignal.any([controller.signal, AbortSignal.timeout(45000)]) });
        const answer = await readAssistant(response, value => { if (current()) setPhase(value); });
        if (!current()) return null;
        const location = answer.terrainContext;
        if (!location || Math.abs(location.latitude - point.latitude) > 0.000001 || Math.abs(location.longitude - point.longitude) > 0.000001 || location.radiusKm !== radius || location.projectType !== project) throw new Error("La respuesta no corresponde al punto solicitado.");
        completed.current = { key: signature, reply: answer }; setReply(answer); setAnsweredSignature(signature); onResult(answer); return answer;
      } catch (reason) {
        if (current()) setError(reason instanceof Error && reason.name === "TimeoutError" ? "Savia superó los 45 segundos de espera. Vuelve a intentarlo." : reason instanceof Error ? reason.message : "No se completó el análisis. Puedes reintentarlo.");
        return null;
      } finally { if (flight.current?.controller === controller) { flight.current = null; if (mounted.current) setPending(false); } }
    })();
    flight.current = { key: signature, controller, promise };
    return promise;
  }, [available, signature, question, period, evidence, point.latitude, point.longitude, radius, onResult]);
  // Changing inputs invalidates a result; it must never trigger another paid inference.
  useEffect(() => {
    flight.current?.controller.abort(); flight.current = null; setPending(false);
    onResult(null);
  }, [signature, onResult]);
  const ProjectIcon = PROJECT_ICON[project];
  const currentPhase = PHASES.find(item => item.id === phase)!;
  return <section className="terrain-savia-panel" aria-labelledby="terrain-savia-title">
    <p className="terrain-step-label">01 · Savia analiza tu ubicación</p>
    <div className="terrain-watch-heading"><div><h3 id="terrain-savia-title"><ProjectIcon aria-hidden="true" /> {CONSTRUCTION_USES[project].label}</h3><p className="terrain-ai-manual"><MousePointerClick aria-hidden="true" /> IA opcional · solo al pulsar Analizar</p></div><span><MapPin aria-hidden="true" /> {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</span></div>
    <p className="terrain-ai-consent">La explicación se limita a estas coordenadas y al proyecto seleccionado. Se genera solo cuando tú la solicitas.</p>
    {!visible && <p>Elige qué quieres construir y Savia te explicará el veredicto con palabras sencillas.</p>}
    <details className="terrain-ai-options"><summary>Personalizar la pregunta y declarar el suelo</summary><label htmlFor="terrain-ai-ground">¿Qué sabes del suelo? · declaración sin verificar<select id="terrain-ai-ground" value={ground} onChange={event => setGround(event.target.value as TerrainEvidence["ground"])}><option value="unknown">No tengo estudio del suelo</option><option value="rock">Roca aparente</option><option value="soft">Sedimentos blandos</option><option value="fill">Relleno artificial</option></select></label>
    <label htmlFor="terrain-ai-question">Pregunta sobre este punto<textarea id="terrain-ai-question" maxLength={2000} value={question} onChange={event => setQuestion(event.target.value)} /></label></details>
    <div className="terrain-ai-actions"><button type="button" className="terrain-primary" disabled={pending || !available || !visible || !question.trim()} onClick={() => void run()}><Bot aria-hidden="true" />{pending ? "Analizando el punto…" : error ? "Reintentar análisis" : "Analizar con Savia"}</button><span className="terrain-ai-cost-note"><MousePointerClick aria-hidden="true" /> Sin actualizaciones automáticas</span></div>
    {pending && <div className="terrain-ai-progress" role="status"><RefreshCw aria-hidden="true" /><div><strong>{currentPhase.label} · {seconds} s</strong><p>{currentPhase.detail} Espera máxima: 45 segundos.</p></div><button type="button" onClick={() => { flight.current?.controller.abort(); flight.current = null; setPending(false); }}>Detener</button></div>}
    {error && <p role="alert" className="terrain-error">{error} Tu pregunta se conserva.</p>}
    {reply && answeredSignature !== signature && <p className="terrain-ai-stale" role="status"><CircleAlert aria-hidden="true" /> Cambiaste los datos o la pregunta. La respuesta anterior no se actualiza sola: pulsa Analizar para consultar de nuevo.</p>}
    {reply && <article className="terrain-ai-answer" data-project={reply.terrainContext?.projectType}><h4><FileText aria-hidden="true" /> Explicación solicitada</h4>{reply.answer.split(/\n+/).filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph}</p>)}<p className="terrain-ai-date"><Clock3 aria-hidden="true" /> Datos del {fmtDateTime(reply.generatedAt)}</p></article>}
  </section>;
}
