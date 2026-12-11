import { useEffect, useId, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { ROCK_DURATION, ROCK_STAGES, rockFrame, waveFrame, type RockMode } from "./rock-physics";

const modes: { id: RockMode; label: string; detail: string }[] = [
  { id: "slip", label: "Lateral", detail: "Los bloques se deslizan de lado a lo largo de la falla." },
  { id: "compression", label: "Compresión", detail: "Los bloques convergen; el deslizamiento incluye levantamiento relativo." },
  { id: "extension", label: "Separación", detail: "Los bloques se separan; un lado desciende respecto al otro." },
];
const explanations = [
  "La fricción mantiene la falla trabada mientras se acumula deformación.",
  "Se supera la resistencia de la falla y los bloques se deslizan de golpe.",
  "La energía se propaga: la onda P avanza más rápido que la S.",
  "La redistribución del esfuerzo puede desencadenar nuevas rupturas.",
  "La vibración se atenúa; los bloques quedan desplazados.",
];
const pulses = [{ onset: 1.4, amplitude: 1 }, { onset: 4, amplitude: .42 }, { onset: 6.2, amplitude: .22 }];

export function RockSimulation() {
  const [mode, setMode] = useState<RockMode>("slip"), [playing, setPlaying] = useState(false);
  const [stage, setStage] = useState(0), [started, setStarted] = useState(false), [finished, setFinished] = useState(false);
  const [reduced, setReduced] = useState(false), [inView, setInView] = useState(true), [visible, setVisible] = useState(true);
  const root = useRef<HTMLElement>(null), svg = useRef<SVGSVGElement>(null), elapsed = useRef(0);
  const id = useId().replace(/:/g, ""), caption = `${id}-caption`;
  const active = playing && inView && visible && !reduced;

  function draw(time: number) {
    const node = svg.current;
    if (!node) return;
    const frame = rockFrame(time, mode);
    [frame.a, frame.b].forEach((offset, i) => {
      const block = node.querySelector<SVGGElement>(`[data-rock="${i}"]`);
      if (block) block.style.transform = `translate(${offset[0]}px, ${offset[1]}px)`;
    });
    node.querySelectorAll<SVGEllipseElement>("[data-wave]").forEach((wave, i) => {
      const pulse = pulses[Math.floor(i / 2)]!;
      const value = waveFrame(time, pulse.onset, i % 2 === 0 ? "P" : "S", pulse.amplitude);
      wave.style.transform = `scale(${value.scale})`;
      wave.style.opacity = reduced ? "0" : String(value.opacity);
    });
    const stress = node.querySelector<SVGRectElement>("[data-stress]");
    if (stress) stress.style.transform = `scaleX(${time < 1.4 ? .08 + time / 1.4 * .92 : .18})`;
    setStage(old => old === frame.stage ? old : frame.stage);
  }
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const preference = () => { setReduced(media.matches); setPlaying(false); };
    preference(); media.addEventListener("change", preference);
    const visibility = () => setVisible(!document.hidden);
    visibility(); document.addEventListener("visibilitychange", visibility);
    const observer = "IntersectionObserver" in window ? new IntersectionObserver(entries => setInView(entries[0]?.isIntersecting ?? false)) : null;
    if (root.current) observer?.observe(root.current);
    return () => { media.removeEventListener("change", preference); document.removeEventListener("visibilitychange", visibility); observer?.disconnect(); };
  }, []);
  useEffect(() => {
    draw(elapsed.current);
    if (!active) return;
    let request = 0, previous: number | null = null;
    const tick = (now: number) => {
      if (previous !== null) elapsed.current = Math.min(ROCK_DURATION, elapsed.current + Math.min((now - previous) / 1000, .05));
      previous = now; draw(elapsed.current);
      if (elapsed.current >= ROCK_DURATION) { setPlaying(false); setFinished(true); return; }
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
    // draw reads only these reactive scene settings; elapsed is intentionally a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, mode, reduced]);

  function reset(nextMode = mode) {
    elapsed.current = 0; setMode(nextMode); setPlaying(false); setStarted(false); setFinished(false); setStage(0);
    // Reset immediately even if the selected mode did not change.
    if (svg.current) {
      svg.current.querySelectorAll<SVGElement>("[data-rock]").forEach(block => { block.style.transform = "translate(0px, 0px)"; });
      svg.current.querySelectorAll<SVGElement>("[data-wave]").forEach(wave => { wave.style.opacity = "0"; });
      const stress = svg.current.querySelector<SVGElement>("[data-stress]");
      if (stress) stress.style.transform = "scaleX(.08)";
    }
  }
  function play() {
    if (reduced) {
      const next = !started || finished ? 0 : Math.min(4, stage + 1);
      elapsed.current = [0, 1.6, 2.6, 4.6, 8][next]!;
      setStarted(true); setFinished(next === 4); draw(elapsed.current); return;
    }
    if (finished) { elapsed.current = 0; setFinished(false); }
    setStarted(true); setPlaying(value => !value);
  }
  return <figure ref={root} className="tect-demo tect-rock-demo" data-mode={mode} data-playing={active} aria-describedby={caption}>
    <div className="tect-demo-top"><span>Laboratorio de una falla</span><button type="button" onClick={reset.bind(null, mode)} aria-label="Reiniciar simulación"><RotateCcw aria-hidden="true" />Reiniciar</button></div>
    <svg ref={svg} viewBox="0 0 520 310" aria-hidden="true" className="tect-rock-scene">
      <defs>
        <filter id={`${id}-stone`} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="3" seed="9" result="noise" /><feColorMatrix in="noise" type="saturate" values="0" /><feComponentTransfer><feFuncR type="linear" slope=".4" intercept=".65" /><feFuncG type="linear" slope=".4" intercept=".65" /><feFuncB type="linear" slope=".4" intercept=".65" /></feComponentTransfer><feBlend in="SourceGraphic" mode="multiply" /></filter>
        <linearGradient id={`${id}-top`} x2=".2" y2="1"><stop stopColor="#b6ad91" /><stop offset="1" stopColor="#8c8c72" /></linearGradient>
        <linearGradient id={`${id}-front`} x2=".1" y2="1"><stop stopColor="#9b8064" /><stop offset=".5" stopColor="#6b5e50" /><stop offset="1" stopColor="#494641" /></linearGradient>
        <pattern id={`${id}-grain`} width="19" height="23" patternUnits="userSpaceOnUse"><path d="M2 3l4 1m7 8l3-1M4 18l2-2m10 5l2 1" stroke="#201d18" strokeWidth=".8" opacity=".24" /><path d="M9 6l2-1M1 12h2m8 8h2" stroke="#f4e5c4" strokeWidth=".9" opacity=".3" /></pattern>
        <pattern id={`${id}-strata`} width="170" height="42" patternUnits="userSpaceOnUse"><path d="M-10 18Q40 13 87 20T180 15" fill="none" stroke="#cfb28b" strokeWidth="8" opacity=".35" /><path d="M-10 34Q32 27 90 34T180 29" fill="none" stroke="#252720" strokeWidth="2" opacity=".5" /></pattern>
        <clipPath id={`${id}-left`}><path d="M36 96L208 52L246 96L242 124L249 145L239 166L247 190L239 229L70 267L36 220Z" /></clipPath>
        <clipPath id={`${id}-right`}><path d="M256 98L432 53L482 101L482 223L297 270L256 230L264 198L255 170L264 147L255 123Z" /></clipPath>
        <radialGradient id={`${id}-ground`}><stop stopColor="#b8a181" stopOpacity=".18" /><stop offset="1" stopColor="#b8a181" stopOpacity="0" /></radialGradient>
      </defs>
      <ellipse cx="260" cy="254" rx="240" ry="43" fill={`url(#${id}-ground)`} />
      <g data-rock="0" filter={`url(#${id}-stone)`} clipPath={`url(#${id}-left)`}>
        <path d="M36 96L208 52L246 96L70 144Z" fill={`url(#${id}-top)`} />
        <path d="M70 144L246 96V230L70 267Z" fill={`url(#${id}-front)`} />
        <path d="M36 96L70 144V267L36 220Z" fill="#514f46" />
        <path d="M70 144L246 96V230L70 267Z" fill={`url(#${id}-strata)`} />
        <path d="M109 124l18-22 35 7 13-20 36 1M87 179l22 10-4 34m62-69 14 21-9 25" fill="none" stroke="#423c30" strokeWidth="1.5" opacity=".7" />
        <path d="M0 0H520V310H0Z" fill={`url(#${id}-grain)`} />
      </g>
      <g data-rock="1" filter={`url(#${id}-stone)`} clipPath={`url(#${id}-right)`}>
        <path d="M256 98L432 53L482 101L297 150Z" fill={`url(#${id}-top)`} />
        <path d="M297 150L482 101V223L297 270Z" fill={`url(#${id}-front)`} />
        <path d="M256 98L297 150V270L256 230Z" fill="#575247" />
        <path d="M297 150L482 101V223L297 270Z" fill={`url(#${id}-strata)`} />
        <path d="M325 128l11-21 30 8 23-23 41 4m-94 78 15 22-10 22m95-55-13 27 16 15" fill="none" stroke="#423c30" strokeWidth="1.5" opacity=".7" />
        <path d="M0 0H520V310H0Z" fill={`url(#${id}-grain)`} />
      </g>
      <g className="tect-rock-waves">{pulses.flatMap((_, i) => ["P", "S"].map(type => <ellipse key={`${i}-${type}`} data-wave={type} cx="252" cy="169" rx="12" ry="8" fill="none" stroke={type === "P" ? "#e5c596" : "#c48269"} strokeWidth="1.5" vectorEffect="non-scaling-stroke" style={{ opacity: 0, transformOrigin: "252px 169px" }} />))}</g>
      <path d="M252 156v26m-13-13h26" stroke="#edd8b8" strokeWidth="1.5" />
      <text x="268" y="176" className="tect-rock-label">Foco</text>
      <text x="36" y="28" className="tect-rock-label">Tensión acumulada</text>
      <rect x="190" y="18" width="130" height="8" rx="4" fill="#3e3c35" />
      <rect data-stress x="190" y="18" width="130" height="8" rx="4" fill="#c69b65" style={{ transform: "scaleX(.08)", transformOrigin: "190px 22px" }} />
    </svg>
    <div className="tect-mode-controls" role="group" aria-label="Tipo de movimiento ilustrado">{modes.map(item => <button key={item.id} type="button" aria-pressed={mode === item.id} onClick={() => reset(item.id)}>{item.label}</button>)}</div>
    <div className="tect-sim-transport"><button type="button" className="tect-sim-play" onClick={play}>{playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}{reduced ? !started || finished ? "Ver secuencia por pasos" : "Siguiente etapa" : playing ? "Pausar simulación" : finished ? "Repetir simulación" : started ? "Continuar simulación" : "Simular sismo y réplicas"}</button><span>Tiempo y desplazamiento ilustrativos</span></div>
    <ol className="tect-sim-stages" aria-label="Etapas de la simulación">{ROCK_STAGES.map((label, i) => <li key={label} aria-current={stage === i ? "step" : undefined}><span>{i + 1}</span>{label}</li>)}</ol>
    <figcaption id={caption}><strong>{ROCK_STAGES[stage]}</strong><p role="status">{explanations[stage]}</p><small>{modes.find(item => item.id === mode)!.detail} Modelo educativo simplificado; no reproduce una falla de Panamá ni predice eventos.</small></figcaption>
    <details className="tect-sim-method"><summary>Qué representa esta simulación</summary><p>El rebote elástico se ilustra con una respuesta masa–resorte amortiguada (masa 1, rigidez 100, amortiguación 10, sin unidades físicas). Las ondas pierden amplitud al expandirse y la P precede a la S. Las dos réplicas son ejemplos de liberación posterior de esfuerzo: sus tiempos y tamaños no son una predicción ni un cálculo de Omori. La escala está comprimida para enseñar el proceso.</p><a href="https://www.bgs.ac.uk/discovering-geology/earth-hazards/earthquakes/what-causes-earthquakes/" target="_blank" rel="noopener noreferrer">Rebote elástico · British Geological Survey</a><a href="https://earthquake.usgs.gov/research/eqproc/posteqmotions.php" target="_blank" rel="noopener noreferrer">Movimiento posterior al sismo · USGS</a></details>
  </figure>;
}
