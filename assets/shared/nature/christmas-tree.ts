import type { StyleTokens } from '../../../styles/schema.ts';
import { between, circle, d, ellipse, line, path, pick, rect, rig, rng, snowCap, star, svg, times } from '../../kit.ts';
import { bulbColor } from '../../eras/street.ts';

export interface ChristmasTreeParams {
  height: number; width: number; /** Fence, presents and snow around the foot. */ foot: boolean; seed: number;
  /** 0..1: fairy lights on the boughs and warm light from inside the tree, on top of the garlands. 0 is garlands only. */
  glow: number;
}
export const defaults: ChristmasTreeParams = { height: 980, width: 500, foot: true, seed: 4, glow: 0 };

export function christmasTreeArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;
  function christmasTree(params: Partial<ChristmasTreeParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed);
    const base = p.foot ? -96 : -40, top = -p.height + 66, span = base - top;
    const half = (y: number) => 10 + ((y - top) / span) ** 0.92 * (p.width / 2 - 10);
    let s = rect(-20, -130, 40, 130, m.woodDark.base) + rect(4, -130, 16, 130, m.woodDark.shade);
    s += path(d`M0 ${top - 8}L${p.width * 0.42} ${base - 12}H${-p.width * 0.42}Z`, m.fir.shade);
    let lights = '', baubles = '', fairy = '', inside = '';
    const era = t.theme, lit = Math.min(1, Math.max(0, p.glow)), fr = rng(p.seed + 101);
    /** One small light on a bough: a candle in 1900s, colored bulbs in the 1950s and 1990s, otherwise warm white with a few golden ones. */
    const bulb = (x: number, y: number, k: number) => {
      if (era === '1900s') return circle(x, y - 6, 12, t.color.glow, { opacity: o.glow }) + rect(x - 1.4, y - 9, 2.8, 9, m.ceramic.light) + path(d`M${x} ${y - 15}q3.6 5 0 8.6q-3.6 -3.6 0 -8.6Z`, t.color.bulb);
      const c = era === '1950s' || era === '1990s' ? bulbColor(t, k) : k % 5 === 0 ? m.straw.light : t.color.bulb;
      return circle(x, y, 7.5, era === 'pastel' || k % 5 ? t.color.glow : c, { opacity: o.glow * 0.45 }) + circle(x, y, 2.6, c) + circle(x - 0.6, y - 0.6, 1, t.color.bulb);
    };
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
        // fairy lights sit at the tip and along the middle of a bough; between the boughs the tree is lit from inside
        if (lit) {
          if (fr() < lit * 0.65) fairy += bulb(x1 + between(fr, -5, 3), y1 - between(fr, 2, 7), Math.floor(fr() * 1000));
          if (fr() < lit * 0.18) fairy += bulb(x0 + dx * 0.55 + between(fr, -4, 4), y0 + dy * 0.55 + between(fr, -3, 5), Math.floor(fr() * 1000));
          if (Math.abs(q) < 0.7 && fr() < lit * 0.3) inside += ellipse(x0 + dx * 0.3, y0 + dy * 0.3 + 14, 18 + w * 0.04, 10, t.color.glow, { opacity: o.glow * 0.3 });
        }
        if (r() < 0.36) s += path(d`M${x1 - 12} ${y1 - 6}q3 -10 12 -9t13 9q-5 6 -11 2t-14 -2Z`, m.snow.shade) + path(d`M${x1 - 11} ${y1 - 8}q3 -8 11 -7t11 7q-5 3 -10 1t-12 -1Z`, m.snow.light);
      }
    }
    // light garlands wrap the cone, then ornaments
    const rows = Math.round(span / 84);
    for (let i = 1; i <= rows; i++) {
      const y = top + (i / rows) * span * 0.95 - 10, w = half(y) * 0.95, n = Math.round(w / 8.5);
      const every = era === '1900s' ? 4 : era === '1950s' ? 2.6 : 1;
      s += line(era === 'pastel' ? d`M${-w} ${y - 14}Q0 ${y + 62} ${w} ${y - 30}` : d`M${-w * 0.86} ${y - 3}Q0 ${y + 56} ${w * 0.84} ${y - 11}`, era === '1950s' ? m.ceramic.light : era === '1990s' ? t.accents[1] : era === '1900s' ? m.ceramic.base : m.metal.shade, era === '1950s' ? 3.4 : era === '1990s' ? 2.8 : 1.6);
      lights += times(n / every, (k) => { const j = k * every; const u = (j + 0.5) / n, q = 1 - u; const x = -w * q * q + w * u * u, yy = q * q * (y - 14) + 2 * q * u * (y + 62) + u * u * (y - 30); 
        // candles in clips, then big painted bulbs, then a chain in many colors
        if (era === '1900s') return rect(x - 1.8, yy - 13, 3.6, 13, m.ceramic.light) + rect(x - 4, yy - 1, 8, 2.4, m.metal.base) + circle(x, yy - 18, 14, t.color.glow, { opacity: o.glow }) + path(d`M${x} ${yy - 25}q5 7 0 12q-5 -5 0 -12Z`, t.color.bulb);
        if (era === '1950s') { const c = bulbColor(t, k + i); return circle(x, yy + 3, 14, c, { opacity: o.glow }) + path(d`M${x - 4} ${yy - 4}h8l1 5L${x} ${yy + 11}L${x - 5} ${yy + 1}Z`, c) + circle(x - 1.4, yy, 1.4, t.color.bulb); }
        if (era === '1990s') { const c = bulbColor(t, k + i * 2); return circle(x, yy, 10, c, { opacity: o.glow }) + circle(x, yy, 3.4, c) + circle(x - 0.8, yy - 0.8, 1.3, t.color.bulb); }
        return circle(x, yy, 11, t.color.glow, { opacity: o.glow }) + circle(x, yy, 3.6, t.color.bulb); });
      baubles += times(w / 24, (j) => {
        const x = between(r, -w * 0.86, w * 0.86), yy = y + 16 + (1 - Math.abs(x / w)) * 30 + between(r, -8, 18), k = r();
        if (era === '1900s' && k < 0.62) return k < 0.2 ? rect(x - 9, yy - 5, 18, 11, t.coats[1].light) + line(d`M${x - 9} ${yy + 0.5}h18M${x - 3} ${yy - 5}v11`, t.accents[1], 2.4, { 'stroke-linecap': 'butt' }) + line(d`M${x - 9} ${yy - 6}v16`, m.woodDark.light, 1.4) : k < 0.44 ? circle(x, yy, 7, t.accents[0]) + line(d`M${x} ${yy - 7}q1 -4 4 -5`, m.woodDark.base, 1.6) + circle(x - 2.4, yy - 2.4, 1.8, m.fabricA.light) : path(d`M${x - 7} ${yy - 7}h14L${x} ${yy + 13}Z`, k < 0.53 ? t.accents[1] : t.accents[4]) + line(d`M${x - 7} ${yy - 7}Q${x} ${yy - 19} ${x + 7} ${yy - 7}`, m.ceramic.light, 1.4); // flags, apples, paper cones
        if (era === '1950s' && k < 0.2) return path(star(x, yy, 15, 3, 8), m.ceramic.light) + circle(x, yy, 4, t.accents[3]); // glass starburst
        if (k < 0.62) { const c = pick(r, [t.accents[0], t.accents[0], m.metal.light, t.accents[1], m.ceramic.light]); const q = between(r, 7, 11) * (era === '1990s' ? 1.35 : 1); return rect(x - 2, yy - q - 4, 4, 5, m.metal.base) + circle(x, yy, q, c) + path(d`M${x + q * 0.2} ${yy - q}A${q} ${q} 0 0 1 ${x} ${yy + q}Q${x + q} ${yy + q * 0.2} ${x + q * 0.2} ${yy - q}Z`, t.color.ink, { opacity: o.shadow }) + circle(x - q * 0.35, yy - q * 0.35, q * 0.24, t.color.bulb); }
        if (k < 0.82) return path(star(x, yy, 12, 4, 6), m.straw.light) + circle(x, yy, 2.6, t.accents[0]); // straw star
        return path(d`M${x} ${yy - 2}l-10 -7v13ZM${x} ${yy - 2}l10 -7v13Z`, t.accents[0]) + path(d`M${x - 1} ${yy}l-6 15 5 -2 3 -13ZM${x + 1} ${yy}l6 15 -5 -2 -3 -13Z`, m.falu.base);
      });
    }
    s += baubles + rig('lights', [0, base], inside + lights + fairy);
    // a lit tree has a star that shines: a wide halo and long, thin rays
    const sy = top - 20, rays = lit ? times(8, (i) => { const a = (i * Math.PI) / 4, L = (i % 2 ? 70 : 118) * (0.6 + 0.4 * lit), w = i % 2 ? 2.4 : 3.6; return path(d`M${-Math.sin(a) * w} ${sy + Math.cos(a) * w}L${Math.cos(a) * L} ${sy + Math.sin(a) * L}L${Math.sin(a) * w} ${sy - Math.cos(a) * w}Z`, t.color.bulb, { opacity: o.glow * 1.3 }); }) + circle(0, sy, 120 * lit, t.color.glow, { opacity: o.glass * 0.8 }) : '';
    s += rig('star', [0, top], rays + circle(0, sy, 74, t.color.glow, { opacity: o.glass }) + circle(0, sy, 44, t.color.glow, { opacity: o.glow }) + path(star(0, sy, 42, 17, 5), m.metal.light) + path(star(0, sy, 25, 10, 5), t.color.bulb));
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
