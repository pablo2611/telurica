import { AnimatePresence, motion } from "motion/react";
import { Check, ExternalLink, Plus, RotateCcw } from "lucide-react";
import { useEffect, useId, useState } from "react";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { FAQ, KIT, OFFICIAL_LINKS, PHASES, type Section } from "@/features/education/content";
import { cn } from "@/lib/utils";

export function SectionHeading({ section, children }: { section: Section; children?: React.ReactNode }) {
  const Icon = section.icon;
  return (
    <h2 id={section.id} className="guide-h2">
      <span className="guide-h2-icon" aria-hidden="true"><Icon className="size-5" /></span>
      {children ?? section.label}
    </h2>
  );
}

/** Corte del terreno: hipocentro, epicentro y profundidad. Las ondas se expanden una vez al entrar en pantalla. */
export function CrossSection() {
  const labels = [
    ["Epicentro", "El punto de la superficie situado sobre el origen del sismo."],
    ["Hipocentro", "El lugar bajo tierra donde comienza la ruptura."],
    ["Profundidad", "La distancia vertical entre el hipocentro y la superficie."],
  ] as const;
  return (
    <figure className="guide-figure">
      <svg viewBox="0 0 640 280" className="w-full" role="img" aria-label="Corte del terreno: el hipocentro está bajo tierra y el epicentro es el punto de la superficie justo encima">
        <defs>
          <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--surface-raised)" />
            <stop offset="1" stopColor="var(--background)" />
          </linearGradient>
        </defs>
        <rect x="0" y="60" width="640" height="220" fill="url(#ground)" />
        <path d="M0 60 Q160 48 320 60 T640 56" fill="none" stroke="var(--foreground)" strokeOpacity="0.7" strokeWidth="2" />
        {[0, 1, 2, 3].map((i) => (
          <motion.circle key={i} cx="320" cy="210" fill="none" stroke="var(--primary)" strokeWidth="1.5"
            initial={{ r: 8, opacity: 0 }} whileInView={{ r: 34 + i * 34, opacity: 0.7 - i * 0.15 }} viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 1.1, delay: i * 0.18, ease: [0.22, 1, 0.36, 1] }} />
        ))}
        <line x1="320" y1="60" x2="320" y2="210" stroke="var(--foreground)" strokeOpacity="0.6" strokeDasharray="3 5" />
        <circle cx="320" cy="210" r="7" fill="var(--mag-5)" />
        <circle cx="320" cy="58" r="6" fill="var(--foreground)" />
        <g className="font-sans" fontSize="24" fill="var(--foreground)">
          <text x="336" y="38">Epicentro</text>
          <text x="336" y="218">Hipocentro</text>
          <text x="172" y="142">Profundidad</text>
        </g>
      </svg>
      <dl className="guide-defs">
        {labels.map(([term, def]) => <div key={term}><dt>{term}</dt><dd>{def}</dd></div>)}
      </dl>
    </figure>
  );
}

/** Energía relativa por magnitud: cada punto ≈ 32 veces más energía (USGS). */
export function MagnitudeScale() {
  const rows = [3, 4, 5, 6, 7];
  return (
    <figure className="guide-figure">
      <div className="space-y-3" role="img" aria-label="Cada punto de magnitud libera unas 32 veces más energía que el anterior">
        {rows.map((m, i) => {
          const width = Math.max(1.2, (32 ** i / 32 ** 4) * 100);
          return (
            <div key={m} className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3">
              <span className="num whitespace-nowrap font-mono text-sm">Magnitud {m}</span>
              <div className="h-3 overflow-hidden rounded-full bg-surface-raised">
                <motion.div className="h-full rounded-full" style={{ background: `var(--mag-${i + 1})` }}
                  initial={{ width: 0 }} whileInView={{ width: `${width}%` }} viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.9, delay: i * 0.12, ease: [0.22, 1, 0.36, 1] }} />
              </div>
              <span className="num whitespace-nowrap text-right font-mono text-xs text-muted-foreground">×{(32 ** i).toLocaleString("es-PA")}</span>
            </div>
          );
        })}
      </div>
      <figcaption>Energía relativa liberada. Un sismo de magnitud 7 libera alrededor de un millón de veces más energía que uno de magnitud 3.</figcaption>
    </figure>
  );
}

/** Antes, durante y después como pestañas: se lee una fase a la vez. */
export function PhaseTabs() {
  const [phase, setPhase] = useState<(typeof PHASES)[number]["id"]>("durante");
  const base = useId();
  const current = PHASES.find((p) => p.id === phase)!;
  return (
    <div className="guide-phases">
      <div role="tablist" aria-label="Fases" className="guide-phase-tabs">
        {PHASES.map((p) => (
          <button key={p.id} id={`${base}-${p.id}`} role="tab" type="button" aria-selected={p.id === phase} aria-controls={`${base}-panel`}
            onClick={() => setPhase(p.id)} className="guide-phase-tab">
            {p.id === phase && <motion.span layoutId={`${base}-pill`} className="guide-phase-pill" transition={{ type: "spring", bounce: 0.18, duration: 0.4 }} />}
            <span className="relative">{p.title}</span>
          </button>
        ))}
      </div>
      <div id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-${phase}`} className="guide-phase-panel">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={phase} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
            <p className="guide-phase-summary">{current.summary}</p>
            <ol className="guide-steps">
              {current.items.map((item) => <li key={item}>{item}</li>)}
            </ol>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

const KIT_KEY = "telurica:kit:v1";

/** Lista del kit que recuerda lo marcado en este navegador. */
export function KitChecklist() {
  const [done, setDone] = useState<Set<string>>(new Set());
  useEffect(() => {
    try { setDone(new Set(JSON.parse(localStorage.getItem(KIT_KEY) ?? "[]") as string[])); } catch { /* almacenamiento no disponible */ }
  }, []);
  const update = (next: Set<string>) => {
    setDone(next);
    try { localStorage.setItem(KIT_KEY, JSON.stringify([...next])); } catch { /* almacenamiento no disponible */ }
  };
  const toggle = (id: string) => { const next = new Set(done); if (next.has(id)) next.delete(id); else next.add(id); update(next); };
  const count = KIT.filter((k) => done.has(k.id)).length;
  return (
    <div className="guide-kit">
      <div className="guide-kit-head">
        <p><strong className="num">{count} de {KIT.length}</strong> listos{count === KIT.length ? ". Su kit está completo." : ""}</p>
        <div className="guide-kit-bar" aria-hidden="true"><motion.span animate={{ width: `${(count / KIT.length) * 100}%` }} transition={{ type: "spring", bounce: 0, duration: 0.4 }} /></div>
        {count > 0 && <button type="button" onClick={() => update(new Set())} className="guide-kit-reset"><RotateCcw className="size-3.5" aria-hidden="true" />Desmarcar todo</button>}
      </div>
      <ul className="guide-kit-list">
        {KIT.map((item) => {
          const checked = done.has(item.id);
          return (
            <li key={item.id}>
              <button type="button" role="checkbox" aria-checked={checked} onClick={() => toggle(item.id)} className={cn("guide-kit-item", checked && "is-done")}>
                <span className="guide-kit-box" aria-hidden="true">
                  <AnimatePresence initial={false}>{checked && <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ duration: 0.15 }}><Check className="size-3.5" strokeWidth={3} /></motion.span>}</AnimatePresence>
                </span>
                <span><span className="block font-medium">{item.label}</span><span className="block text-sm text-muted-foreground">{item.detail}</span></span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted-foreground">Lo que marque se guarda solo en este navegador. Prepare una mochila por hogar para al menos 72 horas.</p>
    </div>
  );
}

export function OfficialLinks() {
  return (
    <ul className="guide-links">
      {OFFICIAL_LINKS.map((link) => (
        <li key={link.url}>
          <a href={link.url} target="_blank" rel="noreferrer" className="guide-link">
            <span>
              <span className="block font-semibold">{link.name}</span>
              <span className="block text-sm text-muted-foreground">{link.full}</span>
              <span className="mt-2 block text-sm">{link.detail}</span>
            </span>
            <ExternalLink className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">(abre en otra pestaña)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function Faq() {
  return (
    <AccordionPrimitive.Root type="single" collapsible className="guide-faq">
      {FAQ.map(([question, answer]) => (
        <AccordionPrimitive.Item key={question} value={question} className="guide-faq-item">
          <AccordionPrimitive.Header>
            <AccordionPrimitive.Trigger className="guide-faq-trigger">
              <span>{question}</span>
              <Plus className="guide-faq-icon size-4 shrink-0" aria-hidden="true" />
            </AccordionPrimitive.Trigger>
          </AccordionPrimitive.Header>
          <AccordionPrimitive.Content className="guide-faq-content">
            <p>{answer}</p>
          </AccordionPrimitive.Content>
        </AccordionPrimitive.Item>
      ))}
    </AccordionPrimitive.Root>
  );
}
