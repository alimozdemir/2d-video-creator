/** Houses, stations, churches and what else stands large by the line, built from their measures (`~bodies` in kit.json). `lod` 0 is for looking at closely, 2 for the horizon. */
import { hash } from '../../journey/timeline.ts';
import type { Rgb } from '../../journey/types.ts';
import type { V3 } from '../path.ts';
import { add, Clay, STUFF, type Paint } from './clay.ts';

export interface Spec { make: string; w: number; d: number; wall: number; roof: number; c: Rgb; floors: number; cols: number; turned?: number; shed?: boolean; brick?: boolean; flat?: boolean; stuff: 'stone' | 'boards' | 'brick'; grand?: boolean; plain?: boolean; /** A candle arch or a paper star in every window. */ arches?: boolean; band: Rgb; gold: Rgb; walls: Rgb[] }
export type Paints = Record<string, Rgb>;
export type Bodies = Record<string, Spec> & { paints: Paints };
type V2 = [number, number];

export const paint = (c: Rgb, of: number = STUFF.paint): Paint => ({ c, of }), darker = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k];

/** The brushes every maker uses. */
function brushes(p: Paints) { return { trim: paint(p.trim), snow: paint(p.snow, STUFF.snow), ice: paint(p.ice, STUFF.glass), foot: paint(p.foot, STUFF.stone), slate: paint(p.slate, STUFF.roof), chimney: paint(p.chimney, STUFF.brick), iron: paint(p.iron, STUFF.iron), bright: paint(p.bright, STUFF.iron), door: paint(p.door), wood: paint(p.wood), glow: paint(p.glow, STUFF.light), concrete: paint(p.concrete, STUFF.stone) }; }
type Brushes = ReturnType<typeof brushes>;

interface Hall { x: number; y: number; long: number; deep: number; wall: number; roof: number; skin: Paint; seed: number; over?: number; turn?: number; base?: number; ends?: string; chimneys?: number[]; corners?: boolean; icicles?: boolean }
/** Which wall: where it begins, where it goes. */
const sides = (h: Hall): Record<string, { x: number; y: number; dir: V2; w: number }> => ({ front: { x: -h.long / 2, y: 0, dir: [1, 0], w: h.long }, right: { x: h.long / 2, y: 0, dir: [0, 1], w: h.deep }, back: { x: h.long / 2, y: h.deep, dir: [-1, 0], w: h.long }, left: { x: -h.long / 2, y: h.deep, dir: [0, -1], w: h.deep } });

/** Four walls, two gables and a roof with snow. Leaves the clay standing at the house, so windows can be put into its walls. */
function hall(c: Clay, b: Brushes, h: Hall, lod: number) {
  const { long: L, deep: D, wall: W, roof: R, skin, over = 0.45, base = 0.42, ends = 'lr', seed } = h, e = L / 2 + (over * 0.9), k = R / (D / 2), eave = W - over * k, all = sides(h);
  c.at(h.x, h.y, 0, h.turn ?? 0);
  for (const s of Object.values(all)) { c.wall(s.x, s.y, s.dir, s.w, base, W, skin); const n: V2 = [s.dir[1] * 0.06, -s.dir[0] * 0.06]; c.wall(s.x + n[0] - s.dir[0] * 0.06, s.y + n[1] - s.dir[1] * 0.06, s.dir, s.w + 0.12, -0.7, base, b.foot, 0.7, 0.9); }
  for (const s of [all.left, all.right]) { const n: V3 = [s.dir[1], -s.dir[0], 0], at = (a: number, z: number, open: number) => c.point([s.x + s.dir[0] * a, s.y + s.dir[1] * a, z], n, skin, [a, z, open, W + R]); const [p, q, r] = [at(0, W, 0.85), at(D, W, 0.85), at(D / 2, W + R, 0.6)]; c.face(p, q, r); }
  if (h.corners !== false && lod < 2) for (const s of Object.values(all)) { c.at(h.x, h.y, 0, h.turn ?? 0); for (const a of [0, s.w - 0.14]) { const n: V2 = [s.dir[1] * 0.03, -s.dir[0] * 0.03]; c.wall(s.x + n[0] + s.dir[0] * a, s.y + n[1] + s.dir[1] * a, s.dir, 0.14, base, W, b.trim, 0.8, 0.6); } }
  // the roof: boards, their edges, and snow on both slopes
  const ridge = W + R, t = 0.14;
  for (const q of [0, 1]) {
    const f = (x: number, y: number, z: number): V3 => (q ? [-x, D - y, z] : [x, y, z]), A = f(-e, -over, eave), B = f(e, -over, eave), C = f(e, D / 2, ridge), E = f(-e, D / 2, ridge), up = (v: V3): V3 => [v[0], v[1], v[2] + t];
    c.quad(up(A), up(B), up(C), up(E), b.slate); c.quad(B, A, E, C, paint(darker(skin.c, 0.55)), 0.45); c.quad(A, B, up(B), up(A), b.trim, 0.9);
    if (lod < 2) for (const [p, r] of [[E, A], [B, C]]) { const low = (v: V3): V3 => [v[0], v[1], v[2] - 0.10], o = 0.03 * (p === E ? -1 : 1) * (q ? -1 : 1), out = (v: V3): V3 => [v[0] + o, v[1], v[2]]; c.quad(out(low(p)), out(low(r)), out(up(r)), out(up(p)), b.trim, 0.95); }
    c.drift(up(A), up(B), up(C), up(E), 0.40, b.snow, seed + q * 5, lod === 0 ? Math.max(12, Math.round(L * 1.6)) : lod === 1 ? 10 : 4, lod === 0 ? 9 : lod === 1 ? 5 : 3, 0.16);
    if (lod === 0 && h.icicles !== false) c.icicles(f(-e + 0.2, -over - 0.02, eave + 0.02), f(e - 0.2, -over - 0.02, eave + 0.02), b.ice, seed + q);
  }
  for (const [i, x] of (h.chimneys ?? []).entries()) chimney(c, b, x, D * 0.5 + (i % 2 ? -0.6 : 0.5), ridge - 0.9, 1.9, lod);
  void ends; return all;
}
function chimney(c: Clay, b: Brushes, x: number, y: number, z: number, tall: number, lod: number) {
  c.box(x - 0.32, x + 0.32, y - 0.32, y + 0.32, z, z + tall, b.chimney, 0.95, 'u'); if (lod < 2) c.box(x - 0.40, x + 0.40, y - 0.40, y + 0.40, z + tall - 0.22, z + tall - 0.06, b.chimney, 1); cap(c, b, x, y, z + tall, 0.40, 0.40, 0.20, lod);
}
/** A cushion of snow on something flat. */
export function cap(c: Clay, b: { snow: Paint }, x: number, y: number, z: number, rx: number, ry: number, high: number, lod: number) {
  const n = lod === 0 ? 8 : 4; c.sheet(n, n, (u, v) => { const a = 1 - (2 * u - 1) ** 4, d = 1 - (2 * v - 1) ** 4, s = (q: number) => 0.5 - 0.5 * Math.cos(Math.PI * (0.10 + 0.8 * q)) / Math.cos(Math.PI * 0.10); return [x + (2 * s(u) - 1) * rx * 1.05, y + (2 * s(v) - 1) * ry * 1.05, z + high * Math.sqrt(Math.max(0, a * d)) * (0.9 + 0.12 * Math.sin(u * 5 + x * 3) * Math.sin(v * 4 + y))]; }, b.snow);
}
/** Rows of windows in a wall; `skip` leaves a place free. */
function windows(c: Clay, b: Brushes, s: { x: number; y: number; dir: V2; w: number }, n: number, floors: number[], w: number, h: number, lod: number, o: { lit?: number; cosy?: number; bars?: number; skip?: (i: number, f: number) => boolean; arch?: number; trim?: Paint; cross?: number } = {}) {
  floors.forEach((z, f) => { for (let i = 0; i < n; i++) { if (o.skip?.(i, f)) continue; const a = (s.w * (i + 0.5)) / n - w / 2; c.window(s.x + s.dir[0] * a, s.y + s.dir[1] * a, s.dir, z, w, h, o.trim ?? b.trim, b.snow, { lit: o.lit ?? 0.6, cosy: o.cosy ?? 1, bars: o.bars ?? 1, arch: o.arch, cross: o.cross, fine: lod === 0 }); } });
}
function stairs(c: Clay, b: Brushes, x: number, y: number, w: number, n: number, high: number) { for (let i = 0; i < n; i++) { const z = (high * (n - i)) / n; c.box(x - w / 2, x + w / 2, y - 0.30 * (i + 1), y - 0.30 * i, -0.4, z, b.foot, 0.95, 'bu'); } }
function lantern(c: Clay, b: Brushes, x: number, y: number, z: number) { c.box(x - 0.07, x + 0.07, y - 0.20, y - 0.06, z, z + 0.24, b.glow, 1); c.box(x - 0.10, x + 0.10, y - 0.23, y - 0.02, z + 0.24, z + 0.29, b.iron, 1); }
/** A door with its frame, a pane, a lamp beside it and, if there is room, a small roof on two posts. */
function entrance(c: Clay, b: Brushes, x: number, base: number, high: number, wide: number, porch: boolean, skin: Paint, lod: number, grand = false) {
  c.box(x - wide / 2 - 0.13, x + wide / 2 + 0.13, -0.05, 0, base - 0.02, base + high + 0.14, b.trim, 0.9, 'b'); c.box(x - wide / 2, x + wide / 2, -0.07, 0, base, base + high, grand ? b.wood : b.door, 0.85, 'b');
  const panes = grand ? 2 : 1; for (let i = 0; i < panes; i++) { const w = wide / panes; c.window(x - wide / 2 + w * i + w * 0.2, -0.07, [1, 0], base + high * 0.42, w * 0.6, high * 0.44, grand ? b.wood : b.door, b.snow, { lit: 1, cosy: 0, bars: 0, cross: 0, fine: false, rim: 0.03 }); }
  if (lod === 2) return; stairs(c, b, x, porch ? -1.25 : -0.05, wide + 0.9, Math.max(1, Math.round(base / 0.2)), base); lantern(c, b, x + wide / 2 + 0.34, 0, base + high * 0.82);
  if (!porch) return;
  const w = wide + 1.3, d = 1.3, z = base + high + 0.35, top = 0.62; c.box(x - w / 2, x + w / 2, -d, 0, -0.4, base, b.foot, 0.8, 'bu');
  for (const q of [-1, 1]) { c.box(x + q * (w / 2 - 0.12) - 0.06, x + q * (w / 2 - 0.12) + 0.06, -d + 0.08, -d + 0.20, base, z, b.trim, 0.9); c.box(x + q * (w / 2 - 0.12) - 0.03, x + q * (w / 2 - 0.12) + 0.03, -d + 0.1, 0, base + 0.75, base + 0.82, b.trim, 0.9); if (lod === 0) for (let i = 1; i < 5; i++) c.box(x + q * (w / 2 - 0.12) - 0.02, x + q * (w / 2 - 0.12) + 0.02, -d + 0.1 + i * 0.24, -d + 0.14 + i * 0.24, base, base + 0.75, b.trim, 0.85); }
  c.box(x - w / 2, x + w / 2, -d, -d + 0.08, z - 0.14, z, b.trim, 0.9);
  const g = [c.point([x - w / 2, -d, z], [0, -1, 0], skin, [0, z, 0.8, 9]), c.point([x + w / 2, -d, z], [0, -1, 0], skin, [w, z, 0.8, 9]), c.point([x, -d, z + top], [0, -1, 0], skin, [w / 2, z + top, 0.7, 9])]; c.face(g[0], g[1], g[2]);
  for (const q of [-1, 1]) { const P = (a: number, y: number, up: number): V3 => [x + q * a, y, up], A = P(w / 2 + 0.15, q < 0 ? 0 : -d - 0.12, z - 0.10), B = P(w / 2 + 0.15, q < 0 ? -d - 0.12 : 0, z - 0.10), C = P(0, q < 0 ? -d - 0.12 : 0, z + top + 0.04), D = P(0, q < 0 ? 0 : -d - 0.12, z + top + 0.04); c.quad(A, B, C, D, b.slate, 0.8); c.drift(A, B, C, D, 0.24, b.snow, x + q, lod === 0 ? 8 : 4, lod === 0 ? 6 : 3, 0.08); c.quad(P(w / 2 + 0.15, -d - 0.13, z - 0.20), P(w / 2 + 0.15, -d - 0.13, z - 0.05), P(0, -d - 0.13, z + top + 0.08), P(0, -d - 0.13, z + top - 0.07), b.trim, 0.9); }
}

function cottage(s: Spec, p: Paints, lod: number, seed: number): Clay {
  const c = new Clay(), b = brushes(p), skin = paint(s.c, STUFF.boards), long = s.turned ? s.d : s.w, deep = s.turned ? s.w : s.d, base = 0.42, high = (s.wall - base) / s.floors, H = Math.min(1.35, high * 0.5);
  const at: Partial<Hall> = s.turned ? { x: s.w / 2, y: s.d / 2, turn: Math.PI / 2 } : { x: 0, y: 0 };
  const all = hall(c, b, { ...(at as { x: number; y: number }), long, deep, wall: s.wall, roof: s.roof, skin, seed, chimneys: s.shed ? [] : long > 11 ? [-long * 0.2, long * 0.25] : [long * 0.22] }, lod), floors = Array.from({ length: s.floors }, (_, f) => base + f * high + high * 0.28);
  const front = s.turned ? 'left' : 'front', n = (w: number) => Math.max(1, Math.round(w / 2.9)), counts: Record<string, number> = { front: s.turned ? n(long) : s.cols, back: s.turned ? n(long) : s.cols, left: Math.max(front === 'left' ? s.cols : 1, Math.round(deep / 3.2)), right: Math.max(1, Math.round(deep / 3.2)) };
  for (const [name, q] of Object.entries(all)) windows(c, b, q, counts[name], floors, 1.0, H, lod, { lit: s.shed ? 0.8 : s.arches ? 0.94 : 0.62, cosy: s.arches ? 2 : 1, skip: (i, f) => name === front && f === 0 && i === Math.floor(counts[name] / 2) });
  if (s.roof > 2.3) for (const q of [all.left, all.right]) c.window(q.x + q.dir[0] * (deep / 2 - 0.4), q.y + q.dir[1] * (deep / 2 - 0.4), q.dir, s.wall + s.roof * 0.18, 0.8, Math.min(1, s.roof * 0.33), b.trim, b.snow, { lit: 0.5, fine: lod === 0 });
  // the door is in the wall that looks at the line
  const m = counts[front], x = ((Math.floor(m / 2) + 0.5) / m - 0.5) * (s.turned ? s.w : s.w); c.at(0, 0); entrance(c, b, x, base, Math.min(2.05, high * 0.78), 0.95, !s.shed && high > 2.5, skin, lod); return c;
}

function barn(s: Spec, p: Paints, lod: number, seed: number): Clay {
  const c = new Clay(), b = brushes(p), skin = paint(s.c, STUFF.boards); hall(c, b, { x: 0, y: 0, long: s.w, deep: s.d, wall: s.wall, roof: s.roof, skin, seed, base: 0.2 }, lod);
  const x = -s.w * 0.1, w = 3.2, h = s.wall * 0.80; c.box(x, x + w, -0.10, 0, 0.1, h, paint(darker(s.c, 0.72), STUFF.boards), 0.9, 'b'); for (const [a0, a1, z0, z1] of [[0, w, 0.1, 0.24], [0, w, h - 0.14, h], [0, 0.14, 0.1, h], [w - 0.14, w, 0.1, h], [w / 2 - 0.06, w / 2 + 0.06, 0.1, h]]) c.box(x + a0, x + a1, -0.14, -0.10, z0, z1, b.trim, 0.95, 'b');
  for (const q of [0, 1]) { const X = x + (w / 2) * q; c.quad([X + 0.1, -0.145, 0.24], [X + 0.24, -0.145, 0.2], [X + w / 2 - 0.1, -0.145, h - 0.2], [X + w / 2 - 0.24, -0.145, h - 0.16], b.trim, 0.95); } c.box(x - 0.2, x + w * 1.7, -0.16, -0.10, h + 0.05, h + 0.13, b.iron, 0.8);
  c.window(-s.w * 0.36, 0, [1, 0], s.wall * 0.5, 0.8, 0.7, b.trim, b.snow, { lit: 0.45, cosy: 0, fine: lod === 0 }); return c;
}

function block(s: Spec, p: Paints, lod: number, seed: number): Clay {
  const c = new Clay(), b = brushes(p), { w, d, floors } = s, H = 2.9, base = 1.0, top = base + floors * H, skin = paint(s.c, s.brick ? STUFF.brick : STUFF.plaster), pale = paint(darker(s.c, 1.28), STUFF.plaster), frame = paint([(s.c[0] + p.trim[0]) / 2, (s.c[1] + p.trim[1]) / 2, (s.c[2] + p.trim[2]) / 2]);
  const all = sides({ long: w, deep: d } as Hall), rows = Array.from({ length: floors }, (_, f) => base + f * H + 0.82), n = Math.floor(w / 2.7); c.at(0, 0);
  const holds = (i: number) => i % 3 === 1;
  for (const [name, q] of Object.entries(all)) {
    c.wall(q.x, q.y, q.dir, q.w, base, top, skin); c.wall(q.x + q.dir[1] * 0.05, q.y - q.dir[0] * 0.05, q.dir, q.w, -0.8, base, b.foot, 0.7, 0.9);
    const m = name === 'front' || name === 'back' ? n : Math.max(1, Math.floor(d / 5)); windows(c, b, q, m, rows, 1.3, 1.35, lod, { lit: 0.46, bars: 1, trim: frame, skip: (i) => (name === 'front' || name === 'back') && holds(i) });
    if (name !== 'front' && name !== 'back') continue;
    // balconies: a glass door behind a slab with a front of sheet or bars, snow on its rail
    for (let i = 0; i < m; i++) if (holds(i)) rows.forEach((z, f) => {
      const a = (q.w * (i + 0.5)) / m, P = (o: number, out: number): V2 => [q.x + q.dir[0] * (a + o) + q.dir[1] * out, q.y + q.dir[1] * (a + o) - q.dir[0] * out]; if (f === 0) { const [x, y] = P(-0.65, 0); c.window(x, y, q.dir, z, 1.3, 1.35, frame, b.snow, { lit: 0.46, fine: lod === 0 }); return; }
      { const [x, y] = P(-1.0, 0); c.window(x, y, q.dir, z - 0.72, 2.0, 2.05, frame, b.snow, { lit: 0.5, cosy: 1, bars: 1, cross: 0, fine: lod === 0 }); }
      const slab = (o0: number, o1: number, i0: number, i1: number, z0: number, z1: number, k: Paint, open: number) => { const A = P(o0, i1), B = P(o1, i0); c.box(Math.min(A[0], B[0]), Math.max(A[0], B[0]), Math.min(A[1], B[1]), Math.max(A[1], B[1]), z0, z1, k, open); }, y0 = z - 0.86;
      slab(-1.35, 1.35, 0, 1.25, y0, y0 + 0.14, pale, 0.75); slab(-1.35, 1.35, 1.19, 1.25, y0 + 0.24, y0 + 1.05, pale, 1); for (const e of [-1, 1]) slab(e < 0 ? -1.35 : 1.29, e < 0 ? -1.29 : 1.35, 0, 1.25, y0 + 0.24, y0 + 1.05, pale, 0.9);
      { const [x, y] = P(0, 1.22); cap(c, b, x, y, y0 + 1.05, 1.36, 0.06, 0.09, lod + 1); }
      if (lod < 2) { const [x, y] = P(0, 0.62); cap(c, b, x, y, y0 + 0.14, 1.25, 0.55, 0.16, lod + 1); }
    });
  }
  // the edge of the roof, the snow on it, and what stands there
  for (const q of Object.values(all)) c.box(Math.min(q.x, q.x + q.dir[0] * q.w) - 0.12, Math.max(q.x, q.x + q.dir[0] * q.w) + 0.12, Math.min(q.y, q.y + q.dir[1] * q.w) - 0.12, Math.max(q.y, q.y + q.dir[1] * q.w) + 0.12, top - 0.05, top + 0.42, pale, 0.95);
  cap(c, b, 0, d / 2, top + 0.22, w / 2 - 0.05, d / 2 - 0.05, 0.36, lod); if (lod < 2) for (const q of Object.values(all)) cap(c, b, q.x + (q.dir[0] * q.w) / 2, q.y + (q.dir[1] * q.w) / 2, top + 0.42, q.dir[0] ? w / 2 + 0.1 : 0.13, q.dir[1] ? d / 2 + 0.1 : 0.13, 0.12, 1);
  const x = w * (0.18 + 0.1 * hash(seed, 3)); c.box(x - 2.0, x + 2.0, d * 0.30, d * 0.72, top, top + 2.5, skin, 0.95, 'u'); cap(c, b, x, d * 0.51, top + 2.5, 2.05, d * 0.22, 0.34, lod);
  if (lod < 2) { for (let i = 0; i < 4; i++) { const X = -w * 0.4 + i * w * 0.14; c.box(X - 0.25, X + 0.25, d * 0.45, d * 0.55, top, top + 1.0, b.bright, 0.9, 'u'); cap(c, b, X, d * 0.5, top + 1.0, 0.27, d * 0.055, 0.14, 1); } c.bar([x + 1, d * 0.5, top + 2.5], [x + 1, d * 0.5, top + 5.6], 0.035, b.bright, 5); for (let i = 0; i < 4; i++) c.bar([x + 0.5, d * 0.5, top + 4.2 + i * 0.35], [x + 1.5, d * 0.5, top + 4.2 + i * 0.35], 0.018, b.bright, 4); }
  // the way in, under a lit roof
  const doors = w > 24 ? [-w * 0.25, w * 0.25] : [0]; for (const X0 of doors) { const X = (Math.round((X0 / w + 0.5) * n - 0.5) + 0.5) / n * w - w / 2; c.box(X - 1.3, X + 1.3, -0.06, 0, 0.12, 2.55, pale, 0.8, 'b'); c.window(X - 1.05, -0.06, [1, 0], 0.2, 2.1, 2.2, frame, b.snow, { lit: 1, cosy: 0, bars: 2, cross: 0, fine: lod === 0 }); c.box(X - 1.7, X + 1.7, -1.5, 0, 2.62, 2.80, pale, 0.7); cap(c, b, X, -0.75, 2.80, 1.7, 0.76, 0.24, lod); c.box(X - 0.3, X + 0.3, -0.9, -0.6, 2.57, 2.62, b.glow, 1); }
  return c;
}

function station(s: Spec, p: Paints, lod: number, seed: number): Clay {
  const c = new Clay(), b = brushes(p), stuff = STUFF[s.stuff], skin = paint(s.c, stuff), { grand, plain, w, roof } = s, wall = plain ? 4.6 : s.floors * 3.6 + 0.6, wing = plain ? 0 : w * 0.27, low = grand ? wall : 4.4, mid = w - 2 * wing, D = s.d, base = 0.42, H = 3.6, arch = s.stuff === 'boards' ? 0 : 0.5;
  const rows = (z: number) => Array.from({ length: Math.max(1, Math.round((z - 0.6) / H)) }, (_, f) => base + 0.55 + f * H), n = Math.max(3, Math.round(mid / 2.4)), doors = n % 2 ? [Math.floor(n / 2)] : [n / 2 - 1, n / 2];
  if (wing) for (const q of [-1, 1]) {
    const all = hall(c, b, { x: (q * (mid + wing)) / 2, y: 1, long: wing, deep: D - 2, wall: low, roof: roof * 0.7, skin, seed: seed + q, corners: s.stuff === 'boards', chimneys: [] }, lod), m = Math.max(2, Math.round(wing / 2.5));
    for (const k of ['front', 'back']) windows(c, b, all[k], m, rows(low), 1.15, 1.9, lod, { lit: 0.7, bars: 1, arch }); windows(c, b, q < 0 ? all.left : all.right, 2, rows(low), 1.1, 1.8, lod, { lit: 0.55, arch });
  }
  const all = hall(c, b, { x: 0, y: 0, long: mid, deep: D, wall, roof, skin, seed, corners: s.stuff === 'boards', chimneys: [-mid * 0.3, mid * 0.3] }, lod), levels = rows(wall);
  windows(c, b, all.front, n, levels, 1.15, 1.9, lod, { lit: 0.6, arch, skip: (i, f) => f === 0 && doors.includes(i) }); windows(c, b, all.back, n, levels, 1.15, 1.9, lod, { lit: 0.5, arch }); for (const q of [all.left, all.right]) windows(c, b, q, 2, levels.slice(low < wall ? 1 : 0), 1.1, 1.7, lod, { lit: 0.45, arch });
  c.at(0, 0); for (const i of doors) entrance(c, b, ((i + 0.5) / n - 0.5) * mid, 0.18, 2.75, 1.5, false, skin, lod, true);
  if (stuff !== STUFF.boards || grand) for (let f = 1; f < s.floors; f++) c.box(-mid / 2 - 0.06, mid / 2 + 0.06, -0.10, 0, base + f * H - 0.10, base + f * H + 0.10, b.trim, 0.9, 'b');
  // a roof over the platform side, on posts, with lamps under it
  if (!grand) {
    const x1 = mid / 2 + (wing ? wing * 0.45 : 0.6), out = -3.1, z0 = 3.45, z1 = 3.95, posts = Math.max(3, Math.round((2 * x1) / 3.4));
    for (let i = 0; i <= posts; i++) { const x = -x1 + 0.3 + ((2 * x1 - 0.6) * i) / posts; c.box(x - 0.08, x + 0.08, out + 0.15, out + 0.31, 0, z0 - 0.02, b.trim, 0.9, 'u'); if (lod < 2) for (const q of [-1, 1]) { if ((i === 0 && q < 0) || (i === posts && q > 0)) continue; c.bar([x, out + 0.23, z0 - 0.85], [x + q * 0.7, out + 0.23, z0 - 0.05], 0.045, b.trim, 4, 0.045, false); } if (lod < 2 && i < posts) { const X = x + (x1 - 0.3) / posts; c.bar([X, out + 1.6, z0 + 0.02], [X, out + 1.6, z0 + 0.22], 0.02, b.iron, 4); c.lathe(X, out + 1.6, [[0.16, z0 - 0.06], [0.05, z0 + 0.04]], b.iron, 10); c.lathe(X, out + 1.6, [[0.001, z0 - 0.13], [0.07, z0 - 0.10], [0.08, z0 - 0.05]], b.glow, 8); } }
    const A: V3 = [-x1, out, z0], B: V3 = [x1, out, z0], C: V3 = [x1, 0, z1], E: V3 = [-x1, 0, z1], up = (v: V3): V3 => add(v, [0, 0, 0.14]); c.quad(up(A), up(B), up(C), up(E), b.slate); c.quad(B, A, E, C, paint(darker(p.trim, 0.62), STUFF.boards), 0.55); c.quad([-x1, out, z0 - 0.16], [x1, out, z0 - 0.16], up(B), up(A), b.trim, 0.95);
    for (const q of [-1, 1]) c.quad([q * x1, q < 0 ? 0 : out, z0 - 0.16 + (q < 0 ? 0.5 : 0)], [q * x1, q < 0 ? out : 0, z0 - 0.16 + (q < 0 ? 0 : 0.5)], [q * x1, q < 0 ? out : 0, (q < 0 ? z0 : z1) + 0.14], [q * x1, q < 0 ? 0 : out, (q < 0 ? z1 : z0) + 0.14], b.trim, 0.9);
    c.drift(up(A), up(B), up(C), up(E), 0.26, b.snow, seed + 9, lod === 0 ? 40 : 8, lod === 0 ? 7 : 3, 0.12); if (lod === 0) c.icicles([-x1 + 0.2, out - 0.02, z0 - 0.14], [x1 - 0.2, out - 0.02, z0 - 0.14], b.ice, seed + 4, 2.2);
  }
  // the clock in its own gable; the hands are written by the engine
  if (!plain) {
    const x = 2.3, z0 = wall - 0.35, z1 = wall + 1.05, z2 = wall + 3.25, y = -0.20, back = D / 2, g = (a: number, z: number, o: number) => c.point([a, y, z], [0, -1, 0], skin, [a + x, z, o, 99]), f = [g(-x, z0, 0.9), g(x, z0, 0.9), g(x, z1, 0.9), g(0, z2, 0.7), g(-x, z1, 0.9)]; c.face(f[0], f[1], f[2]); c.face(f[0], f[2], f[3]); c.face(f[0], f[3], f[4]);
    for (const q of [-1, 1]) { c.wall(q < 0 ? -x : x, q < 0 ? back : y, [0, q < 0 ? -1 : 1], back - y, z0, z1, skin); const P = (a: number, Y: number, z: number): V3 => [q * a, Y, z], o = 0.35, k = (z2 - z1) / x, low = z1 - o * k + 0.12, top = z2 + 0.12, y0 = y - 0.32, A = P(x + o, q < 0 ? back : y0, low), B = P(x + o, q < 0 ? y0 : back, low), C = P(0, q < 0 ? y0 : back, top), E = P(0, q < 0 ? back : y0, top); c.quad(A, B, C, E, b.slate, 0.9); c.drift(A, B, C, E, 0.26, b.snow, seed + q, lod === 0 ? 12 : 5, lod === 0 ? 7 : 3, 0.10); const tip = P(0, y0 - 0.02, top + 0.02), end = P(x + o, y0 - 0.02, low + 0.02), d = (v: V3): V3 => add(v, [0, 0, -0.24]); if (q < 0) c.quad(d(end), d(tip), tip, end, b.trim, 0.95); else c.quad(d(tip), d(end), end, tip, b.trim, 0.95); }
    const dial = { x: 0, z: wall + 1.25 }, N = 40; for (const [r0, r1, z, k] of [[0.82, 0.98, -0.035, b.iron], [0, 0.84, -0.015, paint(p.lens, STUFF.light)]] as [number, number, number, Paint][]) for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, e = ((i + 1) / N) * Math.PI * 2, q = (r: number, t: number): V3 => [dial.x + Math.cos(t) * r, y + z, dial.z + Math.sin(t) * r]; if (r0) c.quad(q(r0, a), q(r1, a), q(r1, e), q(r0, e), k); else { const m = c.point([dial.x, y + z, dial.z], [0, -1, 0], k, [0, 0, 0.8, 0]), u = c.point(q(r1, a), [0, -1, 0], k, [0, 0, 0.8, 0]), v = c.point(q(r1, e), [0, -1, 0], k, [0, 0, 0.8, 0]); c.face(m, u, v); } }
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, t: V3 = [Math.sin(a), 0, Math.cos(a)], n: V3 = [Math.cos(a), 0, -Math.sin(a)], w = i % 3 ? 0.018 : 0.03, q = (r: number, e: number): V3 => [t[0] * r + n[0] * e, y - 0.02, dial.z + t[2] * r + n[2] * e]; c.quad(q(0.62, -w), q(0.62, w), q(0.76, w), q(0.76, -w), b.iron); }
  }
  return c;
}

/** A pointed roof on a square or round tower. */
function spire(c: Clay, x: number, y: number, r: number, z0: number, line: V2[], k: Paint, snow: Paint, lod: number, around = 8) { c.lathe(x, y, line.map(([a, z]) => [a * r, z0 + z]), k, lod === 2 ? around : around, 1, Math.PI / around); if (lod < 2) c.lathe(x, y, line.slice(0, 2).map(([a, z], i) => [a * r + (i ? 0.02 : 0.10), z0 + z + 0.12]), snow, around, 1, Math.PI / around); }

function church(s: Spec, p: Paints, lod: number, seed: number): Clay {
  const c = new Clay(), b = brushes(p), skin = paint(s.c, STUFF.plaster), copper = paint(s.roof as unknown as Rgb, STUFF.roof);
  const all = hall(c, b, { x: 4, y: 0, long: 17, deep: 9, wall: 8, roof: 6, skin, seed, corners: false }, lod); for (const k of ['front', 'back']) windows(c, b, all[k], 4, [2.3], 1.6, 4.3, lod, { lit: 1, cosy: 0, bars: 2, arch: 0.8 }); c.window(all.right.x, all.right.y + 3.6, [0, 1], 3.2, 1.8, 4.6, b.trim, b.snow, { lit: 1, cosy: 0, bars: 2, arch: 0.9, fine: lod === 0 });
  // buttress strips and the eave
  c.at(4, 0); for (let i = 0; i <= 4; i++) { const x = -8.5 + i * 4.25; for (const y of [-0.22, 9]) c.box(x - 0.28, x + 0.28, y, y + 0.22, -0.5, 7.2, skin, 0.9, 'u'); } for (const y of [-0.16, 9]) c.box(-8.6, 8.6, y, y + 0.16, 7.5, 7.85, b.trim, 0.75);
  c.at(-8.2, 0.8); const T = 3.7; c.box(-T, T, 0, 2 * T, -0.7, 17.2, skin, 0.95, 'ut'); for (const [z, o] of [[0.6, 0.12], [9.6, 0.10], [16.7, 0.24]]) c.box(-T - o, T + o, -o, 2 * T + o, z, z + 0.34, b.trim, 0.9);
  for (const [x, y, dir] of [[-1, 0, [1, 0]], [T, T - 1, [0, 1]], [1, 2 * T, [-1, 0]], [-T, T + 1, [0, -1]]] as [number, number, V2][]) { c.window(x, y, dir, 12.0, 2.0, 3.6, b.trim, b.snow, { lit: 0, cosy: 0, bars: 0, cross: 0, arch: 1, fine: lod === 0 }); c.window(x + dir[0] * 0.45, y + dir[1] * 0.45, dir, 5.6, 1.1, 2.2, b.trim, b.snow, { lit: 1, cosy: 0, arch: 0.55, fine: lod === 0 }); }
  c.window(-0.95, 0, [1, 0], 0.4, 1.9, 3.0, b.trim, b.snow, { lit: 0.0, cosy: 0, bars: 1, cross: 0, arch: 0.95, fine: lod === 0 });
  spire(c, 0, T, 5.6, 17.4, [[1, 0], [0.62, 2.6], [0.44, 4.6], [0.24, 9.0], [0.015, 14.6]], copper, b.snow, lod); c.bar([0, T, 32], [0, T, 34.4], 0.06, b.bright, 5); c.bar([-0.6, T, 33.5], [0.6, T, 33.5], 0.06, b.bright, 5); c.lathe(0, T, [[0.001, 31.7], [0.26, 31.95], [0.001, 32.25]], b.bright, 8); return c;
}

function cathedral(s: Spec, p: Paints, lod: number, seed: number): Clay {
  const c = new Clay(), b = brushes(p), skin = paint(s.c, STUFF.brick), copper = paint(s.roof as unknown as Rgb, STUFF.roof); // 74 m long and 78 m high, as its drawing
  const all = hall(c, b, { x: 8, y: 6, long: 50, deep: 18, wall: 22, roof: 12, skin, seed, corners: false, over: 0.8, icicles: false }, lod); for (const k of ['front', 'back']) windows(c, b, all[k], 9, [11.5], 2.4, 8.6, lod, { lit: 1, cosy: 0, bars: 2, arch: 1.2 });
  // the low aisles on both sides, with buttresses between their windows
  for (const q of [0, 1]) { c.at(8, q ? 30 : 0, 0, q ? Math.PI : 0); const a = { x: -25, y: 0, dir: [1, 0] as V2, w: 50 }; c.wall(-25, 0, [1, 0], 50, -0.8, 9, skin); for (const [x, y, d] of [[-25, 6, [0, -1]], [25, 0, [0, 1]]] as [number, number, V2][]) c.wall(x, y, d, 6, -0.8, 9, skin); windows(c, b, a, 9, [2.6], 2.2, 5.0, lod, { lit: 1, cosy: 0, bars: 2, arch: 1.1 }); const A: V3 = [-25.4, -0.5, 9], B: V3 = [25.4, -0.5, 9], C: V3 = [25.4, 6, 12], E: V3 = [-25.4, 6, 12]; c.quad(A, B, C, E, copper); c.drift(A, B, C, E, 0.5, b.snow, seed + q, lod ? 8 : 24, lod ? 3 : 6, 0.2); for (let i = 0; i <= 9; i++) { const x = -25 + (i * 50) / 9; c.box(x - 0.6, x + 0.6, -1.4, 0, -0.8, 8.2, skin, 0.9, 'u'); } }
  // the choir's round end, the transept, the slim spire over the crossing
  c.at(33, 15); c.lathe(0, 0, [[9, -0.8], [9, 20], [9.5, 20.4]], skin, 12); c.lathe(0, 0, [[9.6, 20.3], [5, 27], [0.2, 32]], b.snow, 12);
  { const t = hall(c, b, { x: 20, y: 15, long: 34, deep: 12, wall: 21, roof: 11, skin, seed: seed + 3, corners: false, turn: Math.PI / 2, over: 0.8, icicles: false }, lod); c.window(t.left.x + t.left.dir[0] * 4, t.left.y + t.left.dir[1] * 4, t.left.dir, 6, 4, 12, b.trim, b.snow, { lit: 1, cosy: 0, bars: 3, arch: 2, fine: lod === 0 }); }
  c.at(14, 15); c.lathe(0, 0, [[1.8, 31], [1.8, 37], [2.4, 37.4], [1.0, 42], [0.05, 54]], copper, 8);
  for (const y of [4, 26]) { c.at(-22, y); const T = 5.2; c.box(-T, T, -T, T, -0.8, 46, skin, 0.95, 'ut'); for (const z of [10, 22, 34, 45.6]) c.box(-T - 0.3, T + 0.3, -T - 0.3, T + 0.3, z, z + 0.7, b.trim, 0.9); for (const [x, Y, dir] of [[-3.6, -T, [1, 0]], [T, -3.6, [0, 1]], [3.6, T, [-1, 0]], [-T, 3.6, [0, -1]]] as [number, number, V2][]) for (const z of [12, 24, 36]) for (const o of [0, 4.2]) c.window(x + dir[0] * o, Y + dir[1] * o, dir, z, 3.0, 8.0, b.trim, b.snow, { lit: 0, cosy: 0, bars: 1, cross: 0, arch: 1.5, fine: lod === 0 }); for (const x of [-T, T]) for (const Y of [-T, T]) c.lathe(x, Y, [[0.9, 44], [0.9, 48], [1.1, 48.2], [0.04, 53]], copper, 6); spire(c, 0, 0, 6.8, 46.4, [[1, 0], [0.66, 5], [0.42, 12], [0.02, 30]], copper, b.snow, lod); }
  { c.at(-22, 15); c.wall(-4, 6, [0, -1], 12, -0.8, 34, skin); c.window(-4, 3.4, [0, -1], 14, 6.8, 9, b.trim, b.snow, { lit: 1, cosy: 0, bars: 3, arch: 3.4, fine: lod === 0 }); } return c;
}

function lighthouse(s: Spec, p: Paints, lod: number): Clay {
  const c = new Clay(), b = brushes(p), white = paint(s.c), band = paint(s.band), n = lod === 2 ? 12 : 28; c.at(0, 0);
  c.sheet(lod === 0 ? 40 : 16, lod === 0 ? 14 : 6, (u, v) => { const t = -u * Math.PI * 2, r = 8.2 * (1 - 0.72 * v), k = 0.9 + 0.12 * Math.sin(t * 3 + 1) + 0.07 * Math.sin(t * 7) + 0.05 * Math.sin(t * 13 + v * 9); return [Math.cos(t) * r * k, Math.sin(t) * r * k * 0.8, -1.4 + 5.0 * v ** 0.75 + 0.35 * Math.sin(t * 5 + v * 7) * (1 - v)]; }, b.concrete);
  c.sheet(lod === 0 ? 30 : 12, 6, (u, v) => { const t = -u * Math.PI * 2, r = 4.9 * (1 - v * 0.9) * (0.95 + 0.1 * Math.sin(t * 4)); return [Math.cos(t) * r, Math.sin(t) * r * 0.8, 2.6 + 1.25 * Math.sin((v * Math.PI) / 2)]; }, b.snow);
  c.lathe(0, 0, [[2.05, 3.2], [1.86, 6.6]], white, n); c.lathe(0, 0, [[1.86, 6.6], [1.68, 9.6]], band, n); c.lathe(0, 0, [[1.68, 9.6], [1.40, 13]], white, n);
  c.lathe(0, 0, [[1.4, 12.9], [2.0, 13.05], [2.0, 13.25], [0, 13.25]], b.iron, n); for (let i = 0; i < 16; i++) { const t = (i / 16) * Math.PI * 2; c.bar([Math.cos(t) * 1.92, Math.sin(t) * 1.92, 13.2], [Math.cos(t) * 1.92, Math.sin(t) * 1.92, 14.05], 0.025, b.bright, 4); } for (const z of [13.65, 14.05]) c.lathe(0, 0, [[1.94, z - 0.02], [1.94, z + 0.02], [1.89, z + 0.02], [1.89, z - 0.02]], b.bright, n);
  c.lathe(0, 0, [[1.05, 13.25], [1.05, 15.15]], b.glow, 12); for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; c.bar([Math.cos(t) * 1.07, Math.sin(t) * 1.07, 13.2], [Math.cos(t) * 1.07, Math.sin(t) * 1.07, 15.2], 0.035, b.iron, 4); } c.lathe(0, 0, [[1.35, 15.1], [1.3, 15.25], [0.75, 16.0], [0.12, 16.4], [0.12, 16.8], [0.001, 16.9]], band, n); c.lathe(0, 0, [[1.32, 15.3], [0.80, 16.08], [0.05, 16.5]], b.snow, n);
  for (const z of [5, 8, 11]) c.window(-0.28, -(2.05 - (z - 3.2) * 0.066) - 0.02, [1, 0], z, 0.56, 0.9, b.trim, b.snow, { lit: 1, cosy: 0, bars: 0, fine: lod === 0 }); return c;
}

/** Stockholm across the water: rows of old houses, the City Hall with its tower, the iron spire of Riddarholmen. 330 m wide. */
function stockholm(s: Spec, p: Paints, lod: number, seed: number): Clay {
  const c = new Clay(), b = brushes(p), brick = paint(s.c, STUFF.brick), green = paint(s.roof as unknown as Rgb, STUFF.roof), gold = paint(s.gold, STUFF.light), far = Math.max(1, lod), r = (n: number, k: number) => hash(n, k, seed, 17);
  for (let row = 0; row < 3; row++) { let x = -164; for (let i = 0; x < 160; i++) { const w = 10 + 7 * r(i, row), floors = 4 + Math.floor(2.99 * r(i, row + 10)) + (row ? 1 : 0), wall = floors * 3.3 + 1, y = row * 24 + 3 * r(i, row + 20); if (!(row === 0 && x + w > -114 && x < -34) && !(row === 0 && x + w > 38 && x < 78)) { const all = hall(c, b, { x: x + w / 2, y, long: w - 0.3, deep: 13, wall, roof: 5 + 2 * r(i, row + 30), skin: paint(s.walls[Math.floor(r(i, row + 40) * 4.99)], STUFF.plaster), seed: i + row * 40, corners: false, icicles: false, chimneys: [w * 0.2] }, far), rows = Array.from({ length: floors }, (_, f) => 1.5 + f * 3.3); windows(c, b, all.front, Math.round(w / 2.7), rows, 1.1, 1.8, far, { lit: 0.5 }); if (row === 0 || w > 14) windows(c, b, all.left, 4, rows, 1.1, 1.8, far, { lit: 0.4 }); } x += w; } }
  // the City Hall: long walls round a court, arcades at the water, the tower with its lantern and three crowns
  { const all = hall(c, b, { x: -81, y: 2, long: 64, deep: 16, wall: 25, roof: 7, skin: brick, seed, corners: false, icicles: false, over: 0.7 }, far); windows(c, b, all.front, 20, [14], 1.5, 6.2, far, { lit: 0.85, cosy: 0, bars: 1, arch: 0.75 }); windows(c, b, all.front, 20, [1.4], 2.2, 7.0, far, { lit: 0.9, cosy: 0, bars: 0, cross: 0, arch: 1.1 }); windows(c, b, all.left, 4, [14], 1.5, 6.2, far, { lit: 0.7, cosy: 0, arch: 0.75 }); }
  c.at(-43, 10); { const q = (h: number) => 7.2 - h * 0.016; c.lathe(0, 0, [[q(0) * 1.414, -1], [q(76) * 1.414, 76]], brick, 4, 0.95, Math.PI / 4); for (const z of [28, 44, 60]) for (const [x, y, dir] of [[-0.8, -q(z), [1, 0]], [q(z), -0.8, [0, 1]], [-q(z), 0.8, [0, -1]]] as [number, number, V2][]) c.window(x, y, dir, z, 1.6, 4.4, b.trim, b.snow, { lit: 1, cosy: 0, arch: 0.8, fine: false }); c.box(-6.6, 6.6, -6.6, 6.6, 75.6, 76.8, b.trim, 0.9); c.lathe(0, 0, [[4.9, 76.8], [4.6, 85], [5.3, 85.4]], green, 8); for (let i = 0; i < 8; i++) { const t = ((i + 0.5) / 8) * Math.PI * 2, x = Math.cos(t) * 4.45, y = Math.sin(t) * 4.45; c.box(x - 0.6, x + 0.6, y - 0.6, y + 0.6, 78, 83.5, b.glow, 1); } c.lathe(0, 0, [[5.4, 85.4], [3.4, 91], [2.4, 95], [2.2, 99], [2.6, 99.4], [0.3, 103], [0.15, 109]], green, 8); c.lathe(0, 0, [[2.25, 95.2], [2.1, 98.8]], gold, 8); for (const [x, z] of [[-1.7, 104.2], [1.7, 104.2], [0, 107]]) c.lathe(x, 0, [[0.5, z], [0.7, z + 0.9], [0.4, z + 1.3]], gold, 8); }
  { c.at(0, 0); const all = hall(c, b, { x: 60, y: 2, long: 26, deep: 15, wall: 21, roof: 12, skin: brick, seed: 5, corners: false, icicles: false }, far); windows(c, b, all.front, 5, [6], 2.0, 11, far, { lit: 1, cosy: 0, bars: 2, arch: 1 }); c.at(43, 9); c.box(-5.4, 5.4, -5.4, 5.4, -1, 40, brick, 0.95, 'ut'); for (const z of [14, 27]) for (const [x, y, dir] of [[-1.2, -5.4, [1, 0]], [5.4, -1.2, [0, 1]], [-5.4, 1.2, [0, -1]]] as [number, number, V2][]) c.window(x, y, dir, z, 2.4, 7, b.trim, b.snow, { lit: 0.2, cosy: 0, arch: 1.2, fine: false }); c.box(-5.8, 5.8, -5.8, 5.8, 39.6, 40.6, b.trim, 0.9); c.lathe(0, 0, [[6.2, 40.6], [3.4, 52], [1.4, 70], [0.1, 90]], paint(p.iron, STUFF.iron), 8); }
  // the quay
  c.at(0, 0); c.box(-166, 166, -9, 90, -8, -0.1, b.foot, 0.9, 'u'); cap(c, b, 0, -5.5, -0.1, 166, 3.4, 0.22, 1); for (let i = 0; i < 24; i++) { const x = -160 + i * 14; c.bar([x, -8, 0], [x, -8, 4.6], 0.06, b.iron, 5); c.box(x - 0.18, x + 0.18, -8.18, -7.82, 4.5, 5.0, b.glow, 1); } return c;
}

/** Kirunavaara: a mountain cut into steps, with lamps along them. Its drawing is 2600 wide and 330 high in its own measure. */
function mine(s: Spec, p: Paints, lod: number, seed: number): Clay {
  const c = new Clay(), b = brushes(p), ridge: V2[] = [[0, 0], [240, 60], [520, 120], [700, 190], [820, 200], [900, 262], [1180, 268], [1260, 300], [1520, 306], [1640, 268], [1900, 236], [2060, 170], [2300, 90], [2600, 0]], crest = (x: number) => { for (let i = 1; i < ridge.length; i++) if (x <= ridge[i][0]) { const [a, d] = [ridge[i - 1], ridge[i]]; return a[1] + ((d[1] - a[1]) * (x - a[0])) / (d[0] - a[0]); } return 0; };
  const top = (x: number) => { let v = 0; for (let i = -3; i <= 3; i++) v += crest(Math.min(2600, Math.max(0, x + i * 16))); return v / 7 + 5 * Math.sin(x / 37 + 1) + 3 * Math.sin(x / 15); };
  // every step has a face of rock and a ledge of snow; where the summit is lower than a step, it ends there
  const STEP = 30, FACE = 17, MID = 480, nu = lod === 0 ? 260 : 130, line = (x: number, k: number) => (1 - k / 11) * (62 * Math.sin(x / 290 + 1.3) + 26 * Math.sin(x / 118 + 0.4)) + MID * (0.10 + 0.86 * (k / 10.4) ** 1.12) + 34 * Math.sin(x / 210 + k * 0.35 + seed) + 15 * Math.sin(x / 74 - k * 0.6) + 5 * Math.sin(x / 27 + k * 1.9), skin = paint(s.c, STUFF.snow); c.at(0, 0);
  const put = (x: number, y: number, z: number): V3 => { const t = top(x); return z <= t ? [x - 1300, y, z - 1.5] : [x - 1300, y + (z - t) * 0.4, t - 1.5]; };
  for (let k = 0; k < 11; k++) {
    const z0 = k * STEP, tall = STEP - 3 + 3 * Math.sin(k * 2.1), f = (x: number, v: number): V3 => put(x, line(x, k) + FACE * v + 3.5 * Math.sin(x / 9 + k) * Math.sin(v * Math.PI), z0 + tall * v), l = (x: number, v: number): V3 => put(x, line(x, k) + FACE + (line(x, k + 1) - line(x, k) - FACE) * v, z0 + tall + (STEP - tall) * v);
    c.sheet(nu, lod === 0 ? 4 : 2, (u, v) => f(u * 2600, v), skin, (_, v) => 0.55 + 0.45 * v, (u, v) => [u * 2600, z0 + v * STEP], 1); c.sheet(nu, 2, (u, v) => l(u * 2600, v), skin, (_, v) => 1.05 - 0.45 * v * v, (u, v) => [u * 2600, z0 + 40 * v], 1);
    if (k) for (let i = 0; i < 46; i++) { const x = 60 + i * 55 + 30 * hash(i, k, seed); if (top(x) < z0 + 12 || hash(i, k, 3) < 0.35) continue; const q = l(x, 0.25), z = q[2]; if (z < z0) continue; c.bar(q, [q[0], q[1], z + 9], 0.4, b.iron, 4); c.box(q[0] - 1.4, q[0] + 1.4, q[1] - 1.4, q[1] + 1.4, z + 9, z + 11.6, b.glow, 1); }
  }
  // the far side falls away
  c.sheet(nu, 6, (u, v) => { const x = u * 2600, y = line(x, 11) + v * 420, t = top(x); return [x - 1300, y, t * Math.cos((v * Math.PI) / 2) - 1.5]; }, skin, () => 1, (u, v) => [u * 2600, v * 420], 1);
  // the headframe and the works beside it
  for (const [x, w, z0, h, y, d] of [[1030, 62, 262, 74, 330, 46], [1130, 116, 262, 34, 325, 60], [1215, 44, 266, 22, 330, 40]]) { c.box(x - 1300 - w / 2, x - 1300 + w / 2, y, y + d, z0 - 40, z0 + h, b.foot, 0.95, 'u'); cap(c, b, x - 1300, y + d / 2, z0 + h, w / 2, d / 2, 5, 1); for (let i = 0; i < w / 12; i++) for (let q = 0; q < h / 13; q++) { if (hash(i, q, x) < 0.45) continue; const X = x - 1300 - w / 2 + 6 + i * 12; c.quad([X - 2.4, y - 0.4, z0 + 5 + q * 13], [X + 2.4, y - 0.4, z0 + 5 + q * 13], [X + 2.4, y - 0.4, z0 + 9.5 + q * 13], [X - 2.4, y - 0.4, z0 + 9.5 + q * 13], b.glow); } } return c;
}

const makers: Record<string, (s: Spec, p: Paints, lod: number, seed: number) => Clay> = { cottage, barn, block, station, church, cathedral, lighthouse, stockholm, mine };
export function makeBody(name: string, all: Bodies, lod: number): Clay { let seed = 0; for (const ch of name) seed = (seed * 31 + ch.charCodeAt(0)) % 997; const s = all[name]; return makers[s.make](s, all.paints, lod, seed); }
/** How far a body reaches from its foot, m, for leaving out what is not seen. */
export const REACHES: Record<string, number> = { cottage: 14, barn: 16, block: 32, station: 40, church: 40, cathedral: 95, lighthouse: 22, stockholm: 220, mine: 2000 };
