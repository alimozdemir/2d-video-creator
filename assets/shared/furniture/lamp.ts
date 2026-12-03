import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, d, ellipse, line, path, rect, rig, svg, times } from '../../kit.ts';
import * as era from '../../eras/interior.ts';

/** Floor lamp with a pleated, fringed shade. */
export interface LampParams { height: number; lit: boolean }
export const defaults: LampParams = { height: 160, lit: true };

export function lampArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity, k = t.proportions.chunk;

  function lamp(params: Partial<LampParams> = {}): string {
    const p = { ...defaults, ...params };
    if (t.theme !== 'pastel') return era.lamp(t, p.height, p.lit);
    const H = p.height, y = -H + 34, c = m.fabricB, q = 1.5 * k;
    let s = ellipse(0, -0.8, 19, 2.4, t.color.ink, { opacity: o.shadow }) + path('M-15 0Q-15 -4 -6 -5Q-2 -6 -2 -11H2Q2 -6 6 -5Q15 -4 15 0Z', m.metal.base) + path('M1 -11H2Q2 -6 6 -5Q15 -4 15 0H5Q6 -4 2 -5Z', m.metal.shade) + line('M-12 -2.400Q-8 -4 -4 -4.400', m.metal.light, 0.8);
    s += rect(-q / 2, y - 4, q, -y - 5, m.metal.base) + rect(-q / 2, y - 4, q * 0.35, -y - 5, m.metal.light) + rect(q * 0.2, y - 4, q * 0.3, -y - 5, m.metal.shade);
    for (const f of [0.1, 0.46, 0.82]) s += ellipse(0, y * f - 8, q * 1.3, 2.6, m.metal.base) + ellipse(-q * 0.4, y * f - 8.6, q * 0.5, 1.4, m.metal.light);
    const bulb = p.lit ? circle(0, y + 2, 25, t.color.glow, { opacity: o.faint }) + ellipse(0, y + 2, 4.4, 5.4, t.color.bulb) : ellipse(0, y + 1, 3.6, 5, m.ceramic.base);
    let shade = line(d`M0 ${-H + 3}v-5`, m.metal.base, 1.4) + circle(0, -H - 3, 1.7, m.metal.light);
    shade += path(d`M-10 ${-H}H10Q13 ${-H + 18} 23 ${y}Q0 ${y + 4} -23 ${y}Q-13 ${-H + 18} -10 ${-H}Z`, c.base) + path(d`M4 ${-H}H10Q13 ${-H + 18} 23 ${y}Q17 ${y + 1.6} 11 ${y + 2}Q8 ${-H + 18} 4 ${-H}Z`, c.shade);
    if (p.lit) shade += path(d`M-6 ${-H + 5}H5Q8 ${-H + 18} 12 ${y + 1}Q0 ${y + 3} -13 ${y + 1}Q-9 ${-H + 18} -6 ${-H + 5}Z`, c.light) + ellipse(0, y - 10, 8, 10, t.color.windowLit, { opacity: o.glow }) + ellipse(0, y - 7, 5, 7, t.color.bulb, { opacity: o.glow });
    shade += times(11, (i) => { const u = i / 5 - 1; return line(d`M${u * 9.4} ${-H + 1.4}Q${u * 12.4} ${-H + 18} ${u * 21.6} ${y + 0.6 + (1 - u * u) * 1.2}`, c.shade, 0.45); });
    shade += rect(-10.6, -H - 0.8, 21.2, 2.4, m.fabricA.base, 1) + line(d`M-23 ${y}Q0 ${y + 4} 23 ${y}`, m.fabricA.base, 2.2) + times(31, (i) => { const u = i / 15 - 1; return line(d`M${u * 22.6} ${y + 1.4 + (1 - u * u) * 2}v${4 + (i % 2)}`, i % 2 ? m.fabricA.light : m.fabricA.base, 0.8); });
    shade += line(d`M7 ${y + 3}v15`, m.metal.light, 0.4) + circle(7, y + 19, 1.2, m.metal.light);
    return svg(96, H + 14, s + rig('bulb', [0, y + 2], bulb) + rig('shade', [0, -H], shade));
  }

  return { lamp };
}
