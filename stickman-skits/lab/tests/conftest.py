import json
import shutil
import subprocess
import uuid
from pathlib import Path

import pytest

from lab import config, core, db

FFMPEG = "/usr/bin/ffmpeg"


@pytest.fixture
def lab_env(tmp_path, monkeypatch):
    """Fresh DB + an isolated runs dir (must live under lab/runs for the sandbox to accept it)."""
    runs = config.LAB / "runs" / "_tests" / uuid.uuid4().hex[:8]
    runs.mkdir(parents=True)
    monkeypatch.setattr(config, "RUNS_DIR", runs)
    conn = db.connect(tmp_path / "lab.db")
    yield conn
    conn.close()
    for p in runs.rglob("*"):
        if p.is_file() and not p.is_symlink():
            p.chmod(0o644)
    shutil.rmtree(runs, ignore_errors=True)


def make_attempt(conn, ex="ex001-peak-end", parent=None, focus=None, run_id=None):
    run_id = run_id or core.start_run(conn, ex)
    n = core.new_attempt(conn, run_id, parent, focus)
    return run_id, n


def fake_built(conn, run_id, n, qa_passed=True, wer=0.03):
    """Record minimal artifacts as if the attempt was built (for scoring tests; no rendering)."""
    d = core.attempt_dir(run_id, n)
    for name, kind in [("brief.md", "brief"), ("ideas.md", "ideas"), ("research.md", "research"), ("outline.md", "outline")]:
        (d / name).write_text(f"{kind} for attempt {n}")
        core.record_artifact(conn, run_id, n, kind, d / name, "test")
    (d / "script.json").write_text(json.dumps({"title": "t", "beats": [{"text": f"attempt {n}"}]}))
    core.record_artifact(conn, run_id, n, "script", d / "script.json", "test")
    (d / "draft.mp4").write_bytes(b"fake video " + str(n).encode())
    core.record_artifact(conn, run_id, n, "draft", d / "draft.mp4", "test")
    (d / "qa.json").write_text(json.dumps({"passed": qa_passed, "critical_failures": [] if qa_passed else ["no_black_frames"]}))
    core.record_artifact(conn, run_id, n, "qa", d / "qa.json", "test")
    (d / "evidence").mkdir(exist_ok=True)
    (d / "evidence" / "stt.json").write_text(json.dumps({"wer": wer}))
    core.record_artifact(conn, run_id, n, "stt", d / "evidence" / "stt.json", "test")
    (d / "evidence" / "contact_sheet.png").write_bytes(b"png")
    core.record_artifact(conn, run_id, n, "evidence", d / "evidence" / "contact_sheet.png", "test")
    core.set_attempt_status(conn, run_id, n, "built")


def critic_result(tmp_path, critic, scores, gates=None, name=None):
    p = tmp_path / (name or f"{critic}-{uuid.uuid4().hex[:6]}.json")
    p.write_text(json.dumps({
        "critic": critic, "critic_version": 1, "scores": scores,
        "evidence": {k: [f"evidence for {k}"] for k in scores},
        "gates": gates or {}, "top_improvements": ["x"], "confidence": "medium",
    }))
    return p


SCRIPT_OK_GATES = {"fact_check": {"pass": True, "detail": "ok"}, "source_credit": {"pass": True, "detail": "ok"},
                   "originality": {"pass": True, "detail": "ok"}}


def synth_video(path: Path, seconds=10, w=640, h=360, black_at=None, silence_at=None, clip=False, freeze_at=None):
    """Synthetic test video with optional seeded defects.

    Audio: lavfi's sine is −18 dBFS peak at volume 1 (≈ −22 LUFS); ×2.4 lands near YouTube's −14 LUFS.
    `clip` drives it ~+4 dB over full scale.
    """
    vol = 12 if clip else 2.4
    a = f"sine=f=440:d={seconds},volume={vol}"
    if silence_at is not None:
        a += f",volume=enable='between(t,{silence_at},{silence_at + 3})':volume=0"
    if freeze_at is not None:
        # moving → 7 s of an unchanging grey card (not black) → moving
        rest = seconds - freeze_at - 7
        fc = (f"testsrc2=s={w}x{h}:r=30:d={freeze_at}[a];color=c=gray:s={w}x{h}:r=30:d=7[b];"
              f"testsrc2=s={w}x{h}:r=30:d={rest}[c];[a][b][c]concat=n=3:v=1:a=0[v]")
        cmd = [FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", a,
               "-filter_complex", fc, "-map", "[v]", "-map", "0:a"]
    else:
        cmd = [FFMPEG, "-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", f"testsrc2=s={w}x{h}:r=30:d={seconds}",
               "-f", "lavfi", "-i", a]
        if black_at is not None:
            cmd += ["-vf", f"drawbox=c=black:t=fill:enable='between(t,{black_at},{black_at + 2})'"]
    cmd += ["-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", str(path)]
    subprocess.run(cmd, check=True)
    return path
