# Nivor glass realism (v2 direction, 2026-10-13)

Owner: "Our glass and water feels too animated … focus on realism … like the Human Passport screenshot … not a cheap
animated toy … belong next to OpenAI, Anthropic and Fortune 500 AI companies." This replaces the "liquid sky + sparkles"
look of Glass Formula v1 (glass.tsx), which reads as a toy.

## Why v1 read as a toy (diagnosis against the reference)
| Reference (Human Passport art) | Our v1 |
|---|---|
| A real, photographed sky, softly out of focus | A procedural swirling cloud shader, always moving |
| The object rests on a physical surface (stone plinth) with a contact shadow | Floating in the void, no ground, no shadow |
| A caustic: sunlight focused through the glass onto the stone, with a rainbow | None (sparkle sprites instead) |
| Clear, colourless acrylic. Dark refraction edges and crisp white rims give contrast | Milky blue-grey, low contrast (it refracts a uniform blue world) |
| A camera: long lens, low angle, shallow depth of field, one composed frame | An orthographic-feeling straight-on view |
| Stillness. Motion is a slow camera drift | Constant swirl, bounce, glints and bubbles |

## The realism rules
1. **Path trace, don't fake.** Real refraction, total internal reflection (the dark edges), shadows and caustics need a
   path tracer. Use Blender Cycles (free; official 4.5 LTS in `~/tools`, with the OIDN denoiser). WebGL transmission is
   only for the website's lightweight version.
2. **A real world to refract.** Use Poly Haven CC0 HDRIs (`lab/glass-real/hdri`). Glass is only as real as what it
   bends. The camera may see the sky tilted and graded (like a polariser), while the light stays physically true.
3. **Ground it.** A physical surface (stone or a white seamless) with a contact shadow, plus a caustic focused onto it
   (Cycles MNEE: sun = caustics light, N = caster, surface = receiver).
4. **Backlight the glass.** The sun sits behind and to the left of the object, so the rims glow, the caustic falls
   toward the camera, and the shadow side shows the depth.
5. **Material honesty.** Clear acrylic (IOR 1.49), colourless, rounded polished edges (round bevel, ~3.5 mm on 32 mm
   thick), dispersion exaggerated just enough to show a rainbow, a faint cyan absorption only where it's thick, and a
   whisper of micro-roughness (no CG perfection).
6. **Photographic camera.** 85 mm, low angle, f/2.8–4, 9-blade aperture, AgX tone mapping. One composed frame.
7. **Restraint in motion.** Films move like a product shoot: a slow dolly or orbit, rack focus, the sun moving
   across the glass, light caustics crawling on the stone. **No** swirling skies, sparkle sprites, bouncing, or
   glints on a timer. The N assembles once, slowly, with physical weight, or is simply there.
8. **The brand is the light, not a gimmick.** Premium AI brands (OpenAI, Anthropic) use restraint, natural light and
   real materials. Our signature is clear crystal and real light, used sparingly.

## Production notes (this machine: 2 cores, no GPU)
- 960×540 at 48 samples with OIDN takes about 4.5 min a frame. Look development happens in stills.
- Films: render key shots at 1080×1920 with low samples + OIDN, and move the camera slowly. Short shots only (2–4 s),
  rendered overnight. Or render a few hero stills and move through them in 2.5D (parallax, focus pulls) in Remotion.
- Scene script: `lab/glass-real/scene.py` (looks: sky, studio). Sun finder: `lab/glass-real/sunfind.py`.

## Sources
- Glass realism practice: https://www.blendernation.com/2018/11/16/advanced-glass-shader-in-cycles/ ,
  https://superhivemarket.com/products/niceglass (imperfections, dark patches, absorption, bounce counts)
- Cycles caustics and dispersion: https://blenderartists.org/t/dispersion-and-caustics-test/1617136
- Three.js transmission limits: https://discourse.threejs.org/t/definitive-glass-material/22888 ,
  https://tympanus.net/codrops/?p=89382
- HDRIs: https://polyhaven.com (CC0)
