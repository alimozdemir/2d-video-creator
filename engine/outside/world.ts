/**
 * The land on both sides of the line, seen by a camera beside the train. As in engine/journey/world.ts nothing is stored: every stretch is
 * worked out from its own place on the line, so nothing comes back and any moment can be asked for.
 */
import { along, clamp, hash, mix, noise, smooth, type Timeline } from '../journey/timeline.ts';
import type { JourneyScene, Land, Rgb } from '../journey/types.ts';
import { noise2 } from '../journey/world.ts';
import type { Atlas, Drawing } from './atlas.ts';
import { SKIN, type Year } from './seasons.ts';

export interface Item {
  X: number; Y: number;
  /** Height of its fixed point above the rails, m; without one it stands on the ground. */
  up?: number;
  w: number; h: number;
  s?: Drawing;
  /** 0 a cut-out, 1 a light, 3 a soft shadow, 4 a flake, 5 the headlight's beam, 6 whirled snow, 7 a cut-out that shines by itself, 8 one in which nothing shines, 9 a rail. */
  kind: 0 | 1 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  flip?: boolean; tint: Rgb;
  foot?: number; side?: number;
  /** Its own speed along the line, m/s. */
  own?: number;
  /** A light that falls on the snow: radius in m. */
  pool?: number;
  /** A name or the hands of a clock to write on it. */
  sign?: number;
  blink?: number;
  /** Fixed point in the drawing (0..1 from left, from top), and how far it is turned round it. */
  at?: [number, number]; turn?: number;
  /** Lamp light on it, 0..1. */
  lit?: number;
  alpha?: number; phase?: number;
  /** Far hills keep their shape in the haze longer than trees do. */
  hill?: boolean;
  /** What the season does to it: which kind of thing it is (SKIN), how much snow lies on it, the colour of its leaves, and a number of its own. */
  skin?: number; snow?: number; hue?: number; own4?: number;
}

class Stretch<T> {
  private kept = new Map<number, T>();
  readonly length: number;
  private make: (k: number) => T;
  private room: number;
  constructor(length: number, room: number, make: (k: number) => T) { this.length = length; this.room = room; this.make = make; }
  *between(a: number, b: number): Generator<T> {
    for (let k = Math.floor(a / this.length); k <= Math.floor(b / this.length); k++) {
      let v = this.kept.get(k);
      if (v === undefined) { v = this.make(k); this.kept.set(k, v); if (this.kept.size > this.room) this.kept.delete(this.kept.keys().next().value!); }
      yield v;
    }
  }
  get size() { return this.kept.size; }
}

export const WARM: Rgb = [1, 0.74, 0.42], COOL: Rgb = [0.86, 0.9, 1], RED: Rgb = [1, 0.16, 0.1], GREEN: Rgb = [0.3, 1, 0.62];
/**
 * The side of a train that we see is at Y = 0, so its wheels stand there on the near rail and the other rail lies behind it. The rails are RAIL high
 * and lie on a bed of gravel; TRACK is the middle between them, DECK how far a bridge reaches to both sides of the first track.
 */
export const GAUGE = 1.46, TRACK = GAUGE / 2, RAIL = 0.17, APART = 4.6, DECK: [number, number] = [-1.9, 3.4];
/** The platform on our side: its two edges, its height, half its length. */
export const EDGE = -1.75, BACK = -6.4, HIGH = 0.62, HALF = 150;

export interface World {
  height(X: number, Y: number): number;
  water(X: number, Y: number): { deep: number; frozen: number };
  platform(X: number, Y: number): boolean;
  /** Where bridges carry the line, and where the second track ends. */
  spans: { X: number; half: number }[]; doubled: number;
  view(X: number, far: number, t: number): Item[];
  held(): number;
}

export function createWorld(j: JourneyScene, line: Timeline, art: Atlas, year?: Year): World {
  const seed = j.seed, groups = new Map<string, Drawing[]>();
  for (const s of Object.values(art)) groups.set(s.group, [...(groups.get(s.group) ?? []), s]);
  // the same thing without its snow, if the ride knows other seasons than winter
  const without = new Map(Object.entries(art).filter(([n]) => art[`${n}-bare`]).map(([n, d]) => [d, art[`${n}-bare`]]));
  const dressed = (s: Drawing, X: number, Y = 0) => (year && without.has(s) && hash(Math.round(X), Math.round(Y), seed, 301) > year(X).cover * 1.1 - 0.05 ? without.get(s)! : s);
  const some = (g: string, r: number): Drawing => { const l = groups.get(g)!; return l[Math.floor(r * l.length * 0.99999)]; };
  const stops = line.stops.map((s, i) => ({ ...s, stop: j.stops[i], i }));
  const near = (X: number) => { let best = stops[0]; for (const s of stops) if (Math.abs(s.x - X) < Math.abs(best.x - X)) best = s; return best; };
  const lakes = j.water.map((w, i) => ({ ...w, X: line.x(w.at), i })), marks = j.landmarks.map((m) => ({ ...m, X: line.x(m.at) + (m.shift ?? 0) })), crossings = j.crossings.map((c) => ({ ...c, X: line.x(c.at) }));
  const spans = lakes.filter((w) => w.bridge && w.near < 5).map((w) => ({ X: w.X, half: Math.ceil((w.length / 2 + 20) / 40) * 40 }));

  const land = (X: number): Land => {
    const at = line.place(X), { a, b, k } = along(j.land, at), n = (key: 'forest' | 'edge' | 'tall' | 'houses' | 'height' | 'shrubs') => mix(a[key], b[key], k);
    const both = (p: Record<string, number | undefined>, q: Record<string, number | undefined>) => { const out: Record<string, number> = {}; for (const m of new Set([...Object.keys(p), ...Object.keys(q)])) out[m] = mix(p[m] ?? 0, q[m] ?? 0, k); return out; };
    return { at, forest: n('forest'), edge: n('edge'), tall: n('tall'), houses: n('houses'), height: n('height'), shrubs: n('shrubs'), trees: both(a.trees, b.trees), hills: both(a.hills, b.hills) };
  };
  const pick = (weights: object, r: number): string => { const l = Object.entries(weights) as [string, number][], sum = l.reduce((a, [, v]) => a + v, 0); let x = r * sum; for (const [n, v] of l) { x -= v; if (x <= 0) return n; } return l[0][0]; };
  const town = (X: number) => { let v = 0; for (const s of stops) v = Math.max(v, s.stop.town * (1 - smooth(180 + 500 * s.stop.town, 500 + 1300 * s.stop.town, Math.abs(X - s.x)))); return v; };

  const wet = (X: number, Y: number) => {
    let deep = 0, frozen = 0, level = 0;
    for (const w of lakes) {
      const river = !!w.bridge && w.near < 5;
      if (Math.abs(X - w.X) > w.length / 2 + 60 + Math.abs(Y) * 0.5 || (Y < 0 && !river)) continue;
      const bend = river ? Y * 0.22 * noise(w.i * 3.1, seed + 5) + 24 * noise(Y / 160, seed + 40 + w.i) - 24 * noise(0, seed + 40 + w.i) : 45 * noise(Y / 90, seed + 40 + w.i);
      const across = 1 - smooth(w.length / 2 - 9, w.length / 2 + 9, Math.abs(X - w.X - bend));
      const shore = w.near + (river ? 0 : 14 * noise(X / 70, seed + 60 + w.i) + 5 * noise(X / 23, seed + 61 + w.i)), end = w.far * (1 + 0.18 * noise(X / 240, seed + 62 + w.i));
      const v = across * (river ? 1 : smooth(shore - 3, shore + 5, Y)) * (1 - smooth(end - 20, end + 20, Y));
      if (v > deep) { deep = v; frozen = w.frozen ? 1 : 0; level = river ? -w.bridge! : -2.6 - 0.6 * hash(w.i, seed); }
    }
    return { deep, frozen, level };
  };
  const height = (X: number, Y: number) => {
    const away = Math.abs(Y), far = smooth(26, 130, Y);
    let h = -1.5 - 0.75 * noise(X / 390, seed + 1) - 0.35 * noise(X / 120, seed + 2) + 0.16 * noise2(X / 11, Y / 9, seed + 6) + 0.5 * noise2(X / 37, Y / 24, seed + 15) * smooth(8, 20, away);
    h += far * (Y * (0.006 + 0.013 * noise2(X / 230, Y / 190, seed + 3)) + 0.8 * noise2(X / 60, Y / 45, seed + 4));
    // the line runs on a low bank
    h = mix(h, -0.40, 1 - smooth(second(X) && Y > 0 ? 7 : 2.9, second(X) && Y > 0 ? 13 : 8.8, away));
    // gravel under the tracks, with a shoulder on both sides
    const bed = 1 - smooth(0, 0.9, Math.max(-0.75 - Y, Y - (second(X) ? APART : 0) - GAUGE - 0.75)); h = mix(h, -RAIL, bed);
    // in front of a bridge the bank comes up to the rails, so that the girders come out of the ground
    if (Y < 0 && Y > -9) for (const b of spans) h = mix(h, -0.12, (1 - smooth(b.half + 4, b.half + 34, Math.abs(X - b.X))) * (1 - smooth(4.6, 8.6, -Y)) * smooth(1.3, 2.2, -Y));
    const w = wet(X, Y);
    h = mix(h, w.level, w.deep);
    const s = near(X), off = Math.abs(X - s.x), flat = (1 - smooth(HALF, HALF + 80, off)) * (1 - smooth(s.stop.stationAt! + 16, s.stop.stationAt! + 60, Math.abs(Y)));
    if (flat > 0 && away > 2) h = mix(h, -0.45, flat * (1 - bed));
    if (off < HALF && Y < EDGE + 0.01 && Y > BACK - 0.01) h = HIGH;
    for (const c of crossings) { const k = 1 - smooth(4, 14, Math.abs(X - c.X)); if (k > 0) h = mix(h, -0.15, k * (1 - smooth(50, 120, away))); }
    return h;
  };
  /** Two tracks as far as Gävle. */
  const doubled = line.x(3) + 300, second = (X: number) => X < doubled;

  const clearing = (X: number, Y: number) => {
    const s = near(X), off = Math.abs(X - s.x);
    if (off < HALF + 45 && Math.abs(Y) < s.stop.stationAt! + 24) return true;
    if (Y > 0) for (const m of marks) if (m.clear && Math.abs(X - m.X) < m.clear * 0.5 && Y < m.z + 25) return true;
    for (const c of crossings) if (Math.abs(X - c.X) < 5 + Math.abs(Y) * 0.02) return true;
    return wet(X, Y).deep > 0.02;
  };
  const edge = (X: number, l: Land) => Math.max(17, l.edge * 0.72 * (1 + 0.95 * (noise(X / 520, seed + 7) * 0.5 + noise(X / 170, seed + 8) * 0.32 + noise(X / 48, seed + 9) * 0.14))) + town(X) * 190;
  const wooded = (X: number, Y: number, l: Land) => smooth(0.9 - l.forest * 1.25, 1.25 - l.forest * 1.25, noise2(X / 330, Y / 210, seed + 10) * 0.5 + 0.5);

  function lamp(out: Item[], X: number, Y: number, up: number, color: Rgb, power: number, pool: number, more: Partial<Item> = {}) { const size = 3 + power; out.push({ X, Y: Y - 0.05, w: size, h: size, up, at: [0.5, 0.5], kind: 1, tint: color.map((c) => c * power) as Rgb, pool, ...more }); }
  const house = (out: Item[], X: number, Y: number, s: Drawing, k: number, flip: boolean) => { const shade = 0.86 + 0.16 * hash(Math.round(X), seed, 300); s = dressed(s, X, Y); out.push({ X, Y, w: s.wide * k, h: s.high * k, s, kind: 0, flip, tint: [shade, shade, shade], foot: 0.04 }); };

  const farms = new Stretch<Item[]>(260, 40, (k) => {
    const out: Item[] = [], X0 = k * 260, l = land(X0 + 130), r = (n: number) => hash(k, seed, 20, n), count = Math.floor(l.houses * 0.26 * (0.5 + 1.2 * hash(k, seed, 21)) + r(0));
    for (let i = 0; i < count; i++) {
      const X = X0 + 260 * r(10 + i), Y = clamp(mix(26, Math.min(edge(X, l) * 0.92, 240), r(30 + i)), 24, 260);
      if (clearing(X, Y) || town(X) > 0.35) continue;
      house(out, X, Y, some('cottage', r(50 + i)), 1, r(70 + i) < 0.5);
      if (r(90 + i) < 0.55) house(out, X + (r(97 + i) < 0.5 ? -1 : 1) * (17 + 9 * r(98 + i)), Y + 6 + 16 * r(99 + i), some('barn', r(95 + i)), 1, r(100 + i) < 0.5);
      if (r(110 + i) < 0.7) { const x = X + 8 + 6 * r(111 + i); house(out, x, Y - 4, art.lamp, 0.85, false); lamp(out, x, Y - 4, height(x, Y - 4) + 3.85, WARM, 0.7, 7); }
    }
    return out;
  });

  const tree = (out: Item[], X: number, Y: number, l: Land, r: (n: number) => number, inside: number) => {
    const kind = pick(l.trees, r(4)), s = some(kind, r(5)), tall = l.tall * (0.62 + 0.55 * r(6)) * (inside < 5 && r(7) < 0.4 ? 0.45 : 1) * (kind === 'birch' ? 0.86 : 1), shade = (0.80 + 0.22 * r(8)) * mix(1, 0.72, smooth(4, 40, inside));
    out.push({ X, Y, h: tall, w: (tall * s.wide) / s.high, s, kind: 0, flip: r(9) < 0.5, tint: [shade * (0.97 + 0.06 * r(10)), shade, shade * (0.98 + 0.05 * r(11))], foot: 0.045 });
    if (!year) return;
    const now = year(X), it = out.at(-1)!, broad = kind === 'birch'; it.skin = broad ? SKIN.plants : SKIN.needles; it.snow = now.cover; it.hue = now.hue; it.own4 = r(12);
    const leaf = clamp(now.leaf * 1.25 - 0.25 * r(13)); if (broad && leaf > 0.02) out.push({ ...it, Y: Y - 0.02, s: art[`leaves-${groups.get('birch')!.indexOf(s)}`], skin: SKIN.leaves, snow: leaf, hue: clamp(now.hue + (now.hue > 0.2 ? 0.42 : 0.12) * (r(14) - 0.5)), foot: 0 });
  };
  const trees = new Stretch<Item[]>(48, 44, (k) => {
    const out: Item[] = [], X0 = k * 48, l = land(X0 + 24), CELL = 4.8, homes = [...farms.between(X0 - 40, X0 + 88)].flat();
    for (let i = 0; i < 10; i++) {
      const x = X0 + i * CELL, rim = edge(x, l);
      for (let n = 0; n < 26; n++) {
        const r = (m: number) => hash(k, i, n, seed, m), Y = 13 + (n + r(1)) * CELL, X = x + CELL * r(2), inside = Y - rim, stand = inside > 0 ? wooded(X, Y, l) : 0;
        const chance = inside > 0 ? stand * (inside < 12 ? 0.74 : inside < 32 ? 0.46 : 0.24) : 0.0045 + 0.02 * smooth(-26, 0, inside) + 0.006 * smooth(0.2, 0.6, noise2(X / 60, Y / 40, seed + 14));
        if (r(3) > chance || clearing(X, Y)) continue;
        if (homes.some((h) => h.kind === 0 && Math.abs(h.X - X) < h.w * 0.5 + 3.5 + Math.max(0, h.Y - Y) * 0.32 && Y < h.Y + 5)) continue;
        tree(out, X, Y, l, r, inside);
      }
    }
    return out;
  });
  // on our side: now and then a few trees between us and the train, never a wall of them
  const front = new Stretch<Item[]>(40, 40, (k) => {
    const out: Item[] = [], X0 = k * 40, l = land(X0 + 20), group = noise(k / 2.3, seed + 71) + 0.25 * noise(k / 9, seed + 72);
    for (let i = 0; i < 9; i++) {
      const r = (m: number) => hash(k, i, seed, 73, m), X = X0 + 40 * r(0), Y = -11 - 78 * r(1);
      if (r(12) > smooth(0.05, 0.65, group) * (0.35 + 0.5 * l.forest) + 0.02 || clearing(X, Y) || town(X) > 0.3) continue;
      // a crown full of leaves would hide the train: broad trees stand only close to the line
      const bushy = year && year(X).leaf > 0.12; if (bushy && Y < -24) continue;
      tree(out, X, Y, { ...l, tall: l.tall * mix(0.5, 1, smooth(-14, -40, Y)), ...(bushy && Y < -15 ? { trees: { ...l.trees, birch: 0 } } : {}) }, r, 3);
    }
    for (let i = 0; i < Math.floor(l.shrubs * 2.4 * r0(k)); i++) {
      const r = (m: number) => hash(k, i, seed, 74, m), X = X0 + 40 * r(0), Y = r(1) < 0.5 ? -9 - 40 * r(2) : 9.5 + 22 * r(2);
      if (clearing(X, Y)) continue;
      const s = some('shrub', r(3)), m = 0.55 + 0.6 * r(4);
      out.push({ X, Y, w: s.wide * m, h: s.high * m, s, kind: 0, flip: r(5) < 0.5, tint: [0.9, 0.9, 0.93], foot: 0.12, ...(year ? { skin: s.high > s.wide ? SKIN.needles : s.wide === 2.6 ? SKIN.stone : SKIN.plants, snow: year(X).cover, hue: year(X).hue, own4: r(6) } : {}) });
    }
    // grass and flowers where no snow lies
    if (year && year(X0).cover < 0.5) for (let i = 0; i < 300; i++) {
      const r = (m: number) => hash(k, i, seed, 78, m), X = X0 + 40 * r(0), Y = r(1) < 0.78 ? -8.5 - 46 * r(2) ** 1.3 : 8.5 + 26 * r(2), now = year(X);
      if (r(3) < now.cover * 2 || noise2(X / 17, Y / 9, seed + 79) < 1.3 * r(4) - 0.75 || clearing(X, Y)) continue;
      const bloom = now.leaf > 0.5 && now.hue < 0.2 && r(5) < 0.30 + 0.25 * noise(X / 60, seed + 80), s = some(bloom ? 'flower' : 'tuft', r(6)), m = 0.45 + 0.6 * r(7) ** 2, shade = 0.85 + 0.25 * r(8);
      out.push({ X, Y, w: s.wide * m * (bloom ? 1 : 1.5), h: s.high * m, s, kind: 0, lit: 0.05, flip: r(9) < 0.5, tint: bloom ? [shade, shade, shade] : now.grass.map((c) => c * (0.95 + 0.45 * r(10)) * shade * (0.5 + 0.5 * now.day)) as Rgb, foot: 0.15 });
    }
    // a fence beside a field
    if (l.forest < 0.45 && hash(Math.floor(k / 5), seed, 75) < 0.35 && !clearing(X0 + 20, -13)) for (let i = 0; i < 4; i++) { const X = X0 + 9 * i + 6; if (!clearing(X, -13)) out.push({ X, Y: -13, w: 9.02, h: 1.6, s: dressed(art.fence, X), kind: 0, tint: [0.92, 0.92, 0.95], foot: 0.06 }); }
    return out;
  });
  const r0 = (k: number) => hash(k, seed, 76) * (1 + noise(k / 3, seed + 33));

  const ROWS = [128, 175, 240, 330, 460, 650, 900, 1300];
  const rows = ROWS.map((z0, row) => {
    const step = 46 * (1 + row * 0.14);
    return new Stretch<Item[]>(step, 90, (k) => {
      const r = (n: number) => hash(k, row, seed, 41, n), X = (k + 0.5) * step, Y = z0 * (1 + 0.1 * (r(1) - 0.5)), l = land(X), open = row < ROWS.length - 2 ? wooded(X, Y, { ...l, forest: Math.min(1, l.forest + 0.1 * row) }) : 1;
      if (Y < edge(X, l) || r(2) > open + 0.05 || wet(X, Y).deep > 0.05 || clearing(X, Y) || (town(X) > 0.4 && row < 3)) return [];
      const s = some('forest', r(3)), h = l.tall * 1.42 * (0.85 + 0.35 * r(4)), w = Math.max((h * s.wide) / s.high, step * 1.3), shade = 0.74 + 0.12 * r(5), part = clamp((step * 1.55) / w, 0.35, 1), left = r(6) * (1 - part);
      const wood: Item = { X, Y, w: w * part, h, s: { ...s, x: s.x + s.w * left, w: s.w * part }, kind: 0 as const, flip: r(7) < 0.5, tint: [shade, shade, shade * 1.02] as Rgb, foot: 0.2, side: 0.1 };
      if (!year) return [wood];
      const now = year(X), out: Item[] = [Object.assign(wood, { skin: SKIN.needles, snow: now.cover, hue: now.hue, own4: r(8) })], b = (l.trees.birch ?? 0) / Object.values(l.trees).reduce((p, q) => p + q, 1e-6), leaf = now.leaf;
      // broad crowns stand among the firs, more of them where the land has many
      if (leaf > 0.03 && r(9) < 0.25 + 1.2 * b) { const g = some('grove', r(10)); out.push({ ...wood, Y: Y - 1, h: h * 0.86, s: { ...g, x: g.x + g.w * left, w: g.w * part }, skin: SKIN.leaves, snow: leaf, hue: clamp(now.hue + (now.hue > 0.2 ? 0.4 : 0.1) * (r(11) - 0.5)) }); }
      return out;
    });
  });

  const HILLS = [2300, 3900, 6400];
  const hills = HILLS.map((z0, row) => {
    const step = [2100, 3100, 4300][row];
    return new Stretch<Item[]>(step, 24, (k) => {
      const r = (n: number) => hash(k, row, seed, 51, n), X = (k + 0.5 + 0.3 * (r(8) - 0.5)) * step, l = land(X), ranges = l.hills as Record<string, number>;
      // the nearest row is forest, the peaks stand behind
      const name = row === 0 ? 'wood' : pick({ wood: (ranges.wood ?? 0) * (row === 2 ? 0.4 : 1) + 1e-6, fell: ranges.fell ?? 0, peak: (ranges.peak ?? 0) * (row === 2 ? 2 : 0.8) }, r(1));
      // always whole: a drawing comes down to the ground at both ends, so nothing behind it shines through
      const s = some(name, r(9)), h = s.high * mix(0.35, 1.25, l.height) * (0.78 + 0.5 * r(4)) * [0.55, 0.85, 1.35][row];
      return [{ X, Y: z0 * (0.95 + 0.1 * r(5)), w: step * (2.1 + 0.6 * r(6)), h, up: -10, s, kind: 0 as const, flip: r(7) < 0.5, tint: [0.88, 0.88, 0.90] as Rgb, foot: 0.10, hill: true, ...(year ? { skin: SKIN.hills, snow: year(X).tops, hue: year(X).hue, own4: r(10) } : {}) }];
    });
  });

  const streets = new Stretch<Item[]>(34, 70, (k) => {
    const out: Item[] = [], X0 = k * 34, v = town(X0 + 17), r = (n: number) => hash(k, seed, 61, n);
    if (v < 0.06) return out;
    const s = near(X0), by = Math.abs(X0 + 17 - s.x) < HALF - 20 ? s.stop.stationAt! + 26 : 40;
    [0, 1, 2, 3].forEach((row) => {
      const X = X0 + 34 * r(row), Y = by + row * 38 + 16 * r(10 + row);
      if (r(20 + row) > v * 1.15 + 0.1 * row || clearing(X, Y)) return;
      const block = v > 0.42 && r(30 + row) < v;
      house(out, X, Y, some(block ? 'block' : 'cottage', r(40 + row)), 1, r(50 + row) < 0.5);
    });
    if (v > 0.16 && r(60) < 0.75) { const X = X0 + 17, Y = by - 9; if (!clearing(X, Y)) { house(out, X, Y, art.lamp, 1.15, false); lamp(out, X, Y, height(X, Y) + 5.25, WARM, 0.75, 10); } }
    return out;
  });
  const lights = new Stretch<Item[]>(150, 40, (k) => {
    const out: Item[] = [], X0 = k * 150, l = land(X0 + 75), v = town(X0 + 75), n = Math.floor(v * 16 + l.houses * 0.16 + hash(k, seed, 70));
    for (let i = 0; i < n; i++) { const r = (m: number) => hash(k, i, seed, 71, m), X = X0 + 150 * r(0), Y = 190 + 900 * r(1), size = 2.4 + Y * 0.012; out.push({ X, Y, w: size, h: size, up: height(X, Y) + 5 + 7 * v * r(2), at: [0.5, 0.5], kind: 1, tint: (r(3) < 0.75 ? WARM : COOL).map((c) => c * (0.45 + 0.45 * r(4))) as Rgb }); }
    return out;
  });
  // masts and wires go with the line the whole way
  const wires = new Stretch<Item[]>(60, 14, (k) => {
    const X = k * 60, Y = second(X) ? 7.6 : 2.9;
    return [{ X, Y, up: -0.45, w: 2.4, h: 8.2, s: dressed(art.mast, X), kind: 8, tint: [0.9, 0.9, 0.92] }, { X: X + 30, Y: 0.4, up: 5.40, w: 60.05, h: 1.8, s: art.wires, kind: 8, tint: [0.9, 0.9, 0.92] }, ...(second(X) ? [{ X: X + 30, Y: 4.8, up: 5.40, w: 60.05, h: 1.8, s: art.wires, kind: 8 as const, tint: [0.8, 0.8, 0.85] as Rgb }] : [])];
  });

  const places: Item[] = [];
  const put = (name: string, X: number, Y: number, more: Partial<Item> & { size?: number } = {}) => { const found = art[name]; if (!found) throw new Error(`there is no drawing "${name}"`); if (year && name === 'xmas' && year(X).cover < 0.6) return; const s = dressed(found, X, Y), { size = 1, ...rest } = more; places.push({ X, Y, w: s.wide * size, h: s.high * size, s, kind: 0, tint: [1, 1, 1], foot: 0.03, ...rest }); };
  for (const { stop, x, i } of stops) {
    const r = (n: number) => hash(i, seed, 91, n), small = stop.town < 0.25, lead = stop.camera ? (stop.camera.from + stop.camera.to) / 2 : 1;
    put(stop.station!, x + lead + 14 * (r(2) - 0.5), stop.stationAt!, { size: 1.05 });
    const gap = small ? 30 : 20, post = x + 9 + 5 * (r(3) - 0.5);
    // nothing stands right behind a lamp post
    const free = (X: number, wide: number) => { const d = X - post - Math.round((X - post) / gap) * gap; return Math.abs(d) < wide ? X + (d < 0 ? -1 : 1) * (wide - Math.abs(d)) : X; };
    for (let k = -Math.floor(HALF / gap); k * gap < HALF; k++) { const X = post + k * gap; put('lamp', X, -6.0, { up: HIGH, size: 0.84, foot: 0 }); lamp(places, X, -6.0, HIGH + 3.86, WARM, small ? 0.85 : 0.95, 8); }
    // beyond the train: the lamps of the other platform or the yard
    for (let k = -4; k <= 4; k++) { const X = x + 3 + k * 31 + 8 * r(20 + k + 4); put('lamp', X, 13, { size: 1.05 }); lamp(places, X, 13, height(X, 13) + 4.75, WARM, 0.8, 10); }
    for (const dx of [lead - 11.5, lead + 62, lead - 70]) put('sign', free(x + dx, 3.6), -5.7, { up: HIGH, sign: i, foot: 0 });
    put('clock', free(x + lead + 13.5, 2.2), -5.5, { up: HIGH, sign: -1, foot: 0 });
    put('bench', free(x + lead + 6.2 + 2 * r(4), 1.9), -5.6, { up: HIGH, foot: 0 }); put('bench', free(x + lead - 24, 1.9), -5.6, { up: HIGH, foot: 0 });
    if (r(5) < 0.55 || i === 0) put('cart', free(x + lead + 19 + 3 * r(6), 2), -5.2, { up: HIGH, foot: 0 });
    if (small || r(7) < 0.4) put('shelter', free(x + lead - 31 - 4 * r(8), 3.5), -5.2, { up: HIGH, foot: 0 });
    put('xmas', x + lead + (r(9) < 0.5 ? -21 : 21) + 14 * (r(2) - 0.5), stop.stationAt! - 7, { size: 1.25 });
  }
  for (const m of marks) { const s = art[m.sprite]; put(m.sprite, m.X, m.z, { size: m.height ? m.height / s.high : 1, flip: m.flip, side: s.group === 'pano' ? 0.06 : 0, ...(s.group === 'pano' && m.z > 1500 ? { hill: true, up: -10, side: 0 } : {}) }); }
  for (const [k, c] of crossings.entries()) {
    for (const side of [-1, 1]) { put('barrier', c.X + (side > 0 ? 3 : -3), side * 6, { flip: side < 0, up: -0.3 }); for (const n of [0, 1]) lamp(places, c.X + (side > 0 ? -0.15 : 0.15) * 1 + (n - 0.5) * 0.4 + (side > 0 ? 3 - 3.15 : -3 + 3.15), side * 6 - 0.05, 2.08, RED, 0.5, 0, { blink: n, w: 1, h: 1 }); }
    if (c.car) { put('car', c.X, 13, { flip: k % 2 === 0, up: -0.3 }); lamp(places, c.X + (k % 2 ? 2.6 : -2.6), 12.9, 0.45, COOL, 0.6, 6); }
    put('lamp', c.X - 7, 15, { size: 1.15 }); lamp(places, c.X - 7, 15, height(c.X - 7, 15) + 5.25, WARM, 0.8, 11);
  }
  for (const s of stops) if (s.i > 0) { put('signal', s.x - HALF - 60, 3.4, { up: -0.45 }); lamp(places, s.x - HALF - 60, 3.35, 3.05, GREEN, 0.35, 0); }
  for (const b of spans) for (let X = b.X - b.half; X < b.X + b.half; X += 40) places.push({ X: X + 20, Y: -1.9, up: -0.35 - 19.4, w: 40.02, h: 20, s: dressed(art.span, b.X), kind: 0, tint: [0.95, 0.95, 0.98], foot: 0 });
  places.sort((a, b) => a.X - b.X);
  const widest = Math.max(...places.map((p) => p.w));

  return {
    height, water: wet, spans, doubled,
    platform: (X, Y) => Math.abs(X - near(X).x) < HALF && Y <= EDGE + 0.01 && Y >= BACK - 0.01,
    held: () => [trees, front, farms, streets, lights, wires, ...rows, ...hills].reduce((n, r) => n + r.size, 0),
    view(X, far) {
      const out: Item[] = [], reach = (Y: number) => 0.72 * (far + Y);
      const add = (list: Iterable<Item[]>) => { for (const items of list) for (const i of items) { const z = far + i.Y; if (z > 6.5 && Math.abs(i.X - X) < 0.72 * z + i.w / 2 + 3) out.push(i); } };
      const span = <T,>(s: Stretch<T>, r: number) => s.between(X - r, X + r);
      add(span(trees, reach(140) + 10)); add(span(front, reach(40) + 10)); add(span(farms, reach(260) + 20)); add(span(streets, reach(230) + 40)); add(span(lights, 850)); add(span(wires, reach(8) + 32));
      rows.forEach((r, i) => add(span(r, reach(ROWS[i] * 1.06) + 90))); hills.forEach((r, i) => add(span(r, reach(HILLS[i] * 1.06) + 6500)));
      let a = 0, b = places.length;
      while (a < b) { const m = (a + b) >> 1; if (places[m].X < X - 3200 - widest) a = m + 1; else b = m; }
      for (let k = a; k < places.length && places[k].X < X + 3200 + widest; k++) { const p = places[k], z = far + p.Y; if (z > 6.5 && Math.abs(p.X - X) < 0.72 * z + p.w / 2 + 3) out.push(p); }
      return out;
    },
  };
}
