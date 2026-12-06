import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, BellOff, BellRing, Globe, Mountain, Play, Plus, Smartphone, Trash2, Volume2, VolumeX, Waves } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { LEVELS, SOUND_STYLES, audioReady, playAlertSound, type AlertLevel } from "@/features/seismic/alert-sound";
import { RULE_PRESETS, previewRule, type AlertPrefs, type AlertRule } from "@/features/seismic/alerts";
import { PROVINCE_NAMES } from "@/features/seismic/geo";
import { useRealtime } from "@/features/seismic/realtime";
import { fmtRelative } from "@/features/seismic/format";
import type { SeismicEvent } from "@/features/seismic/types";
import { cn } from "@/lib/utils";

type Update = (patch: Partial<AlertPrefs>) => void;

/** Interruptor principal y estado de la conexión en vivo. */
export function MasterSwitch({ prefs, update, onTest }: { prefs: AlertPrefs; update: Update; onTest: (level: AlertLevel) => void }) {
  const rt = useRealtime();
  const [level, setLevel] = useState<AlertLevel>("moderado");
  const live = rt.ws === "open";
  return (
    <section className={cn("al-master", prefs.enabled && "is-on")} aria-labelledby="al-master-title" data-tour="master">
      <div className="al-master-head">
        <span className="al-master-icon" aria-hidden="true">{prefs.enabled ? <BellRing /> : <BellOff />}</span>
        <div>
          <h2 id="al-master-title">{prefs.enabled ? "Alertas activadas" : "Alertas desactivadas"}</h2>
          <p>{prefs.enabled ? "Te avisaremos mientras esta web esté abierta, aunque sea en otra pestaña." : "Actívalas para recibir avisos de los sismos que cumplan tus reglas."}</p>
        </div>
        <Switch checked={prefs.enabled} onCheckedChange={(v) => update({ enabled: v })} aria-label="Activar alertas" className="al-master-switch" data-tour="master-switch" />
      </div>
      <ul className="al-live" aria-label="Estado de las fuentes en vivo">
        <li data-state={live ? "ok" : rt.ws === "reconnecting" || rt.ws === "connecting" ? "wait" : "off"}>
          <span aria-hidden="true" />EMSC {live ? "en vivo" : rt.ws === "reconnecting" ? "reconectando" : rt.ws === "connecting" ? "conectando" : "sin conexión"}
        </li>
        <li data-state={rt.lastPollOk ? "ok" : rt.lastPollOk === false ? "off" : "wait"}>
          <span aria-hidden="true" />USGS {rt.lastPollAt ? `revisado ${fmtRelative(rt.lastPollAt)}` : "comprobando"}
        </li>
      </ul>
      <div className="al-test" data-tour="test">
        <label className="sr-only" htmlFor="al-test-level">Nivel de la prueba</label>
        <select id="al-test-level" value={level} onChange={(e) => setLevel(e.target.value as AlertLevel)}>
          {LEVELS.map((l) => <option key={l.id} value={l.id}>Prueba {l.label.toLowerCase()} ({l.range})</option>)}
        </select>
        <button type="button" onClick={() => onTest(level)}><BellRing className="size-4" aria-hidden="true" />Probar alerta</button>
      </div>
    </section>
  );
}

/** Canales: sonido (estilo, volumen y prueba por nivel), navegador y vibración. */
export function Channels({ prefs, update, perm, onBrowser }: { prefs: AlertPrefs; update: Update; perm: NotificationPermission | "unsupported"; onBrowser: (on: boolean) => void }) {
  const [blocked, setBlocked] = useState(false);
  const preview = (level: AlertLevel, style = prefs.soundStyle) => setBlocked(!playAlertSound(level, style, prefs.volume) && !audioReady());
  return (
    <div className="al-channels">
      <article className="al-card" data-tour="sound">
        <header>
          <span className="al-card-icon" aria-hidden="true">{prefs.sound ? <Volume2 /> : <VolumeX />}</span>
          <h3>Sonido</h3>
          <Switch checked={prefs.sound} onCheckedChange={(v) => { update({ sound: v }); if (v) preview("leve"); }} aria-label="Sonido" />
        </header>
        <fieldset className="al-styles" disabled={!prefs.sound}>
          <legend>Tipo de sonido</legend>
          {SOUND_STYLES.map((s) => (
            <label key={s.id} className={cn("al-style", prefs.soundStyle === s.id && "is-on")} data-tour={`style-${s.id}`}>
              <input type="radio" name="al-style" value={s.id} checked={prefs.soundStyle === s.id} onChange={() => { update({ soundStyle: s.id }); preview("moderado", s.id); }} />
              <span><strong>{s.label}</strong><small>{s.detail}</small></span>
              <Play className="size-4" aria-hidden="true" />
            </label>
          ))}
        </fieldset>
        <label className="al-volume" data-tour="volume">
          <span>Volumen <output className="num">{Math.round(prefs.volume * 100)} %</output></span>
          <input type="range" min={0} max={1} step={0.05} value={prefs.volume} disabled={!prefs.sound}
            onChange={(e) => update({ volume: Number(e.target.value) })} onPointerUp={() => preview("leve")} onKeyUp={(e) => { if (e.key.startsWith("Arrow")) preview("leve"); }} />
        </label>
        <div className="al-levels" role="group" aria-label="Escuchar cada nivel">
          {LEVELS.map((l) => (
            <button key={l.id} type="button" disabled={!prefs.sound} onClick={() => preview(l.id)} title={l.range} data-tour={`level-${l.id}`}>
              <Play className="size-3.5" aria-hidden="true" />{l.label}
            </button>
          ))}
        </div>
        <p className="al-note">El sonido sube de intensidad con la magnitud: leve, moderado o fuerte.</p>
        {blocked && <p className="al-warn" role="status">Toca cualquier parte de la página una vez para permitir el sonido en este navegador.</p>}
      </article>

      <article className="al-card" data-tour="browser">
        <header>
          <span className="al-card-icon" aria-hidden="true"><Globe /></span>
          <h3>Notificación del sistema</h3>
          <Switch checked={prefs.browser && perm === "granted"} disabled={perm === "unsupported"} onCheckedChange={onBrowser} aria-label="Notificación del navegador" />
        </header>
        <p className="al-note">Aparece en la esquina de la pantalla o en el centro de notificaciones, aunque estés en otra pestaña.</p>
        <p className={cn("al-perm", `is-${perm}`)}>
          {perm === "granted" ? "Permiso concedido" : perm === "denied" ? "Bloqueado en el navegador" : perm === "unsupported" ? "Este navegador no lo permite" : "Al activarlo, el navegador te pedirá permiso"}
        </p>
        {perm === "denied" && <p className="al-warn">Para desbloquearlo, pulsa el candado junto a la dirección de la web, busca «Notificaciones» y elige «Permitir». Después recarga la página.</p>}
      </article>

      <article className="al-card">
        <header>
          <span className="al-card-icon" aria-hidden="true"><Smartphone /></span>
          <h3>Vibración</h3>
          <Switch checked={prefs.vibrate} onCheckedChange={(v) => { update({ vibrate: v }); if (v && "vibrate" in navigator) navigator.vibrate?.(200); }} aria-label="Vibración" />
        </header>
        <p className="al-note">En móviles Android el teléfono vibra más largo cuanto más fuerte es el sismo. iPhone no permite vibrar desde una web.</p>
      </article>
    </div>
  );
}

const MAGS = [2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7];

function RuleCard({ rule, onChange, onDelete, events, isNew }: { rule: AlertRule; onChange: (r: AlertRule) => void; onDelete: () => void; events: SeismicEvent[] | undefined; isNew: boolean }) {
  const toggle = <T extends string>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const count = events ? previewRule(events, rule) : null;
  const idx = Math.max(0, MAGS.indexOf(rule.minMagnitude));
  return (
    <motion.li layout initial={isNew ? { opacity: 0, y: 12 } : false} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} transition={{ duration: 0.2 }}
      className={cn("al-rule", !rule.enabled && "is-off")} data-tour="rule">
      <header>
        <Switch checked={rule.enabled} onCheckedChange={(v) => onChange({ ...rule, enabled: v })} aria-label={`Activar la regla ${rule.name}`} />
        <input value={rule.name} onChange={(e) => onChange({ ...rule, name: e.target.value })} aria-label="Nombre de la regla" maxLength={40} />
        <button type="button" onClick={onDelete} aria-label={`Eliminar la regla ${rule.name}`}><Trash2 className="size-4" /></button>
      </header>
      <label className="al-mag" data-tour="rule-magnitude">
        <span>Avisar desde <strong>magnitud {rule.minMagnitude.toFixed(1)}</strong></span>
        <input type="range" min={0} max={MAGS.length - 1} step={1} value={idx} onChange={(e) => onChange({ ...rule, minMagnitude: MAGS[Number(e.target.value)]! })} aria-valuetext={`magnitud ${rule.minMagnitude.toFixed(1)} o más`} />
        <span className="al-mag-scale" aria-hidden="true"><span>2</span><span>Se siente ≈ 3,5</span><span>Daños posibles ≈ 6</span><span>7</span></span>
      </label>
      <div className="al-zones" role="group" aria-label="Zona del epicentro">
        <button type="button" aria-pressed={rule.zones.includes("panama")} onClick={() => onChange({ ...rule, zones: toggle(rule.zones, "panama") })}><Mountain className="size-4" aria-hidden="true" />En tierra</button>
        <button type="button" aria-pressed={rule.zones.includes("maritima")} onClick={() => onChange({ ...rule, zones: toggle(rule.zones, "maritima") })}><Waves className="size-4" aria-hidden="true" />En el mar</button>
      </div>
      <div className="al-selects">
        <label>Provincia
          <select value={rule.province ?? ""} onChange={(e) => onChange({ ...rule, province: e.target.value || null })}>
            <option value="">Cualquiera</option>{PROVINCE_NAMES.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <label>Profundidad máxima
          <select value={rule.maxDepthKm ?? ""} onChange={(e) => onChange({ ...rule, maxDepthKm: e.target.value ? Number(e.target.value) : null })}>
            <option value="">Cualquiera</option>{[10, 30, 70, 150, 300].map((d) => <option key={d} value={d}>Hasta {d} km</option>)}
          </select>
        </label>
        <fieldset>
          <legend>Agencias</legend>
          {(["usgs", "emsc"] as const).map((s) => (
            <label key={s} className="al-check"><input type="checkbox" checked={rule.sources.includes(s)} onChange={() => onChange({ ...rule, sources: toggle(rule.sources, s) })} />{s.toUpperCase()}</label>
          ))}
        </fieldset>
      </div>
      <p className="al-preview" data-tour="rule-preview">
        <Bell className="size-4" aria-hidden="true" />
        {count == null ? "Calculando con los datos de la última semana…" : count === 0 ? "En los últimos 7 días no habría avisado ninguna vez." : `En los últimos 7 días habría avisado ${count} ${count === 1 ? "vez" : "veces"}.`}
      </p>
    </motion.li>
  );
}

export function Rules({ prefs, update, events }: { prefs: AlertPrefs; update: Update; events: SeismicEvent[] | undefined }) {
  const created = useRef(new Set<string>());
  const add = (rule: Omit<AlertRule, "id">) => {
    const id = `r-${Date.now().toString(36)}`;
    created.current.add(id);
    update({ rules: [...prefs.rules, { ...rule, id }] });
  };
  return (
    <>
      <div className="al-presets" data-tour="presets">
        {RULE_PRESETS.map((p) => (
          <button key={p.label} type="button" onClick={() => add(p.rule)}><Plus className="size-4" aria-hidden="true" /><span><strong>{p.label}</strong><small>{p.detail}</small></span></button>
        ))}
      </div>
      <ul className="al-rules">
        <AnimatePresence initial={false}>
          {prefs.rules.map((r) => (
            <RuleCard key={r.id} rule={r} events={events} isNew={created.current.has(r.id)}
              onChange={(next) => update({ rules: prefs.rules.map((x) => (x.id === r.id ? next : x)) })}
              onDelete={() => update({ rules: prefs.rules.filter((x) => x.id !== r.id) })} />
          ))}
        </AnimatePresence>
      </ul>
      {!prefs.rules.length && <p className="al-empty">No tienes reglas. Elige una de las opciones de arriba para empezar.</p>}
    </>
  );
}

export interface Chapter { t: number; label: string }

/** Vídeo tutorial grabado con la web real; los capítulos saltan a cada paso. */
export function Tutorial() {
  const video = useRef<HTMLVideoElement>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [now, setNow] = useState(0);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    fetch("/tutorial/alertas.json").then((r) => (r.ok ? r.json() : [])).then((c: Chapter[]) => setChapters(Array.isArray(c) ? c : [])).catch(() => undefined);
  }, []);
  const active = chapters.reduce((acc, c, i) => (now >= c.t ? i : acc), 0);
  return (
    <section className="al-tutorial" aria-labelledby="al-tutorial-title">
      <h2 id="al-tutorial-title">Cómo configurarlas en un minuto</h2>
      {missing ? <p className="al-empty">El vídeo no está disponible ahora mismo. Sigue los pasos de esta página: activa las alertas, elige el sonido y crea una regla.</p> : (
        <video ref={video} controls preload="metadata" playsInline poster="/tutorial/alertas.jpg" onTimeUpdate={(e) => setNow(e.currentTarget.currentTime)}>
          <source src="/tutorial/alertas.mp4" type="video/mp4" />
          {/* Si la última fuente falla, ninguna se pudo cargar. */}
          <source src="/tutorial/alertas.webm" type="video/webm" onError={() => setMissing(true)} />
        </video>
      )}
      {chapters.length > 0 && !missing && (
        <ol className="al-chapters">
          {chapters.map((c, i) => (
            <li key={c.t}>
              <button type="button" aria-current={i === active ? "step" : undefined} onClick={() => { if (video.current) { video.current.currentTime = c.t; void video.current.play(); } }}>
                <span className="num">{Math.floor(c.t / 60)}:{String(Math.floor(c.t % 60)).padStart(2, "0")}</span>{c.label}
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
