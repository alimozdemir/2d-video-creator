import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, d, ellipse, line, path, rect, rig, rng, snowCap, svg, times } from '../../kit.ts';
import * as era from '../../eras/street.ts';

/** Cast-iron street lamp with wreath and bow. */
export interface StreetLampParams { height: number }
export const defaults: StreetLampParams = { height: 400 };

export function streetLampArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;
  const glow = (x: number, y: number, r: number) => circle(x, y, r * 0.8, t.color.glow, { opacity: o.faint }) + circle(x, y, r * 0.45, t.color.glow, { opacity: o.glow });
  function streetLamp(params: Partial<StreetLampParams> = {}): string {
    const { height } = { ...defaults, ...params };
    if (t.theme !== 'pastel') return era.streetLamp(t, height);
    const r = rng(2), y = -height + 74;
    let s = path('M-20 0q2 -14 10 -16v-26h20v26q8 2 10 16Z', m.iron.base) + path('M4 -42h6v26q8 2 10 16h-12Z', m.iron.shade) + rect(-5, y, 10, -y - 40, m.iron.base) + rect(-5, y, 3, -y - 40, m.iron.light);
    for (const q of [-62, -130, y + 60]) s += rect(-8, q, 16, 6, m.iron.light, 2);
    s += line(d`M-32 ${y + 34}h64M-32 ${y + 34}q0 -12 9 -12M32 ${y + 34}q0 -12 -9 -12`, m.iron.base, 4);
    s += times(22, (i) => { const a = (i / 22) * 6.283; return line(d`M${24 * Math.cos(a)} ${y + 92 + 24 * Math.sin(a)}L${32 * Math.cos(a + 0.4)} ${y + 92 + 32 * Math.sin(a + 0.4)}`, i % 2 ? m.fir.light : m.fir.base, 5); }) + circle(0, y + 92, 23, 'none', { stroke: m.fir.shade, 'stroke-width': 7 }) + path(d`M0 ${y + 116}l-17 -9v18ZM0 ${y + 116}l17 -9v18Z`, t.accents[0]) + path(d`M-2 ${y + 118}l-9 30 8 -5 4 -24ZM2 ${y + 118}l9 30 -8 -5 -4 -24Z`, m.falu.base);
    s += rig('lights', [0, y - 24], glow(0, y - 24, 92) + path(d`M-20 ${y - 46}H20L13 ${y}H-13Z`, t.color.windowLit) + ellipse(0, y - 20, 7, 14, t.color.bulb));
    s += line(d`M-20 ${y - 46}H20L13 ${y}H-13ZM0 ${y - 46}V${y}`, m.iron.base, 3.4) + path(d`M-26 ${y - 45}Q-18 ${y - 62} 0 ${y - 68}T26 ${y - 45}Z`, m.iron.base) + path(d`M-25 ${y - 49}Q-18 ${y - 66} 0 ${y - 71}T25 ${y - 49}Q12 ${y - 58} 0 ${y - 54}T-25 ${y - 49}Z`, m.snow.light);
    return svg(190, height + 44, s + snowCap(-24, 2, 48, 8, m.snow, r));
  }

  return { streetLamp };
}
