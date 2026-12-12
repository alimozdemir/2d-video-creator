/**
 * Turns a scenario into a scene. Pure and deterministic: the same scenario always gives the same scene.
 * Anything that does not fit becomes a problem in plain words, which goes back to the LLM.
 */
import type { Fx, Motion, Placement, SceneConfig } from '../engine/types.ts';
import { accents, coats, limits, walls, type Scenario } from './schema.ts';
import { carriageLook, dogBeside, dogLook, driveCarriage, parkCarriage, standWithDog, walkDogFrom } from './animals.ts';
import { heightOf, idle, sip, standing, walking, wave } from './people.ts';
import { pipeSmoke } from '../assets/shared/characters/old-man.ts';
import { composeRink } from './rink.ts';
import { strides } from '../engine/gait.ts';

export interface Composed { scene: SceneConfig; problems: string[] }
export type Side = 'left' | 'center' | 'right';

/** Free and taken space along one row of the square. */
export class Row {
  taken: [number, number][] = [];
  private half: number;
  constructor(width: number) { this.half = width / 2; }
  /** Finds room for something `w` wide near `side`. Returns its center, or null. Keeps out of `avoid` if it can. */
  place(w: number, side: Side, gap = 14, avoid: [number, number][] = []): number | null {
    const want = { left: -this.half * 0.6, center: 0, right: this.half * 0.6 }[side], reach = this.half - w / 2;
    const free = (x: number, also: [number, number][]) => [...this.taken, ...also].every(([a, b]) => x + w / 2 + gap <= a || x - w / 2 - gap >= b);
    // near the wanted side and out of everyone's way, then anywhere free
    for (const [also, far] of [[avoid, this.half * 0.75], [[], this.half * 2]] as [[number, number][], number][]) for (let off = 0; off <= far; off += 6) for (const x of off ? [want - off, want + off] : [want]) {
      if (Math.abs(x) <= reach && free(x, also)) { this.taken.push([x - w / 2, x + w / 2]); return Math.round(x); }
    }
    return null;
  }
  /** Places several things side by side in the largest gap on one side, evenly spread. Null if they do not fit. */
  placeAll(widths: number[], side: Side): number[] | null {
    const edges = [...this.taken].sort((a, b) => a[0] - b[0]), gaps: [number, number][] = [];
    let from = -this.half;
    for (const [a, b] of [...edges, [this.half, this.half] as [number, number]]) { if (a > from) gaps.push([from, a]); from = Math.max(from, b); }
    const own = gaps.map(([a, b]): [number, number] => (side === 'left' ? [a, Math.min(b, 0)] : side === 'right' ? [Math.max(a, 0), b] : [a, b])).filter(([a, b]) => b > a), total = widths.reduce((n, w) => n + w, 0);
    const best = own.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0];
    if (!best || best[1] - best[0] < total) return null;
    const space = Math.min(90, (best[1] - best[0] - total) / (widths.length + 1)), start = (best[0] + best[1] - total - space * (widths.length - 1)) / 2;
    let x = start;
    return widths.map((w) => { const c = x + w / 2; this.taken.push([x, x + w]); x += w + space; return Math.round(c); });
  }
  reserve(from: number, to: number) { this.taken.push([from, to]); }
}

const lit = { dark: 0.22, some: 0.5, bright: 0.8 } as const;
const isCity = (form: string) => form === 'block' || form === 'tall-block' || form === 'clock-tower';

/** The row of buildings, centered and wide enough for the camera's drift. `scale` shrinks it for far squares. */
export function street(s: Scenario, width: number, ground: number, layer: string, scale = 1): { placements: Placement[]; fx: Fx[] } {
  const placements: Placement[] = [], fx: Fx[] = [], seams: number[] = [];
  const late = s.setting.hour === 'late-night' ? 0.6 : 1, list = s.buildings;
  const sized = (i: number) => { const b = list[i % list.length], city = isCity(b.form); return { b, city, w: (city ? 560 + (i * 37) % 70 : 296 + (i * 23) % 58) * (city ? 1.45 : 1) * scale }; };
  let count = 0, total = 0;
  while (total < width + 420) total += sized(count++).w;
  let x = -total / 2;
  for (let i = 0; i < count; i++) {
    const { b, city, w } = sized(i), k = (city ? 1.45 : 1) * scale, own = Math.round(w / k), cx = x + w / 2, facade = (walls as readonly string[]).indexOf(b.wall);
    const asset = city ? 'architecture/city-facade' : 'architecture/gable-house', floorHeight = 184 + (i * 13) % 27;
    const params = city
      ? { width: own, tone: b.wall === 'granite' ? -1 : facade, floors: b.form === 'tall-block' ? 5 : b.form === 'clock-tower' ? 3 : 4, tower: b.form === 'clock-tower', sign: '', lit: lit[b.windows] * late, seed: 30 + i }
      : { width: own, facade: Math.min(facade, 6), gable: b.form, quoins: i % 2 === 0, lit: lit[b.windows] * late, floorHeight, seed: 11 + i };
    placements.push({ asset, params, layer, x: cx, y: ground, scale: k, hide: ['lights'] });
    // lit windows again above the evening tint
    placements.push({ asset, params, layer, x: cx, y: ground, z: 1100, scale: k, show: ['lights'], blend: 'boost', strength: 1.25 });
    // smoke from the left chimney of some old houses, with the numbers of gable-house.ts
    if (!city && b.form !== 'mansard' && i % 3 === 1) fx.push({ type: 'steam', layer, z: -1, x: cx + (-own / 2 + own * 0.16 + 19) * k, y: ground + (290 + 3 * floorHeight + own * 0.86 * 0.72 + 4) * k, width: 110 * k, height: 230 * k, cycles: 4, opacity: 0.8 });
    seams.push(x);
    x += w;
  }
  seams.push(x);
  if (s.setting.stringLights) for (let i = 0; i + 1 < seams.length; i++) {
    const { city } = sized(i), span = seams[i + 1] - seams[i], sag = 34 + span * 0.07;
    if (!city) placements.push({ asset: 'props/string-lights', params: { width: Math.round(span / scale), sag: Math.round(sag) }, layer, z: 1200, x: (seams[i] + seams[i + 1]) / 2, y: ground + (536 - sag - 70) * scale, scale, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.32, cycles: 22, size: 46 }] });
  }
  return { placements, fx };
}

/** Sky, clouds or stars, haze and falling snow. `H` is the height of the frame, `horizon` where the ground begins. */
export function atmosphere(s: Scenario, W: number, H: number, horizon: number, layers: { sky: string; far: string; houses: string; square: string; air: string }): Fx[] {
  const { weather, hour, fog } = s.setting, snowing = weather !== 'clear', much = weather === 'heavy-snow' ? 8 : 0.9, area = { x: 0, y: H / 2 - 10, width: W + 1000, height: H + 300 };
  const tint = { dusk: 0.34, evening: 0.55, 'late-night': 0.78 }[hour], thick = { none: 0, thin: 0.22, thick: 0.5 }[fog], share = (W * H) / (3180 * 1789);
  // Houses leave only the top of the sky open, so a dusk behind them has to glow at roof height.
  const roofs = hour === 'dusk' && s.setting.background === 'street';
  const fx: Fx[] = [{ type: 'gradient', layer: layers.sky, x: 0, y: H / 2, width: W + 700, height: H + 200, color: 'color.skyBottom', stops: roofs ? [[0, 0.45], [0.25, 1]] : [[0, hour === 'late-night' ? 0 : 0.1], [0.65, hour === 'late-night' ? 0.7 : 1]] }];
  if (hour === 'dusk') fx.push({ type: 'gradient', layer: layers.sky, x: 0, y: H / 2, width: W + 700, height: H + 200, color: roofs ? 'material.fabricA.light' : 'color.glow', stops: roofs ? [[0.03, 0], [0.26, 0.6], [1, 0.6]] : [[0.2, 0], [0.75, 0.42], [1, 0.5]] });
  if (!snowing) fx.push({ type: 'stars', layer: layers.sky, x: 0, y: H * 0.78, width: W + 500, height: H * 0.5, count: Math.round(200 * share), seed: 4 });
  fx.push({ type: 'fog', layer: layers.sky, x: 0, y: H * 0.74, width: W * 1.3, height: H * 0.58, cycles: 1, opacity: snowing ? 0.42 : 0.14 });
  fx.push({ type: 'gradient', layer: layers.houses, x: 0, y: horizon + (H - horizon) / 2, width: W + 700, height: H - horizon + 60, color: 'color.skyBottom', blend: 'multiply', stops: [[0.1, tint], [0.75, tint * 0.25], [1, 0]] });
  fx.push({ type: 'gradient', layer: layers.houses, z: 1010, x: 0, y: horizon + 310, width: W + 700, height: 620, color: 'color.glow', blend: 'screen', stops: [[0, 0], [1, hour === 'late-night' ? 0.26 : 0.42]] });
  if (thick) fx.push({ type: 'fog', layer: layers.houses, z: 1250, x: 0, y: horizon + 330, width: W * 1.3, height: 800, cycles: 1, opacity: thick }, { type: 'fog', layer: layers.square, z: 900, x: 0, y: horizon * 0.7, width: W * 1.3, height: horizon * 1.2, cycles: 2, opacity: thick * 0.4 });
  if (snowing) {
    const count = (n: number) => Math.round(n * much * share);
    fx.push(
      { type: 'snow', layer: layers.far, ...area, count: count(420), radius: [1.6, 2.6], speed: 3, swing: 18, opacity: 0.6, seed: 1 }, { type: 'snow', layer: layers.houses, z: 1300, ...area, count: count(620), radius: [1.8, 3.4], speed: 4, swing: 24, opacity: 0.75, seed: 2 },
      { type: 'snow', layer: layers.square, ...area, count: count(420), radius: [2.2, 4.4], speed: 5, swing: 30, opacity: 0.85, seed: 3 }, { type: 'snow', layer: layers.air, ...area, count: count(90), radius: [5, 9], speed: 8, swing: 60, opacity: 0.8, seed: 5 },
    );
  }
  fx.push({ type: 'vignette', layer: layers.air, x: 0, y: H / 2, width: W + 260, height: H + 220, radius: 0.43, opacity: hour === 'late-night' ? 0.75 : 0.58 });
  return fx;
}

/** Choices that contradict each other, whatever the layout. */
function contradictions(s: Scenario): string[] {
  const out: string[] = [], max = limits[s.framing], rink = s.center === 'ice-rink';
  const everyone = [...s.stalls.flatMap((q) => [q.vendor, ...q.customers]), ...s.groups.flatMap((g) => g.members), ...s.walkers.flatMap((w) => w.members), ...(s.carriage ? [s.carriage.driver, ...s.carriage.guests] : []), ...s.skaters.map((k) => k.look), ...s.visitors];
  const same = everyone.filter((p) => p.coat === p.accent).length;
  if (same) out.push(`${same} people wear an accent in their coat's color, so scarf and mittens disappear. Give them another accent.`);
  const beards = everyone.filter((p) => p.beard && (p.age === 'child' || p.hair !== 'short')).length;
  if (beards) out.push(`${beards} people with a beard are children or have no short hair.`);
  if (s.setting.background === 'street') {
    if (s.buildings.length < 4 || s.buildings.length > 10) out.push(`A street needs 4 to 10 buildings, there are ${s.buildings.length}.`);
    s.buildings.forEach((b, i) => {
      if (b.wall === 'granite' && !isCity(b.form)) out.push(`Building ${i + 1}: granite is only for city buildings.`);
      if (i && b.wall === s.buildings[i - 1].wall) out.push(`Buildings ${i} and ${i + 1} are both ${b.wall}. Neighbors need different colors.`);
    });
  }
  if (rink) {
    if (s.framing !== 'wide') out.push('An ice rink needs wide framing.');
    if (s.stalls.length || s.props.length) out.push('With an ice rink, stalls and props must be empty.');
    if (s.groups.some((g) => g.doing !== 'watching' && g.doing !== 'with-dog')) out.push('With an ice rink, only watching and with-dog groups are used.');
    if (s.carriage?.doing === 'waiting') out.push('With an ice rink, the carriage must be driving.');
    if (s.skaters.length < 6 || s.skaters.length > 15) out.push(`An ice rink needs 6 to 15 skaters, there are ${s.skaters.length}.`);
    if (s.visitors.length < 3 || s.visitors.length > 6) out.push(`An ice rink needs 3 to 6 visitors, there are ${s.visitors.length}.`);
    if (s.skaters.filter((k) => k.style === 'pirouettes').length > 1) out.push('Only one skater can do pirouettes.');
    if (s.skaters.some((k) => k.style === 'pirouettes' && k.look.age === 'child')) out.push('The skater who does pirouettes must be an adult.');
    for (let i = 0; i < s.skaters.length; i++) if (s.skaters[i].style === 'with-partner') { if (s.skaters[i + 1]?.style === 'with-partner') i++; else out.push(`Skater ${i + 1} is with-partner, but the next skater in the list is not.`); }
  } else if (s.skaters.length || s.visitors.length) out.push('Skaters and visitors are only for an ice rink.');
  for (const key of ['stalls', 'props', 'groups', 'walkers'] as const) if (s[key].length > max[key]) out.push(`${s.framing} framing has room for ${max[key]} ${key}, there are ${s[key].length}.`);
  s.stalls.forEach((q, i) => {
    if (!/^[A-ZÅÄÖ]{1,11}$/.test(q.sign)) out.push(`Stall ${i + 1}: the sign "${q.sign}" must be 1 to 11 capital letters without spaces.`);
    if (q.customers.length > 3) out.push(`Stall ${i + 1} has ${q.customers.length} customers, at most 3 fit.`);
  });
  const need = { drinking: [2, 2], chatting: [2, 2], playing: [1, 2], watching: [1, 3], choir: [0, 0], 'with-dog': [1, 1], elder: [1, 1] };
  s.groups.forEach((g, i) => {
    const [lo, hi] = need[g.doing];
    if (g.members.length < lo || g.members.length > hi) out.push(`Group ${i + 1} (${g.doing}) needs ${lo === hi ? lo : `${lo} to ${hi}`} members, it has ${g.members.length}.`);
    if ((g.doing === 'drinking' || g.doing === 'elder') && g.members.some((q) => q.age === 'child')) out.push(`Group ${i + 1}: ${g.doing} is for adults.`);
    if (g.row === 'front' && g.doing !== 'watching' && g.doing !== 'with-dog') out.push(`Group ${i + 1}: only watching and with-dog groups can stand in the front row.`);
    if (g.doing === 'with-dog' && !g.dog) out.push(`Group ${i + 1} is with-dog but has no dog.`);
    if (g.dog && !['with-dog', 'watching', 'chatting'].includes(g.doing)) out.push(`Group ${i + 1}: a dog can only be with a watching, chatting or with-dog group.`);
  });
  if (s.groups.filter((g) => g.doing === 'choir').length > 1) out.push('There can be only one choir.');
  s.walkers.forEach((w, i) => {
    if (w.members.length < 1 || w.members.length > 3) out.push(`Walking group ${i + 1} needs 1 to 3 members.`);
    else if (w.dog && w.members[w.members.length - 1].carries !== 'nothing') out.push(`Walking group ${i + 1} has a dog, so its last member must carry nothing.`);
  });
  const dogs = s.walkers.filter((w) => w.dog).length + s.groups.filter((g) => g.dog).length;
  if (dogs > { wide: 3, medium: 2, close: 2 }[s.framing]) out.push(`${dogs} dogs are too many for ${s.framing} framing.`);
  if (s.carriage && s.carriage.guests.length > 2) out.push('The carriage has room for 2 guests.');
  for (const direction of ['left', 'right']) for (const near of [true, false]) {
    const n = s.walkers.filter((w) => w.direction === direction && w.near === near).length;
    if (n > 4) out.push(`${n} walking groups go ${direction} in the same ${near ? 'near' : 'far'} lane, at most 4 fit.`);
  }
  return out;
}

const GROUND = 494;
const layerNames = { sky: 'sky', far: 'roofs', houses: 'houses', square: 'square', air: 'air' };

export function compose(s: Scenario): Composed {
  const problems = contradictions(s);
  return s.center === 'ice-rink' ? composeRink(s, problems) : composeSquare(s, problems);
}

function composeSquare(s: Scenario, problems: string[]): Composed {
  const W = limits[s.framing].width, H = (W * 9) / 16, placements: Placement[] = [], fx: Fx[] = [];
  const size = (y: number) => Math.round((1.3 - ((y - 50) / 280) * 0.3) * 100) / 100, plane = (y: number) => -y;
  const put = (asset: string, x: number, y: number, extra: Partial<Placement> = {}) => placements.push({ asset, layer: 'square', x, y, z: plane(y), ...extra });
  let seed = 3;
  const next = () => (seed += 4);
  const person = (x: number, y: number, look: Parameters<typeof standing>[0], params: Record<string, unknown> = {}, motions: (k: number) => Motion[] = () => [], layer = 'square') => {
    const n = next(), k = heightOf(look, n) / 170;
    put('characters/townsperson', x, y, { params: standing(look, n, params), layer, scale: size(y), shadow: 27 * k, motions: [...idle(n), ...motions(k)] });
  };

  // ---- behind the square
  // behind a park only the roofs of the town show above the trees' feet
  const town = s.setting.background === 'street' && s.buildings.length > 0;
  placements.push({ asset: 'architecture/rooftops', params: { seed: 8 }, layer: 'roofs', x: 0, y: town ? GROUND - 60 : GROUND - 330, scale: town ? 1.06 : 0.95, hide: town ? [] : ['windows', 'windowsFar'] });
  if (town) { const row = street(s, W, GROUND, 'houses'); placements.push(...row.placements); fx.push(...row.fx); }
  else {
    const n = Math.ceil((W + 500) / 330);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 330;
      placements.push({ asset: 'nature/light-tree', params: { seed: 3 + i, height: 430 + (i * 67) % 130 }, layer: 'houses', x, y: GROUND - 4 + (i % 2) * 10, scale: 1.5, z: i % 2 ? 0 : 1, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.3, cycles: 15 + (i % 5), size: 50 }] });
      if (i % 2) placements.push({ asset: 'props/globe-lamp', layer: 'houses', x: x + 165, y: GROUND - 2, z: 2, scale: 1.05 });
    }
  }
  if (s.setting.ground === 'cobbles') placements.push({ asset: 'architecture/cobble-square', params: { depth: 540, width: W + 500 }, layer: 'square', z: -10000, x: 0, y: -20 });
  else placements.push({ asset: 'architecture/plaza', params: { depth: 540, width: W + 500, seed: 2, trodden: town ? 0.7 : 0 }, layer: 'square', z: -10000, x: 0, y: -20 });
  fx.push({ type: 'gradient', layer: 'square', z: -9000, x: 0, y: 250, width: W + 700, height: 560, color: s.setting.ground === 'snow' ? 'color.skyBottom' : 'color.skyTop', blend: s.setting.ground === 'snow' ? 'multiply' : 'normal', stops: s.setting.ground === 'snow' ? [[0, 0], [0.25, 0.4], [1, 0.8]] : [[0.3, 0], [1, 0.55]] });

  // ---- the middle of the square
  const back = new Row(W + 60), middle = new Row(W - 80), front = new Row(W - 120), choir = s.groups.some((g) => g.doing === 'choir');
  const pool = (x: number, y: number, w: number, h: number, opacity: number, z: number, flicker?: { seed: number; strength: number }) => fx.push({ type: 'light', layer: 'square', z, x, y, width: w, height: h, opacity, flicker });
  const twinkle = (amount: number, cycles: number, spread: number): Motion[] => [{ part: 'lights', kind: 'twinkle', amount, cycles, size: spread }];
  if (s.center === 'large-christmas-tree' || s.center === 'christmas-tree') {
    const big = s.center === 'large-christmas-tree', [h, w] = big ? [1060, 530] : [760, 400];
    back.reserve(-w / 2 - 20, w / 2 + 20);
    put('nature/christmas-tree', 0, 330, { params: { height: h, width: w }, shadow: w * 0.47, motions: twinkle(0.42, 26, 38) });
    pool(0, 320, w * 2.1, 260, 0.9, -8000);
    pool(0, 330 + h * 0.45, w * 1.8, h * 1.15, 0.18, -329);
  } else if (s.center === 'light-tree') { back.reserve(-250, 250); put('nature/light-tree', 0, 330, { params: { height: 620, seed: 6 }, shadow: 60, motions: twinkle(0.3, 18, 46) }); pool(0, 320, 900, 230, 0.8, -8000); }
  else if (s.center === 'straw-goat') { back.reserve(-230, 230); put('props/julbock', 0, 322, { params: { height: 215 }, scale: 1.95, shadow: 100 }); pool(0, 318, 800, 210, 0.75, -8000); }
  else if (s.center === 'stone-well') { back.reserve(-180, 180); put('props/stone-well', 0, 318, { scale: 1.1, shadow: 130 }); pool(0, 314, 620, 170, 0.6, -8000); }

  // ---- the carriage. A driving one has the lane in front of the stalls to itself, so the walkers move forward
  const drives = s.carriage?.doing === 'driving';
  if (s.carriage && drives) placements.push(driveCarriage(carriageLook(s.carriage), { y: 286, scale: size(286), right: s.carriage.direction === 'right', offset: 0.3, pace: 6000 }));
  else if (s.carriage) {
    const x = back.place(570, s.carriage.side);
    if (x === null) problems.push('There is no room for the waiting carriage in the back row. Use fewer stalls or props there, a smaller center, or let it drive.');
    else { placements.push(parkCarriage(carriageLook(s.carriage), { x, y: 344, scale: size(344) })); pool(x, 340, 700, 120, 0.5, plane(344) - 0.5); }
  }

  // nothing stands right behind a choir
  if (choir && s.center === 'open') back.reserve(-250, 250);

  // ---- stalls, all of one side next to each other
  const stallWidth = (i: number) => 296 + (i * 11) % 28, spot = new Map<number, number>(), counters: [number, number][] = [];
  for (const side of ['left', 'right', 'center'] as const) {
    const own = s.stalls.map((q, i) => ({ q, i })).filter(({ q }) => q.side === side);
    if (!own.length) continue;
    const xs = back.placeAll(own.map(({ i }) => stallWidth(i) * 1.12 + 34), side);
    if (xs) own.forEach(({ i }, j) => spot.set(i, xs[j]));
    else problems.push(`${own.length} stall${own.length > 1 ? 's do' : ' does'} not fit on the ${side} (${own.map(({ q }) => q.sign).join(', ')}). Move some to another side, use fewer, choose a smaller center, or use wider framing.`);
  }
  s.stalls.forEach((q, i) => {
    const width = stallWidth(i), scale = 1.12, w = width * scale, x = spot.get(i), y = 396 - (i % 2) * 8;
    if (x === undefined) return;
    if (q.customers.length) counters.push([x - 40 * q.customers.length, x + 40 * q.customers.length]);
    const n = 3 + i * 2, z = plane(y), steams = q.goods === 'glogg' || q.goods === 'sausage', params = { goods: q.goods, sign: q.sign, seed: n, width };
    const flicker = q.goods === 'candles' ? { seed: n, strength: 0.1 } : undefined;
    put('furniture/market-stall', x, y, { params: { ...params, part: 'back' }, z: z - 0.3, scale, shadow: width * 0.5 });
    put('characters/townsperson', x + w * 0.1, y + 30, { params: standing({ ...q.vendor, age: 'adult' }, n, { apron: true }), z: z - 0.2, motions: [...idle(n * 5), ...(i % 3 === 0 ? wave([8 + i * 5, 37 + i * 3]) : [])] });
    put('furniture/market-stall', x, y, { params: { ...params, part: 'front' }, z: z - 0.1, scale, hide: steams ? ['steam'] : [], motions: twinkle(0.3, 17 + (n % 5), 34) });
    pool(x, y - 14, w * 1.84, 184, 0.75, z - 0.4, flicker);
    pool(x, y + 160 * scale, w * 1.5, 380, 0.36, z - 0.05, flicker);
    if (steams) fx.push({ type: 'steam', layer: 'square', z: z - 0.06, x: x - w * 0.5 + (q.goods === 'glogg' ? 78 : 84), y: y + 150 * scale, width: 70, height: 130, cycles: 9, opacity: 0.75 });
    q.customers.slice(0, 3).forEach((c, j, all) => person(x + (j - (all.length - 1) / 2) * 76 + (i % 2 ? 22 : -22), y - 60 - (j % 2) * 9, c, { view: 'back', hold: (i + j) % 4 === 1 && c.age === 'adult' ? 'bag' : 'none' }));
  });

  // ---- props
  const prop = { 'street-lamp': ['props/street-lamp', 78], 'globe-lamp': ['props/globe-lamp', 110], 'light-tree': ['nature/light-tree', 250], 'small-christmas-tree': ['nature/christmas-tree', 250], 'tree-sale': ['props/tree-rack', 262], 'stone-well': ['props/stone-well', 270], 'straw-goat': ['props/julbock', 225], bench: ['furniture/park-bench', 205] } as const;
  const groundRow = [216, 182];
  s.props.forEach((q, i) => {
    const [asset, w] = prop[q.kind], isBack = q.row === 'back', x = (isBack ? back : middle).place(w, q.side), y = isBack ? (w < 120 ? 352 : 388) : groundRow[i % 2];
    if (x === null) { problems.push(`There is no room for the ${q.kind} in the ${q.row} row. Remove something there or move it to the other row.`); return; }
    const params = { 'street-lamp': { height: 440 }, 'globe-lamp': { height: 420 }, 'light-tree': { height: 400, seed: 4 + i }, 'small-christmas-tree': { height: 430, width: 240, foot: false, seed: 5 + i }, 'tree-sale': { width: 250, seed: 4 + i }, 'stone-well': {}, 'straw-goat': { height: 215 }, bench: {} }[q.kind];
    put(asset, x, y, { params, scale: isBack ? 1 : 1.05, shadow: w < 120 ? 26 : w * 0.4, motions: /tree$/.test(q.kind) ? twinkle(0.35, 17 + i, 36) : [] });
    if (w < 120 || /light-tree|small/.test(q.kind)) pool(x, y - 4, 330, 90, 0.55, plane(y) - 0.5);
  });

  // ---- groups. The choir and those who watch it come first, so they get the middle
  if (choir) {
    middle.reserve(-215, 225);
    pool(2, 190, 680, 150, 0.9, -240, { seed: 40, strength: 0.07 });
    ([[-158, 226, 'starboy', 'hair', 142], [-98, 226, 'maid', 'wood', 148], [100, 226, 'maid', 'hair', 154], [160, 226, 'starboy', 'straw', 142], [46, 214, 'maid', 'straw', 148], [-50, 214, 'maid', 'hair', 154], [0, 194, 'lucia', 'straw', 160]] as const).forEach(([x, y, role, hairTone, height], i) => {
      const motions: Motion[] = [{ part: 'torso', kind: 'swing', degrees: 1.5, cycles: 12 }, { part: 'head', kind: 'swing', degrees: 2.5, cycles: 12, phase: 0.1 }, { part: 'mouth', kind: 'breathe', amount: 1.1, cycles: 30, phase: (i % 3) * 0.06 }];
      if (role !== 'starboy') motions.push({ part: 'flame', kind: 'flicker', seed: 41 + i, strength: 0.2 });
      if (role === 'lucia') motions.push({ part: 'crown', kind: 'flicker', seed: 40, strength: 0.14 });
      put('characters/lucia', x, y, { params: { role, hairTone, height }, scale: 1.08, shadow: 34, motions });
    });
  }
  // the front row last, so that it can keep out of the way of the middle row
  [...s.groups.entries()].sort((a, b) => Number(a[1].row === 'front') - Number(b[1].row === 'front')).forEach(([i, g]) => {
    if (g.doing === 'choir') return;
    const n = g.members.length, row = g.row === 'front' && (g.doing === 'watching' || g.doing === 'with-dog') ? front : middle;
    const pet = g.dog && g.doing !== 'with-dog' ? 92 : 0, w = { drinking: 232, chatting: 168, playing: n === 1 ? 250 : 330, watching: 72 * n + 20, 'with-dog': 210, elder: 120 }[g.doing] + pet, center = row.place(w, g.side, 14, row === front ? middle.taken : counters), y = row === front ? 56 : groundRow[i % 2], t = 4 + i * 6;
    if (center === null) { problems.push(`There is no room for group ${i + 1} (${g.doing}) in the ${g.row} row. Use fewer groups or middle-row props, or wider framing.`); return; }
    const x = center + pet / 2, place = { layer: row === front ? 'near' : 'square', y: y - 2, scale: size(y) };
    if (g.doing === 'with-dog') { if (g.dog && g.members[0]) { const { seed: own, ...look } = standing(g.members[0], next()), m = g.members[0]; placements.push(standWithDog({ ...look, beard: m.beard, look: 0.6, ...dogLook(g.dog), seed: own % 50 }, { ...place, x: x - 55 }, idle(own))); } return; }
    if (g.doing === 'elder') {
      // he turns toward the middle of the square, and his pipe smokes on that side
      const m = g.members[0], n = next(), look = x < 0 ? 0.35 : -0.35, params = { height: 166 + (n % 9), coat: coats.indexOf(m.coat), accent: accents.indexOf(m.accent), hat: s.theme === '1900s' ? 'bowler' : s.theme === '1950s' ? 'fedora' : 'flatcap', hair: m.hairColor === 'blond' ? 'silver' : 'grey', beard: m.beard, pipe: true, cane: true, look, seed: n };
      put('characters/old-man', x, y - 2, { params, layer: place.layer, scale: place.scale, shadow: 27 * params.height / 170, motions: idle(n) });
      const [sx, sy] = pipeSmoke(params);
      fx.push({ type: 'steam', layer: 'square', z: plane(y - 2) + 0.1, x: x + sx * place.scale, y: y - 2 + sy * place.scale, width: 22, height: 56, cycles: 7, opacity: 0.5 });
      return;
    }
    if (g.dog) { const { dogColor, dogAccent, ...dog } = dogLook(g.dog); placements.push(dogBeside({ ...dog, color: dogColor, accent: dogAccent, pose: 'sit', seed: i + 2 }, { ...place, x: x - (w - pet) / 2 - 34 })); }
    if (g.doing === 'watching') g.members.forEach((m, j) => person(x + (j - (n - 1) / 2) * 76, y - (j % 2) * 4, m, { view: 'back' }, (k) => (m.age === 'child' ? wave([t + 5, t + 33]) : []), row === front ? 'near' : 'square'));
    else if (g.doing === 'playing') {
      put('props/snowman', x, y, { scale: 1.05, shadow: 50 });
      g.members.forEach((m, j) => person(x + (j ? 90 : -88), y - 7, m, { look: j ? -0.8 : 0.8 }, (k) => wave([t + j * 4, t + 30 + j * 5])));
    } else g.members.slice(0, 2).forEach((m, j) => {
      const look = j ? -0.8 : 0.8, cup = g.doing === 'drinking';
      person(x + (j ? 1 : -1) * (cup ? 50 : 44), y + (j ? 0 : 2), m, { look, hold: cup ? 'cup' : 'none' }, (k) => (cup ? sip(look, j ? [t + 9, t + 22] : [t, t + 31]) : j ? [] : wave([t + 14])));
    });
    if (g.doing === 'drinking') {
      put('props/barrel-table', x, y + 11, { scale: 1.08, shadow: 42 });
      pool(x, y + 10, 380, 96, 0.8, plane(y + 11) - 0.5, { seed: 50 + i, strength: 0.09 });
      fx.push({ type: 'steam', layer: 'square', z: plane(y + 11) + 0.1, x: x - 32, y: y + 131, width: 26, height: 50, cycles: 11, opacity: 0.6 });
    }
  });

  // ---- walkers: every direction and distance has its own lane, groups in a lane are spread over the loop
  const pace = 3900;
  for (const direction of ['right', 'left'] as const) for (const near of [false, true]) {
    const lane = s.walkers.filter((q) => q.direction === direction && q.near === near), base = near ? (direction === 'left' ? 112 : 16) : drives ? (direction === 'right' ? 249 : 270) : direction === 'right' ? 290 : 260;
    lane.forEach((q, i) => q.members.slice(0, 3).forEach((m, j) => {
      const n = next(), y = base - (j % 2) * 7, scale = size(y), k = heightOf(m, n) / 170, right = direction === 'right', hold = m.carries, layer = near && right ? 'near' : 'square', offset = ((i + (right ? 0.3 : 0.75) + (near ? 0.4 : 0)) / lane.length + j * 0.0155) % 1;
      if (q.dog && j === Math.min(3, q.members.length) - 1) { placements.push(walkDogFrom(m, q.dog, n, { layer, y, scale, right, offset, pace })); return; }
      placements.push({
        asset: 'characters/walker', params: walking(m, n), layer, x: right ? -pace / 2 : pace / 2, y, z: plane(y), scale, flip: !right, shadow: 27 * k,
        travel: { distance: right ? pace : -pace, cycles: 1, offset, gait: { cycles: strides(pace, scale, k), armDegrees: hold === 'present' ? 0 : hold === 'lantern' ? 5 : hold === 'bag' ? 9 : 19, level: ['handR'] } },
      });
    }));
  }

  fx.push(...atmosphere(s, W, H, GROUND, layerNames), { type: 'light', layer: 'air', x: 0, y: 480, width: W + 620, height: 860, opacity: s.stalls.length ? 0.2 : 0.1 });
  return {
    problems,
    scene: {
      name: s.name, style: '2d', theme: s.theme, filter: s.filter, people: s.people, type: 'exterior', loopSeconds: 60, size: { width: 1920, height: 1080 },
      camera: { width: W, depth: 3000, drift: { x: W * 0.019, y: 8, cyclesX: 1, cyclesY: 2 } },
      layers: [{ id: 'sky', z: -9000 }, { id: 'roofs', z: -2500 }, { id: 'houses', z: -600 }, { id: 'square', z: 0 }, { id: 'near', z: 350 }, { id: 'air', z: 0 }],
      placements, fx,
    },
  };
}
