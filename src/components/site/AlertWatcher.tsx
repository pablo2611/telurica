import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { onNewLiveEvent, requestFreshSync, startRealtime } from "@/features/seismic/realtime";
import { planNotifications } from "@/features/seismic/alerts";
import { appendLog, getLog, getSeen, setSeen, updateLog, usePrefs } from "@/features/seismic/alert-store";
import { fmtMag, fmtTime, placeOf } from "@/features/seismic/format";
import { installAudioUnlock, levelFor, playAlertSound } from "@/features/seismic/alert-sound";
import { useSeismicPeriod } from "@/features/seismic/queries";

/**
 * Motor de notificaciones en la página abierta. Consume eventos ya normalizados y clasificados.
 * La primera carga fija una línea base: solo se notifican eventos que aparezcan después.
 */
/** Parpadea el título de la pestaña cuando llega una alerta con la página en segundo plano. */
function flashTitle(text: string) {
  if (typeof document === "undefined" || document.visibilityState === "visible") return;
  const original = document.title;
  let on = false;
  const id = setInterval(() => {
    document.title = on ? original : text;
    on = !on;
  }, 1000);
  const stop = () => {
    if (document.visibilityState !== "visible") return;
    clearInterval(id);
    document.title = original;
    document.removeEventListener("visibilitychange", stop);
  };
  document.addEventListener("visibilitychange", stop);
}

/**
 * Puente de tiempo real: abre el WebSocket de EMSC y el feed de USGS. Cuando aparece un sismo nuevo
 * cerca de Panamá, pide al servidor una sincronización inmediata (las alertas usan datos consolidados)
 * y muestra un aviso preliminar.
 */
export function RealtimeBridge() {
  const qc = useQueryClient();
  const prefs = usePrefs();
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  useEffect(() => installAudioUnlock(), []);
  useEffect(() => {
    const stop = startRealtime();
    const off = onNewLiveEvent((e) => {
      requestFreshSync();
      void qc.invalidateQueries({ queryKey: ["seismic"] });
      const p = prefsRef.current;
      const min = Math.min(...p.rules.filter((r) => r.enabled).map((r) => r.minMagnitude), 99);
      if (p.enabled && (e.magnitude ?? 0) >= min - 0.5) {
        toast(`Detección en vivo · magnitud ${fmtMag(e.magnitude)}`, {
          description: `${e.place ?? "Cerca de Panamá"} · ${fmtTime(e.occurredAtUtc)} · dato preliminar de ${e.sources.map((x) => x.toUpperCase()).join(" + ")}, confirmando…`,
        });
      }
    });
    return () => {
      off();
      stop();
    };
  }, [qc]);
  return null;
}

export function AlertWatcher() {
  const prefs = usePrefs();
  const { data } = useSeismicPeriod("7d");
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  useEffect(() => {
    if (!data) return;
    const ids = new Set(data.events.map((e) => e.id));
    const seen = getSeen();
    if (!seen) { setSeen(ids); return; }
    const delivered = new Set(getLog().map((l) => l.key));
    const plan = planNotifications(data.events, prefsRef.current, seen, delivered);
    for (const { rule, event, key } of plan) {
      const channels = ["plataforma"];
      if (prefsRef.current.browser && "Notification" in window && Notification.permission === "granted") channels.push("navegador");
      if (prefsRef.current.sound) channels.push("sonido");
      const title = `Sismo de magnitud ${fmtMag(event.primary.magnitude)} · ${placeOf(event)}`;
      // Registrar antes de entregar para evitar duplicados.
      appendLog({
        key, ruleId: rule.id, ruleName: rule.name, eventId: event.id, magnitude: event.primary.magnitude,
        place: placeOf(event), occurredAtUtc: event.primary.occurredAtUtc, deliveredAt: new Date().toISOString(), channels, result: "entregada",
      });
      try {
        toast(title, { description: `${fmtTime(event.primary.occurredAtUtc)} hora de Panamá · regla «${rule.name}». Notificación de la plataforma, no es un aviso oficial.` });
        if (channels.includes("navegador")) new Notification(title, { body: `${fmtTime(event.primary.occurredAtUtc)} · regla «${rule.name}». Consulte fuentes oficiales.`, tag: key, requireInteraction: levelFor(event.primary.magnitude) === "fuerte" });
        const level = levelFor(event.primary.magnitude);
        if (channels.includes("sonido")) playAlertSound(level, prefsRef.current.soundStyle, prefsRef.current.volume);
        if (prefsRef.current.vibrate && "vibrate" in navigator) navigator.vibrate?.(level === "fuerte" ? [400, 150, 400, 150, 400] : level === "moderado" ? [250, 120, 250] : [200]);
        flashTitle(`⚠ ${title}`);
      } catch (err) {
        updateLog(key, { result: "error", error: err instanceof Error ? err.message : "Error de entrega" });
      }
    }
    for (const id of ids) seen.add(id);
    setSeen(seen);
  }, [data]);
  return null;
}
