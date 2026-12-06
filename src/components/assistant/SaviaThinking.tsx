import { Check } from "lucide-react";
import { PHASES, type ChatPhase } from "@/features/assistant/contract";

/** Progreso real de la consulta: cada fase la anuncia el servidor. */
export function SaviaThinking({ phase, elapsed, onStop }: { phase: ChatPhase; elapsed: number; onStop: () => void }) {
  const active = PHASES.findIndex(item => item.id === phase);
  return (
    <div className="sv-thinking" role="status" aria-live="polite">
      <p className="sv-thinking-title"><span className="sv-dots" aria-hidden="true"><i /><i /><i /></span>{PHASES[active]?.label}…</p>
      <ol className="sv-phases" aria-label="Fases de la consulta">
        {PHASES.map((step, index) => (
          <li key={step.id} data-state={index < active ? "done" : index === active ? "active" : "waiting"}>
            {index < active && <Check className="size-3" aria-hidden="true" />}{step.label}
          </li>
        ))}
      </ol>
      <p className="sv-thinking-meta">
        <span aria-live="off">{elapsed} s</span>
        {elapsed >= 12 && <span>Las fuentes tardan más de lo habitual (máximo 45 s).</span>}
        <button type="button" onClick={onStop}>Detener</button>
      </p>
    </div>
  );
}
