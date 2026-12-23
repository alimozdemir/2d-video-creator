/**
 * The night train in the round. Each side is half a body, x forwards, looking towards smaller y; it stands twice in a carriage, once turned about.
 * What lies in the middle (vents, ends, bogies, bellows, bows) is made once. Measures and colours are those of its drawings.
 */
import type { Atlas, Drawing } from '../../outside/atlas.ts';
import { PAGE } from '../../outside/atlas.ts';
import type { V3 } from '../path.ts';
import { Clay, STUFF, unit, type Paint } from './clay.ts';
import { cap, darker, paint, type Paints } from './houses.ts';

type Surface = (x: number, z: number, out: number) => V3;
interface Hole { x: number; z: number; w: number; h: number; r: number; door?: boolean }
const LONG = 26, HALF = LONG / 2, FOOT = 0.60, SHOULDER = 3.70, TOP = 4.46, DOOR = { w: 0.95, h: 2.1, z: 1.15 };

const inks = (p: Paints) => ({ body: paint(darker(p.red, 0.84), STUFF.gloss), low: paint(p.low, STUFF.gloss), gold: paint(p.gold, STUFF.steel), cream: paint(p.cream, STUFF.gloss), rubber: paint(darker(p.rubber, 0.55)), under: paint(p.under, STUFF.iron), grey: paint(p.grey, STUFF.iron), roof: paint(p.roof, STUFF.roof), snow: paint(p.snow, STUFF.snow), wheel: paint(darker(p.wheel, 0.62), STUFF.iron), tyre: paint(p.tyre, STUFF.steel), bright: paint(p.bright, STUFF.steel), lens: paint(p.lens, STUFF.light), tail: paint(p.tail, STUFF.light), dark: paint(p.dark, STUFF.glass), wood: paint(p.wood) });
/** How far the side stands out at a height. */
const bulge = (z: number) => 1.45 - (z < 1.25 ? 0.07 * ((1.25 - z) / 0.65) ** 2 : 0) - (z > 2.7 ? 0.05 * ((z - 2.7) / 1.0) ** 2 : 0);

/** The roof of a carriage: a runs from its right edge (0) over the ridge to its left. */
function roof(x: number, a: number, out: number): V3 { const n = 2.35, E = HALF - 0.10, s = Math.max(0, Math.sin(a)) ** (2 / n), q = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** (2 / n), end = Math.max(0, (Math.abs(x) - (E - 0.35)) / 0.35), dip = 0.10 * end * end; return [x, -(bulge(SHOULDER) * q + out * Math.cos(a)), SHOULDER + (TOP - SHOULDER - dip) * s + out * Math.sin(a)]; }

/** A picture from the big pages, laid on a surface. */
function decal(c: Clay, at: Surface, s: Drawing, x: number, z: number, out: number) {
  const u = (k: number) => (s.x + 0.5 + k * (s.w - 1)) / PAGE, v = (k: number) => (s.y + s.h - 0.5 - k * (s.h - 1)) / PAGE; c.sheet(4, 2, (a, b) => at(x + (a - 0.5) * s.wide, z + (b - 0.5) * s.high, out), paint([1, 1, 1], STUFF.picture), () => 1, (a, b) => [u(a), v(b)], s.page);
}
/** A band that follows a surface. */
const band = (c: Clay, at: Surface, x0: number, x1: number, z0: number, z1: number, out: number, k: Paint, n = 2) => c.sheet(n, 1, (u, v) => at(x0 + (x1 - x0) * u, z0 + (z1 - z0) * v, out), k, () => 1, (u, v) => [x0 + (x1 - x0) * u, z0 + (z1 - z0) * v]);

/** A wall with openings: panels between them, a rounded frame of rubber round each, and what lies behind the edge. */
function wall(c: Clay, glass: Clay | undefined, at: Surface, x0: number, x1: number, z0: number, z1: number, holes: Hole[], k: Paint, rubber: Paint, snow: Paint, lod: number, foot = 0) {
  const M = 0.13, normal = (x: number, z: number): V3 => { const a = at(x - 0.01, z, 0), b = at(x + 0.01, z, 0), d = at(x, z - 0.01, 0), e = at(x, z + 0.01, 0), p: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q: V3 = [e[0] - d[0], e[1] - d[1], e[2] - d[2]]; return unit([p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]); };
  const panel = (a: number, b: number, lo: number, hi: number) => { if (b - a < 0.002 || hi - lo < 0.002) return; c.sheet(1, Math.max(1, Math.ceil((hi - lo) / (lod ? 0.6 : 0.16))), (u, v) => at(a + (b - a) * u, lo + (hi - lo) * v, 0), k, () => 1, (u, v) => [a + (b - a) * u, foot + lo + (hi - lo) * v]); };
  const sorted = [...holes].sort((a, b) => a.x - b.x); let x = x0;
  for (const h of sorted) {
    panel(x, h.x - M, z0, z1); panel(h.x - M, h.x + h.w + M, z0, h.z - M); panel(h.x - M, h.x + h.w + M, h.z + h.h + M, z1); x = h.x + h.w + M;
    const rim = Clay.round(h.x, h.z, h.w, h.h, h.r, M, lod ? 1 : 5), n = rim.length, mid: [number, number] = [h.x + h.w / 2, h.z + h.h / 2];
    const ring = (f: (r: (typeof rim)[number]) => V3, nn: (r: (typeof rim)[number]) => V3, paint: Paint, open: number) => rim.map((r) => c.point(f(r), nn(r), paint, [r.p[0], foot + r.p[1], open, 0])), join = (a: number[], b: number[]) => { for (let i = 0; i < n; i++) { const m = (i + 1) % n; c.face(a[i], a[m], b[m]); c.face(a[i], b[m], b[i]); } };
    const grow = (r: (typeof rim)[number], d: number): [number, number] => { const cx = Math.min(h.x + h.w - h.r, Math.max(h.x + h.r, r.p[0])), cz = Math.min(h.z + h.h - h.r, Math.max(h.z + h.r, r.p[1])), l = Math.hypot(r.p[0] - cx, r.p[1] - cz) || 1; return [r.p[0] + ((r.p[0] - cx) / l) * d, r.p[1] + ((r.p[1] - cz) / l) * d]; };
    const flat = (r: (typeof rim)[number]) => normal(r.p[0], r.p[1]), inner = (r: (typeof rim)[number]): V3 => { const g = grow(r, 1), a = at(g[0], g[1], 0), b = at(r.p[0], r.p[1], 0); return unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); };
    join(rim.map((r) => c.point(at(r.q[0], r.q[1], 0), normal(r.q[0], r.q[1]), k, [r.q[0], foot + r.q[1], 1, 0])), ring((r) => at(r.p[0], r.p[1], 0), flat, k, 1));
    // the rubber: up from the wall, over, and into the opening
    const G = 0.045; join(ring((r) => at(...grow(r, G), 0), flat, rubber, 0.8), ring((r) => at(...grow(r, G * 0.6), 0.016), flat, rubber, 1)); join(ring((r) => at(...grow(r, G * 0.6), 0.016), flat, rubber, 1), ring((r) => at(...grow(r, -0.008), 0.014), flat, rubber, 1)); join(ring((r) => at(...grow(r, -0.008), 0.014), inner, rubber, 0.8), ring((r) => at(...grow(r, -0.008), -0.09), inner, rubber, 0.4));
    if (h.door) continue;
    if (glass) { const pane: Paint = { c: [h.w, h.h, h.x], of: STUFF.glass }, m = glass.point(at(mid[0], mid[1], -0.022), normal(...mid), pane, [h.w / 2, h.h / 2, 1, 1]), ids = rim.map((r) => glass.point(at(...grow(r, -0.004), -0.022), flat(r), pane, [r.p[0] - h.x, r.p[1] - h.z, 1, 1])); for (let i = 0; i < n; i++) glass.face(m, ids[i], ids[(i + 1) % n]); }
    // a thin line of snow on the lower edge
    if (lod === 0) c.sheet(10, 3, (u, v) => { const X = h.x + 0.04 + (h.w - 0.08) * u, t = 0.018 + 0.014 * Math.sin(u * 9 + h.x * 3) + 0.03 * (2 * u - 1) ** 4; return at(X, h.z - 0.012 + t * Math.sin((v * Math.PI) / 2), 0.030 - 0.045 * v); }, snow);
  }
  panel(x, x1, z0, z1);
}

export type Kind = 'seats' | 'sleep' | 'bistro' | 'luggage';
/** One side of a carriage, with half of its roof; its panes come apart, since one sees through them. */
export function makeSide(kind: Kind, art: Atlas, p: Paints, lod: number): { body: Clay; glass: Clay } {
  const c = new Clay(), g = new Clay(), k = inks(p), at: Surface = (x, z, out) => [x, -(bulge(z) + out), z], drawing = art[`coach-${kind}`], E = HALF - 0.10; c.at(0, 0); g.at(0, 0);
  const windows = drawing.windows!.map(([x, z, w, h]): Hole => ({ x: x - HALF, z, w, h, r: kind === 'luggage' ? 0.12 : 0.16 })), doors = drawing.doors!.map((x): Hole => ({ x: x - HALF, z: DOOR.z, w: DOOR.w, h: DOOR.h, r: 0.10, door: true }));
  wall(c, g, at, -E, E, FOOT, SHOULDER, [...windows, ...doors], k.body, k.rubber, k.snow, lod);
  // gold lines, broken by the doors
  const parts: [number, number][] = [[-E, doors[0].x - 0.05], [doors[0].x + DOOR.w + 0.05, doors[1].x - 0.05], [doors[1].x + DOOR.w + 0.05, E]]; for (const [a, b] of parts) { band(c, at, a, b, 1.66, 1.715, 0.004, k.gold); band(c, at, a, b, 1.52, 1.545, 0.004, k.gold); } band(c, at, -E, E, 3.585, 3.655, 0.005, k.gold);
  // the skirt turns in under the floor
  c.sheet(1, 3, (u, v) => [-E + 2 * E * u, -(bulge(FOOT) - 0.34 * v ** 1.6), FOOT - 0.10 * Math.sin((v * Math.PI) / 2)], k.under, () => 0.6);
  // the roof in one round, its seams, a gutter, and snow that has slid a little
  const A = Math.PI / 2;
  c.sheet(lod ? 6 : 60, lod ? 6 : 16, (u, v) => roof(-E + 2 * E * u, v * A, 0), k.roof, () => 1, (u, v) => [-E + 2 * E * u, v]);
  c.bar([-E, -bulge(SHOULDER) - 0.025, SHOULDER + 0.01], [E, -bulge(SHOULDER) - 0.025, SHOULDER + 0.01], 0.03, k.grey, 6);
  // steps and lamps at the doors, handles beside them
  for (const d of doors) { c.box(d.x - 0.10, d.x + d.w + 0.10, -1.62, -1.40, DOOR.z - 0.13, DOOR.z - 0.05, k.grey); c.box(d.x + 0.02, d.x + d.w - 0.02, -1.58, -1.34, 0.50, 0.56, k.grey); for (const e of [0.02, d.w - 0.02]) c.box(d.x + e - 0.02, d.x + e + 0.02, -1.50, -1.44, 0.50, 1.05, k.grey); const y = -bulge(3.38); c.box(d.x + d.w / 2 - 0.11, d.x + d.w / 2 + 0.11, y - 0.045, y + 0.02, 3.345, 3.415, k.lens); c.quad([d.x - 0.2, -0.30, 1.0], [d.x + d.w + 0.2, -0.30, 1.0], [d.x + d.w + 0.2, -0.30, 3.5], [d.x - 0.2, -0.30, 3.5], paint(darker(p.wood, 0.5))); if (lod === 0) for (const x of [d.x - 0.17, d.x + d.w + 0.17]) { c.bar([x, -1.50, 1.45], [x, -1.50, 2.35], 0.016, k.bright, 6); for (const z of [1.5, 2.3]) c.bar([x, -1.43, z], [x, -1.50, z], 0.013, k.bright, 5); } }
  // the floor one sees from above
  c.quad([-E, -1.40, 1.08], [E, -1.40, 1.08], [E, -0.06, 1.08], [-E, -0.06, 1.08], paint([0.24, 0.135, 0.075], STUFF.light));
  // tanks and boxes under the floor, with snow on their edges
  for (const [a, w] of [[7.4, 3.0], [11.0, 1.8], [13.4, 4.2]]) { const x = a - HALF; c.box(x, x + w, -1.24, -0.35, 0.28, 0.72, k.under); c.box(x + 0.04, x + w - 0.04, -1.28, -1.20, 0.60, 0.68, k.grey); if (lod === 0) { cap(c, k, x + w / 2, -1.23, 0.68, w / 2 - 0.04, 0.07, 0.07, 1); for (let i = 0; i <= w / 0.6; i++) c.box(x + i * 0.6, x + i * 0.6 + 0.03, -1.26, -1.23, 0.30, 0.60, k.grey); } }
  if (lod === 0) { c.bar([-5.6, -0.9, 0.42], [-7.0, -0.9, 0.42], 0.20, k.under, 12); c.bar([-6.4, -1.22, 0.5], [6.4, -1.22, 0.5], 0.025, k.grey, 5); }
  decal(c, at, art[kind === 'sleep' ? 'mark-sovvagn' : 'mark-nattag'], 0, 1.18, 0.005); if (kind === 'bistro') decal(c, at, art['mark-bistro'], -0.1, 3.32, 0.005);
  return { body: c, glass: g };
}

/** What stands in the middle of a carriage: vents, both ends, the bellows towards the car in front. `last`: its rear end carries the red lamps. */
export function makeMiddle(last: boolean, p: Paints, lod: number): Clay {
  const c = new Clay(), k = inks(p), E = HALF - 0.10; c.at(0, 0);
  for (const x of [-8.5, 0, 8.5]) { c.box(x - 0.72, x + 0.72, -0.36, 0.36, TOP - 0.06, TOP + 0.16, k.grey, 0.9, 'u'); c.box(x - 0.78, x + 0.78, -0.42, 0.42, TOP + 0.13, TOP + 0.17, k.roof); cap(c, k, x, 0, TOP + 0.17, 0.74, 0.38, 0.09, lod); if (lod === 0) for (let i = 0; i < 9; i++) for (const y of [-0.365, 0.365]) c.box(x - 0.62 + i * 0.14, x - 0.55 + i * 0.14, y - 0.008, y + 0.008, TOP - 0.02, TOP + 0.10, k.under); }
  // snow on the roof, slid a little at both edges
  { const rim = (x: number) => 0.27 + 0.08 * Math.sin(x * 1.3 + 2) + 0.05 * Math.sin(x * 3.1) + 0.025 * Math.sin(x * 7.3 + 1), L = E - 0.16, soft = (q: number) => Math.sqrt(1 - (1 - Math.min(1, q)) ** 2); c.sheet(lod ? 24 : 150, lod ? 8 : 22, (u, v) => { const x = -L + 2 * L * u, a0 = rim(x), a1 = Math.PI - rim(x + 40), a = a0 + (a1 - a0) * v; return roof(x, a, 0.004 + (0.062 + 0.012 * Math.sin(x * 1.9 + a * 3) + 0.008 * Math.sin(x * 4.7 - a * 5)) * soft(Math.min(v, 1 - v) * 9) * soft(Math.min(u, 1 - u) * 60)); }, k.snow, () => 1, (u, v) => [u * 8, v * 2.4]); }
  const outline: [number, number][] = []; for (let i = 0; i <= 8; i++) outline.push([-bulge(FOOT + ((SHOULDER - FOOT) * i) / 8), FOOT + ((SHOULDER - FOOT) * i) / 8]); for (let i = 1; i <= 10; i++) { const a = (i / 10) * Math.PI * 0.5, n = 2 / 2.35; outline.push([-bulge(SHOULDER) * Math.cos(a) ** n, SHOULDER + (TOP - 0.1 - SHOULDER) * Math.sin(a) ** n]); }
  const loop = [...outline, ...outline.slice(0, -1).reverse().map(([y, z]): [number, number] => [-y, z])];
  for (const e of [-1, 1]) {
    const X = e * E, tail = last && e < 0, skin = tail ? k.body : paint(darker(p.red, 0.62), STUFF.gloss), n: V3 = [e, 0, 0], m = c.point([X, 0, 2.3], n, skin, [0, 2.3, 0.8, 0]), ids = loop.map(([y, z]) => c.point([X, y, z], n, skin, [y, z, 0.9, 0])); for (let i = 0; i < ids.length; i++) c.face(m, ids[i], ids[(i + 1) % ids.length]);
    for (const q of [-1, 1]) { c.bar([X, q * 0.87, 1.06], [X + e * 0.13, q * 0.87, 1.06], 0.09, k.grey, 10); if (tail) c.bar([X + e * 0.13, q * 0.87, 1.06], [X + e * 0.17, q * 0.87, 1.06], 0.21, k.grey, 18); }
    c.bar([X, 0, 0.98], [X + e * (tail ? 0.35 : 0.30), 0, 0.98], 0.07, k.under, 8);
    if (tail) {
      const f = (y0: number, y1: number, z0: number, z1: number, o: number, s: Paint) => c.box(X - o, X, y0, y1, z0, z1, s, 1, 'r'); f(-0.50, 0.50, 1.12, 3.32, 0.05, k.rubber); f(-0.42, 0.42, 1.20, 3.24, 0.065, k.low); f(-0.26, 0.26, 2.15, 3.05, 0.075, k.rubber); f(-0.22, 0.22, 2.19, 3.01, 0.082, paint([0.78, 0.50, 0.24], STUFF.light)); f(-1.40, -0.52, 1.66, 1.715, 0.006, k.gold); f(0.52, 1.40, 1.66, 1.715, 0.006, k.gold);
      for (const y of [-1.03, 1.03]) { c.bar([X, y, 1.38], [X - 0.05, y, 1.38], 0.135, k.rubber, 18); c.bar([X - 0.05, y, 1.38], [X - 0.07, y, 1.38], 0.10, k.tail, 18); } for (const y of [-0.62, 0.62]) { c.bar([X - 0.07, y, 1.5], [X - 0.07, y, 2.6], 0.018, k.bright, 6); }
    }
  }
  // folded rubber between this carriage and the one before it
  const W = 0.62, x0 = E, x1 = E + 0.74, folds = lod ? 1 : 7, sq = (t: number, r: number): [number, number] => { const n = 2 / 7, s = Math.sin(t), q = Math.cos(t); return [Math.sign(q) * Math.abs(q) ** n * (W + r), 2.28 + Math.sign(s) * Math.abs(s) ** n * (1.22 + r)]; };
  c.sheet(folds * (lod ? 1 : 6), lod ? 12 : 48, (u, v) => { const r = lod ? 0 : 0.055 * Math.abs(Math.sin(u * folds * Math.PI)), [y, z] = sq(v * Math.PI * 2, r); return [x0 + (x1 - x0) * u, y, z]; }, k.rubber, (u) => 0.55 + 0.4 * Math.abs(Math.sin(u * folds * Math.PI))); c.sheet(lod ? 2 : 8, 6, (u, v) => { const y = (v - 0.5) * 1.18; return [x0 + 0.05 + (x1 - x0 - 0.1) * u, y, 3.545 + 0.06 * Math.sin(v * Math.PI) ** 0.5]; }, k.snow, () => 0.8);
  c.box(-E, E, -1.1, 1.1, 0.70, 0.78, k.under, 0.5, 'lr'); return c;
}

/** A door leaf; its foot is at z 0, its middle at x 0. */
export function makeDoor(p: Paints): { body: Clay; glass: Clay } {
  const c = new Clay(), g = new Clay(), k = inks(p), W = 1.01, H = 2.16, at: Surface = (x, z, out) => [x, -(bulge(1.12 + z) + 0.028 + out), z]; c.at(0, 0); g.at(0, 0); wall(c, g, at, -W / 2, W / 2, 0, H, [{ x: -0.245, z: 1.02, w: 0.48, h: 0.82, r: 0.10 }], k.body, k.rubber, k.snow, 0, 1.12);
  for (const [a, b, e, f] of [[-W / 2, -W / 2, 0, H], [W / 2, W / 2, 0, H]]) c.sheet(1, 6, (u, v) => { const q = at(a, e + (f - e) * v, 0); return [b, q[1] + 0.05 * u, q[2]]; }, k.low); c.sheet(1, 1, (u, v) => { const q = at(-W / 2 + W * u, H, 0); return [q[0], q[1] + 0.05 * v, H]; }, k.low);
  band(c, at, -W / 2, W / 2, 0.51, 0.565, 0.004, k.gold); band(c, at, -W / 2, W / 2, 0.38, 0.405, 0.004, k.gold); c.bar(at(0.36, 0.82, 0.05), at(0.36, 1.36, 0.05), 0.018, k.gold, 8); for (const z of [0.86, 1.32]) c.bar(at(0.36, z, 0), at(0.36, z, 0.05), 0.014, k.gold, 6); return { body: c, glass: g };
}

/** A turning wheel pair, its middle at 0; and the frame that carries two of them. */
export function makeWheels(p: Paints, lod: number): Clay {
  const c = new Clay(), k = inks(p), n = lod ? 14 : 36; c.at(0, 0); const turned = (line: [number, number][], q: number, s: Paint) => { for (let i = 0; i < line.length - 1; i++) c.sheet(n, 1, (u, v) => { const t = -u * Math.PI * 2 * q, r = line[i][0] + (line[i + 1][0] - line[i][0]) * v, y = line[i][1] + (line[i + 1][1] - line[i][1]) * v; return [Math.cos(t) * r, y * q, Math.sin(t) * r]; }, s); };
  for (const q of [-1, 1]) { turned([[0.46, 0.67], [0.445, 0.80]], q, k.tyre); turned([[0.445, 0.80], [0.385, 0.805]], q, k.grey); turned([[0.385, 0.805], [0.36, 0.785], [0.16, 0.765], [0.13, 0.83], [0.09, 0.86], [0.001, 0.86]], q, k.wheel); turned([[0.001, 0.66], [0.38, 0.66], [0.49, 0.645], [0.49, 0.665], [0.46, 0.67]], q, k.wheel); if (lod === 0) for (let i = 0; i < 6; i++) { const t = (i / 6) * Math.PI * 2; c.bar([Math.cos(t) * 0.26, q * 0.765, Math.sin(t) * 0.26], [Math.cos(t) * 0.26, q * 0.782, Math.sin(t) * 0.26], 0.045, k.under, 10); c.bar([Math.cos(t) * 0.062, q * 0.855, Math.sin(t) * 0.062], [Math.cos(t) * 0.062, q * 0.872, Math.sin(t) * 0.062], 0.013, k.bright, 6); } }
  c.bar([0, -0.7, 0], [0, 0.7, 0], 0.085, k.wheel, 10); for (const y of [-0.3, 0.3]) c.bar([0, y - 0.05, 0], [0, y + 0.05, 0], 0.30, k.tyre, lod ? 10 : 24); return c;
}
export function makeBogie(p: Paints, lod: number): Clay {
  const c = new Clay(), k = inks(p), dip = (x: number) => 0.60 - 0.16 * Math.exp(-((x / 0.55) ** 4)); c.at(0, 0);
  for (const q of [-1, 1]) {
    const y0 = q * 0.92, y1 = q * 1.08, lo = Math.min(y0, y1), hi = Math.max(y0, y1), n = lod ? 6 : 24; for (let i = 0; i < n; i++) { const a = -1.75 + (3.5 * i) / n, b = a + 3.5 / n; for (const [y, s] of [[lo, 1], [hi, -1]]) { const A: V3 = [a, y, dip(a) - 0.10], B: V3 = [b, y, dip(b) - 0.10], C: V3 = [b, y, dip(b) + 0.11], D: V3 = [a, y, dip(a) + 0.11]; if (s > 0) c.quad(A, B, C, D, k.grey, 0.8); else c.quad(B, A, D, C, k.grey, 0.8); } c.quad([a, lo, dip(a) + 0.11], [b, lo, dip(b) + 0.11], [b, hi, dip(b) + 0.11], [a, hi, dip(a) + 0.11], k.grey, 0.8); c.quad([b, lo, dip(b) - 0.10], [a, lo, dip(a) - 0.10], [a, hi, dip(a) - 0.10], [b, hi, dip(b) - 0.10], k.grey, 0.5); }
    for (const e of [-1.25, 1.25]) { c.box(e - 0.17, e + 0.17, q > 0 ? 0.90 : -1.12, q > 0 ? 1.12 : -0.90, 0.30, 0.60, k.under); c.bar([e, q * 1.10, 0.46], [e, q * 1.17, 0.46], 0.115, k.grey, lod ? 8 : 16); if (lod === 0) for (let i = 0; i < 4; i++) c.bar([e + 0.07 * Math.cos(i * 1.571 + 0.78), q * 1.16, 0.46 + 0.07 * Math.sin(i * 1.571 + 0.78)], [e + 0.07 * Math.cos(i * 1.571 + 0.78), q * 1.185, 0.46 + 0.07 * Math.sin(i * 1.571 + 0.78)], 0.012, k.bright, 6);
      for (const o of lod ? [] : [-0.26, 0.26]) { for (let i = 0; i < 6; i++) c.lathe(e + o, q * 1.0, [[0.062, 0.33 + i * 0.036], [0.085, 0.342 + i * 0.036], [0.062, 0.356 + i * 0.036]], k.under, 10); } }
    // the air cushion the carriage rests on, a damper, the brake
    c.lathe(0, q * 1.0, [[0.24, 0.55], [0.29, 0.60], [0.29, 0.66], [0.24, 0.72]], k.under, lod ? 10 : 20); if (lod === 0) { c.bar([0.45, q * 1.14, 0.52], [0.95, q * 1.14, 0.80], 0.035, k.bright, 8); c.bar([0.45, q * 1.14, 0.52], [0.70, q * 1.14, 0.66], 0.05, k.under, 8); for (const e of [-0.72, 0.72]) c.box(e - 0.06, e + 0.06, q > 0 ? 0.68 : -0.86, q > 0 ? 0.86 : -0.68, 0.32, 0.62, k.under); c.sheet(24, 2, (u, v) => { const x = -1.7 + 3.4 * u; return [x, q * (0.93 + 0.14 * v), dip(x) + 0.112 + 0.035 * Math.sin(v * Math.PI) * (0.7 + 0.3 * Math.sin(x * 7))]; }, k.snow, () => 0.7); }
  }
  c.box(-0.28, 0.28, -0.95, 0.95, 0.42, 0.62, k.under, 0.5); for (const e of [-1.78, 1.70]) c.box(e, e + 0.08, -1.0, 1.0, 0.52, 0.66, k.grey, 0.6); return c;
}

// ---- the engine
const L2 = 8, NOSE_LINE: [number, number][] = [[0.60, 0.34], [1.02, 0.24], [1.5, 0.12], [2.15, 0.16], [2.4, 0.26], [3.45, 0.82], [3.72, 1.10]];
const back = (z: number) => { const one = (q: number) => { const v = Math.min(3.72, Math.max(0.60, q)); for (let i = 1; i < NOSE_LINE.length; i++) if (v <= NOSE_LINE[i][0]) { const [a, b] = [NOSE_LINE[i - 1], NOSE_LINE[i]]; return a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0]); } return 1.1; }; return (one(z - 0.09) + one(z - 0.045) + one(z) + one(z + 0.045) + one(z + 0.09)) / 5; };
const wideAt = (z: number) => (z < 3.22 ? 1.45 - 0.05 * Math.max(0, (1.2 - z) / 0.6) ** 2 : 1.45 - 0.30 * (1 - Math.sqrt(Math.max(0, 1 - ((z - 3.22) / 0.52) ** 2)))), ROUND = 3.0, DEEP = 0.95;
/** The engine's skin: s runs from the middle of its rear face (-1) along the side to the middle of its nose (1). */
function skin(s: number, z: number, out: number): V3 {
  const X = L2 - back(z), w = wideAt(z), S = 0.62, f = (s: number): [number, number] => { const q = Math.abs(s), g = Math.sign(s) || 1; if (q <= S) return [((X - DEEP) * s) / S, -w]; const t = ((1 - q) / (1 - S)) * Math.PI * 0.5; return [g * (X - DEEP + DEEP * Math.cos(t) ** (2 / ROUND)), -w * Math.sin(t) ** (2 / ROUND)]; };
  const p = f(s); if (!out) return [p[0], p[1], z]; const a = f(Math.max(-1, s - 0.004)), b = f(Math.min(1, s + 0.004)), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + ((b[1] - a[1]) / d) * out, p[1] - ((b[0] - a[0]) / d) * out, z];
}
/** The nose at a distance from its middle: x forwards. */
const nose = (e: number, y: number, z: number, out: number): V3 => { const w = wideAt(z), q = Math.min(0.999, Math.abs(y) / w), X = L2 - back(z), f = (q: number) => X - DEEP + DEEP * (1 - q ** ROUND) ** (1 / ROUND), dx = (f(Math.min(0.999, q + 0.01)) - f(Math.max(0, q - 0.01))) / (0.02 * w), n = unit([1, -dx * Math.sign(y || -1), (back(z + 0.05) - back(z - 0.05)) / 0.1]); return [e * (f(q) + n[0] * out), y + n[1] * out, z + n[2] * out]; };

export function makeEngineSide(art: Atlas, p: Paints, lod: number): Clay {
  const c = new Clay(), k = inks(p), side: Surface = (x, z, out) => { const X = L2 - back(z) - DEEP; return Math.abs(x) <= X ? [x, -(wideAt(z) + out), z] : skin(Math.sign(x) * (0.62 + 0.38 * (1 - (Math.acos(Math.min(1, ((Math.abs(x) - X) / DEEP) ** (ROUND / 2))) / (Math.PI * 0.5)))), z, out); }; c.at(0, 0);
  const S = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n), us = [...S(lod ? 6 : 16).map((v) => -1 + 0.38 * v), ...S(lod ? 1 : 8).slice(1).map((v) => -0.62 + 1.24 * v), ...S(lod ? 6 : 16).slice(1).map((v) => 0.62 + 0.38 * v)], zs = [0.95, 1.2, 1.5, 1.8, 2.05, 2.2, 2.35, 2.6, 2.9, 3.2, 3.32, 3.44, 3.54, 3.62, 3.68, 3.72], N = us.length - 1, around = (u: number) => { const i = Math.min(N - 1, Math.floor(u * N)), f = u * N - i; return us[i] + (us[i + 1] - us[i]) * f; }, up = (v: number) => { const n = zs.length - 1, i = Math.min(n - 1, Math.floor(v * n)); return zs[i] + (zs[i + 1] - zs[i]) * (v * n - i); };
  c.sheet(N, zs.length - 1, (u, v) => skin(around(u), up(v), 0), k.body, () => 1, (u, v) => [skin(around(u), up(v), 0)[0], up(v)]);
  for (const [a, b, s, o] of [[1.50, 1.78, k.cream, 0.004], [1.40, 1.44, k.gold, 0.005]] as [number, number, Paint, number][]) c.sheet(N, 1, (u, v) => skin(around(u), a + (b - a) * v, o), s, () => 1, (u, v) => [u * 20, a + (b - a) * v]);
  // the roof, a little arched, with snow between what stands on it
  const roof = (u: number, v: number, out: number): V3 => { const q = skin(around(u), 3.72, 0); return [q[0] * (1 - 0.05 * v * Math.max(0, Math.abs(q[0]) - 5) / 3), q[1] * (1 - v), 3.72 + 0.13 * Math.sin((v * Math.PI) / 2) + out]; }; c.sheet(N, 6, (u, v) => roof(u, v, 0), k.roof, () => 1, (u, v) => [roof(u, v, 0)[0], v]);
  c.sheet(lod ? 24 : 110, lod ? 3 : 7, (u, v) => { const x = -6.75 + 13.5 * u, w = 1.10 - 0.05 * Math.sin(x * 2.1) - 0.05 * Math.sin(x * 5.3 + 1), end = Math.min(1, Math.min(u, 1 - u) * 24), y = -w * (1 - v) * (0.55 + 0.45 * Math.sqrt(1 - (1 - end) ** 2)), t = (0.055 + 0.02 * Math.sin(x * 3.1 + v * 4)) * Math.sqrt(1 - (1 - Math.min(1, v * 5)) ** 2) * Math.sqrt(1 - (1 - end) ** 2); return [x, y, 3.725 + 0.13 * Math.sin((Math.min(1, 1 - Math.abs(y) / 1.15) * Math.PI) / 2) + t]; }, k.snow, () => 0.95, (u, v) => [u * 13, v]);
  // louvres in six fields
  const fields = 6, F0 = -4.8, FW = 1.6; c.sheet(1, 1, (u, v) => side(F0 - 0.05 + (fields * FW + 0.1) * u, 2.50 + 0.76 * v, 0.004), paint(darker(p.low, 0.55))); for (let i = 0; i < fields; i++) { const a = F0 + i * FW + 0.05, b = a + FW - 0.10; for (let n = 0; n < (lod ? 5 : 10); n++) { const h = 0.72 / (lod ? 5 : 10), z = 2.53 + n * h; c.sheet(1, 1, (u, v) => side(a + (b - a) * u, z + h * 0.62 * v, 0.034 - 0.028 * v), k.body, () => 0.95, (u) => [0.5 + 0.2 * u, 2.6]); } for (const x of [a - 0.05, b]) c.sheet(1, 1, (u, v) => side(x + 0.05 * u, 2.50 + 0.76 * v, 0.040), k.body, () => 1, () => [0.5, 2.6]); }
  for (const z of [2.48, 3.25]) c.sheet(1, 1, (u, v) => side(F0 + fields * FW * u, z + 0.03 * v, 0.040), k.body, () => 1, () => [0.5, 2.6]);
  // the windows of the cab: dark glass in rubber
  const pane = (x: number, z: number, w: number, h: number, r: number) => { const rim = (d: number, o: number, s: Paint, open = 1) => { const q = Clay.round(x - d, z - d, w + 2 * d, h + 2 * d, r + d, 0.1, lod ? 1 : 5), n: V3 = [0, -1, 0], m = c.point(side(x + w / 2, z + h / 2, o), n, s, [w / 2, h / 2, open, 0]), ids = q.map((e) => c.point(side(e.p[0], e.p[1], o), n, s, [e.p[0] - x, e.p[1] - z, open, 0])); for (let i = 0; i < ids.length; i++) c.face(m, ids[i], ids[(i + 1) % ids.length]); }; rim(0.045, 0.010, k.rubber); rim(0, 0.016, paint([0.075, 0.075, 0.095], STUFF.glass)); };
  for (const e of [-1, 1]) for (const [x, w, z, h] of [[-5.38, 0.55, 2.3, 0.85], [-6.52, 0.60, 2.33, 0.80]]) pane(e < 0 ? x : -x - w, z, w, h, 0.08); for (const x of [-4.98, 4.98]) band(c, side, x - 0.012, x + 0.012, 1.0, 3.3, 0.003, k.rubber, 1);
  for (const e of [-1, 1]) for (const x of [e * 4.90, e * 5.75]) if (lod === 0) { c.bar([x, -1.51, 1.2], [x, -1.51, 2.5], 0.016, k.bright, 6); for (const z of [1.25, 2.45]) c.bar([x, -1.44, z], [x, -1.51, z], 0.013, k.bright, 5); }
  decal(c, side, art['mark-engine'], 0, 2.13, 0.006);
  for (const e of [-1, 1]) {
    // the windscreen: one pane each side of a post
    const glassy = (y: number, z: number, o: number) => nose(e, y, z, o), W0 = -1.26, sheet = (y0: number, y1: number, z0: number, z1: number, o: number, s: Paint) => c.sheet(lod ? 4 : 12, lod ? 2 : 6, (u, v) => { const yy = e > 0 ? y0 + (y1 - y0) * u : y1 + (y0 - y1) * u, z = z0 + (z1 - z0) * v, narrow = 1 - 0.07 * v; return glassy(yy * narrow, z, o); }, s, () => 1, (u, v) => [u * 1.2, v]);
    sheet(W0 - 0.05, -0.035, 2.30, 3.37, 0.008, k.rubber); sheet(W0, -0.06, 2.35, 3.32, 0.015, k.dark); sheet(W0 + 0.05, -0.12, 2.335, 2.385, 0.035, k.snow); if (lod === 0) { c.bar(nose(e, -0.42, 2.34, 0.05), nose(e, -0.86, 2.98, 0.035), 0.013, k.rubber, 5); c.bar(nose(e, -0.62, 2.66, 0.045), nose(e, -1.02, 3.12, 0.03), 0.018, k.rubber, 5); }
    // lamps in their housing, the upper lamp, a rail to hold on to
    const lens = (y: number, z: number, r: number, s: Paint, o: number) => { const m = nose(e, y, z, o - 0.02), n = nose(e, y, z, o + 0.04), a = (t: number, r: number, o: number): V3 => nose(e, y + Math.cos(t) * r, z + Math.sin(t) * r, o); void m; void n; const K = lod ? 10 : 22; for (let i = 0; i < K; i++) { const t = (i / K) * Math.PI * 2, q = ((i + 1) / K) * Math.PI * 2; c.quad(a(t, r, o), a(q, r, o), a(q, r * 0.05, o + 0.03), a(t, r * 0.05, o + 0.03), s); c.quad(a(t, r * 1.28, o - 0.01), a(q, r * 1.28, o - 0.01), a(q, r, o + 0.02), a(t, r, o + 0.02), k.bright); } };
    c.sheet(8, 4, (u, v) => nose(e, e > 0 ? -1.33 + 0.56 * u : -0.77 - 0.56 * u, 1.84 + 0.29 * v, 0.007), k.rubber); lens(-1.17, 1.985, 0.095, k.lens, 0.014); lens(-0.92, 1.985, 0.065, paint([0.98, 0.90, 0.68], STUFF.light), 0.014);
    // the apron, bent like a plough, with packed snow; buffers
    c.sheet(lod ? 4 : 12, 6, (u, v) => { const y = e > 0 ? -1.40 * (1 - u) : -1.40 * u, z = 0.95 - 0.77 * v, q = nose(e, y, 0.95, 0); return [q[0] + e * (0.20 * Math.sin(v * Math.PI * 0.5) - 0.10 * v * Math.abs(y)), y * (1 - 0.03 * v), z]; }, k.grey, (_, v) => 0.95 - 0.3 * v); c.sheet(lod ? 6 : 26, lod ? 2 : 5, (u, v) => { const y = e > 0 ? -1.38 * (1 - u) : -1.38 * u, q = nose(e, y, 0.95, 0), h = 0.10 + 0.05 * Math.sin(y * 5 + e) + 0.03 * Math.sin(y * 11), a = v * Math.PI; return [q[0] + e * (0.015 + 0.12 * Math.sin(a) + 0.10 * (1 - v)), y, 0.62 + (0.33 + h) * v]; }, k.snow, (_, v) => 0.75 + 0.25 * v);
    c.bar([e * 7.6, -0.87, 1.06], [e * 8.12, -0.87, 1.06], 0.10, k.grey, 12); c.bar([e * 8.12, -0.87, 1.06], [e * 8.17, -0.87, 1.06], 0.22, k.grey, 20);
  }
  // under the floor
  c.box(-7.2, 7.2, -1.33, -1.05, 0.66, 0.98, k.under, 0.7); c.box(-1.4, 1.4, -1.30, -0.1, 0.26, 0.90, k.grey, 0.8); if (lod === 0) { for (let i = 0; i < 5; i++) c.box(-1.3 + i * 0.62, -1.27 + i * 0.62, -1.33, -1.28, 0.30, 0.86, k.under); cap(c, k, 0, -1.31, 0.90, 1.36, 0.05, 0.06, 1); }
  return c;
}

/** What stands on the engine's roof and hangs at its ends. The rear bow is raised to the wire; x forwards. */
export function makeEngineMiddle(art: Atlas, p: Paints, lod: number): Clay {
  const c = new Clay(), k = inks(p), R = 3.83; c.at(0, 0);
  for (const [x, w, h, d] of [[-1.75, 1.3, 0.30, 0.66], [0.25, 2.1, 0.24, 0.80], [2.25, 1.2, 0.34, 0.60]]) { c.box(x - w / 2, x + w / 2, -d, d, R - 0.08, R + h, k.grey, 0.95, 'u'); cap(c, k, x, 0, R + h, w / 2 - 0.02, d - 0.02, 0.10, lod); if (lod === 0) for (let i = 1; i < w / 0.22; i++) for (const y of [-d, d]) c.box(x - w / 2 + i * 0.22 - 0.03, x - w / 2 + i * 0.22 + 0.03, y - 0.015, y + 0.015, R, R + h - 0.05, k.under); }
  // insulators with the wire that joins the bows
  for (const x of [-2.9, -0.95, 1.45, 3.2]) { c.lathe(x, -0.28, [[0.05, R - 0.05], ...Array.from({ length: 5 }, (_, i): [number, number][] => [[0.05, R + i * 0.06], [0.085, R + 0.02 + i * 0.06], [0.05, R + 0.045 + i * 0.06]]).flat(), [0.02, R + 0.46]], paint(p.chimney, STUFF.gloss), lod ? 6 : 12); } c.bar([-3.6, -0.28, R + 0.46], [3.6, -0.28, R + 0.46], 0.018, k.bright, 6);
  const bow = (X: number, up: number, dir: number) => {
    for (const y of [-0.42, 0.42]) c.bar([X - 0.75, y, R + 0.12], [X + 0.75, y, R + 0.12], 0.035, k.grey, 6); for (const x of [-0.7, 0.7]) { c.bar([X + x, -0.55, R + 0.12], [X + x, 0.55, R + 0.12], 0.035, k.grey, 6); for (const y of [-0.5, 0.5]) c.lathe(X + x, y, [[0.07, R - 0.05], [0.05, R + 0.03], [0.07, R + 0.05], [0.04, R + 0.10]], paint(p.chimney, STUFF.gloss), 8); }
    // lower arm, knee, upper arm, and the two strips that touch the wire
    const foot: V3 = [X + dir * 0.55, 0, R + 0.18], knee: V3 = [X - dir * (up > 1 ? 0.72 : 1.05), 0, R + 0.18 + up * 0.46], head: V3 = [X + dir * (up > 1 ? 0.28 : 0.62), 0, R + 0.10 + up]; c.bar(foot, knee, 0.055, k.bright, 8, 0.045); c.bar([foot[0] - dir * 0.22, 0.10, foot[2] - 0.02], [knee[0] + dir * 0.05, 0.10, knee[2] - 0.09], 0.02, k.bright, 6);
    for (const y of [-1, 1]) c.bar([knee[0], y * 0.05, knee[2]], [head[0], y * 0.42, head[2] - 0.08], 0.026, k.bright, 6, 0.02); c.bar([knee[0], -0.14, knee[2]], [knee[0], 0.14, knee[2]], 0.05, k.grey, 8);
    for (const e of [-0.17, 0.17]) { for (let i = 0; i < 12; i++) { const f = (q: number): V3 => { const y = -0.98 + (1.96 * q) / 12, a = Math.max(0, Math.abs(y) - 0.62) / 0.36; return [head[0] + e, y, head[2] - 0.26 * a * a]; }; c.bar(f(i), f(i + 1), 0.024, k.bright, 5, 0.024, false); } } for (const y of [-0.42, 0.42]) c.bar([head[0] - 0.2, y, head[2] - 0.06], [head[0] + 0.2, y, head[2] - 0.06], 0.018, k.grey, 5);
  };
  bow(-4.75, 5.385 - R - 0.10, 1); bow(4.55, 0.34, -1);
  for (const e of [-1, 1]) {
    // the plate with the number, the lamp over the windscreen, coupling and hoses
    const at = (y: number, z: number, o: number): V3 => (z > 3 ? nose(e, y, z, o) : [e * (7.885 + o), y, z]), M = 1.60, H = 0.57, W = 0.43, plate = (s: number, o: number, k: Paint) => { const q: V3[] = [at(0, M - H * s, o), at(W * s * e, M, o), at(0, M + H * s, o), at(-W * s * e, M, o)]; c.quad(q[0], q[1], q[2], q[3], k); }; plate(1, 0.030, paint(p.gold)); plate(0.90, 0.036, paint(darker(p.red, 0.8))); { const s = art['mark-number']; const f: Surface = (x, z, o) => at(x * e, z, o); decal(c, f, s, 0, M - 0.0, 0.046); }
    c.bar(at(0, 3.56, -0.10), at(0, 3.56, 0.06), 0.15, k.grey, lod ? 8 : 18); c.bar(at(0, 3.56, 0.06), at(0, 3.56, 0.075), 0.115, k.lens, lod ? 8 : 18);
    c.box(Math.min(e * 7.5, e * 8.05), Math.max(e * 7.5, e * 8.05), -0.12, 0.12, 0.92, 1.12, k.grey, 0.7); c.bar([e * 8.05, 0, 1.0], [e * 8.22, 0, 1.0], 0.05, k.under, 8); if (lod === 0) for (const y of [-0.32, 0.32]) { let q: V3 = [e * 7.95, y, 0.92]; for (let i = 1; i <= 6; i++) { const a = (i / 6) * Math.PI, w: V3 = [e * (7.95 + 0.16 * Math.sin(a)), y + 0.12 * Math.sign(y) * (i / 6), 0.92 - 0.34 * Math.sin(a * 0.5)]; c.bar(q, w, 0.025, k.rubber, 6, 0.025, false); q = w; } }
  }
  c.box(-7.4, 7.4, -1.1, 1.1, 0.78, 0.90, k.under, 0.5); return c;
}
