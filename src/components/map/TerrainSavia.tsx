import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Bot, RefreshCw } from "lucide-react";
import type { AssistantReply, ChatPhase, TerrainEvidence } from "@/features/assistant/contract";
import { PHASES } from "@/features/assistant/contract";
import { readAssistant } from "@/features/assistant/stream";
import type { SeismicPayload } from "@/features/seismic/types";
import type { PeriodId } from "@/features/seismic/periods";
import { fmtDateTime } from "@/features/seismic/format";
import { type SlopeZone, type TerrainPoint, type TerrainReading } from "@/features/terrain/assessment";
import type { LandContext } from "@/features/terrain/visual-context";
import { constructionEvidence, CONSTRUCTION_USES, type ConstructionUse } from "@/features/terrain/construction";

interface Props {
  point: TerrainPoint; period: PeriodId; radius: 5 | 25 | 50; reading: TerrainReading | null; zones: SlopeZone[]; land: LandContext;
  catalog: SeismicPayload | undefined; available: boolean;
  onResult: (reply: AssistantReply | null) => void;
  analysisRef: MutableRefObject<(() => Promise<AssistantReply | null>) | null>;
  project: ConstructionUse;
}
export function TerrainSavia({ point, period, radius, reading, zones, land, catalog, available, onResult, analysisRef, project }: Props) {
  const [question, setQuestion] = useState("Evalúa los antecedentes sísmicos de este sitio antes de construir: fallas cercanas, eventos registrados, magnitudes, profundidades y distancias. Qué implican para el proyecto y qué estudios faltan.");
  const [ground, setGround] = useState<TerrainEvidence["ground"]>("unknown");
  const [reply, setReply] = useState<AssistantReply | null>(null);
  const [answeredQuestion, setAnsweredQuestion] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [phase, setPhase] = useState<ChatPhase>("planning");
  const [seconds, setSeconds] = useState(0);
  const [follow, setFollow] = useState(true);
  const [active, setActive] = useState(false);
  const flight = useRef<{ key: string; controller: AbortController; promise: Promise<AssistantReply | null> } | null>(null);
  const completed = useRef<{ key: string; reply: AssistantReply } | null>(null);
  const lastAttempt = useRef("");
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
  const autoSignature = JSON.stringify([period, evidence, eventSignature]);
  const signature = JSON.stringify([autoSignature, question]);
  const run = useCallback((): Promise<AssistantReply | null> => {
    if (!available) { setError("El catálogo está pendiente. Espera a las fuentes para analizar el punto con sus registros."); return Promise.resolve(null); }
    if (completed.current?.key === signature) return Promise.resolve(completed.current.reply);
    if (flight.current?.key === signature) return flight.current.promise;
    flight.current?.controller.abort();
    const controller = new AbortController();
    lastAttempt.current = autoSignature; setActive(true); setPending(true); setPhase("planning"); setSeconds(0); setError("");
    const current = () => mounted.current && flight.current?.controller === controller && !controller.signal.aborted;
    const promise = (async () => {
      try {
        const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json", Accept: "text/event-stream" }, body: JSON.stringify({ question, period, terrain: evidence }), signal: AbortSignal.any([controller.signal, AbortSignal.timeout(45000)]) });
        const answer = await readAssistant(response, value => { if (current()) setPhase(value); });
        if (!current()) return null;
        const location = answer.terrainContext;
        if (!location || Math.abs(location.latitude - point.latitude) > 0.000001 || Math.abs(location.longitude - point.longitude) > 0.000001 || location.radiusKm !== radius) throw new Error("La respuesta no corresponde al punto solicitado.");
        completed.current = { key: signature, reply: answer }; setReply(answer); setAnsweredQuestion(question); onResult(answer); return answer;
      } catch (reason) {
        if (current()) setError(reason instanceof Error && reason.name === "TimeoutError" ? "Savia superó los 45 segundos de espera. Vuelve a intentarlo." : reason instanceof Error ? reason.message : "No se completó el análisis. Puedes reintentarlo.");
        return null;
      } finally { if (flight.current?.controller === controller) { flight.current = null; if (mounted.current) setPending(false); } }
    })();
    flight.current = { key: signature, controller, promise };
    return promise;
  }, [available, signature, autoSignature, question, period, evidence, point.latitude, point.longitude, radius, onResult]);
  useEffect(() => { analysisRef.current = run; return () => { if (analysisRef.current === run) analysisRef.current = null; }; }, [analysisRef, run]);
  useEffect(() => {
    if (!active || !follow || !available || lastAttempt.current === autoSignature) return;
    let timer: number | undefined;
    const schedule = () => { if (!document.hidden) timer = window.setTimeout(() => void run(), 1500); };
    const visible = () => { if (timer) clearTimeout(timer); schedule(); };
    schedule(); document.addEventListener("visibilitychange", visible);
    return () => { if (timer) clearTimeout(timer); document.removeEventListener("visibilitychange", visible); };
  }, [active, follow, available, autoSignature, run]);
  const currentPhase = PHASES.find(item => item.id === phase)!;
  return <section className="terrain-savia-panel" aria-labelledby="terrain-savia-title">
    <div className="terrain-watch-heading"><div><p className="terrain-kicker"><Bot aria-hidden="true" /> Savia · interpretación del punto</p><h2 id="terrain-savia-title">De los datos a lo que conviene revisar.</h2></div><span>{point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}</span></div>
    <p>Proyecto: <strong>{CONSTRUCTION_USES[project].label}</strong>. Savia contrasta fallas cercanas, los eventos recientes y sus magnitudes, profundidades y distancias, calculados en el servidor. Explica qué revisar en suelo, cimentación y estructura; la pendiente queda como dato complementario.</p>
    <details className="terrain-ai-options"><summary>Personalizar la pregunta y declarar el suelo</summary><label htmlFor="terrain-ai-ground">¿Qué sabes del suelo? · declaración sin verificar<select id="terrain-ai-ground" value={ground} onChange={event => setGround(event.target.value as TerrainEvidence["ground"])}><option value="unknown">No tengo estudio del suelo</option><option value="rock">Roca aparente</option><option value="soft">Sedimentos blandos</option><option value="fill">Relleno artificial</option></select></label>
    <label htmlFor="terrain-ai-question">Pregunta sobre este punto<textarea id="terrain-ai-question" maxLength={2000} value={question} onChange={event => setQuestion(event.target.value)} /></label></details>
    <div className="terrain-ai-actions"><button type="button" className="terrain-primary" disabled={pending || !available || !question.trim()} onClick={() => void run()}><Bot aria-hidden="true" />{pending ? "Analizando el punto…" : error ? "Reintentar análisis" : "Analizar con Savia"}</button><label><input type="checkbox" checked={follow} onChange={event => setFollow(event.target.checked)} /> Actualizar el análisis cuando cambien los datos</label></div>
    {pending && <div className="terrain-ai-progress" role="status"><RefreshCw aria-hidden="true" /><div><strong>{currentPhase.label} · {seconds} s</strong><p>{currentPhase.detail} Espera máxima: 45 segundos.</p></div><button type="button" onClick={() => { flight.current?.controller.abort(); flight.current = null; setPending(false); }}>Detener</button></div>}
    {error && <p role="alert" className="terrain-error">{error} Tu pregunta se conserva.</p>}
    {reply && <article className="terrain-ai-answer"><h3>Interpretación de Savia</h3><p className="terrain-ai-date">Consulta: {answeredQuestion}</p><p className="terrain-ai-date">Catálogo de {fmtDateTime(reply.generatedAt)} · Panamá{pending ? " · preparando actualización" : ""}</p>{reply.answer.split(/\n+/).filter(Boolean).map((paragraph, index) => <p key={index}>{paragraph}</p>)}<p className="terrain-ai-date">Se actualiza ante cambios de los datos mientras esta sección está abierta. Las fuentes pueden publicar con retraso.</p></article>}
  </section>;
}
