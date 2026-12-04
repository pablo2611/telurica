import { TERRAIN_LEGENDS, type TerrainMetric } from "@/features/terrain/visual-context";
export function TerrainLegend({ metric, compact = false }: { metric: TerrainMetric; compact?: boolean }) {
  const legend = TERRAIN_LEGENDS[metric];
  return <div className={`terrain-legend ${compact ? "terrain-legend-compact" : ""}`} aria-label={`Leyenda: ${legend.title}`}><strong>{legend.title}</strong><ul>{legend.bands.map(band => <li key={band.tone}><span className="terrain-tone-symbol" data-tone={band.tone} aria-hidden="true">{band.tone === "high" ? "▲" : band.tone === "medium" ? "◆" : "●"}</span><span>{band.label}<small>{band.value}</small></span></li>)}</ul><p>{legend.note}</p></div>;
}
