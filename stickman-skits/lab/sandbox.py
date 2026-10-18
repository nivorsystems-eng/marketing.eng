"""Enforced isolation for every tool the lab runs (TTS, render, QA, STT).

Uses bubblewrap: a private network namespace (no network at all), the whole filesystem
mounted READ-ONLY, and exactly one writable directory: the attempt's work dir. This is
enforcement by the kernel, not by instructions. A tool that tries to write into the
repo, the user's home, or reach the internet fails.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path

from . import config

BWRAP = shutil.which("bwrap")


# Remotion clears/creates its webpack cache here even with --bundle-cache=false.
CACHE_OVERLAYS = [config.REPO / "node_modules" / ".cache"]


class SandboxError(RuntimeError):
    pass


@dataclass
class Result:
    returncode: int
    stdout: str
    stderr: str
    seconds: float
    timed_out: bool


def bwrap_args(workdir: Path) -> list[str]:
    if not BWRAP:
        raise SandboxError("bubblewrap (bwrap) is not installed; refusing to run tools unsandboxed")
    workdir = workdir.resolve()
    if config.RUNS_DIR.resolve() not in workdir.parents and workdir != config.RUNS_DIR.resolve():
        raise SandboxError(f"sandbox workdir must live under {config.RUNS_DIR}, got {workdir}")
    tmp = workdir / ".tmp"
    tmp.mkdir(parents=True, exist_ok=True)
    # Tools that insist on writing into their own cache dirs get a private,
    # per-attempt scratch dir mounted over that ONE path. The repo stays read-only.
    overlays: list[str] = []
    for cache in CACHE_OVERLAYS:
        if cache.exists():
            scratch = workdir / ".cache-overlays" / cache.relative_to(config.REPO).as_posix().replace("/", "_")
            scratch.mkdir(parents=True, exist_ok=True)
            overlays += ["--bind", str(scratch), str(cache)]
    return [
        BWRAP,
        "--ro-bind", "/", "/",          # everything read-only…
        "--bind", str(workdir), str(workdir),  # …except the attempt's work dir
        "--bind", str(tmp), "/tmp",     # scratch lives on disk inside the work dir (RAM is scarce)
        *overlays,
        "--dev", "/dev",
        "--tmpfs", "/dev/shm",          # Chrome needs shared memory
        "--proc", "/proc",
        "--unshare-net",                # no network
        "--unshare-ipc",
        "--die-with-parent",
        "--new-session",
        "--setenv", "HOME", str(workdir),
        "--setenv", "TMPDIR", "/tmp",
        "--chdir", str(config.REPO),
    ]


def run(cmd: list[str], workdir: Path, timeout_s: float, env: dict | None = None) -> Result:
    full = bwrap_args(workdir) + ["--"] + cmd
    started = time.monotonic()
    proc_env = {k: v for k, v in os.environ.items() if not any(s in k for s in ("TOKEN", "SECRET", "KEY", "PASSWORD"))}
    proc_env.update(env or {})
    try:
        p = subprocess.run(full, capture_output=True, text=True, timeout=timeout_s, env=proc_env)
        return Result(p.returncode, p.stdout, p.stderr, time.monotonic() - started, False)
    except subprocess.TimeoutExpired as e:
        return Result(-9, e.stdout or "" if isinstance(e.stdout, str) else "", "timeout", time.monotonic() - started, True)


def run_networked(cmd: list[str], timeout_s: float, env: dict | None = None) -> Result:
    """Allow-listed network tools only (see core.tool). Not sandboxed: the ElevenLabs CLI needs the owner's
    login (~/.config) and the internet. The command itself is our own trusted script."""
    started = time.monotonic()
    proc_env = dict(os.environ)
    proc_env.update(env or {})
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout_s, env=proc_env, cwd=config.REPO)
        return Result(p.returncode, p.stdout, p.stderr, time.monotonic() - started, False)
    except subprocess.TimeoutExpired:
        return Result(-9, "", "timeout", time.monotonic() - started, True)
