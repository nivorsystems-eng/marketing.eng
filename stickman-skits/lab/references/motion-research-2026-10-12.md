# Motion research round, 2026-10-12 (no renders; owner: "take the best parts and apply them")

Goal: a Hormozi-style edit feel, top-tier Remotion motion quality, retention, and the critics' 100/100 posting bar.

## Sources read (cloned to scratchpad, read-only)

| Source | License | What we took |
|---|---|---|
| github.com/t3knobox/klik-anim-skill-creation | none stated → ideas only, no code copied | Craft laws: thin-peak easing (0.83,0,0.17,1); measured spring presets; zero-static frames plus a 40–60% rest ratio; never enter from scale(0) (start at 0.92); stagger 2–8 f; "boundaries continue" (incoming element on stage ≤2 f after a cut, exits performed by elements); device ledger (no move reused unvaried); motion agrees with meaning (money rises); one energy arc per piece; floor-relative frame-diff measurement |
| github.com/datassthou64-source/JackRobertsMotionGraphicSkill | MIT | Every beat = **hard cut + speed ramp** (already moving at f0, power4-out settle over ~36 f, ramp varied per beat, ~14 f of blur on the fast part); animation-driven SFX manifest (first 10 s: one light riser + two dry tactile landings; restraint after); a build-check script that fails fades and missing SFX |
| github.com/Liamrjohnston/remotion-motion-graphics-skill | MIT | Independent visual-critic rubric (every score ≥8, average ≥8.5, hard-fail list). **Hard-fail list names our current look:** "floating glass card in a dark void", "glowing badges/outlines, cyan-purple gradients", "fake dashboard", "rubber stamp / decorative price tag", "slow zoom as the only camera idea", "decorative motion without causal meaning" |
| github.com/vshukla7/remotion-captions-themes | MIT | "Hustle" theme = the Hormozi caption: 900 weight, italic, uppercase, 12 px black stroke with paint-order stroke, active-word colour |
| github.com/remotion-dev/skills (official) | Remotion | `@remotion/effects` lightLeak() overlays at cuts (needs ≥4.0.500; we're on 4.0.522); `HtmlInCanvasMotionBlur` (needs 4.0.529, costs about 8× render time, so use on transition frames only); `@remotion/rough-notation` (hand-drawn highlights/strikes); TransitionSeries overlays |
| github.com/GTKottman/remotion-transitions, Ashad001/remotion-transitions | MIT | Transition taxonomy: carry/portal/morph/light. Use for the one signature motif per film |
| Shorts retention guides (bytecap, subscribr, shortimize; vendor numbers, not primary data) | — | Targets: "viewed vs swiped" ≥75–80%; average % viewed ≥70–80%; first 3 s retention >80%; loops push past 100% |
| Hormozi-style breakdowns (choppity, submagic, joyspace) | — | Cut/punch every 1–3 s on emphasis words; 2–4-word captions, active word coloured; 2026 trend is to keep cuts/zooms/captions and drop SFX-on-everything noise |

## Baseline (measured with scripts/motion_audit.py, the motion critic's pixel-share method)

| Film | No-event time (≥1.5 s with <6% px change) | Cuts+punches per 10 s | Loudness |
|---|---|---|---|
| launch-ai-v2 | 38.7 s of 57.4 (67%) | 2.8 | −16 LUFS |
| nivora-10k-v1 | 31.7 s of 53.3 (59%) | 2.6 | −16.2 LUFS |
| Target | 0 windows | 4–6 visual changes, 2–3 punches | −14 LUFS / −1 dBTP |

## Built this round (code only)

- `scripts/motion_audit.py`: stillness gate (FAIL on any ≥1.5 s window after 0.4 s), rest ratio, events/10 s, energy sparkline. Works on low-res draft renders.
- `scripts/master.py`: two-pass loudnorm to −14 LUFS / −1 dBTP, BT.709 tags, faststart. Tested on nivora-10k: −16.2 → −13.9 LUFS.
- `remotion.config.ts`: yuv420p + bt709.
- `src/launch/kit.tsx` LiveNumber v2:
  - cue-word kicks
  - padded width (no sideways slide)
  - spin blur on fast digits
  - short (10M) and range ($30–$150) formats
  - fact/accrue modes (facts never change value)
  - visible breath
  - exit
- `src/launch/motion.tsx`:
  - curves + spring presets
  - `enter()` (no scale-0 entrances)
  - `rampStyle()` hard-cut speed ramp, 6 variants
  - `punch()` camera zoom hits
  - `shake()`
  - `alive()` idle life
  - `stillGaps()` planner check
  - `HormoziCaptions` (layout-critic spec, colour by meaning, hide-when-on-screen)
- `MusicBed`: `level="motion"` (audible bed: 0.35 in gaps, 0.17 under the voice) + `stops` (0.35 s music drops before pattern interrupts).

## Next (apply to NivorAd first, check with stills and a draft clip, then one full render for the critics)

1. Every scene: rampStyle at the cut, an `alive()` hold, and a planned event at least every 45 f (check with `stillGaps`).
2. Every number → LiveNumber (fact mode), kicked on its spoken word; drive the timer from its progress bar.
3. Camera: punch() on the script critic's marked stressed words (about one per 1.5 s), shake on stamps/slams.
4. HormoziCaptions with per-film key-word maps, replacing the quiet captions.
5. SFX manifest: 5–7 per 10 s, layered (whoosh on cuts, dry click on landings, riser into reveals); music stops before "Here's the rule" / reveals.
6. Script critic rewrites (staccato list, merge b8+b9, open loop, honest "before your product even shows up").
7. Art direction decision (owner): see the glass-card / glow note above.
