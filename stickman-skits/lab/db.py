"""SQLite persistence for Creator Lab. Media stays on disk; the DB holds metadata, lineage and evidence."""
from __future__ import annotations

import json
import sqlite3
import time
from pathlib import Path

from . import config

SCHEMA = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS runs (
  id            TEXT PRIMARY KEY,
  exercise_id   TEXT NOT NULL,
  exercise_ver  INTEGER NOT NULL,
  exercise_sha  TEXT NOT NULL,
  rubric_id     TEXT NOT NULL,
  rubric_ver    INTEGER NOT NULL,
  rubric_sha    TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('active','passed','stopped','failed')),
  budget_json   TEXT NOT NULL,
  started_at    REAL NOT NULL,
  ended_at      REAL,
  stop_reason   TEXT
);

CREATE TABLE IF NOT EXISTS attempts (
  run_id        TEXT NOT NULL REFERENCES runs(id),
  n             INTEGER NOT NULL,
  parent_n      INTEGER,
  status        TEXT NOT NULL CHECK (status IN ('drafting','building','built','evaluated','interrupted','failed')),
  focus         TEXT,             -- the weakness this revision targets (null for the baseline)
  created_at    REAL NOT NULL,
  updated_at    REAL NOT NULL,
  PRIMARY KEY (run_id, n),
  FOREIGN KEY (run_id, parent_n) REFERENCES attempts(run_id, n)
);

CREATE TABLE IF NOT EXISTS artifacts (
  run_id        TEXT NOT NULL,
  attempt_n     INTEGER NOT NULL,
  kind          TEXT NOT NULL,    -- brief, ideas, research, outline, script, voice, timeline, animatic, draft, final, qa, evidence, stt, critique…
  path          TEXT NOT NULL,    -- relative to the run dir
  sha256        TEXT NOT NULL,
  bytes         INTEGER NOT NULL,
  provenance    TEXT NOT NULL,    -- who/what produced it (agent, tool name + version)
  created_at    REAL NOT NULL,
  PRIMARY KEY (run_id, attempt_n, kind, path),
  FOREIGN KEY (run_id, attempt_n) REFERENCES attempts(run_id, n)
);

CREATE TABLE IF NOT EXISTS evaluations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id        TEXT NOT NULL,
  attempt_n     INTEGER NOT NULL,
  critic        TEXT NOT NULL,    -- e.g. script-critic, video-critic, qa (deterministic)
  critic_ver    INTEGER NOT NULL,
  critic_sha    TEXT NOT NULL,
  rubric_ver    INTEGER NOT NULL,
  scores_json   TEXT NOT NULL,    -- {category: 0..5}
  evidence_json TEXT NOT NULL,    -- {category: [evidence strings with timestamps/frames]}
  gates_json    TEXT NOT NULL,    -- {gate: {"pass": bool, "detail": str}}
  notes         TEXT,
  evaluated_artifact_sha TEXT NOT NULL,  -- exact artifact version assessed
  created_at    REAL NOT NULL,
  FOREIGN KEY (run_id, attempt_n) REFERENCES attempts(run_id, n)
);

CREATE TABLE IF NOT EXISTS invocations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id        TEXT,
  attempt_n     INTEGER,
  tool          TEXT NOT NULL,
  args_summary  TEXT NOT NULL,
  decision      TEXT NOT NULL CHECK (decision IN ('allowed','denied')),
  seconds       REAL NOT NULL DEFAULT 0,
  outcome       TEXT NOT NULL,
  created_at    REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS techniques (
  id            TEXT PRIMARY KEY,
  skill         TEXT NOT NULL,
  context       TEXT NOT NULL,
  problem       TEXT NOT NULL,
  change        TEXT NOT NULL,
  evidence_json TEXT NOT NULL,    -- [{run, before_n, after_n, deltas}]
  status        TEXT NOT NULL CHECK (status IN ('provisional','validated','rejected')),
  limitations   TEXT,
  created_at    REAL NOT NULL,
  updated_at    REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id        TEXT NOT NULL,
  attempt_n     INTEGER NOT NULL,
  artifact_sha  TEXT NOT NULL,    -- approval is bound to this exact video
  decision      TEXT NOT NULL CHECK (decision IN ('approved','rejected','changes_requested')),
  scope         TEXT NOT NULL,    -- what is permitted, e.g. "use as channel video"
  reviewer      TEXT NOT NULL,
  notes         TEXT,
  created_at    REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS feedback (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  run_id        TEXT NOT NULL,
  attempt_n     INTEGER NOT NULL,
  rating_json   TEXT NOT NULL,    -- human scores per category (kept separate from automated scores)
  strongest     TEXT,
  weakest       TEXT,
  requests      TEXT,
  created_at    REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_log (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  at            REAL NOT NULL,
  actor         TEXT NOT NULL,    -- agent | human | system
  action        TEXT NOT NULL,
  detail        TEXT NOT NULL
);
"""


def connect(path: Path | None = None) -> sqlite3.Connection:
    p = path or config.DB_PATH
    p.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(p)
    conn.row_factory = sqlite3.Row
    conn.executescript(SCHEMA)
    return conn


def audit(conn: sqlite3.Connection, actor: str, action: str, detail: dict | str) -> None:
    conn.execute(
        "INSERT INTO audit_log(at, actor, action, detail) VALUES (?,?,?,?)",
        (time.time(), actor, action, detail if isinstance(detail, str) else json.dumps(detail)),
    )
    conn.commit()
