/** Dimensionless teaching model, not observations, a hazard calculation or a forecast. */
export const ROCK_DURATION = 8;
export const ROCK_STAGES = ["Tensión", "Ruptura", "Ondas", "Réplicas", "Reposo"] as const;
export type RockMode = "slip" | "compression" | "extension";

// Analytic underdamped spring response: m=1, k=100, damping=10.
// Solving analytically avoids frame-rate dependent integration and oversize time steps.
export function elasticResponse(t: number) {
  if (t <= 0) return 0;
  const omega = Math.sqrt(75);
  return 1 - Math.exp(-5 * t) * (Math.cos(omega * t) + 5 / omega * Math.sin(omega * t));
}
export function rockFrame(time: number, mode: RockMode) {
  const t = Math.max(0, Math.min(ROCK_DURATION, time));
  const stage = t < 1.4 ? 0 : t < 1.8 ? 1 : t < 4 ? 2 : t < 7.5 ? 3 : 4;
  // Slow loading while stuck, then permanent slip with elastic settling.
  let shift = t < 1.4 ? 2 * t / 1.4 : 2 + 8 * elasticResponse(t - 1.4);
  for (const [onset, amplitude] of [[4, .42], [6.2, .22]] as const) {
    shift += amplitude * elasticResponse(t - onset);
  }
  const a = mode === "slip" ? [0, -shift] : mode === "compression" ? [shift * .5, -shift * .25] : [-shift * .5, -shift * .25];
  const b = mode === "slip" ? [0, shift] : mode === "compression" ? [-shift * .5, shift * .25] : [shift * .5, shift * .25];
  return { stage, a, b, shift };
}
/** P front outruns S front; speeds are drawing units only, not km/s. */
export function waveFrame(time: number, onset: number, type: "P" | "S", amplitude: number) {
  const age = time - onset;
  if (age < 0 || age > 2.4 || time >= ROCK_DURATION) return { scale: 1, opacity: 0 };
  return { scale: 1 + age * (type === "P" ? 9 : 5.3), opacity: amplitude * .65 * Math.exp(-1.1 * age) };
}
