"""End to end: brief → sandboxed narration → render → QA → evidence → scorecard. Slow (minutes)."""
import json

import pytest

from lab import core, pipeline

pytestmark = pytest.mark.e2e


def test_hook_drill_end_to_end(lab_env):
    run_id = core.start_run(lab_env, "ex002-hook-drill")
    n = core.new_attempt(lab_env, run_id)
    d = core.attempt_dir(run_id, n)
    (d / "brief.md").write_text("Hook drill for the peak-end rule.")
    (d / "ideas.md").write_text("1. Your worst holiday…\n2. Why a bad ending ruins a good film…")
    (d / "script.json").write_text(json.dumps({
        "title": "Peak-end hook", "voice": "michael",
        "beats": [
            {"text": "A great holiday can be ruined in its final hour.", "visual": {"type": "title", "text": "RUINED IN ONE HOUR?"}},
            {"text": "Your brain doesn't average your memories. It keeps the peak, and the ending.",
             "visual": {"type": "compare", "left": {"icon": "star", "label": "peak"}, "right": {"icon": "clock", "label": "end"}}},
        ],
    }))
    res = pipeline.build(lab_env, run_id, n, log=lambda *_: None)
    assert res["qa"]["passed"], res["qa"]["critical_failures"]
    assert res["stt_wer"] is not None and res["stt_wer"] <= 0.12, res["stt_wer"]
    assert (d / "evidence" / "contact_sheet.png").exists()
    assert len(json.loads((d / "evidence" / "frames" / "frames.json").read_text())) >= 4
    sc = core.scorecard(lab_env, run_id, n)
    assert sc["gates"]["technical_qa"]["pass"] and sc["gates"]["deliverables"]["pass"]
    assert not sc["eligible_for_human_review"]  # no critic has scored it yet → cannot be eligible
    # every tool call went through the sandbox and was logged with its cost
    tools = {r["tool"] for r in lab_env.execute("SELECT tool FROM invocations WHERE decision='allowed'")}
    assert {"tts", "bundle", "render"} <= tools
