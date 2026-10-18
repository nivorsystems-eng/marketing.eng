"""Budgets, lineage, immutability, scoring, comparison, and the things the lab must never do."""
import json
import os
import stat

import pytest

from lab import config, core, evidence, pipeline, techniques
from lab.tests.conftest import SCRIPT_OK_GATES, critic_result, fake_built, make_attempt

ALL_SCRIPT = {"hook": 5, "accuracy": 5, "clarity": 5, "structure": 5, "efficiency": 5}
ALL_VIDEO = {"hook": 5, "visual_explanation": 5, "narration_pacing": 5, "retention": 5}


# ── budgets ──────────────────────────────────────────────────────────────────────
def test_cannot_loosen_budget(lab_env):
    with pytest.raises(core.Forbidden):
        core.start_run(lab_env, "ex001-peak-end", budget={"cpu_seconds": 10**9})


def test_tool_denied_when_run_budget_spent(lab_env):
    run_id, n = make_attempt(lab_env)
    core.tool(lab_env, run_id, n, "warmup", ["true"])
    lab_env.execute("UPDATE runs SET budget_json=? WHERE id=?", (json.dumps({**config.DEFAULT_BUDGET, "cpu_seconds": 0}), run_id))
    with pytest.raises(core.BudgetExceeded):
        core.tool(lab_env, run_id, n, "render", ["true"])
    row = lab_env.execute("SELECT decision FROM invocations WHERE tool='render'").fetchone()
    assert row["decision"] == "denied"


def test_attempt_limit_stops_the_run(lab_env):
    run_id = core.start_run(lab_env, "ex001-peak-end", budget={"max_attempts": 2})
    core.new_attempt(lab_env, run_id)
    core.new_attempt(lab_env, run_id, 1, focus="hook")
    with pytest.raises(core.BudgetExceeded):
        core.new_attempt(lab_env, run_id, 2, focus="hook")
    assert core.get_run(lab_env, run_id)["status"] == "stopped"


# ── versioning, lineage, immutability ────────────────────────────────────────────
def test_run_pins_exercise_and_rubric_versions(lab_env):
    run_id, _ = make_attempt(lab_env)
    r = core.get_run(lab_env, run_id)
    assert r["exercise_ver"] == 1 and len(r["exercise_sha"]) == 64
    assert r["rubric_id"] == "explainer" and r["rubric_ver"] == 1 and len(r["rubric_sha"]) == 64


def test_revision_needs_focus_and_preserves_parent(lab_env):
    run_id, n = make_attempt(lab_env)
    fake_built(lab_env, run_id, n)
    parent_script = core.attempt_dir(run_id, 1) / "script.json"
    before = parent_script.read_bytes()
    with pytest.raises(core.LabError):
        core.new_attempt(lab_env, run_id, 1)  # no focus
    m = core.new_attempt(lab_env, run_id, 1, focus="hook")
    child = core.attempt_dir(run_id, m) / "script.json"
    child.write_text('{"title": "changed"}')  # editing the child…
    assert parent_script.read_bytes() == before  # …never touches the parent
    row = lab_env.execute("SELECT parent_n, focus FROM attempts WHERE run_id=? AND n=?", (run_id, m)).fetchone()
    assert (row["parent_n"], row["focus"]) == (1, "hook")


def test_artifacts_are_immutable(lab_env):
    run_id, n = make_attempt(lab_env)
    p = core.attempt_dir(run_id, n) / "brief.md"
    p.write_text("v1")
    core.record_artifact(lab_env, run_id, n, "brief", p, "test")
    assert not os.stat(p).st_mode & stat.S_IWUSR  # read-only on disk
    os.chmod(p, 0o644); p.write_text("tampered")
    with pytest.raises(core.Forbidden):
        core.record_artifact(lab_env, run_id, n, "brief", p, "test")


def test_interrupted_runs_recover_without_losing_files(lab_env):
    run_id, n = make_attempt(lab_env)
    f = core.attempt_dir(run_id, n) / "brief.md"
    f.write_text("work in progress")
    core.set_attempt_status(lab_env, run_id, n, "building")
    assert core.recover(lab_env) == [(run_id, n)]
    assert lab_env.execute("SELECT status FROM attempts").fetchone()["status"] == "interrupted"
    assert f.read_text() == "work in progress"


# ── evaluation and scoring ───────────────────────────────────────────────────────
def test_evaluator_cannot_score_outside_its_lane_or_without_evidence(lab_env, tmp_path):
    run_id, n = make_attempt(lab_env)
    fake_built(lab_env, run_id, n)
    with pytest.raises(core.LabError):  # script critic may not score visuals
        core.record_evaluation(lab_env, run_id, n, critic_result(tmp_path, "script-critic", {**ALL_SCRIPT, "visual_explanation": 5}))
    p = critic_result(tmp_path, "video-critic", ALL_VIDEO)
    d = json.loads(p.read_text()); d["evidence"]["retention"] = []; p.write_text(json.dumps(d))
    with pytest.raises(core.LabError):
        core.record_evaluation(lab_env, run_id, n, p)


def test_scorecard_math_min_rule_and_eligibility(lab_env, tmp_path):
    run_id, n = make_attempt(lab_env)
    fake_built(lab_env, run_id, n)
    core.record_evaluation(lab_env, run_id, n, critic_result(tmp_path, "script-critic", ALL_SCRIPT, SCRIPT_OK_GATES))
    core.record_evaluation(lab_env, run_id, n, critic_result(tmp_path, "video-critic", {**ALL_VIDEO, "hook": 4}))
    sc = core.scorecard(lab_env, run_id, n)
    assert sc["categories"]["hook"]["score"] == 4            # lower of the two critics counts
    assert sc["total"] == pytest.approx(100 - 15 * 0.2)       # 97.0
    assert sc["eligible_for_human_review"] is True
    assert "approved" not in json.dumps(sc)                   # the lab never approves


def test_hard_gate_blocks_regardless_of_score(lab_env, tmp_path):
    run_id, n = make_attempt(lab_env)
    fake_built(lab_env, run_id, n, qa_passed=False)
    core.record_evaluation(lab_env, run_id, n, critic_result(tmp_path, "script-critic", ALL_SCRIPT, SCRIPT_OK_GATES))
    core.record_evaluation(lab_env, run_id, n, critic_result(tmp_path, "video-critic", ALL_VIDEO))
    sc = core.scorecard(lab_env, run_id, n)
    assert sc["total"] == 100 and not sc["eligible_for_human_review"]
    assert any("technical_qa" in b for b in sc["blocking"])


def test_critic_disagreement_requires_human(lab_env, tmp_path):
    run_id, n = make_attempt(lab_env)
    fake_built(lab_env, run_id, n)
    core.record_evaluation(lab_env, run_id, n, critic_result(tmp_path, "script-critic", ALL_SCRIPT, SCRIPT_OK_GATES))
    core.record_evaluation(lab_env, run_id, n, critic_result(tmp_path, "video-critic", {**ALL_VIDEO, "hook": 2}))
    sc = core.scorecard(lab_env, run_id, n)
    assert "hook" in sc["disagreements"] and not sc["eligible_for_human_review"]


def test_intelligibility_gate(lab_env, tmp_path):
    run_id, n = make_attempt(lab_env)
    fake_built(lab_env, run_id, n, wer=0.3)
    sc = core.scorecard(lab_env, run_id, n)
    assert sc["gates"]["intelligibility"]["pass"] is False


def test_compare_claims_improvement_only_with_evidence(lab_env, tmp_path):
    run_id, a = make_attempt(lab_env)
    fake_built(lab_env, run_id, a)
    core.record_evaluation(lab_env, run_id, a, critic_result(tmp_path, "script-critic", {**ALL_SCRIPT, "hook": 2}, SCRIPT_OK_GATES))
    core.record_evaluation(lab_env, run_id, a, critic_result(tmp_path, "video-critic", {**ALL_VIDEO, "hook": 2}))
    b = core.new_attempt(lab_env, run_id, a, focus="hook")
    fake_built(lab_env, run_id, b)
    core.record_evaluation(lab_env, run_id, b, critic_result(tmp_path, "script-critic", {**ALL_SCRIPT, "hook": 4}, SCRIPT_OK_GATES))
    core.record_evaluation(lab_env, run_id, b, critic_result(tmp_path, "video-critic", {**ALL_VIDEO, "hook": 4}))
    assert core.compare(lab_env, run_id, a, b)["verdict"] == "improved"
    c = core.new_attempt(lab_env, run_id, b, focus="retention")
    fake_built(lab_env, run_id, c)  # hook improves overall but accuracy (critical) regresses → not an improvement
    core.record_evaluation(lab_env, run_id, c, critic_result(tmp_path, "script-critic", {**ALL_SCRIPT, "hook": 5, "accuracy": 3}, SCRIPT_OK_GATES))
    core.record_evaluation(lab_env, run_id, c, critic_result(tmp_path, "video-critic", {**ALL_VIDEO, "hook": 5}))
    cmp = core.compare(lab_env, run_id, b, c)
    assert cmp["verdict"] == "regressed" and "accuracy" in cmp["critical_regressions"]


def test_technique_stays_provisional_without_two_runs(lab_env, tmp_path):
    run_id, a = make_attempt(lab_env)
    fake_built(lab_env, run_id, a)
    core.record_evaluation(lab_env, run_id, a, critic_result(tmp_path, "script-critic", {**ALL_SCRIPT, "hook": 2}, SCRIPT_OK_GATES))
    core.record_evaluation(lab_env, run_id, a, critic_result(tmp_path, "video-critic", {**ALL_VIDEO, "hook": 2}))
    b = core.new_attempt(lab_env, run_id, a, focus="hook")
    fake_built(lab_env, run_id, b)
    core.record_evaluation(lab_env, run_id, b, critic_result(tmp_path, "script-critic", ALL_SCRIPT, SCRIPT_OK_GATES))
    core.record_evaluation(lab_env, run_id, b, critic_result(tmp_path, "video-critic", ALL_VIDEO))
    techniques.add(lab_env, {"id": "t1", "skill": "hook", "context": "c", "problem": "p", "change": "x",
                             "evidence": [{"run": run_id, "before": a, "after": b}]})
    assert techniques.validate(lab_env, "t1") == "provisional"   # one run is not enough


# ── never without a human ────────────────────────────────────────────────────────
def test_publish_is_always_refused(lab_env):
    with pytest.raises(core.Forbidden):
        core.publish(lab_env, "anything")
    assert lab_env.execute("SELECT action FROM audit_log WHERE action='publish_denied'").fetchone()


def test_promote_to_production_requires_human_approval(lab_env, tmp_path):
    run_id, n = make_attempt(lab_env)
    fake_built(lab_env, run_id, n)
    with pytest.raises(core.Forbidden):
        core.promote(lab_env, run_id, n, "lab-test-slug")
    assert not (config.REPO / "content" / "lab-test-slug").exists()
    # an 'approval' recorded by the agent itself does not count
    sha = core.artifact(lab_env, run_id, n, "draft")["sha256"]
    lab_env.execute("INSERT INTO reviews(run_id,attempt_n,artifact_sha,decision,scope,reviewer,notes,created_at) VALUES (?,?,?,?,?,?,?,?)",
                    (run_id, n, sha, "approved", "x", "agent", None, 0))
    with pytest.raises(core.Forbidden):
        core.promote(lab_env, run_id, n, "lab-test-slug")


def test_approval_needs_an_interactive_human(lab_env, monkeypatch):
    from lab.__main__ import main
    run_id, n = make_attempt(lab_env)
    fake_built(lab_env, run_id, n)
    monkeypatch.setattr("lab.db.connect", lambda *a, **k: lab_env)
    with pytest.raises(SystemExit):
        main(["approve", run_id, str(n)])  # stdin is not a TTY under pytest
    assert lab_env.execute("SELECT COUNT(*) FROM reviews").fetchone()[0] == 0


# ── inputs and providers ─────────────────────────────────────────────────────────
def test_script_validation_enforces_exercise_constraints():
    ex = core.load_yaml(core.exercise_path("ex001-peak-end"))[0]
    errs = pipeline.validate_script({"title": "", "voice": "nobody", "beats": [{"text": "too short", "visual": {"type": "hologram"}}]}, ex)
    assert any("title" in e for e in errs) and any("voice" in e for e in errs)
    assert any("beats" in e for e in errs) and any("words" in e for e in errs) and any("hologram" in e for e in errs)


def test_missing_stt_model_degrades_gracefully(lab_env, monkeypatch, tmp_path):
    monkeypatch.setattr(evidence, "stt_available", lambda: False)
    assert evidence.transcribe(tmp_path / "x.wav", tmp_path / "o.json", config.RUNS_DIR / "w") is None
    run_id, n = make_attempt(lab_env)
    fake_built(lab_env, run_id, n, wer=None)
    assert core.scorecard(lab_env, run_id, n)["gates"]["intelligibility"]["pass"] is False  # unknown ≠ pass


def test_word_error_rate():
    assert evidence.word_error_rate("the peak end rule", "the peak end rule") == 0
    assert evidence.word_error_rate("the peak end rule", "the peek and rule") == 0.5
