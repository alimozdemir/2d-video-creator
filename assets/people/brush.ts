/**
 * Paints forms with brush strokes instead of flat tones. A form is filled with its base tone, then covered with
 * strokes whose tone depends on how the surface turns to the light (upper left). All strokes of one tone share one
 * path, so a figure stays a light SVG. Coordinates here are [x, height above the ground], in cm.
 */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { between, clipped, d, el, path, rng } from '../kit.ts';

/** The third value marks a sharp corner. */
export type Pt = readonly [number, number, 1?];
export interface Paint {
  tone: Tone;
  /** Direction of the form in degrees: 0 hangs straight down, 90 points right. Folds and strokes follow it. */
  lie?: number;
  /** Width of a stroke. */
  size?: number;
  /** Length of a stroke against its width. */
  long?: number;
  /** How deep the folds are, 0 for skin or leather. */
  folds?: number;
  /** Where the folds are: 1 = same everywhere, above 1 = toward the end of the form. */
  grow?: number;
  /** Moves the whole form toward the light (+) or into the shade (-). */
  lift?: number;
  /** Cool light from the sky on the edge away from the light. */
  rim?: boolean;
  /** Quiets the color, for large pieces of clothing. */
  glaze?: boolean;
  /** Warm light on the brightest strokes. */
  warm?: boolean;
  /** Painted on the form after the strokes, cut off at its edge. */
  over?: string;
}

const flip = ([x, y]: Pt) => [x, -y] as const;
const TAU = Math.PI * 2;

/** Smooth curves through the points (Catmull-Rom), as bezier segments. */
function segments(pts: readonly Pt[], closed: boolean) {
  const n = pts.length, at = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const slope = (i: number): [number, number] => { if (at(i)[2]) return [0, 0]; const a = at(i - 1), b = at(i + 1); return [(b[0] - a[0]) / 6, (b[1] - a[1]) / 6]; };
  return Array.from({ length: closed ? n : n - 1 }, (_, i) => { const a = at(i), b = at(i + 1), p = slope(i), q = slope(i + 1); return [a, [a[0] + p[0], a[1] + p[1]], [b[0] - q[0], b[1] - q[1]], b] as [Pt, Pt, Pt, Pt]; });
}
export function smooth(pts: readonly Pt[], closed = true): string {
  const [x, y] = flip(pts[0]);
  return d`M${x} ${y}` + segments(pts, closed).map(([, a, b, c]) => d`C${a[0]} ${-a[1]} ${b[0]} ${-b[1]} ${c[0]} ${-c[1]}`).join('') + (closed ? 'Z' : '');
}

/** Both sides of something symmetric, given from top to bottom for the right side. */
export const mirrored = (right: readonly Pt[], skew = 0): Pt[] => [...right.map(([x, y, c]) => [x + skew * (y - 100) * 0.01, y, c] as Pt), ...[...right].reverse().filter(([x]) => Math.abs(x) > 1e-6).map(([x, y, c]) => [-x + skew * (y - 100) * 0.01, y, c] as Pt)];

/** A limb between two joints, round at both ends, with a belly. */
export function tube(a: Pt, b: Pt, ra: number, rb: number, belly = 0): Pt[] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], n = [-u[1], u[0]];
  const p = (q: number, side: number, r: number): Pt => [a[0] + u[0] * q + n[0] * side * r, a[1] + u[1] * q + n[1] * side * r];
  const mid = (ra + rb) / 2 + belly;
  return [p(-ra, 0, 0), p(-ra * 0.7, 1, ra * 0.72), p(0, 1, ra), p(len / 2, 1, mid), p(len, 1, rb), p(len + rb * 0.7, 1, rb * 0.72), p(len + rb, 0, 0), p(len + rb * 0.7, -1, rb * 0.72), p(len, -1, rb), p(len / 2, -1, mid), p(0, -1, ra), p(-ra * 0.7, -1, ra * 0.72)];
}

export function brush(t: StyleTokens, seed: number) {
  const r = rng(seed * 31 + 7), o = t.shading.opacity, m = t.material;
  let forms = 0;

  /** One mark of the brush: set down full, lifted to a point. */
  const dab = (x: number, y: number, dx: number, dy: number, w: number, bend = 0) => {
    const len = Math.hypot(dx, dy) || 1, nx = (-dy / len) * w, ny = (dx / len) * w, mx = x + dx * 0.45 + nx * bend, my = y + dy * 0.45 + ny * bend;
    return d`M${x - nx * 0.3} ${-(y - ny * 0.3)}Q${mx - nx} ${-(my - ny)} ${x + dx} ${-(y + dy)}Q${mx + nx} ${-(my + ny)} ${x + nx * 0.3} ${-(y + ny * 0.3)}Z`;
  };
  /** A layer of strokes in one color. `stroke: none` keeps ink outlines off them. */
  const layer = (data: string, color: string, opacity?: number) => (data ? path(data, color, opacity === undefined ? { stroke: 'none' } : { opacity }) : '');

  function form(pts: readonly Pt[], p: Paint): string {
    const { tone, lie = 0, size = 2.4, long = 3.6, folds = 0.2, grow = 1, lift = 0, rim = true, glaze = false, warm = false, over = '' } = p, a = (lie * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), id = forms++;
    // own axes: v runs along the form, u across it, to the right for a hanging form
    const uv = ([x, y]: Pt): [number, number] => [x * c + y * s, x * s - y * c], xy = (u: number, v: number): Pt => [u * c + v * s, u * s - v * c];
    const flat: [number, number][] = segments(pts, true).flatMap(([A, B, C, D]) => Array.from({ length: 5 }, (_, i) => { const q = i / 5, w = 1 - q, f = (k: 0 | 1) => w * w * w * A[k] + 3 * w * w * q * B[k] + 3 * w * q * q * C[k] + q * q * q * D[k]; return uv([f(0), f(1)]); }));
    const top = Math.min(...flat.map((q) => q[1])), bottom = Math.max(...flat.map((q) => q[1])), len = size * long;
    const span = (v: number): [number, number] => {
      v = Math.min(bottom - 0.2, Math.max(top + 0.2, v));
      let lo = Infinity, hi = -Infinity;
      flat.forEach(([u0, v0], i) => { const [u1, v1] = flat[(i + 1) % flat.length]; if ((v0 <= v) !== (v1 <= v)) { const u = u0 + ((v - v0) / (v1 - v0)) * (u1 - u0); lo = Math.min(lo, u); hi = Math.max(hi, u); } });
      return lo < hi ? [lo, hi] : [0, 0];
    };
    const on = (q: number, v: number): Pt => { const [lo, hi] = span(v); return xy((lo + hi) / 2 + (q * (hi - lo)) / 2, v); };

    // ---- underpainting: the form turns from light to shade, across the direction it lies in
    const [lo, hi] = span(top * 0.45 + bottom * 0.55), left = c >= 0 ? [lo, hi] : [hi, lo], g0 = xy(left[0], (top + bottom) / 2), g1 = xy(left[1], (top + bottom) / 2);
    // a form that lies flat is lit from above instead of from the left
    const [A, B] = Math.abs(s) > 0.8 && g0[1] < g1[1] ? [g1, g0] : [g0, g1], stop = (at: number, color: string) => el('stop', { offset: Math.round(Math.min(1, Math.max(0, at)) * 100) / 100, 'stop-color': color });
    const turned = el('linearGradient', { id: `§g${id}`, gradientUnits: 'userSpaceOnUse', x1: A[0], y1: -A[1], x2: B[0], y2: -B[1] }, stop(0, tone.base) + stop(0.2 + lift * 0.3, tone.light) + stop(0.46 + lift * 0.7, tone.base) + stop(0.8 + lift * 0.8, tone.shade) + stop(1, tone.shade));

    // ---- brush strokes, loose and broken, strongest where the tone changes
    const waves = [between(r, 0, TAU), between(r, 0, TAU), between(r, 0, TAU)], bins = { deep: '', dark: '', pale: '', light: '', rim: '', mid: '' };
    const wave = (q: number, along: number) => (Math.sin(q * 4.2 + waves[0] + along * 2.6) + 0.6 * Math.sin(q * 7.5 + waves[1] - along * 4) + 0.5 * Math.sin(along * 8 + q * 3 + waves[2])) * folds * (grow > 1 ? 0.35 + 0.65 * along ** (grow - 1) : 1);
    for (let v = top - len * 0.3; v < bottom; v += len * 0.5) {
      const [l, h] = span(v + len * 0.45), half = (h - l) / 2, count = Math.max(1, Math.round((half * 2) / (size * 0.95)));
      for (let i = 0; i < count; i++) {
        const q = (2 * (i + between(r, 0, 1))) / count - 1, along = (v - top) / (bottom - top), v0 = v + between(r, -0.3, 0.3) * len, nz = Math.sqrt(Math.max(0, 1 - q * q));
        const value = -0.62 * q * c + 0.34 * q * s + 0.72 * nz + wave(q, along) + lift + between(r, -0.22, 0.22), p0 = on(q, v0), p1 = on(q + between(r, -0.2, 0.2) * (0.4 + folds), v0 + len * between(r, 0.6, 1.2));
        const mark = dab(p0[0], p0[1], p1[0] - p0[0], p1[1] - p0[1], size * between(r, 0.4, 0.75), between(r, -0.7, 0.7));
        if (value > 1.06) bins.light += mark; else if (value > 0.84) bins.pale += mark; else if (value < -0.1) bins.deep += mark; else if (value < 0.28) bins.dark += mark; else if (r() < 0.3) bins.mid += mark;
        if (rim && q * c > 0.84) bins.rim += mark;
      }
    }
    const body = smooth(pts);
    return path(body, tone.base) + `<defs>${turned}</defs>` + clipped(`f${id}`, path(body, tone.base), path(body, `url(#§g${id})`, { stroke: 'none' }) + layer(bins.mid, tone.base, o.glow) + layer(bins.dark, tone.shade, o.glow) + layer(bins.deep, tone.shade) + layer(bins.deep, t.color.ink, o.faint) + layer(bins.pale, tone.light, o.shadow) + layer(bins.light, tone.light, o.glow) + (warm ? layer(bins.light, t.color.glow, o.faint) : '') + (glaze ? path(body, m.granite.base, { opacity: o.faint }) : '') + over + layer(bins.rim, t.color.glass, o.faint));
  }

  /** Something soft-edged: a shadow, a blush, the swell of a fold. `blur` is about the width of its edge. */
  const soft = (data: string, color: string, blur: 1 | 2 | 3, opacity?: number) => path(data, color, { filter: `url(#§b${blur})`, stroke: 'none', opacity });

  /** A line of the brush that swells and tapers, through the points. */
  function trace(pts: readonly Pt[], w: number): string {
    const line = segments(pts, false).flatMap(([A, B, C, D], i, all) => Array.from({ length: i === all.length - 1 ? 7 : 6 }, (_, j) => { const q = j / 6, k = 1 - q, f = (e: 0 | 1) => k * k * k * A[e] + 3 * k * k * q * B[e] + 3 * k * q * q * C[e] + q * q * q * D[e]; return [f(0), f(1)]; }));
    const n = line.length, side = (k: number) => line.map(([x, y], i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = (w / 2) * Math.sin(Math.PI * Math.min(1, 0.12 + (0.88 * i) / (n - 1))) ** 0.7 * k; return [x - ((b[1] - a[1]) / l) * h, y + ((b[0] - a[0]) / l) * h]; });
    return [...side(1), ...side(-1).reverse()].map(([x, y], i) => d`${i ? 'L' : 'M'}${x} ${-y}`).join('') + 'Z';
  }
  const poly = (pts: readonly Pt[]) => pts.map(([x, y], i) => d`${i ? 'L' : 'M'}${x} ${-y}`).join('') + 'Z';
  const sweep = (pts: readonly Pt[], w: number, color: string, opacity?: number) => layer(trace(pts, w), color, opacity);

  /** A fold in cloth: a soft valley, a lit ridge on its left, and a crisp line where it is deepest. */
  const crease = (pts: readonly Pt[], w: number, tone: Tone) => {
    const shape = (dx: number, k: number) => trace(pts.map(([x, y]) => [x + dx * w, y] as Pt), w * k);
    return soft(shape(-1.4, 2), tone.light, 1, o.shadow) + soft(shape(0.6, 2.4), tone.shade, 1, o.glow) + sweep(pts, w * 0.7, tone.shade, o.glow) + sweep(pts, w * 0.4, t.color.ink, o.shadow);
  };

  /** Strokes that follow given lines, for hair and fur. `lines` are guides, strokes are laid between neighbors. */
  function strands(guides: readonly (readonly Pt[])[], count: number, w: number, tone: Tone): string {
    let dark = '', light = '', deep = '';
    for (let i = 0; i < count; i++) {
      const g = between(r, 0, guides.length - 1.001), k = Math.floor(g), f = g - k, A = guides[k], B = guides[k + 1], n = Math.min(A.length, B.length), from = between(r, 0, n - 1.4), j = Math.floor(from), q = from - j;
      const P = (m: number, e: 0 | 1) => A[Math.min(n - 1, m)][e] * (1 - f) + B[Math.min(n - 1, m)][e] * f, p = [P(j, 0) * (1 - q) + P(j + 1, 0) * q, P(j, 1) * (1 - q) + P(j + 1, 1) * q], z = [P(j + 1, 0) * (1 - q) + P(j + 2, 0) * q, P(j + 1, 1) * (1 - q) + P(j + 2, 1) * q];
      const mark = dab(p[0], p[1], (z[0] - p[0]) * 0.9, (z[1] - p[1]) * 0.9, w * between(r, 0.4, 0.8), between(r, -0.8, 0.8)), shade = f + k + between(r, -0.9, 0.9);
      if (shade < (guides.length - 1) * 0.42) light += mark; else if (shade > (guides.length - 1) * 0.72) deep += mark; else dark += mark;
    }
    return layer(dark, tone.shade, o.glow) + layer(deep, tone.shade) + layer(light, tone.light, o.glow);
  }

  /** Goes into the `defs` of the finished SVG. */
  const defs = [0.5, 1.1, 2.4, 5].map((v, i) => el('filter', { id: `§b${i + 1}`, x: '-70%', y: '-70%', width: '240%', height: '240%' }, el('feGaussianBlur', { stdDeviation: v }))).join('');
  /** A flat band of cloth in the same quiet color as the coat under it. */
  const band = (pts: readonly Pt[], w: number, color: string) => sweep(pts, w, color) + sweep(pts, w, m.granite.base, o.faint);
  return { form, poly, trace, sweep, band, soft, crease, strands, dab, layer, r, defs };
}
export type Brush = ReturnType<typeof brush>;
