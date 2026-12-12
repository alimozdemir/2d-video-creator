import type { Fx, Motion, Placement, SceneConfig } from '../../../engine/types.ts';
import { dogBeside, driveCarriage, walkDog } from '../../../scenario/animals.ts';
import { strides } from '../../../engine/gait.ts';

/**
 * Christmas market on Stortorget, Gamla Stan, wide view on a snowy night, in the 1900s theme with English signs, at 4K. 60 s loop.
 * The helpers below only write out repetitive entries; the exported scene is plain data.
 */
const placements: Placement[] = [];
const fx: Fx[] = [];
const GROUND = 494;

/** On the square, whoever stands lower in the frame is nearer. */
const depthOf = (y: number) => -y;
/** People grow evenly toward the viewer. Everyone uses this, so neighbors always match. */
const sizeAt = (y: number) => Math.round((1.3 - ((y - 50) / 280) * 0.3) * 100) / 100;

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
// English names over the shop windows, in place of the 1900s theme's Swedish ones (picked by seed in the same way)
const SHOPS = ['BAKERY', 'TOBACCO', 'HATS', 'COFFEE', 'FABRICS', 'CLOCKS'];
for (const [, params] of houses) params.shop = SHOPS[(params.seed as number) % 6];
houses.forEach(([x, params]) => {
  placements.push({ asset: 'architecture/gable-house', params, layer: 'houses', x, y: GROUND, hide: ['lights'] });
  // lit windows again above the dusk tint. Electric light, so it stays still
  placements.push({ asset: 'architecture/gable-house', params, layer: 'houses', x, y: GROUND, z: 1100, show: ['lights'], blend: 'boost', strength: 1.25 });
});
for (const [from, to, sag] of [[-2020, -1380, 80], [-1380, -698, 84], [-698, -77, 76], [544, 815, 34], [815, 1146, 44], [1146, 1780, 80]]) {
  placements.push({ asset: 'props/string-lights', params: { width: to - from, sag }, layer: 'houses', z: 1200, x: (from + to) / 2, y: 1030 - sag - 70, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.32, cycles: 22, size: 46 }] });
}
// smoke rises from the left chimney of three houses; same numbers as in gable-house.ts
for (const i of [2, 3, 7]) {
  const [x, { width, floorHeight }] = houses[i] as [number, { width: number; floorHeight: number }];
  fx.push({ type: 'steam', layer: 'houses', z: -1, x: x - width / 2 + width * 0.16 + 19, y: GROUND + 290 + 3 * floorHeight + width * 0.86 * 0.72 + 4, width: 110, height: 230, cycles: 4, opacity: 0.8 });
}

// ---- people ----------------------------------------------------------------
type Look = Record<string, unknown>;
const size = (look: Look) => ((look.height as number | undefined) ?? 170) / 170;

/** Raise the right hand, wave a few times, lower it again. */
function wave(at: number[]): Motion[] {
  return [
    { part: 'armR', kind: 'reach', elbow: 'waveElbow', wrist: 'waveWrist', at, duration: 3.4, hold: 0.6, upright: false },
    { part: 'foreR', kind: 'swing', degrees: 16, cycles: 84, at, duration: 3.4 },
  ];
}
/** Lift the cup to the mouth, drink, lower it. The head comes down a little to meet it. */
function sip(look: number, at: number[]): Motion[] {
  return [
    { part: 'armR', kind: 'reach', elbow: 'sipElbow', wrist: 'sipWrist', at, duration: 4, hold: 0.35, turn: 10 },
    { part: 'head', kind: 'gesture', degrees: look > 0 ? -2 : 2, at: at.map((s) => s + 0.5), duration: 3, hold: 0.3 },
  ];
}
/** Quiet life for someone who stands: breathing, shifting weight, and now and then a look to the side that rests there. */
function idle(seed: number): Motion[] {
  const at = [(seed * 7) % 17, 20 + (seed * 11) % 15, 41 + (seed * 5) % 12], side = seed % 2 ? 1 : -1;
  return [
    { part: 'torso', kind: 'breathe', amount: 0.012, cycles: 14 + (seed % 4), phase: (seed % 7) / 7 },
    { part: 'torso', kind: 'sway', degrees: 0.6, cycles: 3 + (seed % 3), phase: (seed % 11) / 11 },
    { part: 'head', kind: 'gesture', degrees: 5 * side, at: [at[0], at[2]], duration: 4.5, hold: 0.6 },
    { part: 'head', kind: 'gesture', degrees: -4 * side, at: [at[1]], duration: 5.5, hold: 0.7 },
  ];
}
function person(x: number, y: number, look: Look, { layer = 'square', extra = [] as Motion[] } = {}) {
  const seed = (look.seed as number | undefined) ?? Math.round(Math.abs(x) + y);
  placements.push({ asset: 'characters/townsperson', params: { seed, ...look }, layer, x, y, z: depthOf(y), scale: sizeAt(y), shadow: 27 * size(look), motions: [...idle(seed), ...extra] });
}
/** Someone who walks across the square, out of view at both ends. `pace` is the crossing distance: more means faster. */
function walker(y: number, look: Look, { right, offset, pace = 3900, layer = 'square' }: { right: boolean; offset: number; pace?: number; layer?: string }) {
  const k = size(look), scale = sizeAt(y), hold = look.hold as string | undefined;
  placements.push({
    asset: 'characters/walker', params: look, layer, z: depthOf(y), y, scale, flip: !right, shadow: 27 * k,
    x: right ? -pace / 2 : pace / 2,
    travel: {
      distance: right ? pace : -pace, cycles: 1, offset,
      gait: { cycles: strides(pace, scale, k), armDegrees: hold === 'gift' ? 0 : hold === 'lantern' ? 5 : hold === 'bag' ? 9 : 19, level: ['handR'] },
    },
  });
}

// ---- stalls ----------------------------------------------------------------
function stall(x: number, y: number, params: Look & { width: number }, vendor: Look, scale = 1.12) {
  const w = params.width * scale, z = depthOf(y), seed = params.seed as number;
  const steams = params.goods === 'glogg' || params.goods === 'sausage';
  placements.push(
    { asset: 'furniture/market-stall', params: { ...params, part: 'back' }, layer: 'square', x, y, z: z - 0.3, scale, shadow: params.width * 0.5 },
    { asset: 'characters/townsperson', params: { apron: true, ...vendor }, layer: 'square', x: x + w * 0.1, y: y + 30, z: z - 0.2, motions: [...idle(seed * 5), ...(params.goods === 'glogg' ? wave([8, 37]) : [])] },
    { asset: 'furniture/market-stall', params: { ...params, part: 'front' }, layer: 'square', x, y, z: z - 0.1, scale, hide: steams ? ['steam'] : [], motions: [{ part: 'lights', kind: 'twinkle', amount: 0.3, cycles: 17 + (seed % 5), size: 34 }] },
  );
  // only the candle stall flickers, the others have electric bulbs
  const flicker = params.goods === 'candles' ? { seed, strength: 0.1 } : undefined;
  fx.push(
    { type: 'light', layer: 'square', z: z - 0.4, x, y: y - 14, width: w * 1.84, height: 184, opacity: 0.75, flicker },
    { type: 'light', layer: 'square', z: z - 0.05, x, y: y + 160 * scale, width: w * 1.5, height: 380, opacity: 0.36, flicker },
  );
  if (steams) fx.push({ type: 'steam', layer: 'square', z: z - 0.06, x: x - w * 0.5 + (params.goods === 'glogg' ? 78 : 84), y: y + 150 * scale, width: 70, height: 130, cycles: 9, opacity: 0.75 });
}
stall(-1395, 372, { goods: 'candles', sign: 'CANDLES', seed: 3, width: 290 }, { coat: 4, accent: 1, hat: 'bobble', hairTone: 'straw' });
stall(-1010, 396, { goods: 'cookies', sign: 'GINGERBREAD', seed: 5, width: 320 }, { coat: 3, accent: 0, hat: 'beanie', hair: 'braid', hairTone: 'wood' });
stall(-622, 396, { goods: 'glogg', sign: 'MULLED WINE', seed: 7, width: 310 }, { coat: 1, accent: 0, hat: 'fur', hair: 'short', seed: 3 });
stall(738, 396, { goods: 'crafts', sign: 'CRAFTS', seed: 9, width: 320 }, { coat: 2, accent: 3, hat: 'bobble', hairTone: 'straw' });
stall(1112, 396, { goods: 'sausage', sign: 'SAUSAGES', seed: 11, width: 300 }, { coat: 0, accent: 5, hat: 'beanie', hair: 'short', seed: 6 });
stall(1476, 372, { goods: 'candy', sign: 'CANDY CANES', seed: 13, width: 300 }, { coat: 5, accent: 0, hat: 'bobble', hairTone: 'wood' });

// ---- things on the square --------------------------------------------------
const thing = (asset: string, x: number, y: number, extra: Partial<Placement> = {}) => placements.push({ asset, layer: 'square', x, y, z: depthOf(y), ...extra });
thing('nature/christmas-tree', 60, 330, { params: { height: 1060, width: 530 }, shadow: 250, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.42, cycles: 26, size: 38 }] });
thing('props/stone-well', 424, 316, { scale: 0.98, shadow: 140 });
thing('props/tree-rack', -330, 400, { params: { width: 250, seed: 4 }, scale: 0.95, shadow: 130 });
for (const x of [-812, 926]) thing('props/street-lamp', x, 352, { params: { height: 440 }, shadow: 26 });
thing('props/julbock', -300, 236, { params: { height: 215 }, scale: 1.05, shadow: 100 });
thing('props/snowman', 1010, 172, { scale: 1.05, shadow: 50 });
for (const [x, y] of [[-560, 226], [-806, 186], [1240, 210]]) {
  thing('props/barrel-table', x, y, { scale: 1.08, shadow: 42 });
  fx.push({ type: 'light', layer: 'square', z: depthOf(y) - 0.5, x, y, width: 380, height: 96, opacity: 0.8, flicker: { seed: y, strength: 0.09 } });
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
fx.push({ type: 'light', layer: 'square', z: -240, x: 62, y: 190, width: 680, height: 150, opacity: 0.9, flicker: { seed: 40, strength: 0.07 } });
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
/** Two people with cups who face each other and never drink at the same moment. */
function pair(x: number, y: number, a: Look, b: Look, at: number) {
  person(x - 48, y + 2, { ...a, hold: 'cup', look: 0.8 }, { extra: sip(0.8, [at, at + 31]) });
  person(x + 48, y, { ...b, hold: 'cup', look: -0.8 }, { extra: sip(-0.8, [at + 9, at + 22]) });
}
pair(-558, 216, { coat: 1, accent: 1, hat: 'beanie', hair: 'short', seed: 3 }, { coat: 0, accent: 5, hat: 'bobble', hairTone: 'straw' }, 5);
pair(-806, 174, { coat: 3, accent: 0, hat: 'fur', hair: 'short', seed: 6 }, { coat: 4, accent: 1, hat: 'hood', hairTone: 'wood' }, 14);
pair(1240, 198, { coat: 5, accent: 0, hat: 'fur', hair: 'short', seed: 15 }, { coat: 1, accent: 1, hat: 'bobble', hairTone: 'straw' }, 25);
// a child greets the straw goat, two more play by the snowman
person(-396, 176, { height: 104, coat: 4, accent: 1, hat: 'bobble', hairTone: 'wood', view: 'back' }, { extra: wave([12, 44]) });
person(924, 166, { height: 104, coat: 0, accent: 3, hat: 'bobble', hair: 'short', look: 0.8 }, { extra: wave([21]) });
person(1096, 160, { height: 112, coat: 2, accent: 0, hat: 'bobble', hair: 'braid', hairTone: 'straw', look: -0.8 }, { extra: wave([24.5]) });
// listening to the choir
person(-176, 178, { height: 172, coat: 3, accent: 5, hat: 'beanie', view: 'back', hair: 'short' });
person(326, 166, { coat: 0, accent: 1, hat: 'bobble', view: 'back', hairTone: 'straw' });
person(398, 164, { height: 180, coat: 1, accent: 5, hat: 'fur', view: 'back', hair: 'short' });
person(630, 58, { coat: 3, accent: 1, hat: 'bobble', view: 'back', hairTone: 'straw' }, { layer: 'near' });
person(706, 54, { height: 108, coat: 0, accent: 5, hat: 'bobble', view: 'back', hair: 'braid', hairTone: 'straw' }, { layer: 'near' });
person(786, 60, { height: 180, coat: 4, accent: 2, hat: 'fur', view: 'back', hair: 'short' }, { layer: 'near' });

// their terrier waits beside them
placements.push(dogBeside({ breed: 'terrier', pose: 'sit', accent: 3, seed: 2 }, { layer: 'near', x: 560, y: 57, scale: sizeAt(57) }));

// ---- passers-by ---------------------------------------------------------------
// Each direction has its own lane, so nobody walks through anybody. The carriage has the one right in front of the stalls to itself.
placements.push(driveCarriage({ horse: 'grey', paint: 1, guests: [{ coat: 4, accent: 5 }, { coat: 3, accent: 1, hat: 'beanie', hair: 'short' }] }, { y: 286, scale: sizeAt(286), right: true, offset: 0.35, pace: 6000 }));
// farther lane, to the right: a family with a lantern, later a man alone
walker(250, { coat: 2, accent: 3, hat: 'bobble', hold: 'bag', length: 0.8 }, { right: true, offset: 0.137 });
walker(242, { coat: 5, accent: 0, hat: 'beanie', hair: 'short', beard: true, height: 180 }, { right: true, offset: 0.15 });
walker(246, { height: 108, coat: 0, accent: 1, hat: 'bobble', hair: 'braid', hairTone: 'straw', hold: 'lantern' }, { right: true, offset: 0.17 });
walker(246, { coat: 1, accent: 0, hat: 'fur', hair: 'short', height: 182, length: 0.2 }, { right: true, offset: 0.68, pace: 4300 });
// lane between them and the carriage, to the left: a couple with a present, later a woman with her shopping
walker(270, { coat: 4, accent: 5, hat: 'bobble', hold: 'gift', hairTone: 'wood' }, { right: false, offset: 0.3 });
walker(264, { height: 178, coat: 3, accent: 1, hat: 'beanie', hair: 'short', beard: true }, { right: false, offset: 0.315 });
walker(267, { coat: 0, accent: 5, hat: 'hood', hold: 'bag', length: 1 }, { right: false, offset: 0.82, pace: 4100 });
// in front of the groups
walker(114, { coat: 2, accent: 5, hat: 'bobble', hairTone: 'hair', hold: 'bag' }, { right: false, offset: 0.52 });
walker(104, { height: 180, coat: 1, accent: 0, hat: 'beanie', hair: 'short' }, { right: false, offset: 0.535 });
// two who walk their dogs, one behind the groups and one in front of them
placements.push(walkDog({ breed: 'dachshund', jacket: true, dogAccent: 3, coat: 0, accent: 5, hat: 'fur', hair: 'short', height: 178, beard: true }, { y: 248, scale: sizeAt(248), right: true, offset: 0.92, pace: 3960 }));
placements.push(walkDog({ breed: 'retriever', coat: 1, accent: 1, hat: 'beanie', hairTone: 'straw', dogAccent: 0, seed: 3 }, { y: 112, scale: sizeAt(112), right: false, offset: 0.02, pace: 4100 }));
walker(18, { coat: 5, accent: 2, hat: 'hood', hold: 'gift' }, { right: true, offset: 0.9, layer: 'near', pace: 4200 });

// ---- sky, air and light --------------------------------------------------------
const W = 3700;
fx.push(
  { type: 'gradient', layer: 'sky', x: 0, y: 900, width: W, height: 1900, color: 'color.skyBottom', stops: [[0, 0], [0.65, 1]] },
  // it is snowing, so the sky is clouded over: no stars
  { type: 'fog', layer: 'sky', x: 0, y: 1330, width: 4200, height: 1000, cycles: 1, opacity: 0.42 },
  { type: 'gradient', layer: 'roofs', x: 0, y: 900, width: W, height: 1900, stops: [[0.15, 0], [0.6, 0.45]] },
  { type: 'snow', layer: 'roofs', x: 0, y: 890, width: 4100, height: 2080, count: 420, radius: [1.6, 2.6], speed: 3, swing: 18, opacity: 0.6, seed: 1 },

  // dusk over the upper floors, warm light from the market below
  { type: 'gradient', layer: 'houses', x: 0, y: 1140, width: W, height: 1320, color: 'color.skyBottom', blend: 'multiply', stops: [[0.1, 0.55], [0.75, 0.12], [1, 0]] },
  { type: 'gradient', layer: 'houses', z: 1010, x: 0, y: 810, width: W, height: 620, color: 'color.glow', blend: 'screen', stops: [[0, 0], [1, 0.42]] },
  { type: 'snow', layer: 'houses', z: 1300, x: 0, y: 890, width: 4100, height: 2080, count: 620, radius: [1.8, 3.4], speed: 4, swing: 24, opacity: 0.75, seed: 2 },

  { type: 'gradient', layer: 'square', z: -9000, x: 0, y: 250, width: W, height: 540, color: 'color.skyTop', stops: [[0.3, 0], [1, 0.55]] },
  { type: 'light', layer: 'square', z: -8000, x: 60, y: 320, width: 1120, height: 260, opacity: 0.9 },
  { type: 'light', layer: 'square', z: -329, x: 60, y: 800, width: 960, height: 1240, opacity: 0.18 },
  { type: 'snow', layer: 'square', x: 0, y: 890, width: 4100, height: 2080, count: 420, radius: [2.2, 4.4], speed: 5, swing: 30, opacity: 0.85, seed: 3 },

  { type: 'light', layer: 'air', x: 0, y: 480, width: 3800, height: 860, opacity: 0.22 },
  { type: 'snow', layer: 'air', x: 0, y: 890, width: 4100, height: 2080, count: 90, radius: [5, 9], speed: 8, swing: 60, opacity: 0.8, seed: 5 },
  { type: 'vignette', layer: 'air', x: 0, y: 900, width: 3400, height: 1960, radius: 0.43, opacity: 0.6 },
);

export const scene: SceneConfig = {
  name: 'gamla-stan-christmas-final',
  theme: '1900s',
  style: '2d',
  type: 'exterior',
  loopSeconds: 60,
  size: { width: 3840, height: 2160 }, // 4K: the same view, drawn at twice the pixels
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
    { asset: 'architecture/rooftops', params: { seed: 8 }, layer: 'roofs', x: 0, y: GROUND - 60, scale: 1.06 },
    { asset: 'architecture/church-tower', params: { height: 1650 }, layer: 'roofs', z: 1, x: 680, y: GROUND - 60, scale: 0.76 },
    { asset: 'architecture/cobble-square', params: { depth: 540 }, layer: 'square', z: -10000, x: 0, y: -20 },
    ...placements,
  ],
  fx,
};
