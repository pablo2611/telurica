import { useCallback, useEffect, useRef, useState } from "react";
import { Captions, CaptionsOff, Maximize, Minimize, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Chapter { t: number; label: string }

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * Reproductor del tutorial: portada con botón grande, barra con marcas de capítulo,
 * subtítulos propios (pista WebVTT), volumen, velocidad y pantalla completa.
 * Teclado: espacio o K reproduce/pausa, flechas ±5 s, M silencia, C subtítulos, F pantalla completa.
 */
export function TutorialPlayer({ src = "/tutorial/alertas", title }: { src?: string; title: string }) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [rate, setRate] = useState(1);
  const [captions, setCaptions] = useState(true);
  const [cue, setCue] = useState("");
  const [full, setFull] = useState(false);
  const [failed, setFailed] = useState(false);
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    fetch(`${src}.json`).then((r) => (r.ok ? r.json() : [])).then((c: Chapter[]) => setChapters(Array.isArray(c) ? c : [])).catch(() => undefined);
  }, [src]);

  // Subtítulos: la pista se lee en modo oculto y se pinta con estilo propio.
  useEffect(() => {
    const track = video.current?.textTracks[0];
    if (!track) return;
    track.mode = "hidden";
    const onCue = () => setCue(Array.from(track.activeCues ?? []).map((c) => (c as VTTCue).text).join(" "));
    track.addEventListener("cuechange", onCue);
    return () => track.removeEventListener("cuechange", onCue);
  }, [failed]);

  useEffect(() => {
    const onFs = () => setFull(document.fullscreenElement === box.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // Oculta los controles tras 2,5 s sin mover el ratón mientras se reproduce.
  const timer = useRef<number | undefined>(undefined);
  const wake = useCallback(() => {
    setIdle(false);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setIdle(true), 2500);
  }, []);

  const toggle = useCallback(() => {
    const v = video.current;
    if (!v) return;
    if (v.paused || v.ended) { void v.play(); setStarted(true); } else v.pause();
  }, []);
  const seek = (t: number) => { const v = video.current; if (!v) return; v.currentTime = Math.max(0, Math.min(t, v.duration || t)); setTime(v.currentTime); };
  const jump = (t: number) => { seek(t); setStarted(true); void video.current?.play(); };
  const fullscreen = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void box.current?.requestFullscreen?.(); };

  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("input")) return;
    const k = e.key.toLowerCase();
    if (k === " " || k === "k") { e.preventDefault(); toggle(); }
    else if (k === "arrowright") seek(time + 5);
    else if (k === "arrowleft") seek(time - 5);
    else if (k === "m") setMuted((m) => !m);
    else if (k === "c") setCaptions((c) => !c);
    else if (k === "f") fullscreen();
    else return;
    wake();
  };

  useEffect(() => { if (video.current) { video.current.muted = muted; video.current.volume = volume; video.current.playbackRate = rate; } }, [muted, volume, rate]);

  const active = chapters.reduce((acc, c, i) => (time >= c.t ? i : acc), 0);
  const progress = duration ? (time / duration) * 100 : 0;

  if (failed) return (
    <div className="tp-missing">El vídeo no está disponible ahora mismo. Sigue los pasos de esta página: activa las alertas, elige el sonido y crea una regla.</div>
  );

  return (
    <div className="tp">
      <div ref={box} className={cn("tp-stage", playing && idle && "is-idle", full && "is-full")} tabIndex={0} onKeyDown={onKey} onMouseMove={wake} onTouchStart={wake}
        role="region" aria-label={`Vídeo: ${title}. Espacio para reproducir o pausar.`}>
        <video ref={video} preload="metadata" playsInline poster={`${src}.jpg`} onClick={toggle}
          onPlay={() => { setPlaying(true); setEnded(false); wake(); }} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setEnded(true); }}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}>
          <source src={`${src}.mp4`} type="video/mp4" />
          <source src={`${src}.webm`} type="video/webm" onError={() => setFailed(true)} />
          <track kind="captions" src={`${src}.vtt`} srcLang="es" label="Español" default />
        </video>

        {captions && cue && started && <p className="tp-cue">{cue}</p>}

        {(!started || ended) && (
          <button type="button" className="tp-big" onClick={() => (ended ? jump(0) : toggle())} aria-label={ended ? "Ver de nuevo" : "Reproducir el tutorial"}>
            <span className="tp-big-icon">{ended ? <RotateCcw /> : <Play />}</span>
            <span className="tp-big-text"><strong>{ended ? "Ver de nuevo" : title}</strong>{!ended && duration > 0 && <small>{fmt(duration)} · con voz y subtítulos</small>}</span>
          </button>
        )}

        <div className="tp-bar" hidden={!started}>
          <div className="tp-progress">
            <div className="tp-progress-fill" style={{ width: `${progress}%` }} aria-hidden="true" />
            {chapters.slice(1).map((c) => duration > 0 && <span key={c.t} className="tp-mark" style={{ left: `${(c.t / duration) * 100}%` }} aria-hidden="true" />)}
            <input type="range" min={0} max={duration || 0} step={0.1} value={time} onChange={(e) => seek(Number(e.target.value))}
              aria-label="Posición del vídeo" aria-valuetext={`${fmt(time)} de ${fmt(duration)}${chapters[active] ? `, ${chapters[active]!.label}` : ""}`} />
          </div>
          <div className="tp-controls">
            <button type="button" onClick={toggle} aria-label={playing ? "Pausar" : "Reproducir"}>{playing ? <Pause /> : <Play />}</button>
            <span className="tp-time num">{fmt(time)} / {fmt(duration)}</span>
            <span className="tp-chapter">{chapters[active]?.label}</span>
            <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? "Activar sonido" : "Silenciar"}>{muted || volume === 0 ? <VolumeX /> : <Volume2 />}</button>
            <input className="tp-volume" type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(e) => { setVolume(Number(e.target.value)); setMuted(false); }} aria-label="Volumen" />
            <button type="button" className="tp-rate" onClick={() => setRate((r) => (r === 1 ? 1.25 : r === 1.25 ? 1.5 : 1))} aria-label={`Velocidad ${rate}x`}>{rate}×</button>
            <button type="button" onClick={() => setCaptions((c) => !c)} aria-pressed={captions} aria-label="Subtítulos">{captions ? <Captions /> : <CaptionsOff />}</button>
            <button type="button" onClick={fullscreen} aria-label={full ? "Salir de pantalla completa" : "Pantalla completa"}>{full ? <Minimize /> : <Maximize />}</button>
          </div>
        </div>
      </div>

      {chapters.length > 0 && (
        <ol className="tp-chapters" aria-label="Pasos del tutorial">
          {chapters.map((c, i) => {
            const next = chapters[i + 1]?.t ?? duration;
            const fill = time >= next ? 100 : time > c.t && next > c.t ? ((time - c.t) / (next - c.t)) * 100 : 0;
            return (
              <li key={c.t}>
                <button type="button" onClick={() => jump(c.t)} aria-current={started && i === active ? "step" : undefined}>
                  <span className="tp-step num">{i + 1}</span>
                  <span className="tp-step-label">{c.label}</span>
                  <span className="tp-step-time num">{fmt(c.t)}</span>
                  <span className="tp-step-fill" style={{ width: `${fill}%` }} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
