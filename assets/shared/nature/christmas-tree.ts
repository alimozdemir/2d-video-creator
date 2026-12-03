import type { StyleTokens } from '../../../styles/schema.ts';
import { between, circle, d, ellipse, line, path, pick, rect, rig, rng, snowCap, star, svg, times } from '../../kit.ts';

export interface ChristmasTreeParams { height: number; width: number; /** Fence, presents and snow around the foot. */ foot: boolean; seed: number }
export const defaults: ChristmasTreeParams = { height: 980, width: 500, foot: true, seed: 4 };

export function christmasTreeArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;
  function christmasTree(params: Partial<ChristmasTreeParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed);
    const base = p.foot ? -96 : -40, top = -p.height + 66, span = base - top;
    const half = (y: number) => 10 + ((y - top) / span) ** 0.92 * (p.width / 2 - 10);
    let s = rect(-20, -130, 40, 130, m.woodDark.base) + rect(4, -130, 16, 130, m.woodDark.shade);
    s += path(d`M0 ${top - 8}L${p.width * 0.42} ${base - 12}H${-p.width * 0.42}Z`, m.fir.shade);
    let lights = '', baubles = '';
    const tiers = Math.round(span / 27);
    for (let i = tiers; i >= 0; i--) {
      const u = i / tiers, y = top + u * span, w = half(y), n = Math.max(3, Math.round(w / 11));
      const order = Array.from({ length: n }, (_, j) => (j + 0.5) / n * 2 - 1).sort((a, b) => Math.abs(b) - Math.abs(a));
      for (const q of order) {
        const x0 = q * w * 0.42, x1 = q * w + between(r, -8, 8), y1 = y + 22 + (1 - Math.abs(q)) * 22 + between(r, -7, 9), y0 = y - 30;
        const sun = q + between(r, -0.45, 0.45);
        const c = sun < -0.35 ? m.fir.light : sun < 0.4 ? m.fir.base : m.fir.shade;
        // one drooping bough with needles on both sides
        const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
        let edge = d`M${x0} ${y0}`, rest = '';
        const teeth = 5;
        for (let j = 1; j <= teeth; j++) {
          const f = j / teeth, spread = (1 - f * 0.72) * 13;
          edge += d`L${x0 + dx * (f - 0.06) + nx * spread} ${y0 + dy * (f - 0.06) + ny * spread + 5}L${x0 + dx * (f - 0.04) + nx * spread * 0.45} ${y0 + dy * (f - 0.04) + ny * spread * 0.45}`;
          rest = d`L${x0 + dx * (f - 0.04) - nx * spread * 0.45} ${y0 + dy * (f - 0.04) - ny * spread * 0.45}L${x0 + dx * (f - 0.06) - nx * spread} ${y0 + dy * (f - 0.06) - ny * spread + 5}` + rest;
        }
        s += path(edge + d`L${x1 + dx * 0.05} ${y1 + 6}` + rest + 'Z', c) + line(d`M${x0 + dx * 0.4} ${y0 + dy * 0.4}L${x1} ${y1}`, c === m.fir.shade ? m.fir.base : m.fir.shade, 1.3);
        if (r() < 0.36) s += path(d`M${x1 - 12} ${y1 - 6}q3 -10 12 -9t13 9q-5 6 -11 2t-14 -2Z`, m.snow.shade) + path(d`M${x1 - 11} ${y1 - 8}q3 -8 11 -7t11 7q-5 3 -10 1t-12 -1Z`, m.snow.light);
      }
    }
    // light garlands wrap the cone, then ornaments
    const rows = Math.round(span / 84);
    for (let i = 1; i <= rows; i++) {
      const y = top + (i / rows) * span * 0.95 - 10, w = half(y) * 0.95, n = Math.round(w / 8.5);
      s += line(d`M${-w} ${y - 14}Q0 ${y + 62} ${w} ${y - 30}`, m.metal.shade, 1.6);
      lights += times(n, (j) => { const u = (j + 0.5) / n, q = 1 - u; const x = -w * q * q + w * u * u, yy = q * q * (y - 14) + 2 * q * u * (y + 62) + u * u * (y - 30); return circle(x, yy, 11, t.color.glow, { opacity: o.glow }) + circle(x, yy, 3.6, t.color.bulb); });
      baubles += times(w / 24, (j) => {
        const x = between(r, -w * 0.86, w * 0.86), yy = y + 16 + (1 - Math.abs(x / w)) * 30 + between(r, -8, 18), k = r();
        if (k < 0.62) { const c = pick(r, [t.accents[0], t.accents[0], m.metal.light, t.accents[1], m.ceramic.light]); const q = between(r, 7, 11); return rect(x - 2, yy - q - 4, 4, 5, m.metal.base) + circle(x, yy, q, c) + path(d`M${x + q * 0.2} ${yy - q}A${q} ${q} 0 0 1 ${x} ${yy + q}Q${x + q} ${yy + q * 0.2} ${x + q * 0.2} ${yy - q}Z`, t.color.ink, { opacity: o.shadow }) + circle(x - q * 0.35, yy - q * 0.35, q * 0.24, t.color.bulb); }
        if (k < 0.82) return path(star(x, yy, 12, 4, 6), m.straw.light) + circle(x, yy, 2.6, t.accents[0]); // straw star
        return path(d`M${x} ${yy - 2}l-10 -7v13ZM${x} ${yy - 2}l10 -7v13Z`, t.accents[0]) + path(d`M${x - 1} ${yy}l-6 15 5 -2 3 -13ZM${x + 1} ${yy}l6 15 -5 -2 -3 -13Z`, m.falu.base);
      });
    }
    s += baubles + rig('lights', [0, base], lights);
    s += rig('star', [0, top], circle(0, top - 20, 74, t.color.glow, { opacity: o.glass }) + circle(0, top - 20, 44, t.color.glow, { opacity: o.glow }) + path(star(0, top - 20, 42, 17, 5), m.metal.light) + path(star(0, top - 20, 25, 10, 5), t.color.bulb));
    if (!p.foot) return svg(p.width + 40, p.height + 60, s);
    // fence and presents
    const gifts: [number, number, number][] = [[-150, 54, 46], [-96, 40, 62], [-44, 62, 38], [26, 46, 54], [78, 58, 42], [134, 44, 34]];
    s += gifts.map(([x, w, h], i) => { const c = t.coats[i % 6]; return rect(x, -h - 4, w, h, c.base, 1.5) + rect(x + w * 0.74, -h - 4, w * 0.26, h, c.shade) + rect(x + w * 0.4, -h - 4, 7, h, m.ceramic.light) + path(d`M${x + w * 0.46} ${-h - 4}q-18 -16 -18 -4t18 4q18 -16 18 -4t-18 4Z`, m.ceramic.light) + (i % 2 ? snowCap(x, -h - 3, w * 0.36, 4, m.snow, r) : ''); }).join('');
    s += times(19, (i) => { const x = -216 + i * 24; return path(d`M${x - 6} 0V-44L${x} -54L${x + 6} -44V0Z`, m.falu.base) + rect(x + 2, -45, 4, 45, m.falu.shade) + ellipse(x, -52, 7, 4.4, m.snow.light); }) + rect(-224, -36, 448, 6, m.falu.light) + rect(-224, -18, 448, 6, m.falu.light) + snowCap(-224, -36, 448, 4, m.snow, r);
    s += path('M-236 2Q-200 -13 -150 -6T-40 -5T80 -7T190 -5T236 2Z', m.snow.base);
    return svg(p.width + 40, p.height + 60, s);
  }

  return { christmasTree };
}
