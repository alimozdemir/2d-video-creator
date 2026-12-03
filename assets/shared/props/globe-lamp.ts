import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, d, ellipse, line, path, rect, rig, rng, snowCap, svg } from '../../kit.ts';
import * as era from '../../eras/street.ts';

/** City lamp with three glass globes. */
export interface GlobeLampParams { height: number }
export const defaults: GlobeLampParams = { height: 380 };

export function globeLampArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;

  function globeLamp(params: Partial<GlobeLampParams> = {}): string {
    const { height: h } = { ...defaults, ...params }, r = rng(4), y = -h + 70;
    if (t.theme !== 'pastel') return era.globeLamp(t, h);
    let s = path('M-18 0Q-17 -14 -9 -17V-44H9V-17Q17 -14 18 0Z', m.iron.base) + path('M3 -44H9V-17Q17 -14 18 0H8Z', m.iron.shade) + rect(-4.5, y, 9, -y - 40, m.iron.base) + rect(-4.5, y, 2.8, -y - 40, m.iron.light) + rect(-8, -66, 16, 5, m.iron.light, 2) + rect(-8, y + 50, 16, 5, m.iron.light, 2);
    s += line(d`M0 ${y + 30}Q-40 ${y + 34} -42 ${y + 4}M0 ${y + 30}Q40 ${y + 34} 42 ${y + 4}M0 ${y + 4}V${y - 30}`, m.iron.base, 4.6);
    let lights = '';
    for (const [x, gy] of [[-42, y - 14], [42, y - 14], [0, y - 48]]) lights += circle(x, gy, 44, t.color.glow, { opacity: o.faint }) + circle(x, gy, 18, t.color.windowLit) + circle(x - 4, gy + 3, 11, t.color.bulb);
    for (const [x, gy] of [[-42, y - 14], [42, y - 14], [0, y - 48]]) s += rect(x - 8, gy + 15, 16, 5, m.iron.light, 2);
    const caps = [[-42, y - 14], [42, y - 14], [0, y - 48]].map(([x, gy]) => path(d`M${x - 15} ${gy - 10}Q${x} ${gy - 31} ${x + 15} ${gy - 10}Q${x} ${gy - 16} ${x - 15} ${gy - 10}Z`, m.snow.light)).join('');
    return svg(190, h + 30, s + rig('lights', [0, y], lights) + caps + snowCap(-22, 2, 44, 8, m.snow, r) + ellipse(0, 1, 30, 3, m.snow.base));
  }

  return { globeLamp };
}
