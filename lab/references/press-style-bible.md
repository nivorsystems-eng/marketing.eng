# PRESS: house art direction (owner chose B, 2026-10-12)

**Printed motion:** every frame reads like a freshly pulled risograph poster that moves. Code is in `src/press/press.tsx`; the board is `PressBoard` (stills only), and the reference image is `press-board-v1.png`.

## Recipe: the mix of what works best today, plus our own devices
- **Neo-Swiss kinetic type.** The type IS the animation. Use the 90 px margin grid, left-aligned headlines, generous air, and one focal point per frame.
- **Brutalist data.** The number is the hero. Set numerals huge and condensed (Archivo, wdth 62%, weight 900). A number never sits still: use LiveNumber.
- **Riso finish.** Warm paper (#EFE8DA) or a full-bleed ink field. Each scene uses at most 2 inks. Inks overprint with multiply. Halftone dots carry shading. Grain re-seeds on a 2-frame clock. Paper fibres sit on every sheet.
- **Editorial contrast.** Instrument Serif *italic* carries the human, emotional half of a line ("every. single. day."). The grotesk carries the facts.
- **Hormozi energy.** Hard cuts on sentence breaks, a punch on stressed words, captions on screen at all times, music drops before turns.

## Signature devices (ours, use every film)
1. **MISREGISTER PUNCH.** The ghost ink jumps out of register (about 22 px) on stressed words, then snaps back in 11 frames. This is our "zoom punch" without a camera. The key ink never moves, so text stays readable.
2. **PRESS PULL.** Each cut is a fresh sheet sliding up from the bottom edge. It runs fast for the first 6 frames, then a long settle. Vary the sheet colour per beat: paper → ink field → paper.
3. **TAPE CAPTIONS.** Words sit on label-tape strips with a slight random tilt and slap on in 3 frames. They read on any field with no glow or stroke. Key words get coloured tape, coloured by meaning.

## Inks
| Brand | Paper | Ink A | Ink B | Black |
|---|---|---|---|---|
| Nivor (B2B, editorial) | #EFE8DA | vermillion #FF4B1F | ultramarine #2340FF | #16130F |
| Nivora (Gen-Z money) | #EFE8DA | fluoro pink #FF4FA8 | green #00A862 (money) | yellow #FFE21A as a field |

## Bans (public critic rubrics hard-fail these)
- glow or bloom
- glass cards
- cyan-purple gradients
- floating cards in a void
- fake dashboards, stamps or price tags as decoration
- scale(0) entrances
- crossfades between unrelated things
- slow zoom as the only camera idea
- any number standing still

## Type scale and grid
- **Type scale:** 40 label / 56 body / 110 word / 160 head / 260 hero / 420 mega.
- **Grid:** safe box y 230–1340, focal line y 820, captions band y 1190–1320.

## Motion
- Use `src/launch/motion.tsx` for curves, springs, hard-cut ramp, punch, alive, and stillGaps.
- Owner rule: a visible change at least every 1.5 s. Gate every draft with `scripts/motion_audit.py`.
