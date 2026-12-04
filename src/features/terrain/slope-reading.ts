/** Everyday reading of a regional gradient, not a safety classification. */
export function describeSlope(degrees: number) {
  const kind = degrees < 5 ? "flat" : degrees < 15 ? "gentle" : degrees < 30 ? "steep" : "very-steep";
  const label = { flat: "Casi plano", gentle: "Subida suave", steep: "Empinado", "very-steep": "Muy empinado" }[kind];
  const rise = Math.tan(degrees * Math.PI / 180) * 10;
  const riseText = rise < 0.05 ? "menos de 5 cm" : rise < 1 ? `${Math.round(rise * 100 / 5) * 5} cm` : `${rise.toLocaleString("es", { maximumFractionDigits: 1 })} m`;
  return { kind, label, riseText, tone: degrees >= 30 ? "high" : degrees >= 15 ? "medium" : "low" } as const;
}

/** Explanatory icon proportions; they do not represent the actual terrain outline. */
export const SLOPE_ICON_Y = { flat: 34, gentle: 27, steep: 16, "very-steep": 5 } as const;
