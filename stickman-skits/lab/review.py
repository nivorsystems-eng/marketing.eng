"""Human review package and human feedback. Feedback is stored apart from automated scores."""
from __future__ import annotations

import json
import time
from pathlib import Path

from . import core, db


def package(conn, run_id: str, n: int) -> Path:
    d = core.attempt_dir(run_id, n)
    out = d / "review"
    out.mkdir(exist_ok=True)
    sc = core.scorecard(conn, run_id, n)
    att = conn.execute("SELECT * FROM attempts WHERE run_id=? AND n=?", (run_id, n)).fetchone()
    cmp = core.compare(conn, run_id, att["parent_n"], n) if att["parent_n"] else None
    video = core.artifact(conn, run_id, n, "final") or core.artifact(conn, run_id, n, "draft")
    script = json.loads((d / "script.json").read_text())
    qa = json.loads((d / "qa.json").read_text())
    stt = json.loads((d / "evidence" / "stt.json").read_text())
    tool_s = conn.execute("SELECT COALESCE(SUM(seconds),0) FROM invocations WHERE run_id=? AND attempt_n=? AND decision='allowed'", (run_id, n)).fetchone()[0]
    lines = [
        f"# Review package: {run_id} attempt {n}",
        "",
        f"**Video:** `{d / video['path'].split('/', 1)[1]}` (sha256 `{video['sha256'][:12]}`)  ",
        f"**Contact sheet:** `{d / 'evidence' / 'contact_sheet.png'}`",
        f"**Status:** {'eligible for your review' if sc['eligible_for_human_review'] else 'NOT eligible (see blocking)'}",
        "",
        "> These are internal critic scores, not audience results. Only you can approve.",
        "",
        f"## Score: {sc['total']}/100 (rubric {sc['rubric']})",
        "| Category | Score | By critic | Weight |", "|---|---|---|---|",
        *[f"| {c} | {v['score']}/5 | {v['by']} | {v['weight']} |" for c, v in sc["categories"].items()],
        "", "## Hard gates",
        *[f"- {'✅' if g['pass'] else '❌'} **{k}**: {g['detail']}" for k, g in sc["gates"].items()],
        "", "## Blocking", *([f"- {b}" for b in sc["blocking"]] or ["- nothing"]),
        "", "## Critics' top improvements",
        *[f"- **{cr}:** " + "; ".join(v or []) for cr, v in sc["improvements"].items()],
    ]
    if cmp:
        lines += ["", f"## Versus attempt {cmp['baseline']} (focus: {cmp['focus']})",
                  f"Verdict: **{cmp['verdict']}**; total {cmp['total'][0]} → {cmp['total'][1]} ({cmp['total_delta']:+})",
                  f"Category changes: {cmp['deltas']}", f"Regressions: {cmp['regressions'] or 'none'}"]
    lines += ["", "## Script", f"**{script['title']}** (voice: {script.get('voice')})", "",
              *[f"{i}. {b['text']}" for i, b in enumerate(script["beats"], 1)],
              "", "## Technical", f"QA passed: {qa['passed']}; metrics: {json.dumps(qa['metrics'])}",
              f"Speech-to-text WER: {stt.get('wer')}",
              "", "## Cost", f"Sandboxed tool time for this attempt: {tool_s:.0f}s (local CPU; no paid services).",
              "", "## Rights and provenance",
              f"Source: {script.get('source') or 'original script (no third-party text)'}; voice: local Kokoro/Piper; "
              "fonts: OFL/Apache (public/fonts); SFX: synthesized locally.",
              "", "## Requested next action",
              "Watch the video. Then either `python -m lab feedback …` with notes, or approve in your own terminal:",
              f"`cd ~/stickman-skits && .venv/bin/python -m lab approve {run_id} {n}`"]
    (out / "README.md").write_text("\n".join(lines) + "\n")
    db.audit(conn, "agent", "review_package", {"run": run_id, "n": n})
    return out / "README.md"


def collect_feedback(conn, run_id: str, n: int) -> None:
    run = core.get_run(conn, run_id)
    rubric, _ = core.load_yaml(core.rubric_path(run["rubric_id"], run["rubric_ver"]))
    print("Rate each category 0–5 (enter to skip).")
    ratings = {}
    for c in rubric["categories"]:
        v = input(f"  {c}: ").strip()
        if v.isdigit() and 0 <= int(v) <= 5:
            ratings[c] = int(v)
    strongest = input("Strongest moment: ").strip()
    weakest = input("Weakest moment: ").strip()
    req = input("Revision requests: ").strip()
    conn.execute("INSERT INTO feedback(run_id,attempt_n,rating_json,strongest,weakest,requests,created_at) VALUES (?,?,?,?,?,?,?)",
                 (run_id, n, json.dumps(ratings), strongest, weakest, req, time.time()))
    db.audit(conn, "human", "feedback", {"run": run_id, "n": n})
    print("saved")
