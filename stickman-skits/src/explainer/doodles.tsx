import React from 'react';
import {pathPoint, type PenRef} from './pen';
import {easeInOut, useBoardStyle} from './style';

// Hand-drawn icon library. Each icon lives in a 200×200 box centred on (0,0) and is a list of
// strokes. Strokes draw on in order (marker-on-whiteboard), then fills fade in — the little
// "completion" moment is the dopamine hit.
// at = [dx, dy, scale]: draw this stroke moved/scaled inside the icon box (lets one icon reuse another's strokes).
export type Stroke = {d: string; c?: string; fill?: string; w?: number; at?: [number, number, number]};

const R = '#e63946'; // red marker
const B = '#1d7ed6'; // blue
const G = '#2a9d58'; // green
const Y = '#f4a300'; // yellow/orange
const P = '#8e5bd6'; // purple
const K = '#2b2b2b'; // black

// face-only "boyfriend" doodle (NO body): messy hair, backwards cap, pacifier
const DUDE: Stroke[] = [
    {d: 'M0,-80 C55,-80 80,-40 78,5 C76,55 45,85 0,85 C-45,85 -76,55 -78,5 C-80,-40 -55,-80 0,-80 Z', c: K, fill: '#ffe1c7'},
    {d: 'M-80,-20 C-80,-90 80,-90 80,-20 C40,-40 -40,-40 -80,-20 Z', c: B, fill: '#5aa0e8'}, // cap
    {d: 'M-80,-24 L-112,-14 L-78,-6', c: B, fill: '#5aa0e8'}, // brim, backwards
    {d: 'M-30,0 a7,7 0 1 1 0.1,0 Z M30,0 a7,7 0 1 1 0.1,0 Z', c: K, fill: K},
    {d: 'M-44,-18 q14,-8 26,0 M18,-18 q14,-8 26,0', c: K, w: 5},
    {d: 'M-24,40 a24,16 0 1 1 48,0 a24,16 0 1 1 -48,0 Z', c: R, fill: '#ffb3ba'}, // pacifier shield
    {d: 'M-8,40 a8,8 0 1 1 0.1,0 Z', c: R, fill: '#fff'},
    {d: 'M0,56 a12,12 0 1 1 0.1,0', c: R, w: 6}, // ring
  ];
const place = (strokes: Stroke[], dx: number, dy: number, k: number): Stroke[] => strokes.map((st) => ({...st, at: [dx, dy, k]}));

export const ICONS: Record<string, Stroke[]> = {
  brain: [
    {d: 'M-5,-70 C-40,-90 -85,-60 -80,-25 C-105,-5 -95,40 -65,48 C-60,80 -20,85 -5,65 Z', c: P, fill: '#f3d6f5'},
    {d: 'M5,-70 C40,-90 85,-60 80,-25 C105,-5 95,40 65,48 C60,80 20,85 5,65 Z', c: P, fill: '#f3d6f5'},
    {d: 'M-55,-30 q15,-15 30,0 q10,15 25,0', c: P},
    {d: 'M-60,15 q20,-15 35,5', c: P},
    {d: 'M25,-35 q15,15 35,0', c: P},
    {d: 'M20,20 q20,-15 40,8', c: P},
    {d: 'M0,-70 L0,65', c: P},
  ],
  lightbulb: [
    {d: 'M-45,10 C-75,-30 -55,-85 0,-85 C55,-85 75,-30 45,10 C32,28 28,38 28,52 L-28,52 C-28,38 -32,28 -45,10 Z', c: K, fill: '#fff3a3'},
    {d: 'M-24,64 L24,64 M-20,76 L20,76 M-10,88 L10,88', c: K},
    {d: 'M-14,50 L-8,-10 L0,8 L8,-10 L14,50', c: Y},
    {d: 'M-95,-40 L-75,-32 M95,-40 L75,-32 M0,-115 L0,-98 M-68,-95 L-55,-80 M68,-95 L55,-80', c: Y, w: 8},
  ],
  heart: [
    {d: 'M0,75 C-60,30 -95,-5 -85,-40 C-75,-80 -20,-85 0,-45 C20,-85 75,-80 85,-40 C95,-5 60,30 0,75 Z', c: R, fill: '#ffb3ba'},
    {d: 'M-55,-40 q5,-20 25,-22', c: '#fff', w: 8},
  ],
  phone: [
    {d: 'M-50,-90 L50,-90 Q62,-90 62,-78 L62,78 Q62,90 50,90 L-50,90 Q-62,90 -62,78 L-62,-78 Q-62,-90 -50,-90 Z', c: K, fill: '#dfe8f2'},
    {d: 'M-48,-68 L48,-68 L48,62 L-48,62 Z', c: B, fill: '#a9d2ff'},
    {d: 'M-12,76 L12,76', c: K},
    {d: 'M-30,-40 L30,-40 M-30,-15 L20,-15 M-30,10 L30,10', c: '#fff', w: 7},
    {d: 'M40,-110 a12,12 0 1 1 0.1,0 Z', c: R, fill: R},
  ],
  clock: [
    {d: 'M0,-85 a85,85 0 1 1 -0.1,0 Z', c: K, fill: '#fff8e1'},
    {d: 'M0,0 L0,-55', c: K, w: 9},
    {d: 'M0,0 L40,22', c: R, w: 7},
    {d: 'M0,-78 L0,-68 M78,0 L68,0 M0,78 L0,68 M-78,0 L-68,0', c: K},
  ],
  chartUp: [
    {d: 'M-90,-90 L-90,80 L95,80', c: K},
    {d: 'M-70,50 L-30,10 L5,30 L70,-60', c: G, w: 10},
    {d: 'M45,-62 L72,-62 L72,-35', c: G, w: 10},
  ],
  chartDown: [
    {d: 'M-90,-90 L-90,80 L95,80', c: K},
    {d: 'M-70,-60 L-30,-20 L5,-40 L70,50', c: R, w: 10},
    {d: 'M45,52 L72,52 L72,25', c: R, w: 10},
  ],
  money: [
    {d: 'M0,-85 a85,85 0 1 1 -0.1,0 Z', c: G, fill: '#c8f2d2'},
    {d: 'M30,-35 C20,-55 -35,-55 -35,-25 C-35,5 35,0 35,30 C35,60 -25,60 -35,38', c: G, w: 10},
    {d: 'M0,-65 L0,65', c: G, w: 8},
  ],
  eye: [
    {d: 'M-95,0 C-50,-60 50,-60 95,0 C50,60 -50,60 -95,0 Z', c: K, fill: '#ffffff'},
    {d: 'M0,-34 a34,34 0 1 1 -0.1,0 Z', c: B, fill: '#6fb3ff'},
    {d: 'M0,-14 a14,14 0 1 1 -0.1,0 Z', c: K, fill: K},
  ],
  people: [
    {d: 'M-45,-55 a24,24 0 1 1 -0.1,0 Z', c: B, fill: '#cfe5ff'},
    {d: 'M-90,60 C-90,0 0,0 0,60', c: B},
    {d: 'M45,-45 a24,24 0 1 1 -0.1,0 Z', c: R, fill: '#ffd0d4'},
    {d: 'M0,70 C0,10 90,10 90,70', c: R},
  ],
  person: [
    {d: 'M0,-60 a30,30 0 1 1 -0.1,0 Z', c: K, fill: '#fff'},
    {d: 'M-60,85 C-60,5 60,5 60,85', c: K},
  ],
  check: [{d: 'M-70,0 L-20,50 L75,-60', c: G, w: 16}],
  cross: [{d: 'M-60,-60 L60,60 M60,-60 L-60,60', c: R, w: 16}],
  question: [
    {d: 'M-45,-45 C-45,-95 50,-95 50,-45 C50,-10 0,-5 0,30', c: P, w: 14},
    {d: 'M0,62 L0,66', c: P, w: 18},
  ],
  exclaim: [
    {d: 'M0,-85 L0,35', c: R, w: 16},
    {d: 'M0,66 L0,70', c: R, w: 20},
  ],
  thought: [
    {d: 'M-60,-10 C-100,-20 -90,-80 -45,-70 C-35,-105 25,-105 35,-75 C85,-90 105,-30 70,-15 C90,20 40,45 15,25 C0,50 -60,45 -60,-10 Z', c: K, fill: '#f2f2f2'},
    {d: 'M-55,55 a12,12 0 1 1 -0.1,0 Z M-80,85 a7,7 0 1 1 -0.1,0 Z', c: K},
  ],
  dopamine: [
    {d: 'M-30,-52 L30,-52 L60,0 L30,52 L-30,52 L-60,0 Z', c: P, fill: '#ead9ff'},
    {d: 'M60,0 L100,-25 M100,-25 L100,-60', c: P},
    {d: 'M-60,0 L-100,25', c: P},
    {d: 'M-18,-28 L18,-28 M-18,28 L18,28', c: P},
    {d: 'M80,-90 L86,-76 L100,-74 L89,-64 L92,-50 L80,-57 L68,-50 L71,-64 L60,-74 L74,-76 Z', c: Y, fill: '#ffe066'},
  ],
  moon: [
    {d: 'M20,-80 C-50,-70 -70,40 0,70 C40,85 80,60 90,30 C30,45 -10,0 20,-80 Z', c: B, fill: '#ffe8a3'},
    {d: 'M45,-75 L80,-75 L45,-40 L80,-40', c: K, w: 6},
  ],
  target: [
    {d: 'M0,-85 a85,85 0 1 1 -0.1,0 Z', c: R, fill: '#ffe0e2'},
    {d: 'M0,-55 a55,55 0 1 1 -0.1,0 Z', c: R},
    {d: 'M0,-25 a25,25 0 1 1 -0.1,0 Z', c: R, fill: R},
    {d: 'M95,-95 L5,-5 M95,-95 L95,-70 M95,-95 L70,-95', c: K, w: 8},
  ],
  spotlight: [
    {d: 'M-30,-95 L30,-95 L22,-70 L-22,-70 Z', c: K, fill: '#555'},
    {d: 'M-22,-70 L-85,85 L85,85 L22,-70', c: Y, fill: '#fff3b0'},
    {d: 'M0,10 a14,14 0 1 1 -0.1,0 Z M0,38 L0,70 M-16,50 L16,50 M0,70 L-12,85 M0,70 L12,85', c: K, w: 6},
  ],
  battery: [
    {d: 'M-80,-40 L70,-40 L70,40 L-80,40 Z', c: K, fill: '#fff'},
    {d: 'M70,-15 L88,-15 L88,15 L70,15', c: K},
    {d: 'M-65,-25 L-35,-25 L-35,25 L-65,25 Z', c: R, fill: R},
  ],
  flame: [
    {d: 'M0,85 C-60,85 -75,30 -45,-10 C-35,20 -20,15 -20,0 C-25,-45 0,-70 15,-90 C15,-45 70,-30 60,30 C55,70 30,85 0,85 Z', c: R, fill: '#ffb347'},
    {d: 'M0,80 C-25,75 -30,45 -10,25 C-5,45 15,40 10,20 C30,40 30,75 0,80 Z', c: Y, fill: '#ffe066'},
  ],
  star: [
    {d: 'M0,-90 L24,-30 L88,-28 L38,12 L56,76 L0,40 L-56,76 L-38,12 L-88,-28 L-24,-30 Z', c: Y, fill: '#ffe066'},
  ],
  arrowRight: [{d: 'M-90,0 L80,0 M45,-35 L85,0 L45,35', c: K, w: 12}],
  // ── scene doodles (added in Creator Lab training: critics asked for concrete scenes, not only charts) ──
  dude: DUDE,
  babyApe: [
    // round head, big eyes, flat face: the juvenile ape look adult humans keep (neoteny)
    {d: 'M-88,-5 a22,22 0 1 1 0.1,0 Z M88,-5 a22,22 0 1 1 0.1,0 Z', c: '#7a4a2a', fill: '#f2c9a0'}, // ears
    {d: 'M0,-85 C60,-85 80,-40 78,0 C76,55 40,85 0,85 C-40,85 -76,55 -78,0 C-80,-40 -60,-85 0,-85 Z', c: '#7a4a2a', fill: '#a8714a'}, // head
    {d: 'M0,-35 C40,-45 58,-5 52,25 C46,60 20,70 0,70 C-20,70 -46,60 -52,25 C-58,-5 -40,-45 0,-35 Z', c: '#7a4a2a', fill: '#f2c9a0'}, // face
    {d: 'M-24,-8 a13,13 0 1 1 0.1,0 Z M24,-8 a13,13 0 1 1 0.1,0 Z', c: K, fill: K}, // big eyes
    {d: 'M-20,-14 a4,4 0 1 1 0.1,0 Z M28,-14 a4,4 0 1 1 0.1,0 Z', c: '#fff', fill: '#fff', w: 3},
    {d: 'M-8,22 L-4,26 M8,22 L4,26', c: K, w: 5},
    {d: 'M-18,42 Q0,56 18,42', c: K},
  ],
  adultApe: [
    // jaw juts out, heavy brow, small eyes: the adult ape look humans grew out of
    {d: 'M-92,-10 a20,20 0 1 1 0.1,0 Z M92,-10 a20,20 0 1 1 0.1,0 Z', c: '#3b2a1e', fill: '#c9a07c'},
    {d: 'M0,-80 C55,-80 78,-45 76,-10 C74,40 62,92 0,95 C-62,92 -74,40 -76,-10 C-78,-45 -55,-80 0,-80 Z', c: '#3b2a1e', fill: '#5a4130'},
    {d: 'M-74,-34 C-35,-58 35,-58 74,-34 L68,-10 C30,-26 -30,-26 -68,-10 Z', c: '#3b2a1e', fill: '#3b2a1e'}, // heavy brow ridge
    {d: 'M0,-8 C62,-10 82,36 76,74 C70,112 30,122 0,122 C-30,122 -70,112 -76,74 C-82,36 -62,-10 0,-8 Z', c: '#3b2a1e', fill: '#c9a07c'}, // jutting jaw
    {d: 'M-40,90 L-30,84 L-20,92 L-10,84 L0,92 L10,84 L20,92 L30,84 L40,90', c: '#fff', w: 6}, // big teeth
    {d: 'M-22,-6 a6,6 0 1 1 0.1,0 Z M22,-6 a6,6 0 1 1 0.1,0 Z', c: K, fill: K},
    {d: 'M-14,30 L-8,36 M14,30 L8,36', c: K, w: 6},
    {d: 'M-30,70 Q0,82 30,70', c: K},
  ],
  // ── Whiteboard Content Producer doodles (owner's package, 2026-10-10) ──
  highChair: [
    // the "giant toddler" scale gag: the boyfriend's head is far too big for a baby high chair
    {d: 'M-60,40 L-95,112 M60,40 L95,112 M-78,78 L78,78', c: K, w: 8}, // splayed legs + footrest
    {d: 'M-62,-40 L-62,40 L62,40 L62,-40', c: K, fill: '#ffe9a8'}, // seat back
    ...place(DUDE, 0, -52, 0.95),
    {d: 'M-100,30 L100,30 L96,48 L-96,48 Z', c: R, fill: '#ff8a93'}, // tray (drawn last, in front of the chin)
    {d: 'M-70,24 a10,6 0 1 1 20,0 M40,22 l14,-10 l6,12', c: Y, w: 6}, // crumbs + a sippy-cup spill
  ],
  dishTower: [
    // a properly LEANING tower: each plate slides further right, the top one about to fall
    {d: 'M-70,96 L70,96 L62,110 L-62,110 Z', c: K, fill: '#e8eef5'},
    {d: 'M-56,70 L84,74 L76,88 L-62,84 Z', c: K, fill: '#e8eef5'},
    {d: 'M-40,44 L98,52 L90,66 L-46,58 Z', c: K, fill: '#e8eef5'},
    {d: 'M-20,16 L112,28 L104,42 L-26,30 Z', c: K, fill: '#e8eef5'},
    {d: 'M4,-14 L124,2 L116,16 L-2,0 Z', c: K, fill: '#e8eef5'},
    {d: 'M34,-50 L136,-26 L126,-12 L26,-36 Z', c: R, fill: '#ffd6da'}, // top plate, tipping
    {d: 'M-10,40 q10,-6 20,0 M30,10 q8,-6 16,2 M-30,66 q10,-6 18,2', c: Y, w: 7}, // food
    {d: 'M140,-50 l14,-8 M146,-30 l16,-2', c: K, w: 5}, // wobble lines
    {d: 'M-60,-30 q-10,-20 6,-34 M-30,-40 q-10,-20 6,-34', c: G, w: 6}, // stink lines
  ],
  clock4am: [
    {d: 'M0,-85 a85,85 0 1 1 -0.1,0 Z', c: K, fill: '#1f2a44'}, // night-blue face
    {d: 'M0,-78 L0,-66 M78,0 L66,0 M0,78 L0,66 M-78,0 L-66,0', c: '#fff'},
    {d: 'M0,0 L0,-62', c: '#fff', w: 8}, // minute hand on 12
    {d: 'M0,0 L36,21', c: Y, w: 10}, // hour hand on 4
    {d: 'M-62,-110 C-80,-90 -70,-60 -42,-58 C-60,-70 -62,-92 -62,-110 Z', c: Y, fill: '#ffe066'}, // moon
    {d: 'M60,-108 l6,12 l12,2 l-10,8 l3,12 l-11,-7 l-11,7 l3,-12 l-10,-8 l12,-2 Z', c: Y, fill: '#ffe066'}, // star
  ],
  goldStars: [
    // gold-star chart for bare-minimum adulting
    {d: 'M-100,-90 L100,-90 L100,100 L-100,100 Z', c: K, fill: '#ffffff'},
    {d: 'M-100,-40 L100,-40 M-100,10 L100,10 M-100,60 L100,60 M-30,-90 L-30,100', c: K, w: 4},
    {d: 'M-88,-62 L-44,-62 M-88,-12 L-44,-12 M-88,38 L-44,38', c: B, w: 6}, // "made bed" / "drank water" / "replied" scribbles
    ...place([{d: 'M0,-90 L24,-30 L88,-28 L38,12 L56,76 L0,40 L-56,76 L-38,12 L-88,-28 L-24,-30 Z', c: Y, fill: '#ffe066', w: 14}], 0, -65, 0.22),
    ...place([{d: 'M0,-90 L24,-30 L88,-28 L38,12 L56,76 L0,40 L-56,76 L-38,12 L-88,-28 L-24,-30 Z', c: Y, fill: '#ffe066', w: 14}], 45, -65, 0.22),
    ...place([{d: 'M0,-90 L24,-30 L88,-28 L38,12 L56,76 L0,40 L-56,76 L-38,12 L-88,-28 L-24,-30 Z', c: Y, fill: '#ffe066', w: 14}], 0, -15, 0.22),
    ...place([{d: 'M0,-90 L24,-30 L88,-28 L38,12 L56,76 L0,40 L-56,76 L-38,12 L-88,-28 L-24,-30 Z', c: Y, fill: '#ffe066', w: 14}], 0, 35, 0.22),
    ...place([{d: 'M0,-90 L24,-30 L88,-28 L38,12 L56,76 L0,40 L-56,76 L-38,12 L-88,-28 L-24,-30 Z', c: Y, fill: '#ffe066', w: 14}], 45, 35, 0.22),
    ...place([{d: 'M0,-90 L24,-30 L88,-28 L38,12 L56,76 L0,40 L-56,76 L-38,12 L-88,-28 L-24,-30 Z', c: Y, fill: '#ffe066', w: 14}], 80, 35, 0.22),
  ],
  dudeApe: [
    // the anchor MUTATES: the hook's boyfriend face, now with baby-ape ears and a fuzzy brow (the callback gag)
    {d: 'M-98,-5 a22,22 0 1 1 0.1,0 Z M98,-5 a22,22 0 1 1 0.1,0 Z', c: '#7a4a2a', fill: '#a8714a'}, // ape ears
    ...DUDE,
    {d: 'M-60,-30 q10,-14 20,0 q10,-14 20,0 q10,-14 20,0 q10,-14 20,0 q10,-14 20,0 q10,-14 20,0', c: '#7a4a2a', w: 8}, // fuzzy brow
    {d: 'M-55,60 q-14,10 -8,22 M55,60 q14,10 8,22 M-70,30 q-12,4 -14,16 M70,30 q12,4 14,16', c: '#7a4a2a', w: 6}, // fur tufts
    ...place([{d: 'M0,-90 L24,-30 L88,-28 L38,12 L56,76 L0,40 L-56,76 L-38,12 L-88,-28 L-24,-30 Z', c: Y, fill: '#ffe066', w: 12}], 80, 70, 0.3), // gold star: "committed"
  ],
  // ── ex005 'sports stats vs what you said' ──
  baseball: [
    {d: 'M0,-85 a85,85 0 1 1 -0.1,0 Z', c: K, fill: '#ffffff'},
    {d: 'M-52,-66 C-20,-30 -20,30 -52,66', c: R, w: 6}, // left seam
    {d: 'M52,-66 C20,-30 20,30 52,66', c: R, w: 6}, // right seam
    {d: 'M-44,-48 l-14,6 M-34,-24 l-15,2 M-32,0 l-15,0 M-34,24 l-15,-2 M-44,48 l-14,-6', c: R, w: 4}, // stitches
    {d: 'M44,-48 l14,6 M34,-24 l15,2 M32,0 l15,0 M34,24 l15,-2 M44,48 l14,-6', c: R, w: 4},
  ],
  statCard: [
    // a trading card full of numbers: "every stat since 2009"
    {d: 'M-70,-100 L70,-100 L70,100 L-70,100 Z', c: B, fill: '#e8f1ff'},
    {d: 'M-54,-84 L54,-84 L54,-10 L-54,-10 Z', c: B, fill: '#ffffff'}, // photo box (left blank: no figures)
    ...place([{d: 'M0,-85 a85,85 0 1 1 -0.1,0 Z', c: R, fill: '#ffffff', w: 14}], 0, -47, 0.3), // ball in the photo box
    {d: 'M-54,12 L-10,12 M14,12 L54,12 M-54,36 L-10,36 M14,36 L54,36 M-54,60 L-10,60 M14,60 L54,60 M-54,84 L-10,84 M14,84 L54,84', c: K, w: 6}, // stat rows
    {d: 'M78,-110 l10,-22 M92,-96 l22,-10 M96,-76 l22,2', c: Y, w: 6}, // shine
  ],
  tv: [
    {d: 'M-95,-65 L95,-65 L95,70 L-95,70 Z', c: K, fill: '#2b3445'},
    {d: 'M-80,-52 L80,-52 L80,56 L-80,56 Z', c: B, fill: '#7fb8ff'}, // screen
    {d: 'M-30,-95 L0,-66 L30,-95', c: K, w: 6}, // antenna
    {d: 'M-50,70 L-60,92 M50,70 L60,92', c: K, w: 8}, // legs
    {d: 'M-10,-18 L-10,22 L24,2 Z', c: '#fff', fill: '#ffffff'}, // play triangle
    {d: 'M-62,40 L-20,40', c: R, w: 7}, // progress bar: "one more episode"
  ],
  controller: [
    {d: 'M-70,-35 L70,-35 C100,-35 110,10 105,45 C100,75 75,80 60,55 L45,35 L-45,35 L-60,55 C-75,80 -100,75 -105,45 C-110,10 -100,-35 -70,-35 Z', c: K, fill: '#cfd8e3'},
    {d: 'M-62,-8 L-62,22 M-77,7 L-47,7', c: K, w: 10},
    {d: 'M52,-6 a8,8 0 1 1 0.1,0 Z', c: R, fill: R},
    {d: 'M72,14 a8,8 0 1 1 0.1,0 Z', c: G, fill: G},
    {d: 'M-12,-18 L12,-18', c: K, w: 6},
  ],
  dishes: [
    // a leaning tower of unwashed plates
    {d: 'M-80,70 L80,70 L72,86 L-72,86 Z', c: K, fill: '#e8eef5'},
    {d: 'M-70,40 L86,46 L78,62 L-76,56 Z', c: K, fill: '#e8eef5'},
    {d: 'M-90,8 L64,22 L58,38 L-94,24 Z', c: K, fill: '#e8eef5'},
    {d: 'M-60,-30 L94,-14 L86,2 L-66,-14 Z', c: K, fill: '#e8eef5'},
    {d: 'M-30,-14 q10,-6 20,0 M30,-4 q8,-6 16,2 M-40,30 q10,-6 18,2', c: Y, w: 7}, // food
    {d: 'M-20,-60 q-10,-20 6,-34 M10,-58 q-10,-20 6,-34 M40,-54 q-10,-20 6,-34', c: G, w: 6}, // stink lines
  ],
  peterHat: [
    {d: 'M-95,40 C-60,-60 40,-90 95,30 C40,10 -40,15 -95,40 Z', c: G, fill: '#7fd18b'},
    {d: 'M-95,40 C-40,22 40,18 95,30', c: '#1e6b3a', w: 9},
    {d: 'M20,-40 C50,-110 95,-120 110,-112 C90,-95 60,-70 30,-30', c: R, fill: '#ff8a93'}, // feather
    {d: 'M30,-34 L100,-110', c: R, w: 4},
  ],
  patient: [
    {d: 'M-95,25 L95,25 L95,40 L-95,40 Z', c: K, fill: '#dfe8f2'}, // exam table
    {d: 'M-80,40 L-80,85 M80,40 L80,85', c: K},                      // legs
    {d: 'M-62,2 a18,18 0 1 1 0.1,0 Z', c: K, fill: '#ffe1c7'},       // head
    {d: 'M-42,8 L50,8', c: K, w: 9},                                 // body lying down
    {d: 'M-25,8 L-5,-8 L15,8', c: K},                                // arm resting
    {d: 'M50,8 L78,4 M50,8 L76,16', c: K},                           // legs
    {d: 'M-20,-25 Q20,-45 60,-22 L60,20 L-20,20 Z', c: B, fill: '#bfe0ff'}, // blanket
    {d: 'M40,-95 L95,-95 L95,-55 L40,-55 Z', c: K, fill: '#eef7ee'},  // monitor
    {d: 'M45,-75 L58,-75 L63,-88 L70,-62 L76,-75 L90,-75', c: G, w: 5}, // heartbeat
  ],
  hourglass: [
    {d: 'M-55,-90 L55,-90 M-55,90 L55,90', c: K, w: 10},
    {d: 'M-45,-90 C-45,-30 -8,-15 -8,0 C-8,15 -45,30 -45,90 M45,-90 C45,-30 8,-15 8,0 C8,15 45,30 45,90', c: K},
    {d: 'M-30,-50 L30,-50 C20,-30 8,-18 0,-10 C-8,-18 -20,-30 -30,-50 Z', c: Y, fill: '#ffd36b'},
    {d: 'M-34,85 C-25,55 -10,45 0,40 C10,45 25,55 34,85 Z', c: Y, fill: '#ffd36b'},
    {d: 'M0,-10 L0,40', c: Y, w: 4},
  ],
  icewater: [
    {d: 'M-90,-10 L90,-10 L72,90 L-72,90 Z', c: K, fill: '#ffffff'},  // tub
    {d: 'M-86,15 q22,-12 43,0 q22,12 43,0 q22,-12 43,0 q22,12 43,0', c: B, w: 6}, // water line
    {d: 'M-84,22 L84,22 L72,88 L-72,88 Z', c: B, fill: '#a9d2ff'},    // water
    {d: 'M-60,30 l26,0 l0,24 l-26,0 Z M30,40 l24,0 l0,22 l-24,0 Z', c: '#5aa7e6', fill: '#e8f6ff'}, // ice cubes
    {d: 'M-20,-95 C-15,-60 -10,-30 -8,30 M22,-95 C18,-60 16,-30 14,30', c: K, w: 8}, // arm going in
    {d: 'M-8,30 C-10,48 14,48 14,30', c: K},                         // hand under water
    {d: 'M-75,-60 l10,10 M-65,-60 l-10,10 M-70,-65 l0,20 M70,-70 l10,10 M80,-70 l-10,10 M75,-75 l0,20', c: B, w: 5}, // cold sparkles
  ],
  snapshots: [
    {d: 'M-95,-70 L-10,-82 L2,30 L-83,42 Z', c: K, fill: '#ffffff'},   // photo 1 (tilted)
    {d: 'M-86,-60 L-18,-70 L-10,0 L-78,10 Z', c: R, fill: '#ffd6da'},  // its picture: the peak
    {d: 'M-72,-5 L-56,-40 L-44,-20 L-30,-50', c: R, w: 6},
    {d: 'M10,-60 L95,-70 L104,42 L19,52 Z', c: K, fill: '#ffffff'},    // photo 2
    {d: 'M18,-50 L87,-58 L93,10 L24,18 Z', c: B, fill: '#cfe6ff'},     // its picture: the end
    {d: 'M30,0 L50,-20 L65,-10 L82,-40 M74,-42 L84,-42 L84,-32', c: B, w: 6},
  ],
};

const tfOf = (s: Stroke) => (s.at ? `translate(${s.at[0]},${s.at[1]}) scale(${s.at[2]})` : undefined);

// schema as a picture: the brain covered in little hooks that new facts can hang on (ex005 video critic)
ICONS.hookBrain = [
  ...ICONS.brain,
  {d: 'M-70,-95 l0,22 q0,14 12,14 q12,0 12,-12 M-5,-112 l0,22 q0,14 12,14 q12,0 12,-12 M60,-95 l0,22 q0,14 12,14 q12,0 12,-12', c: K, w: 7},
  {d: 'M-112,10 l0,22 q0,14 12,14 q12,0 12,-12 M100,20 l0,22 q0,14 12,14 q12,0 12,-12 M-20,82 l0,22 q0,14 12,14 q12,0 12,-12', c: K, w: 7},
];

/**
 * Draws an icon on at `progress` 0→1 (strokes sequentially over the first 85%, fills fade in last).
 * Uses pathLength=1 so dash-offset animation works for any path.
 */
export const Doodle: React.FC<{name: string; progress: number; x: number; y: number; size?: number; pen?: PenRef}> = ({
  name,
  progress,
  x,
  y,
  size = 1,
  pen,
}) => {
  const strokes = ICONS[name] ?? ICONS.question;
  const smooth = useBoardStyle() === 'smooth';
  const drawP = Math.min(1, progress / 0.85);
  const fillP = Math.max(0, (progress - 0.7) / 0.3);
  const n = strokes.length;
  // smooth: strokes overlap (each starts before the previous ends) and ease in/out, so the hand never stops dead
  const span = Math.min(1, 2.2 / n);
  const localOf = (i: number) =>
    smooth
      ? easeInOut(Math.min(1, Math.max(0, (progress / 0.9 - (i / n) * (1 - span)) / span)))
      : Math.min(1, Math.max(0, drawP * n - i));
  // smooth: a shape's colour floods in as soon as its own outline closes, not all at the end
  const fillOf = (i: number) => (smooth ? easeInOut(Math.min(1, Math.max(0, (localOf(i) - 0.55) / 0.45))) : fillP);
  return (
    <g transform={`translate(${x},${y}) scale(${size})`}>
      {/* smooth: a soft offset shadow from the shapes themselves (a CSS drop-shadow filter is ~3× slower to render) */}
      {smooth && strokes.map((s, i) =>
        s.fill ? <path key={`sh${i}`} d={s.d} transform={`translate(0,${4 / size}) ${tfOf(s) ?? ''}`} fill="#283040" opacity={0.08 * fillOf(i)} stroke="none" /> : null,
      )}
      {strokes.map((s, i) =>
        s.fill ? <path key={`f${i}`} d={s.d} transform={tfOf(s)} fill={s.fill} opacity={fillOf(i)} stroke="none" /> : null,
      )}
      {strokes.map((s, i) => {
        const local = localOf(i);
        if (local <= 0) return null;
        if (pen && local < 1) {
          const q = pathPoint(s.d, local);
          const p = s.at ? {x: s.at[0] + q.x * s.at[2], y: s.at[1] + q.y * s.at[2]} : q;
          pen.pt = {x: x + p.x * size, y: y + p.y * size, color: s.c ?? '#2b2b2b'};
        }
        return (
          <path
            key={i}
            d={s.d}
            transform={tfOf(s)}
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - local}
            fill="none"
            stroke={s.c ?? '#2b2b2b'}
            strokeWidth={s.w ?? 7}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      })}
    </g>
  );
};
