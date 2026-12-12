import type { Figure, FigureLook, FigureMove, Rink } from '../../../engine/figure-types.ts';
import type { Fx, Motion, Placement, SceneConfig } from '../../../engine/types.ts';
import { walkDog } from '../../../scenario/animals.ts';
import { pipeSmoke } from '../../../assets/shared/characters/old-man.ts';

/**
 * A small ice rink on an old-town square in Gamla Stan, on a snowy evening. The gabled houses step back toward a lane
 * that opens behind the rink and bends away to the right; people come down it, cross the square and leave it again.
 * 60 s loop. The helpers only write out repetitive entries; the exported scene is plain data.
 */

// ---- the ground plane ----------------------------------------------------------
// Depth is measured away from the viewer, from the center of the ice. Everything on the square, the houses included,
// stands on one plane: a point `d` deep is drawn at yAt(d) and things there are sizeAt(d) as large.
const R = 620, TILT = 0.36, SHRINK = 0.15, MOUTH = 1150, HORIZON = 1250;
const rink: Rink = {
  layer: 'square', x: -230, y: 330, radius: R, edge: 660, riser: 22, tilt: TILT, shrink: SHRINK, entry: -153, exit: -27,
  // the lane behind the square leads far away: there things shrink toward the horizon
  far: { depth: MOUTH, horizon: HORIZON },
  // from behind the skate hut to the IN gate, and from the UT gate to behind the chocolate hut
  arrive: [[-905, 30], [-860, 10], [-790, -60], [-730, -170], [-690, -250]],
  leave: [[690, -250], [760, -160], [880, -60], [1060, 10], [1130, 30]],
};
const yAt = (d: number) => rink.y + TILT * d;
const near = (d: number) => 1 - (d / R) * SHRINK;
const sizeAt = (d: number) => Math.round((d <= MOUTH ? near(d) : near(MOUTH) * Math.max(0, (HORIZON - yAt(d)) / (HORIZON - yAt(MOUTH)))) * 1000) / 1000;
const FOOT = rink.y - TILT * rink.edge - rink.riser;
/** Frame x of a point, given as x on the screen, into the rink's own x. */
const local = (x: number) => x - rink.x;

const placements: Placement[] = [];
const fx: Fx[] = [];
/** Puts something on the square at frame x and depth d, sorted by depth together with the figures. */
const put = (asset: string, x: number, d: number, extra: Partial<Placement> = {}) => placements.push({ asset, layer: 'square', x, y: yAt(d), z: -yAt(d), ...extra });

// ---- houses ---------------------------------------------------------------------
type House = Record<string, unknown> & { width: number };
/** Vanishing point of the square: the mouth of the lane. */
const VX = 420;
/**
 * One gabled house with its front at depth `d`, its front's `edge` side at frame x `at`.
 * `side` shows the side wall toward `vx` on the horizon, back to depth `back`. Returns the frame x where that wall ends on the ground.
 */
function house(params: House, d: number, at: number, edge: 'left' | 'right', side?: { wall: 'left' | 'right'; vx: number; back: number; bays?: number; shop?: boolean }) {
  const s = sizeAt(d), y = yAt(d), w = params.width * s, x = edge === 'left' ? at + w / 2 : at - w / 2;
  const corner = side ? x + (side.wall === 'right' ? w / 2 : -w / 2) : 0, recede = side ? (yAt(side.back) - y) / (HORIZON - y) : 0;
  const all = {
    lit: 0.7, ...params,
    ...(side ? { side: side.wall, vanish: [Math.round((side.vx - x) / s), Math.round((HORIZON - y) / s)], recede: Math.round(recede * 1000) / 1000, sideBays: side.bays ?? 1, sideShop: side.shop ?? false } : {}),
  };
  // farther houses fade a little into the evening air
  const haze = Math.round(Math.min(0.3, Math.max(0, (d - 250) / 2600)) * 100) / 100;
  const tint = { color: 'color.skyBottom', amount: haze }, glow = { blend: 'boost', strength: 1.2 } as const;
  placements.push(
    { asset: 'architecture/gable-house', params: all, layer: 'square', x, y, z: -y, scale: s, hide: side ? ['lights', 'side', 'sideLights'] : ['lights'], tint },
    // lit windows again, electric light, so it stays still
    { asset: 'architecture/gable-house', params: all, layer: 'square', x, y, z: -y + 0.01, scale: s, show: ['lights'], ...glow },
  );
  // the side wall is sorted by its far end: whoever walks along it, in front of it, is drawn over it
  if (side) placements.push(
    { asset: 'architecture/gable-house', params: all, layer: 'square', x, y, z: -yAt(side.back) + 0.005, scale: s, show: ['side'], tint },
    { asset: 'architecture/gable-house', params: all, layer: 'square', x, y, z: -yAt(side.back) + 0.006, scale: s, show: ['sideLights'], ...glow },
  );
  // shop windows throw warm light onto the square in front of them
  if (d <= MOUTH) fx.push({ type: 'light', layer: 'square', z: -8990, x, y: y + 20 * s, width: params.width * s * 1.5, height: 130 * s, opacity: 0.55 });
  return { left: x - w / 2, right: x + w / 2, back: side ? corner + recede * (side.vx - corner) : 0, x, y, s };
}

// left of the square: each house a step farther back toward the lane, its right wall showing
const row: [House, number][] = [
  [{ width: 330, facade: 6, gable: 'mansard', quoins: false, seed: 11, floorHeight: 198 }, 330],
  [{ width: 320, facade: 3, gable: 'triangle', quoins: true, seed: 12, floorHeight: 190 }, 540],
  [{ width: 300, facade: 0, gable: 'stepped', quoins: true, seed: 13, floorHeight: 208 }, 750],
  [{ width: 320, facade: 1, gable: 'bell', quoins: true, seed: 14, floorHeight: 203 }, 950],
];
let edge = -1700;
const left = row.map(([params, d], i) => {
  const h = house(params, d, edge, 'left', { wall: 'right', vx: VX, back: row[i + 1]?.[1] ?? MOUTH });
  edge = h.back - 4;
  return h;
});

// ---- the lane: it starts at the right corner of the last house on the left, then narrows and bends away to the right
const cornerL: House = { width: 310, facade: 2, gable: 'stepped', quoins: false, seed: 15, floorHeight: 186 }, laneStart = edge + cornerL.width * sizeAt(MOUTH);
const half0 = Math.round(330 * sizeAt(MOUTH)), lane: [number, number][] = [[1080, 0], [1150, 0], [1450, 50], [1750, 170], [2000, 340], [2250, 540]];
const laneAt = (d: number) => {
  let i = 0;
  while (i < lane.length - 2 && lane[i + 1][0] < d) i++;
  const [d0, o0] = lane[i], [d1, o1] = lane[i + 1], u = (d - d0) / (d1 - d0), e = u * u * (3 - 2 * u);
  const mid = laneStart + half0 * (sizeAt(d) / sizeAt(MOUTH)) + o0 + (o1 - o0) * e, half = half0 * (sizeAt(d) / sizeAt(MOUTH));
  return { mid, half, l: mid - half, r: mid + half };
};
// the corner house's wall runs along the lane, and so do the walls of the houses behind it
const along = (d0: number, d1: number) => { const a = laneAt(d0).l, b = laneAt(d1).l; return a + ((b - a) / (yAt(d1) - yAt(d0))) * (HORIZON - yAt(d0)); };
house(cornerL, MOUTH, edge, 'left', { wall: 'right', vx: along(MOUTH, 1450), back: 1450, bays: 2, shop: true });
([[{ width: 300, facade: 5, gable: 'bell', quoins: true, seed: 21, floorHeight: 196 }, 1450, 1750, 2], [{ width: 320, facade: 4, gable: 'triangle', quoins: false, seed: 22, floorHeight: 190 }, 1750, 2000, 2], [{ width: 300, facade: 0, gable: 'stepped', quoins: true, seed: 23, floorHeight: 200 }, 2000, 2180, 2]] as [House, number, number, number][])
  .forEach(([params, d, back, bays]) => house(params, d, laneAt(d).l, 'right', { wall: 'right', vx: along(d, back), back, bays, shop: true }));
// where the lane bends away, houses close the view
house({ width: 340, facade: 6, gable: 'bell', quoins: true, seed: 24, floorHeight: 200 }, 2200, laneAt(2130).l - 10, 'left');
house({ width: 300, facade: 3, gable: 'stepped', quoins: false, seed: 25, floorHeight: 192 }, 2215, laneAt(2130).l - 14 + 340 * sizeAt(2200), 'left');

// right of the lane: the corner house and the one behind it, then houses stepping forward to the right
// until the bend their left walls line the lane, then the lane turns away behind them
const alongR = (d0: number, d1: number) => { const a = laneAt(d0).r, b = laneAt(d1).r; return a + ((b - a) / (yAt(d1) - yAt(d0))) * (HORIZON - yAt(d0)); };
house({ width: 300, facade: 6, gable: 'stepped', quoins: true, seed: 26, floorHeight: 194 }, 1450, laneAt(1450).r, 'left', { wall: 'left', vx: alongR(1450, 1750), back: 1750, bays: 2, shop: true });
const cornerR = house({ width: 300, facade: 4, gable: 'triangle', quoins: true, seed: 16, floorHeight: 188, floors: 2 }, MOUTH, laneAt(MOUTH).r, 'left', { wall: 'left', vx: alongR(MOUTH, 1450), back: 1450, bays: 2, shop: true });
const rowR: [House, number][] = [
  [{ width: 300, facade: 5, gable: 'stepped', quoins: false, seed: 17, floorHeight: 205 }, 950],
  [{ width: 320, facade: 1, gable: 'mansard', quoins: false, seed: 18, floorHeight: 196 }, 750],
  [{ width: 300, facade: 6, gable: 'bell', quoins: true, seed: 19, floorHeight: 186 }, 540],
  [{ width: 330, facade: 2, gable: 'triangle', quoins: false, seed: 20, floorHeight: 200 }, 330],
];
let next = cornerR.right, back = MOUTH;
for (const [params, d] of rowR) {
  // the left wall runs back toward the lane; it ends where the farther house begins
  const s = sizeAt(d), y = yAt(d), k = (yAt(back) - y) / (HORIZON - y), leftEdge = (next - k * VX) / (1 - k);
  house(params, d, leftEdge + 4, 'left', { wall: 'left', vx: VX, back });
  next = leftEdge + params.width * s;
  back = d;
}

// smoke from a few chimneys, and lights across the lane
fx.push(...[left[1], left[3], cornerR].map((h, i): Fx => ({ type: 'steam', layer: 'square', z: -h.y - 0.02, x: h.x - 60 * h.s, y: h.y + (1100 + i * 40) * h.s, width: 90 * h.s, height: 210 * h.s, cycles: 4, opacity: 0.7 })));
const span = laneAt(MOUTH);
put('props/string-lights', span.mid, MOUTH - 1, { params: { width: Math.round(span.r - span.l - 20), sag: 46 }, y: yAt(MOUTH) + 420 * sizeAt(MOUTH), scale: 1, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.32, cycles: 22, size: 40 }] });

// ---- the rink ---------------------------------------------------------------------
placements.push({ asset: 'architecture/ice-rink', params: { radius: R, deck: rink.edge - R, gates: [rink.entry, rink.exit] }, layer: 'square', x: rink.x, y: FOOT, z: -6000 });
for (let from = -15; from < 195; from += 15) placements.push({ asset: 'architecture/rink-rail', params: { radius: rink.edge - 20, from, to: from + 15 }, layer: 'square', x: rink.x, y: FOOT, z: -yAt((rink.edge - 20) * Math.sin(((from + 8) * Math.PI) / 180)) });
for (let from = -141; from < -39; from += 17) placements.push({ asset: 'architecture/rink-rail', params: { radius: rink.edge - 20, from, to: from + 17 }, layer: 'square', x: rink.x, y: FOOT, z: -yAt((rink.edge - 20) * Math.sin(((from + 8) * Math.PI) / 180)) });
placements.push({ asset: 'architecture/round-podium', params: { radius: 130 }, layer: 'square', x: rink.x, y: rink.y - TILT * 130, z: -rink.y, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.25, cycles: 18, size: 30 }] });
// the tree is hung with fairy lights; its lights and star are drawn a second time as light, so they shine over the dusk
const tree = { asset: 'nature/christmas-tree', params: { height: 720, width: 384, foot: false, seed: 9, glow: 1 }, layer: 'square', x: rink.x, y: rink.y + 44, z: -rink.y + 0.1 } as const, sparkle: Motion[] = [{ part: 'lights', kind: 'twinkle', amount: 0.35, cycles: 24, size: 26 }];
placements.push({ ...tree, motions: sparkle }, { ...tree, z: tree.z + 0.002, show: ['lights', 'star'], blend: 'boost', strength: 0.6, motions: sparkle });

// ---- around it ----------------------------------------------------------------------
put('architecture/rink-hut', rink.x - 900, -190, { y: yAt(-190) - rink.riser, scale: sizeAt(-190), params: { goods: 'skates', sign: 'SKRIDSKOR', width: 300, wall: 0 }, motions: [{ part: 'head', kind: 'gesture', degrees: 6, at: [6, 33], duration: 5, hold: 0.6 }] });
put('architecture/rink-hut', rink.x + 1130, -190, { y: yAt(-190) - rink.riser, scale: sizeAt(-190), params: { goods: 'cocoa', sign: 'CHOKLAD', seed: 2, width: 300, wall: 0 }, motions: [{ part: 'head', kind: 'gesture', degrees: -6, at: [17, 46], duration: 5, hold: 0.6 }] });
put('props/gate-sign', rink.x - 630, -200, { params: { text: 'IN', arrow: 'right' } });
put('props/gate-sign', rink.x + 630, -200, { params: { text: 'UT', arrow: 'right', tone: 0 } });
put('furniture/park-bench', rink.x - 1060, -640, { scale: sizeAt(-640) });
for (const [x, d] of [[laneStart - 30, MOUTH - 60], [cornerR.left + 30, MOUTH - 60]]) put('props/street-lamp', x, d, { params: { height: 400 }, scale: sizeAt(d), shadow: 22 });

// the old well on the square to the right
put('props/stone-well', 760, 700, { scale: sizeAt(700), shadow: 120 });

const idle = (seed: number): Motion[] => [
  { part: 'torso', kind: 'breathe', amount: 0.012, cycles: 14 + (seed % 4), phase: (seed % 7) / 7 }, { part: 'torso', kind: 'sway', degrees: 0.6, cycles: 3 + (seed % 3), phase: (seed % 11) / 11 },
  { part: 'head', kind: 'gesture', degrees: seed % 2 ? 5 : -5, at: [(seed * 7) % 17, 38 + (seed * 5) % 14], duration: 4.5, hold: 0.6 },
];
const person = (x: number, d: number, seed: number, look: Record<string, unknown>, extra: Motion[] = []) => put('characters/townsperson', x, d, { y: yAt(d) - rink.riser, params: { seed, ...look }, scale: sizeAt(d), shadow: 27 * (((look.height as number | undefined) ?? 170) / 170), motions: [...idle(seed), ...extra] });
const wave = (at: number[]): Motion[] => [{ part: 'armR', kind: 'reach', elbow: 'waveElbow', wrist: 'waveWrist', at, duration: 3.4, hold: 0.6, upright: false }, { part: 'foreR', kind: 'swing', degrees: 16, cycles: 84, at, duration: 3.4 }];
const sip = (at: number[]): Motion[] => [{ part: 'armR', kind: 'reach', elbow: 'sipElbow', wrist: 'sipWrist', at, duration: 4, hold: 0.35, turn: 10 }];
// queue at the skate hut and at the chocolate hut
person(rink.x - 935, -330, 7, { view: 'back', coat: 2, accent: 5, hat: 'bobble', hairTone: 'wood' });
person(rink.x - 1010, -345, 12, { view: 'back', coat: 5, accent: 3, hat: 'beanie', hair: 'short', height: 180 });
person(rink.x + 1095, -330, 9, { view: 'back', coat: 0, accent: 5, hat: 'bobble', hairTone: 'straw' });
// two friends with hot chocolate in front, and a parent who waves to a child on the ice
person(rink.x + 860, -700, 6, { coat: 4, accent: 1, hat: 'hood', hairTone: 'hair', hold: 'cup', look: 0.8 }, sip([9, 40]));
person(rink.x + 950, -705, 15, { coat: 1, accent: 5, hat: 'bobble', hairTone: 'straw', hold: 'cup', look: -0.8 }, sip([22, 51]));
person(rink.x + 120, -720, 11, { view: 'back', coat: 5, accent: 0, hat: 'beanie', hair: 'short', height: 178 }, wave([27]));
// a father and child watch from the front, their backs to us
person(rink.x - 500, -700, 3, { coat: 1, accent: 0, hat: 'beanie', hair: 'short', view: 'back' });
person(rink.x - 440, -705, 8, { height: 112, coat: 4, accent: 5, hat: 'bobble', hairTone: 'straw', view: 'back' }, wave([13]));
// by the well, two friends with mulled wine
person(670, 640, 21, { coat: 3, accent: 0, hat: 'fur', hair: 'short', hold: 'cup', look: 0.8 }, sip([5, 36]));
person(850, 635, 22, { coat: 1, accent: 1, hat: 'hood', hairTone: 'wood', hold: 'cup', look: -0.8 }, sip([14, 45]));
// an old gentleman with his pipe and stick, right of the chocolate hut, turned toward the rink
const elder = { height: 168, coat: 1, accent: 0, hat: 'flatcap', hair: 'grey', beard: false, pipe: true, cane: true, look: -0.35, seed: 6 } as const, elderX = 1190, elderD = -560;
put('characters/old-man', elderX, elderD, { y: yAt(elderD) - rink.riser, params: elder, scale: sizeAt(elderD), shadow: 27 * elder.height / 170, motions: idle(31) });
const [smokeX, smokeY] = pipeSmoke(elder);
fx.push({ type: 'steam', layer: 'square', z: -yAt(elderD) + 0.1, x: elderX + smokeX * sizeAt(elderD), y: yAt(elderD) - rink.riser + smokeY * sizeAt(elderD), width: 22, height: 56, cycles: 7, opacity: 0.5 });
// someone takes a husky that loves the snow for its evening walk, past the front of the rink
placements.push(walkDog({ breed: 'husky', coat: 3, accent: 1, hat: 'beanie', hair: 'long', hairTone: 'wood', dogAccent: 0, seed: 4 }, { y: Math.round(yAt(-800) - rink.riser), scale: sizeAt(-800), right: true, offset: 0.35, pace: 3800 }));

// ---- figures: skaters, and people who walk through ------------------------------------------
const figures: Figure[] = [];
const add = (look: Partial<FigureLook>, move: FigureMove) => figures.push({ look: { height: 170, coat: 0, accent: 1, hat: 'bobble', hair: 'long', hairTone: 'hair', ...look }, move, seed: figures.length * 5 + 3 });
const strokes = (radius: number, laps: number, length = 330) => Math.round((2 * Math.PI * radius * laps) / length);
const lap = (radius: number, laps: number, start: number, extra: Partial<Extract<FigureMove, { kind: 'lap' }>> = {}, length = 330): FigureMove => ({ kind: 'lap', radius, laps, start, strokes: strokes(radius, laps, length), arms: 'swing', ...extra });

// close to the podium a figure skater stops for pirouettes in front of the tree
add({ coat: 4, accent: 5, hat: 'none', hair: 'braid', hairTone: 'straw', skirt: true }, lap(215, 3, 355, { arms: 'out', spins: { at: [10, 40], duration: 4.5, turns: 7 } }, 300));
// inner lane
add({ coat: 1, accent: 0, hat: 'beanie', hair: 'short', darkSkates: true, height: 180 }, lap(320, 4, 20, { arms: 'back' }));
add({ coat: 2, accent: 3, hat: 'bobble', hairTone: 'wood' }, lap(320, 4, 140));
add({ coat: 0, accent: 5, hat: 'bobble', hairTone: 'straw', skirt: true }, lap(320, 4, 260, { arms: 'out' }));
// outer lane: a couple hand in hand, a parent with a child, and single skaters
const couple = { gap: 54, height: 84 };
add({ coat: 5, accent: 0, hat: 'bobble', hairTone: 'hair', skirt: true, height: 168 }, { ...lap(415, 3, 40, { hold: { side: 'right', ...couple } }), strokes: 24 } as FigureMove);
add({ coat: 1, accent: 2, hat: 'beanie', hair: 'short', darkSkates: true, height: 182 }, { ...lap(469, 3, 40, { hold: { side: 'left', ...couple } }), strokes: 24 } as FigureMove);
const family = { gap: 48, height: 70 };
add({ height: 112, coat: 0, accent: 3, hat: 'helmet', hair: 'braid', hairTone: 'straw' }, { ...lap(418, 3, 200, { hold: { side: 'right', ...family } }), strokes: 38 } as FigureMove);
add({ coat: 3, accent: 5, hat: 'bobble', hairTone: 'straw' }, { ...lap(466, 3, 200, { hold: { side: 'left', ...family } }), strokes: 26 } as FigureMove);
add({ coat: 5, accent: 3, hat: 'beanie', hair: 'short', darkSkates: true, height: 178 }, lap(442, 3, 120, { arms: 'back' }));
add({ coat: 2, accent: 5, hat: 'none', hair: 'long' }, lap(442, 3, 290));
// visitors: one steps onto the ice every fifteen seconds, and one leaves
const visit = (offset: number, look: Partial<FigureLook>) => add(look, { kind: 'visit', offset, laps: 1, radius: 560, arms: 'swing' });
visit(0, { coat: 0, accent: 5, hat: 'bobble', hairTone: 'hair' });
visit(15, { coat: 3, accent: 1, hat: 'beanie', hair: 'short', darkSkates: true, height: 180 });
visit(30, { height: 124, coat: 2, accent: 0, hat: 'helmet', hair: 'long', hairTone: 'wood' });
visit(45, { coat: 1, accent: 1, hat: 'bobble', hairTone: 'straw', skirt: true });
// lacing up on the bench
add({ coat: 3, accent: 0, hat: 'beanie', hair: 'short', darkSkates: true }, { kind: 'sit', x: -1100, depth: -655, yaw: -78, act: 'lace' });
add({ height: 120, coat: 0, accent: 1, hat: 'helmet', hair: 'braid', hairTone: 'straw' }, { kind: 'sit', x: -1025, depth: -655, yaw: -100, act: 'rest' });

/** Someone in boots who walks along `path` ([frame x, depth]) once per loop. */
const stroll = (offset: number, path: [number, number][], look: Partial<FigureLook>, extra: Partial<Extract<FigureMove, { kind: 'walk' }>> = {}) =>
  add({ shoes: true, length: 0.6, ...look }, { kind: 'walk', offset, pace: 92, path: path.map(([x, d]) => [local(x), d]), ...extra });
const L = (d: number, u = 0) => { const a = laneAt(d); return [a.mid + u * a.half, d] as [number, number]; };
// The lane has two sides: whoever comes down keeps to the left, whoever goes up to the right.
// On the square people keep in front of the houses and come and go at the edges of the frame:
// the houses stand wall to wall, so there is no way behind them.
// down the lane, then just in front of the front corners of the houses on the left, and out of the picture
const down: [number, number][] = [[laneAt(2080).mid - 10, 2080], L(1900, -0.15), L(1650, -0.1), L(1400, -0.1), L(1200, -0.1), [laneAt(MOUTH).l + 60, 1030], [-195, 880], [-546, 680], [-931, 470], [-1376, 260], [-1880, 220]];
// out of the lane, in front of the well and off to the right
const right: [number, number][] = [[laneAt(2080).mid - 10, 2080], L(1900, -0.4), L(1650, -0.4), L(1400, -0.35), L(1220, -0.1), [cornerR.left + 30, 1040], [600, 880], [560, 740], [720, 540], [1000, 470], [1300, 330], [1880, 180]];
// in from the left, nearer than those who leave that way, and up the lane
const up: [number, number][] = [[-1880, 80], [-1376, 150], [-931, 380], [-546, 615], [-195, 730], [laneAt(MOUTH).mid + 10, 880], L(1150, 0.4), L(1400, 0.4), L(1650, 0.4), L(1900, 0.35), [laneAt(2080).mid + 40, 2100]];
// in from the left and across the square, in front of the well, out to the right
const across: [number, number][] = [[-1880, 80], [-1376, 150], [-931, 380], [-546, 615], [-195, 730], [300, 640], [650, 440], [1000, 380], [1300, 240], [1880, 120]];
stroll(2, down, { coat: 2, accent: 3, hat: 'bobble', hairTone: 'wood' });
stroll(2.4, down, { coat: 5, accent: 0, hat: 'beanie', hair: 'short', height: 180, length: 0.8 }, { side: 52 });
stroll(31, down, { coat: 4, accent: 5, hat: 'none', hair: 'long', hairTone: 'straw', length: 0.9 });
stroll(17, right, { coat: 0, accent: 5, hat: 'bobble', hairTone: 'straw', length: 0.7 });
stroll(46, right, { coat: 5, accent: 2, hat: 'beanie', hair: 'short', hairTone: 'wood', height: 176 });
stroll(0, up, { coat: 1, accent: 0, hat: 'beanie', hair: 'short', height: 178 });
stroll(30, up, { coat: 3, accent: 2, hat: 'beanie', hair: 'short', length: 0.9, height: 176 });
stroll(10, across, { coat: 3, accent: 1, hat: 'bobble', hairTone: 'hair', length: 0.8 }, { hold: { side: 'left', gap: 50, height: 74 } });
stroll(10, across, { height: 118, coat: 0, accent: 3, hat: 'bobble', hair: 'braid', hairTone: 'straw' }, { side: -50, hold: { side: 'right', gap: 50, height: 74 } });

// ---- sky, light and snow ----------------------------------------------------------------
const W = 3700;
fx.push(
  { type: 'gradient', layer: 'sky', x: 0, y: 900, width: W, height: 1900, color: 'color.skyBottom', stops: [[0, 0], [0.65, 1]] },
  // it is snowing, so the sky is clouded over: no stars
  { type: 'fog', layer: 'sky', x: 0, y: 1400, width: 4200, height: 1000, cycles: 1, opacity: 0.42 },
  { type: 'gradient', layer: 'roofs', x: 0, y: 900, width: W, height: 1900, stops: [[0.15, 0], [0.6, 0.45]] },
  { type: 'snow', layer: 'roofs', x: 0, y: 900, width: 4100, height: 2000, count: 380, radius: [1.6, 2.6], speed: 3, swing: 18, opacity: 0.6, seed: 1 },

  // the ground under everything, then the square in evening light, darker toward the viewer
  { type: 'gradient', layer: 'square', z: -9000, x: 0, y: 420, width: W, height: 900, color: 'color.skyBottom', blend: 'multiply', stops: [[0, 0], [0.22, 0.3], [1, 0.7]] },
  { type: 'light', layer: 'square', z: -8990, x: span.mid, y: yAt(1000), width: 1400, height: 300, opacity: 0.55 },
  { type: 'light', layer: 'square', z: -5800, x: rink.x, y: rink.y + 40, width: 1250, height: 460, opacity: 0.8 },
  ...[rink.x - 900, rink.x + 1130].map((x): Fx => ({ type: 'light', layer: 'square', z: -5800, x, y: yAt(-190) - 10, width: 560, height: 190, opacity: 0.75 })),
  { type: 'steam', layer: 'square', z: -yAt(-190) + 0.3, x: rink.x + 1220, y: yAt(-190) + 250, width: 60, height: 120, cycles: 9, opacity: 0.6 },
  { type: 'light', layer: 'square', z: -rink.y + 0.2, x: rink.x, y: rink.y + 400, width: 820, height: 1000, opacity: 0.3 },

  // dusk over the upper floors; everything stands below it
  { type: 'gradient', layer: 'square', z: 5000, x: 0, y: 1500, width: W, height: 700, color: 'color.skyBottom', blend: 'multiply', stops: [[0, 0.4], [1, 0]] },
  { type: 'snow', layer: 'square', z: 5001, x: 0, y: 900, width: 4100, height: 2000, count: 520, radius: [1.8, 3.6], speed: 4, swing: 24, opacity: 0.8, seed: 3 },
  { type: 'light', layer: 'air', x: 0, y: 480, width: 3800, height: 860, opacity: 0.2 },
  { type: 'snow', layer: 'air', x: 0, y: 900, width: 4100, height: 2000, count: 80, radius: [4.5, 8.5], speed: 8, swing: 56, opacity: 0.78, seed: 5 },
  { type: 'vignette', layer: 'air', x: 0, y: 900, width: 3400, height: 1960, radius: 0.43, opacity: 0.58 },
);

export const scene: SceneConfig = {
  name: 'gamla-stan-rink',
  style: '2d',
  type: 'exterior',
  loopSeconds: 60,
  size: { width: 1920, height: 1080 },
  camera: { width: 3200, depth: 3000, drift: { x: 50, y: 6, cyclesX: 1, cyclesY: 2 } },
  layers: [{ id: 'sky', z: -9000 }, { id: 'roofs', z: -2500 }, { id: 'square', z: 0 }, { id: 'air', z: 0 }],
  placements: [
    { asset: 'architecture/rooftops', params: { seed: 8 }, layer: 'roofs', x: 0, y: yAt(MOUTH) + 240, scale: 0.9 },
    { asset: 'architecture/church-tower', params: { height: 1650 }, layer: 'roofs', z: 1, x: 760, y: yAt(MOUTH) + 200, scale: 0.6 },
    { asset: 'architecture/cobble-square', params: { depth: yAt(MOUTH) + 60, width: 3600 }, layer: 'square', z: -10000, x: 0, y: -30 },
    { asset: 'architecture/street', params: { seed: 4, rows: [MOUTH - 60, 1300, 1450, 1600, 1750, 1900, 2050, 2200].map((d) => { const a = laneAt(d); return [Math.round(a.mid), Math.round(yAt(d) - yAt(MOUTH - 60)), Math.round(a.half)]; }) }, layer: 'square', z: -9500, x: 0, y: yAt(MOUTH - 60) },
    ...placements,
  ],
  fx,
  rink,
  figures,
};
