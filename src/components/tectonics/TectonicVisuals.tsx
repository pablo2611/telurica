import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { Pause, Play } from "lucide-react";
import { FAULTS, type Fault } from "@/data/tectonics";
import { PANAMA_OUTLINE } from "@/data/panama-outline";
import { TECTONIC_EVIDENCE } from "@/data/tectonic-media";

/** Short, once-only educational reveals; content is visible even without JavaScript. */
export function useTectonicEntrance(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = ref.current;
    if (!root || !("IntersectionObserver" in window)) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const animations = new Set<Animation>();
    const observer = new IntersectionObserver(entries => {
      entries.forEach((entry, i) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        if (reduce.matches || !("animate" in entry.target)) return;
        const animation = entry.target.animate([{ opacity: .72, transform: "translateY(8px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 250, delay: (i % 3) * 40, easing: "cubic-bezier(0.23,1,0.32,1)" });
        animations.add(animation);
        animation.onfinish = () => animations.delete(animation);
        animation.oncancel = () => animations.delete(animation);
      });
    }, { threshold: .08 });
    root.querySelectorAll(".tect-reveal").forEach(el => observer.observe(el));
    const onReduce = () => { if (reduce.matches) animations.forEach(animation => animation.cancel()); };
    reduce.addEventListener("change", onReduce);
    return () => { observer.disconnect(); animations.forEach(animation => animation.cancel()); reduce.removeEventListener("change", onReduce); };
  }, [ref]);
}

const modes = [
  { id: "slip", label: "Lateral", title: "Deslizamiento lateral", detail: "Dos bloques se desplazan de lado a lo largo de una falla." },
  { id: "compression", label: "Compresión", title: "Los bloques se acercan", detail: "La compresión aproxima los bloques y puede deformar o elevar la corteza." },
  { id: "extension", label: "Separación", title: "Los bloques se separan", detail: "La extensión estira la corteza y puede favorecer fallas normales." },
] as const;
export function MotionDemo() {
  const [selected, setSelected] = useState(0), [playing, setPlaying] = useState(true), [inView, setInView] = useState(false), [visible, setVisible] = useState(true);
  const ref = useRef<HTMLElement>(null), captionId = useId();
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries => setInView(entries[0]?.isIntersecting ?? false));
    if (ref.current) observer.observe(ref.current);
    const visibility = () => setVisible(!document.hidden);
    visibility(); document.addEventListener("visibilitychange", visibility);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", visibility); };
  }, []);
  const mode = modes[selected]!;
  return <figure ref={ref} className="tect-demo" data-mode={mode.id} data-playing={playing && inView && visible} aria-describedby={captionId}>
    <div className="tect-demo-top"><span>El movimiento, explicado</span><button type="button" onClick={() => setPlaying(value => !value)}>{playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}{playing ? "Pausar esquema" : "Reanudar esquema"}</button></div>
    <svg viewBox="0 0 480 260" aria-hidden="true">
      <path d="M20 220H460M20 180H460M20 140H460M20 100H460M80 40V240M160 40V240M240 40V240M320 40V240M400 40V240" className="tect-demo-grid" />
      <g className="tect-block tect-block-a"><path d="M30 88L210 50L232 98L55 137Z" className="tect-rock-top" /><path d="M55 137L232 98L232 180L55 219Z" className="tect-rock-front" /><path d="M30 88L55 137L55 219L30 170Z" className="tect-rock-side" /><path d="M55 162L232 123M55 188L232 149" className="tect-rock-seam" /></g>
      <g className="tect-block tect-block-b"><path d="M246 98L419 60L448 103L276 142Z" className="tect-rock-top" /><path d="M276 142L448 103L448 180L276 221Z" className="tect-rock-front" /><path d="M246 98L276 142L276 221L246 175Z" className="tect-rock-side" /><path d="M276 166L448 127M276 191L448 152" className="tect-rock-seam" /></g>
      <path d="M238 52V229" className="tect-demo-fault" />
    </svg>
    <div className="tect-mode-controls" role="group" aria-label="Tipo de movimiento ilustrado">{modes.map((item, i) => <button key={item.id} type="button" aria-pressed={i === selected} aria-controls={captionId} onClick={() => setSelected(i)}>{item.label}</button>)}</div>
    <figcaption id={captionId}><strong>{mode.title}</strong><p>{mode.detail}</p><small>Esquema educativo. No reproduce una falla concreta, su velocidad ni un sismo futuro.</small></figcaption>
  </figure>;
}

export function FaultTrace({ fault }: { fault: Fault }) {
  const xs = fault.p.map(p => p[0]), ys = fault.p.map(p => p[1]);
  const minX = Math.min(...xs), maxY = Math.max(...ys);
  const dx = Math.max(...xs) - minX, dy = maxY - Math.min(...ys);
  const scale = Math.min(260 / (dx || .01), 110 / (dy || .01));
  const ox = (320 - dx * scale) / 2, oy = (170 - dy * scale) / 2;
  const points = fault.p.map(p => `${ox + (p[0] - minX) * scale},${oy + (maxY - p[1]) * scale}`).join(" ");
  return <svg className="tect-trace" viewBox="0 0 320 170" role="img" aria-label={`Esquema de la traza regional de ${fault.n}; no es una fotografía`}><path d="M0 42H320M0 85H320M0 128H320M80 0V170M160 0V170M240 0V170" className="tect-trace-grid" /><polyline points={points} className="tect-trace-glow" /><polyline points={points} className="tect-trace-line" /></svg>;
}
export function FaultMedia({ fault }: { fault: Fault }) {
  const photo = TECTONIC_EVIDENCE[fault.id]?.photo;
  const [failed, setFailed] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const image = imageRef.current;
    // A server-rendered image can fail before React attaches its error handler.
    if (image?.complete && image.naturalWidth === 0) setFailed(true);
  }, [photo?.url]);
  return <figure className="tect-fault-media"><div className="tect-media-frame">{photo && !failed ? <img ref={imageRef} src={photo.url} alt={photo.alt} width="1200" height="675" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} /> : <FaultTrace fault={fault} />}<span className="tect-media-tag">{photo && !failed ? "Fotografía de campo" : "Traza esquemática"}</span></div>
    <figcaption>{photo && !failed ? <><p>{photo.caption}</p><a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer">{photo.credit}</a></> : <p>{failed ? "La foto no está disponible. " : "Sin foto de campo verificada en esta selección. "}Esquema de Telúrica; consulta la documentación.</p>}</figcaption>
  </figure>;
}
export function RegionalAtlas() {
  return <figure className="tect-atlas tect-reveal"><div className="tect-section-heading"><span className="tect-kicker">Mapa regional</span><h2>Un istmo entre placas.</h2></div><svg viewBox="0 0 720 380" role="img" aria-label="Silueta de Panamá con límites de placa y fallas corticales regionales simplificadas"><path d={PANAMA_OUTLINE} className="tect-country" />{FAULTS.map(fault => <polyline key={fault.id} points={fault.p.map(p => `${(p[0] + 84) * 84},${(10.7 - p[1]) * 72}`).join(" ")} className={fault.k === "cortical" ? "tect-map-cortical" : "tect-map-boundary"} />)}</svg><figcaption><div className="tect-map-key"><span><i />Fallas en tierra</span><span><i />Límites de placa</span></div><p>Trazas simplificadas de Telúrica · contorno geoBoundaries, CC BY 4.0. No permite ubicar una falla dentro de una parcela.</p></figcaption></figure>;
}
