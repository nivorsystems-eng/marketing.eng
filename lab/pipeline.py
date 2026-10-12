"""Build one attempt: authored files → narration → render → QA → evidence pack. Every tool is sandboxed."""
from __future__ import annotations

import json
import re
import shutil
from pathlib import Path

from . import config, core, evidence, qa

VISUAL_TYPES = {"title", "icon", "stat", "compare", "list", "myth", "icons", "curve", "bars", "blank", "keep"}
# Owner preference (2026-10-10): NO stick figures in channel videos. The "character" visual is the old stick-figure
# rig, so the lab rejects it. Illustrated characters (host/partner, style guide §4) ARE approved (owner, 2026-10-10)
# and will arrive as a NEW visual type; never lift this ban to get them.
ELEVEN_VOICES = {"josh", "kurk"}  # must match the engine "eleven" voices in scripts/tts.py
BANNED_VISUALS = {"character": "the owner does not want stick figures in videos"}


def _words(text: str) -> int:
    return len(re.findall(r"[A-Za-z0-9']+", text))


def validate_script(script: dict, ex: dict) -> list[str]:
    errs = []
    c = ex.get("constraints", {})
    beats = script.get("beats") or []
    if not script.get("title"):
        errs.append("script.title missing")
    if c.get("voice_choices") and script.get("voice") not in c["voice_choices"]:
        errs.append(f"voice must be one of {c['voice_choices']}")
    lo, hi = c.get("beats", [1, 99])
    if not lo <= len(beats) <= hi:
        errs.append(f"{len(beats)} beats; exercise wants {lo}–{hi}")
    for i, b in enumerate(beats, 1):
        if not (b.get("text") or "").strip():
            errs.append(f"beat {i}: empty text")
        v = b.get("visual")
        if v and v.get("type") in BANNED_VISUALS:
            errs.append(f"beat {i}: '{v['type']}' is not allowed: {BANNED_VISUALS[v['type']]}")
        elif v and v.get("type") not in VISUAL_TYPES:
            errs.append(f"beat {i}: unknown visual type {v.get('type')!r}")
    n = sum(_words(b.get("text", "")) for b in beats)
    lo, hi = c.get("words", [0, 10_000])
    if not lo <= n <= hi:
        errs.append(f"{n} words; exercise wants {lo}–{hi}")
    return errs


def build(conn, run_id: str, n: int, final: bool = False, log=print) -> dict:
    run = core.get_run(conn, run_id)
    ex, _ = core.load_yaml(core.exercise_path(run["exercise_id"]))
    d = core.attempt_dir(run_id, n)
    status = conn.execute("SELECT status FROM attempts WHERE run_id=? AND n=?", (run_id, n)).fetchone()
    if status is None:
        raise core.LabError(f"no attempt {n} in {run_id}")
    if status["status"] not in ("drafting", "interrupted", "failed", "built") and not final:
        raise core.LabError(f"attempt {n} is {status['status']}; make a new attempt to change it")

    # 1. authored artifacts
    for name in ex.get("deliverables", []):
        if not (d / name).exists():
            raise core.LabError(f"missing deliverable {name} in {d}")
    script = json.loads((d / "script.json").read_text())
    errs = validate_script(script, ex)
    if errs:
        raise core.LabError("script does not meet the exercise constraints:\n  - " + "\n  - ".join(errs))
    core.set_attempt_status(conn, run_id, n, "building")
    for name in ex.get("deliverables", []):
        kind = name.split(".")[0]
        core.record_artifact(conn, run_id, n, kind, d / name, "agent (Claude Code)")

    slug = re.sub(r"[^a-z0-9-]+", "-", f"{run_id}-a{n}".lower())
    pub = d / "public"
    (pub / "content" / slug).mkdir(parents=True, exist_ok=True)
    for shared in ("sfx", "fonts", "music", "frames", "assets"):
        link = pub / shared
        if not link.exists():
            link.symlink_to(config.REPO / "public" / shared)

    def step(name: str, cmd: list[str], timeout: float | None = None, env: dict | None = None, network: bool = False):
        log(f"  · {name}…")
        r = core.tool(conn, run_id, n, name, cmd, timeout, env, network=network)
        if r.returncode != 0:
            core.set_attempt_status(conn, run_id, n, "failed")
            raise core.LabError(f"{name} failed (exit {r.returncode}):\n{(r.stderr or r.stdout)[-1500:]}")
        return r

    try:
        # 2. narration (Kokoro/Piper, local)
        out = pub / "content" / slug
        eleven = script.get("voice") in ELEVEN_VOICES
        step("tts-eleven" if eleven else "tts",
             [str(config.VENV_PY), "scripts/tts.py", slug, "--script", str(d / "script.json"), "--out", str(out)],
             env={"OMP_NUM_THREADS": "2"}, network=eleven)
        timeline = json.loads((out / "timeline.json").read_text())
        core.record_artifact(conn, run_id, n, "voice", out / "voice.wav", "scripts/tts.py")
        core.record_artifact(conn, run_id, n, "timeline", out / "timeline.json", "scripts/tts.py")

        # 3. bundle once, render from the bundle
        bundle = d / ".bundle"
        if bundle.exists():
            shutil.rmtree(bundle)
        step("bundle", ["npx", "remotion", "bundle", "src/index.ts", f"--public-dir={pub}", f"--out-dir={bundle}",
                        "--bundle-cache=false", "--log=warn"])
        kind = "final" if final else "draft"
        video = d / f"{kind}.mp4"
        comp = ex.get("constraints", {}).get("format", "Whiteboard")
        step("render", ["npx", "remotion", "render", str(bundle), comp, str(video), f"--props={json.dumps({'slug': slug})}",
                        f"--scale={1 if final else 0.5}", "--concurrency=1", "--log=warn"])
        core.record_artifact(conn, run_id, n, kind, video, f"remotion render {comp} scale={1 if final else 0.5}")
        # owner wants every render in out/: copy it there under a readable name (the lab copy stays the checksummed original)
        ex_id = core.get_run(conn, run_id)["exercise_id"]
        out_copy = config.REPO / "out" / f"{ex_id}-a{n}-{kind}.mp4"
        shutil.copyfile(video, out_copy)
        log(f"  · copied to {out_copy.relative_to(config.REPO)}")

        # 4. deterministic QA
        log("  · qa…")
        lo, hi = ex.get("constraints", {}).get("duration_s", [40, 75])
        vertical = comp == "WhiteboardVertical"  # 9:16 Shorts (1080×1920)
        report = qa.analyze(video, d, qa.Spec(width=1080 if vertical else 1920, height=1920 if vertical else 1080,
                                              min_s=lo, max_s=hi, timeline_s=timeline["duration"]))
        (d / "qa.json").write_text(json.dumps(report.to_json(), indent=1))
        core.record_artifact(conn, run_id, n, "qa", d / "qa.json", "lab/qa.py")

        # 5. evidence pack for the critics
        log("  · evidence…")
        ev = d / "evidence"
        frames = evidence.extract_frames(video, timeline, ev / "frames", d)
        sheet = evidence.contact_sheet(ev / "frames", frames, ev / "contact_sheet.png", d)
        evidence.motion_strips(video, timeline, ev / "frames", d)
        metrics = evidence.pacing_metrics(timeline)
        (ev / "metrics.json").write_text(json.dumps(metrics, indent=1))
        shutil.copy(out / "timeline.json", ev / "timeline.json")
        stt = evidence.transcribe(out / "voice.wav", ev / "stt_raw.json", d)
        if stt and "text" in stt:
            ref = " ".join(b["text"] for b in script["beats"])
            stt["wer"] = evidence.word_error_rate(ref, stt["text"])
        stt = stt or {"error": "speech-to-text unavailable"}
        (ev / "stt.json").write_text(json.dumps(stt, indent=1))
        core.record_artifact(conn, run_id, n, "stt", ev / "stt.json", "faster-whisper base.en")
        if sheet:
            core.record_artifact(conn, run_id, n, "evidence", sheet, "lab/evidence.py")
        core.record_artifact(conn, run_id, n, "metrics", ev / "metrics.json", "lab/evidence.py")
    except core.BudgetExceeded:
        core.set_attempt_status(conn, run_id, n, "failed")
        raise
    except Exception:
        st = conn.execute("SELECT status FROM attempts WHERE run_id=? AND n=?", (run_id, n)).fetchone()["status"]
        if st == "building":
            core.set_attempt_status(conn, run_id, n, "failed")
        raise
    shutil.rmtree(d / ".bundle", ignore_errors=True)  # large and reproducible; not evidence
    core.set_attempt_status(conn, run_id, n, "built")
    return {"video": str(video), "qa": report.to_json(), "metrics": metrics, "stt_wer": stt.get("wer")}


def critic_pack(conn, run_id: str, n: int, critic: str) -> Path:
    """A folder containing ONLY what that critic may see, plus its task. No agent notes or self-assessment."""
    run = core.get_run(conn, run_id)
    d = core.attempt_dir(run_id, n)
    pack = d / "critic" / critic
    if pack.exists():
        shutil.rmtree(pack)
    pack.mkdir(parents=True)
    rub = core.rubric_path(run["rubric_id"], run["rubric_ver"])
    shutil.copy(rub, pack / "rubric.yaml")
    prompt = core.critic_path(critic, 1)
    shutil.copy(prompt, pack / "critic_prompt.md")
    shutil.copy(config.LAB / "references" / "style-guide.md", pack / "style_guide.md")  # both critics judge against it
    if critic == "script-critic":
        files = [f for f in ("brief.md", "research.md", "outline.md", "script.json") if (d / f).exists()]
        for f in files:
            shutil.copy(d / f, pack / f)
        shutil.copy(config.LAB / "originality" / "registry.yaml", pack / "originality_registry.yaml")
        shutil.copy(config.LAB / "references" / "catalog.yaml", pack / "reference_catalog.yaml")
        shutil.copy(config.LAB / "references" / "genz-voice.md", pack / "genz_voice.md")
        files += ["originality_registry.yaml", "reference_catalog.yaml", "style_guide.md", "genz_voice.md"]
    elif critic == "video-critic":
        ev = d / "evidence"
        files = ["contact_sheet.png", "timeline.json", "metrics.json", "stt.json"]
        for f in files:
            shutil.copy(ev / f, pack / f)
        shutil.copytree(ev / "frames", pack / "frames")
        shutil.copy(d / "qa.json", pack / "qa.json")
        files += ["frames/ (individual timestamped frames; frames/motion_*.png = 6-frame strips of each visual's first 1.6 s, showing how it animates in)", "qa.json", "style_guide.md"]
    else:
        raise core.LabError(f"unknown critic {critic}")
    for p in pack.rglob("*"):
        if p.is_file():
            p.chmod(0o644)
    (pack / "task.md").write_text(
        f"# Task for {critic}\n\nRead `critic_prompt.md` and follow it exactly. Rubric: `rubric.yaml`.\n\n"
        f"Evidence folder: `{pack}`\nFiles you may use: {', '.join(files)}\n\n"
        f"Write your JSON result to: `{pack / 'result.json'}`\n\nDo not open any file outside this folder"
        + (" (web search is allowed for fact-checking)." if critic == "script-critic" else ".") + "\n"
    )
    return pack
