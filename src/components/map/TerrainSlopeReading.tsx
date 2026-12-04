import type { SlopeZone } from "@/features/terrain/assessment";
import { describeSlope, SLOPE_ICON_Y } from "@/features/terrain/slope-reading";

export function SlopeIllustration({ degrees }: { degrees: number }) {
  const slope = describeSlope(degrees), top = SLOPE_ICON_Y[slope.kind];
  return <svg viewBox="0 0 100 56" className="terrain-slope-picture" aria-hidden="true" data-tone={slope.tone}>
    <path d={`M8 40 L92 ${top} L92 50 L8 50 Z`} fill="currentColor" opacity=".22" />
    <path d="M8 40 H92" stroke="currentColor" strokeDasharray="3 4" opacity=".45" />
    <path d={`M8 40 L92 ${top}`} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    <path d="M8 50 H92" stroke="currentColor" opacity=".3" />
  </svg>;
}

export function TerrainSlopeReading({ zone }: { zone: SlopeZone }) {
  const slope = describeSlope(zone.slope);
  return <div className="terrain-slope-reading" data-tone={slope.tone}>
    <SlopeIllustration degrees={zone.slope} />
    <div><h3>{slope.label}</h3><p>Por cada <strong>10 m en horizontal</strong>, la inclinación equivale a <strong>{slope.riseText} de desnivel</strong>.</p><p>Es una equivalencia del modelo regional, no una medición del recorrido a pie.</p>
      <details><summary>Ver medición técnica</summary><p>Pendiente: {zone.slope.toFixed(1)}°. Elevación aproximada: {Math.round(zone.elevation)} m. Ventana de medición: 300 m.</p></details>
    </div>
  </div>;
}
