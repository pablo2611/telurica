import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { BookOpen, Globe2, Layers, MapPin, Orbit } from "lucide-react";
import { FAULTS, PLATES, STRATA, type FaultKind } from "@/data/tectonics";
import { TECTONIC_EVIDENCE } from "@/data/tectonic-media";
import { FaultMedia, FaultTrace, MotionDemo, RegionalAtlas, useTectonicEntrance } from "@/components/tectonics/TectonicVisuals";

export const Route = createFileRoute("/tectonica")({ head: () => ({ meta: [{ title: "Tectónica de Panamá · Telúrica" }, { name: "description", content: "Explora las placas y fallas de Panamá con esquemas animados, fotografías de campo documentadas y fuentes de investigación." }] }), component: Tectonica });

function FaultGroup({ kind, title }: { kind: FaultKind; title: string }) {
  const faults = FAULTS.filter(fault => fault.k === kind);
  return <section id={kind === "cortical" ? "fallas" : "limites"} className="tect-section">
    <div className="tect-section-heading"><span className="tect-kicker">{kind === "cortical" ? "Del mapa al terreno" : "Los bordes del sistema"}</span><h2>{title}</h2><p>{kind === "cortical" ? "Fotografías cuando hay evidencia identificable; esquemas cuando no la hay. Cada ficha enlaza al mapa y a su documentación." : "Contactos regionales entre placas. Estos dibujos representan trazas simplificadas, no fotografías del fondo marino."}</p></div>
    <ul className={`tect-fault-grid ${kind === "limite" ? "is-boundaries" : ""}`}>{faults.map(fault => {
      const evidence = TECTONIC_EVIDENCE[fault.id];
      return <li key={fault.id}><article className="tect-fault-card tect-reveal">
        {kind === "cortical" ? <FaultMedia fault={fault} /> : <div className="tect-boundary-visual"><FaultTrace fault={fault} /></div>}
        <div className="tect-fault-copy"><span className="tect-kicker">{kind === "cortical" ? "Falla cortical" : "Límite de placa"}</span><h3>{fault.n}</h3><p className="tect-fault-type">{fault.t}</p><p>{evidence?.summary ?? fault.d}</p>
          {evidence && <details><summary>Contexto de la falla</summary><p>{fault.d}</p>{fault.r && <p>{fault.r}</p>}</details>}
          <div className="tect-card-actions"><Link to="/monitor" search={{ fault: fault.id }}><MapPin aria-hidden="true" />Ubicar en el mapa</Link>{evidence && <a href={evidence.studyUrl} title={evidence.studyTitle} target="_blank" rel="noopener noreferrer"><BookOpen aria-hidden="true" />Leer investigación</a>}</div>
          {evidence && <p className="tect-study-credit">{evidence.studyTitle}</p>}
        </div>
      </article></li>;
    })}</ul>
  </section>;
}
const layerNotes = [
  "La cobertura superficial puede combinar sedimentos y rocas volcánicas. Este esquema no identifica el suelo de una parcela ni sustituye sondeos.",
  "La corteza superior contiene parte de las estructuras donde se originan sismos corticales. Su composición y espesor varían regionalmente.",
  "La corteza inferior está formada por rocas profundas. No se puede interpretar como una capa uniforme bajo todo el territorio.",
  "El manto superior se encuentra bajo la corteza. Las profundidades del dibujo son orientativas, no una tomografía del sitio.",
];
function Tectonica() {
  const ref = useRef<HTMLElement>(null), [selectedLayer, setSelectedLayer] = useState(0);
  useTectonicEntrance(ref);
  const layer = STRATA[selectedLayer]!;
  return <main ref={ref} className="tect-page">
    <header className="tect-hero"><div className="tect-hero-copy"><p className="tect-kicker"><Globe2 aria-hidden="true" /> Tectónica de Panamá</p><h1>Un istmo<br /><em>en movimiento.</em></h1><p>Acércate a las fallas, al trabajo de campo y a las fuerzas que dan forma a Panamá.</p><nav className="tect-hero-links" aria-label="Explorar tectónica"><a href="#fallas">Ver fallas documentadas</a><a href="#placas">Explorar las placas</a></nav><dl className="tect-stats"><div><dt>Placas y microplacas</dt><dd>{PLATES.length}</dd></div><div><dt>Límites regionales</dt><dd>{FAULTS.filter(f => f.k === "limite").length}</dd></div><div><dt>Fallas en tierra</dt><dd>{FAULTS.filter(f => f.k === "cortical").length}</dd></div></dl></div><MotionDemo /></header>
    <FaultGroup kind="cortical" title="Fallas en tierra, ciencia en campo." />
    <section id="placas" className="tect-section"><div className="tect-section-heading"><span className="tect-kicker">La escala regional</span><h2>Cinco piezas, un territorio.</h2><p>Las placas no tienen bordes dibujados en el terreno. Las investigaciones reconstruyen sus contactos y movimientos.</p></div><div className="tect-regional-layout"><RegionalAtlas /><ul className="tect-plate-list">{PLATES.map((plate, i) => <li key={plate.id}><Link to="/monitor" search={{ plate: plate.id }} className="tect-plate tect-reveal" style={{ borderInlineStartColor: plate.c }}><span className="tect-plate-number">0{i + 1}</span><div><h3>{plate.n}</h3><p>{plate.motion}</p><span><MapPin aria-hidden="true" />Ver esta placa</span></div></Link></li>)}</ul></div></section>
    <FaultGroup kind="limite" title="Donde se encuentran las placas." />
    <section className="tect-section"><div className="tect-section-heading"><span className="tect-kicker"><Layers aria-hidden="true" /> Bajo nuestros pies</span><h2>Explora las capas del subsuelo.</h2><p>Toca una capa para conocer lo que representa.</p></div><div className="tect-strata-layout"><figure><ol className="tect-strata">{STRATA.map((item, i) => <li key={item.a}><button type="button" aria-pressed={selectedLayer === i} aria-controls="tect-layer-detail" onClick={() => setSelectedLayer(i)} style={{ backgroundColor: `rgb(${item.c.join(" ")})` }}><span>{item.a}–{item.b} km</span><strong>{item.n}</strong></button></li>)}</ol><figcaption>Perfil esquemático; los intervalos de profundidad son orientativos.</figcaption></figure><div id="tect-layer-detail" className="tect-layer-detail"><Orbit aria-hidden="true" /><span className="tect-kicker">Capa seleccionada</span><h3>{layer.n}</h3><strong>{layer.a}–{layer.b} km</strong><p>{layerNotes[selectedLayer]}</p><Link to="/fuentes"><BookOpen aria-hidden="true" />Consultar metodología y fuentes</Link></div></div></section>
  </main>;
}
