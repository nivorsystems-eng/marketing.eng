# MAX-SCORE BLUEPRINT: SaaS-motion Short "Making money with AI content, honestly"

Target: **≥ 90/100** on the rubric (`lab/rubrics/explainer-v1.yaml`), every critical category at 5, and all hard gates passing.
Baseline: Vance v4 scored **64/100** (hook 3, accuracy 3, clarity 4, structure 3, visual 3, pacing 3, retention 3,
efficiency 4); the fact-check gate failed.

Merged from both critics:
- `lab/runs/hormozi-styletest/critic/max-blueprint/script-playbook.md` (script critic: hook, accuracy, clarity,
  structure, efficiency)
- `.../video-playbook.md` (video critic: visual hook, visual explanation, pacing, retention, plus the full motion spec)

The full step lists, checks and trap lists live in those two files. This page is the build guide.

**Core idea (every beat serves it):** *Views are the ad, not the paycheck. AI should speed up your making, not replace your thinking.*

---

## The 8 scoring pillars: the deliberate steps

### 1. HOOK (15, critical)
1. Lead with the most surprising **true** number: *1M Shorts views ≈ $30–$150* (≈$0.03–0.15 per 1,000 views).
2. Speak it in the **first sentence** (≤12 words), with the number landing by about 1.5 s. No intro, sting or logo.
3. **Frame 0 = the thumbnail:**
   - Dark stage with a floating "1,000,000 views" card.
   - Header "1M Shorts views pays / *$30–$150*" in the top band.
   - Vance mid-left.
   - Nothing half-animated.
4. **0.3–1.1 s:** the counter rolls 0 → 1,000,000. **1.2–2.0 s:** it *crushes* (morph) into a tiny "$30–$150" card, with the caveat rising underneath.
5. **About 2.2 s:** Vance gives a deadpan reaction (hard cut). An arrow then opens the question "then how does anyone get paid?".
6. **Check:**
   - Muted, 0–3 s alone shows the tension.
   - Frame 0 is readable at 270 px wide.
   - 4–5 visual events in the first 3 s.

### 2. ACCURACY (15, critical, plus the fact-check gate)
1. Write the fact table **before any visuals.** Each row gives the claim, the spoken hedge, the on-screen label and the source.
2. Tag every sentence FACT, OPINION or PRODUCT:
   - FACT needs a source, preferring YouTube Help.
   - PRODUCT needs our own proof (a screen recording of a real run).
3. Use ranges and say "roughly". On screen, label every assumption for ≥1.5 s at ≥44 px.
4. **No income claims.** Banned words: earn $X, passive, autopilot, guaranteed.
5. **Omission pass.** Say plainly:
   - it's our product
   - it makes a first cut that still needs you
   - the rule is about *mass-produced* content, not "all AI"
6. Re-check the pay rate and the Partner Program rules on publish day.

### 3. CLARITY (15, critical)
1. Write one core idea and cut every beat that doesn't serve it.
2. **Zero undefined jargon:**
   - "RPM" becomes "per thousand views"
   - "YPP" becomes "qualify"
   - "inauthentic" becomes "mass-produced"
3. **One number per beat:** digits on screen, words in the voice.
4. **One moving thing at a time,** following the spoken word. UI mockups get at most 3 labels, each ≥40 px.
5. **14-year-old test:** a teen repeats the core idea back in one sentence.

### 4. STRUCTURE (15)
1. **Skeleton:**

   | Section | Time |
   |---|---|
   | Hook | 0–4 s |
   | Tension | 4–12 s |
   | Insight (hook paid off) | 12–16 s |
   | Concrete example (this video) | 16–37 s |
   | Takeaway | 37–45 s |
   | Joke | 45–49 s |
   | CTA | 49–53 s |

2. Every beat after the first opens with a link word that names the previous beat.
3. The product appears **no earlier than ~50% of runtime**, as the example, not as an ad.
4. Never end on the price. End with the joke, then the CTA, then the **loop** (the last frame morphs into the frame-0 counter).

### 5. VISUAL EXPLANATION (15)
1. Give every sentence a **literal "visual noun"**:
   - three progress bars for the qualifying bar
   - a grid of identical cards stamped "NOT MONETIZED" for mass-produced content
2. **One hero object per shot,** at ≥40% of frame width. Everything else is blurred or dimmed.
3. **Hero numbers:**
   - 180–220 px, ≤8 characters per line, inside x 60–940.
   - Equations split into two steps.
   - The caveat sits directly under its number within 6 frames.
4. Particles and effects sit **behind** type and clear before the next key element.
5. **Real product shown honestly:** a real `make.py` run, labelled "sped up". No fake revenue screens and no YouTube logo.
6. **Rotate 5–6 visual forms** (number, UI card, grid, diagram, host, product). Never use the same form 3 shots in a row.
7. **Host poses match the line.** Banned: a wave for "four", a hand over the mouth on a confident line.

### 6. NARRATION PACING (10)
1. Make a pacing map:

   | Beat type | Speed |
   |---|---|
   | Ideas and numbers | 2.6–2.9 words/s |
   | Lists | 3.2–3.5 words/s |
   | Anything | never above 3.6 words/s |

2. **Pauses are content:**

   | Where | Hold |
   |---|---|
   | After a key number | 0.35–0.5 s |
   | After the turn | 0.3 s |
   | Before the reveal | 0.25 s |
   | Between beats | 0.15–0.2 s (not a flat 0.12 s) |

3. **ElevenLabs Ryan Kurk:** stability about 0.5, style low to moderate. Mark stress words. Test-render the hard terms ("Shorts", "monetized").
4. Re-time every visual cue to the final voice: numbers land 1–2 frames before their word, and cuts land on stressed syllables.
5. Duck the music 18–22 dB under speech and lift it only in the pauses.

### 7. RETENTION (10)
1. **Three loops, each opened and closed:**
   - **A (0–3 s):** "then how does anyone get paid?" Closed at about 46 s.
   - **B (10–15 s):** "how do AI videos that *do* get paid work?"
   - **C (about 28 s):** "type a topic…", paid off by the reveal.
2. **Novelty clock:** something new at least every 2.5 s (every 1.5 s in the hook), using micro-motion rather than cuts.
3. **Escalate:** hard cuts and wipes early. The single **portal dive** is saved for the product reveal (second peak).
4. At about 20–25 s, **pattern-break:** the colours shift from red to violet, and the camera switches from cuts to one continuous move.
5. **No frozen host frames** and no double host. End within 6 s of the strongest beat; the last frame flows into frame 0.

### 8. EFFICIENCY (5)
1. Budget: ≤160 words, 13 beats, ≤15 words per beat.
2. No throat-clearing ("First, the bad news", "Here's the thing"). Every beat adds one fact or one turn.
3. Each caveat appears **once,** spoken or on screen, never both. No on-screen text repeats the voice, except numbers.

---

## The script (script critic: 13 beats, 160 words, about 55 s)
| # | Narration | Motion (video critic's system) |
|---|---|---|
| 1 | A million Shorts views pays roughly thirty to a hundred fifty bucks. | F0 card; counter rolls 0→1M; morph crush to "$30–$150"; caveat rises; Vance deadpan; arrow "?" |
| 2 | But first you qualify: a thousand subs, ten million Shorts views, ninety days. | Whip pan → 3 progress bars fill on their words; label "YouTube Partner Program" |
| 3 | And since YouTube won't monetize mass-produced AI content, clones won't get you there. | Match cut bar→card; a grid of identical cards; red "NOT MONETIZED" stamp; "July 2025 policy" label |
| 4 | So the views aren't the paycheck. They're the ad for what you actually offer. | Type-mask "So"; counter morphs into a megaphone aimed at an empty "your offer" card (loop A answered) |
| 5 | Which means every video needs an original idea and somewhere to go next. | Two cards build: "original idea" + "next step →"; colour shifts red→violet |
| 6 | Then AI does the heavy lifting: script drafts, voice, scenes, edit. | Z-dolly through 4 UI planes → pipeline nodes light up in order |
| 7 | But you stay the director. Your topic, your take, your final cut. | Vance with clapperboard (animated frames); "final cut" node turns gold |
| 8 | So that's exactly how we made this video: our Shorts System. | **PORTAL DIVE** into a phone showing *this* video; emerge inside it |
| 9 | Because you type a topic, and it builds a first cut: host, scenes, voice. | A real `make.py` run (sped-up label) → match cut to a frame of the result |
| 10 | Which means you spend your time on ideas, not keyframes. | Keyframe timeline collapses into one lightbulb card |
| 11 | Then it's nineteen a month. No income promises, just faster videos. | Price card "$19/mo · Creator" + "no income claims" (or "Launching soon") |
| 12 | But sure, keep reposting the same AI cat clip forty times. Bold strategy. | Cat card duplicates ×40 in a grid; Vance laughs; slam "BOLD." |
| 13 | So comment SYSTEM, the demo's pinned. Tag the friend still posting cat clips. | "SYSTEM" comment bubble; pull back into the frame-0 layout (loop) |

## Motion system (build list, from video-playbook §5)
- **Easing tokens:**
  - expo-out (entrances), expo-in (exits), inOut (camera)
  - `spring.snappy` (damping 18, stiffness 220) and `spring.soft` (damping 26, stiffness 120)
  - always-on drift of 0.6–1.2%/s
- **Transitions:**

  | Transition | Frames |
  |---|---|
  | Hard cut (default) | 0 |
  | Match cut (2–3 per video) | 0 |
  | Mask wipe | 10–14 |
  | Type mask (≤2) | 14–18 |
  | Whip pan | 6–8 |
  | Morph | 12–20 |
  | Z-dolly | 20–30 |
  | **Portal dive** (×1, product reveal) | 18–24 + 6 settle |
  | Light sweep | 10–12 |

  Cross-dissolve is **banned** between scenes.
- **2.5D camera:** six layers at z −1200 to +400 with perspective 1600 px. Moves: push-in, pull-back reveal, orbit ±6–10°, rack focus, snap-zoom (≤3).
- **Type:**
  - Fonts: Inter Tight 800/700, plus Geist Mono or JetBrains Mono for numbers (both free, OFL).
  - Sizes: hero 180–220 px, headline 120–140 px, captions 60 px, caveats 40–44 px.
  - Kinetic styles: word-pop, mask-rise, counter, highlight sweep, strike-through, scramble (once).
- **Palette (dark launch film):**
  - bg #0A0C12 / #121622; violet #7C5CFF; cyan #22D3EE; red #F43F5E; green #34D399; gold #F5B941
  - Colour story: red, then violet, then green
  - Vance gets a violet rim light
- **Host:** about 35–45% of runtime. Animated frames for his longest beats; poses change only on a cut or through an in-between; idle micro-motion is always on.

## Gates before publishing (owner decisions)
1. **"Made with our Shorts System" (beat 8) must be literally true.** Build this video through the kit's engine; otherwise the line becomes "the same system behind this channel".
2. **The AI script step (`make.py`) must pass the real-key test.** That needs an Anthropic API key in `.env`.
3. **A live $19 checkout (Whop)** is required for beat 11; otherwise it says "Launching soon".
4. **The demo link goes in the pinned comment.**
5. **ElevenLabs voice (Ryan Kurk)** for the final render; the placeholder only for drafts.
