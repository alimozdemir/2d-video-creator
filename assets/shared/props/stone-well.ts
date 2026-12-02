import type { StyleTokens } from '../../../styles/schema.ts';
import { between, circle, d, ellipse, hang, hangLine, line, path, rect, rng, snowCap, svg, times } from '../../kit.ts';

/** The old stone well in the middle of Stortorget. */
export interface StoneWellParams { height: number }
export const defaults: StoneWellParams = { height: 330 };

export function stoneWellArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;
  function stoneWell(params: Partial<StoneWellParams> = {}): string {
    const { height } = { ...defaults, ...params };
    const r = rng(7), c = m.stone, h = height;
    let s = path('M-130 0l12 -12h236l12 12Z', c.shade) + path('M-112 -12l8 -14h208l8 14Z', c.base) + path('M-112 -12l8 -14h80l-3 14Z', c.light);
    s += rect(-82, -h * 0.62, 164, h * 0.62 - 26, c.base) + rect(-82, -h * 0.62, 40, h * 0.62 - 26, c.light) + rect(40, -h * 0.62, 42, h * 0.62 - 26, c.shade);
    s += rect(-32, -h * 0.56, 64, h * 0.4, c.shade, 2) + rect(-28, -h * 0.55, 60, h * 0.385, c.base, 2) + circle(0, -h * 0.4, 17, m.metal.shade) + circle(-1, -h * 0.4, 13, m.metal.base) + line(d`M0 ${-h * 0.36}q0 18 12 20`, m.metal.light, 5);
    s += rect(-94, -h * 0.65, 188, 13, c.light) + rect(-90, -h * 0.65 + 13, 180, 8, c.shade) + path(d`M-76 ${-h * 0.65}Q-60 ${-h * 0.78} -24 ${-h * 0.8}H24Q60 ${-h * 0.78} 76 ${-h * 0.65}Z`, c.base) + path(d`M20 ${-h * 0.65}Q30 ${-h * 0.76} 12 ${-h * 0.8}h12Q60 ${-h * 0.78} 76 ${-h * 0.65}Z`, c.shade) + path(d`M-76 ${-h * 0.65}Q-60 ${-h * 0.79} -24 ${-h * 0.82}H24Q50 ${-h * 0.8} 62 ${-h * 0.74}q-20 8 -40 2t-44 8t-54 16Z`, m.snow.light);
    s += path(d`M-18 ${-h * 0.81}h36l-7 -12q16 -14 8 -32h-38q-8 18 8 32Z`, c.light) + path(d`M6 ${-h * 0.81}h12l-7 -12q16 -14 8 -32h-12q6 18 -4 32Z`, c.shade) + ellipse(0, -h * 0.81 - 46, 20, 8, m.snow.light);
    s += times(60, () => { const x = between(r, -80, 70), y = between(r, -h * 0.6, -36); return rect(x, y, between(r, 3, 10), 2, r() < 0.5 ? c.light : c.shade); });
    s += line(hangLine(-90, -h * 0.63, 90, -h * 0.63, 34), m.fir.shade, 13) + hang(-90, -h * 0.63, 90, -h * 0.63, 34, 30).map(([x, y], i) => line(d`M${x - 6} ${y + 7}L${x} ${y - 2}l6 9`, i % 2 ? m.fir.light : m.fir.base, 3) + (i % 4 === 2 ? circle(x, y + 2, 10, t.color.glow, { opacity: o.glow }) + circle(x, y + 2, 3.4, t.color.bulb) : '')).join('');
    return svg(290, h + 20, s + snowCap(-128, -8, 60, 9, m.snow, r) + snowCap(60, -8, 66, 9, m.snow, r) + path('M-146 3Q-110 -9 -60 -2T70 -2T146 3Z', m.snow.base));
  }

  return { stoneWell };
}
