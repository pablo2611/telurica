import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowUp, BookOpen, CalendarDays, ChartLine, Check, Copy, MapPinned, ShieldCheck, Sparkles, Square, SquarePen, Zap } from "lucide-react";
import { SaviaResult } from "@/components/assistant/SaviaResult";
import { SaviaThinking } from "@/components/assistant/SaviaThinking";
import { SUGGESTIONS, isSeismicQuestion, type AssistantReply, type ChatPhase, type AssistantInput } from "@/features/assistant/contract";
import { readAssistant } from "@/features/assistant/stream";
import { requestedPeriod } from "@/features/assistant/presentation";
import { useHydrated } from "@/hooks/use-hydrated";
import { assistantHelp } from "@/features/assistant/help";
import { useQuery } from "@tanstack/react-query";
import { getDailySuggestions } from "@/features/assistant/suggestions.functions";

export const Route = createFileRoute("/savia")({
  validateSearch: (search: Record<string, unknown>): { question?: string } => typeof search["question"] === "string" ? { question: search["question"].slice(0, 12000) } : {},
  head: () => ({ meta: [
    { title: "Savia · Asistente sísmico de Telúrica" },
    { name: "description", content: "Pregunta por los sismos de Panamá: respuestas claras con datos de USGS y EMSC, y mapas o gráficas cuando hacen falta." },
  ] }),
  component: Savia,
});

type Turn = { id: number; question: string; reply: AssistantReply; seconds: number };
const icons = [Zap, MapPinned, ChartLine, BookOpen];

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
  const suggestions = useQuery({ queryKey: ["savia-daily-suggestions"], queryFn: () => getDailySuggestions(), enabled: hydrated && !engaged, staleTime: 15 * 60000, refetchInterval: 15 * 60000, retry: false });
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
    if (!assistantHelp(submitted) && !isSeismicQuestion([...history, submitted].join(" "))) {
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
      if (input.current) input.current.style.height = "auto";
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

  function ask(text: string) {
    setQuestion(text);
    // Doble frame: el formulario se envía cuando el texto ya está en el estado.
    requestAnimationFrame(() => requestAnimationFrame(() => input.current?.form?.requestSubmit()));
  }

  function grow(element: HTMLTextAreaElement) {
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 200)}px`;
  }

  return (
    <main className="sv-page">
      <header className="sv-top">
        <div className="sv-brand"><span className="sv-avatar" aria-hidden="true"><Sparkles className="size-4" /></span><span><strong>Savia</strong><span>Asistente sísmico de Panamá</span></span></div>
        <div className="sv-top-actions">
          {engaged && <button type="button" onClick={() => stop(true)} disabled={!hydrated}><SquarePen className="size-4" aria-hidden="true" /><span>Nueva conversación</span></button>}
          <Link to="/fuentes"><ShieldCheck className="size-4" aria-hidden="true" /><span>Fuentes</span></Link>
        </div>
      </header>

      {!engaged && (
        <section className="sv-empty" aria-labelledby="savia-title">
          <h1 id="savia-title">¿Qué quieres consultar?</h1>
          <p>Sismos de Panamá, explicados con datos y mapas.</p>
          <ul className="sv-suggestions">
            {(suggestions.data?.items ?? SUGGESTIONS.map(item => ({ ...item, source: "Pregunta general" }))).map(({ text, hint }, index) => {
              const Icon = icons[index] ?? Sparkles;
              return (
                <li key={text}>
                  <button type="button" disabled={pending || !hydrated} onClick={() => ask(text)}>
                    <Icon className="size-4" aria-hidden="true" /><span>{text}</span><small>{hint}</small>
                  </button>
                </li>
              );
            })}
          </ul>
          <details className="sv-suggestion-context"><summary>Sobre las sugerencias de hoy</summary>
            <p>{suggestions.data ? `${suggestions.data.day} · hora de Panamá. Cambian cada día; los datos se consultan al enviar.` : suggestions.isError ? "No pudimos cargar las sugerencias del día. Mostramos preguntas generales." : "Preparando las sugerencias del día. Mientras tanto, puedes usar las preguntas generales."}</p>
            {suggestions.data && <ul>{suggestions.data.items.map(item => <li key={item.text}><strong>{item.hint}:</strong> {item.source}</li>)}</ul>}
            {suggestions.data?.news && <p>Noticia para contrastar: <a href={suggestions.data.news.link} target="_blank" rel="noopener noreferrer">{suggestions.data.news.title}</a>. El titular orienta la sugerencia; Savia no analiza automáticamente el artículo ni confirma sus afirmaciones.</p>}
          </details>
        </section>
      )}

      <section className="sv-thread" aria-label="Conversación con Savia" hidden={!engaged}>
        <div role="log" aria-live="polite" aria-relevant="additions">
          {turns.map((turn, index) => (
            <article className="sv-turn" key={turn.id}>
              {index === turns.length - 1 && <div ref={resultAnchor} className="sv-anchor" />}
              <p className="sv-user">{turn.question}</p>
              <div className="sv-reply">
                <span className="sv-avatar" aria-hidden="true"><Sparkles className="size-4" /></span>
                <div className="sv-reply-body">
                  <div className="sv-prose">{turn.reply.answer.split("\n\n").map((paragraph, i) => <p key={i}>{paragraph}</p>)}</div>
                  <SaviaResult reply={turn.reply} question={turn.question} />
                  <div className="sv-meta">
                    <span>{assistantHelp(turn.question) ? "Ayuda de Savia" : turn.reply.mode === "catalog" ? "Solo datos del catálogo" : "Respuesta con IA"} · {turn.seconds} s</span>
                    <CopyButton text={turn.reply.answer} />
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
        {pending && (
          <article className="sv-turn">
            <p className="sv-user">{pendingQuestion}</p>
            <div className="sv-reply" ref={pendingAnchor}>
              <span className="sv-avatar is-busy" aria-hidden="true"><Sparkles className="size-4" /></span>
              <div className="sv-reply-body"><SaviaThinking phase={phase} elapsed={elapsed} onStop={() => stop()} /></div>
            </div>
          </article>
        )}
      </section>

      <div className="sv-dock">
        {error && <div className="sv-error" role="alert"><span>{error}</span><button type="button" onClick={() => input.current?.form?.requestSubmit()} disabled={pending}>Reintentar</button></div>}
        {notice && <p role="status" className="sv-notice">{notice}</p>}
        <form action="/api/chat" method="post" onSubmit={submit} aria-label="Pregunta a Savia" className="sv-composer">
          <label htmlFor="savia-question" className="sr-only">Tu pregunta sobre Panamá</label>
          <textarea ref={input} id="savia-question" name="question" value={question}
            onChange={event => { setQuestion(event.target.value); setError(""); grow(event.currentTarget); }}
            required minLength={1} maxLength={12000} rows={1} disabled={pending || !hydrated}
            aria-describedby="savia-help" aria-invalid={!!error}
            onKeyDown={event => {
              if (event.key === "Enter" && !event.shiftKey) {
                if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
                event.preventDefault(); event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Pregunta sobre sismos, fallas o tu terreno…" />
          <div className="sv-composer-row">
            <label className="sv-period">
              <CalendarDays className="size-4" aria-hidden="true" />
              <span className="sr-only">Período</span>
              <select id="savia-period" name="period" value={period} disabled={pending || !hydrated} onChange={event => setPeriod(event.target.value as AssistantInput["period"])}>
                <option value="24h">24 horas</option><option value="7d">7 días</option><option value="30d">30 días</option><option value="90d">90 días</option><option value="365d">1 año</option>
              </select>
            </label>
            {pending
              ? <button type="button" className="sv-send is-stop" onClick={() => stop()} aria-label="Detener"><Square className="size-4" aria-hidden="true" /></button>
              : <button type="submit" className="sv-send" disabled={!hydrated || !question.trim()} aria-label="Enviar pregunta"><ArrowUp className="size-5" aria-hidden="true" /></button>}
          </div>
        </form>
        <p id="savia-help" className="sv-help">Enter envía · Mayús + Enter salta de línea. Orientación educativa: no predice sismos ni certifica terrenos. <Link to="/educacion">Preparación</Link></p>
      </div>
    </main>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="sv-copy" onClick={() => {
      void navigator.clipboard?.writeText(text).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1600); }).catch(() => undefined);
    }}>
      {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}{copied ? "Copiado" : "Copiar"}
    </button>
  );
}
