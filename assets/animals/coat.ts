/**
 * Paints animals with the brush of the painted people. A leg is four pieces that bend against each other; the top of each piece
 * melts into the one above, so a joint shows neither a gap nor an edge at any angle, ink outlines included.
 * Storybook figures get the same animal in flat tones.
 */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import type { Vec } from '../../engine/gait.ts';
import { between, clipped, d, g, path, rig } from '../kit.ts';
import { brush, smooth, type Brush, type Paint, type Pt } from '../people/brush.ts';

/** Share of the way down a bone, then half its width toward the back and toward the front of the animal. */
export type Row = readonly [at: number, back: number, front: number];
export type Coat = Brush & ReturnType<typeof extras>;

/** Flat tones instead of brush strokes, for storybook figures. */
function flat(t: StyleTokens, b: Brush): Brush {
  let n = 0;
  const form = (pts: readonly Pt[], { tone, over = '', size = 2 }: Paint) => {
    const body = smooth(pts), lift = Math.min(3.2, size * 1.5);
    return path(body, tone.base) + clipped(`s${n++}`, path(body, tone.base), path(body, tone.shade, { stroke: 'none' }) + path(body, tone.base, { stroke: 'none', transform: `translate(${d`${-lift} ${-lift}`})` }) + over);
  };
  return { ...b, form, soft: () => '', crease: (pts, w, tone) => b.sweep(pts, w * 0.8, tone.shade), strands: (guides, count, w, tone) => guides.slice(1, -1).map((q) => b.sweep(q, w * 0.9, tone.shade)).join('') };
}

function extras(t: StyleTokens, b: Brush) {
  let masks = 0, defs = '';
  const painted = t.people === 'painted';

  /** Outline of a tapering piece between two joints, round at both ends. */
  function bone(a: Vec, z: Vec, rows: readonly Row[], caps: [number, number] = [1, 1]): Pt[] {
    const len = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1, u = [(z[0] - a[0]) / len, (z[1] - a[1]) / len], n = [-u[1], u[0]];
    const at = (q: number, side: number): Pt => [a[0] + u[0] * q * len + n[0] * side, a[1] + u[1] * q * len + n[1] * side];
    const first = rows[0], last = rows[rows.length - 1], top = ((first[1] + first[2]) / 2) * caps[0] / len, end = ((last[1] + last[2]) / 2) * caps[1] / len;
    return [at(first[0] - top, (first[2] - first[1]) / 2), at(first[0] - top * 0.7, first[2] * 0.72), ...rows.map(([q, , f]) => at(q, f)), at(last[0] + end * 0.7, last[2] * 0.72), at(last[0] + end, (last[2] - last[1]) / 2), at(last[0] + end * 0.7, -last[1] * 0.72), ...[...rows].reverse().map(([q, k]) => at(q, -k)), at(first[0] - top * 0.7, -first[1] * 0.72)];
  }

  /** Keeps `body` only inside the shape, with a soft edge. */
  function melt(pts: readonly Pt[], blur: 1 | 2 | 3 | 4, body: string): string {
    const id = `§m${masks++}`;
    defs += `<mask id="${id}" mask-type="alpha" maskUnits="userSpaceOnUse" x="-600" y="-600" width="1200" height="700">${path(smooth(pts), t.color.ink, { filter: `url(#§b${blur})`, stroke: 'none' })}</mask>`;
    return g(body, { mask: `url(#${id})` });
  }
  /** Melts the top of a piece that hangs from joint `a` toward `z`. `from` is where it starts, in cm below the joint. */
  function hung(a: Vec, z: Vec, from: number, blur: 1 | 2 | 3 | 4, body: string): string {
    const len = Math.hypot(z[0] - a[0], z[1] - a[1]) || 1, u = [(z[0] - a[0]) / len, (z[1] - a[1]) / len], n = [-u[1], u[0]], W = 60;
    const at = (q: number, side: number): Pt => [a[0] + u[0] * q + n[0] * side, a[1] + u[1] * q + n[1] * side, 1];
    return melt([at(from, -W), at(from, W), at(len + 80, W), at(len + 80, -W)], blur, body);
  }

  /** Tufts along an edge. They start inside the form and end outside, `out` degrees away from the edge's direction. */
  function tufts(edge: readonly Pt[], count: number, long: number, w: number, color: string, { out = 35, side = 1, opacity }: { out?: number; side?: 1 | -1; opacity?: number } = {}): string {
    let marks = '';
    const a = (out * Math.PI * side) / 180;
    for (let i = 0; i < count; i++) {
      const at = Math.min(edge.length - 1.001, ((i + between(b.r, 0.1, 0.9)) / count) * (edge.length - 1)), k = Math.floor(at), f = at - k, p = edge[k], q = edge[k + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], s = long * between(b.r, 0.7, 1.15);
      const v = [u[0] * Math.cos(a) - u[1] * Math.sin(a), u[0] * Math.sin(a) + u[1] * Math.cos(a)];
      marks += b.dab(p[0] + (q[0] - p[0]) * f - v[0] * s * 0.35, p[1] + (q[1] - p[1]) * f - v[1] * s * 0.35, v[0] * s, v[1] * s, w * between(b.r, 0.7, 1.1), between(b.r, -0.6, 0.6));
    }
    return b.layer(marks, color, opacity);
  }

  /** A patch of another color. Soft-edged, or cut out of paper for storybook figures. */
  const stain = (pts: readonly Pt[], color: string, blur: 1 | 2 | 3) => (painted ? b.soft(smooth(pts), color, blur) : path(smooth(pts), color, { stroke: 'none' }));

  /** Curls, for a poodle. */
  function curls(pts: readonly Pt[], size: number, tone: Tone, lift = 0): string {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    let light = '', dark = '';
    for (let y = y0; y < y1; y += size * 0.9) for (let x = x0; x < x1; x += size) {
      const cx = x + between(b.r, -0.3, 0.3) * size, cy = y + between(b.r, -0.3, 0.3) * size, r = size * between(b.r, 0.34, 0.5), value = (cy - y0) / (y1 - y0) - (cx - x0) / (x1 - x0) * 0.8 + lift + between(b.r, -0.3, 0.3);
      const arc = d`M${cx - r} ${-cy}a${r} ${r} 0 1 1 ${r * 1.5} ${r * 0.7}a${r * 0.7} ${r * 0.7} 0 1 0 ${-r * 1.5} ${-r * 0.7}Z`;
      if (value > 0.25) light += arc; else if (value < -0.05) dark += arc;
    }
    return b.layer(light, tone.light, t.shading.opacity.glow) + b.layer(dark, tone.shade, t.shading.opacity.glow);
  }

  return { bone, melt, hung, tufts, curls, stain, painted, masks: () => defs };
}

export function coatBrush(t: StyleTokens, seed: number): Coat {
  const own = brush(t, seed), b = t.people === 'painted' ? own : flat(t, own);
  return { ...b, ...extras(t, b) };
}

/** Joints of one leg from the body down to the tip of the toe, in [x, height]. */
export type Joints = readonly [Vec, Vec, Vec, Vec, Vec];
export const moved = (j: Joints, dx: number, dy: number): Joints => j.map(([x, y]) => [x + dx, y + dy]) as unknown as Joints;
/** Puts a leg together: each piece hangs from the one above and is painted over it. */
export function legRig(prefix: string, name: string, j: Joints, art: readonly [string, string, string, string]): string {
  return [3, 2, 1, 0].reduce((inner, i) => rig(`${prefix}-${name}${i + 1}`, [j[i][0], -j[i][1]], art[i] + inner), rig(`${prefix}-${name}5`, [j[4][0], -j[4][1]], ''));
}
