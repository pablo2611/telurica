/**
 * Sonidos de alerta generados con Web Audio (sin archivos).
 *
 * Los navegadores solo permiten sonar después de una interacción del usuario. Por eso se usa
 * un único AudioContext que se «desbloquea» con el primer toque, clic o tecla en cualquier página;
 * El sistema móvil puede suspender la pestaña o el audio en segundo plano; no se garantiza sonido entonces.
 */
export type SoundStyle = "campana" | "pulso" | "sirena";
export type AlertLevel = "leve" | "moderado" | "fuerte";

export const SOUND_STYLES: { id: SoundStyle; label: string; detail: string }[] = [
  { id: "campana", label: "Campana", detail: "Suave y clara" },
  { id: "pulso", label: "Pulso", detail: "Pitidos cortos, se oye en la calle" },
  { id: "sirena", label: "Sirena", detail: "Insistente, para no perderla" },
];

export const LEVELS: { id: AlertLevel; label: string; range: string }[] = [
  { id: "leve", label: "Leve", range: "magnitud menor de 4.5" },
  { id: "moderado", label: "Moderado", range: "magnitud 4.5 a 5.9" },
  { id: "fuerte", label: "Fuerte", range: "magnitud 6 o más" },
];

export function levelFor(magnitude: number | null): AlertLevel {
  if (magnitude == null || magnitude < 4.5) return "leve";
  return magnitude < 6 ? "moderado" : "fuerte";
}

let ctx: AudioContext | null = null;

function context() {
  if (typeof window === "undefined") return null;
  if (!ctx || ctx.state === "closed") {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    try { ctx = new Ctx(); } catch { return null; }
  }
  return ctx;
}

/** Desbloquea el audio con la primera interacción. Devuelve la función para dejar de escuchar. */
export function installAudioUnlock() {
  const unlock = () => {
    const c = context();
    if (c && c.state !== "running") void c.resume().catch(() => {});
  };
  const events = ["click", "keydown", "touchend"] as const;
  const remove = () => events.forEach((e) => window.removeEventListener(e, unlock));
  events.forEach((e) => window.addEventListener(e, unlock, { passive: true }));
  return remove;
}

export function audioReady() {
  return ctx?.state === "running";
}

function tone(c: AudioContext, out: AudioNode, { at, freq, to, dur, type = "sine", gain = 1 }: { at: number; freq: number; to?: number; dur: number; type?: OscillatorType; gain?: number }) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(gain, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + dur + 0.05);
}

/** Reproduce el sonido de un nivel. Volumen de 0 a 1. Devuelve false si el navegador aún no permite sonar. */
export async function playAlertSound(level: AlertLevel, style: SoundStyle = "campana", volume = 0.7) {
  const c = context();
  if (!c) return false;
  if (c.state !== "running") {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([c.resume(), new Promise<void>((resolve) => { timer = setTimeout(resolve, 1500); })]);
    } catch { return false; }
    finally { if (timer) clearTimeout(timer); }
  }
  if (c.state !== "running" || !Number.isFinite(volume) || volume <= 0) return false;
  const master = c.createGain();
  master.gain.value = Math.max(0, Math.min(1, volume)) * 0.45;
  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = style === "pulso" ? 3200 : 6000;
  master.connect(filter).connect(c.destination);
  const t = c.currentTime + 0.03;
  const repeats = level === "leve" ? 1 : level === "moderado" ? 2 : 3;
  if (style === "campana") {
    const notes = level === "fuerte" ? [880, 1175, 1568] : level === "moderado" ? [784, 1047] : [880];
    for (let r = 0; r < repeats; r++) notes.forEach((f, i) => {
      const at = t + r * 0.9 + i * 0.16;
      tone(c, master, { at, freq: f, dur: 1.1, gain: 0.9 });
      tone(c, master, { at, freq: f * 2.76, dur: 0.35, gain: 0.18 }); // armónico metálico
    });
  } else if (style === "pulso") {
    const f = level === "fuerte" ? 1320 : level === "moderado" ? 1100 : 990;
    // Grupos de tres pitidos; un grupo más por cada nivel.
    for (let r = 0; r < repeats; r++) for (let i = 0; i < 3; i++) tone(c, master, { at: t + r * 0.6 + i * 0.12, freq: f, dur: 0.08, type: "square", gain: 0.5 });
  } else {
    for (let r = 0; r < repeats + 1; r++) {
      tone(c, master, { at: t + r * 0.7, freq: 620, to: 1240, dur: 0.34, type: "sawtooth", gain: 0.45 });
      tone(c, master, { at: t + r * 0.7 + 0.35, freq: 1240, to: 620, dur: 0.34, type: "sawtooth", gain: 0.45 });
    }
  }
  return c.state === "running";
}
