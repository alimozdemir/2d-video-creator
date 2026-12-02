import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, ellipse, line, path, rect, rig, svg, times } from '../../kit.ts';

/** Tea cup on a saucer. The empty `steam` part marks where fx lets steam rise. */
export interface CupParams { /** Index into tokens.accents. */ color: number; saucer: boolean }
export const defaults: CupParams = { color: 0, saucer: true };

export function cupArt(t: StyleTokens) {
  const m = t.material, c = m.ceramic;

  function cup(params: Partial<CupParams> = {}): string {
    const p = { ...defaults, ...params };
    const a = t.accents[p.color];
    let s = p.saucer ? path('M-7.400 -1.600Q-5 0 0 0T7.400 -1.600Z', c.shade) + ellipse(0, -1.7, 7.4, 1.1, c.light) + ellipse(0, -1.7, 6, 0.7, a) + ellipse(0, -1.7, 5.3, 0.55, c.base) : '';
    const y = p.saucer ? -1.5 : 0;
    s += line(`M4 ${y - 6.8}q4.400 -.6 3.600 2.200t-4.600 2`, c.base, 1.1);
    s += path(`M-4.800 ${y - 8}Q-4.600 ${y - 1.6} -2.200 ${y - 0.6}V${y}H2.2V${y - 0.6}Q4.600 ${y - 1.6} 4.800 ${y - 8}Z`, c.light) + path(`M1.800 ${y - 8}Q2.200 ${y - 2} .6 ${y}H2.2V${y - 0.6}Q4.600 ${y - 1.6} 4.800 ${y - 8}Z`, c.base);
    s += line(`M-4.600 ${y - 5.6}Q0 ${y - 4.6} 4.600 ${y - 5.6}`, a, 0.7) + times(4, (i) => circle(-3 + i * 2, y - 3.5 + (i === 0 || i === 3 ? -0.2 : 0.1), 0.5, i % 2 ? m.leaf.base : a));
    s += ellipse(0, y - 8, 4.8, 0.9, c.base) + ellipse(0, y - 7.9, 4.2, 0.65, m.woodDark.light) + line(`M2.600 ${y - 8}v4`, c.light, 0.25) + rect(1.7, y - 4.4, 1.8, 2, m.fabricB.base, 0.2);
    if (p.saucer) s += line('M-6.600 -2l4 .5', m.metal.light, 0.5);
    return svg(18, 12, s + rig('steam', [0, y - 8.5], ''));
  }

  return { cup };
}
