# Creator Lab: Phase 0 Reconnaissance (2026-10-10)

Source spec: ChatGPT "Build coding agent training areas" (share link in `Youtube Training (1).pdf`):
Architecture Blueprint + Claude Code Implementation Specification + Reference-Driven Quality Parity
addendum + Final Quality and Training addendum. Saved copies: `docs/creator-lab-spec/` (to be added in Phase 1).

No code was changed in this phase. Commands used were read-only (plus one sandbox probe: `bwrap … true`).

## 1. Verified repository architecture

| Area | Verified fact |
|---|---|
| Repo | `~/stickman-skits`, **not a git repository** (no history, no CI) |
| Video engine | Remotion 4.0.522 + React 19.1, TypeScript 5.8; compositions in `src/Root.tsx` |
| Formats today | `Whiteboard` (main channel format: psychology explainer, marker writes on), `Explainer` (stickman narrator), `BananaSkit` (11 s stickman **comedy** example), `PoseSheet` |
| Character rig | `src/rig/`: joint-angle **pose library**, forward kinematics with auto-grounding, `poseAt` keyframes, walk cycle without foot-slide, easing presets incl. cartoony overshoot, 8 expressions, squash, hats |
| Staging | `src/components/`: `Stage` (backdrop, floor, camera pan/zoom/shake), `SpeechBubble` (typewriter), `ImpactText`, props |
| Voice | `scripts/tts.py`: **Kokoro-82M** (Apache-2.0, 7 voices, phoneme-exact word timing) + Piper fallback (3 voices), all local/CPU. Writes `voice.wav` + `timeline.json` |
| Sound | `scripts/sfx.py`: 14 synthesized SFX (no licensing); `scripts/lofi.py` music bed |
| Media tools | Remotion-bundled **ffmpeg/ffprobe 7.1** (`npx remotion ffmpeg`). No system ffmpeg |
| Content | `content/<slug>/script.json`; Reddit candidate finder (`scripts/find_posts.py`) |
| Outputs | `out/` (40 MB), 2 finished explainers + banana skit |
| Python | `.venv` (3.13): numpy, onnxruntime, piper-tts, kokoro-onnx |
| Tests / lint | **None** |

## 2. Reusable components
- The **stick-figure rig and comedy staging** is a working animation backend for physical comedy. The
  `BananaSkit` beat-sheet pattern (named frame constants) is already the structure the spec asks for.
- Kokoro TTS with exact word timings, giving narration-driven timing ("animation responds to voice").
- Synthesized SFX library, so there are no rights issues.
- Remotion `still` rendering for frame extraction, and the bundled ffprobe for technical QA.

## 3. Execution and permission boundaries (actual)
- Everything runs as user `rj2985728`, with full home access. There is no isolation today.
- **`bwrap` 0.11 works unprivileged with `--unshare-net`**, so a real enforced sandbox is possible: render
  and QA run with no network, with read-only access to the repo and write access only to the lab run dir.
- **No LLM API keys and no YouTube/publishing credentials exist on this machine.** Publishing is impossible
  today; the lab will add a hard block and tests anyway.
- 2 CPU cores, ~2.7 GB RAM (≈0.5 GB free). Render 1080p ≈ 15× realtime, so a 25 s Short ≈ 6 min;
  half-scale drafts ≈ 1.5 min.

## 4. Gaps vs. the specification
| Spec requirement | Status |
|---|---|
| Training runs / exercises / rubrics / attempt lineage | missing |
| Persistence (runs, attempts, evaluations, techniques) | missing. **Proposal: SQLite file + JSON artifacts** (no server; no second DB exists to reuse) |
| Vertical Shorts (1080×1920) | missing. Rig/Stage are 16:9; needs a vertical stage + camera |
| Storyboard → animatic before full render | missing (can be a low-res still-sequence render) |
| Character / Environment Bibles | missing (rig params exist; needs canonical specs + checks) |
| Comedy engine (context→expectation→setup→escalation→misdirection→payoff→reaction→aftermath) | missing |
| Technical QA (dims, fps, duration, black frames, silence, clipping, A/V length) | missing. Buildable with ffprobe/ffmpeg filters |
| Multi-pass critic (A–E) with evidence | missing |
| Sandbox, budgets, audit log, publish block | missing |
| Reference library + benchmarking | missing |
| Human review package + feedback | missing |
| Tests | none exist |

## 5. Hard truths that shape the design
1. **"The agent" is me (Claude Code) working in sessions.** There's no LLM API in this repo, so creative
   generation happens in-session. The **critic must be independent**: each evaluation pass runs as a
   **separate fresh sub-agent** that sees only the evidence (frames, contact sheets, timeline, script) and
   the versioned rubric, never my reasoning or my self-assessment. Deterministic QA runs as code.
2. **I can't hear audio or watch video at playback speed.** I evaluate visuals from extracted frames and
   contact sheets, and audio from deterministic measures (loudness, silence, clipping, A/V sync against the
   word timeline). Optional: **speech-to-text round-trip** (local Whisper) to measure narration intelligibility.
   Comedic delivery and "does it feel funny at speed" need **your** review. The spec already requires
   human calibration; this makes it essential.
3. **Reference channels:** I won't download or rip YouTube videos (rights/ToS; spec §Originality). The reference
   library is built from public metadata (timestamped) plus documented, timestamped craft observations, and
   **your notes** on specific videos. That's weaker evidence than frame analysis; the report marks it as such.
4. **Quality parity with million-subscriber channels is a long-term target**, not something one session
   reaches. The lab measures the gap honestly per category and stops at the configured retry/budget limits.
5. Style: plain stick figures are generic, but **Alan Becker's identity (stick figures living on a computer
   desktop, colour-coded figures) must not be imitated.** Our characters and settings need their own design
   language (originality registry flags this).

## 6. Recommended architecture (grounded in this repo)
```
lab/                         # Creator Lab (new), isolated from content/ and public/content/
  lab.py                     # CLI controller: run, attempt, qa, critique-pack, compare, review, status
  db.py  schema.sql          # SQLite: runs, exercises, attempts, artifacts, evaluations, techniques, invocations, reviews
  sandbox.py                 # bwrap wrapper: no network, ro repo, rw run dir; budget + timeout enforcement
  qa.py                      # deterministic media checks via bundled ffprobe/ffmpeg
  frames.py                  # stills + contact sheets at beat timestamps (critic evidence)
  curriculum/levels.yaml     # 10-level curriculum, skill dependencies
  exercises/*.yaml           # versioned exercises (first: "the wholesome interruption")
  rubrics/*.yaml             # versioned rubric v1 (spec weights) + hard gates
  critics/*.md               # versioned critic prompts, passes A–E (separate sub-agent per pass)
  bibles/characters/*.yaml   # Character Bible (rig params, palette, expressions, voice, rules)
  references/catalog.yaml    # reference library (metadata + observations, provenance, fact vs. opinion)
  originality/registry.yaml
  runs/<run-id>/attempt-N/   # brief, ideas, beats, script, storyboard, animatic, render, qa, critiques, review/
src/lab/                     # Remotion side: vertical ShortStage, ScenePlayer that renders a scene JSON
```
- **Scene-spec driven:** an attempt's animation is a JSON scene plan (characters, poses/keyframes, camera,
  props, dialogue, SFX) rendered by one generic Remotion composition. Revisions then change data, not code,
  so lineage and diffs are clean and localized fixes don't re-render everything.
- Pipeline per attempt: brief → 5 premises → selection → comedy beat sheet → script → storyboard →
  **animatic (cheap stills render)** → critic pass B → animation → half-scale draft → QA → critics C/D/E →
  revise weakest → re-render → compare → record.

## 7. Proposed file changes
- New: `lab/`, `src/lab/`, `docs/creator-lab-spec/`, tests (`lab/tests/` with pytest).
- Edit: `src/Root.tsx` (register `LabShort` composition), `package.json` (scripts), `README.md` (lab section),
  `.gitignore` (`lab/runs/**/render*`).
- **`git init`** + initial commit of the current repo before any change (so the existing pipeline is protected).
- No changes to the Whiteboard pipeline.

## 8. External services, credentials, costs
- **None required.** All rendering, TTS, SFX and QA are local and free. Cost tracked = CPU time, storage, and
  sub-agent evaluation calls.
- Optional install (needs approval): `faster-whisper` (+ ~75–150 MB model) for the intelligibility check;
  `pytest` for the test suite.

## 9. Risks and mitigations
| Risk | Mitigation |
|---|---|
| Self-grading bias | separate fresh critic sub-agents, evidence-only inputs, deterministic QA, human calibration set |
| Can't judge audio or timing perceptually | QA metrics + STT round-trip + **mandatory human review** for graduation |
| Slow renders on 2 cores | animatic and half-scale drafts first; full 1080×1920 only for gated candidates |
| Low memory (OOM seen before) | one render at a time; `--concurrency=1` |
| Imitating reference creators | originality registry + style rules; references teach principles only |
| Format confusion with the main channel | lab is separate; nothing feeds `content/` without your approval |

## 10. Phased plan and acceptance criteria
| Phase | Delivers | Accept when |
|---|---|---|
| 1 Infra | git, SQLite schema, run/attempt lifecycle, bwrap sandbox, budgets, audit log, publish block | pytest: isolation (can't write outside run dir, no network), budget stop, lineage preserved, interrupted-run recovery, publish refused |
| 2 Pipeline + adapter | vertical `LabShort` scene player, first exercise end-to-end to a rendered draft | one 20–30 s vertical draft rendered from a scene plan; all stage artifacts versioned |
| 3 Evaluation | QA checks, frame/contact-sheet evidence, rubric v1, critic passes A–E | QA catches seeded defects; scorecard with evidence per category; hard gates separate |
| 4 Training loop | weakest-skill targeting, localized revision, attempt comparison, provisional techniques | attempt 2 vs. 1 compared on same rubric, regressions checked, outcome recorded |
| 5 Review | review package + feedback capture; references catalog v1; originality registry | package complete; graduation blocked without your approval |

**Then training starts:** Level-graded exercises, beginning with "the wholesome interruption".
