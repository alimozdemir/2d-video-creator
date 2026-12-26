/** Steel bridges: two trusses under the rails with everything that holds them, a deck with walkways, stone piers. One piece is 40 m long and bends with the line. */
import type { V3 } from '../path.ts';
import { Clay, STUFF, type Paint } from './clay.ts';
import { paint, type Paints } from './houses.ts';

export const BAY = 40;
/** A bar with four sides between two places, w wide and t thick, turned with the line. */
function beam(c: Clay, a: V3, b: V3, w: number, t: number, k: Paint, open = 0.9) {
  const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), side: V3 = Math.abs(d[1]) > 0.9 * l ? [1, 0, 0] : [0, 1, 0], u: V3 = [side[1] * d[2] - side[2] * d[1], side[2] * d[0] - side[0] * d[2], side[0] * d[1] - side[1] * d[0]], q = Math.hypot(...u);
  const at = (p: V3, s: number, r: number): V3 => [p[0] + (side[0] * s * w) / 2 + (u[0] * r * t) / 2 / q, p[1] + (side[1] * s * w) / 2 + (u[1] * r * t) / 2 / q, p[2] + (side[2] * s * w) / 2 + (u[2] * r * t) / 2 / q];
  for (const [s0, r0, s1, r1] of [[-1, -1, -1, 1], [-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1]]) c.quad(at(a, s0, r0), at(b, s0, r0), at(b, s1, r1), at(a, s1, r1), k, open);
}
/** One rail with its foot, web and head, from x0 to x1. */
export function rail(c: Clay, x0: number, x1: number, y: number, steel: Paint, bright: Paint, step = 5) {
  for (let x = x0; x < x1; x += step) { const e = Math.min(x1, x + step); c.box(x, e, y - 0.07, y + 0.07, -0.17, -0.15, steel, 0.8, 'lru'); c.box(x, e, y - 0.012, y + 0.012, -0.15, -0.04, steel, 0.7, 'lrut'); c.box(x, e, y - 0.036, y + 0.036, -0.04, 0, steel, 0.95, 'lrt'); c.quad([x, y - 0.036, 0.001], [e, y - 0.036, 0.001], [e, y + 0.036, 0.001], [x, y + 0.036, 0.001], bright, 1); }
}

/** A piece of the track on land: sleepers in the snow and the two rails the wheels stand on. The rails reach a little into the next piece. */
export function makeTrack(p: Paints, lod: number): Clay {
  const c = new Clay(), H = BAY / 2, wood = paint(p.wood), snow = paint(p.snow, STUFF.snow); c.at(0, 0);
  if (lod < 2) for (let x = -H + 0.325; x < H; x += 0.65) c.box(x - 0.13, x + 0.13, -1.3, 1.3, -0.36, -0.17, wood, 0.85, lod ? 'ub' : 'ublr');
  c.sheet(lod ? 8 : 32, 4, (u, v) => [-H + u * BAY, (v - 0.5) * 1.1, -0.21 + 0.05 * Math.sin(v * Math.PI) + 0.012 * Math.sin(u * 47)], snow, () => 0.95, (u, v) => [u * BAY, v]);
  for (const q of [-1, 1]) rail(c, -H, H + 0.65, q * 0.72, paint(p.iron, STUFF.iron), paint(p.bright, STUFF.steel), lod ? 10 : 5);
  return c;
}

export function makeSpan(double: boolean, p: Paints, lod: number): Clay {
  const c = new Clay(), steel = paint(p.steel, STUFF.iron), dark = paint(p.iron, STUFF.iron), bright = paint(p.bright, STUFF.steel), stone = paint(p.concrete, STUFF.stone), snow = paint(p.snow, STUFF.snow), wood = paint(p.wood), H = BAY / 2, tracks = double ? [0, 4.6] : [0], y0 = -2.75, y1 = double ? 7.35 : 2.75, TOP = -0.78, LOW = -4.3, n = 8, w = BAY / n; c.at(0, 0);
  for (const [i, T] of tracks.entries()) {
    for (const q of [-1, 1]) {
      const y = T + q * 1.25;
      for (let k = 0; k < n; k++) {
        const a = -H + k * w, b = a + w; beam(c, [a, y, TOP], [b, y, TOP], 0.34, 0.36, steel, 0.8); if (k > 0 && k < n - 1) beam(c, [a, y, LOW], [b, y, LOW], 0.34, 0.32, steel, 0.95);
        // the diagonals run down to the middle from both ends
        const up = k % 2 === 0; beam(c, [a, y, up ? TOP : LOW], [b, y, up ? LOW : TOP], 0.24, 0.22, steel, 0.9);
        if (k) beam(c, [a, y, TOP], [a, y, LOW], 0.20, 0.16, steel, 0.9);
        if (lod === 0) for (const z of [TOP - 0.3, LOW + 0.3]) if (k && (z > -2 ? k % 2 === 0 : k % 2 === 1)) for (const o of [-0.135, 0.135]) { const s = z > -2 ? -1 : 1, g = z > -2 ? TOP : LOW; const f = (dx: number, dz: number): V3 => [a + dx, y + o, g + dz * s]; c.quad(f(-0.6, 0.1), f(0.6, 0.1), f(0.42, 0.62), f(-0.42, 0.62), steel, 0.85); }
      }
    }
    // between the two trusses
    for (let k = 0; k <= n; k++) { const x = -H + k * w; if (k < n || lod > 1) beam(c, [x, T - 1.25, TOP], [x, T + 1.25, TOP], 0.26, 0.3, steel, 0.6); if (k === 0 || k === n) continue; beam(c, [x, T - 1.25, LOW], [x, T + 1.25, LOW], 0.16, 0.16, steel, 0.9); if (lod === 0) { beam(c, [x, T - 1.25, TOP - 0.3], [x, T + 1.25, LOW + 0.2], 0.10, 0.10, steel, 0.7); beam(c, [x, T + 1.25, TOP - 0.3], [x, T - 1.25, LOW + 0.2], 0.10, 0.10, steel, 0.7); if (k < n - 1) { beam(c, [x, T - 1.25, LOW], [x + w, T + 1.25, LOW], 0.12, 0.08, steel, 0.9); } } }
    // sleepers and rails
    for (let x = -H + 0.325; x < H; x += 0.65) if (lod < 2) c.box(x - 0.13, x + 0.13, T - 1.3, T + 1.3, -0.36, -0.17, wood, 0.85, lod ? 'ub' : 'u'); for (const q of [-1, 1]) rail(c, -H, H, T + q * 0.72, dark, bright, lod ? 10 : 5);
    c.sheet(lod ? 8 : 32, 4, (u, v) => { const x = -H + u * BAY, y = T + (v - 0.5) * 1.1; return [x, y, -0.20 + 0.05 * Math.sin(v * Math.PI) + 0.012 * Math.sin(u * 47 + i)]; }, snow, () => 0.95, (u, v) => [u * BAY, v]);
    for (const q of [-1, 1]) c.box(-H, H, T + q * 1.42 - 0.09, T + q * 1.42 + 0.09, -0.60, -0.36, steel, 0.7, 'lr');
  }
  // the floor: plates under the sleepers, walkways at both sides with snow and a railing
  for (let k = 0; k < n; k++) c.box(-H + k * w, -H + (k + 1) * w, y0, y1, -0.62, -0.50, dark, 0.75, 'lr');
  for (const [y, q] of [[y0, 1], [y1, -1]]) {
    c.sheet(lod ? 8 : 40, lod ? 2 : 5, (u, v) => { const x = -H + u * BAY, a = v * 1.15; return [x, y + (q > 0 ? a : 1.15 - a) * 1 - (q > 0 ? 0 : 1.15), -0.5 + 0.20 * Math.sin(Math.min(1, 0.10 + v) * Math.PI) ** 0.6 + 0.03 * Math.sin(x * 1.3 + v * 4) * Math.sin(v * Math.PI)]; }, snow, () => 0.95, (u, v) => [u * BAY, v]);
    for (let k = 0; k < (lod ? n : n * 2); k++) { const s = lod ? w : w / 2, x = -H + k * s; c.box(x - 0.035, x + 0.035, y - 0.035, y + 0.035, -0.62, 0.62, dark, 1, 'u'); for (const z of lod ? [0.6] : [0.6, 0.2, -0.18]) c.box(x, x + s, y - 0.022, y + 0.022, z - 0.022, z + 0.022, dark, 1, 'lr'); if (lod < 2) c.box(x + 0.05, x + s - 0.05, y - 0.03, y + 0.03, 0.622, 0.66, snow, 1, 'u'); }
    c.box(-H, H, y - 0.06, y + 0.06, -0.80, -0.44, steel, 0.9, 'lr');
  }
  // a pier of cut stone at the beginning of the piece, broader at its foot, with a sharp nose against the ice
  { const mid = (y0 + y1) / 2, half = (y1 - y0) / 2 - 0.35, ring = (z: number, grow: number): V3[] => { const a = 1.35 + grow, b = half + grow; return [[-H - a, mid - b, z], [-H, mid - b - 1.1 - grow, z], [-H + a, mid - b, z], [-H + a, mid + b, z], [-H, mid + b + 1.1 + grow, z], [-H - a, mid + b, z]]; };
    const levels: [number, number, Paint][] = [[LOW - 0.25, 0.25, stone], [LOW - 0.85, 0.25, stone], [LOW - 0.85, 0, stone], [-12, 0.55, stone], [-26, 1.6, stone]]; for (let i = 0; i < levels.length - 1; i++) { const A = ring(levels[i + 1][0], levels[i + 1][1]), B = ring(levels[i][0], levels[i][1]); for (let k = 0; k < 6; k++) { const m = (k + 1) % 6; c.quad(A[k], A[m], B[m], B[k], stone, 0.85, i === 1 ? 0.6 : 0.85); } }
    const cap = ring(LOW - 0.25, 0.25); for (let k = 1; k < 5; k++) { const o = c.point(cap[0], [0, 0, 1], stone, [0, 0, 0.6, 0]), a = c.point(cap[k], [0, 0, 1], stone, [1, 0, 0.6, 0]), b = c.point(cap[k + 1], [0, 0, 1], stone, [1, 1, 0.6, 0]); c.face(o, a, b); }
    c.sheet(6, 10, (u, v) => { const a = (1 - (2 * v - 1) ** 6) ** 0.5, x = (2 * u - 1) * 1.5, y = (2 * v - 1) * (half + 0.9); return [-H + x * (0.5 + 0.5 * a), mid + y, LOW - 0.27 + 0.26 * Math.sqrt(Math.max(0, (1 - (2 * u - 1) ** 4) * a))]; }, snow, () => 0.7);
    for (const T of tracks) for (const q of [-1, 1]) for (const e of [-0.55, 0.55]) c.box(-H + e - 0.28, -H + e + 0.28, T + q * 1.25 - 0.28, T + q * 1.25 + 0.28, LOW - 0.25, LOW + 0.05, dark, 0.7, 'u');
    for (const T of tracks) for (const q of [-1, 1]) for (const e of [-1, 1]) beam(c, [-H + e * 0.55, T + q * 1.25, LOW], [-H + e * 0.55, T + q * 1.25, TOP], 0.26, 0.26, steel, 0.8); }
  return c;
}
