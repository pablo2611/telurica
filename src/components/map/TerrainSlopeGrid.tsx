import type { SlopeZone } from "@/features/terrain/assessment";
import { observationTone } from "@/features/terrain/visual-context";
import { TerrainLegend } from "./TerrainLegend";
export function TerrainSlopeGrid({ zones }: { zones: SlopeZone[] }) {
  if (!zones.length) return null;
  const ordered = [...zones].sort((a, b) => Math.abs(a.latitude - b.latitude) > 0.00001 ? b.latitude - a.latitude : a.longitude - b.longitude);
  return <section className="terrain-slope-visual" aria-label="Relieve del entorno en nueve muestras"><div><p className="terrain-kicker">Nueve muestras · modelo de elevación</p><h3>La inclinación, de un vistazo.</h3><p>Cada tarjeta resume una muestra con ventana de 300 m. No representa una parcela ni una zona de seguridad. Norte arriba; tu punto está en el centro.</p><TerrainLegend metric="slope" /></div><div className="terrain-slope-matrix">{ordered.map((zone, index) => <div key={`${zone.latitude}:${zone.longitude}`} data-tone={observationTone("slope", zone.slope)}><span>{index === 4 ? "Tu punto" : ["Noroeste", "Norte", "Noreste", "Oeste", "", "Este", "Suroeste", "Sur", "Sureste"][index]}</span><strong>{zone.slope.toFixed(1)}°</strong><small>{Math.round(zone.elevation)} m de altura</small></div>)}</div></section>;
}
