import type { StyleTokens } from '../../../styles/schema.ts';
import { between, circle, d, ellipse, line, path, rect, rig, rng, svg } from '../../kit.ts';
import { bulbColor } from '../../eras/street.ts';

/** Bare city tree wrapped in strings of warm lights, with snow on its branches. */
export interface LightTreeParams { height: number; seed: number }
export const defaults: LightTreeParams = { height: 460, seed: 1 };

export function lightTreeArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;

  function lightTree(params: Partial<LightTreeParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed);
    let wood = '', snow = '', lights = '', reach = 0, high = 0;
    let count = 0;
    const bulb = (x: number, y: number, q: number) => {
      count++;
      if (t.theme === '1900s') { // no strings of electric light yet: a few paper lanterns in the branches
        if (count > 40 && count % 41 === 0) { const c = t.accents[count % 3]; lights += line(d`M${x} ${y}v8`, m.iron.base, 1.2) + circle(x, y + 21, 30, t.color.glow, { opacity: o.glow }) + ellipse(x, y + 21, 10, 13, c) + ellipse(x, y + 22, 5.4, 8, t.color.windowLit) + rect(x - 4, y + 7, 8, 2.6, m.metal.base); }
        return;
      }
      if (t.theme !== 'pastel') {
        if (t.theme === '1950s' && count % 3) return;
        const c = bulbColor(t, t.theme === '1950s' ? count / 3 : count), k = t.theme === '1950s' ? 2.1 : 1.1;
        lights += circle(x, y, q * 3 * k * 0.9, c, { opacity: o.glow }) + circle(x, y, q * k, c) + circle(x - q * 0.3, y - q * 0.3, q * 0.4 * k, t.color.bulb);
        return;
      } lights += circle(x, y, q * 3, t.color.glow, { opacity: o.glow }) + circle(x, y, q, t.color.bulb); };
    const grow = (x: number, y: number, a: number, len: number, w: number, level: number) => {
      const x1 = x + Math.cos(a) * len, y1 = y - Math.sin(a) * len, bend = between(r, -0.1, 0.1) * len, mx = (x + x1) / 2 - Math.sin(a) * bend, my = (y + y1) / 2 - Math.cos(a) * bend;
      wood += line(d`M${x} ${y}Q${mx} ${my} ${x1} ${y1}`, level > 2 ? m.bark.base : m.bark.shade, w) + (w > 4 ? line(d`M${x - w * 0.22} ${y}Q${mx - w * 0.22} ${my} ${x1 - w * 0.15} ${y1}`, m.bark.light, w * 0.22) : '');
      if (level > 0 && Math.abs(Math.cos(a)) > 0.35 && w < 12) snow += line(d`M${x + (x1 - x) * 0.15} ${y + (y1 - y) * 0.15 - w * 0.5}Q${mx} ${my - w * 0.5} ${x1} ${y1 - w * 0.4}`, m.snow.light, Math.max(1.4, w * 0.4));
      const n = Math.max(2, Math.round(len / (level < 2 ? 15 : 19)));
      for (let i = 1; i <= n; i++) { const u = i / n, q = 1 - u; bulb(q * q * x + 2 * q * u * mx + u * u * x1 + (i % 2 ? w : -w) * 0.32, q * q * y + 2 * q * u * my + u * u * y1, level < 2 ? 2.5 : 2.1); }
      reach = Math.max(reach, Math.abs(x1));
      high = Math.max(high, -y1);
      if (level >= 5 || len < 13) return;
      const kids = level === 0 ? 4 : r() < 0.4 ? 3 : 2;
      for (let i = 0; i < kids; i++) grow(x1, y1, a + ((i + 0.5) / kids - 0.5) * (level === 0 ? 1.9 : 1.25) + between(r, -0.12, 0.12), len * between(r, 0.62, 0.8), w * 0.62, level + 1);
    };
    grow(0, 0, Math.PI / 2, p.height * 0.29, p.height * 0.046, 0);
    const foot = path('M-46 2Q0 -15 46 2Z', m.snow.base) + path('M-36 1Q-6 -12 30 1Z', m.snow.light);
    return svg(reach * 2 + 30, high + 20, wood + snow + foot + rig('lights', [0, 0], lights));
  }

  return { lightTree };
}
