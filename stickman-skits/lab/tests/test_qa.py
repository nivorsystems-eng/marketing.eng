"""QA must catch seeded defects and pass a clean video."""
from lab import config, qa
from lab.tests.conftest import synth_video

SPEC = qa.Spec(width=640, height=360, fps=30, min_s=8, max_s=20)


def failed(rep):
    return {c.name for c in rep.checks if not c.passed}


def test_clean_video_passes(lab_env):
    wd = config.RUNS_DIR / "qa"; wd.mkdir()
    rep = qa.analyze(synth_video(wd / "ok.mp4", seconds=10), wd, SPEC)
    assert not rep.critical_failures, failed(rep)
    assert {"no_black_frames", "no_clipping", "no_dead_air", "duration_in_range"}.isdisjoint(failed(rep))


def test_seeded_defects_are_caught(lab_env):
    wd = config.RUNS_DIR / "qa"; wd.mkdir()
    bad = synth_video(wd / "bad.mp4", seconds=12, black_at=4, silence_at=6, clip=True)
    f = failed(qa.analyze(bad, wd, SPEC))
    assert {"no_black_frames", "no_dead_air", "no_clipping"} <= f


def test_wrong_size_and_duration(lab_env):
    wd = config.RUNS_DIR / "qa"; wd.mkdir()
    rep = qa.analyze(synth_video(wd / "short.mp4", seconds=4, w=640, h=640), wd, SPEC)
    assert {"aspect_ratio", "duration_in_range"} <= failed(rep)


def test_frozen_picture_is_flagged(lab_env):
    wd = config.RUNS_DIR / "qa"; wd.mkdir()
    rep = qa.analyze(synth_video(wd / "frz.mp4", seconds=12, freeze_at=2), wd, SPEC)
    assert "no_long_freezes" in failed(rep)


def test_corrupt_file_is_a_critical_failure(lab_env):
    wd = config.RUNS_DIR / "qa"; wd.mkdir()
    (wd / "junk.mp4").write_bytes(b"not a video")
    rep = qa.analyze(wd / "junk.mp4", wd, SPEC)
    assert "readable" in {c.name for c in rep.critical_failures}
