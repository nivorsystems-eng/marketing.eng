"""Deterministic technical QA for a rendered video. No opinions here, only measurements.

Every check has a severity. `critical` failures are hard gates: an attempt with one can't
graduate no matter what the critics say.
"""
from __future__ import annotations

import json
import re
from dataclasses import asdict, dataclass, field
from pathlib import Path

from . import sandbox

FFMPEG = "/usr/bin/ffmpeg"
FFPROBE = "/usr/bin/ffprobe"


@dataclass
class Check:
    name: str
    passed: bool
    severity: str  # critical | major | minor | info
    value: object = None
    detail: str = ""


@dataclass
class Spec:
    width: int = 1920
    height: int = 1080
    fps: float = 30.0
    min_s: float = 40.0
    max_s: float = 75.0
    timeline_s: float | None = None  # duration the TTS timeline says the video should have


@dataclass
class Report:
    video: str
    checks: list[Check] = field(default_factory=list)
    metrics: dict = field(default_factory=dict)

    @property
    def critical_failures(self) -> list[Check]:
        return [c for c in self.checks if not c.passed and c.severity == "critical"]

    def to_json(self) -> dict:
        return {
            "video": self.video,
            "passed": not self.critical_failures,
            "critical_failures": [c.name for c in self.critical_failures],
            "checks": [asdict(c) for c in self.checks],
            "metrics": self.metrics,
        }


def _run(cmd: list[str], workdir: Path, timeout: float = 900) -> sandbox.Result:
    r = sandbox.run(cmd, workdir, timeout)
    if r.timed_out:
        raise RuntimeError(f"QA tool timed out: {cmd[0]}")
    return r


def probe(video: Path, workdir: Path) -> dict:
    r = _run([FFPROBE, "-v", "error", "-print_format", "json", "-show_format", "-show_streams", str(video)], workdir, 120)
    if r.returncode != 0:
        raise RuntimeError(f"ffprobe failed: {r.stderr[-500:]}")
    return json.loads(r.stdout)


def _floats(pattern: str, text: str) -> list[float]:
    return [float(x) for x in re.findall(pattern, text)]


def analyze(video: Path, workdir: Path, spec: Spec) -> Report:
    rep = Report(video=video.name)
    add = rep.checks.append

    try:
        info = probe(video, workdir)
    except Exception as e:  # unreadable/corrupt file is itself the finding
        add(Check("readable", False, "critical", detail=str(e)[:300]))
        return rep
    add(Check("readable", True, "critical"))

    v = next((s for s in info["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)
    fmt_dur = float(info["format"].get("duration", 0))
    rep.metrics["duration_s"] = round(fmt_dur, 3)
    rep.metrics["size_mb"] = round(int(info["format"].get("size", 0)) / 1e6, 2)

    add(Check("has_video", v is not None, "critical"))
    add(Check("has_audio", a is not None, "critical"))
    if v is None:
        return rep

    w, h = int(v["width"]), int(v["height"])
    num, den = (int(x) for x in v["r_frame_rate"].split("/"))
    fps = num / den if den else 0
    rep.metrics.update(width=w, height=h, fps=round(fps, 3), vcodec=v.get("codec_name"), acodec=a.get("codec_name") if a else None)
    # Drafts render at reduced scale; aspect ratio is what must hold.
    add(Check("aspect_ratio", abs(w / h - spec.width / spec.height) < 0.01, "critical", f"{w}x{h}", f"expected {spec.width}x{spec.height} (or a scaled draft)"))
    add(Check("full_resolution", (w, h) == (spec.width, spec.height), "minor", f"{w}x{h}", "drafts are expected to fail this; finals must pass"))
    add(Check("frame_rate", abs(fps - spec.fps) < 0.01, "critical", round(fps, 3)))
    add(Check("duration_in_range", spec.min_s <= fmt_dur <= spec.max_s, "critical", round(fmt_dur, 2), f"{spec.min_s}–{spec.max_s}s"))
    if spec.timeline_s:
        diff = abs(fmt_dur - spec.timeline_s)
        add(Check("matches_timeline", diff <= 0.5, "critical", round(diff, 3), "rendered duration vs narration timeline"))
    if a is not None:
        a_dur = float(a.get("duration", fmt_dur))
        v_dur = float(v.get("duration", fmt_dur))
        add(Check("av_length_match", abs(a_dur - v_dur) <= 0.25, "major", round(abs(a_dur - v_dur), 3), "audio vs video stream length (s)"))

    # Video pass: black frames + frozen picture (a board that doesn't change for too long loses viewers).
    r = _run([FFMPEG, "-hide_banner", "-nostats", "-i", str(video), "-an",
              "-vf", "blackdetect=d=0.3:pic_th=0.98,freezedetect=n=0.001:d=6", "-f", "null", "-"], workdir)
    blacks = list(zip(_floats(r"black_start:([\d.]+)", r.stderr), _floats(r"black_duration:([\d.]+)", r.stderr)))
    freezes = _floats(r"freeze_duration: ([\d.]+)", r.stderr)
    rep.metrics["black_segments"] = blacks
    rep.metrics["frozen_segments_s"] = freezes
    add(Check("no_black_frames", not blacks, "critical", len(blacks), "black segments ≥0.3s"))
    add(Check("no_long_freezes", not freezes, "major", freezes, "picture unchanged ≥6s"))

    if a is not None:
        # Audio pass: dead air, clipping, loudness.
        r = _run([FFMPEG, "-hide_banner", "-nostats", "-i", str(video), "-vn",
                  "-af", "silencedetect=n=-45dB:d=1.2,astats=metadata=0:reset=0,ebur128=peak=true", "-f", "null", "-"], workdir)
        sil_starts = _floats(r"silence_start: ([\d.]+)", r.stderr)
        sil_durs = _floats(r"silence_duration: ([\d.]+)", r.stderr)
        inner = [(s, d) for s, d in zip(sil_starts, sil_durs) if s > 0.05 and s + d < fmt_dur - 0.8]
        peaks = _floats(r"Peak level dB: (-?[\d.]+|-inf)", r.stderr.replace("-inf", "-999"))
        lufs = _floats(r"I:\s+(-?[\d.]+) LUFS", r.stderr)
        first_sound = sil_durs[0] if sil_starts and sil_starts[0] <= 0.05 else 0.0
        rep.metrics.update(
            silences=inner,
            peak_dbfs=max(peaks) if peaks else None,
            integrated_lufs=lufs[-1] if lufs else None,
            speech_onset_s=round(first_sound, 2),
        )
        add(Check("no_dead_air", not inner, "major", inner, "silence ≥1.2s inside the video"))
        add(Check("no_clipping", (max(peaks) if peaks else -99) < -0.1, "critical", max(peaks) if peaks else None, "peak dBFS"))
        if lufs:
            L = lufs[-1]
            add(Check("loudness_safe", -24 <= L <= -9, "critical", L, "integrated LUFS (hard bounds)"))
            add(Check("loudness_youtube", -17 <= L <= -11, "minor", L, "YouTube normalises to ≈ −14 LUFS"))
        add(Check("fast_start", first_sound <= 0.8, "major", round(first_sound, 2), "seconds before the first sound (hook)"))
    return rep
