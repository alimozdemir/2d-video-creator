import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, d, ellipse, line, path, rect, rig, rng, snowCap, svg, times } from '../../kit.ts';

/** Baroque church tower with clock and copper lantern, after Storkyrkan. */
export interface ChurchTowerParams { height: number; hour: number; seed: number }
export const defaults: ChurchTowerParams = { height: 1750, hour: 5.1, seed: 3 };

export function churchTowerArt(t: StyleTokens) {
  const m = t.material;
  function churchTower(params: Partial<ChurchTowerParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed);
    const c = t.facades[5], roof = t.facades[2];
    const bodyTop = -p.height + 620;
    let s = rect(-135, bodyTop, 270, -bodyTop, c.base) + rect(-135, bodyTop, 26, -bodyTop, c.light) + rect(60, bodyTop, 75, -bodyTop, c.shade);
    for (const x of [-135, 107]) s += rect(x, bodyTop, 28, -bodyTop, x < 0 ? m.stone.light : m.stone.base) + times(-bodyTop / 46, (i) => rect(x, bodyTop + i * 46, 28, 3, m.stone.shade));
    const cornice = (y: number, w: number) => rect(-w / 2, y, w, 12, m.stone.light) + rect(-w / 2 + 6, y + 12, w - 12, 8, m.stone.shade) + snowCap(-w / 2, y + 1, w, 11, m.snow, r);
    // belfry openings
    for (const y of [bodyTop + 250, bodyTop + 520]) {
      for (const x of [-44, 44]) s += path(d`M${x - 30} ${y + 160}V${y + 26}Q${x} ${y - 20} ${x + 30} ${y + 26}V${y + 160}Z`, m.stone.light) + path(d`M${x - 21} ${y + 152}V${y + 32}Q${x} ${y - 4} ${x + 21} ${y + 32}V${y + 152}Z`, t.color.skyTop)
        + times(7, (i) => rect(x - 21, y + 42 + i * 16, 42, 7, m.woodDark.base)) + snowCap(x - 32, y + 158, 64, 8, m.snow, r);
      s += cornice(y + 200, 296);
    }
    // clock
    const cy = bodyTop + 118, a = (p.hour / 12) * Math.PI * 2, b = (p.hour % 1) * Math.PI * 2;
    s += circle(0, cy, 88, t.color.glow, { opacity: t.shading.opacity.glass }) + circle(0, cy, 70, m.stone.light) + circle(0, cy, 61, t.color.ink) + circle(0, cy, 45, m.iron.base);
    s += times(12, (i) => { const q = (i / 12) * Math.PI * 2; return line(d`M${49 * Math.sin(q)} ${cy - 49 * Math.cos(q)}L${57 * Math.sin(q)} ${cy - 57 * Math.cos(q)}`, m.metal.light, i % 3 ? 3 : 6); });
    s += rig('hourHand', [0, cy], line(d`M0 ${cy}L${30 * Math.sin(a)} ${cy - 30 * Math.cos(a)}`, m.metal.light, 6)) + rig('minuteHand', [0, cy], line(d`M0 ${cy}L${48 * Math.sin(b)} ${cy - 48 * Math.cos(b)}`, m.metal.light, 4)) + circle(0, cy, 6, m.metal.light);
    s += cornice(bodyTop - 6, 312);
    // copper dome, lantern, spire
    const y = bodyTop - 8;
    s += path(d`M-140 ${y}C-136 ${y - 120} -62 ${y - 110} -58 ${y - 210}H58C62 ${y - 110} 136 ${y - 120} 140 ${y}Z`, roof.base) + path(d`M20 ${y}C40 ${y - 110} 24 ${y - 120} 22 ${y - 210}H58C62 ${y - 110} 136 ${y - 120} 140 ${y}Z`, roof.shade);
    s += times(6, (i) => line(d`M${-110 + i * 44} ${y - 4}C${-96 + i * 38} ${y - 110} ${-46 + i * 18} ${y - 120} ${-44 + i * 18} ${y - 206}`, roof.light, 2));
    s += path(d`M-140 ${y}C-136 ${y - 120} -62 ${y - 110} -58 ${y - 210}h44C-20 ${y - 130} -50 ${y - 104} -74 ${y - 88}S-118 ${y - 50} -140 ${y}Z`, m.snow.base) + cornice(y - 216, 136);
    s += rect(-48, y - 330, 96, 114, m.stone.base) + rect(14, y - 330, 34, 114, m.stone.shade);
    for (const x of [-24, 24]) s += path(d`M${x - 14} ${y - 222}v-70q14 -22 28 0v70Z`, t.color.windowLit) + line(d`M${x} ${y - 222}v-78`, m.woodDark.base, 3);
    s += cornice(y - 338, 124) + path(d`M-56 ${y - 338}C-52 ${y - 410} -14 ${y - 400} -10 ${y - 490}H10C14 ${y - 400} 52 ${y - 410} 56 ${y - 338}Z`, roof.base) + path(d`M8 ${y - 338}C20 ${y - 400} 4 ${y - 410} 4 ${y - 490}h6C14 ${y - 400} 52 ${y - 410} 56 ${y - 338}Z`, roof.shade)
      + path(d`M-56 ${y - 338}C-52 ${y - 410} -14 ${y - 400} -10 ${y - 490}h6C-8 ${y - 410} -34 ${y - 390} -56 ${y - 338}Z`, m.snow.base);
    s += circle(0, y - 506, 17, m.metal.base) + ellipse(-5, y - 512, 6, 5, m.metal.light) + line(d`M0 ${y - 522}v-62M-16 ${y - 562}h32`, m.metal.light, 5);
    return svg(320, p.height, s);
  }

  return { churchTower };
}
