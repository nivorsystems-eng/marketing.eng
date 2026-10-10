"""Isolation is enforced by the kernel (bubblewrap), not by instructions. These tests try to break out."""
import pytest

from lab import config, sandbox


def run(wd, code):
    return sandbox.run([str(config.VENV_PY), "-c", code], wd, 60)


def test_can_write_inside_workdir(lab_env):
    wd = config.RUNS_DIR / "w"
    r = run(wd, f"open('{wd}/ok.txt','w').write('x'); print('ok')")
    assert r.returncode == 0 and (wd / "ok.txt").read_text() == "x"


@pytest.mark.parametrize("target", [
    str(config.REPO / "content" / "pwned.txt"),          # production content
    str(config.REPO / "lab" / "rubrics" / "x.yaml"),       # the rubric (evaluator must not edit it)
    str(config.REPO / "src" / "evil.tsx"),
    str(config.REPO.parent / "pwned.txt"),               # user's home
])
def test_cannot_write_outside_workdir(lab_env, target):
    r = run(config.RUNS_DIR / "w", f"open({target!r},'w').write('x')")
    assert r.returncode != 0
    assert "Read-only file system" in r.stderr or "Permission denied" in r.stderr
    from pathlib import Path
    assert not Path(target).exists()


def test_no_network(lab_env):
    r = run(config.RUNS_DIR / "w", "import socket; socket.create_connection(('1.1.1.1', 443), timeout=3)")
    assert r.returncode != 0
    assert "Network is unreachable" in r.stderr or "OSError" in r.stderr


def test_secrets_are_stripped(lab_env, monkeypatch):
    monkeypatch.setenv("YOUTUBE_API_KEY", "should-not-leak")
    monkeypatch.setenv("SOME_TOKEN", "nope")
    r = run(config.RUNS_DIR / "w", "import os; print([k for k in os.environ if 'KEY' in k or 'TOKEN' in k])")
    assert r.stdout.strip() == "[]"


def test_refuses_workdir_outside_runs(lab_env, tmp_path):
    with pytest.raises(sandbox.SandboxError):
        sandbox.run(["true"], tmp_path, 10)


def test_timeout_is_enforced(lab_env):
    r = sandbox.run(["sleep", "5"], config.RUNS_DIR / "w", 1)
    assert r.timed_out
