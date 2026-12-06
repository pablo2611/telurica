import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bot, ChartColumn, MapPinned, Send, ShieldCheck, Sparkles, Square, Table2, Trash2 } from "lucide-react";
import { SaviaResult, saviaDate } from "@/components/assistant/SaviaResult";
import { SaviaThinking } from "@/components/assistant/SaviaThinking";
import { SUGGESTIONS, isSeismicQuestion, type AssistantReply, type ChatPhase, type AssistantInput } from "@/features/assistant/contract";
import { readAssistant } from "@/features/assistant/stream";
import { requestedPeriod } from "@/features/assistant/presentation";
import { useHydrated } from "@/hooks/use-hydrated";

export const Route = createFileRoute("/savia")({
  validateSearch: (search: Record<string, unknown>): { question?: string } => typeof search["question"] === "string" ? { question: search["question"].slice(0, 12000) } : {},
  head: () => ({ meta: [
    { title: "Savia · Asistente sísmico de Telúrica" },
    { name: "description", content: "Pregunta por los sismos de Panamá y recibe explicaciones, tablas, gráficas y mapas con datos de las fuentes." },
  ] }),
  component: Savia,
});

type Turn = { id: number; question: string; reply: AssistantReply; seconds: number };
const icons = [Sparkles, Table2, MapPinned, ChartColumn];

function Savia() {
  const hydrated = useHydrated();
  const suggested = Route.useSearch().question;
  const [question, setQuestion] = useState(suggested ?? "");
  const [period, setPeriod] = useState<AssistantInput["period"]>("7d");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pendingQuestion, setPendingQuestion] = useState("");
  const [phase, setPhase] = useState<ChatPhase>("planning");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const started = useRef(0);
  const input = useRef<HTMLTextAreaElement>(null);
  const active = useRef<AbortController | null>(null);
  const resultAnchor = useRef<HTMLDivElement>(null);
  const sequence = useRef(0);
  const pendingAnchor = useRef<HTMLDivElement>(null);
  const pending = !!pendingQuestion;
  const engaged = pending || turns.length > 0;
  useEffect(() => {
    if (pendingQuestion) pendingAnchor.current?.scrollIntoView({ behavior: "instant", block: "center" });
  }, [pendingQuestion]);

  useEffect(() => () => { active.current?.abort(); active.current = null; }, []);
  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(() => setElapsed(Math.floor((performance.now() - started.current) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [pending]);

  function stop(clear = false) {
    active.current?.abort();
    active.current = null;
    setPendingQuestion("");
    setElapsed(0);
    setError("");
    if (clear) {
      setTurns([]);
      setQuestion("");
      setNotice("Chat limpiado. Puedes iniciar otra conversación.");
    } else setNotice("Consulta detenida. Puedes editar tu pregunta y volver a enviarla.");
    requestAnimationFrame(() => input.current?.focus());
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (active.current) return;
    const submitted = question.trim();
    const history = turns.slice(-4).map(turn => turn.question.slice(0, 3000));
    if (!isSeismicQuestion([...history, submitted].join(" "))) {
      setError("Pregúntame por los sismos, las fuentes o los datos de Panamá.");
      input.current?.focus();
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    started.current = performance.now();
    setElapsed(0);
    const current = () => active.current === controller && !controller.signal.aborted;
    const deadline = AbortSignal.timeout(45000);
    const signal = AbortSignal.any([controller.signal, deadline]);
    setPendingQuestion(submitted);
    setPhase("planning");
    setError("");
    setNotice("");
    const data = { question: submitted, period, history };
    const addReply = (reply: AssistantReply) => {
      if (!current() || deadline.aborted) return;
      sequence.current += 1;
      const id = sequence.current;
      setTurns(previous => [...previous, { id, question: submitted, seconds: Math.max(1, Math.round((performance.now() - started.current) / 1000)), reply: { ...reply, period: requestedPeriod(data) } }]);
      setQuestion("");
      setPeriod(requestedPeriod(data));
      requestAnimationFrame(() => resultAnchor.current?.scrollIntoView({ behavior: "instant", block: "start" }));
    };
    try {
      const response = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify(data), signal,
      });
      addReply(await readAssistant(response, next => { if (current()) setPhase(next); }));
    } catch (failure) {
      if (!current()) return;
      setError(deadline.aborted
        ? "La IA superó los 45 segundos de espera. Tu pregunta se conserva; vuelve a enviarla."
        : failure instanceof Error ? failure.message : "No se pudo conectar con la IA. Vuelve a enviar tu pregunta.");
    } finally {
      if (active.current === controller) {
        active.current = null;
        setPendingQuestion("");
      }
    }
  }

  return (
    <main className="savia-page savia-studio">
      <header className="savia-topline">
        <span className="whitespace-nowrap"><span className="savia-signal" aria-hidden="true" /> Savia · Telúrica</span>
        <div className="savia-top-actions">
          <button type="button" className="savia-clear" disabled={!hydrated || (!engaged && !question)} onClick={() => stop(true)}><Trash2 className="size-4" aria-hidden="true" /> Limpiar chat</button>
        <Link to="/fuentes"><ShieldCheck className="size-4" aria-hidden="true" /> Fuentes de los datos</Link></div>
      </header>
      <aside className="savia-guide" aria-label="Alcance del asistente"><span className="savia-guide-mark"><Bot aria-hidden="true" /></span><h2>Tu mesa de análisis</h2><p>Datos de Panamá, explicaciones claras y evidencias a la vista.</p><Link to="/terrenos"><MapPinned aria-hidden="true" /> Analizar un terreno</Link><Link to="/fuentes"><ShieldCheck aria-hidden="true" /> Revisar las fuentes</Link><div><strong>Cómo trabaja Savia</strong><ol><li>Consulta el catálogo del período.</li><li>Calcula cifras y visualizaciones.</li><li>Explica resultados y datos faltantes.</li></ol><p>Puede orientar estudios. No emite permisos de construcción ni predice sismos.</p></div></aside>
      <section className={engaged ? "savia-intro savia-intro-compact" : "savia-intro"} aria-labelledby="savia-title">
        <div className="savia-orb" aria-hidden="true"><span /><Bot /></div>
        <p className="savia-eyebrow">Asistente de análisis · Panamá</p>
        <h1 id="savia-title">Hola, soy Savia.</h1>
        <p>Pregunta por Panamá. Exploremos sus datos con <span>tablas, gráficas y mapas.</span></p>
        {!engaged && <div className="savia-starters">
          {SUGGESTIONS.map((suggestion, index) => {
            const Icon = icons[index] ?? Sparkles;
            return <button key={suggestion} type="button" disabled={pending || !hydrated} onClick={() => { setQuestion(suggestion); input.current?.focus(); }}>
              <Icon aria-hidden="true" /><span>{suggestion}</span>
            </button>;
          })}
        </div>}
      </section>

      <section className="savia-conversation" aria-label="Conversación con Savia">
        <div role="log" aria-label="Conversación con Savia" aria-live="polite" aria-relevant="additions">
          {turns.map((turn, index) => (
            <article className="savia-turn" key={turn.id}>
              {index === turns.length - 1 && <div ref={resultAnchor} className="savia-result-anchor" />}
              <div className="savia-user-message"><h2>{turn.question}</h2></div>
              <div className="savia-assistant-message">
                <div className="savia-author"><span className="savia-avatar"><Bot aria-hidden="true" /></span><strong>Savia</strong><span>{turn.reply.mode === "catalog" ? "Datos del catálogo" : "Análisis con IA"}</span></div>
                <div className="savia-prose">{turn.reply.answer.split("\n\n").map((paragraph, paragraphIndex) => {
                  const [title, ...items] = paragraph.split("\n· ");
                  if (items.length) return (
                    <section key={paragraphIndex} className="savia-facts" aria-label="Datos verificados del catálogo">
                      <h3>{title!.replace(/\*\*/g, "")}</h3>
                      <ul>{items.map((item, i) => <li key={i}>{item}</li>)}</ul>
                    </section>
                  );
                  return <p key={paragraphIndex} className={paragraphIndex === 0 ? "savia-period" : undefined}>{paragraph}</p>;
                })}</div>
                <SaviaResult reply={turn.reply} question={turn.question} />
                <p className="savia-footnote">Datos consultados el {saviaDate(turn.reply.generatedAt)} · hora de Panamá · Respuesta en {turn.seconds} s</p>
              </div>
            </article>
          ))}
        </div>
        {pending && <div className="savia-turn"><div className="savia-user-message"><h2>{pendingQuestion}</h2></div><div ref={pendingAnchor}><SaviaThinking phase={phase} elapsed={elapsed} onStop={() => stop()} /></div></div>}
      </section>

      <form action="/api/chat" method="post" onSubmit={submit} aria-label="Pregunta a Savia" className="savia-composer">
        <label htmlFor="savia-question" className="sr-only">Tu pregunta sobre Panamá</label>
        <textarea ref={input} id="savia-question" name="question" value={question} onChange={event => { setQuestion(event.target.value); setError(""); }}
          required minLength={1} maxLength={12000} rows={2} disabled={pending || !hydrated}
          aria-describedby="savia-help" aria-invalid={!!error}
          onKeyDown={event => {
            if (event.key === "Enter" && !event.shiftKey) {
              if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
              event.preventDefault(); event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder="Escribe tu pregunta. Por ejemplo: ¿qué estudios necesita mi terreno?" />
        <div className="savia-composer-bottom">
          <div className="savia-period">
            <label htmlFor="savia-period">Período</label>
            <select id="savia-period" name="period" value={period} disabled={pending || !hydrated} onChange={event => setPeriod(event.target.value as AssistantInput["period"])}>
              <option value="24h">Últimas 24 horas</option><option value="7d">Últimos 7 días</option><option value="30d">Últimos 30 días</option><option value="90d">Últimos 90 días</option><option value="365d">Último año</option>
            </select>
          </div>
          {pending ? <button type="button" className="savia-submit savia-stop" onClick={() => stop()}><Square className="size-4" aria-hidden="true" /> Detener</button>
            : <button type="submit" className="savia-submit" disabled={!hydrated}><Send className="size-4" aria-hidden="true" /> Consultar a Savia</button>}
        </div>
        {error && <div className="savia-error-panel"><p role="alert" className="savia-form-error">{error}</p><button type="submit" className="savia-text-button" disabled={pending}>Reintentar consulta</button></div>}
        {notice && <p role="status" className="savia-footnote">{notice}</p>}
      </form>
      <p id="savia-help" className="savia-help">Enter para enviar · Mayús + Enter para una nueva línea. Verifica las fuentes antes de tomar decisiones.</p>
      <p className="savia-disclaimer">Actividad observada y orientación educativa. Para construir, consulta estudios geotécnicos y a un profesional. <Link to="/educacion">Preparación y prevención</Link></p>
    </main>
  );
}
