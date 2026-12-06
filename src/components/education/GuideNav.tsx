import { motion } from "motion/react";
import { useEffect, useRef } from "react";
import type { Section } from "@/features/education/content";
import { cn } from "@/lib/utils";

/** Índice lateral (escritorio): marca la sección visible y el avance de lectura. */
export function GuideNav({ sections, active, progress }: { sections: Section[]; active: string; progress: number }) {
  return (
    <nav aria-label="Índice de la guía" className="guide-nav">
      <div className="guide-progress" aria-hidden="true"><span style={{ transform: `scaleY(${progress})` }} /></div>
      <ul>
        {sections.map(({ id, label, icon: Icon }) => {
          const current = id === active;
          return (
            <li key={id}>
              <a href={`#${id}`} aria-current={current ? "location" : undefined} className="guide-nav-link">
                {current && <motion.span layoutId="guide-nav-active" className="guide-nav-pill" transition={{ type: "spring", bounce: 0.18, duration: 0.45 }} />}
                <Icon className="relative size-4 shrink-0" aria-hidden="true" />
                <span className="relative">{label}</span>
              </a>
            </li>
          );
        })}
      </ul>
      <p className="guide-progress-label">{Math.round(progress * 100)} % leído</p>
    </nav>
  );
}

/** Índice horizontal (móvil y tableta), fijo bajo la cabecera. */
export function GuideChips({ sections, active }: { sections: Section[]; active: string }) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-id="${active}"]`)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [active]);
  return (
    <nav aria-label="Índice de la guía" className="guide-chips lg:hidden">
      <ul ref={list}>
        {sections.map(({ id, label, icon: Icon }) => (
          <li key={id} data-id={id}>
            <a href={`#${id}`} aria-current={id === active ? "location" : undefined} className={cn("guide-chip", id === active && "is-active")}>
              <Icon className="size-3.5" aria-hidden="true" />{label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
