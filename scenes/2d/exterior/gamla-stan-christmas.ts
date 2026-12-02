import type { Fx, Motion, Placement, SceneConfig } from '../../../engine/types.ts';

/**
 * Christmas market on Stortorget, Gamla Stan, wide view on a snowy night. 60 s loop.
 * The helpers below only write out repetitive entries; the exported scene is plain data.
 */
const placements: Placement[] = [];
const fx: Fx[] = [];
const GROUND = 494;

/** On the square, whoever stands lower in the frame is nearer. */
const depthOf = (y: number) => -y;

// ---- houses ----------------------------------------------------------------
const houses: [x: number, params: Record<string, unknown>][] = [
  [-1545, { width: 330, facade: 6, gable: 'mansard', quoins: false, seed: 11, lit: 0.6, floorHeight: 198 }],
  [-1215, { width: 320, facade: 3, gable: 'triangle', quoins: true, seed: 12, lit: 0.7, floorHeight: 190 }],
  [-875, { width: 352, facade: 0, gable: 'stepped', quoins: true, seed: 13, lit: 0.75, floorHeight: 208 }],
  [-537, { width: 318, facade: 1, gable: 'bell', quoins: true, seed: 14, lit: 0.7, floorHeight: 203 }],
  [-226, { width: 300, facade: 2, gable: 'stepped', quoins: false, seed: 15, lit: 0.65, floorHeight: 182 }],
  [88, { width: 322, facade: 4, gable: 'mansard', quoins: false, seed: 16, lit: 0.7, floorHeight: 208 }],
  [398, { width: 292, facade: 5, gable: 'triangle', quoins: false, seed: 17, lit: 0.7, floorHeight: 188 }],
  [980, { width: 330, facade: 4, gable: 'bell', quoins: true, seed: 18, lit: 0.7, floorHeight: 205 }],
  [1310, { width: 326, facade: 5, gable: 'stepped', quoins: false, seed: 19, lit: 0.65, floorHeight: 184 }],
  [1630, { width: 310, facade: 2, gable: 'mansard', quoins: false, seed: 20, lit: 0.6, floorHeight: 198 }],
];
houses.forEach(([x, params], i) => {
  placements.push({ asset: 'architecture/gable-house', params, layer: 'houses', x, y: GROUND, hide: ['lights'] });
  // lit windows again above the dusk tint, shimmering like candlelight
  placements.push({ asset: 'architecture/gable-house', params, layer: 'houses', x, y: GROUND, z: 1100, show: ['lights'], blend: 'boost', strength: 1.25, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.4, cycles: 9 + (i % 4) * 2, size: 90 }] });
});
for (const [from, to, sag] of [[-2020, -1380, 80], [-1380, -698, 84], [-698, -77, 76], [544, 815, 34], [815, 1146, 44], [1146, 1780, 80]]) {
  placements.push({ asset: 'props/string-lights', params: { width: to - from, sag }, layer: 'houses', z: 1200, x: (from + to) / 2, y: 1030 - sag - 70, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.32, cycles: 22, size: 46 }] });
}
// chimney smoke
for (const [x, y] of [[-975, 1445], [-643, 1330], [1084, 1330]]) fx.push({ type: 'steam', layer: 'houses', z: -1, x, y, width: 130, height: 330, cycles: 5, opacity: 0.8 });

// ---- people ----------------------------------------------------------------
type Look = Record<string, unknown>;
/** Quiet life: breathing, small head movements, a sip or a wave. */
function idle(seed: number, look: Look): Motion[] {
  const own: Motion[] = [
    { part: 'torso', kind: 'breathe', amount: 0.018, cycles: 13 + (seed % 5), phase: (seed % 7) / 7 },
    { part: 'torso', kind: 'sway', degrees: 0.9, cycles: 3 + (seed % 4), phase: (seed % 11) / 11 },
    { part: 'head', kind: 'sway', degrees: 4, cycles: 4 + (seed % 5), phase: (seed % 13) / 13 },
  ];
  const first = 4 + (seed * 7) % 22;
  if (look.hold === 'cup') own.push({ part: 'armR', kind: 'gesture', degrees: -20, at: [first, first + 29], duration: 3.5 }, { part: 'head', kind: 'gesture', degrees: 5, at: [first + 0.4, first + 29.4], duration: 2.8 });
  if (look.hold === 'wave') own.push({ part: 'armR', kind: 'swing', degrees: 13, cycles: 54 });
  return own;
}
function person(x: number, y: number, look: Look, { scale = 1, flip = false, layer = 'square' } = {}) {
  const seed = (look.seed as number | undefined) ?? Math.round(Math.abs(x) + y);
  placements.push({ asset: 'characters/townsperson', params: { seed, ...look }, layer, x, y, z: depthOf(y), scale, flip, shadow: 38 * ((look.height as number | undefined) ?? 170) / 170, motions: idle(seed, look) });
}
/** Someone who walks across the square, out of view at both ends. */
function walker(y: number, look: Look, { right, cycles, offset, scale = 1.06, layer = 'square' }: { right: boolean; cycles: number; offset: number; scale?: number; layer?: string }) {
  const height = (look.height as number | undefined) ?? 170;
  const distance = 3900, start = 1950;
  const strides = Math.round((distance * cycles) / (height * 0.62 * scale)); // full left-right strides per loop
  const free = !look.hold || look.hold === 'none';
  placements.push({
    asset: 'characters/townsperson', params: { look: right ? 0.9 : -0.9, seed: 4, ...look, pose: 'stand' }, layer, z: depthOf(y), y, scale, shadow: 38 * (height / 170),
    x: right ? -start : start,
    travel: { distance: right ? distance : -distance, cycles, offset, bob: { height: 3 * (height / 170), cyclesSteps: strides * 2 } },
    motions: [
      { part: 'legL', kind: 'swing', degrees: 15, cycles: strides }, { part: 'legR', kind: 'swing', degrees: -15, cycles: strides },
      { part: 'armL', kind: 'swing', degrees: -11, cycles: strides }, ...(free ? [{ part: 'armR', kind: 'swing', degrees: 11, cycles: strides } as Motion] : []),
      { part: 'torso', kind: 'swing', degrees: 1.6, cycles: strides, phase: 0.25 }, { part: 'head', kind: 'sway', degrees: 3, cycles: 5 },
    ],
  });
}

// ---- stalls ----------------------------------------------------------------
function stall(x: number, y: number, params: Look & { width: number }, vendor: Look, scale = 1.12) {
  const w = params.width * scale, z = depthOf(y), seed = params.seed as number;
  const steams = params.goods === 'glogg' || params.goods === 'sausage';
  placements.push(
    { asset: 'furniture/market-stall', params: { ...params, part: 'back' }, layer: 'square', x, y, z: z - 0.3, scale, shadow: params.width * 0.6 },
    { asset: 'characters/townsperson', params: { apron: true, ...vendor }, layer: 'square', x: x + w * 0.1, y: y + 24, z: z - 0.2, scale, motions: idle(seed * 5, vendor) },
    { asset: 'furniture/market-stall', params: { ...params, part: 'front' }, layer: 'square', x, y, z: z - 0.1, scale, hide: steams ? ['steam'] : [], motions: [{ part: 'lights', kind: 'twinkle', amount: 0.4, cycles: 17 + (seed % 5), size: 34 }] },
  );
  const flicker = { seed, strength: params.goods === 'candles' ? 0.16 : 0.06 };
  fx.push(
    { type: 'light', layer: 'square', z: z - 0.4, x, y: y - 14, width: w * 1.84, height: 184, opacity: 0.75, flicker },
    { type: 'light', layer: 'square', z: z - 0.05, x, y: y + 160 * scale, width: w * 1.5, height: 380, opacity: 0.36, flicker },
  );
  if (steams) fx.push({ type: 'steam', layer: 'square', z: z - 0.06, x: x - w * 0.5 + (params.goods === 'glogg' ? 78 : 84), y: y + 150 * scale, width: 70, height: 130, cycles: 9, opacity: 0.75 });
}
stall(-1395, 372, { goods: 'candles', sign: 'LJUS', seed: 3, width: 290 }, { coat: 4, accent: 1, hat: 'bobble', hairTone: 'straw' });
stall(-1010, 396, { goods: 'cookies', sign: 'PEPPARKAKOR', seed: 5, width: 320 }, { coat: 3, accent: 0, hat: 'beanie', hair: 'braid', hairTone: 'wood' });
stall(-622, 396, { goods: 'glogg', sign: 'GLÖGG', seed: 7, width: 310 }, { coat: 1, accent: 0, hat: 'fur', hair: 'short', seed: 3, hold: 'wave' });
stall(738, 396, { goods: 'crafts', sign: 'HANTVERK', seed: 9, width: 320 }, { coat: 2, accent: 3, hat: 'bobble', hairTone: 'straw' });
stall(1112, 396, { goods: 'sausage', sign: 'KORV', seed: 11, width: 300 }, { coat: 0, accent: 5, hat: 'beanie', hair: 'short', seed: 6 });
stall(1476, 372, { goods: 'candy', sign: 'POLKAGRIS', seed: 13, width: 300 }, { coat: 5, accent: 0, hat: 'bobble', hairTone: 'wood' });

// ---- things on the square --------------------------------------------------
const thing = (asset: string, x: number, y: number, extra: Partial<Placement> = {}) => placements.push({ asset, layer: 'square', x, y, z: depthOf(y), ...extra });
thing('nature/christmas-tree', 60, 330, { params: { height: 1060, width: 530 }, shadow: 250, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.42, cycles: 26, size: 38 }, { part: 'star', kind: 'flicker', seed: 21, strength: 0.08 }] });
thing('props/stone-well', 424, 316, { scale: 0.98, shadow: 140 });
thing('props/tree-rack', -330, 400, { params: { width: 250, seed: 4 }, scale: 0.95, shadow: 130 });
for (const x of [-812, 926]) thing('props/street-lamp', x, 352, { params: { height: 440 }, shadow: 26, motions: [{ part: 'lights', kind: 'flicker', seed: 30 + (x > 0 ? 1 : 0), strength: 0.05 }] });
thing('props/julbock', -300, 236, { params: { height: 215 }, scale: 1.05, shadow: 100 });
thing('props/snowman', 1010, 172, { scale: 1.05, shadow: 50 });
for (const [x, y] of [[-560, 226], [-806, 186], [1240, 210]]) {
  thing('props/barrel-table', x, y, { scale: 1.08, shadow: 42 });
  fx.push({ type: 'light', layer: 'square', z: depthOf(y) - 0.5, x, y, width: 380, height: 96, opacity: 0.8, flicker: { seed: y, strength: 0.14 } });
  fx.push({ type: 'steam', layer: 'square', z: depthOf(y) + 0.1, x: x - 32, y: y + 120, width: 26, height: 50, cycles: 11, opacity: 0.6 });
}

// ---- customers at the counters, seen from behind ----------------------------
([
  [-1462, 322, { coat: 4, accent: 0, hat: 'none', hair: 'long', hairTone: 'hair' }], [-1318, 310, { coat: 5, accent: 2, hat: 'bobble', hair: 'short', hairTone: 'wood', hold: 'bag' }],
  [-1092, 338, { coat: 1, accent: 2, hat: 'bobble', hair: 'braid', hairTone: 'straw' }], [-1034, 330, { coat: 2, accent: 3, hat: 'beanie', hair: 'long', hairTone: 'straw' }],
  [-968, 326, { height: 108, coat: 0, accent: 1, hat: 'bobble', hair: 'braid', hairTone: 'straw' }], [-900, 336, { coat: 3, accent: 5, hat: 'fur', hair: 'short', hairTone: 'hair' }],
  [-704, 336, { coat: 1, accent: 5, hat: 'beanie', hair: 'short', hairTone: 'hair', hold: 'bag', height: 180 }], [-548, 330, { coat: 0, accent: 5, hat: 'bobble', hair: 'long', hairTone: 'straw' }],
  [642, 338, { coat: 5, accent: 0, hat: 'bobble', hair: 'long', hairTone: 'straw' }], [702, 330, { coat: 2, accent: 5, hat: 'beanie', hair: 'long', hairTone: 'wood' }], [852, 340, { coat: 0, accent: 5, hat: 'bobble', hair: 'braid', hairTone: 'straw', hold: 'bag' }],
  [1066, 338, { coat: 4, accent: 1, hat: 'fur', hair: 'short', hairTone: 'wood' }], [1196, 326, { coat: 2, accent: 2, hat: 'bobble', hair: 'long', hairTone: 'straw' }],
  [1432, 316, { coat: 3, accent: 0, hat: 'bobble', hair: 'long', hairTone: 'hair' }], [1490, 306, { height: 112, coat: 0, accent: 3, hat: 'bobble', hair: 'short' }], [1556, 312, { coat: 5, accent: 3, hat: 'beanie', hair: 'short', hairTone: 'wood' }],
] as [number, number, Look][]).forEach(([x, y, look]) => person(x, y, { view: 'back', ...look }));

// ---- Lucia choir in front of the tree ---------------------------------------
fx.push({ type: 'light', layer: 'square', z: -240, x: 62, y: 190, width: 680, height: 150, opacity: 0.9, flicker: { seed: 40, strength: 0.12 } });
([[-96, 226, 'starboy', 'hair', 142], [-36, 226, 'maid', 'wood', 148], [162, 226, 'maid', 'hair', 154], [222, 226, 'starboy', 'straw', 142], [108, 214, 'maid', 'straw', 148], [12, 214, 'maid', 'hair', 154], [62, 194, 'lucia', 'straw', 160]] as const)
  .forEach(([x, y, role, hairTone, height], i) => {
    const motions: Motion[] = [
      // they sway together and sing the same slow phrases
      { part: 'torso', kind: 'swing', degrees: 1.5, cycles: 12 }, { part: 'head', kind: 'swing', degrees: 2.5, cycles: 12, phase: 0.1 },
      { part: 'mouth', kind: 'breathe', amount: 1.1, cycles: 30, phase: (i % 3) * 0.06 },
    ];
    if (role !== 'starboy') motions.push({ part: 'flame', kind: 'flicker', seed: 41 + i, strength: 0.2 });
    if (role === 'lucia') motions.push({ part: 'crown', kind: 'flicker', seed: 40, strength: 0.14 });
    placements.push({ asset: 'characters/lucia', params: { role, hairTone, height }, layer: 'square', x, y, z: depthOf(y), scale: 1.08, shadow: 34, motions });
  });

// ---- groups on the square ----------------------------------------------------
person(-606, 218, { coat: 1, accent: 1, hat: 'beanie', hair: 'short', hold: 'cup', look: 0.8, seed: 3 }, { scale: 1.06 });
person(-512, 216, { coat: 0, accent: 5, hat: 'bobble', hairTone: 'straw', hold: 'cup', look: 0.8 }, { scale: 1.06, flip: true });
person(-856, 176, { coat: 3, accent: 0, hat: 'fur', hair: 'short', hold: 'cup', look: 0.8, seed: 6 }, { scale: 1.08 });
person(-756, 174, { coat: 4, accent: 1, hat: 'hood', hairTone: 'wood', hold: 'cup', look: 0.8 }, { scale: 1.08, flip: true });
person(-396, 176, { height: 104, coat: 4, accent: 1, hat: 'bobble', hairTone: 'wood', view: 'back', hold: 'wave' }, { scale: 1.08 });
person(-176, 178, { height: 172, coat: 3, accent: 5, hat: 'beanie', view: 'back', hair: 'short' }, { scale: 1.1 });
person(330, 166, { coat: 0, accent: 1, hat: 'bobble', view: 'back', hairTone: 'straw' }, { scale: 1.1 });
person(392, 164, { height: 180, coat: 1, accent: 5, hat: 'fur', view: 'back', hair: 'short' }, { scale: 1.1 });
person(924, 166, { height: 104, coat: 0, accent: 3, hat: 'bobble', hair: 'short', hold: 'wave', look: 0.8 }, { scale: 1.08 });
person(1096, 160, { height: 112, coat: 2, accent: 0, hat: 'bobble', hair: 'braid', hairTone: 'straw', look: -0.8 }, { scale: 1.08 });
person(1190, 200, { coat: 5, accent: 0, hat: 'fur', hair: 'short', hold: 'cup', look: 0.8, seed: 15 }, { scale: 1.07 });
person(1292, 198, { coat: 1, accent: 1, hat: 'bobble', hairTone: 'straw', hold: 'cup', look: 0.8 }, { scale: 1.07, flip: true });
person(640, 58, { coat: 3, accent: 1, hat: 'bobble', view: 'back', hairTone: 'straw' }, { scale: 1.34, layer: 'near' });
person(706, 56, { height: 108, coat: 0, accent: 5, hat: 'bobble', view: 'back', hair: 'braid', hairTone: 'straw' }, { scale: 1.34, layer: 'near' });
person(776, 60, { height: 180, coat: 4, accent: 2, hat: 'fur', view: 'back', hair: 'short' }, { scale: 1.34, layer: 'near' });

// ---- passers-by ---------------------------------------------------------------
// behind the groups, in front of the stalls
walker(272, { coat: 2, accent: 3, hat: 'bobble', hold: 'bag' }, { right: true, cycles: 1, offset: 0.12 });
walker(268, { coat: 5, accent: 0, hat: 'beanie', hair: 'short', seed: 9 }, { right: true, cycles: 1, offset: 0.137 });
walker(264, { height: 106, coat: 0, accent: 1, hat: 'bobble', hair: 'braid', hairTone: 'straw', hold: 'lantern' }, { right: true, cycles: 1, offset: 0.152 });
walker(280, { coat: 4, accent: 5, hat: 'bobble', hold: 'gift', hairTone: 'wood' }, { right: false, cycles: 1, offset: 0.3 });
walker(276, { height: 178, coat: 3, accent: 1, hat: 'beanie', hair: 'short', seed: 12 }, { right: false, cycles: 1, offset: 0.317 });
walker(284, { coat: 0, accent: 5, hat: 'hood', hold: 'bag' }, { right: true, cycles: 1, offset: 0.68 });
walker(260, { coat: 1, accent: 0, hat: 'fur', hair: 'short', seed: 7, height: 182 }, { right: false, cycles: 1, offset: 0.8 });
// nearer the viewer
walker(112, { coat: 2, accent: 5, hat: 'bobble', hairTone: 'hair', hold: 'bag' }, { right: false, cycles: 1, offset: 0.52, scale: 1.24 });
walker(106, { height: 180, coat: 1, accent: 0, hat: 'beanie', hair: 'short', seed: 8 }, { right: false, cycles: 1, offset: 0.54, scale: 1.24 });
walker(50, { coat: 5, accent: 2, hat: 'hood', hold: 'gift', hairTone: 'wood' }, { right: true, cycles: 1, offset: 0.9, scale: 1.34, layer: 'near' });
// a kick-sled glides by, pushed from behind
placements.push({ asset: 'props/kick-sled', layer: 'near', x: 1950, y: 22, z: depthOf(22) + 0.2, scale: 1.3, shadow: 76, travel: { distance: -3900, cycles: 1, offset: 0.212 } });
walker(24, { coat: 0, accent: 5, hat: 'beanie', hairTone: 'wood' }, { right: false, cycles: 1, offset: 0.19, scale: 1.32, layer: 'near' });

// ---- sky, air and light --------------------------------------------------------
const W = 3700;
fx.push(
  { type: 'gradient', layer: 'sky', x: 0, y: 900, width: W, height: 1900, color: 'color.skyBottom', stops: [[0, 0], [0.65, 1]] },
  { type: 'stars', layer: 'sky', x: 0, y: 1480, width: W, height: 720, count: 190, seed: 4 },
  { type: 'fog', layer: 'sky', x: 0, y: 1380, width: W, height: 700, cycles: 1, opacity: 0.22 },
  { type: 'gradient', layer: 'roofs', x: 0, y: 900, width: W, height: 1900, stops: [[0.15, 0], [0.6, 0.45]] },
  { type: 'snow', layer: 'roofs', x: 0, y: 950, width: W, height: 1900, count: 420, radius: [1.6, 2.6], speed: 3, swing: 18, opacity: 0.6, seed: 1 },

  // dusk over the upper floors, warm light from the market below
  { type: 'gradient', layer: 'houses', x: 0, y: 1140, width: W, height: 1320, color: 'color.skyBottom', blend: 'multiply', stops: [[0.1, 0.55], [0.75, 0.12], [1, 0]] },
  { type: 'gradient', layer: 'houses', z: 1010, x: 0, y: 810, width: W, height: 620, color: 'color.glow', blend: 'screen', stops: [[0, 0], [1, 0.42]] },
  { type: 'snow', layer: 'houses', z: 1300, x: 0, y: 950, width: W, height: 1900, count: 620, radius: [1.8, 3.4], speed: 4, swing: 24, opacity: 0.75, seed: 2 },

  { type: 'gradient', layer: 'square', z: -9000, x: 0, y: 250, width: W, height: 540, color: 'color.skyTop', stops: [[0.3, 0], [1, 0.55]] },
  { type: 'light', layer: 'square', z: -8000, x: 60, y: 320, width: 1120, height: 260, opacity: 0.9, flicker: { seed: 21, strength: 0.05 } },
  { type: 'light', layer: 'square', z: -329, x: 60, y: 800, width: 960, height: 1240, opacity: 0.18, flicker: { seed: 21, strength: 0.05 } },
  { type: 'snow', layer: 'square', x: 0, y: 900, width: W, height: 1900, count: 420, radius: [2.2, 4.4], speed: 5, swing: 30, opacity: 0.85, seed: 3 },

  { type: 'light', layer: 'air', x: 0, y: 480, width: 3800, height: 860, opacity: 0.22 },
  { type: 'snow', layer: 'air', x: 0, y: 900, width: W, height: 2000, count: 90, radius: [5, 9], speed: 8, swing: 60, opacity: 0.8, seed: 5 },
  { type: 'vignette', layer: 'air', x: 0, y: 900, width: 3400, height: 1960, radius: 0.43, opacity: 0.6 },
);

export const scene: SceneConfig = {
  name: 'gamla-stan-christmas',
  style: '2d',
  type: 'exterior',
  loopSeconds: 60,
  size: { width: 1920, height: 1080 },
  camera: { width: 3180, depth: 3000, drift: { x: 60, y: 8, cyclesX: 1, cyclesY: 2 } },
  layers: [
    { id: 'sky', z: -9000 },
    { id: 'roofs', z: -2500 },
    { id: 'houses', z: -600 },
    { id: 'square', z: 0 },
    { id: 'near', z: 350 },
    { id: 'air', z: 0 },
  ],
  placements: [
    { asset: 'architecture/rooftops', params: { seed: 8 }, layer: 'roofs', x: 0, y: GROUND - 60, scale: 1.06, motions: [{ part: 'windows', kind: 'twinkle', amount: 0.35, cycles: 7, size: 120 }] },
    { asset: 'architecture/church-tower', params: { height: 1650 }, layer: 'roofs', z: 1, x: 680, y: GROUND - 60, scale: 0.76 },
    { asset: 'architecture/cobble-square', params: { depth: 540 }, layer: 'square', z: -10000, x: 0, y: -20 },
    ...placements,
  ],
  fx,
};
