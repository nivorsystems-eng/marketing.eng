"""The craft library. Techniques start provisional and are validated only by evidence across runs."""
from __future__ import annotations

import json
import time

import yaml

from . import core, db

MIN_SUPPORTING_RUNS = 2  # improvement on the technique's skill in >= 2 different runs


def add(conn, spec: dict) -> str:
    for k in ("id", "skill", "context", "problem", "change"):
        if not spec.get(k):
            raise core.LabError(f"technique needs {k}")
    ev = spec.get("evidence", [])
    now = time.time()
    conn.execute("INSERT INTO techniques VALUES (?,?,?,?,?,?,?,?,?,?)",
                 (spec["id"], spec["skill"], spec["context"], spec["problem"], spec["change"], json.dumps(ev),
                  "provisional", spec.get("limitations"), now, now))
    db.audit(conn, "agent", "technique_add", spec["id"])
    return spec["id"]


def validate(conn, tid: str) -> str:
    t = conn.execute("SELECT * FROM techniques WHERE id=?", (tid,)).fetchone()
    if not t:
        raise core.LabError(f"no technique {tid}")
    runs = set()
    for e in json.loads(t["evidence_json"]):
        cmp = core.compare(conn, e["run"], e["before"], e["after"])
        if cmp["verdict"] == "improved" and cmp["deltas"].get(t["skill"], 0) > 0:
            runs.add(e["run"])
    status = "validated" if len(runs) >= MIN_SUPPORTING_RUNS else "provisional"
    conn.execute("UPDATE techniques SET status=?, updated_at=? WHERE id=?", (status, time.time(), tid))
    db.audit(conn, "system", "technique_validate", {"id": tid, "status": status, "supporting_runs": sorted(runs)})
    return status


def cli(conn, a) -> None:
    if a.action == "add":
        print(add(conn, yaml.safe_load(open(a.file))))
    elif a.action == "validate":
        print(validate(conn, a.id))
    else:
        for t in conn.execute("SELECT * FROM techniques ORDER BY skill, id"):
            print(f"[{t['status']:11s}] {t['skill']:18s} {t['id']}: {t['change']}")
