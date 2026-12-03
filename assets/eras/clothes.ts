/**
 * Clothes of other times, for the standing and the walking figure. Joints stay where the animation expects them:
 * standing: hips y -62, shoulders (±20.5, -121.5). Walking, facing right: hip (0, -74), knee (1, -43), ankle (0, -11), shoulder (-1, -120).
 */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { circle, d, ellipse, line, path, rect, rig, times } from '../kit.ts';

export interface Outfit { coat: Tone; coatIndex: number; accent: string; child: boolean; lady: boolean; seed: number }
/** How an arm is dressed. `w` is its thickness, `puff` draws something over the shoulder. */
export interface Sleeve { w: number; cuff: string | null; cuffFar: string | null; hand: string; puff?: (x: number, y: number, tone: string, edge: string) => string; stripe?: string }
export interface Front { leg(x: number, dx: number, shade: boolean): string; torso: string; /** Lies over the arms. */ cape?: string; sleeve: Sleeve }
export interface Side { leg(near: boolean): { thigh: string; shin: string; foot: string }; torso: string; /** Hangs from the waist and swings with the steps. */ skirt: string; /** Lies over the near arm. */ cape?: string; sleeve: Sleeve }

export function frontClothes(t: StyleTokens, w: Outfit, back: boolean, look: number, apron: boolean): Front {
  const m = t.material, o = t.shading.opacity, { coat: c, accent: acc, child, lady, seed } = w, n = look * 4;
  /** Mirrors a right half given as "x y" pairs from the top down into a closed shape with its shaded side. */
  const body = (pts: [number, number][], tone: Tone, from = 0.36) => {
    const right = pts.map(([x, y]) => d`L${x} ${y}`).join(''), left = [...pts].reverse().map(([x, y]) => d`L${-x} ${y}`).join(''), [x0, y0] = pts[0];
    return path(d`M${-x0} ${y0}` + right + left + 'Z', tone.base) + path(d`M${x0 * from} ${y0}` + right + [...pts].reverse().map(([x, y]) => d`L${x * from} ${y}`).join('') + 'Z', tone.shade) + path([...pts].map(([x, y], i) => d`${i ? 'L' : 'M'}${-x} ${y}`).join('') + [...pts].reverse().map(([x, y]) => d`L${-x + Math.min(4, x * 0.2)} ${y}`).join('') + 'Z', tone.light);
  };
  const button = (x: number, y: number, r = 1.9) => circle(x, y, r, m.metal.light);
  const toe = back ? 0 : look * 5;
  const shoe = (a: number, color: string, sole: string, half = 6.4, high = 9) => path(d`M${a - half} ${-high - 4}H${a + half}V${-high + 1}L${a + half + Math.max(0, toe)} -4V-1.500H${a - half + Math.min(0, toe)}V-4L${a - half} ${-high + 1}Z`, color) + rect(a - half + Math.min(0, toe) - 0.5, -2.4, half * 2 + Math.abs(toe) + 1, 2.4, sole);

  if (t.theme === '1900s') {
    const cloth = lady ? c : m.granite, leather = m.woodDark;
    const leg = (x: number, dx: number, shade: boolean) => {
      const a = x + dx, tone = child ? m.iron : cloth;
      return line(d`M${x} -62L${a} -14`, shade ? tone.shade : child ? tone.light : tone.base, child ? 9 : 11) + shoe(a, shade ? t.color.ink : leather.shade, t.color.ink) + (child || lady ? path(d`M${a - 5.6} -22h11.200v12h-11.200Z`, leather.shade) + times(3, (i) => line(d`M${a - 2 + n * 0.3} ${-20 + i * 3.4}h4`, m.ceramic.shade, 0.8)) : '');
    };
    const glove = lady ? acc : leather.base;
    if (lady) {
      const s = c, hem = -9;
      // a bell skirt to the ankle, then a short fitted jacket
      let torso = path(d`M-13 -94Q-19 -78 -25 -52Q-31 -26 -35 ${hem}Q0 ${hem + 7} 35 ${hem}Q31 -26 25 -52Q19 -78 13 -94Z`, s.base) + path(d`M5 -94H13Q19 -78 25 -52Q31 -26 35 ${hem}Q26 ${hem + 3.4} 15 ${hem + 4}Q15 -50 5 -94Z`, s.shade) + path(d`M-13 -94Q-19 -78 -25 -52Q-31 -26 -35 ${hem}L-29 ${hem + 1.6}Q-24 -40 -9 -94Z`, s.light);
      torso += line(d`M-8 -86Q-14 -40 -15 ${hem + 3}M3 -86Q4 -40 2 ${hem + 4}M11 -86Q19 -40 23 ${hem + 2}`, s.shade, 1.3) + line(d`M-34 ${hem - 6}Q0 ${hem + 1} 34 ${hem - 6}`, acc, 2.4) + line(d`M-33 ${hem - 11}Q0 ${hem - 4} 33 ${hem - 11}`, acc, 1.1);
      torso += path('M-11 -133Q-21 -131 -22 -114Q-19 -98 -13.500 -92Q-20 -84 -22 -77Q0 -71 22 -77Q20 -84 13.500 -92Q19 -98 22 -114Q21 -131 11 -133Z', s.base) + path('M5 -133H11Q21 -131 22 -114Q19 -98 13.500 -92Q20 -84 22 -77Q16 -75 9 -74.500Q4 -90 10 -104Q12 -120 5 -133Z', s.shade) + line('M-13.500 -92Q0 -87 13.500 -92', s.shade, 2);
      if (back) torso += line('M0 -128V-92', s.shade, 1.3) + path('M-11 -88Q-16 -74 -10 -66H10Q16 -74 11 -88Z', s.light) + path('M0 -86l-10 -6v11ZM0 -86l10 -6v11Z', acc);
      else torso += path(d`M${n - 8} -130L${n} -101L${n + 8} -130Z`, m.ceramic.light) + path(d`M${n - 12} -131L${n - 8} -131L${n} -101L${n - 2} -95L${n - 13} -117Z`, s.light) + path(d`M${n + 12} -131L${n + 8} -131L${n} -101L${n + 2} -95L${n + 13} -117Z`, s.base) + times(3, (i) => button(n - 4, -95 + i * 6, 1.4) + button(n + 4, -95 + i * 6, 1.4));
      if (apron && !back) torso += path(d`M-11 -93H11L21 ${hem - 10}Q0 ${hem - 5} -21 ${hem - 10}Z`, m.ceramic.light) + path(d`M5 -93H11L21 ${hem - 10}L12 ${hem - 8}Z`, m.ceramic.base);
      // fur collar
      torso += times(7, (i) => { const a = Math.PI * (0.06 + (i * 0.88) / 6); return circle(-14.5 * Math.cos(a), -133 + 5.4 * Math.sin(a), 4.6, i % 2 ? m.wood.light : m.wood.base); });
      return { leg, torso, sleeve: { w: 8.6, cuff: m.wood.base, cuffFar: m.wood.shade, hand: glove, puff: (x, y, tone, edge) => ellipse(x + Math.sign(x) * 0.8, y + 4, 8.6, 10, tone) + line(d`M${x - 3} ${y - 2}q-3 5 -1.500 10`, edge, 1) } };
    }
    if (child) {
      const hem = -42;
      let torso = path(d`M-12 -133Q-22 -131 -22 -112L-28 ${hem}Q0 ${hem + 6} 28 ${hem}L22 -112Q22 -131 12 -133Z`, c.base) + path(d`M10 -133Q22 -131 22 -112L28 ${hem}Q20 ${hem + 4} 11 ${hem + 4}Q16 -90 8 -133Z`, c.shade) + line(d`M-26 ${hem - 4}Q0 ${hem + 2} 26 ${hem - 4}`, acc, 2);
      const cape = path('M-11 -125Q-28 -124 -31 -101Q0 -92 31 -101Q28 -124 11 -125Z', c.light) + path('M8 -125H11Q28 -124 31 -101Q22 -97 13 -96Q16 -112 8 -125Z', c.base) + line('M-30 -103Q0 -94 30 -103', acc, 1.6) + rect(-12, -126, 24, 6, m.ceramic.light, 3) + (back ? '' : path(d`M${n} -118l-8 -4v9ZM${n} -118l8 -4v9Z`, acc));
      torso += back ? line(d`M0 -96V${hem + 3}`, c.shade, 1.3) : times(3, (i) => button(n - 4.5, -90 + i * 13) + button(n + 4.5, -90 + i * 13)) ;
      return { leg, torso, cape, sleeve: { w: 8.6, cuff: c.shade, cuffFar: c.shade, hand: acc } };
    }
    // frock coat, waistcoat and muffler
    const hem = -40 - (seed % 2) * 6;
    let torso = path(d`M-12 -133Q-24 -131 -24 -113L-19.500 -92L-26 ${hem}Q0 ${hem + 4} 26 ${hem}L19.500 -92L24 -113Q24 -131 12 -133Z`, c.base) + path(d`M8 -133H12Q24 -131 24 -113L19.500 -92L26 ${hem}Q19 ${hem + 2.4} 12 ${hem + 3}Q8 -70 11 -92Q14 -114 8 -133Z`, c.shade) + path(d`M-12 -133Q-24 -131 -24 -113L-19.500 -92L-26 ${hem}L-21.500 ${hem + 1}L-15 -92Q-21 -116 -9 -133Z`, c.light) + line('M-19.500 -92Q0 -88 19.500 -92', c.shade, 1.4);
    if (back) torso += line(d`M0 -128V-92M0 -90L-1 ${hem + 3}M-9 -128Q-12 -106 -8 -92M9 -128Q12 -106 8 -92`, c.shade, 1.3) + button(-5, -90) + button(5, -90) + rect(-12, -138, 24, 8, m.iron.base, 3);
    else torso += path(d`M${n - 8} -132L${n} -92L${n + 8} -132Z`, m.ceramic.light) + path(d`M${n - 6} -121L${n} -90L${n + 6} -121L${n} -115Z`, m.granite.shade) + path(d`M${n - 12} -133L${n - 7} -133L${n} -99L${n - 1} -88L${n - 14} -112L${n - 10} -115L${n - 15} -118Z`, m.iron.base) + path(d`M${n + 12} -133L${n + 7} -133L${n} -99L${n + 1} -88L${n + 14} -112L${n + 10} -115L${n + 15} -118Z`, m.iron.shade) + times(3, (i) => button(n - 5, -86 + i * 9) + button(n + 6, -86 + i * 9)) + path(d`M-12 -137Q0 -131 12 -137L11 -128Q0 -124 -11 -128Z`, acc) + path(d`M${n - 1} -129l-6 14 5 -1 2 3 4 -15Z`, acc) + line(d`M${n + 5} -84q7 3 13 -1`, m.metal.light, 0.9);
    if (apron && !back) torso += path(d`M-15 -95H15L21 ${hem - 6}H-21Z`, m.ceramic.light) + path(d`M7 -95H15L21 ${hem - 6}H11Z`, m.ceramic.base);
    return { leg, torso, sleeve: { w: 9.6, cuff: c.shade, cuffFar: c.shade, hand: glove } };
  }

  if (t.theme === '1950s') {
    const trousers = m.granite;
    const leg = (x: number, dx: number, shade: boolean) => {
      const a = x + dx;
      if (lady) return path(d`M${x - 6} -62H${x + 6}L${a + 3.4} -10H${a - 3.4}Z`, shade ? m.skin.shade : m.skin.base) + path(d`M${a - 4.6} -12L${a + 4.6} -12L${a + 4 + Math.max(0, toe)} -3L${a + 5 + Math.max(0, toe) * 1.3} 0H${a - 5 + Math.min(0, toe) * 1.3}L${a - 4 + Math.min(0, toe)} -3Z`, shade ? m.falu.shade : m.falu.base);
      if (child) return line(d`M${x} -62L${a} -14`, shade ? m.ceramic.shade : m.ceramic.base, 8.5) + line(d`M${a - 3.6} -33h7.200`, acc, 2, { 'stroke-linecap': 'butt' }) + shoe(a, shade ? m.woodDark.shade : m.woodDark.base, t.color.ink);
      return path(d`M${x - 8} -64H${x + 8}L${a + 7.6} -8H${a - 7.6}Z`, shade ? trousers.shade : trousers.base) + line(d`M${x} -62L${a + n * 0.4} -9`, shade ? m.iron.light : trousers.shade, 1) + shoe(a, t.color.ink, m.woodDark.shade, 6.4, 6);
    };
    if (lady) {
      const hem = -44 - (seed % 3) * 3;
      // swing coat: narrow shoulders, straight lines down to a wide hem
      let torso = body([[10, -133], [20, -127], [24, -104], [38, hem]], c);
      if (back) torso += line(d`M0 -126V${hem}M-8 -120L-20 ${hem}M8 -120L20 ${hem}`, c.shade, 1.4) + rect(-11, -99, 22, 4, c.shade) + path('M-16 -134L16 -134L19 -121L0 -116L-19 -121Z', c.light);
      else torso += line(d`M${n + 2} -118L${n + 1} ${hem}`, c.shade, 1.5) + times(3, (i) => circle(n + 7, -108 + i * 17, 3.4, i % 1 ? acc : m.ceramic.light) + circle(n + 7, -108 + i * 17, 1.2, c.shade)) + path(d`M${n} -130L-18 -134L-22 -120L${n - 4} -114Z`, c.light) + path(d`M${n} -130L18 -134L22 -120L${n + 5} -114Z`, c.light) + path(d`M-24 -82l12 4 -1.500 4 -12 -4ZM24 -82l-10 4 1 4 11 -4Z`, c.shade);
      if (apron && !back) torso += path(d`M-14 -100H14L22 ${hem + 6}H-22Z`, m.ceramic.light) + times(5, (i) => rect(-19 + i * 8, hem + 1, 4, 5, acc));
      return { leg, torso: torso + path('M-11 -138H11L12 -129L-12 -129Z', acc), sleeve: { w: 10.4, cuff: c.light, cuffFar: c.shade, hand: m.ceramic.light } };
    }
    if (child) {
      const hem = -54;
      let torso = body([[11, -133], [21, -127], [23, -106], [29, hem]], c);
      torso += back ? line(d`M0 -124V${hem}`, c.shade, 1.3) + rect(-9, -94, 18, 4, c.shade) : line(d`M${n} -124V${hem}`, c.shade, 1.3) + times(3, (i) => button(n - 4.5, -112 + i * 15, 2.2) + button(n + 4.5, -112 + i * 15, 2.2)) + path(d`M${n} -133L-15 -135L-15 -126L${n - 2} -122ZM${n} -133L15 -135L15 -126L${n + 2} -122Z`, m.ceramic.light);
      return { leg, torso, sleeve: { w: 9.4, cuff: c.shade, cuffFar: c.shade, hand: acc } };
    }
    // trench coat with belt
    const hem = -44 - (seed % 2) * 5;
    let torso = body([[11, -133], [25, -127], [23.5, -90], [27, hem]], c) + path('M-24 -93H24V-87H-24Z', c.shade);
    if (back) torso += path('M-25 -126L25 -126L22 -108L0 -103L-22 -108Z', c.light) + line(d`M0 -86V${hem}`, c.shade, 1.4) + path('M-13 -138H13L17 -129H-17Z', c.light);
    else torso += path(d`M${n - 7} -132L${n} -108L${n + 7} -132Z`, m.ceramic.light) + path(d`M${n - 2.4} -130H${n + 2.4}L${n + 1.6} -108L${n} -105L${n - 1.6} -108Z`, acc) + path(d`M${n - 7} -135L-19 -132L-18 -118L${n - 11} -117L${n} -100Z`, c.light) + path(d`M${n + 7} -135L19 -132L18 -118L${n + 12} -117L${n} -100Z`, c.base) + line(d`M${n + 7} -135L19 -132L18 -118L${n + 12} -117L${n} -100V${hem}`, c.shade, 1.2) + times(2, (i) => button(n - 7, -101 + i * 22) + button(n + 8, -101 + i * 22)) + rect(n - 4.5, -94.5, 9, 9, m.metal.base) + rect(n - 2.2, -92.2, 4.4, 4.4, c.shade) + line('M-20 -76L-11 -72M20 -76L11 -72', c.shade, 2.4);
    if (apron && !back) torso += path(d`M-15 -112H15L19 ${hem + 6}H-19Z`, m.ceramic.light) + times(4, (i) => line(d`M${-12 + i * 8} -110L${-15 + i * 10} ${hem + 5}`, acc, 1.6));
    return { leg, torso, sleeve: { w: 11, cuff: c.shade, cuffFar: c.shade, hand: m.woodDark.base } };
  }

  // 1990s: puffer jacket or shell jacket over baggy jeans and big trainers
  const denim = seed % 3 ? m.clothBottom : m.granite;
  const leg = (x: number, dx: number, shade: boolean) => {
    const a = x + dx, q = shade ? denim.shade : denim.base, l = a - 8.6 + Math.min(0, toe * 1.2), e = a + 8.6 + Math.max(0, toe * 1.2);
    return path(d`M${x - 9.6} -74H${x + 9.6}L${a + 10.4} -10H${a - 10.4}Z`, q) + line(d`M${a - 8} -17L${a + 7} -14M${a - 7} -12L${a + 8} -10.500`, shade ? t.color.ink : denim.shade, 1, shade ? { opacity: o.shadow } : {})
      + rect(l, -11, e - l, 8.4, shade ? m.ceramic.base : m.ceramic.light, 4) + rect(l - 0.6, -4, e - l + 1.2, 4, shade ? m.ceramic.shade : m.ceramic.base, 2) + (back ? rect(a - 2, -10, 4, 5, acc) : line(d`M${a - 5 + toe} -5l5 -4M${a - 1 + toe} -5l5 -4`, acc, 1.6));
  };
  const hem = -76 + (lady ? 0 : 4), shell = seed % 2 === 1;
  let torso = path(d`M-13 -134Q-28 -132 -29.500 -118L-30 ${hem - 3}Q-30 ${hem + 2} -25 ${hem + 2}H25Q30 ${hem + 2} 30 ${hem - 3}L29.500 -118Q28 -132 13 -134Z`, c.base) + path(d`M10 -134H13Q28 -132 29.500 -118L30 ${hem - 3}Q30 ${hem + 2} 25 ${hem + 2}H12Q15 -100 10 -134Z`, c.shade);
  if (shell) torso += path(d`M-29 -121L-10 -102L2 -114L14 -102L29 -121L29.500 -113L14 -93L2 -105L-10 -93L-29.500 -113Z`, acc) + path('M-13 -134Q-28 -132 -29.200 -121L-10 -102L2 -114L14 -102L29.200 -121Q28 -132 13 -134Z', m.ceramic.light) + path('M10 -134H13Q28 -132 29.200 -121L14 -102L11.500 -104.500Z', m.ceramic.shade);
  else torso += path('M-13 -134Q-28 -132 -29.500 -118L-29.700 -109H29.700L29.500 -118Q28 -132 13 -134Z', acc) + path('M10 -134H13Q28 -132 29.500 -118L29.700 -109H13Q13 -122 10 -134Z', t.color.ink, { opacity: o.shadow }) + times(4, (i) => { const y = -119 + i * 12; return y > hem - 4 ? '' : line(d`M-29 ${y}Q-15 ${y + 3} 0 ${y}T29 ${y}`, i ? c.shade : t.color.ink, 1.5, i ? {} : { opacity: o.shadow }) + (i ? line(d`M-26 ${y + 3.4}q6 2 11 1`, c.light, 1.6) : ''); });
  torso += rect(-26, hem - 1, 52, 5, shell ? m.iron.base : c.shade, 2);
  if (back) torso += seed % 4 === 2 ? rect(-18, -126, 36, 42, m.iron.light, 7) + rect(-13, -106, 26, 19, m.iron.base, 4) + line('M-13 -101h26', acc, 1.6) : shell ? '' : rect(-8, -126, 16, 8, m.ceramic.light, 1);
  else torso += line(d`M${n} -130V${hem + 3}`, m.iron.base, 1.8) + rect(n - 1.4, -127, 2.8, 6, m.metal.light) + line(d`M-22 ${hem - 12}l10 4M22 ${hem - 12}l-9 4`, shell ? m.iron.base : c.shade, 1.8) + (shell ? '' : rect(n + 9, -117, 9, 4.4, m.ceramic.light));
  torso += rect(-15, -140, 30, 13, shell ? m.ceramic.base : acc, 5) + (back ? '' : line(d`M${n} -139v11`, m.iron.base, 1.6));
  if (apron && !back) torso += path('M-16 -116h32l3 62h-38Z', m.iron.light) + rect(-11, -110, 22, 8, acc);
  return { leg, torso, sleeve: { w: 13, cuff: shell ? m.iron.base : c.shade, cuffFar: shell ? m.iron.base : c.shade, hand: acc, stripe: shell ? acc : undefined } };
}

export function sideClothes(t: StyleTokens, w: Outfit, length: number): Side {
  const m = t.material, o = t.shading.opacity, { coat: c, accent: acc, child, lady, seed } = w;
  const button = (x: number, y: number, r = 1.7) => circle(x, y, r, m.metal.light);
  const shoe = (near: boolean, upper: Tone, sole: string, high = -13) => circle(0, -11, 5.6, near ? upper.base : upper.shade) + path(d`M-6 ${high}H6V-10L15 -6.500Q17 -5 16.500 -2.400H-6.500Z`, near ? upper.base : upper.shade) + rect(-7, -2.6, 23.6, 2.6, sole);

  if (t.theme === '1900s') {
    const trousers = child ? m.iron : lady ? c : m.granite, leather = { light: m.woodDark.base, base: m.woodDark.shade, shade: t.color.ink };
    const leg = (near: boolean) => { const q = near ? (child ? trousers.light : trousers.base) : trousers.shade, k = child ? 9 : 11; return { thigh: line('M0 -74L1 -43', q, k + 1.6), shin: line('M1 -43L0 -14', q, k) + (child || lady ? rect(-5.6, -24, 11.2, 14, near ? leather.base : leather.shade) : ''), foot: shoe(near, leather, t.color.ink) }; };
    if (lady) {
      const hem = -10;
      // the skirt falls straight in front and runs out behind
      const skirt = path(d`M-12 -95Q-23 -84 -28 -58Q-35 -28 -42 ${hem - 1}Q-4 ${hem + 6} 39 ${hem}Q35 -58 12 -95Z`, c.base) + path(d`M4 -95H12Q35 -58 39 ${hem}Q25 ${hem + 2.4} 13 ${hem + 3}Q14 -50 4 -95Z`, c.shade) + path(d`M-12 -95Q-23 -84 -28 -58Q-35 -28 -42 ${hem - 1}L-35 ${hem + 0.6}Q-26 -50 -9 -95Z`, c.light) + line(d`M-7 -86Q-14 -46 -19 ${hem + 2.6}M0 -86Q2 -46 0 ${hem + 3.6}`, c.shade, 1.3) + line(d`M-40 ${hem - 7}Q-4 ${hem} 35 ${hem - 6}`, acc, 2.4) + line(d`M-38 ${hem - 12}Q-4 ${hem - 5} 33 ${hem - 11}`, acc, 1.1);
      let torso = path('M-8 -133Q-17 -129 -16.500 -112Q-16 -98 -12 -93L-21 -80Q-6 -72 15 -78L12 -93Q17 -104 17 -113Q15 -129 7 -133Z', c.base) + path('M3 -133H7Q15 -129 17 -113Q17 -104 12 -93L15 -78Q11 -76.600 7 -76Q4 -92 8 -104Q9 -122 3 -133Z', c.shade) + line('M-12 -93Q0 -89 12 -93', c.shade, 1.8) + times(4, (i) => button(13.6 - Math.abs(i - 1) * 0.8, -113 + i * 6.4, 1.3));
      torso += times(6, (i) => { const u = i / 5; return circle(-12 + u * 23, -131.5 + Math.sin(u * Math.PI) * 3.4, 4.8, i % 2 ? m.wood.light : m.wood.base); });
      return { leg, skirt, torso, sleeve: { w: 8.6, cuff: m.wood.base, cuffFar: m.wood.shade, hand: acc, puff: (x, y, tone, edge) => ellipse(x, y + 4, 9.4, 10.6, tone) + line(d`M${x - 5} ${y + 10}q5 4 10 0M${x - 4} ${y - 2}q-2.500 4 -1.500 8`, edge, 1) } };
    }
    if (child) {
      const hem = -46, torso = path(d`M-8 -133Q-17 -129 -17.500 -110L-23 ${hem}Q0 ${hem + 5} 25 ${hem}L17 -110Q15 -129 7 -133Z`, c.base) + path(d`M3 -133H7Q15 -129 17 -110L25 ${hem}Q17 ${hem + 2.4} 9 ${hem + 3}Q12 -92 3 -133Z`, c.shade) + line(d`M-22 ${hem - 4}Q0 ${hem + 1} 24 ${hem - 4}`, acc, 2) + times(3, (i) => button(15 + i * 1.4, -90 + i * 12));
      return { leg, skirt: '', torso, sleeve: { w: 8.6, cuff: c.shade, cuffFar: c.shade, hand: acc }, cape: path('M-9 -125Q-20 -119 -21 -100Q0 -93 20 -101Q18 -120 8 -125Z', c.light) + path('M3 -125H8Q18 -120 20 -101Q14 -98.500 8 -97.500Q10 -112 3 -125Z', c.base) + line('M-20.500 -102.500Q0 -95.500 19.500 -103.500', acc, 1.6) + rect(-9, -126, 19, 6, m.ceramic.light, 3) };
    }
    const hem = -44 + length * 5;
    const torso = path(d`M-9 -133Q-18 -130 -18 -112L-14.500 -92L-24 ${hem}Q0 ${hem + 4} 24 ${hem}L14.500 -92L17.500 -110Q16 -129 8 -133Z`, c.base) + path(d`M3 -133H8Q16 -129 17.500 -110L14.500 -92L24 ${hem}Q16 ${hem + 2} 9 ${hem + 2.6}Q6 -70 8 -92Q11 -112 3 -133Z`, c.shade) + path(d`M-9 -133Q-18 -130 -18 -112L-14.500 -92L-24 ${hem}L-19.500 ${hem + 1}L-11 -92Q-15 -114 -6 -133Z`, c.light) + line('M-14.500 -92Q0 -88.500 14.500 -92', c.shade, 1.4) + button(-11, -89) + path('M7 -132Q15 -128 16.500 -116L12 -104L6 -122Z', m.iron.base) + times(3, (i) => button(13 + i * 1.4, -97 + i * 10)) + path('M-11 -138Q2 -132 13 -137L13 -128Q0 -124 -11 -129Z', acc) + path('M9 -129l5 14 3.500 -2 -3 -13Z', acc);
    return { leg, skirt: '', torso, sleeve: { w: 9.6, cuff: c.shade, cuffFar: c.shade, hand: m.woodDark.base } };
  }

  if (t.theme === '1950s') {
    const cloth = m.granite;
    const leg = (near: boolean) => {
      if (lady) return { thigh: path('M-7 -74H7L5 -43H-4Z', near ? m.skin.base : m.skin.shade) + circle(0.5, -43, 4.7, near ? m.skin.base : m.skin.shade), shin: path('M-4.200 -43H5.200L3 -11H-3Z', near ? m.skin.base : m.skin.shade), foot: circle(0, -11, 3.4, near ? m.skin.base : m.skin.shade) + path('M-5 -12L-5.500 0H-3.500L-2 -5L6 0H17.500Q17 -4 10 -5L2.500 -9Z', near ? m.falu.base : m.falu.shade) };
      if (child) return { thigh: line('M0 -74L1 -43', near ? m.ceramic.base : m.ceramic.shade, 9.6), shin: line('M1 -43L0 -14', near ? m.ceramic.base : m.ceramic.shade, 8.6) + line('M-3.600 -33h8.400', acc, 2, { 'stroke-linecap': 'butt' }), foot: shoe(near, m.woodDark, t.color.ink) };
      return { thigh: line('M0 -74L1 -43', near ? cloth.base : cloth.shade, 15), shin: circle(1, -43, 7.5, near ? cloth.base : cloth.shade) + path('M-6.500 -43H8.500L8.600 -8.500H-7.600Z', near ? cloth.base : cloth.shade) + line('M6 -40L6.400 -9', near ? cloth.shade : m.iron.light, 1), foot: shoe(near, { light: m.iron.base, base: t.color.ink, shade: t.color.ink }, m.woodDark.shade, -8) };
    };
    if (lady || child) {
      const hem = lady ? -48 + length * 5 : -56, f = lady ? 34 : 25, b = lady ? 36 : 24;
      let torso = path(d`M-8 -133L-16 -126L-18 -106L${-b} ${hem}H${f}L17 -108L14 -127L7 -133Z`, c.base) + path(d`M3 -133H7L14 -127L17 -108L${f} ${hem}H${f * 0.34}L7 -108Z`, c.shade) + path(d`M-8 -133L-16 -126L-18 -106L${-b} ${hem}H${-b + 5}L-13 -108L-6 -133Z`, c.light) + line(d`M-6 -112L-12 ${hem}`, c.shade, 1.2);
      torso += lady ? times(3, (i) => circle(13.5 + i * 3.9, -103 + i * 16, 3, m.ceramic.light)) + path('M-13 -136L12 -136L17 -119L4 -114L-15 -122Z', c.light) + path('M-10 -139H11L11 -131H-11Z', acc) : times(3, (i) => button(14.6 + i * 1.8, -110 + i * 14, 2)) + path('M-10 -136H10L12 -126L-11 -126Z', m.ceramic.light);
      return { leg, skirt: '', torso, sleeve: { w: 10, cuff: lady ? c.light : c.shade, cuffFar: c.shade, hand: lady ? m.ceramic.light : acc } };
    }
    const hem = -49 + length * 5;
    const torso = path(d`M-9 -133L-18 -127L-17 -90L-23 ${hem}H25L16 -90L17.500 -114L14 -128L8 -133Z`, c.base) + path(d`M3 -133H8L14 -128L17.500 -114L16 -90L25 ${hem}H9L7 -90Z`, c.shade) + path(d`M-9 -133L-18 -127L-17 -90L-23 ${hem}H-18.500L-13 -90L-14 -126L-6 -133Z`, c.light) + path('M-17.500 -93H16.500V-87H-17.500Z', c.shade) + rect(11, -94.5, 7, 9, m.metal.base) + path('M7 -135L15 -129L18 -112L10 -103L4 -122Z', c.light) + path('M-18 -127L-9 -133L-4 -133L-6 -112L-17.600 -108Z', c.light) + path('M8 -133L13 -129L12 -119Z', m.ceramic.light) + path('M-12 -138H10L12 -130L-13 -130Z', c.light) + button(13, -82);
    return { leg, skirt: '', torso, sleeve: { w: 11, cuff: c.shade, cuffFar: c.shade, hand: m.woodDark.base } };
  }

  const denim = seed % 3 ? m.clothBottom : m.granite, shell = seed % 2 === 1;
  const leg = (near: boolean) => {
    const q = near ? denim.base : denim.shade;
    return { thigh: line('M0 -74L1 -43', q, 19), shin: circle(1, -43, 9.5, q) + path('M-8.500 -43H10.500L12 -8.500H-11Z', q) + line('M-8 -17L9 -14M-8 -12L10 -11', near ? denim.shade : t.color.ink, 1, near ? {} : { opacity: o.shadow }), foot: rect(-9.5, -12, 27, 9.4, near ? m.ceramic.light : m.ceramic.base, 4.5) + rect(-10.2, -4.2, 28.4, 4.2, near ? m.ceramic.base : m.ceramic.shade, 2) + line('M1 -5l5 -4.600M5 -5l5 -4.600', acc, 1.6) };
  };
  const hem = -74;
  let torso = path(d`M-10 -134Q-21 -131 -22 -116L-22.500 ${hem - 2}Q-22.500 ${hem + 3} -18 ${hem + 3}H17Q21.500 ${hem + 3} 21.500 ${hem - 2}L21 -116Q19 -131 9 -134Z`, c.base) + path(d`M5 -134H9Q19 -131 21 -116L21.500 ${hem - 2}Q21.500 ${hem + 3} 17 ${hem + 3}H9Q11 -100 5 -134Z`, c.shade);
  if (shell) torso += path('M-21.800 -117L-8 -100L3 -114L13 -100L21 -112V-104L13 -91L3 -105L-8 -91L-22 -109Z', acc) + path('M-10 -134Q-21 -131 -21.800 -117L-8 -100L3 -114L13 -100L21 -112Q19 -131 9 -134Z', m.ceramic.light);
  else torso += path('M-10 -134Q-21 -131 -22 -116V-109H21V-116Q19 -131 9 -134Z', acc) + path('M5 -134H9Q19 -131 21 -116V-109H8Q8 -122 5 -134Z', t.color.ink, { opacity: o.shadow }) + times(3, (i) => line(d`M-22 ${-107 + i * 11}Q0 ${-103 + i * 11} 21 ${-107 + i * 11}`, c.shade, 1.5) + line(d`M-19 ${-103 + i * 11}q5 2 9 1.500`, c.light, 1.6));
  torso += rect(-20, hem, 39, 5, shell ? m.iron.base : c.shade, 2) + rect(-12, -140, 24, 13, shell ? m.ceramic.base : acc, 5);
  // a school bag or day pack
  if (seed % 3 === 0 || child) torso += rect(-35, -125, 18, 42, m.iron.light, 7) + rect(-38, -106, 11, 20, m.iron.base, 4) + line('M-37 -101h9', acc, 1.6);
  return { leg, skirt: '', torso, sleeve: { w: 12.6, cuff: shell ? m.iron.base : c.shade, cuffFar: shell ? m.iron.base : c.shade, hand: acc, stripe: shell ? acc : undefined } };
}

/** What people carry. Drawn at the hand of the standing figure (dx 0) or the walking one. */
export function shopping(t: StyleTokens, x: number, y: number): string {
  const m = t.material, o = t.shading.opacity;
  if (t.theme === '1900s') return line(d`M${x - 13} ${y + 14}Q${x} ${y - 16} ${x + 13} ${y + 14}`, m.wood.shade, 2.4) + path(d`M${x - 16} ${y + 12}H${x + 16}L${x + 13} ${y + 30}H${x - 13}Z`, m.wood.base) + path(d`M${x + 5} ${y + 12}H${x + 16}L${x + 13} ${y + 30}H${x + 4}Z`, m.wood.shade) + times(2, (i) => line(d`M${x - 14.5 + i} ${y + 18 + i * 6}H${x + 14.5 - i}`, m.woodDark.light, 1)) + circle(x - 7, y + 10, 4.6, t.accents[0]) + circle(x + 2, y + 9, 5, t.accents[1]) + ellipse(x + 10, y + 10, 4, 3, m.fir.light);
  if (t.theme === '1950s') return line(d`M${x - 7} ${y + 8}L${x - 4} ${y - 3}H${x + 4}L${x + 7} ${y + 8}`, m.metal.base, 2) + path(d`M${x - 12} ${y + 7}H${x + 12}L${x + 15} ${y + 29}H${x - 15}Z`, t.accents[3]) + path(d`M${x + 5} ${y + 7}H${x + 12}L${x + 15} ${y + 29}H${x + 7}Z`, t.color.ink, { opacity: o.shadow }) + rect(x - 15, y + 16, 30, 4, m.ceramic.light) + rect(x - 2, y + 5, 4, 4, m.metal.light);
  return line(d`M${x - 6} ${y + 12}Q${x - 7} ${y - 2} ${x} ${y - 3}Q${x + 7} ${y - 2} ${x + 6} ${y + 12}`, m.ceramic.base, 2.6) + path(d`M${x - 12} ${y + 9}H${x + 12}L${x + 15} ${y + 34}Q${x} ${y + 38} ${x - 15} ${y + 34}Z`, m.ceramic.light) + path(d`M${x + 5} ${y + 9}H${x + 12}L${x + 15} ${y + 34}L${x + 8} ${y + 36}Z`, m.ceramic.shade) + path(d`M${x - 11} ${y + 18}H${x + 11}L${x + 12} ${y + 26}H${x - 12}Z`, t.accents[0]); // plastic bag
}

export const legParts = (n: string, near: { thigh: string; shin: string; foot: string }) => rig(`leg${n}`, [0, -74], near.thigh + rig(`shin${n}`, [1, -43], rig(`foot${n}`, [0, -11], near.foot) + near.shin));
