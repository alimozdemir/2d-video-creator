/**
 * The land on both sides of the line, for a camera that can be anywhere above it. Every stretch is worked out from its own place on the line, so
 * nothing comes back. What stands still is packed once into tiles for the graphics card; the shaders bend it along the line.
 */
import { along, clamp, hash, mix, noise, smooth, type Timeline } from '../journey/timeline.ts';
import type { JourneyScene, Land, Rgb } from '../journey/types.ts';
import { noise2 } from '../journey/world.ts';
import { PAGE, type Atlas, type Drawing } from '../outside/atlas.ts';
import { BACK, COOL, EDGE, GREEN, HALF, HIGH, RED, WARM } from '../outside/world.ts';
import type { V3 } from './path.ts';

/** How a drawing stands: fixed in the frame of the line, turned to the camera about its foot, facing it wholly, or thrown on the snow by the moon. */
export const HOLD = { fixed: 0, turned: 1, facing: 2, shadow: 3 } as const;
/** 1: only near the camera; 2: only where the near things have ended. */
export const REACH = { always: 0, near: 1, far: 2 } as const;
export const KIND = { cut: 0, glow: 1, soft: 3, beam: 5, puff: 6, lit: 7, plain: 8, pool: 9, shade: 10, wood: 11 } as const;

export interface Thing {
  X: number; Y: number; up: number;
  /** From left to right and from foot to top of the drawing, m: along the line, beside it, up. */
  U: V3; V: V3;
  /** Which point of the drawing is at X, Y, up: 0..1 from the left and from the foot. */
  at?: [number, number];
  s?: Drawing; flip?: boolean;
  kind: number; hold: number; reach: number;
  tint: Rgb; alpha?: number; own?: number;
}
/** The valley floor: beyond it the mountains rise, which only the shaders know. */
export const FLOOR = 700;
/** Single trees stand this far from the line, and are drawn this far from the camera; beyond, groups of them. */
export const SINGLE = 420, NEAR = 960, FAR = 6200;
/** In fine detail single trees reach so far that nobody sees where they give way to groups. */
export const NEAR_FINE = 2624;
export const TILE = 64, WIDE = 256;
/** Numbers for each thing on the graphics card. */
export const PER = 24;

class Stretch<T> {
  private kept = new Map<number, T>();
  readonly length: number; private make: (k: number) => T; private room: number;
  constructor(length: number, room: number, make: (k: number) => T) { this.length = length; this.room = room; this.make = make; }
  get(k: number): T { let v = this.kept.get(k); if (v === undefined) { v = this.make(k); this.kept.set(k, v); if (this.kept.size > this.room) this.kept.delete(this.kept.keys().next().value!); } return v; }
  *between(a: number, b: number): Generator<T> { for (let k = Math.floor(a / this.length); k <= Math.floor(b / this.length); k++) yield this.get(k); }
  get size() { return this.kept.size; }
}

export function pack(out: Float32Array, o: number, i: Thing, X: number, extra: number) {
  const s = i.s, u0 = s ? (s.x + 0.5) / PAGE : 0, u1 = s ? (s.x + s.w - 0.5) / PAGE : 1, v0 = s ? (s.y + 0.5) / PAGE : 0, v1 = s ? (s.y + s.h - 0.5) / PAGE : 1;
  out.set([X, i.Y, i.up, extra, ...i.U, i.at?.[0] ?? 0.5, ...i.V, i.at?.[1] ?? 0, i.flip ? u1 : u0, v0, i.flip ? u0 : u1, v1, ...i.tint, i.alpha ?? 1, s?.page ?? 0, i.kind, i.hold + 4 * i.reach, i.own ?? 0], o);
}

type Piece = [string, ...number[]];
/** A solid body (fine detail): its name, where it stands, how large, whether it looks at the line from the left (1) or the right (-1). */
export interface Stand { name: string; X: number; Y: number; up: number; size: number; side: number; own: number; shade: number }

export function createLand(j: JourneyScene, line: Timeline, art: Atlas, solids: Record<string, Piece[]>, track: (t: number) => { X: number; Y: number; up: number; toX: number; toY: number }, bodies = new Set<string>(), measures: Record<string, { w: number; d: number; wall: number; roof: number }> = {}) {
  const seed = j.seed, groups = new Map<string, Drawing[]>();
  for (const s of Object.values(art)) groups.set(s.group, [...(groups.get(s.group) ?? []), s]);
  const some = (g: string, r: number): Drawing => { const l = groups.get(g)!; return l[Math.floor(r * l.length * 0.99999)]; }, named = (n: string) => art[n] ?? (() => { throw new Error(`there is no drawing "${n}"`); })();
  const names = (g: string) => Object.keys(solids).filter((n) => n.startsWith(g)), pickName = (g: string, r: number) => { const l = names(g); return l[Math.floor(r * l.length * 0.99999)]; };
  const stops = line.stops.map((s, i) => ({ ...s, stop: j.stops[i], i }));
  const near = (X: number) => { let best = stops[0]; for (const s of stops) if (Math.abs(s.x - X) < Math.abs(best.x - X)) best = s; return best; };
  const lakes = j.water.map((w, i) => ({ ...w, X: line.x(w.at), i, side: w.side ?? 1, far: Math.min(w.far, 610) })), marks = j.landmarks.map((m) => ({ ...m, X: line.x(m.at) + (m.shift ?? 0) })), crossings = j.crossings.map((c) => ({ ...c, X: line.x(c.at) }));
  const spans = lakes.filter((w) => w.bridge && w.near < 5).map((w) => ({ X: w.X, half: Math.ceil((w.length / 2 + 20) / 40) * 40 }));
  const doubled = line.x(3) + 300, second = (X: number) => X < doubled;

  const land = (X: number): Land => {
    const at = line.place(X), { a, b, k } = along(j.land, at), n = (key: 'forest' | 'edge' | 'tall' | 'houses' | 'height' | 'shrubs') => mix(a[key], b[key], k);
    const both = (p: Record<string, number | undefined>, q: Record<string, number | undefined>) => { const out: Record<string, number> = {}; for (const m of new Set([...Object.keys(p), ...Object.keys(q)])) out[m] = mix(p[m] ?? 0, q[m] ?? 0, k); return out; };
    return { at, forest: n('forest'), edge: n('edge'), tall: n('tall'), houses: n('houses'), height: n('height'), shrubs: n('shrubs'), trees: both(a.trees, b.trees), hills: both(a.hills, b.hills) };
  };
  const pick = (weights: object, r: number): string => { const l = Object.entries(weights) as [string, number][], sum = l.reduce((a, [, v]) => a + v, 0); let x = r * sum; for (const [n, v] of l) { x -= v; if (x <= 0) return n; } return l[0][0]; };
  const town = (X: number) => { let v = 0; for (const s of stops) v = Math.max(v, s.stop.town * (1 - smooth(180 + 500 * s.stop.town, 500 + 1300 * s.stop.town, Math.abs(X - s.x)))); return v; };
  const by = (X: number) => near(X).stop.stationAt! + 27;

  const wet = (X: number, Y: number) => {
    let deep = 0, frozen = 0, level = 0;
    for (const w of lakes) {
      const river = !!w.bridge && w.near < 5; if (Math.abs(X - w.X) > w.length / 2 + 60 + Math.abs(Y) * 0.5 || (!river && Math.sign(Y) !== w.side)) continue;
      const y = Math.abs(Y), bend = river ? Y * 0.22 * noise(w.i * 3.1, seed + 5) + 24 * noise(Y / 160, seed + 40 + w.i) - 24 * noise(0, seed + 40 + w.i) : 45 * noise(y / 90, seed + 40 + w.i);
      const across = 1 - smooth(w.length / 2 - 9, w.length / 2 + 9, Math.abs(X - w.X - bend) + (river ? 0 : 0.0016 * Math.max(0, y - 120) ** 1.8 * 0.4));
      const shore = w.near + (river ? 0 : 14 * noise(X / 70, seed + 60 + w.i) + 5 * noise(X / 23, seed + 61 + w.i)), end = (river ? 660 : w.far) * (1 + 0.12 * noise(X / 240, seed + 62 + w.i));
      const v = across * (river ? 1 : smooth(shore - 3, shore + 5, y)) * (1 - smooth(end - 20, end + 20, y));
      if (v > deep) { deep = v; frozen = w.frozen ? 1 : 0; level = river ? -w.bridge! : -2.6 - 0.6 * hash(w.i, seed); }
    }
    return { deep, frozen, level };
  };
  const height = (X: number, Y: number, w = wet(X, Y)) => {
    const away = Math.abs(Y), o = Y < 0 ? 900 : 0, far = j.camera && Y < 0 ? 0 : smooth(26, 150, away); // a camera beside the train stands on level ground
    let h = -1.5 - 0.75 * noise(X / 390, seed + 1) - 0.35 * noise(X / 120, seed + 2) + 0.16 * noise2(X / 11, Y / 9, seed + 6) + 0.5 * noise2(X / 37, Y / 24, seed + 15) * smooth(8, 20, away);
    if (far > 0) h += far * (away * (0.007 + 0.016 * noise2(X / 230, away / 190 + o, seed + 3)) + 1.6 * noise2(X / 75, away / 55 + o, seed + 4) + 6 * smooth(60, 260, away) * noise2(X / 310, away / 240 + o, seed + 16));
    h = mix(h, -0.40, 1 - smooth(second(X) && Y > 0 ? 7 : 2.9, second(X) && Y > 0 ? 13 : 8.8, away));
    // the track lies on a bed of gravel
    if (j.detail === 'fine') h = mix(h, -0.27, 1 - smooth(1.5, 2.3, Y > 0 && second(X) ? Math.min(away, Math.abs(Y - 2.3) < 2.3 ? 0 : Math.abs(Y - 4.6)) : away));
    // the edge of the valley floor lies level: there the mountains begin
    h = mix(h, 2, smooth(520, FLOOR - 10, away));
    h = mix(h, w.level, w.deep);
    const s = near(X), off = Math.abs(X - s.x), flat = (1 - smooth(HALF, HALF + 80, off)) * (1 - smooth(s.stop.stationAt! + 16, s.stop.stationAt! + 60, away));
    if (flat > 0 && away > 2 && !(j.detail === 'fine' && Y > 0 && Y < (second(X) ? 7 : 2.4))) h = mix(h, -0.45, flat);
    if (off < HALF && Y < EDGE + 0.01 && Y > BACK - 0.01) h = HIGH;
    for (const c of crossings) { const k = 1 - smooth(4, 14, Math.abs(X - c.X)); if (k > 0) h = mix(h, -0.15, k * (1 - smooth(50, 120, away))); }
    return h;
  };
  /** Where something lives by the line the wood stands back, so that it is seen from the train's side. */
  const yards: { X: number; Y: number; half: number; deep: number }[] = [];
  const clearing = (X: number, Y: number) => {
    for (const y of yards) if (Math.abs(X - y.X) < y.half && (y.Y > 0 ? Y > 5 && Y < y.Y + y.deep : Y < -5 && Y > y.Y - y.deep)) return true;
    const s = near(X), off = Math.abs(X - s.x), away = Math.abs(Y);
    if (off < HALF + 45 && away < s.stop.stationAt! + 24) return true;
    if (Y > 0) for (const m of marks) if (m.clear && Math.abs(X - m.X) < m.clear * 0.5 && Y < m.z + 25) return true;
    for (const c of crossings) if (Math.abs(X - c.X) < 5 + away * 0.02) return true;
    return wet(X, Y).deep > 0.02;
  };
  /** Dry and free ground under a whole house, not only under its middle. */
  const room = (X: number, Y: number) => ![-11, 0, 11].some((x) => [-9, 0, 9].some((y) => clearing(X + x, Y + y)));
  const edge = (X: number, side: number, l: Land) => { const q = side < 0 ? 40 : 0; return Math.max(17, l.edge * 0.72 * (1 + 0.95 * (noise(X / 520, seed + 7 + q) * 0.5 + noise(X / 170, seed + 8 + q) * 0.32 + noise(X / 48, seed + 9 + q) * 0.14))) + town(X) * 230; };
  const wooded = (X: number, Y: number, l: Land) => smooth(0.9 - l.forest * 1.25, 1.25 - l.forest * 1.25, noise2(X / 330, Y / 210 + (Y < 0 ? 700 : 0), seed + 10) * 0.5 + 0.5);

  // where the camera flies: nothing may stand in its way, and little between it and the train
  const lanes = new Map<number, { Y: number; up: number }[]>();
  for (let t = 0; t <= line.seconds; t += 0.5) { const c = track(t), k = Math.floor(c.X / 16), l = lanes.get(k) ?? []; if (!l.some((p) => Math.abs(p.Y - c.Y) < 2 && Math.abs(p.up - c.up) < 1.5)) l.push({ Y: c.Y, up: c.up }); lanes.set(k, l); }
  const inTheWay = (X: number, Y: number, top: number, wide: number, r: number) => {
    for (let k = Math.floor(X / 16) - 1; k <= Math.floor(X / 16) + 1; k++) for (const c of lanes.get(k) ?? []) {
      if (c.up > top + 2.5) continue;
      if (Math.abs(Y - c.Y) < wide + 5) return true;
      if (Y * c.Y > 0 && Math.abs(Y) < Math.abs(c.Y) && r > (j.camera ? 0.02 : 0.10)) return true;
    }
    return false;
  };

  /** Right before a camera that runs along beside the train nothing stands: it would fly past as a blur. */
  const before = (X: number, Y: number) => { if (!j.camera || Y > 0) return false; for (let k = Math.floor(X / 16) - 2; k <= Math.floor(X / 16) + 2; k++) for (const c of lanes.get(k) ?? []) if (Y < 0.5 * c.Y) return true; return false; };

  const push = (out: Thing[], X: number, Y: number, s: Drawing, k: number, more: Partial<Thing> = {}) => { out.push({ X, Y, up: height(X, Y) - 0.06, U: [s.wide * k, 0, 0], V: [0, 0, s.high * k], s, kind: KIND.cut, hold: HOLD.turned, reach: REACH.near, tint: [1, 1, 1], ...more }); };
  const lamp = (out: Thing[], X: number, Y: number, up: number, color: Rgb, power: number, pool: number, more: Partial<Thing> = {}) => {
    const size = 2.6 + power; out.push({ X, Y, up, U: [size, 0, 0], V: [0, 0, size], at: [0.5, 0.5], kind: KIND.glow, hold: HOLD.facing, reach: REACH.near, tint: color.map((c) => c * power) as Rgb, ...more });
    if (pool) out.push({ X, Y, up: (Math.abs(Y) < 6.4 && Y < EDGE && Math.abs(X - near(X).x) < HALF ? HIGH - 0.10 : height(X, Y)) + 0.12, U: [pool * 4.4, 0, 0], V: [0, pool * 4.4, 0], at: [0.5, 0.5], kind: KIND.pool, hold: HOLD.fixed, reach: REACH.near, tint: color.map((c) => c * power * 0.62) as Rgb });
  };
  /** A building made of flat drawings, its front to the line. */
  const standing = new WeakMap<Thing[], Stand[]>();
  const build = (out: Thing[], name: string, X: number, Y: number, k: number, up = height(X, Y) - 0.15, turn = 1) => {
    if (j.detail === 'fine') { const l = standing.get(out) ?? []; standing.set(out, l); l.push({ name, X, Y, up, size: k, side: Math.sign(Y) || 1, own: hash(Math.round(X), Math.round(Y), seed, 301), shade: 0.92 + 0.14 * hash(Math.round(X), Math.round(Y), seed, 300) }); return; }
    const side = Math.sign(Y) || 1, shade = 0.86 + 0.16 * hash(Math.round(X), Math.round(Y), seed, 300), w = (x: number, y: number, z: number): V3 => [x * side * k * turn, z * side * k, y * k];
    for (const [n, cx, cy, cz, ux, uy, uz, vx, vy, vz] of solids[name] as [string, ...number[]][]) { const c = w(cx, cy, cz); out.push({ X: X + c[0], Y: Y + c[1], up: up + c[2], U: w(ux, uy, uz), V: w(vx, vy, vz), at: [0.5, 0.5], s: named(n), kind: KIND.cut, hold: HOLD.fixed, reach: REACH.near, tint: [shade, shade, shade] }); }
    // seen from far away its windows are one small light
    out.push({ X, Y, up: up + 3, U: [5, 0, 0], V: [0, 0, 5], at: [0.5, 0.5], kind: KIND.glow, hold: HOLD.facing, reach: REACH.far, tint: name.startsWith('barn') ? [0, 0, 0] : [0.5, 0.36, 0.2] });
  };

  /** On which sides of the line people live: not between the train and a camera that runs along beside it. */
  const built = j.camera ? [1] : [1, -1];
  const homes = new Stretch<{ X: number; Y: number; name: string }[]>(260, 80, (k) => {
    const out: { X: number; Y: number; name: string }[] = [], X0 = k * 260, l = land(X0 + 130);
    for (const side of built) {
      const r = (n: number) => hash(k, side, seed, 20, n), count = Math.floor(l.houses * 0.30 * (0.5 + 1.2 * hash(k, side, seed, 21)) + r(0));
      for (let i = 0; i < count; i++) {
        const X = X0 + 260 * r(10 + i), Y = side * clamp(mix(34, Math.min(edge(X, side, l) * 0.92, 300), r(30 + i)), 32, 320);
        if (!room(X, Y) || town(X) > 0.3 || inTheWay(X, Y, 9, 14, 1)) continue;
        out.push({ X, Y, name: pickName('cottage', r(50 + i)) });
        const x = X + (r(97 + i) < 0.5 ? -1 : 1) * (19 + 9 * r(98 + i)), y = Y + side * (6 + 16 * r(99 + i));
        if (r(90 + i) < 0.55 && room(x, y)) out.push({ X: x, Y: y, name: pickName('barn', r(95 + i)) });
      }
    }
    return out;
  });

  const streets = new Stretch<Thing[]>(34, 420, (k) => {
    const out: Thing[] = [], X0 = k * 34, v = town(X0 + 17); if (v < 0.05) return out;
    for (const side of built) {
      const r = (n: number) => hash(k, side, seed, 61, n), first = side > 0 ? by(X0) : 62;
      for (let row = 0; row < 8; row++) {
        const X = X0 + 34 * (0.3 + 0.4 * r(row)), Y = side * (first + row * 40 + 10 * r(10 + row)); if (r(20 + row) > v * 1.25 - 0.05 * row || clearing(X, Y) || inTheWay(X, Y, 14, 16, 1)) continue;
        build(out, v > 0.42 && r(30 + row) < v * (row < 5 ? 1 : 0.5) ? pickName('block', r(40 + row)) : pickName('cottage', r(40 + row)), X, Y, 1);
      }
      for (let row = 0; row < 7; row += 2) if (r(60 + row) < 0.35 + v) { const X = X0 + 17, Y = side * (first + row * 40 - 9); if (!clearing(X, Y) && !inTheWay(X, Y, 6, 2, 1)) { push(out, X, Y, art.lamp, 1.15); lamp(out, X, Y, height(X, Y) + 5.25, WARM, 0.72, 9, { reach: REACH.always }); } }
    }
    return out;
  });

  const tree = (out: Thing[], X: number, Y: number, l: Land, r: (n: number) => number, inside: number) => {
    const kind = pick(l.trees, r(4)), s = some(kind, r(5)), tall = l.tall * (0.62 + 0.55 * r(6)) * (inside < 5 && r(7) < 0.4 ? 0.45 : 1) * (kind === 'birch' ? 0.86 : 1), wide = (tall * s.wide) / s.high;
    if (before(X, Y) || inTheWay(X, Y, tall, wide / 2, r(14))) return;
    const shade = (0.84 + 0.20 * r(8)) * mix(1, 0.86, smooth(4, 40, inside)), up = height(X, Y) - 0.25;
    out.push({ X, Y, up, U: [wide, 0, 0], V: [0, 0, tall], s, flip: r(9) < 0.5, kind: KIND.cut, hold: HOLD.turned, reach: REACH.near, tint: [shade * (0.97 + 0.06 * r(10)), shade, shade * (0.98 + 0.05 * r(11))], own: r(12) });
    if (inside < 7 && Math.abs(Y) < 230) out.push({ X, Y, up: up + 0.34, U: [wide, 0, 0], V: [0, 0, tall], s, kind: KIND.shade, hold: HOLD.shadow, reach: REACH.near, tint: [0, 0, 0] });
  };

  // each one goes to the nearest place that is dry, free and no town
  const life = (j.life ?? []).map((l, i) => {
    const X0 = line.x(l.at), Y = l.Y, free = (X: number) => town(X) < 0.05 && [-24, 0, 24].every((x) => [0, 0.5, 1].every((k) => !clearing(X + x, Y > 0 ? 16 + (Y + 8 - 16) * k : -8 + (Y + 4) * k))) && (Y > 0 ? room(X, Y) : wet(X, Y).deep < 0.02); let X = X0;
    for (let n = 0; n < 120; n++) { const x = X0 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 10; if (free(x)) { X = x; break; } if (n === 119) throw new Error(`life ${i} at ${l.at}: no free ground within 600 m`); }
    yards.push(l.kind === 'home' ? { X, Y, half: 27, deep: 15 } : { X, Y, half: 12 + 3 * (l.many ?? 7), deep: 9 }); return { ...l, X, i };
  }), circle = j.circle && { ...j.circle, X: line.x(j.circle.at) };
  if (circle) yards.push({ X: circle.X, Y: circle.row, half: 9, deep: 0 });

  const places: Thing[] = [];
  const put = (name: string, X: number, Y: number, more: Partial<Thing> & { size?: number } = {}) => { const { size = 1, ...rest } = more; push(places, X, Y, named(name), size, rest); };
  const clocks: { X: number; Y: number; up: number; tall: number }[] = [], boards: { X: number; Y: number; up: number; stop: number }[] = [];
  for (const { stop, x, i } of stops) {
    const r = (n: number) => hash(i, seed, 91, n), small = stop.town < 0.25, lead = 1;
    const X = x + lead + 14 * (r(2) - 0.5), Y = stop.stationAt!; build(places, stop.station!, X, Y, 1.05);
    const gable = (solids[stop.station!] as [string, ...number[]][]).find((q) => q[0] === 'clock-gable'); if (gable) clocks.push({ X: X + 1.05 * gable[1], Y: Y + 1.05 * gable[3] - 0.05, up: height(X, Y) - 0.15 + 1.05 * (gable[2] - 0.3), tall: 1.72 });
    const gap = small ? 30 : 20, post = x + 9 + 5 * (r(3) - 0.5), free = (X: number, wide: number) => { const d = X - post - Math.round((X - post) / gap) * gap; return Math.abs(d) < wide ? X + (d < 0 ? -1 : 1) * (wide - Math.abs(d)) : X; }, still = { up: HIGH, hold: HOLD.fixed };
    for (let k = -Math.floor(HALF / gap); k * gap < HALF; k++) { const X = post + k * gap; put('lamp', X, -6.0, { up: HIGH, size: 0.84 }); lamp(places, X, -6.0, HIGH + 3.86, WARM, small ? 0.85 : 0.95, 7, { reach: REACH.always }); }
    for (let k = -4; k <= 4; k++) { const X = x + 3 + k * 31 + 8 * r(20 + k + 4); put('lamp', X, 13, { size: 1.05 }); lamp(places, X, 13, height(X, 13) + 4.75, WARM, 0.8, 10, { reach: REACH.always }); }
    for (const dx of [lead - 11.5, lead + 62, lead - 70]) { const X = free(x + dx, 3.6); put('sign', X, -5.7, still); boards.push({ X, Y: -5.7, up: HIGH, stop: i }); }
    { const X = free(x + lead + 13.5, 2.2); put('clock', X, -5.5, still); clocks.push({ X, Y: -5.52, up: HIGH + 3.25, tall: 0.88 }); }
    for (const X of [x + lead + 6.2 + 2 * r(4), x + lead - 24, x + lead + 44]) put('bench', free(X, 1.9), -5.6, still);
    if (r(5) < 0.55 || i === 0) put('cart', free(x + lead + 19 + 3 * r(6), 2), -5.2, still);
    if (small || r(7) < 0.4) put('shelter', free(x + lead - 31 - 4 * r(8), 3.5), -5.2, still);
    put('xmas', x + lead + (r(9) < 0.5 ? -21 : 21) + 14 * (r(2) - 0.5), stop.stationAt! - 7, { size: 1.25 });
    if (i) { put('signal', x - HALF - 60, 3.4, { up: -0.45 }); lamp(places, x - HALF - 60, 3.35, 3.05, GREEN, 0.35, 0, { reach: REACH.always }); }
  }
  const glim = (X: number, Y: number, power: number) => { put('snow-lantern', X, Y, { size: 0.9 }); lamp(places, X, Y - 0.02, height(X, Y) + 0.28, WARM, power, 3.2, { U: [2.2, 0, 0], V: [0, 0, 2.2], reach: REACH.always }); };
  for (const l of life) if (l.kind === 'home') {
    build(places, `home-${l.house ?? 0}`, l.X, l.Y, 1); put('lamp', l.X - 9.5, l.Y - 4.5, { size: 0.8 }); lamp(places, l.X - 9.5, l.Y - 4.5, height(l.X - 9.5, l.Y - 4.5) + 3.62, WARM, 0.8, 8, { reach: REACH.always });
    for (const x of [-2.4, 2.4]) glim(l.X + x, l.Y - 3.4, 0.45);
  }
  if (circle) {
    put('circle-sign', circle.X, circle.sign, { hold: HOLD.fixed, tint: [1.32, 1.28, 1.2] }); for (const x of [-1.6, 1.6]) lamp(places, circle.X + x, circle.sign - 0.1, height(circle.X, circle.sign) + 4.5, WARM, 0.55, 0, { U: [2, 0, 0], V: [0, 0, 2], reach: REACH.always });
    places.push({ X: circle.X, Y: circle.sign - 1.6, up: height(circle.X, circle.sign - 1.6) + 0.12, U: [30, 0, 0], V: [0, 18, 0], at: [0.5, 0.5], kind: KIND.pool, hold: HOLD.fixed, reach: REACH.near, tint: [0.55, 0.38, 0.2] });
    for (let y = -7, n = 0; y < circle.row; n++) { if (Math.abs(y) > 5 && Math.abs(y - circle.sign) > 1.5 && wet(circle.X, y).deep < 0.05) glim(circle.X + 0.25 * (hash(n, seed, 401) - 0.5), y, 0.62); y += Math.max(5, 3.2 + 0.085 * Math.abs(y)); }
  }
  // what is large is seen from far off: it stands among the far things and is there all the way
  const large: Thing[] = [];
  for (const m of marks) {
    const s = named(m.sprite), k = m.height ? m.height / s.high : 1;
    if (solids[m.sprite] || (j.detail === 'fine' && bodies.has(m.sprite))) { const parts: Thing[] = []; build(parts, m.sprite, m.X, m.z, k); standing.set(large, [...(standing.get(large) ?? []), ...(standing.get(parts) ?? [])]); large.push(...parts.map((p) => (p.kind === KIND.glow ? p : { ...p, reach: REACH.always }))); }
    else push(large, m.X, m.z, s, k, { up: m.lift ?? height(m.X, m.z) - 0.5, hold: s.group === 'pano' ? HOLD.fixed : HOLD.turned, reach: REACH.always });
  }
  for (const [k, c] of crossings.entries()) {
    for (const side of [-1, 1]) { put('barrier', c.X + (side > 0 ? 3 : -3), side * (side > 0 && second(c.X) ? 9.4 : 5), { flip: side < 0, up: -0.3, hold: HOLD.fixed }); for (const n of [0, 1]) lamp(places, c.X + (side > 0 ? 3 - 3.30 : 3.30 - 3) + (n - 0.5) * 0.4, side * (side > 0 && second(c.X) ? 9.4 : 5) - 0.05, 2.08, RED, 0.5, 0, { U: [1.2, 0, 0], V: [0, 0, 1.2], own: 10 + n }); }
    if (c.car) { put('car-front', c.X + 1.4, k % 2 ? 17 : -13, { up: -0.3, hold: HOLD.fixed }); for (const q of [-0.6, 0.6]) lamp(places, c.X + 1.4 + q, k % 2 ? 16.9 : -12.9, 0.42, COOL, 0.6, q > 0 ? 4 : 0); }
    for (const Y of [19, -24, 60, -70]) { put('lamp', c.X - 7, Y, { size: 1.15 }); lamp(places, c.X - 7, Y, height(c.X - 7, Y) + 5.25, WARM, 0.8, 11, { reach: REACH.always }); }
  }
  if (j.detail !== 'fine') for (const b of spans) for (let X = b.X - b.half; X < b.X + b.half; X += 10) {
    const part = (s: Drawing, q: number): Drawing => ({ ...s, x: s.x + (s.w * q) / 4, w: s.w / 4 }), q = Math.round((X - b.X + b.half) / 10) % 4;
    for (const Y of second(X) ? [0, 4.6] : [0]) large.push({ X: X + 5, Y, up: -0.10, U: [10.04, 0, 0], V: [0, 4.8, 0], at: [0.5, 0.5], s: part(art.deck, q), kind: KIND.cut, hold: HOLD.fixed, reach: REACH.always, tint: [0.95, 0.95, 0.98] });
    for (const Y of [-2.4, second(X) ? 7 : 2.4]) large.push({ X: X + 5, Y, up: -0.12 - 19.4, U: [10.04, 0, 0], V: [0, 0, 20], s: part(art.span, q), kind: KIND.cut, hold: HOLD.fixed, reach: REACH.always, tint: [0.95, 0.95, 0.98] });
  }

  /** Everything single between X0 and X0 + TILE. */
  function near_(k: number): Thing[] {
    const out: Thing[] = [], X0 = k * TILE, l = land(X0 + TILE / 2), within = (i: { X: number }) => i.X >= X0 && i.X < X0 + TILE, houses = [...homes.between(X0 - 60, X0 + TILE + 60)].flat(), v = town(X0 + TILE / 2);
    for (const h of houses) if (within(h)) { build(out, h.name, h.X, h.Y, 1); if (!h.name.startsWith('barn')) { const x = h.X + 8, y = h.Y - Math.sign(h.Y) * 4; if (!inTheWay(x, y, 5, 2, 1)) { push(out, x, y, art.lamp, 0.85); lamp(out, x, y, height(x, y) + 3.85, WARM, 0.7, 7, { reach: REACH.always }); } } }
    for (const l of streets.between(X0 - 34, X0 + TILE)) for (const i of l) if (within(i)) out.push(i);
    for (const p of places) if (within(p)) out.push(p);
    const CELL = TILE / 11;
    for (const side of [1, -1]) {
      for (let i = 0; i < 11; i++) {
        const rim = edge(X0 + i * CELL, side, l);
        for (let n = 0; n < 70; n++) {
          const r = (m: number) => hash(k * 11 + i, n * side, seed, m), y = 13 + (n + r(1)) * CELL, Y = y * side, X = X0 + (i + r(2)) * CELL, inside = y - rim, stand = inside > 0 ? wooded(X, Y, l) : 0;
          const chance = inside > 0 ? stand * (inside < 14 ? 0.82 : 0.66) : 0.006 + 0.03 * smooth(-26, 0, inside) + 0.012 * smooth(0.2, 0.6, noise2(X / 60, Y / 40, seed + 14));
          if (r(3) > chance || clearing(X, Y) || (v > 0.05 && inside < 0 && r(13) > 0.3)) continue;
          if (houses.some((h) => Math.abs(h.X - X) < 12 && Math.abs(h.Y + side * 3 - Y) < 13)) continue;
          tree(out, X, Y, l, r, inside);
        }
      }
      for (let i = 0; i < Math.floor(l.shrubs * 5 * hash(k, side, seed, 76) * (1 + noise(k / 3, seed + 33))); i++) {
        const r = (m: number) => hash(k, i * side, seed, 74, m), X = X0 + TILE * r(0), Y = side * ((side > 0 && second(X) ? 13 : 9) + 46 * r(2)); if (clearing(X, Y) || before(X, Y)) continue;
        const s = some('shrub', r(3)); if (s.wide === 2.6 && r(7) < 0.75) continue; const m = 0.55 + 0.6 * r(4); push(out, X, Y, s, m, { flip: r(5) < 0.5, tint: [0.9, 0.9, 0.93], own: 0.01 + 0.98 * r(6) });
        if (j.camera) out.push({ X, Y, up: height(X, Y) + 0.09, U: [s.wide * m, 0, 0], V: [0, 0, s.high * m], s, kind: KIND.shade, hold: HOLD.shadow, reach: REACH.near, tint: [0, 0, 0] });
      }
      if (l.forest < 0.5 && hash(Math.floor(k / 3), side, seed, 75) < 0.4) for (let i = 0; i < 7; i++) { const X = X0 + 9.14 * (i + 0.5), Y = side * 16; if (!clearing(X, Y) && v < 0.1) push(out, X, Y, art.fence, 1, { hold: HOLD.fixed, U: [9.16, 0, 0], tint: [0.92, 0.92, 0.95] }); }
    }
    // masts and wires go with the line the whole way
    for (let q = Math.ceil(X0 / 60); q * 60 < X0 + TILE; q++) {
      const X = q * 60, two = second(X), g = two ? art['gantry-2'] : art.gantry, pole = two ? 7.6 : 2.9, plain = { kind: KIND.plain, tint: [0.9, 0.9, 0.92] as Rgb };
      push(out, X, pole, art.pole, 1, { ...plain, up: -0.45 }); push(out, X, pole + 0.4, g, 1, { ...plain, up: -0.45, hold: HOLD.fixed, U: [0, -g.wide, 0], at: [0, 0] });
      for (const Y of two ? [0, 4.6] : [0]) for (let n = 0; n < 6; n++) push(out, X + 10 * n + 5, Y, { ...art.wires, x: art.wires.x + (art.wires.w * n) / 6, w: art.wires.w / 6 }, 1, { ...plain, up: 5.40, hold: HOLD.fixed, U: [10.02, 0, 0] });
    }
    return out;
  }

  /** Groups of trees between X0 and X0 + WIDE, and lights far from the line. */
  function far_(k: number): Thing[] {
    const out: Thing[] = [], X0 = k * WIDE; for (const p of large) if (p.X >= X0 && p.X < X0 + WIDE) out.push(p);
    for (const side of [1, -1]) for (let y = 24, row = 0; y < (j.detail === 'fine' ? FLOOR : 2700); row++) {
      const step = y < SINGLE ? 24 : 26 + (y - SINGLE) * 0.022, n = Math.round(WIDE / (step * 1.1));
      for (let i = 0; i < n; i++) {
        const r = (m: number) => hash(k, i, row * side, seed, 41, m), X = X0 + ((i + 0.1 + 0.8 * r(0)) * WIDE) / n, Y = side * (y + step * 1.9 * (r(1) - 0.2)), l = land(X), hill = y > FLOOR;
        if (hill ? r(2) > 0.86 : y < edge(X, side, l) || r(2) > wooded(X, Y, l) * 0.95 || clearing(X, Y)) continue;
        const s = some('forest', r(3)), tall = l.tall * 1.24 * (0.85 + 0.35 * r(4)), wide = step * 1.7, part = clamp(wide / ((tall * s.wide) / s.high), 0.15, 1), left = r(5) * (1 - part), shade = 0.80 + 0.14 * r(6);
        out.push({ X, Y, up: hill ? 0 : height(X, Y) - 1, U: [wide, 0, 0], V: [0, 0, tall], s: { ...s, x: s.x + s.w * left, w: s.w * part }, flip: r(7) < 0.5, kind: KIND.wood, hold: HOLD.turned, reach: REACH.far, tint: [shade, shade, shade * 1.02], own: r(8) });
      }
      y += step;
    }
    for (const h of [...homes.between(X0, X0 + WIDE - 1)].flat()) if (h.X >= X0 && h.X < X0 + WIDE && !h.name.startsWith('barn')) out.push({ X: h.X, Y: h.Y, up: height(h.X, h.Y) + 3, U: [5, 0, 0], V: [0, 0, 5], at: [0.5, 0.5], kind: KIND.glow, hold: HOLD.facing, reach: REACH.far, tint: [0.6, 0.43, 0.24] });
    const v = town(X0 + WIDE / 2), l = land(X0 + WIDE / 2);
    for (let i = 0; i < Math.floor(v * 60 + l.houses * 0.5 + hash(k, seed, 70)); i++) { const r = (m: number) => hash(k, i, seed, 71, m), X = X0 + WIDE * r(0), Y = (r(5) < 0.5 ? -1 : 1) * (v > 0.1 ? 60 + 600 * r(1) : 330 + 340 * r(1)), size = 4 + 2 * r(2); if (wet(X, Y).deep > 0.1) continue; out.push({ X, Y, up: height(X, Y) + 5, U: [size, 0, 0], V: [0, 0, size], at: [0.5, 0.5], kind: KIND.glow, hold: HOLD.facing, reach: v > 0.1 ? REACH.far : REACH.always, tint: (r(3) < 0.75 ? WARM : COOL).map((c) => c * (0.35 + 0.35 * r(4))) as Rgb }); }
    return out;
  }

  const houses = new Stretch<Stand[]>(260, 60, (k) => homes.get(k).map((h) => { const l: Thing[] = []; build(l, h.name, h.X, h.Y, 1); return standing.get(l)![0]; }));
  const flat = [KIND.glow, KIND.pool, KIND.shade, KIND.soft] as number[];
  const packed = (things: Thing[], length: number) => { const make = (l: Thing[]) => { const a = new Float32Array(l.length * PER); l.forEach((i, n) => { const K = Math.floor(i.X / length); pack(a, n * PER, i, i.X - K * length, K * (length / TILE)); }); return a; }; return { solid: make(things.filter((i) => !flat.includes(i.kind))), soft: make(things.filter((i) => flat.includes(i.kind)).sort((a, b) => b.kind - a.kind)) }; };
  return {
    /** Every solid body between two places along the line; what is large is always among them. */
    *stands(a: number, b: number): Generator<Stand> { for (const l of houses.between(a, b)) yield* l; for (const l of streets.between(a, b)) yield* standing.get(l) ?? []; for (const p of standing.get(places) ?? []) if (p.X > a - 60 && p.X < b + 60) yield p; yield* standing.get(large) ?? []; },
    /** Every lamp that hangs on a post near a place. */
    lights(X: number, far: number) { return places.filter((p) => p.kind === KIND.glow && Math.abs(p.X - X) < far && p.tint[0] > 0.6 && p.tint[2] < 0.6); },
    life, circle, homes: Object.keys(measures).filter((n) => n.startsWith('home-')).sort().map((n) => measures[n]), spans, height, water: wet, town, clocks, boards, second, solids,
    platform: (X: number, Y: number) => Math.abs(X - near(X).x) < HALF && Y <= EDGE + 0.01 && Y >= BACK - 0.01,
    near: (k: number) => packed(near_(k), TILE), far: (k: number) => packed(far_(k), WIDE),
    /** How far the things of a far tile reach over its ends. */
    over(k: number) { let o = 0; for (const p of large) if (Math.floor(p.X / WIDE) === k) o = Math.max(o, Math.hypot(p.U[0], p.U[1]) / 2); return o; },
    /** What the shaders ask about a place on the line: how high the mountains are, how sharp, how much town, where its street runs. */
    about(X: number): [number, number, number, number] { const l = land(X), h = l.hills as Record<string, number>, sum = (h.wood ?? 0) + (h.fell ?? 0) + (h.peak ?? 0) || 1; return [980 * l.height, clamp((h.fell ?? 0) / sum * 0.55 + (h.peak ?? 0) / sum), town(X), by(X) - 9]; },
    /** The same for mountains that are worked out finely, with how tall trees grow and the shares of each kind, added up: spruce, taiga, pine, birch. */
    nature(X: number): [[number, number, number, number], [number, number, number, number]] { const l = land(X), [amp, craggy] = this.about(X), w = ['spruce', 'taiga', 'pine', 'birch'].map((n) => l.trees[n as 'spruce'] ?? 0), sum = w.reduce((a, b) => a + b, 0) || 1; let s = 0; return [[amp, craggy, l.tall, l.forest], w.map((v) => (s += v / sum)) as [number, number, number, number]]; },
    crossing(X: number) { let best = 1e9; for (const c of crossings) if (Math.abs(c.X - X) < Math.abs(best - X)) best = c.X; return best; },
    /** Lamps on the platform near a place, for the people under them. */
    lamps(X: number) { return places.filter((p) => p.kind === KIND.glow && p.Y < 0 && Math.abs(p.X - X) < 60); },
    held: () => homes.size + streets.size,
  };
}
export type Terrain = ReturnType<typeof createLand>;
