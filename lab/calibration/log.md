# Evaluator calibration log

## 2026-10-10: critic test-retest on an identical script (run 20261010-020229-ex001-peak-end)
Attempts 1 and 2 had **word-for-word identical narration** (attempt 2 changed visuals only), yet two fresh
script-critic instances scored them:

| Category | a1 | a2 |
|---|---|---|
| hook | 4 | 4 |
| accuracy | 3 | 3 |
| clarity | **4** | **3** |
| structure | 4 | 4 |
| efficiency | 4 | 4 |

Video critics on the same video-defect classes: identical (3/2/3/3 both times), even though the visuals changed.

**Finding:** single-critic scores carry roughly **±1 point** of run-to-run noise. A 1-point change (≈3 weighted
points on a critical 15-weight category) is within noise. `compare` currently reports "regressed" for a2 on
clarity; that verdict reflects noise, not a real change.

**Proposed rubric v2 (needs owner approval; the evaluator may not change its own rubric):**
- Run each critic **twice** per attempt and use the **median** (or lower of two) per category.
- `compare` should only claim improved/regressed on a category when the change is ≥ 2 points, or ≥ 1 point
  confirmed by both critic runs.
- Add human ratings (`lab feedback`) to this log as the ground truth to calibrate against.

## 2026-10-10: evidence gap, the critic could not see animation
The video critic samples stills at beat mid/end. After adding motion FX (spark bursts, bounce landings,
highlighter swipes, eraser wipes, ink boil), scores for hook/visual/retention stayed at 3/3/3, and the critic's
evidence never mentioned any of the motion. Transient effects (~0.5 s) fall between sampled frames.
**Change (evidence only, rubric unchanged):** from run 3 attempt 2, packs include `frames/motion_*.png`:
6 frames across each visual's first 1.6 s. Scores before/after this change are not strictly comparable.
