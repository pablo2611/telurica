"""Voz y montaje del tutorial de Alertas (se ejecuta en CI).

  synth <guion.json> <voz.onnx> <dir>   → <dir>/NN.wav y <dir>/narration.json con la duración (ms) de cada frase
  mix   <dir> <public/tutorial>          → alertas.mp4 / .webm con voz, alertas.vtt (subtítulos) y alertas.json (capítulos)
"""
import json, subprocess, sys
from pathlib import Path


def duration_ms(path: Path) -> int:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)], capture_output=True, text=True, check=True)
    return round(float(out.stdout.strip()) * 1000)


def synth(script: str, voice: str, out: str) -> None:
    lines = json.loads(Path(script).read_text(encoding="utf-8"))
    folder = Path(out); folder.mkdir(parents=True, exist_ok=True)
    for i, line in enumerate(lines):
        wav = folder / f"{i:02d}.wav"
        subprocess.run(["piper", "--model", voice, "--output_file", str(wav), "--length_scale", "1.02", "--sentence_silence", "0.3"], input=line["say"], text=True, check=True)
        line["wav"] = str(wav)
        line["ms"] = duration_ms(wav)
    (folder / "narration.json").write_text(json.dumps(lines, ensure_ascii=False, indent=2), encoding="utf-8")


def stamp(seconds: float) -> str:
    ms = round(seconds * 1000)
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d}.{ms % 1000:03d}"


def mix(folder: str, public: str) -> None:
    root = Path(folder); dest = Path(public); dest.mkdir(parents=True, exist_ok=True)
    timeline = json.loads((root / "timeline.json").read_text(encoding="utf-8"))
    narration = {n["id"]: n for n in json.loads((root / "narration.json").read_text(encoding="utf-8"))}
    inputs, filters = ["-i", str(root / "video.webm")], []
    for k, step in enumerate(timeline, start=1):
        inputs += ["-i", narration[step["id"]]["wav"]]
        delay = round(step["t"] * 1000)
        filters.append(f"[{k}:a]adelay={delay}|{delay},aresample=48000[a{k}]")
    mixed = "".join(f"[a{k}]" for k in range(1, len(timeline) + 1))
    filters.append(f"{mixed}amix=inputs={len(timeline)}:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[voice]")
    graph = ";".join(filters)
    common = ["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", graph, "-map", "0:v", "-map", "[voice]", "-shortest"]
    subprocess.run([*common, "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", str(dest / "alertas.mp4")], check=True)
    subprocess.run([*common, "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "36", "-deadline", "good", "-cpu-used", "5", "-row-mt", "1", "-c:a", "libopus", "-b:a", "96k", str(dest / "alertas.webm")], check=True)
    vtt = ["WEBVTT", ""]
    for i, step in enumerate(timeline, start=1):
        start = step["t"]; end = start + narration[step["id"]]["ms"] / 1000
        vtt += [str(i), f"{stamp(start)} --> {stamp(end)}", step["say"], ""]
    (dest / "alertas.vtt").write_text("\n".join(vtt), encoding="utf-8")
    chapters = [{"t": 0 if i == 0 else s["t"], "label": s["label"]} for i, s in enumerate(timeline)]
    (dest / "alertas.json").write_text(json.dumps(chapters, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Montaje listo: {len(timeline)} pasos, {duration_ms(dest / 'alertas.mp4') / 1000:.1f} s")


if __name__ == "__main__":
    cmd, *args = sys.argv[1:]
    {"synth": synth, "mix": mix}[cmd](*args)
