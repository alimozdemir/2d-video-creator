import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, clipped, d, ellipse, line, path, rect, rig, svg, times } from '../../kit.ts';
import * as era from '../../eras/interior.ts';

/** Reading armchair seen from the side, facing right. Seat top is 45 cm up at x = 0. */
export interface ChairParams {
  /** Index into tokens.facades, for the upholstery. */
  fabric: number;
  pillow: boolean;
  /** Draw `back`, place a sitter, then draw `front` so the near armrest covers the hips. */
  part: 'all' | 'back' | 'front';
}
export const defaults: ChairParams = { fabric: 2, pillow: true, part: 'all' };

export function chairArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity, k = t.proportions.chunk;

  function chair(params: Partial<ChairParams> = {}): string {
    const p = { ...defaults, ...params };
    const c = t.facades[p.fabric];
    if (t.theme !== 'pastel') return era.chair(t, c, p.pillow, p.part);
    const leg = (x: number, lean: number, tone: string) => path(d`M${x - 2.6 * k} -16H${x + 2.6 * k}L${x + lean + 1.4 * k} 0H${x + lean - 1.4 * k}Z`, tone) + rect(x + lean - 1.5 * k, -2.4, 3 * k, 2.4, m.metal.base, 0.4);

    let back = ellipse(0, -1, 50, 3.4, t.color.ink, { opacity: o.shadow }) + leg(-26, -3, m.woodDark.shade) + leg(34, 2, m.woodDark.shade);
    // far armrest
    back += path('M-20 -20V-62Q-18 -71 -8 -71H30Q42 -71 42 -61Q42 -54 36 -52V-20Z', c.shade) + line('M-12 -66H30Q36 -66 37 -61', c.base, 1.4);
    // backrest: outer shell, inner tufted face, wing
    back += path('M-30 -18L-45 -88Q-48 -110 -30 -112Q-14 -113 -10 -100L-2 -44V-18Z', c.base) + path('M-30 -18L-45 -88Q-48 -110 -30 -112Q-38 -106 -35 -88L-22 -18Z', c.shade);
    back += path('M-30 -109Q-15 -110 -12 -99L-4 -46H-17L-30 -90Q-34 -106 -30 -109Z', c.light);
    back += times(4, (i) => times(i % 2 ? 1 : 2, (j) => { const x = -24 + i * 3.4 + j * 8 + (i % 2) * 4, y = -97 + i * 12; return line(d`M${x} ${y}l-4 6M${x} ${y}l4 6M${x} ${y}l-4 -5M${x} ${y}l4 -5`, c.base, 0.8) + circle(x, y, 1.1, m.metal.base); }));
    back += line('M-41 -103Q-33 -115 -20 -110Q-12 -107 -10 -98L-2 -50', c.shade, 1);
    // seat cushion
    back += rect(-18, -45, 62, 15, c.base, 5) + path('M-12 -45H38Q44 -45 44 -40Q20 -42 -18 -40Q-18 -45 -12 -45Z', c.light) + line('M-14 -33.500H42', c.shade, 0.9);
    if (p.pillow) back += path('M-15 -78Q-4 -82 4 -74Q8 -60 5 -47Q-6 -43 -14 -47Q-12 -62 -15 -78Z', m.fabricB.base) + path('M4 -74Q8 -60 5 -47Q2 -46 -1 -45Q3 -60 -2 -79Q2 -78 4 -74Z', m.fabricB.shade) + line('M-10 -72q6 3 12 0M-9 -64q7 3 13 0M-9 -56q7 3 13 0', m.paper.light, 1);

    // near side: rolled arm with nail trim and piping
    const side = path('M-31 -15V-50Q-30 -62 -18 -62H20Q34 -62 34 -51Q34 -44 29 -42V-15Z', c.base);
    let front = leg(-25, -3, m.woodDark.base) + leg(26, 2, m.woodDark.base) + side;
    front += clipped('side', side, path('M20 -62H40V-10H14Q24 -34 20 -62Z', c.shade) + times(12, (i) => line(d`M${-31 + i * 5.4} -15v-34`, c.shade, 0.35)) + rect(-34, -20, 72, 6, c.shade, 0, { opacity: o.glow }));
    front += path('M-20 -62H22Q31 -62 33 -55Q18 -57 -31 -53Q-29 -62 -20 -62Z', c.light) + line('M-30 -53Q0 -56 29 -53', c.shade, 0.8);
    front += circle(26.500, -52.500, 8.2, c.light) + circle(26.500, -52.500, 5.4, c.base) + circle(26.500, -52.500, 1.4, m.metal.light) + times(10, (i) => { const a = (i / 10) * Math.PI * 2; return circle(26.500 + 6.9 * Math.cos(a), -52.500 + 6.9 * Math.sin(a), 0.6, m.metal.light); });
    front += times(15, (i) => circle(-29 + i * 4.1, -17, 0.75, m.metal.light)) + line('M-31 -14.500H29', m.woodDark.base, 2.4);
    return svg(110, 118, (p.part !== 'front' ? rig('back', [0, 0], back) : '') + (p.part !== 'back' ? rig('front', [0, 0], front) : ''));
  }

  return { chair };
}
