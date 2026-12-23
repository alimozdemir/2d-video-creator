/**
 * The land along the line. It is never stored and never repeats: every stretch is worked out from its own place on the line when it comes
 * into view and forgotten once it is behind, so the memory in use stays the same however long the ride is. The same place always
 * looks the same, whichever moment is asked for first.
 */
import type { Kit, Sprite } from './kit.ts';
import { across, F, FLOOR, GROUND, PLATFORM, px, py } from './lens.ts';
import { along, clamp, hash, mix, noise, smooth, type Timeline } from './timeline.ts';
import type { JourneyScene, Land, Landmark, Rgb, Water } from './types.ts';

/** Something that stands in the land. */
export interface Item {
  X: number; z: number;
  /** m; `down` is where its foot is below our eyes, else it stands on the ground. */
  w: number; h: number; down?: number;
  sprite?: Sprite;
  /** 0 a cut-out, 1 a glow of light, 2 a rock wall, 3 a soft shadow on the ground. */
  kind: 0 | 1 | 2 | 3;
  flip?: boolean;
  tint: Rgb;
  /** How much of the foot fades into the snow, and of the sides into the neighbour, 0..1. */
  foot?: number; side?: number;
  /** Speed of its own, m/s along the line. */
  own?: number;
  /** A glow that lies on the snow as well, radius in m. */
  pool?: number;
  /** Text to write on it, for the signs. */
  sign?: number;
  /** Light swings through the carriage as we pass it. */
  sweep?: number;
  blink?: number;
}

/** Noise over the land, -1..1. */
export function noise2(x: number, z: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (mix(mix(hash(i, j, seed), hash(i + 1, j, seed), u), mix(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), u), v)) * 2 - 1;
}

/** Keeps the stretches in view, and only those. */
class Stretch<T> {
  private kept = new Map<number, T>();
  readonly length: number;
  private make: (k: number) => T;
  private room: number;
  constructor(length: number, room: number, make: (k: number) => T) { this.length = length; this.room = room; this.make = make; }
  get(k: number): T {
    let v = this.kept.get(k);
    if (v === undefined) {
      v = this.make(k);
      this.kept.set(k, v);
      if (this.kept.size > this.room) this.kept.delete(this.kept.keys().next().value!);
    }
    return v;
  }
  *between(a: number, b: number): Generator<T> { for (let k = Math.floor(a / this.length); k <= Math.floor(b / this.length); k++) yield this.get(k); }
  get size() { return this.kept.size; }
}

const WARM: Rgb = [1, 0.74, 0.42], SODIUM: Rgb = [1, 0.62, 0.3], COOL: Rgb = [0.86, 0.9, 1], RED: Rgb = [1, 0.16, 0.1], GREEN: Rgb = [0.3, 1, 0.62];
/** Where the platform begins and ends, how far it reaches back. */
export const EDGE = 5.1, BACK = 14.5, HALF = 135;
/** The tunnel at a stop under the ground: this far from its middle to each mouth, m. */
const MOUTH = 640, ROCK = 8.4, CAVE = 17;

export interface World {
  /** How far the ground is below our eyes, m. */
  down(X: number, z: number): number;
  /** 0 land .. 1 water; `frozen` 0..1. */
  water(X: number, z: number): { deep: number; frozen: number };
  /** 0 no platform .. 1 one, and how much snow lies on it. */
  platform(X: number, z: number): { here: boolean; snow: number };
  /** Everything in view from a place on the line at a moment. */
  view(s: number, t: number): Item[];
  /** 0 outside .. 1 inside the tunnel, for a place on the line. */
  tunnel(X: number): boolean;
  land(X: number): Land;
  /** How many stretches are held right now. */
  held(): number;
}

export function createWorld(j: JourneyScene, line: Timeline, kit: Kit): World {
  const seed = j.seed, all = Object.entries(kit.world);
  const groups = new Map<string, Sprite[]>();
  for (const [name, s] of all) { const g = name.startsWith('forest') ? 'forest' : name.startsWith('station') ? 'station' : s.group === 'pano' ? name : s.group; groups.set(g, [...(groups.get(g) ?? []), s]); }
  const has = (g: string) => groups.has(g);
  /** A cut-out of a kind of thing; while a kind is not painted yet, the next best one. */
  const some = (g: string, r: number, ...instead: string[]): Sprite | undefined => { const l = groups.get([g, ...instead].find(has) ?? ''); return l?.[Math.floor(r * l.length * 0.99999)]; };

  const stops = line.stops.map((s, i) => ({ ...s, stop: j.stops[i], i }));
  const caves = stops.filter((s) => s.stop.underground).map((s) => s.x);
  const near = (X: number) => { let best = stops[0]; for (const s of stops) if (Math.abs(s.x - X) < Math.abs(best.x - X)) best = s; return best; };
  const tunnel = (X: number) => caves.some((c) => Math.abs(X - c) < MOUTH);
  const lakes = j.water.map((w: Water, i) => ({ ...w, X: line.x(w.at), i }));
  const marks = j.landmarks.map((m: Landmark) => ({ ...m, X: line.x(m.at) + (m.shift ?? 0) }));
  const crossings = j.crossings.map((c) => ({ ...c, X: line.x(c.at) }));

  const blendTrees = (a: Land['trees'], b: Land['trees'], k: number) => { const out: Record<string, number> = {}; for (const n of ['spruce', 'taiga', 'pine', 'birch'] as const) out[n] = mix(a[n] ?? 0, b[n] ?? 0, k); return out; };
  const land = (X: number): Land => {
    const at = line.place(X), { a, b, k } = along(j.land, at), n = (key: 'forest' | 'edge' | 'tall' | 'houses' | 'height' | 'shrubs') => mix(a[key], b[key], k);
    const hills: Record<string, number> = {};
    for (const h of ['hill-a', 'hill-b', 'hill-c'] as const) hills[h] = mix(a.hills[h] ?? 0, b.hills[h] ?? 0, k);
    return { at, forest: n('forest'), edge: n('edge'), tall: n('tall'), houses: n('houses'), height: n('height'), shrubs: n('shrubs'), trees: blendTrees(a.trees, b.trees, k), hills };
  };
  /** 1 in the middle of a town .. 0 out in the country. */
  const town = (X: number) => { let v = 0; for (const s of stops) if (!s.stop.underground) v = Math.max(v, s.stop.town * (1 - smooth(180 + 500 * s.stop.town, 500 + 1300 * s.stop.town, Math.abs(X - s.x)))); return v; };

  // ---- the ground
  const wet = (X: number, z: number) => {
    let deep = 0, frozen = 0, level = 0;
    for (const w of lakes) {
      const reach = w.length / 2 + 60;
      if (Math.abs(X - w.X) > reach + z * 0.5) continue;
      // a river runs away from us at a slant, a lake has bays
      const bend = w.bridge && w.near < 5 ? z * 0.22 * noise(w.i * 3.1, seed + 5) + 24 * noise(z / 160, seed + 40 + w.i) : 45 * noise(z / 90, seed + 40 + w.i);
      const along = 1 - smooth(w.length / 2 - 9, w.length / 2 + 9, Math.abs(X - w.X - bend));
      const shore = w.near + (w.near > 5 ? 14 * noise(X / 70, seed + 60 + w.i) + 5 * noise(X / 23, seed + 61 + w.i) : 0), end = w.far * (1 + 0.18 * noise(X / 240, seed + 62 + w.i));
      const v = along * (w.near > 5 ? smooth(shore - 3, shore + 5, z) : 1) * (1 - smooth(end - 20, end + 20, z));
      if (v > deep) { deep = v; frozen = w.frozen ? 1 : 0; level = w.bridge ?? 4.2 + 0.6 * hash(w.i, seed); }
    }
    return { deep, frozen, level };
  };
  const down = (X: number, z: number) => {
    let d = GROUND + 0.75 * noise(X / 390, seed + 1) + 0.35 * noise(X / 120, seed + 2);
    // relief grows with distance, and the land rises a little away from the line
    const far = smooth(26, 130, z);
    d -= far * (z * (0.006 + 0.013 * noise2(X / 230, z / 190, seed + 3)) + 0.8 * noise2(X / 60, z / 45, seed + 4));
    d -= 0.16 * noise2(X / 11, z / 9, seed + 6);
    const w = wet(X, z);
    d = mix(d, w.level, w.deep);
    const s = near(X), away = Math.abs(X - s.x), flat = (1 - smooth(HALF - 4, HALF + 70, away)) * (1 - smooth(s.stop.stationAt! + 16, s.stop.stationAt! + 60, z));
    if (flat > 0) d = mix(d, z < BACK && away < HALF ? PLATFORM : PLATFORM + 0.55, flat);
    for (const c of crossings) { const k = 1 - smooth(5, 45, Math.abs(X - c.X)); if (k > 0) d = mix(d, 2.35, k * (1 - smooth(50, 120, z))); }
    return d;
  };

  // ---- what must stay clear of trees
  const clearing = (X: number, z: number) => {
    const s = near(X), away = Math.abs(X - s.x);
    if (away < HALF + 45 && z < s.stop.stationAt! + 24) return true;
    for (const m of marks) if (m.clear && Math.abs(X - m.X) < m.clear * 0.5 && z < m.z + 25) return true;
    for (const c of crossings) if (Math.abs(X - c.X) < 5 + z * 0.02) return true;
    return wet(X, z).deep > 0.02;
  };

  /** How far the forest stands back here, m. */
  const edge = (X: number, l: Land) => {
    const v = noise(X / 520, seed + 7) * 0.5 + noise(X / 170, seed + 8) * 0.32 + noise(X / 48, seed + 9) * 0.14, gap = town(X);
    return Math.max(34, l.edge * (1 + v * 0.95)) + gap * 190;
  };
  const wooded = (X: number, z: number, l: Land) => smooth(0.9 - l.forest * 1.25, 1.25 - l.forest * 1.25, noise2(X / 330, z / 210, seed + 10) * 0.5 + 0.5) ;

  const kinds = (l: Land, r: number, big = false) => {
    const t = l.trees as Record<string, number>, sum = Object.values(t).reduce((a, b) => a + b, 0);
    let x = r * sum;
    for (const [n, v] of Object.entries(t)) { x -= v; if (x <= 0) return n; }
    return big ? 'spruce' : 'taiga';
  };

  // houses first: the trees keep away from them
  const farms = new Stretch<Item[]>(260, 40, (k) => {
    const out: Item[] = [], X0 = k * 260, l = land(X0 + 130), want = l.houses * 0.26 * (0.5 + 1.2 * hash(k, seed, 21)), r = (n: number) => hash(k, seed, 20, n);
    const count = Math.floor(want + r(0));
    for (let i = 0; i < count; i++) {
      const X = X0 + 260 * r(10 + i), rim = edge(X, l), z = clamp(mix(48, Math.min(rim * 0.92, 300), r(30 + i)), 46, 300);
      if (tunnel(X) || clearing(X, z) || town(X) > 0.35) continue;
      const main = some('cottage', r(50 + i));
      if (!main) continue;
      house(out, X, z, main, 1, r(70 + i) < 0.5);
      // a farm has its barn and shed beside it
      if (r(90 + i) < 0.55) { const b = kit.world[r(95 + i) < 0.55 ? 'cottage-3' : 'cottage-4'] ?? main; house(out, X + (r(97 + i) < 0.5 ? -1 : 1) * (15 + 9 * r(98 + i)), z + 6 + 16 * r(99 + i), b, 1, r(100 + i) < 0.5); }
      if (r(110 + i) < 0.7) lamp(out, X + 7 + 6 * r(111 + i), z - 4, 4.4, WARM, 0.75, 7);
    }
    return out;
  });
  function house(out: Item[], X: number, z: number, sprite: Sprite, scale: number, flip: boolean) {
    const shade = 0.9 + 0.16 * hash(Math.round(X), seed, 300);
    out.push({ X, z, w: (sprite.w / sprite.ppm) * scale, h: (sprite.h / sprite.ppm) * scale, sprite, kind: 0, flip, tint: [shade, shade, shade], foot: 0.05 });
  }
  /** A light, its glow and the light it throws on the snow. */
  function lamp(out: Item[], X: number, z: number, up: number, color: Rgb, power: number, pool: number, more: Partial<Item> = {}) {
    const d = down(X, z) - up, size = 1.5 + 0.5 * power;
    out.push({ X, z: z - 0.05, w: size * 2, h: size * 2, down: d + size, kind: 1, tint: [color[0] * power, color[1] * power, color[2] * power], pool, ...more });
  }

  const trees = new Stretch<Item[]>(48, 40, (k) => {
    const out: Item[] = [], X0 = k * 48, l = land(X0 + 24), CELL = 4.8;
    if (tunnel(X0 + 24)) return out;
    const homes = [...farms.between(X0 - 40, X0 + 88)].flat();
    for (let i = 0; i < 10; i++) {
      const x = X0 + i * CELL, rim = edge(x, l);
      for (let zi = 0; zi < 26; zi++) {
        const z0 = 26 + zi * CELL, r = (n: number) => hash(k, i, zi, seed, n), z = z0 + CELL * r(1), X = x + CELL * r(2);
        const inside = z - rim, stand = inside > 0 ? wooded(X, z, l) : 0;
        // thick at the edge, where the light reaches the ground; behind it one only sees tops
        const chance = inside > 0 ? stand * (inside < 12 ? 0.74 : inside < 32 ? 0.46 : 0.24) : 0.0045 + 0.02 * smooth(-26, 0, inside) + 0.006 * smooth(0.2, 0.6, noise2(X / 60, z / 40, seed + 14));
        if (r(3) > chance || clearing(X, z)) continue;
        if (homes.some((h) => h.kind === 0 && Math.abs(h.X - X) < h.w * 0.5 + 3.5 + Math.max(0, h.z - z) * 0.32 && z < h.z + 5)) continue;
        const name = kinds(l, r(4)), s = some(name, r(5), name === 'birch' ? 'birch' : 'taiga', 'spruce');
        if (!s) continue;
        // young trees at the rim, grown ones behind
        const grown = l.tall * (0.62 + 0.55 * r(6)) * (inside < 5 && r(7) < 0.4 ? 0.45 : 1) * (name === 'birch' ? 0.82 : 1);
        const shade = (0.82 + 0.24 * r(8)) * mix(1, 0.74, smooth(4, 40, inside));
        out.push({ X, z, h: grown, w: (grown * s.w) / s.h, sprite: s, kind: 0, flip: r(9) < 0.5, tint: [shade * (0.97 + 0.06 * r(10)), shade, shade * (0.98 + 0.05 * r(11))], foot: 0.045 });
      }
    }
    return out;
  });

  const shrubs = new Stretch<Item[]>(60, 30, (k) => {
    const out: Item[] = [], X0 = k * 60, l = land(X0 + 30);
    if (tunnel(X0 + 30)) return out;
    const n = Math.floor(l.shrubs * 0.6 * 4 * hash(k, seed, 31) * (1 + noise(k / 3, seed + 33)));
    for (let i = 0; i < n; i++) {
      const r = (m: number) => hash(k, i, seed, 32, m), X = X0 + 60 * r(0), z = 12.5 + 44 * r(1) * r(1);
      if (clearing(X, z)) continue;
      // young trees and birch bushes that came up along the line
      const s = some('shrub', r(2)) ?? some(kinds(l, r(2)), r(5), 'spruce')!, h = s.group === 'shrub' ? (s.h / s.ppm) * (0.8 + 0.5 * r(3)) : 0.7 + 2.3 * r(3) * r(6);
      out.push({ X, z, w: (h * s.w) / s.h, h, sprite: s, kind: 0, flip: r(4) < 0.5, tint: [0.95, 0.95, 0.97], foot: 0.1 });
    }
    return out;
  });

  // the far forest: painted stretches of it, one behind the other, each cut and lit differently
  const ROWS = [158, 205, 270, 360, 490, 680, 950];
  const rows = ROWS.map((z0, row) => {
    const step = 46 * (1 + row * 0.1);
    return new Stretch<Item[]>(step, 60, (k) => {
      const r = (n: number) => hash(k, row, seed, 41, n), X = k * step + step * 0.5, z = z0 * (1 + 0.1 * (r(1) - 0.5)), l = land(X);
      if (tunnel(X)) return [];
      const rim = edge(X, l), open = row < ROWS.length - 2 ? wooded(X, z, { ...l, forest: Math.min(1, l.forest + 0.1 * row) }) : 1;
      if (z < rim || r(2) > open + 0.05 || wet(X, z).deep > 0.05 || (town(X) > 0.4 && row < 3)) return [];
      const far = l.at > 18.1 && has('forest') && kit.world['forest-c'], pool = groups.get('forest')?.filter((s) => s !== kit.world['forest-c']) ?? [];
      const s = far ? kit.world['forest-c'] : pool[Math.floor(r(3) * pool.length * 0.999)];
      if (!s) return [];
      const h = (far ? l.tall * 1.3 : l.tall * 1.42) * (0.85 + 0.35 * r(4)), w = Math.max((h * s.w) / s.h, step * 1.3), shade = 0.8 + 0.12 * r(5);
      // a piece of the painting, never the same one: 55..100 % of its width
      const part = clamp((step * 1.55) / w, 0.35, 1), left = r(6) * (1 - part);
      const cut: Sprite = { ...s, x: s.x + s.w * left, w: s.w * part };
      return [{ X, z, w: w * part, h, sprite: cut, kind: 0 as const, flip: r(7) < 0.5, tint: [shade, shade, shade * 1.02] as Rgb, foot: 0.2, side: 0.1 }];
    });
  });

  const HILLS = [2300, 3500, 5200];
  const hills = HILLS.map((z0, row) => {
    const step = 1150 + row * 550;
    return new Stretch<Item[]>(step, 24, (k) => {
      const r = (n: number) => hash(k, row, seed, 51, n), X = k * step + step * 0.5, l = land(X), names = Object.entries(l.hills).filter(([n, v]) => v > 0 && has(n));
      if (!names.length) return [];
      let x = r(1) * names.reduce((a, [, v]) => a + v, 0), name = names[0][0];
      for (const [n, v] of names) { x -= v; if (x <= 0) { name = n; break; } }
      const s = kit.world[name], part = 0.62 + 0.38 * r(2), left = r(3) * (1 - part), h = (55 + 200 * l.height) * (0.62 + 0.7 * r(4)) * (1 + row * 0.42) * (name === 'hill-a' ? 0.75 : 1);
      return [{ X, z: z0 * (0.95 + 0.1 * r(5)), w: step * (1.75 + 0.5 * r(6)), h, down: 8, sprite: { ...s, x: s.x + s.w * left, w: s.w * part }, kind: 0 as const, flip: r(7) < 0.5, tint: [0.9, 0.9, 0.92] as Rgb, foot: 0.12, side: 0.2 }];
    });
  });

  // towns: rows of houses, a street with lamps, the lights beyond
  const streets = new Stretch<Item[]>(34, 60, (k) => {
    const out: Item[] = [], X0 = k * 34, v = town(X0 + 17), r = (n: number) => hash(k, seed, 61, n);
    if (tunnel(X0 + 17)) return out;
    if (v > 0.06) {
      const s = near(X0), byStation = Math.abs(X0 + 17 - s.x) < HALF - 20 ? s.stop.stationAt! + 30 : 62;
      [0, 1, 2].forEach((row) => {
        const X = X0 + 34 * r(row), z = byStation + row * 42 + 16 * r(10 + row);
        if (r(20 + row) > v * 1.15 + 0.1 * row || clearing(X, z)) return;
        const block = v > 0.42 && r(30 + row) < v, b = block ? some('suburb', r(40 + row), 'cottage') : some(r(45 + row) < 0.25 ? 'village' : 'cottage', r(40 + row), 'cottage');
        if (b) house(out, X, z, b, block && b.group === 'cottage' ? 1.3 : 1, r(50 + row) < 0.5);
      });
      if (v > 0.16 && r(60) < 0.75) {
        const X = X0 + 17, z = byStation - 9, post = kit.world['roadside-4'] ?? kit.world['platform-2'];
        if (!clearing(X, z)) { house(out, X, z, post, 6 / (post.h / post.ppm), false); lamp(out, X, z, 5.2, SODIUM, 0.8, 11, { sweep: 0.12 }); }
      }
      if (has('town') && k % 2 === 0 && r(70) < v * 1.3) { const t = kit.world.town, h = 24 + 8 * r(71), z = byStation + 150 + 90 * r(72); out.push({ X: X0, z, w: (h * t.w) / t.h, h, sprite: t, kind: 0, flip: r(73) < 0.5, tint: [0.92, 0.92, 0.95], foot: 0.06, side: 0.08 }); }
    }
    return out;
  });
  const lights = new Stretch<Item[]>(150, 40, (k) => {
    const out: Item[] = [], X0 = k * 150, l = land(X0 + 75), v = town(X0 + 75), n = Math.floor(v * 16 + l.houses * 0.16 + hash(k, seed, 70));
    if (tunnel(X0 + 75)) return out;
    for (let i = 0; i < n; i++) {
      const r = (m: number) => hash(k, i, seed, 71, m), X = X0 + 150 * r(0), z = 190 + 900 * r(1), size = 1.2 + z * 0.006;
      out.push({ X, z, w: size * 2, h: size * 2, down: down(X, z) - 5 - 7 * v * r(2) + size, kind: 1, tint: (r(3) < 0.75 ? WARM : COOL).map((c) => c * (0.5 + 0.5 * r(4))) as Rgb });
    }
    return out;
  });

  const animals = new Stretch<Item[]>(900, 8, (k) => {
    const r = (n: number) => hash(k, seed, 81, n), X = k * 900 + 900 * r(0), l = land(X), z = 44 + 30 * r(1);
    if (!has('animal') || r(2) > 0.3 || town(X) > 0.05 || tunnel(X) || clearing(X, z) || z > edge(X, l) - 4) return [];
    const north = l.at > 15.5, pick = (n: string) => kit.world[n], s = north ? pick(r(3) < 0.5 ? 'reindeer-0' : 'reindeer-1') : pick(r(3) < 0.55 ? 'moose' : 'fox');
    const herd = north ? 2 + Math.floor(4 * r(4)) : 1;
    return Array.from({ length: herd }, (_, i) => { const a = i ? pick(r(40 + i) < 0.5 ? 'reindeer-0' : 'reindeer-1') : s; return { X: X + i * (3.2 + 2 * r(10 + i)), z: z + 9 * r(20 + i), w: a.w / a.ppm, h: a.h / a.ppm, sprite: a, kind: 0 as const, flip: r(30 + i) < 0.5, tint: [0.95, 0.95, 0.97] as Rgb, foot: 0.06 }; });
  });

  // ---- places that exist once
  const places: Item[] = [];
  const put = (name: string, X: number, z: number, more: Partial<Item> & { height?: number } = {}) => {
    const s = kit.world[name];
    if (!s) return;
    const part = s.base ?? 1, h = more.height ?? (s.h * part) / s.ppm, { height: _, ...rest } = more;
    places.push({ X, z, h, w: (h * s.w) / (s.h * part), sprite: part < 1 ? { ...s, h: s.h * part } : s, kind: 0, tint: [1, 1, 1], foot: 0.04, ...rest });
  };
  for (const s of stops) {
    const { stop, x, i } = s, at = stop.stationAt ?? 40, small = stop.town < 0.25, r = (n: number) => hash(i, seed, 91, n), cave = stop.underground;
    // the building stands in the middle of the big window while the train waits
    const middle = x + across(655 + 300 * (r(2) - 0.5), at);
    if (cave) {
      const rock = (a: number, b: number, z: number) => places.push({ X: (a + b) / 2, z, w: b - a, h: 14, down: 4, kind: 2, tint: [((((a + b) / 2 - x - 9) % 26) + 26) % 26, z === ROCK ? 7.4 : 9.2, 0] });
      rock(x - MOUTH, x - HALF, ROCK); rock(x + HALF, x + MOUTH, ROCK); rock(x - HALF - 14, x + HALF + 14, CAVE);
      for (let k = -Math.floor(MOUTH / 26); k <= MOUTH / 26; k++) {
        const X = x + k * 26 + 9, wall = Math.abs(X - x) < HALF ? CAVE : ROCK;
        lamp(places, X, wall - 0.3, wall === ROCK ? 3.4 : 5.2, wall === ROCK ? WARM : COOL, wall === ROCK ? 0.55 : 0.7, 0, { sweep: wall === ROCK ? 0.35 : 0.2, down: wall === ROCK ? -0.4 : -1.6 });
      }
      put(stop.station ?? '', middle, CAVE - 0.4, { foot: 0.02 });
    } else if (stop.station) put(kit.world[stop.station] ? stop.station : ['station-2a', 'station-2b'][i % 2], middle, at, kit.world[stop.station] ? {} : { height: 11 });
    // lamps along the back of the platform
    const posts = small ? ['platform-2'] : i % 3 === 1 ? ['platform-1'] : i % 3 === 2 ? ['platform-0', 'platform-2'] : ['platform-1', 'platform-0'], gap = small ? 27 : 17;
    if (!cave) for (let k = -Math.floor(HALF / gap); k * gap < HALF; k++) {
      const X = x + 5.4 + (i ? 7 * (r(3) - 0.5) : 0) + k * gap, name = posts[((k % posts.length) + posts.length) % posts.length], double = name === 'platform-1';
      put(name, X, 13, { height: 4.7 });
      for (const side of double ? [-0.97, 0.95] : [name === 'platform-0' ? 0.13 : -0.3]) lamp(places, X + side, 13, double ? 4.03 : name === 'platform-0' ? 4.0 : 3.87, small ? WARM : i % 2 ? WARM : SODIUM, double ? 0.85 : 1, double && side < 0 ? 0 : 8, { sweep: double && side < 0 ? 0 : small ? 0.8 : 0.62 });
    }
    // signs: one stands where it can be read from our seat, not always in the same place
    const sight = [[500, 1060], [860, 250], [420, 990], [640, 1130], [930, 400], [330, 800]][i % 6];
    for (const X of [x + across(sight[0], 11.6), x + 47, x - 44, x + 96, x - 97]) if (kit.world['platform-3']) { put('platform-3', X, cave ? 13.5 : 11.6, { height: 3.25, sign: i }); }
    if (kit.world['platform-5'] && (!small || i % 4 === 0)) put('platform-5', x + across(sight[1], 12.2), 12.2, { height: 3.7, sign: -1 });
    if (!cave) {
      put('platform-8', x + across(1235, 13.6) - 6 - 5 * r(4), 13.6, { height: 2.3 });
      put('platform-4', small && i % 4 ? x + across(sight[1], 12.6) : x + 17, 12.6, { height: 2.6 }); put('platform-4', x - 26, 12.6, { height: 2.6 });
      put('platform-6', x + 8.4, 12.4, { height: 1.05 });
      if (!small) put('platform-7', x + 24 + 6 * r(1), 12, { height: 1.3 });
    }
  }
  for (const m of marks) if (kit.world[m.sprite]) put(m.sprite, m.X, m.z, { flip: m.flip, ...(m.height ? { height: m.height } : {}), ...(m.lift ? { down: -m.lift } : {}), side: kit.world[m.sprite].group === 'pano' ? 0.06 : 0 });
  for (const [k, c] of crossings.entries()) {
    const z = 27;
    if (kit.world.barrier) put('barrier', c.X, 19.5);
    for (const [n, dx] of [[0, -0.22], [1, 0.22]] as const) lamp(places, c.X + 1.95 + dx, 19.4, 2.55, RED, 0.6, 0, { blink: n, w: 1, h: 1, down: 2.35 - 2.55 + 0.5 });
    if (c.car && kit.world.car) { put('car', c.X - 1.5, z, { flip: k % 2 === 0 }); lamp(places, c.X - 1.5 + (k % 2 ? -2.2 : 2.2), z - 0.2, 0.72, COOL, 0.7, 6, { sweep: 0.1 }); }
    const post = kit.world['roadside-4'] ?? kit.world['platform-2'];
    put(kit.world['roadside-4'] ? 'roadside-4' : 'platform-2', c.X - 6, 24, { height: 6 });
    if (post) lamp(places, c.X - 6, 24, 5.3, SODIUM, 0.9, 12, { sweep: 0.3 });
  }
  // signals now and then beside the line, and before every stop
  for (const s of stops) if (!s.stop.underground && s.i > 0) { const X = s.x - HALF - 60; put('signal', X, 11, { height: 4.6 }); lamp(places, X, 10.9, 4.1, GREEN, 0.35, 0, { sweep: 0.1 }); }
  places.sort((a, b) => a.X - b.X);
  const widest = Math.max(...places.filter((p) => p.kind !== 2).map((p) => p.w));
  const walls = places.filter((p) => p.kind === 2);

  const REACH = 0.72;
  return {
    down, tunnel, land,
    water: (X, z) => wet(X, z),
    platform(X, z) { const s = near(X), away = Math.abs(X - s.x); return { here: s.stop.underground ? away < HALF + 14 && z < CAVE + 2 : away < HALF && z < BACK, snow: s.stop.underground ? 0 : 1 }; },
    held: () => trees.size + shrubs.size + farms.size + streets.size + lights.size + animals.size + rows.reduce((n, r) => n + r.size, 0) + hills.reduce((n, r) => n + r.size, 0),
    view(s, t) {
      const out: Item[] = [];
      const add = (list: Iterable<Item[]>) => { for (const items of list) for (const i of items) if (Math.abs(i.X - s) < REACH * i.z + i.w / 2 + 2) out.push(i); };
      const hidden = tunnel(s) && caves.some((c) => Math.abs(s - c) < MOUTH - 30);
      if (!hidden) {
        add(trees.between(s - 125, s + 125));
        add(shrubs.between(s - 62, s + 62));
        add(farms.between(s - 260, s + 260));
        add(streets.between(s - 330, s + 330));
        add(lights.between(s - 850, s + 850));
        add(animals.between(s - 70, s + 70));
        rows.forEach((r, i) => add(r.between(s - ROWS[i] * 0.8 - 60, s + ROWS[i] * 0.8 + 60)));
        hills.forEach((r, i) => add(r.between(s - HILLS[i] * 0.85 - 1800, s + HILLS[i] * 0.85 + 1800)));
      }
      // the list is in order, so only the part around us is looked at
      let a = 0, b = places.length;
      while (a < b) { const m = (a + b) >> 1; if (places[m].X < s - 2000 - widest) a = m + 1; else b = m; }
      for (let k = a; k < places.length && places[k].X < s + 2000 + widest; k++) { const p = places[k]; if (p.kind !== 2 && Math.abs(p.X - s) < REACH * p.z + p.w / 2 + 3) out.push(p); }
      for (const w of walls) if (Math.abs(w.X - s) < REACH * w.z + w.w / 2 + 2) out.push(w);
      trains(out, s, t);
      return out;
    },
  };

  /** Trains on the other tracks: each passes once. */
  function trains(out: Item[], s: number, t: number) {
    const one = (name: string, X: number, z: number, speed: number, low: number) => {
      const sp = kit.world[name] ?? kit.world['train-0'];
      if (!sp) return;
      const h = sp.h / sp.ppm, w = sp.w / sp.ppm;
      // the painting is one train; a long one is several, each piece with its own wagons
      const pieces = name === 'train-0' ? 2 : 4;
      for (let k = 0; k < pieces; k++) {
        const from = k ? (name === 'train-0' ? 0.222 : 0.19) : 0, part: Sprite = { ...sp, x: sp.x + sp.w * from, w: sp.w * (1 - from) }, x = X + Math.sign(speed || 1) * -1 * (k ? w * 0.5 + w * 0.7 * (k - 0.5) : 0);
        if (Math.abs(x - s) < REACH * z + w) out.push({ X: x, z, w: w * (1 - from), h, down: low, sprite: part, kind: 0, flip: speed < 0, tint: [1, 1, 1], own: speed, side: 0.004 });
      }
      const front = X + Math.sign(speed) * w * 0.5;
      if (Math.abs(front - s) < REACH * z + 30) out.push({ X: front, z: z - 0.1, w: 4, h: 4, down: low - 1.2 + 2, kind: 1, tint: COOL, own: speed, sweep: 0.2 });
    };
    for (const p of j.trains) { const T = line.time(p.at), X = line.x(p.at) + p.speed * (t - T); if (Math.abs(X - s) < 900) one(p.sprite, X, p.z, p.speed, down(X, p.z) - 0.4); }
    for (const p of stops) { const w = p.stop.train; if (w && Math.abs(p.x - s) < 700) { const X = p.x + w.speed * (t - p.arrive - w.from) ; one(w.sprite, X, 21, w.speed, PLATFORM + 0.75); } }
  }
}

export const GLOWS = { WARM, SODIUM, COOL, RED, GREEN };
export { px, py, F, FLOOR };
