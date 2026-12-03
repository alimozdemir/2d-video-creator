import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, clipped, d, ellipse, g, hinge, line, path, rect, rig, scaleAbout, svg, times } from '../../kit.ts';
import { seated } from '../../people/seated.ts';
import { readerClothes } from '../../eras/interior.ts';

/**
 * Seated reader in three-quarter side view, facing right. Shares its origin with `chair`:
 * place both at the same point, the reader between the chair's back and front parts.
 */
export interface ReaderParams {
  hair: 'bun' | 'long' | 'short';
  hairTone: 'hair' | 'straw' | 'wood';
  /** Index into tokens.coats, for the sweater. */
  top: number;
  /** Index into tokens.facades, for the book cover. */
  book: number;
  glasses: boolean;
  blanket: boolean;
}
export const defaults: ReaderParams = { hair: 'bun', hairTone: 'hair', top: 2, book: 0, glasses: true, blanket: true };

export function readerArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity, limb = t.proportions.limb;

  function reader(params: Partial<ReaderParams> = {}): string {
    const p = { ...defaults, ...params };
    if (t.people === 'painted') return seated(t, p);
    const c = t.coats[p.top], hair = m[p.hairTone], cover = t.facades[p.book];

    // ---- legs: thighs along the seat, shins down, wool socks and slippers
    const shin = (x: number, near: boolean) => line(d`M${x - 40} -52H${x - 5}Q${x} -51 ${x + 1} -44L${x + 3} -14`, near ? m.clothBottom.base : m.clothBottom.shade, limb * 1.12)
      + rect(x - 2.8, -17, 11.6, 11, near ? m.paper.base : m.paper.shade, 2) + rect(x - 3.6, -19, 13.2, 4, near ? m.paper.light : m.paper.base, 1.8) + times(4, (i) => line(d`M${x - 0.6 + i * 2.6} -14.500v8`, m.paper.shade, 0.5))
      + path(d`M${x - 4} -7.500Q${x + 4} -10 ${x + 10} -6.500Q${x + 20} -5 ${x + 20} -1.400H${x - 4}Z`, near ? t.accents[0] : m.falu.base) + rect(x - 4.4, -1.8, 24.6, 1.8, m.woodDark.shade, 0.8) + ellipse(x + 13, -6, 2.6, 1.8, m.paper.light);
    let legs = shin(50, false) + shin(42, true);
    if (t.theme !== 'pastel') { if (p.hair !== 'short') legs += readerClothes(t, '', c).legs; } else if (p.blanket) {
      const b = m.fabricB, shape = path('M-6 -57Q10 -62 30 -60Q50 -62 56 -52Q60 -42 60 -25Q52 -22 46 -24Q40 -21 33 -23Q33 -38 30 -43Q10 -44 -8 -44Z', b.base);
      legs += times(15, (i) => line(d`M${34 + i * 1.8} -24.500v${4.4 + (i % 3) * 0.5}`, b.light, 0.8)) + shape
        + clipped('b', shape, path('M50 -62Q56 -44 53 -20H64V-62Z', b.shade) + line('M-8 -53Q20 -57 44 -54Q50 -50 51 -22M-8 -48Q20 -52 38 -48Q44 -44 44 -22M34 -32H62M34 -40H62', m.fabricA.base, 1.5) + line('M6 -64V-40M18 -64V-40M30 -64V-40M33 -36H62M33 -28H62', m.paper.light, 0.7))
        + line('M46 -56Q40 -50 38 -42M54 -50Q49 -42 49 -30', b.shade, 0.9);
    }

    // ---- torso in a ribbed, patterned sweater
    const body = path('M-21 -46Q-26 -70 -22 -87Q-19 -99 -8 -101H0Q9 -98 11 -86Q14 -66 13 -46Z', c.base);
    let torso = t.theme !== 'pastel' ? readerClothes(t, body, c).torso : body + clipped('t', body, path('M4 -102Q8 -76 3 -44H20V-102Z', c.shade) + path('M-24 -100H-14Q-21 -76 -17 -44H-28Z', c.light)
      + times(8, (row) => times(12, (i) => line(d`M${-25 + i * 3.6} ${-70 + row * 3.4}l1.400 1.400 1.400 -1.400`, c.shade, 0.45)))
      + times(13, (i) => path(d`M${-27 + i * 3.6} -78l1.800 -3.600 1.800 3.600ZM${-27 + i * 3.6} -78l1.800 3.600 1.800 -3.600Z`, i % 2 ? m.paper.light : t.accents[0])) + line('M-28 -84H18M-28 -72.600H18', m.paper.light, 0.9));
    if (t.theme === 'pastel') torso += path('M-21.500 -50H13V-44H-21Z', c.shade) + times(12, (i) => line(d`M${-19.5 + i * 2.8} -49.500v5`, c.base, 0.7));
    torso += path('M-6 -100L-5 -107H5L6 -99Q0 -96 -6 -100Z', m.skin.shade) + path('M-11 -100.500Q-9 -105 -4 -104Q2 -102 7 -103.500Q10 -101 8 -98Q-1 -94 -11 -100.500Z', c.light) + line('M-8 -101.500l1 3M-4 -101.500l.5 4M0 -100.500v3.600M4 -101.500l-.4 3.500', c.shade, 0.5);

    // ---- far arm goes behind the book
    const armL = line('M6 -90Q22 -76 35 -82', c.shade, limb * 0.92) + rect(31.5, -87.5, 4.4, 9.4, c.base, 1.6) + ellipse(39.4, -85, 4, 3.6, m.skin.shade) + times(3, (i) => line(d`M40.6 ${-88 + i * 2.2}l2.2 -1`, m.skin.shade, 1.9));

    // ---- book: far page, the page that turns, then the near cover
    const block = path('M36 -75.500L44.500 -101Q36 -107.500 28.500 -107L20.500 -82Q28 -81 36 -75.500Z', m.paper.light);
    const text = times(8, (i) => line(d`M${27.8 + (7 - i) * 0.9 - 5} ${-85.5 - (7 - i) * 2.5 + 0.4}l${i === 3 ? 7 : 10.5} 3.600`, m.paper.shade, 0.55));
    const bookBack = path('M36.500 -74L46 -102.500Q37 -109.500 27.500 -109L19 -82.500Q28 -81 36.500 -74Z', cover.shade) + block + text;
    const pageShape = path('M36 -75.500L44.500 -101Q34 -105.500 24 -102.500L16 -78Q27 -80 36 -75.500Z', m.paper.base) + line('M34.500 -77Q27 -80.500 18.500 -79', m.paper.shade, 0.5);
    const near = path('M36.500 -74L46 -102.500Q34 -104 20 -97.500L10.500 -69.500Q24 -75.500 36.500 -74Z', cover.base) + path('M36.500 -74L46 -102.500Q43.500 -103 41 -102.800L31.500 -74.300Q34 -74.400 36.500 -74Z', cover.shade) + line('M19.500 -97L10.800 -71Q22 -76 33 -75.500', m.paper.light, 0.8) + line('M22.500 -94.500Q31 -98.500 40 -99.500L32.800 -78Q24 -78 15.500 -74.500Z', m.metal.light, 0.6) + path('M27.800 -91.500l1.200 2.600 3 -.2 -2 2.400 1 2.800 -2.800 -1.200 -2.600 1.800 .3 -3 -2.400 -1.800 3 -.6Z', m.metal.light);
    const bookmark = line('M40 -101.500q4 -5 2.500 -9.500', t.accents[0], 1.3);

    // ---- near arm: elbow on the armrest, hand under the cover
    const armR = line('M-13 -90Q-15 -68 0 -65.500Q10 -66 17 -72', c.base, limb * 1.05) + line('M-17 -88Q-19 -70 -6 -63.500', c.light, 1.4) + line('M-7 -84Q-8 -73 1 -71.500', c.shade, 1) + (t.theme !== 'pastel' ? '' : times(4, (i) => line(d`M${-18.2 + i * 0.3 + (i > 1 ? 1 : 0)} ${-84 + i * 4}q4 1.600 9.600 .4`, i === 1 ? m.paper.light : c.shade, i === 1 ? 1.3 : 0.5)))
      + g(rect(-2.4, -5.2, 5, 10.4, c.light, 1.8) + line('M-1 -4v8M1 -4v8', c.shade, 0.45), { transform: 'translate(16.5 -71.6) rotate(-38)' }) + ellipse(21.500, -75, 4.4, 3.5, m.skin.base) + line('M22 -77.500l4.400 -3.200M24 -75.500l4.600 -2.400M24.500 -73.500l4 -1.600', m.skin.base, 2) + line('M20.500 -77.500l1.600 -4.600', m.skin.light, 2);

    // ---- head, bent toward the page
    let head = '';
    if (p.hair === 'bun') head += circle(-14.5, -128, 7, hair.base) + path('M-11 -134Q-7.500 -128 -11.500 -122Q-7 -123 -7.500 -128T-11 -134Z', hair.shade) + line('M-19 -130q4 -4 8 -1M-19.500 -126q4 -2.600 9 .6', hair.light, 0.7) + line('M-22 -133l14 9', m.metal.light, 0.9);
    if (p.hair === 'long') head += path('M-15 -122Q-22 -104 -19 -86Q-10 -84 -6 -90Q-2 -102 2 -108Z', hair.shade);
    head += circle(0, -117, 16.5, m.skin.base) + path('M6 -101.600A16.500 16.500 0 0 1 -8 -102.600Q4 -104 10 -112Q14 -116 16.300 -119A16.500 16.500 0 0 1 6 -101.600Z', m.skin.shade);
    head += path('M15.600 -118.500Q20 -114.500 17.800 -112.600Q15.800 -111.800 14.600 -113.400Z', m.skin.base) + ellipse(7, -109.500, 3.4, 2.2, m.fabricA.light, { opacity: o.glow }) + line('M8.200 -105.600q2.400 1.200 4.600 -.6', m.fabricA.shade, 0.9);
    head += line('M3.600 -114.600q2.200 1.800 4.400 .2M11.800 -114.800q1.400 1.400 3 0', t.color.ink, 1.1) + line('M2.600 -120.400q2.600 -1.800 5.400 -.6M11.600 -120.800q1.800 -1 3.200 .2', hair.shade, 0.9);
    if (p.glasses) head += circle(5.800, -114.600, 4, 'none', { stroke: m.iron.base, 'stroke-width': 0.8 }) + circle(14, -114.800, 3.2, 'none', { stroke: m.iron.base, 'stroke-width': 0.8 }) + line('M1.800 -115L-6 -117', m.iron.base, 0.8);
    head += path('M-16 -113Q-20 -134 0 -135Q15 -135 16.500 -121Q12 -127.500 5 -127.500Q0 -121 -4.500 -118.500Q-5 -111 -7.500 -107Q-14 -105.500 -16 -113Z', hair.base) + path('M-16 -113Q-18 -122 -13 -129Q-14 -118 -7.500 -107Q-14 -105.500 -16 -113Z', hair.shade) + line('M-11 -129Q-2 -134 8 -131M-12.500 -124Q-4 -130 3 -129', hair.light, 0.8);
    if (p.hair === 'long') head += path('M-15 -117Q-19 -100 -15 -88Q-9 -86 -6.500 -92Q-9 -100 -4.500 -118Z', hair.base) + line('M-12.500 -112Q-15 -100 -12 -90', hair.light, 0.7);
    head += ellipse(-4.600, -113, 2.600, 3.600, m.skin.base) + line('M-5 -114.800q1.400 1.400 0 3.200', m.skin.shade, 0.6) + circle(-4.800, -108.600, 0.8, m.metal.light);
    head = scaleAbout(head, -101, t.proportions.headRatio / 0.2);

    return svg(150, 142, rig('legs', [-10, -50], legs) + rig('torso', [-4, -46], torso) + rig('armL', [6, -90], armL, 'torso')
      + rig('book', [36, -75], bookBack + rig('page', [36, -75.5], pageShape, 'book', hinge([8.5, -25.5], [-20, -2.5], [-7, -21], [-15.5, -6.5])) + near + bookmark, 'torso') + rig('head', [0, -102], g(head, { transform: 'rotate(7 0 -102)' }), 'torso') + rig('armR', [-13, -90], armR, 'torso'));
  }

  return { reader };
}
