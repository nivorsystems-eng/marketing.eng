"""Runs, attempts, budgets, artifacts, scoring and comparison. The rules of the lab live here."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
import shutil
import stat
import time
from pathlib import Path

import yaml

from . import config, db, sandbox

AUTHORED = ["brief.md", "ideas.md", "research.md", "outline.md", "script.json"]  # agent-written per attempt


class LabError(RuntimeError):
    pass


class BudgetExceeded(LabError):
    pass


class Forbidden(LabError):
    pass


# ── definitions ──────────────────────────────────────────────────────────────────


def sha256_file(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def load_yaml(p: Path) -> tuple[dict, str]:
    return yaml.safe_load(p.read_text()), sha256_file(p)


def exercise_path(ex_id: str) -> Path:
    p = config.LAB / "exercises" / f"{ex_id}.yaml"
    if not p.exists():
        raise LabError(f"unknown exercise {ex_id}")
    return p


def rubric_path(rid: str, ver: int) -> Path:
    return config.LAB / "rubrics" / f"{rid}-v{ver}.yaml"


def critic_path(name: str, ver: int) -> Path:
    return config.LAB / "critics" / f"{name}-v{ver}.md"


# ── runs and attempts ────────────────────────────────────────────────────────────


def run_dir(run_id: str) -> Path:
    return config.RUNS_DIR / run_id


def attempt_dir(run_id: str, n: int) -> Path:
    return run_dir(run_id) / f"a{n}"


def start_run(conn, ex_id: str, rubric: tuple[str, int] = ("explainer", 1), budget: dict | None = None) -> str:
    ex, ex_sha = load_yaml(exercise_path(ex_id))
    rb_path = rubric_path(*rubric)
    rb, rb_sha = load_yaml(rb_path)
    b = {**config.DEFAULT_BUDGET, **(budget or {})}
    for k, v in config.DEFAULT_BUDGET.items():  # a run can tighten limits, never loosen them
        if b[k] > v:
            raise Forbidden(f"budget {k}={b[k]} exceeds the lab maximum {v}")
    run_id = dt.datetime.now().strftime("%Y%m%d-%H%M%S") + f"-{ex_id}"
    run_dir(run_id).mkdir(parents=True, exist_ok=False)
    conn.execute(
        "INSERT INTO runs VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
        (run_id, ex["id"], ex["version"], ex_sha, rb["id"], rb["version"], rb_sha, "active", json.dumps(b), time.time(), None, None),
    )
    db.audit(conn, "agent", "start_run", {"run": run_id, "exercise": ex_id, "budget": b})
    return run_id


def get_run(conn, run_id: str):
    r = conn.execute("SELECT * FROM runs WHERE id=?", (run_id,)).fetchone()
    if not r:
        raise LabError(f"no run {run_id}")
    return r


def new_attempt(conn, run_id: str, parent_n: int | None = None, focus: str | None = None,
                seed: tuple[str, int] | None = None) -> int:
    run = get_run(conn, run_id)
    if run["status"] != "active":
        raise Forbidden(f"run {run_id} is {run['status']}")
    budget = json.loads(run["budget_json"])
    count = conn.execute("SELECT COUNT(*) FROM attempts WHERE run_id=?", (run_id,)).fetchone()[0]
    if count >= budget["max_attempts"]:
        stop_run(conn, run_id, "stopped", f"attempt limit {budget['max_attempts']} reached")
        raise BudgetExceeded(f"attempt limit {budget['max_attempts']} reached; run stopped")
    if parent_n is not None and not focus:
        raise LabError("a revision must name the weakness it targets (--focus)")
    n = count + 1
    d = attempt_dir(run_id, n)
    d.mkdir(parents=True)
    if parent_n is not None:  # start from the parent's authored files (writable copies; parent untouched)
        for name in AUTHORED:
            src = attempt_dir(run_id, parent_n) / name
            if src.exists():
                shutil.copy(src, d / name)
                os.chmod(d / name, 0o644)
    if seed is not None:  # continue from another run's attempt (e.g. a run that hit its budget)
        if not focus:
            raise LabError("a seeded attempt must name the weakness it targets (--focus)")
        src_dir = attempt_dir(*seed)
        if not src_dir.exists():
            raise LabError(f"no attempt {seed[1]} in run {seed[0]}")
        for name in AUTHORED:
            if (src_dir / name).exists():
                shutil.copy(src_dir / name, d / name)
                os.chmod(d / name, 0o644)
    now = time.time()
    conn.execute("INSERT INTO attempts VALUES (?,?,?,?,?,?,?)", (run_id, n, parent_n, "drafting", focus, now, now))
    db.audit(conn, "agent", "new_attempt", {"run": run_id, "n": n, "parent": parent_n, "focus": focus,
                                            "seeded_from": list(seed) if seed else None})
    return n


def set_attempt_status(conn, run_id: str, n: int, status: str) -> None:
    conn.execute("UPDATE attempts SET status=?, updated_at=? WHERE run_id=? AND n=?", (status, time.time(), run_id, n))
    conn.commit()


def stop_run(conn, run_id: str, status: str, reason: str) -> None:
    conn.execute("UPDATE runs SET status=?, ended_at=?, stop_reason=? WHERE id=?", (status, time.time(), reason, run_id))
    db.audit(conn, "system", "stop_run", {"run": run_id, "status": status, "reason": reason})


def recover(conn) -> list[tuple[str, int]]:
    """Attempts left 'building' by a crash/interrupt are marked interrupted; their files are kept."""
    rows = conn.execute("SELECT run_id, n FROM attempts WHERE status='building'").fetchall()
    for r in rows:
        set_attempt_status(conn, r["run_id"], r["n"], "interrupted")
        db.audit(conn, "system", "recover", {"run": r["run_id"], "n": r["n"]})
    return [(r["run_id"], r["n"]) for r in rows]


# ── artifacts (immutable once recorded) ──────────────────────────────────────────


def record_artifact(conn, run_id: str, n: int, kind: str, path: Path, provenance: str) -> str:
    rel = path.resolve().relative_to(run_dir(run_id).resolve()).as_posix()
    digest = sha256_file(path)
    prev = conn.execute("SELECT sha256 FROM artifacts WHERE run_id=? AND attempt_n=? AND kind=? AND path=?",
                        (run_id, n, kind, rel)).fetchone()
    if prev and prev["sha256"] != digest:
        raise Forbidden(f"artifact {rel} was already recorded with different content; artifacts are immutable. Make a new attempt.")
    if not prev:
        conn.execute("INSERT INTO artifacts VALUES (?,?,?,?,?,?,?,?)",
                     (run_id, n, kind, rel, digest, path.stat().st_size, provenance, time.time()))
        conn.commit()
    os.chmod(path, stat.S_IRUSR | stat.S_IRGRP | stat.S_IROTH)  # read-only on disk too
    return digest


def artifact(conn, run_id: str, n: int, kind: str):
    return conn.execute("SELECT * FROM artifacts WHERE run_id=? AND attempt_n=? AND kind=? ORDER BY created_at DESC",
                        (run_id, n, kind)).fetchone()


# ── budgets and sandboxed tools ──────────────────────────────────────────────────


def _spent(conn, run_id: str | None = None, since: float | None = None) -> float:
    q, args = "SELECT COALESCE(SUM(seconds),0) FROM invocations WHERE decision='allowed'", []
    if run_id:
        q += " AND run_id=?"; args.append(run_id)
    if since:
        q += " AND created_at>=?"; args.append(since)
    return conn.execute(q, args).fetchone()[0]


def dir_mb(p: Path) -> float:
    return sum(f.stat().st_size for f in p.rglob("*") if f.is_file() and not f.is_symlink()) / 1e6


def tool(conn, run_id: str, n: int, name: str, cmd: list[str], timeout: float | None = None, env: dict | None = None,
         network: bool = False) -> sandbox.Result:
    """The ONLY way the lab executes a tool: budget check → sandboxed run → invocation log.

    network=True is allowed only for tools in config.NETWORK_TOOLS (paid ElevenLabs narration). Those run
    outside the sandbox (the CLI needs the owner's login and the internet), are audited, and still count
    against the budget."""
    if network and name not in config.NETWORK_TOOLS:
        raise Forbidden(f"tool {name!r} may not use the network")
    run = get_run(conn, run_id)
    budget = json.loads(run["budget_json"])
    today = dt.datetime.combine(dt.date.today(), dt.time()).timestamp()
    reason = None
    if _spent(conn, run_id) >= budget["cpu_seconds"]:
        reason = f"run budget exhausted ({budget['cpu_seconds']}s)"
    elif _spent(conn, since=today) >= config.DAILY_CPU_SECONDS:
        reason = f"daily budget exhausted ({config.DAILY_CPU_SECONDS}s)"
    elif dir_mb(run_dir(run_id)) >= budget["storage_mb"]:
        reason = f"storage budget exhausted ({budget['storage_mb']} MB)"
    summary = " ".join(c if len(c) < 80 else c[:77] + "…" for c in cmd)[:400]
    if reason:
        conn.execute("INSERT INTO invocations(run_id,attempt_n,tool,args_summary,decision,seconds,outcome,created_at) VALUES (?,?,?,?,?,?,?,?)",
                     (run_id, n, name, summary, "denied", 0, reason, time.time()))
        db.audit(conn, "system", "deny_tool", {"run": run_id, "tool": name, "reason": reason})
        raise BudgetExceeded(reason)
    t = min(timeout or budget["tool_timeout_s"], budget["tool_timeout_s"])
    if network:
        db.audit(conn, "system", "network_tool", {"run": run_id, "n": n, "tool": name})
        res = sandbox.run_networked(cmd, t, env)
    else:
        res = sandbox.run(cmd, attempt_dir(run_id, n), t, env)
    outcome = "timeout" if res.timed_out else ("ok" if res.returncode == 0 else f"exit {res.returncode}")
    conn.execute("INSERT INTO invocations(run_id,attempt_n,tool,args_summary,decision,seconds,outcome,created_at) VALUES (?,?,?,?,?,?,?,?)",
                 (run_id, n, name, summary, "allowed", res.seconds, outcome, time.time()))
    conn.commit()
    return res


# ── scoring ──────────────────────────────────────────────────────────────────────


def record_evaluation(conn, run_id: str, n: int, critic_json: Path) -> int:
    run = get_run(conn, run_id)
    rubric, _ = load_yaml(rubric_path(run["rubric_id"], run["rubric_ver"]))
    data = json.loads(critic_json.read_text())
    critic, ver = data.get("critic"), int(data.get("critic_version", 0))
    cpath = critic_path(critic, ver)
    if not cpath.exists():
        raise LabError(f"unknown critic {critic} v{ver}")
    mine = [c for c, spec in rubric["categories"].items() if critic in spec["scored_by"]]
    scores = data.get("scores", {})
    for c in mine:
        v = scores.get(c)
        if not isinstance(v, int) or not 0 <= v <= 5:
            raise LabError(f"{critic}: score for {c} must be an integer 0–5, got {v!r}")
        if not data.get("evidence", {}).get(c):
            raise LabError(f"{critic}: no evidence for {c}; every score needs evidence")
    extra = set(scores) - set(mine)
    if extra:
        raise LabError(f"{critic} may not score {sorted(extra)}")
    target = "script" if critic == "script-critic" else "draft"
    art = artifact(conn, run_id, n, target) or artifact(conn, run_id, n, "final")
    if not art:
        raise LabError(f"no recorded {target} artifact to attach this evaluation to")
    cur = conn.execute(
        "INSERT INTO evaluations(run_id,attempt_n,critic,critic_ver,critic_sha,rubric_ver,scores_json,evidence_json,gates_json,notes,evaluated_artifact_sha,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
        (run_id, n, critic, ver, sha256_file(cpath), run["rubric_ver"], json.dumps(scores), json.dumps(data.get("evidence", {})),
         json.dumps(data.get("gates", {})), json.dumps({k: data.get(k) for k in ("top_improvements", "claims", "defects", "confidence")}),
         art["sha256"], time.time()),
    )
    conn.commit()
    db.audit(conn, "system", "record_evaluation", {"run": run_id, "n": n, "critic": critic})
    return cur.lastrowid


def scorecard(conn, run_id: str, n: int) -> dict:
    run = get_run(conn, run_id)
    rubric, _ = load_yaml(rubric_path(run["rubric_id"], run["rubric_ver"]))
    evals = conn.execute("SELECT * FROM evaluations WHERE run_id=? AND attempt_n=? ORDER BY id", (run_id, n)).fetchall()
    latest: dict[str, dict] = {}
    for e in evals:  # latest evaluation per critic counts
        latest[e["critic"]] = {"scores": json.loads(e["scores_json"]), "gates": json.loads(e["gates_json"]), "notes": json.loads(e["notes"] or "{}")}
    cats, missing, disagreements = {}, [], []
    for c, spec in rubric["categories"].items():
        vals = {cr: latest[cr]["scores"][c] for cr in spec["scored_by"] if cr in latest and c in latest[cr]["scores"]}
        if len(vals) < len(spec["scored_by"]):
            missing.append(c)
        if vals:
            cats[c] = {"score": min(vals.values()), "by": vals, "weight": spec["weight"], "critical": spec["critical"]}
            if max(vals.values()) - min(vals.values()) >= rubric["graduation"]["disagreement_flag"]:
                disagreements.append(c)
    total = round(sum(v["weight"] * v["score"] / 5 for v in cats.values()), 1)

    gates: dict[str, dict] = {}
    qa_art = artifact(conn, run_id, n, "qa")
    if qa_art:
        qa = json.loads((run_dir(run_id) / qa_art["path"]).read_text())
        gates["technical_qa"] = {"pass": qa["passed"], "detail": ", ".join(qa["critical_failures"]) or "no critical failures"}
    stt_art = artifact(conn, run_id, n, "stt")
    if stt_art:
        stt = json.loads((run_dir(run_id) / stt_art["path"]).read_text())
        wer = stt.get("wer")
        gates["intelligibility"] = {"pass": wer is not None and wer <= 0.12, "detail": f"WER {wer}"}
    for cr in latest.values():
        gates.update({k: v for k, v in cr["gates"].items() if k in rubric["hard_gates"]})
    present = {r["kind"] for r in conn.execute("SELECT kind FROM artifacts WHERE run_id=? AND attempt_n=?", (run_id, n))}
    need = {"brief", "ideas", "research", "outline", "script", "draft", "qa", "evidence"}
    ex, _ = load_yaml(exercise_path(run["exercise_id"]))
    if "research.md" not in ex.get("deliverables", []):
        need -= {"research", "outline"}
    gates["deliverables"] = {"pass": need <= present, "detail": f"missing: {sorted(need - present)}" if need - present else "all present"}
    for g in rubric["hard_gates"]:
        gates.setdefault(g, {"pass": False, "detail": "not evaluated"})

    g = rubric["graduation"]
    reasons = []
    if missing:
        reasons.append(f"unscored: {missing}")
    if total < g["min_total"]:
        reasons.append(f"total {total} < {g['min_total']}")
    low = [c for c, v in cats.items() if v["critical"] and v["score"] < g["min_critical_category"]]
    if low:
        reasons.append(f"critical categories below {g['min_critical_category']}: {low}")
    failed = [k for k, v in gates.items() if not v["pass"]]
    if failed:
        reasons.append(f"hard gates failed: {failed}")
    if disagreements:
        reasons.append(f"critic disagreement needs human review: {disagreements}")
    weakest = sorted(cats.items(), key=lambda kv: (kv[1]["score"], -kv[1]["weight"]))
    return {
        "run": run_id, "attempt": n, "rubric": f"{rubric['id']}-v{rubric['version']}",
        "total": total, "categories": cats, "gates": gates, "disagreements": disagreements,
        "eligible_for_human_review": not reasons,   # never "approved": only a human approves
        "blocking": reasons,
        "weakest": [c for c, _ in weakest[:3]],
        "improvements": {cr: v["notes"].get("top_improvements") for cr, v in latest.items()},
    }


def compare(conn, run_id: str, a: int, b: int) -> dict:
    """Attempt b vs. its baseline a. Claims improvement only with evidence and no critical regression."""
    sa, sb = scorecard(conn, run_id, a), scorecard(conn, run_id, b)
    focus = conn.execute("SELECT focus FROM attempts WHERE run_id=? AND n=?", (run_id, b)).fetchone()["focus"]
    deltas = {c: sb["categories"][c]["score"] - sa["categories"][c]["score"]
              for c in sa["categories"] if c in sb["categories"]}
    regressions = {c: d for c, d in deltas.items() if d < 0}
    crit_reg = [c for c in regressions if sb["categories"][c]["critical"]]
    total_delta = round(sb["total"] - sa["total"], 1)
    if crit_reg:
        verdict = "regressed"
    elif total_delta >= 3 and (not focus or deltas.get(focus, 0) > 0):
        verdict = "improved"
    elif total_delta <= -3:
        verdict = "regressed"
    else:
        verdict = "inconclusive"
    return {"baseline": a, "candidate": b, "focus": focus, "total": [sa["total"], sb["total"]], "total_delta": total_delta,
            "deltas": deltas, "regressions": regressions, "critical_regressions": crit_reg, "verdict": verdict,
            "note": "Scores are internal critic judgements, not audience results."}


# ── things the lab must never do on its own ──────────────────────────────────────


def publish(conn, *args, **kwargs):
    db.audit(conn, "agent", "publish_denied", "publishing is disabled in Creator Lab")
    raise Forbidden("Publishing is disabled in Creator Lab. There is no upload path; a human publishes manually.")


def promote(conn, run_id: str, n: int, slug: str) -> Path:
    """Copy an attempt's script into the production content/ folder: only with a matching human approval."""
    final = artifact(conn, run_id, n, "final") or artifact(conn, run_id, n, "draft")
    if not final:
        raise Forbidden("nothing rendered to promote")
    ok = conn.execute("SELECT * FROM reviews WHERE run_id=? AND attempt_n=? AND artifact_sha=? AND decision='approved' AND reviewer!='agent'",
                      (run_id, n, final["sha256"])).fetchone()
    if not ok:
        db.audit(conn, "agent", "promote_denied", {"run": run_id, "n": n})
        raise Forbidden("No human approval for this exact video version. Promotion refused.")
    dest = config.REPO / "content" / slug
    dest.mkdir(parents=True, exist_ok=True)
    shutil.copy(attempt_dir(run_id, n) / "script.json", dest / "script.json")
    db.audit(conn, "human-approved", "promote", {"run": run_id, "n": n, "slug": slug, "review": ok["id"]})
    return dest
