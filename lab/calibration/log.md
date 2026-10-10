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
