# Creator Lab

A sandboxed training ground where the agent (Claude Code) practises making ~1-minute psychology
whiteboard explainers, gets scored by **independent** critics, and revises its weakest skill.
Spec: `docs/creator-lab-spec/` (ChatGPT plan; target format changed to explainers by the owner).
Recon: `CREATOR_LAB_RECONNAISSANCE.md`.

## Loop
```
.venv/bin/python -m lab start ex001-peak-end              # run id
.venv/bin/python -m lab attempt <run>                     # a1/: write brief, ideas, research, outline, script.json
.venv/bin/python -m lab build <run> 1                     # sandboxed: Kokoro TTS → bundle → half-scale render → QA → evidence
.venv/bin/python -m lab pack <run> 1 script-critic        # evidence-only folder; a FRESH sub-agent critic writes result.json
.venv/bin/python -m lab pack <run> 1 video-critic
.venv/bin/python -m lab eval <run> 1 <…/result.json>      # per critic → scorecard
.venv/bin/python -m lab attempt <run> --parent 1 --focus hook   # revise ONE weakness
.venv/bin/python -m lab compare <run> 1 2                 # improved / regressed / inconclusive
.venv/bin/python -m lab review <run> 2                    # human review package
```
Owner only (needs your terminal): `approve`, `feedback`. `publish` always refuses; `promote` needs your approval.

## Guarantees (tested: `.venv/bin/python -m pytest`, plus `-m e2e` for a real render)
- Tools run under **bubblewrap**: no network, filesystem read-only except the attempt folder, secrets stripped.
- Budgets (tool time per run/day, storage, attempts, per-call timeout) are enforced and logged; a run can't loosen them.
- Artifacts are checksummed and immutable; revisions never touch their parent.
- Scores: lower critic wins on shared categories; ≥2-point disagreements need a human; hard gates are separate.
- The lab never marks anything "approved".

## Honest limits
- Critics are AI sub-agents. They see frames, timings and transcripts but **can't hear** the audio or feel timing at speed. Your review is the real calibration.
- Reference channels are studied from public info and your notes, not by downloading their videos.
- Internal scores ≠ audience results. Real analytics come later (Tier C).


## Production playbook (owner's Whiteboard Content Producer docs, adopted 2026-10-10)
Before writing an attempt's outline:
0. Roles (owner rule, 2026-10-10): the **video engineer** (Claude Code) makes every video. The **critics** only critique it
   (`result.json`, never scripts or code). The engineer reads both critics' improvements, maps each one to a change in
   outline.md, and builds the next attempt. Visual language: `references/style-guide.md` (critics get it as `style_guide.md`).
   Channel format = 9:16 vertical: exercise `format: WhiteboardVertical`. In vertical there is no thumbnail shelf; build up with multi-icon visuals and `keep`.
1. Topic: pick from `references/idea-bank.yaml` (prefer grade strong/moderate; pop-labels must be named honestly).
2. Hook: a specific behavioural contradiction, second person, payoff promised in the order delivered.
3. Anchor doodle: choose ONE from `references/doodle-bank.yaml` that appears early and returns changed at the end.
4. Storyboard ≤15 spoken words per beat; mark each beat's power word (= visual cue); plan one breathing pause.
5. Phases: group beats into 2–3 board phases. Beat `stay: true` keeps the visual on the left shelf (max 3 thumbnails); `wipe: true` starts a new phase (retention-rules R7/R11).
6. Ending: answer + one action + share/comment line (relatable→share format).
Gates still win: accuracy, no stick figures, never publish, human approval.
Score: `lab score` = critics' 0–5 rubric scaled to /100; graduation needs ≥85 with every critical category ≥4.
