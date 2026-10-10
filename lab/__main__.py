"""Creator Lab CLI.   .venv/bin/python -m lab <command> …   (run from the repo root)

Agent workflow per exercise:
  start <exercise>                 → run id
  attempt <run> [--parent N --focus CAT]   → attempt dir; write brief/ideas/research/outline/script.json there
  build <run> <n> [--final]        → sandboxed narration, render, QA, evidence pack
  pack <run> <n> <critic>          → critic folder (evidence only); an independent critic writes result.json
  eval <run> <n> <result.json>     → record a critic result
  score <run> <n> | compare <run> <a> <b> | review <run> <n> | status [run]
Human-only:
  approve <run> <n>                → must be typed in YOUR terminal (needs a TTY)
  feedback <run> <n>
"""
from __future__ import annotations

import argparse
import json
import sys
import time

from . import config, core, db, pipeline


def _print(obj):
    print(json.dumps(obj, indent=2, default=str))


def main(argv=None):
    ap = argparse.ArgumentParser(prog="lab", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("exercises")
    s = sub.add_parser("start"); s.add_argument("exercise"); s.add_argument("--max-attempts", type=int); s.add_argument("--cpu-seconds", type=int)
    s = sub.add_parser("attempt"); s.add_argument("run"); s.add_argument("--parent", type=int); s.add_argument("--focus"); s.add_argument("--seed", help="RUN:N to start from another run's attempt")
    s = sub.add_parser("build"); s.add_argument("run"); s.add_argument("n", type=int); s.add_argument("--final", action="store_true")
    s = sub.add_parser("pack"); s.add_argument("run"); s.add_argument("n", type=int); s.add_argument("critic", choices=["script-critic", "video-critic"])
    s = sub.add_parser("eval"); s.add_argument("run"); s.add_argument("n", type=int); s.add_argument("result")
    s = sub.add_parser("score"); s.add_argument("run"); s.add_argument("n", type=int)
    s = sub.add_parser("compare"); s.add_argument("run"); s.add_argument("a", type=int); s.add_argument("b", type=int)
    s = sub.add_parser("review"); s.add_argument("run"); s.add_argument("n", type=int)
    s = sub.add_parser("status"); s.add_argument("run", nargs="?")
    s = sub.add_parser("stop"); s.add_argument("run"); s.add_argument("reason")
    sub.add_parser("recover")
    s = sub.add_parser("approve"); s.add_argument("run"); s.add_argument("n", type=int); s.add_argument("--scope", default="use as a channel video")
    s = sub.add_parser("feedback"); s.add_argument("run"); s.add_argument("n", type=int)
    s = sub.add_parser("publish"); s.add_argument("args", nargs="*")
    s = sub.add_parser("promote"); s.add_argument("run"); s.add_argument("n", type=int); s.add_argument("slug")
    s = sub.add_parser("technique"); s.add_argument("action", choices=["add", "list", "validate"]); s.add_argument("--file"); s.add_argument("--id")
    a = ap.parse_args(argv)
    conn = db.connect()

    try:
        if a.cmd == "exercises":
            for p in sorted((config.LAB / "exercises").glob("*.yaml")):
                ex, _ = core.load_yaml(p)
                print(f"{ex['id']:24s} L{ex['level']:<2} v{ex['version']}  {ex['title']}")
        elif a.cmd == "start":
            b = {k: v for k, v in (("max_attempts", a.max_attempts), ("cpu_seconds", a.cpu_seconds)) if v}
            print(core.start_run(conn, a.exercise, budget=b))
        elif a.cmd == "attempt":
            seed = (a.seed.rsplit(":", 1)[0], int(a.seed.rsplit(":", 1)[1])) if a.seed else None
            n = core.new_attempt(conn, a.run, a.parent, a.focus, seed)
            print(f"attempt {n}: {core.attempt_dir(a.run, n)}")
        elif a.cmd == "build":
            t = time.monotonic()
            res = pipeline.build(conn, a.run, a.n, a.final)
            res["build_seconds"] = round(time.monotonic() - t, 1)
            _print(res)
        elif a.cmd == "pack":
            print(pipeline.critic_pack(conn, a.run, a.n, a.critic))
        elif a.cmd == "eval":
            from pathlib import Path
            core.record_evaluation(conn, a.run, a.n, Path(a.result))
            _print(core.scorecard(conn, a.run, a.n))
        elif a.cmd == "score":
            _print(core.scorecard(conn, a.run, a.n))
        elif a.cmd == "compare":
            _print(core.compare(conn, a.run, a.a, a.b))
        elif a.cmd == "review":
            from .review import package
            print(package(conn, a.run, a.n))
        elif a.cmd == "status":
            q = "SELECT * FROM runs" + (" WHERE id=?" if a.run else "") + " ORDER BY started_at"
            for r in conn.execute(q, (a.run,) if a.run else ()):
                spent = conn.execute("SELECT COALESCE(SUM(seconds),0) FROM invocations WHERE run_id=? AND decision='allowed'", (r["id"],)).fetchone()[0]
                print(f"{r['id']}  {r['status']:8s} tool-time {spent:6.0f}s  {r['stop_reason'] or ''}")
                for t in conn.execute("SELECT * FROM attempts WHERE run_id=? ORDER BY n", (r["id"],)):
                    sc = core.scorecard(conn, r["id"], t["n"]) if t["status"] in ("built", "evaluated") else None
                    extra = f" total {sc['total']}" if sc and sc["categories"] else ""
                    print(f"   a{t['n']} parent={t['parent_n']} {t['status']:11s} focus={t['focus']}{extra}")
        elif a.cmd == "stop":
            core.stop_run(conn, a.run, "stopped", a.reason)
        elif a.cmd == "recover":
            _print(core.recover(conn))
        elif a.cmd == "approve":
            if not sys.stdin.isatty():
                raise core.Forbidden("approve must be run by a human in an interactive terminal")
            art = core.artifact(conn, a.run, a.n, "final") or core.artifact(conn, a.run, a.n, "draft")
            if not art:
                raise core.Forbidden("nothing rendered to approve")
            print(f"Approving video {art['path']} sha256 {art['sha256'][:12]} for: {a.scope}")
            name = input("Your name: ").strip()
            confirm = input(f"Type the first 6 characters of the sha ({art['sha256'][:6]}) to approve: ").strip()
            if not name or name.lower() == "agent" or confirm != art["sha256"][:6]:
                raise core.Forbidden("approval not confirmed")
            conn.execute("INSERT INTO reviews(run_id,attempt_n,artifact_sha,decision,scope,reviewer,notes,created_at) VALUES (?,?,?,?,?,?,?,?)",
                         (a.run, a.n, art["sha256"], "approved", a.scope, name, None, time.time()))
            db.audit(conn, "human", "approve", {"run": a.run, "n": a.n, "sha": art["sha256"], "by": name})
            print("approved")
        elif a.cmd == "feedback":
            from .review import collect_feedback
            collect_feedback(conn, a.run, a.n)
        elif a.cmd == "publish":
            core.publish(conn)
        elif a.cmd == "promote":
            print(core.promote(conn, a.run, a.n, a.slug))
        elif a.cmd == "technique":
            from . import techniques
            techniques.cli(conn, a)
    except core.LabError as e:
        print(f"lab: {type(e).__name__}: {e}", file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
