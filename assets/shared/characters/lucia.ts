import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, d, ellipse, g, line, path, rect, rig, scaleAbout, svg, times } from '../../kit.ts';

/** Singer in a Lucia procession: white gown, red sash, candles. */
export interface LuciaParams { height: number; role: 'lucia' | 'maid' | 'starboy'; hairTone: 'hair' | 'straw' | 'wood' }
export const defaults: LuciaParams = { height: 150, role: 'maid', hairTone: 'straw' };

export function luciaArt(t: StyleTokens) {
  const m = t.material, c = m.ceramic, o = t.shading.opacity;
  function lucia(params: Partial<LuciaParams> = {}): string {
    const p = { ...defaults, ...params };
    const k = p.height / 150, hair = m[p.hairTone];
    const flame = (x: number, y: number) => circle(x, y, 12, t.color.glow, { opacity: o.glow }) + ellipse(x, y, 2.2, 4.4, t.color.bulb);
    let torso = path('M-12 -112Q-21 -108 -23 -84L-33 -2Q0 5 33 -2L23 -84Q21 -108 12 -112Z', c.light) + path('M12 -112Q21 -108 23 -84L33 -2Q24 1 13 1Q16 -70 6 -112Z', c.base);
    torso += line('M-12 -62Q-15 -30 -18 -2M2 -62Q4 -30 2 0M14 -60Q20 -30 23 -2', c.shade, 1.8);
    if (p.role !== 'starboy') torso += rect(-21, -74, 42, 8, t.accents[0], 2) + path('M4 -68l-3 46 6 -3 5 3 -1 -46Z', m.falu.base);
    const hairBack = p.role === 'starboy' ? '' : path('M-16 -128Q-27 -98 -22 -84H22Q27 -98 16 -128Z', hair.shade);
    let head = circle(0, -128, 16, m.skin.base) + path('M6 -143A16 16 0 0 1 2 -112Q14 -126 6 -143Z', m.skin.shade) + path('M-16 -125Q-18 -145 0 -145T16 -125Q10 -137 0 -138T-16 -125Z', hair.base);
    head += line('M-8 -127q2 2 4 0M4 -127q2 2 4 0', t.color.ink, 1.5) + rig('mouth', [0, -118.5], ellipse(0, -118.5, 2.6, 2.2, m.falu.shade)) + ellipse(-9, -121, 3, 2, m.fabricA.light, { opacity: o.glow }) + ellipse(9, -121, 3, 2, m.fabricA.light, { opacity: o.glow });
    if (p.role === 'starboy') head += path('M-15 -138L3 -186L15 -138Q0 -132 -15 -138Z', c.light) + path('M3 -186L15 -138l-8 3Z', c.shade) + path('M-3 -154l2 5 5 0 -4 3 2 5 -5 -3 -5 3 2 -5 -4 -3 5 0Z', m.metal.base);
    else head += line('M-15 -138Q0 -131 15 -138', m.fir.base, 5) + (p.role === 'lucia' ? times(5, (i) => rect(-13.5 + i * 6, -155, 3, 17, c.light)) + rig('crown', [0, -157], times(5, (i) => flame(-12 + i * 6, -160))) : times(5, (i) => circle(-12 + i * 6, -136, 1.6, t.accents[0])));
    const sleeve = (s: number) => path(d`M${s * 17} -106Q${s * 33} -86 ${s * 19} -70L${s * 4} -78L${s * 5} -86Q${s * 14} -88 ${s * 12} -100Z`, s < 0 ? c.light : c.base) + line(d`M${s * 25} -84L${s * 14} -78`, c.shade, 1.4);
    const armR = sleeve(1) + circle(2, -83, 5, m.skin.base) + (p.role === 'starboy' ? line('M4 -78V-128', m.metal.shade, 2) + path('M4 -142l3.6 8 8.6 1 -6.4 6 1.8 8.6 -7.6 -4.3 -7.6 4.3 1.8 -8.6 -6.4 -6 8.6 -1Z', m.metal.light) : rect(-2, -104, 4, 22, c.light) + rig('flame', [0, -105], flame(0, -110)));
    const sized = (part: string) => scaleAbout(part, -112, t.proportions.headRatio / 0.2);
    return svg(80 * k, 192 * k, g(rig('hairBack', [0, -112], sized(hairBack), 'head') + rig('torso', [0, 0], torso) + rig('armL', [-17, -104], sleeve(-1), 'torso') + rig('head', [0, -112], sized(head), 'torso') + rig('armR', [17, -104], armR, 'torso'), { transform: `scale(${Math.round(k * 1000) / 1000})` }));
  }

  return { lucia };
}
