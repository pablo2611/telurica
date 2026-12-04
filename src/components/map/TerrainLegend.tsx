import { TERRAIN_LEGENDS, type TerrainMetric } from "@/features/terrain/visual-context";
import { SlopeIllustration } from "./TerrainSlopeReading";
export function TerrainLegend({ metric, compact = false }: { metric: TerrainMetric; compact?: boolean }) {
  if (metric === "slope") return <div className="terrain-legend terrain-slope-legend"><strong>Cómo leer el terreno</strong><ul>{[{ degrees: 0, label: "Casi plano" }, { degrees: 10, label: "Subida suave" }, { degrees: 22, label: "Empinado" }, { degrees: 38, label: "Muy empinado" }].map(item => <li key={item.label}><SlopeIllustration degrees={item.degrees} /><span>{item.label}</span></li>)}</ul><p>Toca un símbolo del mapa para entender su desnivel. Acerca el mapa si se ocultan etiquetas; las nueve mediciones están también en las tarjetas. Estos símbolos no califican la seguridad para construir.</p></div>;
  const legend = TERRAIN_LEGENDS[metric];
  return <div className={`terrain-legend ${compact ? "terrain-legend-compact" : ""}`} aria-label={`Leyenda: ${legend.title}`}><strong>{legend.title}</strong><ul>{legend.bands.map(band => <li key={band.tone}><span className="terrain-tone-symbol" data-tone={band.tone} aria-hidden="true">{band.tone === "high" ? "▲" : band.tone === "medium" ? "◆" : "●"}</span><span>{band.label}<small>{band.value}</small></span></li>)}</ul><p>{legend.note}</p></div>;
}
