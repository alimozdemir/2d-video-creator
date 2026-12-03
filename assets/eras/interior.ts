/** Furniture of other times for the reading corner. Seat, table top and lamp stay at the height of their `pastel` versions. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { circle, clipped, d, ellipse, line, path, rect, rig, svg, times } from '../kit.ts';

export function lamp(t: StyleTokens, H: number, lit: boolean): string {
  const m = t.material, o = t.shading.opacity, y = -H + 34, floor = ellipse(0, -0.8, 19, 2.4, t.color.ink, { opacity: o.shadow });
  const bulb = (x: number, by: number) => (lit ? circle(x, by, 25, t.color.glow, { opacity: o.faint }) + ellipse(x, by, 4.4, 5.4, t.color.bulb) : ellipse(x, by, 3.6, 5, m.ceramic.base));
  if (t.theme === '1900s') { // oil lamp on a turned stand, glass shade and chimney
    const s = floor + line('M0 -14Q-12 -12 -15 0M0 -14Q12 -12 15 0M0 -14V-1', m.woodDark.base, 2.6) + rect(-1.6, y + 26, 3.2, -y - 38, m.woodDark.base) + [y + 34, -70, -40].map((q) => ellipse(0, q, 3.6, 2.6, m.woodDark.light)).join('') + rect(-12, y + 23, 24, 3, m.woodDark.light) + path(d`M-6 ${y + 23}L-9 ${y + 13}Q0 ${y + 5} 9 ${y + 13}L6 ${y + 23}Z`, m.metal.base) + path(d`M2 ${y + 8.6}Q6 ${y + 10} 9 ${y + 13}L6 ${y + 23}H2Z`, m.metal.shade);
    const shade = path(d`M-9 ${-H + 10}H9Q12 ${-H + 20} 21 ${y - 1}H-21Q-12 ${-H + 20} -9 ${-H + 10}Z`, m.fir.light) + path(d`M3 ${-H + 10}H9Q12 ${-H + 20} 21 ${y - 1}H9Q8 ${-H + 20} 3 ${-H + 10}Z`, m.fir.base) + (lit ? ellipse(0, y - 8, 8, 8, t.color.windowLit, { opacity: o.glow }) : '') + line(d`M-21 ${y - 1}H21`, m.metal.light, 1.4) + rect(-3, -H - 4, 6, 14, t.color.glass, 0, { opacity: o.glow }) + line(d`M-3 ${-H + 10}v-14h6v14`, m.ceramic.light, 0.8);
    return svg(96, H + 14, s + rig('bulb', [0, y + 2], bulb(0, y + 2)) + rig('shade', [0, -H], shade));
  }
  if (t.theme === '1950s') { // tripod with two cones on a brass rod
    const s = floor + path(d`M-1.500 -40L-19 0H-16.500L1 -38ZM1.500 -40L19 0H16.500L-1 -38Z`, m.woodDark.base) + line(d`M0 -40V${-H + 12}`, m.metal.base, 2) + line(d`M0 ${-H * 0.6}L24 ${-H * 0.6 - 12}`, m.metal.base, 1.6) + path(d`M22 ${-H * 0.6 - 18}L36 ${-H * 0.6 + 4}H14Z`, t.accents[3]);
    const shade = path(d`M-4 ${-H}H6L23 ${y}H-21Z`, t.accents[0]) + path(d`M2 ${-H}H6L23 ${y}H9Z`, m.falu.base) + (lit ? path(d`M-12 ${y - 8}L-1 ${-H + 8}L5 ${y - 2}Z`, t.color.windowLit, { opacity: o.glass }) : '') + rect(-21, y - 1, 44, 1.8, m.ceramic.light);
    return svg(96, H + 14, s + rig('bulb', [0, y + 2], bulb(1, y + 2)) + rig('shade', [0, -H], shade));
  }
  // 1990s: black uplighter with a glass bowl
  const s = floor + rect(-15, -4, 30, 4, m.iron.base) + rect(-1.6, -H + 22, 3.2, H - 26, m.iron.base) + rect(-4, -H * 0.62, 8, 6, m.iron.light);
  const shade = path(d`M-22 ${-H + 4}H22L9 ${-H + 24}H-9Z`, m.ceramic.base) + path(d`M8 ${-H + 4}H22L9 ${-H + 24}H4Z`, m.ceramic.shade) + (lit ? path(d`M-18 ${-H + 5}H18L10 ${-H + 14}H-10Z`, t.color.windowLit, { opacity: o.glow }) : '') + rect(-6, -H + 22, 12, 5, m.iron.base);
  return svg(96, H + 14, s + rig('bulb', [0, y + 2], lit ? circle(0, -H + 12, 27, t.color.glow, { opacity: o.faint }) + ellipse(0, -H + 3, 14, 2.4, t.color.bulb) : '') + rig('shade', [0, -H], shade));
}

export function chair(t: StyleTokens, c: Tone, pillow: boolean, part: 'all' | 'back' | 'front'): string {
  const m = t.material, o = t.shading.opacity, floor = ellipse(0, -1, 50, 3.4, t.color.ink, { opacity: o.shadow });
  const cushion = pillow ? path('M-15 -78L4 -76L5 -48L-14 -47Z', m.fabricB.base) + path('M-1 -77L4 -76L5 -48L0 -47.600Z', m.fabricB.shade) : '';
  let back: string, front: string;
  if (t.theme === '1900s') { // carved frame, buttoned back, curved legs
    const leg = (x: number, q: number, tone: string) => line(d`M${x} -18Q${x + q * 6} -10 ${x} -5Q${x - q} -1.500 ${x + q * 3} -1.500`, tone, 3.6);
    back = floor + leg(-26, -1, m.woodDark.shade) + leg(36, 1, m.woodDark.shade) + path('M-28 -18L-42 -92Q-46 -114 -30 -116Q-13 -117 -9 -100L-1 -44V-18Z', m.woodDark.base) + path('M-25 -22L-38 -92Q-41 -110 -30 -111Q-17 -112 -13 -98L-5 -46Z', c.base) + path('M-13 -98L-5 -46L-11 -42L-20 -96Q-22 -104 -25 -111Q-16 -110 -13 -98Z', c.light) + times(6, (i) => circle(-29 + (i % 2) * 8 + Math.floor(i / 2) * 4, -96 + Math.floor(i / 2) * 15, 1.3, m.metal.light)) + path('M-30 -116q-9 -8 2 -8q10 0 4 8Z', m.woodDark.light) + rect(-18, -45, 60, 13, c.base, 4) + rect(-18, -45, 60, 4, c.light, 2) + rect(-18, -33, 60, 5, m.woodDark.base) + cushion;
    front = leg(-25, -1, m.woodDark.base) + leg(30, 1, m.woodDark.base) + rect(-30, -30, 62, 13, m.woodDark.light) + path('M-12 -24q8 -5 13 0t13 0', 'none', { stroke: m.woodDark.shade, 'stroke-width': 1.4 }) + line('M-29 -30V-58Q-10 -66 18 -60Q32 -58 30 -50Q26 -45 23 -50M24 -47Q18 -38 28 -30', m.woodDark.base, 4.4) + rect(-22, -66, 36, 6, c.base, 3);
  } else if (t.theme === '1950s') { // low wooden frame with two loose cushions
    back = floor + path('M-30 0L-24 -40H-20L-27 0ZM38 0L30 -36H34L41 0Z', m.woodDark.shade) + path('M-22 -40L-42 -104L-30 -108L-4 -48Z', c.base) + path('M-30 -108L-4 -48L-10 -44L-36 -106Z', c.light) + line('M-37 -90L-25 -95M-31 -70L-17 -76', c.shade, 1.2) + path('M-20 -46H42V-34H-18Z', c.base) + path('M-20 -46H42V-42H-19Z', c.light) + rect(-22, -34, 62, 4, m.wood.shade) + cushion;
    front = path('M-34 0L-25 -62H-21L-29 0ZM40 0L27 -62H31L45 0Z', m.wood.base) + path('M-30 -66L34 -60L36 -56L-30 -60Z', m.wood.light) + path('M-30 -61L36 -56.500V-54.600L-30 -58.500Z', m.wood.shade) + rect(-27, -32, 62, 4, m.wood.base);
  } else { // a block of foam with loud fabric
    back = floor + rect(-42, -100, 34, 92, c.base, 12) + rect(-38, -96, 10, 80, c.light, 5) + rect(-18, -45, 62, 40, c.base, 8) + rect(-18, -45, 62, 7, c.light, 4) + rect(-40, -8, 82, 6, m.iron.base) + cushion;
    front = rect(-34, -62, 68, 56, c.base, 12) + rect(18, -58, 14, 50, c.shade, 6) + rect(-30, -61, 60, 8, c.light, 4) + line('M-22 -36l7 -7 7 7 7 -7 7 7', t.accents[1], 2.4) + circle(8, -22, 4, t.accents[0]) + path('M-18 -16l5 -9 5 9Z', t.accents[3]) + rect(-30, -8, 60, 6, m.iron.base);
  }
  return svg(110, 118, (part !== 'front' ? rig('back', [0, 0], back) : '') + (part !== 'back' ? rig('front', [0, 0], front) : ''));
}

/** The reader's clothes on the body shape `body`, and what lies over the legs. */
export function readerClothes(t: StyleTokens, body: string, c: Tone): { torso: string; legs: string } {
  const m = t.material, shaded = path('M4 -102Q8 -76 3 -44H20V-102Z', c.shade) + path('M-24 -100H-14Q-21 -76 -17 -44H-28Z', c.light);
  if (t.theme === '1900s') { // blouse with a shawl, a long skirt to the shoes
    const s = t.coats[1];
    return { torso: body + clipped('t', body, shaded + times(6, (i) => line(d`M${-8 + i * 3.4} -100L${-9 + i * 3.4} -46`, c.shade, 0.5)) + path('M-28 -102H2L-10 -78L-30 -66Z', t.accents[0]) + line('M1 -101L-10 -78L-29 -66', t.accents[1], 1.4)), legs: path('M-8 -58Q20 -64 46 -58Q58 -54 59 -40L64 -9Q52 -4 34 -7Q36 -32 28 -42L-10 -44Z', s.base) + path('M46 -58Q58 -54 59 -40L64 -9Q58 -6 52 -6Q54 -40 40 -59Z', s.shade) + line('M34 -11Q50 -7 63.500 -13', t.accents[1], 1.4) + line('M38 -50Q44 -30 43 -8', s.shade, 1) };
  }
  if (t.theme === '1950s') return { torso: body + clipped('t', body, shaded + path('M3 -102L8 -44H11L9 -102Z', m.ceramic.light) + times(5, (i) => circle(2.5 + i * 0.7, -92 + i * 10, 1.1, m.ceramic.light)) + line('M-28 -50H18', c.shade, 4)) + path('M-8 -104L6 -105L8 -98L-4 -95Z', m.ceramic.light), legs: path('M-8 -58L44 -59L56 -52L58 -30L34 -28L30 -42L-10 -44Z', t.coats[3].base) + path('M44 -59L56 -52L58 -30L50 -29L48 -50Z', t.coats[3].shade) + times(4, (i) => line(d`M${6 + i * 10} -58L${6 + i * 8} -43`, t.coats[3].shade, 0.8)) };
  return { torso: body + clipped('t', body, shaded + times(6, (i) => line(d`M${-25 + i * 8} -104V-42`, t.color.ink, 2.4, { opacity: t.shading.opacity.shadow }) + line(d`M-30 ${-98 + i * 10}H20`, t.color.ink, 2.4, { opacity: t.shading.opacity.shadow })) + path('M4 -104L12 -44H20V-104Z', m.ceramic.light)), legs: '' };
}
