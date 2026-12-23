/**
 * Solid bodies made in code, m: x along the front from left to right, y away from it, z up; the front looks towards smaller y.
 * Every point carries its normal, its paint (a colour and what it is made of) and what that material asks for.
 */
import { BufferAttribute, BufferGeometry } from 'three';
import { hash } from '../../journey/timeline.ts';
import type { Rgb } from '../../journey/types.ts';
import type { V3 } from '../path.ts';

/** What a surface is made of; the shader in solid.ts knows them by number. */
export const STUFF = { paint: 0, boards: 1, stone: 2, snow: 3, iron: 4, window: 5, gloss: 6, picture: 7, glass: 8, light: 9, brick: 10, roof: 11, plaster: 12, steel: 13 } as const;
export interface Paint { c: Rgb; of: number }
type V2 = [number, number];

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

export class Clay {
  private p: number[] = []; private n: number[] = []; private c: number[] = []; private m: number[] = []; private i: number[] = [];
  private x = 0; private y = 0; private z = 0; private a = 1; private b = 0; private k = 1; private windows = 0;
  /** Everything after this is turned by an angle about its foot, made larger, and put there. */
  at(x: number, y: number, z = 0, turn = 0, size = 1) { this.x = x; this.y = y; this.z = z; this.a = Math.cos(turn); this.b = Math.sin(turn); this.k = size; return this; }
  private turnOf(v: V3): V3 { return [v[0] * this.a - v[1] * this.b, v[0] * this.b + v[1] * this.a, v[2]]; }
  point(p: V3, n: V3, paint: Paint, more: [number, number, number, number]): number {
    const q = this.turnOf(p), m = this.turnOf(n); this.p.push(q[0] * this.k + this.x, q[1] * this.k + this.y, q[2] * this.k + this.z); this.n.push(...m); this.c.push(...paint.c, paint.of); this.m.push(...more); return this.p.length / 3 - 1;
  }
  face(a: number, b: number, c: number) { this.i.push(a, b, c); }
  /** Four corners, counted from the lower left: a flat piece. `lo`, `hi`: how much sky its lower and upper edge see. */
  quad(a: V3, b: V3, c: V3, d: V3, paint: Paint, lo = 1, hi = lo, own = 0) {
    const n = unit(cross(sub(b, a), sub(d, a))), w = Math.hypot(...sub(b, a)), h = Math.hypot(...sub(d, a)), o = [this.point(a, n, paint, [0, 0, lo, own]), this.point(b, n, paint, [w, 0, lo, own]), this.point(c, n, paint, [w, h, hi, own]), this.point(d, n, paint, [0, h, hi, own])];
    this.face(o[0], o[1], o[2]); this.face(o[0], o[2], o[3]);
  }
  /** A wall that begins at a place and goes in a direction (seen from outside: to the right). */
  wall(x: number, y: number, dir: V2, w: number, z0: number, z1: number, paint: Paint, lo = 0.8, hi = 0.62) {
    const e: V3 = [x + dir[0] * w, y + dir[1] * w, 0], q = (p: V3, z: number): V3 => [p[0], p[1], z], a: V3 = [x, y, 0], mid = Math.max(z0, z1 - 0.9), n: V3 = [dir[1], -dir[0], 0];
    const row = (z: number, open: number) => [this.point(q(a, z), n, paint, [0, z, open, z1]), this.point(q(e, z), n, paint, [w, z, open, z1])], rows = [row(z0, lo), row(Math.min(z0 + 0.6, mid), 1), row(mid, 1), row(z1, hi)];
    for (let i = 0; i < 3; i++) { const [p, r] = rows[i], [s, t] = rows[i + 1]; this.face(p, r, t); this.face(p, t, s); }
  }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, paint: Paint, open = 1, skip = '') {
    const s = (n: string, a: V3, b: V3, c: V3, d: V3) => { if (!skip.includes(n)) this.quad(a, b, c, d, paint, open); };
    s('f', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); s('b', [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]); s('l', [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]); s('r', [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]);
    s('t', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); s('u', [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]);
  }
  /** A round bar from one point to another, thinner or thicker towards its end. */
  bar(a: V3, b: V3, r: number, paint: Paint, sides = 6, r1 = r, cap = true, open = 1) {
    const d = unit(sub(b, a)), u = unit(cross(d, Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), v = cross(d, u), ring = (p: V3, q: number) => Array.from({ length: sides + 1 }, (_, i) => { const t = (i / sides) * Math.PI * 2, n = add([u[0] * Math.cos(t), u[1] * Math.cos(t), u[2] * Math.cos(t)], v, Math.sin(t)); return this.point(add(p, n, q), n, paint, [i, 0, open, 0]); }), A = ring(a, r), B = ring(b, r1);
    for (let i = 0; i < sides; i++) { this.face(A[i], A[i + 1], B[i + 1]); this.face(A[i], B[i + 1], B[i]); }
    if (cap) for (const [p, q, s] of [[a, r, -1], [b, r1, 1]] as [V3, number, number][]) { if (q < 0.004) continue; const n: V3 = [d[0] * s, d[1] * s, d[2] * s], m = this.point(p, n, paint, [0, 0, open, 0]), rim = Array.from({ length: sides + 1 }, (_, i) => { const t = (i / sides) * Math.PI * 2; return this.point(add(add(p, u, q * Math.cos(t)), v, q * Math.sin(t)), n, paint, [1, 0, open, 0]); }); for (let i = 0; i < sides; i++) this.face(m, rim[i], rim[i + 1]); }
  }
  /** A body turned on a lathe about an upright axis: pairs of radius and height from the foot. */
  lathe(x: number, y: number, line: V2[], paint: Paint, sides = 16, open = 1, turn = 0) {
    const rows = line.map(([r, z], i) => { const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]], dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1; return Array.from({ length: sides + 1 }, (_, q) => { const t = turn + (q / sides) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return this.point([x + c * r, y + s * r, z], unit([(c * dz) / l, (s * dz) / l, -dr / l]), paint, [t * r, z, open, 0]); }); });
    for (let i = 0; i < rows.length - 1; i++) for (let q = 0; q < sides; q++) { this.face(rows[i][q], rows[i][q + 1], rows[i + 1][q + 1]); this.face(rows[i][q], rows[i + 1][q + 1], rows[i + 1][q]); }
  }
  /** A surface over a net of points: f gives each place, its normal comes from its neighbours. */
  sheet(nu: number, nv: number, f: (u: number, v: number) => V3, paint: Paint, open: (u: number, v: number) => number = () => 1, uv: (u: number, v: number) => V2 = (u, v) => [u, v], own = 0) {
    const e = 1e-3, ids: number[][] = [];
    for (let i = 0; i <= nu; i++) { ids.push([]); for (let k = 0; k <= nv; k++) { const u = i / nu, v = k / nv, a = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), b = sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e))); ids[i].push(this.point(f(u, v), unit(cross(a, b)), paint, [...uv(u, v), open(u, v), own])); } }
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) { this.face(ids[i][k], ids[i + 1][k], ids[i + 1][k + 1]); this.face(ids[i][k], ids[i + 1][k + 1], ids[i][k + 1]); }
  }
  /** A window in a wall: its frame stands out, bars divide it, snow lies on the sill; what is behind the glass the shader knows. */
  window(x: number, y: number, dir: V2, z: number, w: number, h: number, trim: Paint, snow: Paint, o: { lit?: number; cosy?: number; bars?: number; cross?: number; fine?: boolean; rim?: number; arch?: number } = {}) {
    const { lit = 0.6, cosy = 1, bars = 1, cross: tie = 0.62, fine = true, rim = 0.10, arch = 0 } = o, n: V2 = [dir[1], -dir[0]], P = (a: number, out: number, up: number): V3 => [x + dir[0] * a + n[0] * out, y + dir[1] * a + n[1] * out, z + up], N: V3 = [n[0], n[1], 0], id = ++this.windows;
    const pane: Paint = { c: [w, h, id], of: STUFF.window }, c = arch ? [P(0, 0.015, 0), P(w, 0.015, 0)] : [P(0, 0.015, 0), P(w, 0.015, 0), P(w, 0.015, h), P(0, 0.015, h)];
    if (arch) for (let i = 0; i <= 8; i++) { const t = (i / 8) * Math.PI; c.push(P(w / 2 + (Math.cos(t) * w) / 2, 0.015, h - arch + Math.sin(t) * arch)); }
    const ids = c.map((p) => this.point(p, N, pane, [(p[0] - x) * dir[0] + (p[1] - y) * dir[1], p[2] - z, lit, cosy])); for (let i = 1; i < ids.length - 1; i++) this.face(ids[0], ids[i], ids[i + 1]);
    const slab = (a0: number, a1: number, z0: number, z1: number, out: number, paint: Paint, open = 1) => { this.quad(P(a0, out, z0), P(a1, out, z0), P(a1, out, z1), P(a0, out, z1), paint, open); if (!fine) return; this.quad(P(a0, out, z1), P(a1, out, z1), P(a1, 0, z1), P(a0, 0, z1), paint, open); this.quad(P(a0, 0, z0), P(a1, 0, z0), P(a1, out, z0), P(a0, out, z0), paint, 0.6); this.quad(P(a0, 0, z0), P(a0, out, z0), P(a0, out, z1), P(a0, 0, z1), paint, 0.8); this.quad(P(a1, out, z0), P(a1, 0, z0), P(a1, 0, z1), P(a1, out, z1), paint, 0.8); };
    if (arch) { if (fine) for (let i = 0; i < 8; i++) { const q = (k: number, r: number): V3 => { const t = (k / 8) * Math.PI; return P(w / 2 + Math.cos(t) * (w / 2 + r), 0.05, h - arch + Math.sin(t) * (arch + r)); }; this.quad(q(i, 0), q(i, rim), q(i + 1, rim), q(i + 1, 0), trim); } slab(-rim, 0, 0, h - arch, 0.05, trim); slab(w, w + rim, 0, h - arch, 0.05, trim); }
    else { slab(-rim, 0, -rim, h + rim, 0.05, trim); slab(w, w + rim, -rim, h + rim, 0.05, trim); slab(-rim * 1.25, w + rim * 1.25, h, h + rim * 1.15, 0.065, trim); }
    slab(-rim * 1.3, w + rim * 1.3, -rim, 0, 0.09, trim);
    if (fine) { for (let i = 1; i <= bars; i++) { const a = (w * i) / (bars + 1); slab(a - 0.025, a + 0.025, 0, arch ? h - 0.02 : h, 0.032, trim, 0.9); } if (tie) slab(0, w, h * tie - 0.02, h * tie + 0.02, 0.032, trim, 0.9); }
    // snow on the sill, thicker in the corners
    this.sheet(fine ? 6 : 2, 2, (u, v) => { const t = 0.035 + 0.035 * (2 * u - 1) ** 2 + 0.02 * Math.sin(u * 7 + id); return P(-rim * 1.2 + u * (w + rim * 2.4), 0.10 - 0.08 * v ** 1.5, 0.004 + t * Math.sin((v * Math.PI) / 2)); }, snow);
  }
  /**
   * Snow that lies on a slope between an eave and a ridge: a thick soft layer with a rounded, uneven edge. Corners from the lower left; `up` is the
   * way the layer grows, `lap` how far it hangs over the eave.
   */
  drift(a: V3, b: V3, c: V3, d: V3, thick: number, snow: Paint, seed: number, nu = 14, nv = 8, lap = 0.12) {
    const n = unit(cross(sub(b, a), sub(d, a))), up = unit([n[0] * 0.5, n[1] * 0.5, n[2] + 0.4]), down = unit(sub(a, d)), wave = (u: number, k: number) => Math.sin(u * 9.1 + seed * 1.7 + k) * 0.5 + Math.sin(u * 21.7 + seed * 3.1 + k * 2) * 0.3 + Math.sin(u * 43 + seed + k) * 0.2;
    this.sheet(nu, nv, (u0, v0) => {
      const u = 0.5 - 0.5 * Math.cos(Math.PI * (0.12 + 0.76 * u0)) / Math.cos(Math.PI * 0.12), v = v0 ** 1.5, l: V3 = add(a, sub(b, a), u), r: V3 = add(d, sub(c, d), u), p = add(l, sub(r, l), v);
      const edge = Math.min(1, v0 / 0.34), side = Math.min(1, Math.min(u0, 1 - u0) / (1.6 / nu)), t = thick * (0.82 + 0.22 * wave(u, 0) + 0.12 * Math.sin(v * 5 + u * 6 + seed)) * Math.sqrt(1 - (1 - edge) ** 2) * (0.25 + 0.75 * Math.sqrt(1 - (1 - side) ** 2));
      const q = v * v, rise = unit([up[0] * (1 - q), up[1] * (1 - q), up[2] + q]); return add(add(p, rise, t), down, lap * (0.7 + 0.5 * wave(u, 3)) * Math.sin(Math.min(1, v0 / 0.34) * Math.PI) * (1 - v0));
    }, snow, (u, v) => (v < 0.12 ? 0.72 : 1));
  }
  /** Icicles along an edge. */
  icicles(a: V3, b: V3, paint: Paint, seed: number, many = 1.6) {
    const w = Math.hypot(...sub(b, a)); for (let i = 0; i < w * many; i++) { if (hash(i, seed, 5) < 0.35) continue; const p = add(a, sub(b, a), hash(i, seed, 6)), l = 0.10 + 0.42 * hash(i, seed, 7) ** 2; this.bar(p, [p[0], p[1], p[2] - l], 0.022, paint, 4, 0.002, false); }
  }
  /** Rounded corners for an opening: places round it from its lower left, and the corner or edge of a larger rectangle that belongs to each. */
  static round(x: number, z: number, w: number, h: number, r: number, m: number, n = 5): { p: V2; q: V2 }[] {
    const out: { p: V2; q: V2 }[] = []; for (const [cx, cz, a0, X, Z] of [[x + r, z + r, Math.PI, x - m, z - m], [x + w - r, z + r, 1.5 * Math.PI, x + w + m, z - m], [x + w - r, z + h - r, 0, x + w + m, z + h + m], [x + r, z + h - r, 0.5 * Math.PI, x - m, z + h + m]])
      for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * Math.PI * 0.5, p: V2 = [cx + Math.cos(a) * r, cz + Math.sin(a) * r], flat = Math.abs(Math.cos(a)) > Math.abs(Math.sin(a)) + 1e-6, even = Math.abs(Math.abs(Math.cos(a)) - Math.abs(Math.sin(a))) < 1e-6; out.push({ p, q: even ? [X, Z] : flat ? [X, i === 0 || i === n ? p[1] : p[1]] : [p[0], Z] }); if (!even && n % 2 && i === (n - 1) / 2) out.push({ p: [cx + Math.cos(a0 + Math.PI / 4) * r, cz + Math.sin(a0 + Math.PI / 4) * r], q: [X, Z] }); }
    return out;
  }
  get triangles() { return this.i.length / 3; }
  geometry(): BufferGeometry {
    const g = new BufferGeometry(), put = (n: string, a: number[], size: number) => g.setAttribute(n, new BufferAttribute(new Float32Array(a), size)); put('position', this.p, 3); put('normal', this.n, 3); put('paint', this.c, 4); put('more', this.m, 4); g.setIndex(new BufferAttribute(new Uint32Array(this.i), 1)); return g;
  }
}
