"""Narration loudness normalisation (scripts/tts.py), which QA found missing."""
import sys

import numpy as np
import pyloudnorm as pyln
import pytest

from lab import config

sys.path.insert(0, str(config.REPO / "scripts"))
import tts  # noqa: E402


@pytest.mark.parametrize("amp", [0.01, 0.1, 0.95])
def test_any_input_level_lands_on_target_without_clipping(amp):
    sr = 24000
    t = np.arange(sr * 4) / sr
    x = (amp * np.sin(2 * np.pi * 180 * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 2 * t))).astype(np.float32)
    y = tts.normalize_loudness(x, sr)
    assert pyln.Meter(sr).integrated_loudness(y.astype(float)) == pytest.approx(tts.NARRATION_LUFS, abs=0.6)
    assert np.abs(y).max() <= tts.PEAK_CEILING + 1e-6
