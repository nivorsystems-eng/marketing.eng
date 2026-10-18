# Whiteboard Shorts Style Guide (v2, 2026-10-10)

The single visual reference for every channel video. The **video engineer** builds to it; the **critics** judge
against it. Sources: the owner's four reference PDFs in `The Whiteboard Content Producer/`:
🎭 Character & Behavioral Mechanics, ⚙️ System, Loops & Rules, 🧠 Mind, Psychology & Emotion,
📱 Everyday Life & Relatable Objects (21 reference images), plus the owner's direct feedback.
v2 adds the owner's review notes (`Refrence update.pdf`, an outside review that rated the first build 7.5/10 against
the references): the hard rules in section 0, settled fonts, a minimal composition and strict colour semantics.

---

## 0. Hard rules (pass/fail: any breach is a defect, whatever else is good)
1. **No mock-up dressing ever appears in a frame:** no code-editor panels, timeline bars, "PRINCIPLE 1/2/3" strips,
   "State: context" chips, or any UI chrome that isn't part of the scene.
2. **Typographic integrity:** every piece of on-screen text is a real word from the script or the visual spec, spelled
   correctly and legible. No garbled glyphs, filler or scrambled background text, or fake sub-labels.
3. **At most 2–3 main elements per scene:** ONE large hero object centred vertically, clean pointer labels, and
   generous empty space. No cramming: no multiple characters, overlapping thought bubbles or clutter in one view.
4. **Line:** clean medium-heavy charcoal `#2b2b2b`, rounded caps, smooth strokes. No sketchy wobble, doubled strokes,
   or jitter/boil filter. Textures are soft flat tones, never scribbles.
5. **Colour semantics are absolute:** red = negative, warnings, costs; blue = calm context, regulation, growth paths;
   green = ONLY positive or approved; yellow = alerts or rewards. Never use a semantic colour against its meaning.

The reference images contain mock-up dressing (code-editor panels, timeline bars, "PRINCIPLE" strips, "State" chips)
and garbled AI text ("CYRIL", "Agency" labels). None of it is part of the style: see hard rules 1–2.


## 1. Format
- **9:16 vertical, 1080×1920, 30 fps**, about 50–65 s. Composition `WhiteboardVertical`.
- **Shorts safe zone:** keep all content clear of the right-hand button column (x > ~960 px) and the bottom
  ~400 px (title/caption UI). Nothing important at the top ~120 px.
- **The last frame must not be blank:** Shorts loop, so the final scene holds.

## 2. Frame
- **A cream paper sheet** (warm off-white) with a slightly **curled bottom-left corner**, over a very faint horizon:
  pale grey rolling hills and soft clouds behind the ground line. Depth without competition.
- **A boxed series headline at the top-centre:** heavy charcoal border, cream fill, bold condensed caps.
  Two lines: `DOMESTIC DYNAMICS:` / `THE <METAPHOR>`; a single wide line is an allowed variant.
- **Generous empty space:** two or three main elements per scene, never more (hard rule 3).

## 3. Scene grammar (vertical adaptation)
Every scene uses **one hero metaphor object + labels around it**, optionally with the small host. The hero is
**centred vertically** and dominant. The host counts as one of the 2–3 elements, so leave him out when the scene
needs the space. Never more than one character in a view.

| Zone (top → bottom) | Contents |
|---|---|
| Top | Headline box |
| Vertical centre | **Hero object**, large: wheel, iceberg, phone battery, gauge, signpost, checklist, shredder… |
| Around the hero | Labels with pointer arrows; small thought bubbles |
| Lower-left | **Host** character (small, about 1/4 of the frame width), standing on the ground line |
| Bottom (above the safe zone) | End-state box or caption |

- **"Before → after" ideas stack vertically:** BEFORE above, a thick down-arrow, AFTER below. Never side by side.
- **Process loops wrap around the hero:** thick curved arrows with a boxed stage label at each turn.
- **Hands enter from the TOP or LEFT edge**, as a sleeved arm cropped at the frame edge. Never from the right
  (the Shorts buttons sit there).

## 4. Cast and recurring props (a brand system: viewers learn them once)
- **Host = "The Casual Tinkerer" (owner, 2026-10-11):** the stick-figure narrator in smooth charcoal (white round face,
  swoopy dark hair, light-grey shirt with rolled cuffs, single-line stick legs). He is the channel's signature and IS allowed:
  the old "no stick figures" rule now only bans the retired code-drawn stick rig (`character` visual).
  He comes from the aligned expression bank (`src/explainer/tinker-bank.json`, 26 poses, talking and blink frames).
- **Signature format (owner, 2026-10-11):** half comedy skit, half behavioral-science breakdown. The Tinkerer is a full-size
  presenter in the HOOK (scroll-stopper, talks to the viewer), LEAVES for the whiteboard section, and RETURNS for the outro.
  No corner narrator (owner: his absence makes viewers wait for him to come back). The title shows only during the hook.
- **Optional example character:** the worried guy with the red balloon and the UNDER MAINTENANCE sign, used only when a script is
  about a third person. Never two characters in one view (hard rule 3).
- **Recurring props and their meanings:** red balloon = carefree; maintenance sign = burnout; shield = defensiveness;
  thought bubbles with tiny icons = contents of the mind; off-frame hands = an outside force acting.

## 5. Line weight
- **One outline:** charcoal `#2b2b2b` (never pure black), medium-heavy, rounded caps and joins, **clean and smooth**.
  No sketchy wobble, doubled strokes or jitter/boil filter (owner: "smooth, not rough").
- **Interior detail lines at about half weight:** folds, faces, seams, stitching.
- **Heaviest strokes:** headline boxes and structural arrows.
- **Material texture as soft tone, not scribble:** wood grain, brick, metal vents, upholstery seams.
- **Three classes of arrow:**
  1. **Structural:** thick, filled (ochre cycle arrows, the grey direct-path arrow). They carry the main idea.
  2. **Pointer:** medium charcoal, gently curved, small head; from a label to its target.
  3. **Swarm:** many small light arrows (incoming critique, pressure from all sides).
- **Motion lines:** short clean curved strokes behind fast objects (the stamp hand), plus short impact rays.

## 6. Colour hierarchy (quietest → loudest) and meanings
1. **Background:** cream paper; pale grey horizon.
2. **Characters:** muted blue-greys and greys, flat fill plus one soft shadow tone.
3. **Ink:** charcoal outlines and text.
4. **Accents, one main accent per scene, each with a fixed meaning:**

| Colour | Meaning | Examples |
|---|---|---|
| **Red** | negative, stop, warning, the charged/distorted focus | stop sign, dashed boundary, DENIED, CRITICAL PRESSURE, THE ONE CUP, costs |
| **Blue** | calm, ignored context, considered/growth path | CLEAN KITCHEN, CALM CONTEXT, HARD WAY / GROWTH, regulation |
| **Green** | approved, positive, the easy/rewarded option | APPROVED, EASY WAY |
| **Yellow** | alert or reward | under-maintenance sign, gold stars, lit bulb |
| **Ochre / tan / terracotta** | neutral structure and material only, never a meaning | cycle arrows, wood, brick |
| **Cyan glow** | "look here, active now": rare, at most one element at a time | the active option |

- **Fixes to the references:** "ADULT MODE (Regulation)" is **blue** and "CHILD MODE (Reactance)" is **red**
  (the lightbulb image reversed them). "LONG-TERM COST" is **red** (the price tag printed it in green).
- **Focus by detail and colour:** the focal thing is full colour and finely detailed; its context is a faint,
  washed-out line drawing (the magnifying-glass rule). Hidden or inner things (below the waterline, inside the
  head) are translucent and lighter.

## 7. Text hierarchy
1. **Headline box:** bold condensed caps, boxed.
2. **Stage and end-state boxes:** smaller boxed caps.
3. **Pointer labels:** a coloured caps title plus a plain parenthetical underneath:
   `THE ONE CUP` / `(Magnified detail)`. The colour follows section 6.
4. **Asides:** a softer, conversational note, unboxed ("Rinse, repeat, deflect…"). This is where the comedy lives.
5. **On-object text is content:** checklists, tags and charts carry the jokes ("Washed self ★★").
   List lines pair with a tiny icon.
- **Phone legibility:** no on-board text smaller than ~60 px at 1080×1920. Captions ~84 px, inside the safe zone.
- **Fonts (settled in v2):** **bold condensed sans-serif for every boxed header** (headline, stage and end-state
  boxes, table headers). **Clean marker/handwritten style for notes, pointer labels, asides and on-object content.**
  Never more than these two families.

## 8. Motion principles (smooth, satisfying, everything flows)
- **Drawing:** strokes ease in and out, overlap slightly, and draw on slowly enough to be satisfying (a key line
  can take several seconds). Fills flood in as each shape closes. A steady pen: no hand jitter.
- **Stagger:** groups arrive one piece at a time (labels unpack, stars stick on row by row, stages light in turn).
- **Springs, not pops:** objects settle with a gentle spring; at most one firm "hit" per scene (the stamp slam,
  the needle into the red), then a soft settle. A soft ring rather than a confetti burst.
- **The board builds, it doesn't wipe:** the previous state stays as a ghost at about 20% opacity while the next is
  drawn. Between scenes, a soft fade and drift: no eraser, no hard cut.
- **State changes animate:** posture, tilt, fill level and needle angle interpolate. Nothing just swaps.
- **Cause → effect plays out on screen:** feed → shred → drop into the bin; arrows fly → hit the shield → bounce.
- **Loops keep moving** (wheel spin, cycling arrows), which suits auto-replaying Shorts.
- **Highlight the active part:** as the narration reaches a stage, it comes to full strength and the rest dim.
- **Pacing is part of the joke:** lots pours in, then one slow droplet; a tiny task gets four stars.
- **Alerts pulse softly, never strobe.** Shakes are small and brief.
- **Props are pinned to body points** (sign over the head, remote in the hand) and move with them.
- **Sync:** each power word lands as its stroke, highlight or object arrives (narration word timings).

## 9. Sound
- **Narration:** ElevenLabs "Ryan Kurk" (`kurk`), the Tinkerer's voice (owner, 2026-10-11; replaced "josh"). Gen-Z lingo in the narration is intentional brand voice.
- **Music:** a very soft lofi bed (`public/music/lofi-01.wav`), far under the voice and ducked while he speaks.
  It holds attention and feels peaceful; it never competes.
- **SFX:** soft and sparse; one per real event (stamp hit, click, swing).

## 10. Engine status (what the engine can render today vs this guide)
| Area | Status |
|---|---|
| 9:16 composition, safe zone, captions | built |
| Smooth draw-on, eased strokes, no jitter, soft fades | built (`"look": "smooth"`) |
| Lofi bed with ducking, Ryan Kurk voice, ElevenLabs SFX pack | built |
| Paper frame + headline box + horizon | built (`"look": "smooth"` + script `"headline": {kicker, title}`; beat `"headline"` changes the title) |
| Bold condensed sans for boxed headers | built: headline box + stage/end-state boxes (beat `"boxes"`) |
| Pointer labels: coloured TITLE + (note) + curved arrow | built (beat `"labels"`: title, note, tone, pos, at, cue). Placement: a compare scene fills the board, so put labels and boxes on single-object scenes |
| Render speed | paper pre-rendered (`public/frames/paper-9x16.png`, regenerate with `npx remotion still PaperStill …`); no CSS shadow filters: ~0.3 s/frame at draft scale (was ~1.0) |
| Hero-object scenes in this art style (detailed shading, texture) | not built: current doodles are simple icons |
| Ghost-of-previous-state build-up | not built |
| Hands from the frame edge, pinned props, loops, gauges, lens magnifier | not built |
| Tinkerer presenter (hook/outro) | built (beat `presenter`; `react` = corner narrator exists but is NOT used by the owner's format)
| Balloon-guy example character | host built (beat `"host"`: worried / thinking / phone / none; draws on, breathes, blinks, balloon sways; the board makes room). Partner not built |

Critics: check the section 0 hard rules first, then judge against the rest of the guide, and name each gap as a
defect. The engineer decides what to build next.
