import { useEffect, useRef, useState, type RefObject } from "react";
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

export { RockSimulation as MotionDemo } from "./RockSimulation";

export function FaultTrace({ fault }: { fault: Fault }) {
  const xs = fault.p.map(p => p[0]), ys = fault.p.map(p => p[1]);
  const minX = Math.min(...xs), maxY = Math.max(...ys);
  const dx = Math.max(...xs) - minX, dy = maxY - Math.min(...ys);
  const scale = Math.min(260 / (dx || .01), 110 / (dy || .01));
  const ox = (320 - dx * scale) / 2, oy = (170 - dy * scale) / 2;
  const points = fault.p.map(p => `${ox + (p[0] - minX) * scale},${oy + (maxY - p[1]) * scale}`).join(" ");
  return <svg className="tect-trace" viewBox="0 0 320 170" role="img" aria-label={`Esquema de la traza regional de ${fault.n}; no es una fotografía`}><rect width="320" height="170" fill="#c3baa3" />
    <path d="M-10 152Q45 48 115 110T330 44L330 190H-10Z" fill="#a8ae92" />
    <path d="M-10 65Q60 135 121 61T330 100L330 -10H-10Z" fill="#d3c9b0" />
    {[0,1,2,3,4,5,6].map(i => <path key={i} d={`M-20 ${25+i*24} Q55 ${-35+i*24} 136 ${35+i*22} T340 ${i*25-8}`} fill="none" stroke="#777961" strokeWidth=".8" opacity=".45" />)}
    <path d="M-5 95Q85 154 172 110T325 138" fill="none" stroke="#738d91" strokeWidth="2" opacity=".65" />
    <polyline points={points} className="tect-trace-line" /></svg>;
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
  return <figure className="tect-fault-media"><div className="tect-media-frame">{photo && !failed ? <img ref={imageRef} src={photo.url} alt={photo.alt} width="1200" height="675" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} /> : <FaultTrace fault={fault} />}<span className="tect-media-tag">{photo && !failed ? "Fotografía de campo" : "Mapa de la traza"}</span></div>
    <figcaption>{photo && !failed ? <><p>{photo.caption}</p><a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer">{photo.credit}</a></> : <p>{failed ? "La foto no está disponible. " : "Sin foto de campo verificada en esta selección. "}Esquema de Telúrica; consulta la documentación.</p>}</figcaption>
  </figure>;
}
export function RegionalAtlas() {
  return <figure className="tect-atlas tect-reveal"><div className="tect-section-heading"><span className="tect-kicker">Mapa regional</span><h2>Un istmo entre placas.</h2></div><svg viewBox="0 0 720 380" role="img" aria-label="Silueta de Panamá con límites de placa y fallas corticales regionales simplificadas"><path d={PANAMA_OUTLINE} className="tect-country" />{FAULTS.map(fault => <polyline key={fault.id} points={fault.p.map(p => `${(p[0] + 84) * 84},${(10.7 - p[1]) * 72}`).join(" ")} className={fault.k === "cortical" ? "tect-map-cortical" : "tect-map-boundary"} />)}</svg><figcaption><div className="tect-map-key"><span><i />Fallas en tierra</span><span><i />Límites de placa</span></div><p>Trazas simplificadas de Telúrica · contorno geoBoundaries, CC BY 4.0. No permite ubicar una falla dentro de una parcela.</p></figcaption></figure>;
}
