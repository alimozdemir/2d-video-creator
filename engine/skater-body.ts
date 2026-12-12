/**
 * The body of a painted skater: surfaces wrapped around the joints, so a sleeve is one sleeve and a coat hangs over the legs.
 * Measurements and clothes are the same as for painted people who stand and walk (assets/people/).
 */
import { BufferAttribute, BufferGeometry } from 'three';
import { builds, type Build } from '../assets/people/body.ts';
import type { HatShape, Outfit } from '../assets/people/outfit.ts';
import type { Skeleton, V3 } from './figure-pose.ts';

/** What a surface is made of. The painter has one tone per entry. */
export const PART = { coat: 0, legs: 1, skin: 2, sleeve: 3, glove: 4, boot: 5, steel: 6, hair: 7, hat: 8, scarf: 9, skirt: 10, fur: 11, band: 12, sole: 13, white: 14, cowl: 15, neck: 16 } as const;
type Part = (typeof PART)[keyof typeof PART];

export interface BodyLook { outfit: Outfit; hat: HatShape | 'helmet'; hair: 'short' | 'long' | 'braid' | 'updo' | 'set'; seed: number; /** Winter boots: the same boot without a blade. */ shoes?: boolean }

const TAU = Math.PI * 2;
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mix = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x: number) => { const u = clamp(x); return u * u * (3 - 2 * u); };
/** Smooth curve through [x, y] knots with rising x. */
const curve = (knots: readonly (readonly [number, number])[]) => (x: number) => {
  const n = knots.length;
  if (x <= knots[0][0]) return knots[0][1];
  if (x >= knots[n - 1][0]) return knots[n - 1][1];
  let i = 0;
  while (knots[i + 1][0] < x) i++;
  const slope = (j: number) => (j <= 0 || j >= n - 1 ? 0 : (knots[j + 1][1] - knots[j - 1][1]) / (knots[j + 1][0] - knots[j - 1][0]));
  const w = knots[i + 1][0] - knots[i][0], u = (x - knots[i][0]) / w, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * knots[i][1] + (u3 - 2 * u2 + u) * w * slope(i) + (3 * u2 - 2 * u3) * knots[i + 1][1] + (u3 - u2) * w * slope(i + 1);
};

// ---- the skull, in cm from the eye line: forward, back and half-width at each height
const FRONT = curve([[-11.9, 4], [-11.4, 6.4], [-10.4, 7.9], [-9, 7.5], [-8, 8.1], [-7, 7.8], [-6.2, 8.2], [-4.8, 7.8], [-2, 7.7], [0.4, 7.5], [2.4, 8.3], [5, 8.1], [8, 7], [11, 4.4], [12.6, 0]]);
const BACK = curve([[-11.9, -3.4], [-11, -2.6], [-9, -0.6], [-7, 3], [-4, 6.8], [0, 9.2], [4, 9.8], [8, 8.4], [11, 5], [12.6, 0]]);
const SIDE = curve([[-11.9, 0.8], [-11, 2.4], [-9.4, 4], [-7, 5.4], [-4, 6.6], [0, 7.2], [4, 7.5], [8, 6.6], [11, 4], [12.6, 0]]);
/** 1 / cos for the directions beside a direction, 32 to the full turn. */
const SEC = Array.from({ length: 15 }, (_, j) => 1 / Math.cos(((j - 7) / 32) * TAU));
const MITT = curve([[0, 0.76], [0.35, 1], [0.7, 0.96], [0.88, 0.76], [0.97, 0.4], [1, 0.04]]);
const NOSE = curve([[-5, 0], [-4.6, 1.5], [-3.6, 2.3], [-1, 1.2], [1.2, 0.3], [2, 0]]);
/** Where hair grows: above 0. The painter uses the same rule for the color. */
export const hairLine = (hair: BodyLook['hair'], x: number, y: number, fw: number): number => {
  const low = hair === 'short' ? -6.8 : hair === 'braid' ? -7.4 : -10, temple = hair === 'short' ? 1.4 : hair === 'braid' ? 1 : 2.4;
  return Math.max(y - 6.9 + x * x * 0.05, Math.min(temple + clamp(y * 0.5, -0.4, 2.6) - fw, y - low));
};

export interface Body { geometry: BufferGeometry; /** Poses the body. Places come out as right on screen, up, away from the viewer, times `scale`. */ update(K: Skeleton, yaw: number, scale: number, phase: number): void }

export function createBody(look: BodyLook): Body {
  const { outfit: w, hair } = look, B: Build = builds[w.kind], child = w.kind === 'child', woman = w.kind === 'woman';
  let pos = new Float32Array(0), nor = new Float32Array(0), info = new Float32Array(0), count = 0, built = false;
  const P: number[] = [], I: number[] = [], index: number[] = [], grids: { start: number; R: number; N: number; flip: number }[] = [];
  let lean = 0, size = 1, cy = 1, sy = 0;
  /** Shapes that never change, such as a skull, are worked out in the first frame. Calls come in the same order every frame. */
  const kept: (readonly number[])[] = [];
  let next = 0;
  const once = (make: () => readonly number[]) => { const i = next++; return i < kept.length ? kept[i] : (kept[i] = make()); };

  /** A surface of R rings with N sides. `point` returns the place and its [u, v, extra] for the painter. */
  function grid(part: Part, R: number, N: number, point: (i: number, t: number) => [V3, number, number, number]) {
    if (!built) grids.push({ start: count, R, N, flip: 0 });
    for (let i = 0; i < R; i++) for (let j = 0; j <= N; j++) {
      const made = point(i, j / N), p = made[0], f = p[0] * size, r = (p[1] - (p[2] > 0 ? p[2] * lean : 0)) * size, x = f * cy + r * sy, y = p[2] * size, z = f * sy - r * cy;
      if (built) { const at = count * 3; pos[at] = x; pos[at + 1] = y; pos[at + 2] = z; } else { P.push(x, y, z); I.push(made[1], made[2], part, made[3]); }
      count++;
    }
  }

  function finish() {
    if (!built) { pos = new Float32Array(P); info = new Float32Array(I); nor = new Float32Array(P.length); }
    for (const q of grids) {
      const at = (i: number, j: number) => (q.start + i * (q.N + 1) + j) * 3, w1 = q.N + 1;
      let sum = 0;
      for (let i = 0; i < q.R; i++) {
        const a = Math.max(0, i - 1), b = Math.min(q.R - 1, i + 1);
        let cx = 0, cy = 0, cz = 0;
        if (!q.flip) { for (let j = 0; j < q.N; j++) { const o = at(i, j); cx += pos[o]; cy += pos[o + 1]; cz += pos[o + 2]; } cx /= q.N; cy /= q.N; cz /= q.N; }
        for (let j = 0; j < w1; j++) {
          const o = at(i, j), l = at(i, j === 0 ? q.N - 1 : j - 1), r = at(i, j === q.N ? 1 : j + 1);
          // at a pole the ring is a point, so its neighbor's ring gives the direction around
          const s = Math.hypot(pos[r] - pos[l], pos[r + 1] - pos[l + 1], pos[r + 2] - pos[l + 2]) < 0.02 ? (i === 0 ? at(1, 0) - at(0, 0) : at(i - 1, 0) - at(i, 0)) : 0;
          const tx = pos[r + s] - pos[l + s], ty = pos[r + s + 1] - pos[l + s + 1], tz = pos[r + s + 2] - pos[l + s + 2], A = at(a, j), Z = at(b, j), dx = pos[Z] - pos[A], dy = pos[Z + 1] - pos[A + 1], dz = pos[Z + 2] - pos[A + 2];
          let nx = ty * dz - tz * dy, ny = tz * dx - tx * dz, nz = tx * dy - ty * dx;
          const n = (Math.hypot(nx, ny, nz) || 1) * (q.flip || 1);
          nx /= n; ny /= n; nz /= n;
          nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
          if (!q.flip) sum += nx * (pos[o] - cx) + ny * (pos[o + 1] - cy) + nz * (pos[o + 2] - cz);
        }
      }
      if (!q.flip) {
        q.flip = sum < 0 ? -1 : 1;
        if (q.flip < 0) for (let i = q.start * 3; i < (q.start + q.R * w1) * 3; i++) nor[i] = -nor[i];
        for (let i = 0; i < q.R - 1; i++) for (let j = 0; j < q.N; j++) { const a = q.start + i * w1 + j, b = a + 1, c = a + w1, d = c + 1; index.push(...(q.flip > 0 ? [a, b, c, b, d, c] : [a, c, b, b, c, d])); }
      }
    }
  }

  /** A tube along a path. `size` gives [half-width across, half-width along the frame's front, offset]. */
  function tube(part: Part, R: number, N: number, path: (t: number) => V3, size: (t: number) => number | [number, number], ref: V3, from = 0, length = 1, extra = 0) {
    const c = Array.from({ length: R }, (_, i) => path(i / (R - 1)));
    const frames = c.map((_, i) => { const T = unit(sub(c[Math.min(R - 1, i + 1)], c[Math.max(0, i - 1)])), S = unit(cross(T, ref)); return [unit(cross(S, T)), S]; });
    grid(part, R, N, (i, t) => { const s = size(i / (R - 1)), [a, b] = typeof s === 'number' ? [s, s] : s, q = t * TAU, [F, S] = frames[i]; return [add(add(c[i], F, b * Math.cos(q)), S, a * Math.sin(q)), Math.sin(q) * a * (Math.cos(q) < 0 ? 1.7 : 1), from + (i / (R - 1)) * length, extra]; });
  }
  const ball = (part: Part, c: V3, a: V3, b: V3, d: V3, N = 10, R = 8, fuzz = 0, extra = 0) => grid(part, R, N, (i, t) => { const v = (i / (R - 1)) * Math.PI, q = t * TAU, k = 1 + (fuzz ? fuzz * Math.sin(i * 2.1 + Math.round(t * N) % N * 2.7) : 0), s = Math.sin(v) * k; return [add(add(add(c, a, s * Math.cos(q)), b, s * Math.sin(q)), d, Math.cos(v) * k), q * 1.5, v * 3, extra]; });

  // ---- the coat's outline, by height above the ground of someone who stands
  const D = child ? 1.05 : woman ? 0.93 : 1, puff = Math.max(0, w.ease) * 0.6, N = B.neck, sY = B.shoulder, hem = w.hem;
  const wide = curve([[hem, w.flare], [Math.max(hem + 1, B.hipY), B.hips + 1.8 + w.ease * 0.6], [106, B.waist + 2 + w.ease], [sY - 18, B.chest + 1.6], [sY - 5, B.shoulderX + 3], [sY, B.shoulderX - 0.4], [N - 3.6, B.shoulderX * 0.56], [N + 1, B.neckW + 1]]);
  const half = Math.max(w.flare * (woman ? 0.72 : 0.66), 11.4);
  const front = curve([[hem, half], [Math.max(hem + 1, B.hipY), 12.2 * D + puff], [106, (woman ? 10.2 : 11.8) * D + puff + w.ease * 0.3], [sY - 15, (woman ? 13 : 12.2) * D + puff], [sY - 4, 9.4 * D], [N - 4, 6.4], [N + 1, 4.8]]);
  const back = curve([[hem, half + 0.6], [Math.max(hem + 1, B.hipY), 13.2 * D + puff], [106, (woman ? 8.6 : 10) * D + puff], [sY - 12, 12 * D + puff], [sY - 1, 9.4], [N - 1, 6], [N + 1, 5]]);

  function update(K: Skeleton, yaw: number, scale: number, phase: number) {
    count = 0; next = 0; lean = K.tan; size = scale; cy = Math.cos(yaw); sy = Math.sin(yaw);
    const stand = K.B.hip, at = (h: number, f = 0, side = 0) => K.at(h - stand, f, side);
    const { legs, arms, sit } = K, cb = Math.cos(K.bend), sb = Math.sin(K.bend);
    const spineF = unit([cb * Math.cos(K.twist), Math.sin(K.twist), -sb]), spineS = unit([-Math.sin(K.twist), Math.cos(K.twist), 0]);

    // ---- legs as paths from hip to ankle, rounded at the knee
    const thigh = K.B.thigh, shin = K.B.shin, whole = thigh + shin;
    const along = (side: 1 | -1, l: number): V3 => { const q = legs[side]; return l <= thigh ? mix(q.top, q.mid, l / thigh) : mix(q.mid, q.end, (l - thigh) / shin); };
    const round = (side: 1 | -1, l: number): V3 => { const r = 5 * ease((Math.min(l, whole - l) + 4) / 10); return mix(mix(along(side, l - r), along(side, l + r), 0.5), along(side, l), 0.35); };
    // asked for thousands of times per frame, so it is worked out at 37 places and read off between them
    const table = ([1, -1] as const).map((side) => Array.from({ length: 37 }, (_, i) => round(side, (i / 36) * whole)));
    const soft = (side: 1 | -1, l: number): V3 => { const x = clamp(l / whole) * 36, k = Math.min(35, Math.floor(x)), list = table[side > 0 ? 0 : 1]; return mix(list[k], list[k + 1], x - k); };
    const W = w.legs.width, bare = !!w.legs.bare, girth = curve(bare ? [[-4, 8], [thigh - 8, 6.4], [thigh, 5.2], [thigh + 11, 5.5], [whole - 12, 3.4], [whole, 3]] : [[-4, W * 1.38], [thigh - 8, W * 1.1], [thigh, W * 1.02], [thigh + 10, W * 0.98], [whole - 10, W > 7 ? W : W * 0.9], [whole, W > 7 ? W * 1.04 : W * 0.86]]);
    for (const side of [1, -1] as const) {
      const last = whole - (bare ? 8 : W > 7 ? 1 : 7), L = (t: number) => 1 + t * (last - 1);
      // the top is hidden in the coat, so it stays slim there
      tube(PART.legs, 22, 14, (t) => soft(side, L(t)), (t) => { const l = L(t), g_ = girth(l) * (0.55 + 0.45 * ease(l / 12)); return W > 7 ? g_ : g_ + (Math.min(g_, 4) - g_) * ease((l - whole + 17) / 5); }, [1, 0, 0.001], 1, last - 1, side);

      // ---- skate: shaft, foot, sole, blade
      const q = legs[side], c = Math.cos(q.out), s = Math.sin(q.out) * side, cp = Math.cos(q.pitch), sp = Math.sin(q.pitch), toe = (x0: number, up: number, out = 0): V3 => { const x = x0 * cp - up * sp; return add(q.end, [x * c - out * s, x * s + out * c, x0 * sp + up * cp]); }, up = unit(sub(q.mid, q.end)), b = child ? 1.06 : woman ? 0.93 : 1;
      tube(PART.boot, 7, 12, (t) => add(add(q.end, up, 13 - t * 13), [-1.4 * c * t, -1.4 * s * t, -5 * t * t]), (t) => (5.9 - 0.9 * Math.sin(t * 2.6)) * b * (t === 0 && bare ? 0.9 : 1), [c, s, 0.001], 0, 18);
      const top = curve([[-7, -4], [-4, -0.5], [2, -0.6], [7, -4], [12, -6.2], [15.6, -8.6]]), girt = curve([[-7, 2.4], [-4, 3.7], [2, 3.8], [9, 4.3], [13, 3.6], [15.6, 1.2]]);
      grid(PART.boot, 11, 12, (i, t) => { const x = -7.4 + (i / 10) * 23, a = t * TAU, T = top(x), end = i === 0 || i === 10 ? 0 : 1; return [toe(x, (T - 11.2) / 2 + ((T + 11.2) / 2) * Math.cos(a) * end, girt(x) * b * Math.sin(a) * end), girt(x) * Math.sin(a), 20 + x, 1]; });
      grid(PART.sole, 6, 8, (i, t) => { const x = -7.6 + (i / 5) * 23, a = t * TAU, end = i === 0 || i === 5 ? 0 : 1; return [toe(x, -11 + 1.1 * Math.cos(a) * end, (girt(x) * b + 0.3) * Math.sin(a) * end), 0, 0, 0]; });
      if (look.shoes) continue;
      grid(PART.steel, 6, 4, (i, t) => { const x = -10 + (i / 5) * 25.5, a = t * TAU + TAU / 8, end = i === 0 || i === 5 ? 0.2 : 1; return [toe(x, -15.4 + (i === 5 ? 0.8 : 0) + 1.3 * Math.cos(a) * end, 0.6 * Math.sin(a) * end), 0, 0, 0]; });
      for (const x of [-4.6, 8]) grid(PART.steel, 2, 5, (i, t) => [toe(x + 1.5 * Math.cos(t * TAU), -10.6 - i * 4.2, 1 * Math.sin(t * TAU)), 0, 0, 0]);
    }

    // ---- cloth hangs from the hips, leans toward the legs and is pushed out by them
    const down = unit(mix([-sb, 0, -cb], [0, 0, -1], 0.55)), longest = stand - 8, follow = sit ? 1 : 0.6;
    const center = (l: number): V3 => { if (l < 0) return at(stand - l); const a = Math.min(l, longest); return mix(add(at(stand), down, a), mix(soft(1, a), soft(-1, a), 0.5), follow * ease(a / (sit ? 12 : 32))); };
    /** One ring of cloth around both legs, `l` below the hips: a tight band over the legs and over its own cut. */
    const ringAt = (l: number, ahead: number, behind: number, side: number, folds: number, loose: number, sides: number) => {
      const C = center(l), T = unit(sub(center(l + 5), center(l - 5))), S0: V3 = [0, 1, 0], S1 = unit(add(S0, T, -T[1])), F0: V3 = unit([-T[2], 0, T[0]]), q = ease((l + 6) / 20), F = unit(mix(spineF, F0, q)), S = unit(mix(spineS, S1, q)), n = 32;
      const p = clamp(l, 0, whole), reach = ease((l + 8) / 8), near = [-12, -8, -4, 0, 4, 8, 12].flatMap((o) => ([1, -1] as const).map((leg) => { const at_ = clamp(p + o, 0, whole), d = sub(soft(leg, at_), C), g_ = Math.max(girth(at_), 6.2 * ease((at_ - whole + 20) / 4)) + loose, t_ = d[0] * T[0] + d[1] * T[1] + d[2] * T[2]; return [d[0] * F[0] + d[1] * F[1] + d[2] * F[2], d[0] * S[0] + d[1] * S[1] + d[2] * S[2], Math.sqrt(Math.max(0, g_ * g_ - t_ * t_))]; }));
      const support = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a); let h = Math.hypot((c > 0 ? ahead : behind) * c, side * s); for (const [f, r, g_] of near) if (g_ > 0) h = Math.max(h, reach * (f * c + r * s + g_)); return h; });
      const radius = Array.from({ length: n }, (_, i) => { let r = Infinity; for (let j = -7; j <= 7; j++) { const h = support[(i + j + n) % n] * SEC[j + 7]; if (h < r) r = h; } return r; });
      const even = radius.map((r, i) => (radius[(i + n - 1) % n] + 2 * r + radius[(i + 1) % n]) / 4);
      return Array.from({ length: sides + 1 }, (_, j): V3 => { const x = (j / sides) * n, k = Math.floor(x), a = (j / sides) * TAU, r = (even[k % n] + (even[(k + 1) % n] - even[k % n]) * (x - k)) * (1 + folds * ease(l / 34) * (Math.sin(a * 9 + look.seed) + 0.5 * Math.sin(a * 5 + look.seed * 2.3))); return add(add(C, F, r * Math.cos(a)), S, r * Math.sin(a)); });
    };
    if (w.skirt) { const low = 24, k = w.skirt.flare; const height = (i: number) => 88 - (i / 19) * (88 - low), cut = (h: number) => (B.hips * 0.92 + (k - B.hips) * ((88 - h) / (88 - low)) ** 1.1) * (h > 87.9 ? 0.8 : 1), rings = Array.from({ length: 20 }, (_, i) => { const h = height(i), side = cut(h); return ringAt(B.hipY - h, side * 0.86, side * 0.96, side, 0.035, 2, 40); }); grid(PART.skirt, 20, 40, (i, t) => [rings[i][Math.round(t * 40)], Math.sin(t * TAU) * cut(height(i)) * 1.2, height(i), Math.cos(t * TAU)]); }
    const TR = 15, LR = Math.max(5, Math.ceil((B.hipY - hem) / 4) + 3), reachDown = sit ? Math.min(B.hipY - hem, 18) : B.hipY - hem;
    const breath = K.breath * 0.25, boxy = (a: number) => { const c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.abs(c) ** 0.86, Math.sign(s) * Math.abs(s) ** 0.9]; };
    const tails = Array.from({ length: LR }, (_, i) => { const l = -8 + (i / (LR - 1)) * (reachDown + 8), h = B.hipY - l, z = sit ? ease((l + 4) / 10) : 0; return ringAt(l, front(h) * (1 - 0.3 * z), back(h) * (1 - 0.45 * z), wide(h) * (1 - 0.2 * z), w.quilt ? 0 : 0.016, w.skirt ? 4.6 : 1.4, 36); });
    grid(PART.coat, TR + LR, 36, (i, t) => {
      const a = t * TAU;
      if (i < TR) { // the trunk, straight on the spine
        const h = N + 1 - (i / TR) * (N - 7 - B.hipY), k = once(() => { const [c, s] = boxy(a); return [c, c > 0 ? front(h) : back(h), wide(h) * s]; }), c = k[0], f = k[1] + (c > 0 && h > 115 ? breath : 0), x = k[2], q = add(add(at(h), spineF, f * c), spineS, x);
        return [q, x, h, Math.cos(a)];
      }
      const h = B.hipY + 8 - ((i - TR) / (LR - 1)) * (B.hipY - hem + 8);
      return [tails[i - TR][Math.round(t * 36)], once(() => [wide(h) * boxy(a)[1]])[0], h, Math.cos(a)];
    });

    // ---- sleeves and gloves
    for (const side of [1, -1] as const) {
      const q = arms[side], r = B.arm + w.sleeve, l1 = Math.hypot(...sub(q.mid, q.root)), l2 = Math.hypot(...sub(q.end, q.mid)), L = l1 + l2, way = (l: number): V3 => (l <= l1 ? add(q.root, sub(q.mid, q.root), l / l1) : add(q.mid, sub(q.end, q.mid), (l - l1) / l2)), bent = (l: number): V3 => { const e = 4.5 * ease((Math.min(l + 4, L - l) + 3) / 9); return mix(mix(way(l - e), way(l + e), 0.5), way(l), 0.3); };
      const thick = (l: number) => (l < 0 ? r * Math.sqrt(Math.max(0, 1 - (l / (r * 1.05)) ** 2)) : r + 0.4 - (l / L) * 1.5 + (l > L - 5 ? 0.35 : 0)) * (l > L - 0.2 ? 0.8 : 1), from = -r;
      const ref: V3 = unit([0.25, side, 0.12]);
      tube(PART.sleeve, 24, 14, (t) => bent(from + t * (L - from)), (t) => thick(from + t * (L - from)), ref, from, L - from, side);
      const gk = woman ? 0.86 : 1, d = q.dir, palm = unit(cross(d, [0, 0, 1])), flat = unit(cross(palm, d)), grip = q.held ? 0.72 : 1;
      tube(PART.glove, 9, 10, (t) => add(q.end, d, (-2 + t * 15 * grip) * gk), (t) => { const k = MITT(t); return [2.5 * k * gk * (q.held ? 1.2 : 1), 3.8 * k * gk]; }, flat, 0, 15);
      const base = add(add(q.end, d, 2 * gk), flat, 2 * gk);
      tube(PART.glove, 5, 7, (t) => add(add(base, d, t * 6.4 * gk), flat, Math.sin(t * 2) * 2.6 * gk), (t) => (t > 0.98 ? 0.2 : 1.5 - t * 0.4) * gk, palm, 3, 6);
    }

    // ---- head
    const H = B.head, hc = add(at(N - 0.5), [2.2, 0, B.eye - N + 0.5]), gl = K.glance, nod = 0.05, hf: V3 = [Math.cos(gl) * Math.cos(nod), Math.sin(gl), -nod], hs: V3 = [-Math.sin(gl), Math.cos(gl), 0], hu: V3 = [nod * Math.cos(gl), 0, 1];
    const place = (fw: number, x: number, y: number): V3 => add(add(add(hc, hf, fw * H), hs, x * H), hu, y * H);
    const skin = add(hc, hu, -9 * H);
    tube(PART.neck, 5, 14, (t) => mix(at(N - 5), add(skin, hf, -0.5), t), () => B.neckW, [1, 0, 0.01], 0, 10);
    const skull = (y: number, t: number, grow: (x: number, y: number, fw: number) => number): [V3, number, number, number] => {
      const q = once(() => {
        const a = TAU * t - 0.62 * Math.sin(TAU * t), c = Math.cos(a), s = Math.sin(a), f = FRONT(y), b = BACK(y), mid = (f - b) / 2, r = (f + b) / 2, e = c > 0 ? 0.84 : 1;
        let x = SIDE(y) * Math.sign(s) * Math.abs(s) ** 0.94, fw = mid + r * Math.sign(c) * Math.abs(c) ** e;
        if (c > 0) { fw += NOSE(y) * (child ? 0.62 : woman ? 0.85 : 1) * Math.exp(-((x / 1.35) ** 2)); fw -= 0.7 * Math.exp(-(((Math.abs(x) - 3.2) / 1.9) ** 2) - ((y - 0.2) / 1.5) ** 2); }
        const k = grow(x, y, fw);
        return [fw + c * k, x + s * k, y + (y > 6 ? k * 0.6 : 0), x, fw];
      });
      return [place(q[0], q[1], q[2]), q[3], y, q[4]];
    };
    const wild = hair === 'updo' ? 1.9 : hair === 'set' ? 1.6 : 0.8;
    const covered = look.hat === 'headscarf', hatted = look.hat !== 'none';
    grid(PART.skin, 34, 52, (i, t) => { const y = -11.9 + (1 - Math.cos((i / 33) * Math.PI * 0.94 + 0.09)) * 0.5 * 24.5; return skull(Math.min(12.6, i === 33 ? 12.6 : y), t, (x, v, fw) => { const m = clamp(hairLine(hair, x, v, fw) * 0.6 + 0.15); return m * (hatted && v > 5 ? 0.3 : wild * (hair === 'updo' ? 0.7 + 0.6 * Math.exp(-(((v - 6) / 4) ** 2)) : 1)) * clamp((12.6 - v) / 0.5); }); });
    if (hair === 'short' || hair === 'braid') for (const s of [1, -1]) ball(PART.skin, place(-0.8, s * 7.2, -1.4), [1.5 * H * hf[0], 1.5 * H * hf[1], 0], [0, 0, 2.6 * H], [hs[0] * s * 1.2 * H, hs[1] * s * 1.2 * H, 0], 10, 6, 0, -50);
    const trail = K.ice * 3.6 + 1.4, waft = Math.sin(TAU * K.u) * 0.8 * K.ice;
    if (hair === 'long' && !covered) grid(PART.hair, 12, 20, (i, t) => { const v = i / 11, y = 5 - v * 27, a = t * TAU, c = Math.cos(a), s = Math.sin(a), q = Math.sin(Math.PI * clamp(0.22 + v * 0.8)) ** 0.5, end = i === 11 ? 0.1 : 1; return [place(-5.4 - v * v * trail * 2.2 - v * 1.4 + c * 4.4 * q * end, s * (7.9 + v * 0.8) * q * (end ? 1 : 0) + waft * v * v * 2, y), s * 8, y, c]; });
    if (hair === 'braid') tube(PART.hair, 22, 10, (t) => place(-8.6 - t * 1.2 - t * t * trail * 3, waft * t * 4, -4 - t * 25), (t) => (t > 0.98 ? 0.2 : (2.3 - t * 0.9) * (0.86 + 0.2 * Math.abs(Math.sin(t * 22)))), hf, 0, 27, 2);
    if (hair === 'updo') { const top = hatted ? place(-9.4, 0, 3) : place(-5.4, 0, 13.4), r = hatted ? 3.2 : 4.4; ball(PART.hair, top, [0, r, 0], [r, 0, 0], [0, 0, r * 0.8], 14, 9); }
    if (hair === 'set') grid(PART.hair, 9, 24, (i, t) => { const v = i / 8, y = 3 - v * 14.4, a = t * TAU, c = Math.cos(a), s = Math.sin(a), q = (i === 0 || i === 8 ? 0.5 : 1) * (1 + 0.06 * Math.sin(v * 15)); return [place(-3.4 + c * (c > 0 ? 4 : 7.4) * q, s * 9.2 * q, y), s * 9, y, c]; });

    // ---- hats sit on a skull that is 8.4 wide and 10 deep
    const lid = (part: Part, knots: [number, number][], rings = 16, { shift = 0, k = 1, rise = (_c: number): number => 0, fuzz = 0 } = {}) => { const r = curve(knots), y0 = knots[0][0], y1 = knots[knots.length - 1][0]; grid(part, rings, 30, (i, t) => { const p = once(() => { const u = i / (rings - 1), y = y0 + (y1 - y0) * (1 - (1 - u) ** 1.5), a = t * TAU, c = Math.cos(a), s = Math.sin(a), q = r(y) * k * (1 + fuzz * Math.sin(i * 3.7 + Math.round(t * 30) % 30 * 2.3)); return [-0.8 + shift * u + c * 10 * q, s * 8.5 * q, y + rise(c), s * 8.5, y, c]; }); return [place(p[0], p[1], p[2]), p[3], p[4], p[5]]; }); };
    /** A flat ring around the head, two-sided. */
    const brim = (part: Part, y: number, inner: number, outer: number, curl: number, deep = 1) => grid(part, 8, 36, (i, t) => { const u = i < 4 ? i / 3 : (7 - i) / 3, a = t * TAU, c = Math.cos(a), s = Math.sin(a), q = inner + (outer - inner) * u; return [place(-0.8 + c * 10 * q * deep, s * 8.5 * q, y + curl * u * u * (0.4 + s * s) + (i < 4 ? 0.45 : -0.45)), q * 8, y, i < 4 ? 1 : -1]; });
    const peak = (y: number, long: number, droop: number) => grid(PART.hat, 8, 16, (i, t) => { const u = i < 4 ? i / 3 : (7 - i) / 3, a = (t - 0.5) * 2.1, c = Math.cos(a), s = Math.sin(a), q = 0.94 + (long * u * Math.cos(a * 1.35) ** 0.7) / 10; return [place(-0.8 + c * 10 * q, s * 8.5 * Math.min(q, 1.06), y - droop * u * u + (i < 4 ? 0.4 : -0.3)), s * 8, y, i < 4 ? 1 : -1]; });
    const dome = (low: number, top: number, full = 1.02): [number, number][] => [[low, full], [low + 3, full], [low + (top - low) * 0.62, full * 0.88], [low + (top - low) * 0.86, full * 0.58], [top - 0.3, full * 0.24], [top, 0]];
    switch (look.hat) {
      case 'bobble': case 'beanie': lid(PART.hat, dome(4, look.hat === 'bobble' ? 15.6 : 16.4)); lid(PART.band, [[2.2, 0.96], [2.8, 1.09], [5, 1.12], [7.6, 1.09], [8.3, 0.98]], 8); if (look.hat === 'bobble') ball(PART.white, place(-1.2, 0, 18), [4, 0, 0], [0, 4, 0], [0, 0, 3.8], 16, 12, 0.09, 1); break;
      case 'helmet': lid(PART.hat, [[1.6, 0.98], [2, 1.12], [7, 1.12], [11, 0.94], [13.6, 0.6], [15, 0.24], [15.2, 0]], 14); break;
      case 'brimmed': lid(PART.hat, [[6.4, 0.9], [12, 0.88], [15, 0.7], [16, 0.3], [16.1, 0]], 12); brim(PART.hat, 7, 0.7, 1.86, 1.5); lid(PART.scarf, [[7.2, 0.8], [7.4, 0.93], [9.2, 0.93], [9.4, 0.8]], 4); for (const [fw, x, y, r, part] of [[3.4, -7.2, 10, 2, PART.scarf], [0.6, -8.4, 10.4, 1.8, PART.white], [1.6, -7.8, 12.4, 1.6, PART.glove]] as const) ball(part, place(fw, x, y), [r, 0, 0], [0, r, 0], [0, 0, r], 10, 7, 0.14); tube(PART.white, 9, 8, (t) => place(1 - t * 13, -7.4 + t * 4, 10.6 + Math.sin(t * 2.2) * 8), (t) => [(0.4 + 1.7 * Math.sin(Math.PI * clamp(0.1 + t * 0.88))), 0.35], [0, 0, 1], 0, 14); break;
      case 'bowler': lid(PART.hat, [[5.6, 0.98], [10, 0.98], [13.6, 0.82], [16.2, 0.46], [17, 0.16], [17.1, 0]], 14); brim(PART.hat, 6, 0.8, 1.3, 1.9); lid(PART.sole, [[6.4, 0.9], [6.6, 1.01], [8.6, 1.01], [8.8, 0.9]], 4); break;
      case 'fedora': lid(PART.hat, [[5.6, 0.98], [11, 0.94], [15, 0.76], [16.4, 0.5], [15.2, 0.2], [14.6, 0]].map(([y, q], i) => [i > 3 ? 16.4 + (i - 3) * 0.1 : y, q]) as [number, number][], 14); brim(PART.hat, 6, 0.8, 1.44, 0.5); lid(PART.sole, [[6.4, 0.9], [6.6, 1.01], [9.4, 1], [9.6, 0.9]], 4); break;
      case 'flatcap': lid(PART.hat, [[4, 0.96], [4.6, 1.08], [8, 1.14], [11, 1], [13, 0.6], [13.6, 0.2], [13.7, 0]], 13, { shift: 1.2, rise: (c) => -0.7 * c }); peak(4.6, 4.4, 1.4); break;
      case 'cap': lid(PART.hat, dome(4.2, 15)); peak(5, 7, 1.6); break;
      case 'pillbox': lid(PART.hat, [[8.4, 0.74], [8.6, 0.8], [13.4, 0.78], [14, 0.66], [14.2, 0]], 10); break;
      case 'headscarf': grid(PART.cowl, 22, 40, (i, t) => { const y = i === 21 ? 12.6 : -11 + (i / 21) * 23.4; return skull(y, t, () => 1.7); }); break;
      default:
    }

    // ---- collar and scarf
    const throat = (h: number): V3 => (h < N - 5 ? at(h) : mix(at(N - 5), add(skin, hf, -0.5), (h - N + 5) / Math.max(4, B.eye - 9 * H - N + 5)));
    const ring = (part: Part, h: number, r: number, thin: [number, number], drop: number, fuzz = 0) => grid(part, 11, 30, (i, t) => { const m = (i / 10) * TAU, a = t * TAU, q = r + Math.cos(m) * thin[0] * (1 + fuzz * Math.sin(i * 2.9 + Math.round(t * 30) % 30 * 3.1)); return [add(add(throat(h - drop * Math.max(0, Math.cos(a)) + Math.sin(m) * thin[1]), spineF, q * Math.cos(a) * 0.96), spineS, q * Math.sin(a)), a * 7, h + Math.sin(m) * thin[1], Math.cos(m)]; });
    const nw = B.neckW;
    if (w.scarf !== 'none' && w.scarf !== 'shawl') {
      const fat = w.scarf === 'wrap' ? 1 : 0.6;
      ring(PART.scarf, N + 0.6, nw + 2.2, [2.6 * fat + 1.2, 3.8 * fat + 1.4], 1.4);
      if (w.scarf !== 'tucked' && !sit) { const L0 = at(N - 3, -9, -4), fly = K.fly; tube(PART.scarf, 9, 10, (t) => add(L0, [-13 * fly * t * 1.1 - 1.4, -2 * t + Math.sin(TAU * phase * 41 + t * 3) * t * 1.2, -(27 - 12 * fly) * t - Math.sin(t * 3) * 1]), (t) => [t > 0.99 ? 3.2 : 3.4, 0.8], [1, 0, 0.2], 0, 27, 2); }
    }
    if (w.collar === 'fur') ring(PART.fur, N - 4.4, nw + 5.4, [3.6, 3.4], 5, 0.12);
    else grid(PART.coat, 6, 30, (i, t) => { const up = w.collar === 'stand', u = i < 3 ? i / 2 : (5 - i) / 2, a = t * TAU, c = Math.cos(a), gap = c > 0.82 && !up ? (c - 0.82) * 24 : 0, r = up ? nw + 3 - u * 0.6 : nw + 2.2 + u * 4.4, h = up ? N - 4 + u * 8.4 : N + 2.6 - u * (6 + Math.max(0, c) * 4) - gap; return [add(add(throat(h), spineF, r * c * 0.98 + (i < 3 ? 0.5 : -0.4) * c), spineS, r * Math.sin(a) + (i < 3 ? 0.5 : -0.4) * Math.sin(a)), 60 + a * 6, h, i < 3 ? 1 : -1]; });

    finish();
    if (!built) {
      geometry.setIndex(index);
      for (const pass of [0, 1]) geometry.addGroup(0, index.length, pass);
      geometry.setAttribute('position', new BufferAttribute(pos, 3));
      geometry.setAttribute('normal', new BufferAttribute(nor, 3));
      geometry.setAttribute('info', new BufferAttribute(info, 4));
      built = true;
    }
    for (const name of ['position', 'normal']) geometry.getAttribute(name).needsUpdate = true;
  }
  const geometry = new BufferGeometry();
  return { geometry, update };
}
