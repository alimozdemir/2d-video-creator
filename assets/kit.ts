/** Drawing helpers shared by all styles. No colors live here; callers pass tokens. */
import { ropeThrough } from '../engine/rope.ts';
import type { Tone } from '../styles/schema.ts';

type Attrs = Record<string, string | number | undefined>;
export type Rnd = () => number;

/** Seeded RNG (mulberry32). The only source of variation an asset may use. */
export function rng(seed: number): Rnd {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const between = (r: Rnd, a: number, b: number) => a + r() * (b - a);
export const pick = <T>(r: Rnd, list: readonly T[]): T => list[Math.floor(r() * list.length)];
export const times = (count: number, f: (i: number) => string) =>
  Array.from({ length: Math.max(0, Math.round(count)) }, (_, i) => f(i)).join('');

const num = (v: string | number) => (typeof v === 'number' ? String(Math.round(v * 100) / 100) : v);
export const el = (tag: string, attrs: Attrs, body = '') =>
  `<${tag}${Object.entries(attrs).filter(([, v]) => v !== undefined).map(([k, v]) => ` ${k}="${num(v!)}"`).join('')}${body ? `>${body}</${tag}>` : '/>'}`;

/** Builds path data from numbers and commands, rounding to 0.1 mm. */
export const d = (s: TemplateStringsArray, ...v: (number | string)[]) =>
  s.reduce((out, part, i) => out + part + (i < v.length ? num(v[i]) : ''), '');

export const rect = (x: number, y: number, width: number, height: number, fill: string, rx = 0, a: Attrs = {}) =>
  el('rect', { x, y, width, height, rx: rx || undefined, fill, ...a });
export const circle = (cx: number, cy: number, r: number, fill: string, a: Attrs = {}) => el('circle', { cx, cy, r, fill, ...a });
export const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, a: Attrs = {}) =>
  el('ellipse', { cx, cy, rx, ry, fill, ...a });
export const path = (data: string, fill: string, a: Attrs = {}) => el('path', { d: data, fill, ...a });
export const line = (data: string, stroke: string, width: number, a: Attrs = {}) =>
  el('path', { d: data, fill: 'none', stroke, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...a });
export const g = (body: string, a: Attrs = {}) => el('g', a, body);
export const move = (x: number, y: number, body: string, scale = 1) =>
  g(body, { transform: `translate(${num(x)} ${num(y)})${scale === 1 ? '' : ` scale(${num(scale)})`}` });

/** A part the engine can animate. Pivot is in asset units. */
export const rig = (name: string, [px, py]: [number, number], body: string, parent?: string, extra: Attrs = {}) =>
  g(body, { 'data-rig': name, 'data-pivot': `${num(px)},${num(py)}`, 'data-parent': parent, ...extra });

/**
 * A leash, rein or strap between parts. It is drawn where it hangs at rest; the engine draws it anew in each frame so that it stays
 * fastened to the pivots of the parts in `via`. `slack` is the extra length of each stretch, `ground` the height it cannot sink below.
 */
export const tie = (via: readonly string[], slack: readonly number[], width: number, color: string, at: readonly (readonly [number, number])[], ground = -1000) =>
  g(line(ropeThrough(at as [number, number][], at as [number, number][], slack, ground).map(([x, y], i) => d`${i ? 'L' : 'M'}${x} ${-y}`).join(''), color, width), { 'data-tie': via.join(','), 'data-slack': slack.join(','), 'data-ground': ground });

/**
 * Marks a rig part as a page that turns around `spine`. The free edge moves `from` → `over` → `to`.
 * All are vectors from the pivot, in asset units.
 */
export const hinge = (spine: [number, number], from: [number, number], over: [number, number], to: [number, number]): Attrs =>
  ({ 'data-hinge': [spine, from, over, to].flat().map(num).join(',') });

/** Wraps an asset: origin at bottom-center, y up is negative. `§` in ids becomes a content hash. */
export function svg(w: number, h: number, body: string, defs = ''): string {
  let hash = 5381;
  for (const c of defs + body) hash = (Math.imul(hash, 33) ^ c.charCodeAt(0)) >>> 0;
  const inner = (defs ? `<defs>${defs}</defs>` : '') + body;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${num(-w / 2)} ${num(-h)} ${num(w)} ${num(h)}" width="${num(w)}" height="${num(h)}">${inner.replaceAll('§', `i${hash.toString(36)}-`)}</svg>`;
}

/** Overlapping shapes that should read as one form: one outline around all, no shading per piece. Must not contain groups. */
export const merged = (body: string) => g(body, { 'data-merge': 1 });

/** Scales a part around the point (0, y). */
export const scaleAbout = (body: string, y: number, k: number) =>
  Math.abs(k - 1) < 1e-6 || !body ? body : g(body, { transform: `translate(0 ${num(y * (1 - k))}) scale(${num(k)})` });

/** Clips `body` to `shape` (an element string). */
export const clipped = (id: string, shape: string, body: string) =>
  `<clipPath id="§${id}">${shape}</clipPath>` + g(body, { 'clip-path': `url(#§${id})` });

/** Snow lying on a horizontal edge that starts at (x, y). Sags irregularly over it. */
export function snowCap(x: number, y: number, w: number, depth: number, snow: Tone, r: Rnd): string {
  const bumps = Math.max(2, Math.round(w / (depth * 2.6)));
  const step = w / bumps;
  const drips = Array.from({ length: bumps }, () => between(r, 0.15, 1) * depth);
  const shape = (drop: number, top: number) => {
    let p = d`M${x - depth * 0.2} ${y}Q${x} ${y - top} ${x + depth} ${y - top}`;
    p += d`Q${x + w * 0.5} ${y - top * 1.25} ${x + w - depth} ${y - top}Q${x + w} ${y - top} ${x + w + depth * 0.2} ${y}`;
    for (let i = bumps - 1; i >= 0; i--) p += d`Q${x + step * (i + 0.5)} ${y + drips[i] * 1.4 + drop} ${x + step * i - (i ? 0 : depth * 0.2)} ${y}`;
    return p + 'Z';
  };
  return path(shape(depth * 0.5, depth), snow.shade) + path(shape(0, depth), snow.light);
}

export const icicles = (x: number, y: number, w: number, max: number, fill: string, r: Rnd) =>
  times(w / 9, (i) => {
    const px = x + 4 + i * 9 + between(r, -2, 2);
    return r() < 0.35 ? '' : path(d`M${px - 1.8} ${y}h3.6l-1.8 ${between(r, 0.3, 1) * max}Z`, fill);
  });

/** Points along a hanging line between two ends. */
export const hang = (x1: number, y1: number, x2: number, y2: number, sag: number, count: number): [number, number][] =>
  Array.from({ length: count }, (_, i) => {
    const u = (i + 0.5) / count;
    return [x1 + (x2 - x1) * u, y1 + (y2 - y1) * u + sag * 4 * u * (1 - u)];
  });
export const hangLine = (x1: number, y1: number, x2: number, y2: number, sag: number) =>
  d`M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + sag * 2} ${x2} ${y2}`;

export const star = (cx: number, cy: number, outer: number, inner: number, points: number) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const a = (Math.PI * i) / points - Math.PI / 2;
    const q = i % 2 ? inner : outer;
    return d`${i ? 'L' : 'M'}${cx + q * Math.cos(a)} ${cy + q * Math.sin(a)}`;
  }).join('') + 'Z';

/** Stroke letters on a 4×6 grid, so signs never depend on installed fonts. */
const GLYPHS: Record<string, string> = {
  A: '0,6 2,0 4,6|1,4 3,4', B: '0,3 3,3 4,4 4,5 3,6 0,6 0,0 3,0 4,1 4,2 3,3', D: '0,0 2,0 4,2 4,4 2,6 0,6 0,0',
  C: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5',
  F: '4,0 0,0 0,6|0,3 3,3', Q: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0|2.6,4.6 4.2,6.4', W: '0,0 1,6 2,2 3,6 4,0', X: '0,0 4,6|4,0 0,6', Y: '0,0 2,3 4,0|2,3 2,6', Z: '0,0 4,0 0,6 4,6',
  E: '4,0 0,0 0,6 4,6|0,3 3,3', G: '4,1 3,0 1,0 0,1 0,5 1,6 3,6 4,5 4,3 2,3', H: '0,0 0,6|4,0 4,6|0,3 4,3', I: '2,0 2,6',
  J: '4,0 4,5 3,6 1,6 0,5', K: '0,0 0,6|4,0 0,3 4,6', L: '0,0 0,6 4,6', M: '0,6 0,0 2,3 4,0 4,6', N: '0,6 0,0 4,6 4,0',
  O: '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0', P: '0,6 0,0 3,0 4,1 4,2 3,3 0,3', R: '0,6 0,0 3,0 4,1 4,2 3,3 0,3|2,3 4,6',
  S: '4,1 3,0 1,0 0,1 0,2 1,3 3,3 4,4 4,5 3,6 1,6 0,5', T: '0,0 4,0|2,0 2,6', U: '0,0 0,5 1,6 3,6 4,5 4,0', V: '0,0 2,6 4,0',
};
GLYPHS['Ö'] = GLYPHS.O + '|1,-1.6 1,-1.5|3,-1.6 3,-1.5';
GLYPHS['Ä'] = GLYPHS.A + '|0.8,-1.6 0.8,-1.5|3.2,-1.6 3.2,-1.5';

GLYPHS['Å'] = GLYPHS.A + '|1.5,-1.9 2,-2.4 2.5,-1.9 2,-1.4 1.5,-1.9';
export const signLetters = Object.keys(GLYPHS).join('');

/** Centered lettering with its top at y. */
export function lettering(text: string, cx: number, y: number, height: number, color: string): string {
  const u = height / 6;
  const x0 = cx - (text.length * 5.6 - 1.6) * u * 0.5;
  const data = [...text].map((c, i) => (GLYPHS[c] ?? '').split('|').filter(Boolean).map((seg) =>
    'M' + seg.split(' ').map((p) => p.split(',').map(Number)).map(([px, py]) => d`${x0 + (i * 5.6 + px) * u} ${y + py * u}`).join('L')).join('')).join('');
  // marked, so a painted art can leave names out of the picture the model repaints (engine/paint.ts)
  return line(data, color, u * 1.15, { 'data-lettering': 'true' });
}
