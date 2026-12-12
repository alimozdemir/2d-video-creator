import type { Figure, FigureLook, FigureMove, Rink } from '../../../engine/figure-types.ts';
import type { Fx, Motion, Placement, SceneConfig } from '../../../engine/types.ts';
import { driveCarriage, standWithDog, walkDog } from '../../../scenario/animals.ts';
import { strides } from '../../../engine/gait.ts';

/**
 * Round ice rink in the city center on a winter evening, with a Christmas tree on its own podium in the middle.
 * People fetch skates at the left hut, step on at the IN gate, skate, leave at the UT gate and go for hot chocolate.
 * 60 s loop. The helpers only write out repetitive entries; the exported scene is plain data.
 */
const rink: Rink = {
  layer: 'square', x: 0, y: 430, radius: 850, edge: 900, riser: 22, tilt: 0.36, entry: -153, exit: -27,
  // clear of the hut's wall while passing from behind it to in front of it
  arrive: [[-1105, 34], [-1050, 24], [-975, -40], [-932, -170], [-915, -290]],
  leave: [[915, -290], [932, -170], [975, -40], [1050, 24], [1105, 34]],
};
/** Height in the frame of a point on the ice plane, `depth` cm away from the rink's center. */
const planeY = (depth: number) => rink.y + rink.tilt * depth;
const FOOT = rink.y - rink.tilt * rink.edge - rink.riser;

const placements: Placement[] = [];
const fx: Fx[] = [];
/** Puts something on the square around the rink, sorted by depth together with the skaters. */
const put = (asset: string, x: number, depth: number, extra: Partial<Placement> = {}) => placements.push({ asset, layer: 'square', x, y: planeY(depth) - rink.riser, z: -planeY(depth), ...extra });

// ---- city behind the square ------------------------------------------------
([
  [-1480, { width: 620, tone: 3, floors: 4, sign: '', seed: 3 }], [-905, { width: 560, tone: 4, floors: 5, sign: '', seed: 4 }], [-345, { width: 580, tone: -1, floors: 4, sign: 'VARUHUS', seed: 1 }],
  [215, { width: 560, tone: 5, floors: 3, sign: '', tower: true, seed: 6 }], [785, { width: 600, tone: 6, floors: 5, sign: 'BIO', seed: 7 }], [1390, { width: 630, tone: 3, floors: 4, sign: '', seed: 8 }],
] as [number, Record<string, unknown>][]).forEach(([x, params]) => placements.push({ asset: 'architecture/city-facade', params, layer: 'city', x, y: 842, scale: 0.96 }));
[-1330, -1010, -690, 690, 1010, 1330].forEach((x, i) => placements.push({ asset: 'nature/light-tree', params: { seed: 2 + i, height: 400 }, layer: 'back', x, y: 826, z: -826, scale: 0.92, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.3, cycles: 15 + i, size: 44 }] }));
for (const x of [-1170, -520, 520, 1170]) placements.push({ asset: 'props/globe-lamp', layer: 'back', x, y: 812, z: -812, scale: 0.86 });

// ---- the rink ----------------------------------------------------------------
placements.push({ asset: 'architecture/ice-rink', params: { gates: [rink.entry, rink.exit] }, layer: 'square', x: rink.x, y: FOOT, z: -6000 });
// the openings are 24 degrees wide, enough for two people side by side
for (let from = -15; from < 195; from += 15) placements.push({ asset: 'architecture/rink-rail', params: { from, to: from + 15 }, layer: 'square', x: rink.x, y: FOOT, z: -planeY(880 * Math.sin(((from + 8) * Math.PI) / 180)) });
for (let from = -141; from < -39; from += 17) placements.push({ asset: 'architecture/rink-rail', params: { from, to: from + 17 }, layer: 'square', x: rink.x, y: FOOT, z: -planeY(880 * Math.sin(((from + 8) * Math.PI) / 180)) });
placements.push({ asset: 'architecture/round-podium', layer: 'square', x: rink.x, y: rink.y - rink.tilt * 160, z: -rink.y, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.25, cycles: 18, size: 30 }] });
placements.push({ asset: 'nature/christmas-tree', params: { height: 590, width: 320, foot: false, seed: 9 }, layer: 'square', x: rink.x, y: rink.y + 44, z: -rink.y + 0.1, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.4, cycles: 24, size: 34 }] });

// ---- around it -----------------------------------------------------------------
put('architecture/rink-hut', -1180, -190, { params: { goods: 'skates', sign: 'SKRIDSKOR' }, motions: [{ part: 'head', kind: 'gesture', degrees: 6, at: [6, 33], duration: 5, hold: 0.6 }] });
put('architecture/rink-hut', 1180, -190, { params: { goods: 'cocoa', sign: 'CHOKLAD', seed: 2 }, motions: [{ part: 'head', kind: 'gesture', degrees: -6, at: [17, 46], duration: 5, hold: 0.6 }] });
// on the deck behind each opening, so they never hide anyone who steps on or off
put('props/gate-sign', -852, -262, { params: { text: 'IN', arrow: 'right' }, y: planeY(-262) });
put('props/gate-sign', 852, -262, { params: { text: 'UT', arrow: 'right', tone: 0 }, y: planeY(-262) });
put('furniture/park-bench', -1120, -650);
put('furniture/park-bench', 1120, -650);

const idle = (seed: number): Motion[] => [
  { part: 'torso', kind: 'breathe', amount: 0.012, cycles: 14 + (seed % 4), phase: (seed % 7) / 7 }, { part: 'torso', kind: 'sway', degrees: 0.6, cycles: 3 + (seed % 3), phase: (seed % 11) / 11 },
  { part: 'head', kind: 'gesture', degrees: seed % 2 ? 5 : -5, at: [(seed * 7) % 17, 38 + (seed * 5) % 14], duration: 4.5, hold: 0.6 },
];
const person = (x: number, depth: number, seed: number, look: Record<string, unknown>, extra: Motion[] = []) => put('characters/townsperson', x, depth, { params: { seed, ...look }, scale: 1 - depth * 0.000118, shadow: 27 * (((look.height as number | undefined) ?? 170) / 170), motions: [...idle(seed), ...extra] });
/** Raise the right hand, wave, lower it. */
const wave = (at: number[]): Motion[] => [{ part: 'armR', kind: 'reach', elbow: 'waveElbow', wrist: 'waveWrist', at, duration: 3.4, hold: 0.6, upright: false }, { part: 'foreR', kind: 'swing', degrees: 16, cycles: 84, at, duration: 3.4 }];
// watching from the far side, faces toward the ice
person(-430, 925, 3, { coat: 1, accent: 0, hat: 'beanie', hair: 'short', look: 0.4 });
person(-374, 920, 8, { coat: 4, accent: 5, hat: 'bobble', hairTone: 'straw', look: 0.3 }, wave([13]));
person(330, 935, 5, { coat: 3, accent: 1, hat: 'fur', hair: 'short', look: -0.4 });
person(384, 930, 10, { height: 112, coat: 0, accent: 3, hat: 'bobble', hair: 'braid', hairTone: 'straw', look: -0.4 }, wave([34]));
// queue at the skate hut and at the chocolate hut
person(-1215, -330, 7, { view: 'back', coat: 2, accent: 5, hat: 'bobble', hairTone: 'wood' });
person(-1290, -345, 12, { view: 'back', coat: 5, accent: 3, hat: 'beanie', hair: 'short', height: 180 });
person(1130, -330, 9, { view: 'back', coat: 0, accent: 5, hat: 'bobble', hairTone: 'straw' });
person(1205, -335, 14, { view: 'back', coat: 3, accent: 1, hat: 'fur', hair: 'short', height: 180 });
// two friends with hot chocolate, and a parent watching from the front
person(560, -985, 6, { coat: 4, accent: 1, hat: 'hood', hairTone: 'hair', hold: 'cup', look: 0.8 }, [{ part: 'armR', kind: 'reach', elbow: 'sipElbow', wrist: 'sipWrist', at: [9, 40], duration: 4, hold: 0.35, turn: 10 }]);
person(654, -990, 15, { coat: 1, accent: 5, hat: 'bobble', hairTone: 'straw', hold: 'cup', look: -0.8 }, [{ part: 'armR', kind: 'reach', elbow: 'sipElbow', wrist: 'sipWrist', at: [22, 51], duration: 4, hold: 0.35, turn: 10 }]);
person(-560, -985, 11, { view: 'back', coat: 5, accent: 0, hat: 'beanie', hair: 'short', height: 178 }, wave([27]));
// someone rests at the left front with a husky that loves the snow
placements.push(standWithDog({ breed: 'husky', coat: 3, accent: 1, hat: 'beanie', hair: 'long', hairTone: 'wood', dogAccent: 0, look: 0.7, seed: 4 }, { x: -905, y: planeY(-985) - rink.riser, scale: 1 + 985 * 0.000118 }, idle(4)));
// a pair of horses takes guests round the square. Their lane lies between the pavement and the people who watch
placements.push(driveCarriage({ horses: 2, horse: 'bay', paint: 0, guests: [{ coat: 2, accent: 0, hairTone: 'straw' }, { coat: 1, accent: 5, hat: 'fur', hair: 'short' }], seed: 2 }, { layer: 'back', y: 766, scale: 0.86, right: true, offset: 0.3, pace: 5400 }));
// passers-by on the far pavement, one with a poodle
placements.push(walkDog({ breed: 'poodle', dogColor: 2, dogAccent: 4, coat: 4, accent: 5, hat: 'fur', hairTone: 'hair' }, { layer: 'back', y: 792, scale: 0.84, right: false, offset: 0.12, pace: 3700 }));
for (const [y, right, offset, look] of [
  [806, true, 0.1, { coat: 2, accent: 3, hat: 'bobble', hold: 'bag' }], [802, true, 0.112, { coat: 1, accent: 0, hat: 'beanie', hair: 'short', beard: true, height: 180 }], [794, false, 0.45, { coat: 0, accent: 5, hat: 'hood', hold: 'gift' }], [797, false, 0.8, { coat: 3, accent: 1, hat: 'fur', hair: 'short', length: 1, height: 180 }],
] as [number, boolean, number, Record<string, unknown>][]) {
  const k = ((look.height as number | undefined) ?? 170) / 170, pace = 3700;
  placements.push({ asset: 'characters/walker', params: look, layer: 'back', x: right ? -pace / 2 : pace / 2, y, z: -y, scale: 0.84, flip: !right, shadow: 27 * k, travel: { distance: right ? pace : -pace, cycles: 1, offset, gait: { cycles: strides(pace, 0.84, k), armDegrees: look.hold === 'gift' ? 0 : look.hold ? 9 : 19, level: ['handR'] } } });
}

// ---- skaters ---------------------------------------------------------------------
const figures: Figure[] = [];
const skater = (look: Partial<FigureLook>, move: FigureMove) => figures.push({ look: { height: 170, coat: 0, accent: 1, hat: 'bobble', hair: 'long', hairTone: 'hair', ...look }, move, seed: figures.length * 5 + 3 });
/** Strokes per loop for a natural push length. */
const strokes = (radius: number, laps: number, length = 330) => Math.round((2 * Math.PI * radius * laps) / length);
const lap = (radius: number, laps: number, start: number, extra: Partial<Extract<FigureMove, { kind: 'lap' }>> = {}, length = 330): FigureMove => ({ kind: 'lap', radius, laps, start, strokes: strokes(radius, laps, length), arms: 'swing', ...extra });

// innermost, close to the podium: a figure skater who stops for pirouettes in front of the tree
skater({ coat: 4, accent: 5, hat: 'none', hair: 'braid', hairTone: 'straw', skirt: true }, lap(285, 4, 355, { arms: 'out', spins: { at: [10, 40], duration: 4.5, turns: 7 } }, 300));
// inner lane
skater({ coat: 1, accent: 0, hat: 'beanie', hair: 'short', darkSkates: true, height: 180 }, lap(430, 5, 20, { arms: 'back' }));
skater({ coat: 2, accent: 3, hat: 'bobble', hairTone: 'wood' }, lap(430, 5, 115));
skater({ coat: 3, accent: 5, hat: 'none', hair: 'short', darkSkates: true, height: 176 }, lap(430, 5, 205));
skater({ coat: 0, accent: 5, hat: 'bobble', hairTone: 'straw', skirt: true }, lap(430, 5, 290, { arms: 'out' }));
// middle lane: a couple hand in hand, and single skaters
const couple = { gap: 54, height: 84 };
skater({ coat: 5, accent: 0, hat: 'bobble', hairTone: 'hair', skirt: true, height: 168 }, { ...lap(543, 4, 40, { hold: { side: 'right', ...couple } }), strokes: 42 } as FigureMove);
skater({ coat: 1, accent: 2, hat: 'beanie', hair: 'short', darkSkates: true, height: 182 }, { ...lap(597, 4, 40, { hold: { side: 'left', ...couple } }), strokes: 42 } as FigureMove);
skater({ coat: 0, accent: 1, hat: 'beanie', hair: 'short', hairTone: 'wood', darkSkates: true }, lap(570, 4, 112));
skater({ coat: 3, accent: 0, hat: 'bobble', hairTone: 'straw' }, lap(570, 4, 184, { arms: 'back' }));
skater({ coat: 2, accent: 5, hat: 'none', hair: 'long' }, lap(570, 4, 256));
skater({ height: 118, coat: 4, accent: 1, hat: 'helmet', hair: 'short' }, lap(570, 4, 318, { arms: 'out' }, 210));
// outer lane: a parent holds a child's hand
const family = { gap: 48, height: 70 };
skater({ height: 112, coat: 0, accent: 3, hat: 'helmet', hair: 'braid', hairTone: 'straw' }, { ...lap(682, 3, 70, { hold: { side: 'right', ...family } }), strokes: 58 } as FigureMove);
skater({ coat: 3, accent: 5, hat: 'bobble', hairTone: 'straw' }, { ...lap(730, 3, 70, { hold: { side: 'left', ...family } }), strokes: 42 } as FigureMove);
skater({ coat: 5, accent: 3, hat: 'beanie', hair: 'short', darkSkates: true, height: 178 }, lap(706, 3, 160, { arms: 'back' }));
skater({ height: 124, coat: 2, accent: 0, hat: 'helmet', hair: 'long', hairTone: 'wood' }, lap(706, 3, 235, {}, 230));
skater({ coat: 1, accent: 5, hat: 'bobble', hairTone: 'wood', skirt: true }, lap(706, 3, 310));
// visitors: one steps onto the ice every ten seconds, and one leaves every ten seconds
const visit = (offset: number, look: Partial<FigureLook>, extra: Partial<Extract<FigureMove, { kind: 'visit' }>> = {}) => skater(look, { kind: 'visit', offset, laps: 1, radius: 806, arms: 'swing', ...extra });
visit(0, { coat: 0, accent: 5, hat: 'bobble', hairTone: 'hair' });
visit(10, { coat: 3, accent: 1, hat: 'beanie', hair: 'short', darkSkates: true, height: 180 });
visit(20, { height: 116, coat: 2, accent: 3, hat: 'helmet', hair: 'short' }, { side: -24, hold: { side: 'right', gap: 48, height: 70 } });
visit(20, { coat: 4, accent: 0, hat: 'bobble', hairTone: 'straw' }, { side: 24, hold: { side: 'left', gap: 48, height: 70 } });
visit(30, { coat: 5, accent: 2, hat: 'beanie', hair: 'short', hairTone: 'wood', darkSkates: true, height: 176 });
visit(40, { coat: 1, accent: 1, hat: 'bobble', hairTone: 'straw', skirt: true });
visit(50, { coat: 2, accent: 0, hat: 'none', hair: 'short', darkSkates: true });
// lacing up before, resting after
skater({ coat: 3, accent: 0, hat: 'beanie', hair: 'short', darkSkates: true }, { kind: 'sit', x: -1160, depth: -662, yaw: -78, act: 'lace' });
skater({ height: 120, coat: 0, accent: 1, hat: 'helmet', hair: 'braid', hairTone: 'straw' }, { kind: 'sit', x: -1085, depth: -662, yaw: -100, act: 'rest' });
skater({ coat: 4, accent: 5, hat: 'bobble', hairTone: 'wood' }, { kind: 'sit', x: 1085, depth: -662, yaw: -80, act: 'rest' });
skater({ coat: 1, accent: 3, hat: 'beanie', hair: 'short', darkSkates: true }, { kind: 'sit', x: 1156, depth: -662, yaw: -102, act: 'rest' });

// ---- light, smoke and snow -----------------------------------------------------------
const W = 3300;
fx.push(
  { type: 'gradient', layer: 'sky', x: 0, y: 760, width: W, height: 1660, color: 'color.skyBottom', stops: [[0, 0.1], [0.6, 1]] },
  { type: 'fog', layer: 'sky', x: 0, y: 1150, width: 3600, height: 900, cycles: 1, opacity: 0.4 },
  { type: 'snow', layer: 'sky', x: 0, y: 760, width: 3500, height: 1800, count: 260, radius: [1.3, 2.3], speed: 3, swing: 14, opacity: 0.6, seed: 1 },
  { type: 'gradient', layer: 'city', x: 0, y: 1180, width: W, height: 800, color: 'color.skyBottom', blend: 'multiply', stops: [[0, 0.6], [0.7, 0.25], [1, 0.1]] },
  { type: 'gradient', layer: 'city', z: 1010, x: 0, y: 960, width: W, height: 260, color: 'color.glow', blend: 'screen', stops: [[0, 0], [1, 0.3]] },
  { type: 'snow', layer: 'back', x: 0, y: 760, width: 3500, height: 1800, count: 320, radius: [1.5, 2.8], speed: 4, swing: 18, opacity: 0.7, seed: 2 },
  // evening on the snow, darker toward the viewer
  { type: 'gradient', layer: 'square', z: -9000, x: 0, y: 420, width: W, height: 900, color: 'color.skyBottom', blend: 'multiply', stops: [[0, 0], [0.22, 0.34], [1, 0.75]] },
  // light on the ice: from the tree and the railing
  { type: 'gradient', layer: 'square', z: -5900, x: 0, y: 420, width: W, height: 900, color: 'color.skyBottom', blend: 'multiply', stops: [[0, 0], [0.2, 0.14], [1, 0.3]] },
  { type: 'light', layer: 'square', z: -5800, x: 0, y: 400, width: 1180, height: 460, opacity: 0.62 },
  { type: 'light', layer: 'square', z: -5800, x: 0, y: 300, width: 300, height: 360, opacity: 0.35 },
  ...[-1165, 1165].map((x): Fx => ({ type: 'light', layer: 'square', z: -5800, x, y: 318, width: 620, height: 210, opacity: 0.75 })),
  ...[-1165, 1165].map((x): Fx => ({ type: 'light', layer: 'square', z: -planeY(-190) + 0.2, x, y: 470, width: 520, height: 380, opacity: 0.28 })),
  { type: 'steam', layer: 'square', z: -planeY(-190) + 0.3, x: 1270, y: 470, width: 60, height: 120, cycles: 9, opacity: 0.6 },
  { type: 'light', layer: 'square', z: -rink.y + 0.2, x: 0, y: 740, width: 640, height: 760, opacity: 0.2 },
  { type: 'snow', layer: 'square', x: 0, y: 740, width: 3500, height: 1800, count: 260, radius: [1.8, 3.6], speed: 5, swing: 24, opacity: 0.8, seed: 3 },
  { type: 'snow', layer: 'air', x: 0, y: 740, width: 3500, height: 1900, count: 60, radius: [4, 7.5], speed: 8, swing: 50, opacity: 0.75, seed: 5 },
  { type: 'vignette', layer: 'air', x: 0, y: 760, width: 2900, height: 1660, radius: 0.43, opacity: 0.55 },
);

export const scene: SceneConfig = {
  name: 'city-ice-rink',
  style: '2d',
  type: 'exterior',
  loopSeconds: 60,
  size: { width: 1920, height: 1080 },
  camera: { width: 2700, depth: 3000, drift: { x: 40, y: 6, cyclesX: 1, cyclesY: 2 } },
  layers: [{ id: 'sky', z: -9000 }, { id: 'city', z: -1100 }, { id: 'back', z: 0 }, { id: 'square', z: 0 }, { id: 'air', z: 0 }],
  placements: [
    { asset: 'architecture/plaza', params: { width: 3300, depth: 880 }, layer: 'back', x: 0, y: -24, z: -10000 },
    ...placements,
  ],
  fx,
  rink,
  figures,
};
