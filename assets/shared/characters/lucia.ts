import type { StyleTokens } from '../../../styles/schema.ts';
import { singer } from '../../people/singer.ts';
import { circle, d, ellipse, g, line, path, rect, rig, scaleAbout, svg, times } from '../../kit.ts';

/** Singer in a Lucia procession: white gown, red sash, candles. */
export interface LuciaParams { height: number; role: 'lucia' | 'maid' | 'starboy'; hairTone: 'hair' | 'straw' | 'wood' }
export const defaults: LuciaParams = { height: 150, role: 'maid', hairTone: 'straw' };

export function luciaArt(t: StyleTokens) {
  const m = t.material, c = m.ceramic, o = t.shading.opacity;
  function lucia(params: Partial<LuciaParams> = {}): string {
    const p = { ...defaults, ...params };
    if (t.people === 'painted') return singer(t, p);
    const k = p.height / 150, hair = m[p.hairTone];
    const flame = (x: number, y: number, halo: number) => circle(x, y, halo, t.color.glow, { opacity: o.glow }) + ellipse(x, y, 2.2, 4.2, t.color.glow) + ellipse(x, y + 0.8, 1.3, 2.8, t.color.bulb);
    let torso = path('M-12 -112Q-21 -108 -23 -84L-33 -2Q0 5 33 -2L23 -84Q21 -108 12 -112Z', c.light) + path('M12 -112Q21 -108 23 -84L33 -2Q24 1 13 1Q16 -70 6 -112Z', c.base);
    torso += line('M-12 -62Q-15 -30 -18 -2M2 -62Q4 -30 2 0M14 -60Q20 -30 23 -2', c.shade, 1.8);
    if (p.role !== 'starboy') torso += path('M-21.500 -73Q0 -70 21.500 -73L22.500 -65Q0 -62 -22.500 -65Z', t.accents[0]) + path('M4 -68l-3 46 6 -3 5 3 -1 -46Z', m.falu.base);
    const hairBack = p.role === 'starboy' ? '' : path('M-16 -128Q-27 -98 -22 -84H22Q27 -98 16 -128Z', hair.shade);
    let head = circle(0, -128, 16, m.skin.base) + path('M6 -143A16 16 0 0 1 2 -112Q14 -126 6 -143Z', m.skin.shade) + path('M-16 -125Q-18 -145 0 -145T16 -125Q10 -137 0 -138T-16 -125Z', hair.base);
    head += line('M-8 -127q2 2 4 0M4 -127q2 2 4 0', t.color.ink, 1.5) + rig('mouth', [0, -118.5], ellipse(0, -118.5, 2.6, 2.2, m.falu.shade)) + ellipse(-9, -121, 3, 2, m.fabricA.light, { opacity: o.glow }) + ellipse(9, -121, 3, 2, m.fabricA.light, { opacity: o.glow });
    if (p.role === 'starboy') head += path('M-15 -138L3 -186L15 -138Q0 -132 -15 -138Z', c.light) + path('M3 -186L15 -138l-8 3Z', c.shade) + path('M-3 -154l2 5 5 0 -4 3 2 5 -5 -3 -5 3 2 -5 -4 -3 5 0Z', m.metal.base);
    else head += line('M-15 -138Q0 -131 15 -138', m.fir.base, 5) + (p.role === 'lucia' ? times(5, (i) => rect(-13.5 + i * 6, -155, 3, 17, c.light)) + rig('crown', [0, -157], ellipse(0, -159, 24, 13, t.color.glow, { opacity: o.glass }) + times(5, (i) => ellipse(-12 + i * 6, -159.4, 2.2, 4.2, t.color.glow) + ellipse(-12 + i * 6, -158.6, 1.3, 2.8, t.color.bulb))) : times(5, (i) => circle(-12 + i * 6, -136, 1.6, t.accents[0])));
    const sleeve = (s: number) => path(d`M${s * 17} -106Q${s * 31} -90 ${s * 24} -76L${s * 6} -76L${s * 6} -85Q${s * 13} -88 ${s * 11} -100Z`, s < 0 ? c.light : c.base) + line(d`M${s * 25} -84L${s * 13} -80M${s * 7} -76.500V-85`, c.shade, 1.4);
    // both hands close around what is held, so nothing floats
    const hands = ellipse(-3.4, -80.5, 4.6, 4.2, m.skin.base) + ellipse(3.4, -80.5, 4.6, 4.2, m.skin.shade);
    const held = p.role === 'starboy'
      ? line('M4 -68L26 -124', m.metal.shade, 2) + path('M27 -145l3.200 7.200 7.800 .8 -5.800 5.200 1.700 7.700 -6.900 -3.900 -6.900 3.900 1.700 -7.700 -5.800 -5.200 7.800 -.8Z', m.metal.light)
      : rect(-5, -86, 10, 2.4, m.metal.base, 1) + rect(-1.8, -98, 3.6, 13, m.paper.shade, 0.6) + rig('flame', [0, -98], flame(0, -102, 9));
    const armR = sleeve(1) + held + hands;
    const sized = (part: string) => scaleAbout(part, -112, t.proportions.headRatio / 0.2);
    return svg(80 * k, 192 * k, g(rig('hairBack', [0, -112], sized(hairBack), 'head') + rig('torso', [0, 0], torso) + rig('armL', [-17, -104], sleeve(-1), 'torso') + rig('head', [0, -112], sized(head), 'torso') + rig('armR', [17, -104], armR, 'torso'), { transform: `scale(${Math.round(k * 1000) / 1000})` }));
  }

  return { lucia };
}
