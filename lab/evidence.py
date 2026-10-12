"""Evidence the critics are allowed to see: frames, contact sheets, pacing metrics, transcript.

Critics never get the agent's notes or self-assessment, only this pack + the script + the rubric.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from . import config, sandbox

FFMPEG = "/usr/bin/ffmpeg"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def frame_times(timeline: dict) -> list[tuple[float, str]]:
    """Hook frames + the middle and end of every beat (where each visual is mid-draw / complete)."""
    times: list[tuple[float, str]] = [(0.5, "hook 0.5s"), (1.5, "hook 1.5s"), (3.0, "hook 3s")]
    for i, b in enumerate(timeline["beats"]):
        mid = (b["start"] + b["end"]) / 2
        times.append((round(mid, 2), f"beat {i + 1} mid"))
        times.append((round(max(b["end"] - 0.15, b["start"]), 2), f"beat {i + 1} end"))
    dur = timeline["duration"]
    return [(t, label) for t, label in times if t < dur - 0.05]


def extract_frames(video: Path, timeline: dict, out_dir: Path, workdir: Path) -> list[dict]:
    out_dir.mkdir(parents=True, exist_ok=True)
    frames = []
    for i, (t, label) in enumerate(frame_times(timeline)):
        png = out_dir / f"f{i:02d}_{t:06.2f}s.png"
        r = sandbox.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-ss", f"{t}", "-i", str(video),
                         "-frames:v", "1", "-vf", "scale='if(gt(iw,ih),960,540)':-2", str(png)], workdir, 120)
        if r.returncode == 0 and png.exists():
            frames.append({"t": t, "label": label, "file": png.name})
    (out_dir / "frames.json").write_text(json.dumps(frames, indent=1))
    return frames


def png_size(p: Path) -> tuple[int, int]:
    """(width, height) from a PNG header: no image library needed."""
    b = p.read_bytes()[16:24]
    return int.from_bytes(b[:4], "big"), int.from_bytes(b[4:], "big")


def contact_sheet(frames_dir: Path, frames: list[dict], out: Path, workdir: Path, cols: int | None = None) -> Path | None:
    """Tiles frames with a burned-in timestamp label so critiques can cite exact moments."""
    if not frames:
        return None
    # tile size follows the video's shape: 16:9 → 4 columns of 480×270; 9:16 Shorts → 6 columns of 270×480
    w, h = png_size(frames_dir / frames[0]["file"])
    portrait = h > w
    tw = 270 if portrait else 480
    th = round(tw * h / w / 2) * 2
    cols = cols or (6 if portrait else 4)
    rows = (len(frames) + cols - 1) // cols
    inputs: list[str] = []
    for f in frames:
        inputs += ["-i", str(frames_dir / f["file"])]
    label = lambda i, f: (
        f"[{i}:v]scale={tw}:{th},drawtext=fontfile={FONT}:text='{f['t']:.1f}s {f['label']}':"
        f"x=8:y=8:fontsize={14 if portrait else 18}:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=5[v{i}]"
    )
    pads = ";".join(label(i, f) for i, f in enumerate(frames))
    # Pad the grid with black tiles so tile= gets a full rectangle.
    blanks = rows * cols - len(frames)
    blank_chain = "".join(f";color=c=black:s={tw}x{th}:d=1[b{j}]" for j in range(blanks))
    chain = "".join(f"[v{i}]" for i in range(len(frames))) + "".join(f"[b{j}]" for j in range(blanks))
    fc = f"{pads}{blank_chain};{chain}concat=n={rows * cols}:v=1:a=0,tile={cols}x{rows}:padding=4:color=white"
    r = sandbox.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", *inputs, "-filter_complex", fc,
                     "-frames:v", "1", str(out)], workdir, 300)
    return out if r.returncode == 0 and out.exists() else None


def pacing_metrics(timeline: dict) -> dict:
    words = [w for b in timeline["beats"] for w in b["words"]]
    speech_s = sum(b["end"] - b["start"] for b in timeline["beats"])
    gaps = [round(b2["start"] - b1["end"], 2) for b1, b2 in zip(timeline["beats"], timeline["beats"][1:])]
    beat_lens = [round(b["end"] - b["start"], 2) for b in timeline["beats"]]
    visuals = [b.get("visual", {}).get("type") for b in timeline["beats"]]
    return {
        "duration_s": timeline["duration"],
        "words": len(words),
        "wpm": round(len(words) / speech_s * 60, 1) if speech_s else 0,
        "beats": len(timeline["beats"]),
        "beat_seconds": beat_lens,
        "longest_beat_s": max(beat_lens) if beat_lens else 0,
        "hook_seconds": beat_lens[0] if beat_lens else 0,
        "hook_text": timeline["beats"][0]["text"] if timeline["beats"] else "",
        "speech_onset_s": words[0]["start"] if words else None,
        "max_gap_between_beats_s": max(gaps) if gaps else 0,
        "visual_types": visuals,
        "visual_changes": sum(1 for v in visuals if v and v != "keep"),
        "seconds_per_visual": round(timeline["duration"] / max(1, sum(1 for v in visuals if v and v != "keep")), 1),
    }


_norm = lambda s: re.sub(r"[^a-z0-9' ]+", " ", s.lower().replace("’", "'")).split()


def word_error_rate(reference: str, hypothesis: str) -> float:
    r, h = _norm(reference), _norm(hypothesis)
    if not r:
        return 0.0
    d = list(range(len(h) + 1))
    for i in range(1, len(r) + 1):
        prev, d[0] = d[0], i
        for j in range(1, len(h) + 1):
            cur = min(d[j] + 1, d[j - 1] + 1, prev + (r[i - 1] != h[j - 1]))
            prev, d[j] = d[j], cur
    return round(d[len(h)] / len(r), 4)


STT_SCRIPT = r'''
import json, sys, wave
import numpy as np
from faster_whisper import WhisperModel
wav, cache, out = sys.argv[1], sys.argv[2], sys.argv[3]
# Decode the WAV ourselves (faster-whisper's PyAV path is version-fragile) and resample to 16 kHz mono.
with wave.open(wav) as w:
    sr, ch, n = w.getframerate(), w.getnchannels(), w.getnframes()
    pcm = np.frombuffer(w.readframes(n), dtype="<i2").astype(np.float32) / 32768.0
if ch > 1:
    pcm = pcm.reshape(-1, ch).mean(axis=1)
t_old = np.arange(len(pcm)) / sr
t_new = np.arange(0, len(pcm) / sr, 1 / 16000)
audio = np.interp(t_new, t_old, pcm).astype(np.float32)
m = WhisperModel("base.en", device="cpu", compute_type="int8", download_root=cache, local_files_only=True)
segs, info = m.transcribe(audio, beam_size=1, vad_filter=False)
text = " ".join(s.text.strip() for s in segs)
json.dump({"text": text, "duration": info.duration}, open(out, "w"))
'''


def stt_available() -> bool:
    return any((config.CACHE).glob("models--Systran--faster-whisper-base.en*"))


def transcribe(wav: Path, out_json: Path, workdir: Path) -> dict | None:
    """Speech-to-text inside the sandbox (no network: the model must be pre-cached)."""
    if not stt_available():
        return None
    script = workdir / ".stt.py"
    script.write_text(STT_SCRIPT)
    r = sandbox.run([str(config.VENV_PY), str(script), str(wav), str(config.CACHE), str(out_json)], workdir, 900,
                    env={"OMP_NUM_THREADS": "2", "HF_HUB_OFFLINE": "1"})
    if r.returncode != 0 or not out_json.exists():
        return {"error": r.stderr[-400:]}
    return json.loads(out_json.read_text())


def motion_strips(video: Path, timeline: dict, out_dir: Path, workdir: Path, fps: float = 30.0) -> list[dict]:
    """Animation is motion: stills at beat mid/end can't show draw-on, pop-ups, bursts or wipes.
    For each new visual, tile 6 frames across its first 1.6 s into one timestamped strip, so a critic
    can judge HOW things appear, not just what is on the board afterwards."""
    out_dir.mkdir(parents=True, exist_ok=True)
    strips = []
    starts = [b["start"] for b in timeline["beats"] if (b.get("visual") or {}).get("type") not in (None, "keep")]
    offsets = [0.0, 0.2, 0.45, 0.75, 1.1, 1.6]
    for i, t0 in enumerate(starts):
        png = out_dir / f"motion_{i:02d}_{t0:06.2f}s.png"
        times = [round(t0 + o, 2) for o in offsets if t0 + o < timeline["duration"] - 0.05]
        sel = "+".join(f"eq(n\\,{int(t * fps)})" for t in times)
        vf = (f"select='{sel}',scale=320:-2,drawtext=fontfile={FONT}:text='%{{pts\\:hms}}':x=6:y=6:"
              f"fontsize=14:fontcolor=white:box=1:boxcolor=black@0.6,tile={len(times)}x1:padding=3:color=white")
        r = sandbox.run([FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-i", str(video), "-vf", vf,
                         "-vsync", "vfr", "-frames:v", "1", str(png)], workdir, 180)
        if r.returncode == 0 and png.exists():
            strips.append({"start": t0, "times": times, "file": png.name})
    (out_dir / "motion.json").write_text(json.dumps(strips, indent=1))
    return strips
