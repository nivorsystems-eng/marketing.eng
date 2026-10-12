"""Paths and limits. The lab only ever writes under RUNS_DIR (enforced by the sandbox for tools)."""
from __future__ import annotations

from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
LAB = REPO / "lab"
RUNS_DIR = LAB / "runs"
DB_PATH = LAB / "lab.db"
CACHE = LAB / ".cache"  # whisper model etc. (read-only inside the sandbox)
VENV_PY = REPO / ".venv" / "bin" / "python"

# Default per-run budgets (a run may be started with tighter limits, never looser than DAILY).
DEFAULT_BUDGET = {
    "cpu_seconds": 3600,       # wall-clock seconds of sandboxed tool time per run
    "max_attempts": 6,         # baseline + 5 revisions (spec: max five revision cycles)
    "storage_mb": 1500,
    "tool_timeout_s": 1800,    # any single tool call
}
DAILY_CPU_SECONDS = 4 * 3600

# Tools allowed to reach the network (run outside the sandbox, audited). Paid: ElevenLabs narration.
NETWORK_TOOLS = {"tts-eleven"}
