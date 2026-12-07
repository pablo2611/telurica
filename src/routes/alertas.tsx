import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { History, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Channels, MasterSwitch, Rules } from "@/components/alerts/AlertSettings";
import { MagValue } from "@/components/seismic/bits";
import { playAlertSound, type AlertLevel } from "@/features/seismic/alert-sound";
import { clearLog, setPrefs, useAlertLog, usePrefs } from "@/features/seismic/alert-store";
import { fmtDate, fmtTime } from "@/features/seismic/format";
import { useSeismicPeriod } from "@/features/seismic/queries";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/alertas")({
  head: () => ({
    meta: [
      { title: "Alertas de sismos · Telúrica" },
      { name: "description", content: "Recibe avisos con sonido y notificación cuando USGS o EMSC publiquen un sismo en Panamá que cumpla tus reglas." },
      { property: "og:title", content: "Alertas de sismos en Panamá" },
      { property: "og:description", content: "Avisos configurables por magnitud, zona, provincia y profundidad." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Alertas,
});

const TEST_MAG: Record<AlertLevel, number> = { leve: 3.8, moderado: 4.9, fuerte: 6.2 };

function Alertas() {
  const prefs = usePrefs();
  const log = useAlertLog();
  const hydrated = useHydrated();
  const catalog = useSeismicPeriod("7d");
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">("default");
  useEffect(() => setPerm("Notification" in window ? Notification.permission : "unsupported"), []);

  const update = (patch: Partial<typeof prefs>) => setPrefs({ ...prefs, ...patch });

  const onBrowser = async (on: boolean) => {
    if (!on) return update({ browser: false });
    if (!("Notification" in window)) return setPerm("unsupported");
    const p = await Notification.requestPermission();
    setPerm(p);
    update({ browser: p === "granted" });
    if (p === "denied") toast("El navegador bloqueó las notificaciones", { description: "Puedes permitirlas desde el candado junto a la dirección de la web." });
  };

  const onTest = (level: AlertLevel) => {
    const title = `Prueba · sismo de magnitud ${TEST_MAG[level].toFixed(1)} · Chiriquí`;
    toast(title, { description: "Así se verá una alerta real. Aviso de la plataforma, no es un aviso oficial." });
    if (prefs.sound) playAlertSound(level, prefs.soundStyle, prefs.volume);
    if (prefs.browser && perm === "granted") new Notification(title, { body: "Telúrica · alerta de prueba", tag: "telurica-test" });
    if (prefs.vibrate && "vibrate" in navigator) navigator.vibrate?.(level === "fuerte" ? [400, 150, 400, 150, 400] : level === "moderado" ? [250, 120, 250] : [200]);
  };

  if (!hydrated) return <main className="al-page"><p className="al-empty">Cargando tus preferencias…</p></main>;

  return (
    <main className="al-page">
      <header className="al-hero">
        <div className="al-hero-text">
          <h1>Alertas de sismos</h1>
          <p>Te avisamos con sonido y notificación en cuanto USGS o EMSC publican un sismo que cumple tus reglas. Todo se guarda en este navegador, sin cuentas.</p>
          <ol className="al-steps" aria-label="Cómo empezar">
            <li>Activa las alertas</li><li>Elige el sonido</li><li>Añade una regla</li><li>Pulsa «Probar alerta»</li>
          </ol>
        </div>
        <MasterSwitch prefs={prefs} update={update} onTest={onTest} />
      </header>

      <aside className="al-official">
        <ShieldAlert className="size-5 shrink-0" aria-hidden="true" />
        <p><strong>No es un aviso oficial.</strong> Los avisos llegan segundos o pocos minutos después del sismo, cuando una agencia lo publica, y solo con esta web abierta. Para alertas y evacuación, sigue a <a href="https://www.sinaproc.gob.pa/alertas/" target="_blank" rel="noreferrer">SINAPROC</a>.</p>
      </aside>

      <section className="al-section" aria-labelledby="al-channels-title">
        <h2 id="al-channels-title">Cómo te avisamos</h2>
        <Channels prefs={prefs} update={update} perm={perm} onBrowser={(on) => void onBrowser(on)} />
      </section>

      <section className="al-section" aria-labelledby="al-rules-title">
        <h2 id="al-rules-title">De qué sismos te avisamos</h2>
        <p className="al-lead">Añade una regla con un toque y ajústala. Si un sismo cumple varias reglas, recibes un solo aviso.</p>
        <Rules prefs={prefs} update={update} events={catalog.data?.events} />
      </section>

      <section className="al-section" aria-labelledby="al-history-title">
        <h2 id="al-history-title"><History className="size-5" aria-hidden="true" />Avisos recibidos</h2>
        {log.length === 0 ? (
          <p className="al-empty">Todavía no has recibido avisos. Solo avisamos de sismos publicados después de activar las alertas.</p>
        ) : (
          <>
            <ol className="al-history">
              {log.map((l) => (
                <li key={l.key} className={cn(l.result === "error" && "is-error")}>
                  <MagValue m={l.magnitude} className="text-lg" />
                  <div>
                    <p>{l.place}</p>
                    <p className="al-note">Sismo a las {fmtTime(l.occurredAtUtc)} del {fmtDate(l.occurredAtUtc)} · aviso {fmtTime(l.deliveredAt)} por {l.channels.join(", ")} · regla «{l.ruleName}»{l.error && ` · error: ${l.error}`}</p>
                  </div>
                </li>
              ))}
            </ol>
            <button type="button" className="al-link" onClick={clearLog}>Borrar historial</button>
          </>
        )}
      </section>
    </main>
  );
}
