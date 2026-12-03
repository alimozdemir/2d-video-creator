import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, d, lettering, line, path, rect, rig, svg } from '../../kit.ts';
import * as era from '../../eras/street.ts';

/** Small lit sign that marks where to step on or off the ice. */
export interface GateSignParams { text: string; /** Which way the arrow points. */ arrow: 'left' | 'right'; /** Index into tokens.coats. */ tone: number }
export const defaults: GateSignParams = { text: 'IN', arrow: 'right', tone: 3 };

export function gateSignArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;

  function gateSign(params: Partial<GateSignParams> = {}): string {
    const p = { ...defaults, ...params }, q = p.arrow === 'right' ? 1 : -1, c = t.coats[p.tone];
    if (t.theme !== 'pastel') return era.gateSign(t, p.text, q, c);
    const s = rect(-3, -128, 6, 128, m.woodDark.base) + rect(1, -128, 2, 128, m.woodDark.shade) + path(d`M${-q * 38} -166H${q * 30}L${q * 48} -144L${q * 30} -122H${-q * 38}Z`, c.shade) + path(d`M${-q * 35} -163H${q * 28.5}L${q * 44} -144L${q * 28.5} -125H${-q * 35}Z`, c.base) + lettering(p.text, -q * 4, -155, 21, m.skate.light) + line(d`M${-q * 36} -167H${q * 29}`, m.snow.light, 5);
    return svg(130, 190, s + rig('lights', [0, -144], circle(0, -144, 44, t.color.glow, { opacity: o.faint })));
  }

  return { gateSign };
}
