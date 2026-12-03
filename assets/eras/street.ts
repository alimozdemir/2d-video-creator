/** Street furniture of other times. Every drawing has the size, the anchor and the moving parts of its `pastel` version. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { circle, d, ellipse, g, hang, hangLine, lettering, line, path, rect, rig, rng, snowCap, star, svg, times } from '../kit.ts';

const halo = (t: StyleTokens, x: number, y: number, r: number) => circle(x, y, r, t.color.glow, { opacity: t.shading.opacity.faint }) + circle(x, y, r * 0.55, t.color.glow, { opacity: t.shading.opacity.glow });
/** Light bulbs of the 1950s and 1990s come in many colors. */
export const bulbColor = (t: StyleTokens, i: number) => [t.accents[0], t.accents[1], t.accents[2], t.accents[3], t.accents[4]][i % 5];

export function streetLamp(t: StyleTokens, h: number): string {
  const m = t.material, r = rng(2);
  if (t.theme === '1900s') { // gas lantern on a fluted column, with the bar for the lamplighter's ladder
    const y = -h + 78, c = m.iron;
    let s = path('M-24 0V-7H-19L-15 -28H-10V-50H10V-28H15L19 -7H24V0Z', c.base) + path('M4 -50H10V-28H15L19 -7H24V0H8Z', c.shade) + path(d`M-6.500 -50L-4 ${y}H4L6.500 -50Z`, c.base) + line(d`M-3 -52L-1.800 ${y}M1 -52V${y}`, c.light, 1.4) + [-56, -96, y + 44].map((q) => ellipse(0, q, 9, 4.4, c.light)).join('');
    s += line(d`M-36 ${y + 26}H36`, c.base, 3.6) + circle(-36, y + 26, 3.6, c.light) + circle(36, y + 26, 3.6, c.light) + line(d`M-5 ${y + 40}Q-20 ${y + 38} -18 ${y + 27}M5 ${y + 40}Q20 ${y + 38} 18 ${y + 27}`, c.base, 2.6);
    s += rig('lights', [0, y - 24], halo(t, 0, y - 24, 78) + path(d`M-21 ${y - 48}H21L11 ${y}H-11Z`, t.color.windowLit) + path(d`M0 ${y - 40}q9 14 0 26q-9 -12 0 -26Z`, t.color.bulb) + rect(-1.6, y - 14, 3.2, 14, m.metal.base));
    s += line(d`M-21 ${y - 48}H21L11 ${y}H-11ZM-7 ${y - 48}L-4 ${y}M7 ${y - 48}L4 ${y}`, c.base, 2.6) + path(d`M-28 ${y - 47}L-12 ${y - 62}V${y - 68}H12V${y - 62}L28 ${y - 47}Z`, c.base) + path(d`M-9 ${y - 68}Q0 ${y - 80} 9 ${y - 68}Z`, c.light) + path(d`M-27 ${y - 50}L-12 ${y - 65}H12L27 ${y - 50}Q14 ${y - 57} 0 ${y - 54}T-27 ${y - 50}Z`, m.snow.light) + circle(0, y - 80, 3, m.metal.base);
    return svg(190, h + 44, s + snowCap(-24, 2, 48, 8, m.snow, r));
  }
  if (t.theme === '1950s') { // a slim mast with a swept arm and a cone shade
    const y = -h + 60, c = m.fir;
    let s = path('M-15 0L-9 -34H9L15 0Z', c.shade) + path(d`M-6 -34L-2.600 ${y - 20}H2.600L6 -34Z`, c.base) + path(d`M1.500 -34L1 ${y - 20}H2.600L6 -34Z`, c.shade) + line(d`M0 ${y - 20}L14 ${y - 42}L46 ${y - 36}`, c.base, 5) + line(d`M2 ${y + 12}L30 ${y - 38}`, c.shade, 2.4) + rect(-8, -120, 16, 26, m.ceramic.base) + rect(-8, -104, 16, 5, t.accents[0]);
    s += rig('lights', [46, y - 16], halo(t, 46, y - 8, 46) + path(d`M28 ${y - 16}H64L52 ${y - 4}H40Z`, t.color.bulb) + path(d`M30 ${y - 14}L-12 ${y + 92}H92L62 ${y - 14}Z`, t.color.glow, { opacity: t.shading.opacity.faint }));
    s += path(d`M46 ${y - 44}L70 ${y - 14}H22Z`, c.base) + path(d`M46 ${y - 44}L70 ${y - 14}H52Z`, c.shade) + path(d`M46 ${y - 47}L62 ${y - 28}L48 ${y - 32}L31 ${y - 27}Z`, m.snow.light);
    return svg(190, h + 44, s + snowCap(-18, 2, 36, 7, m.snow, r));
  }
  // 1990s: galvanized pole with an orange sodium box on each side
  const y = -h + 40, c = m.granite;
  let s = rect(-12, -10, 24, 10, c.shade) + rect(-6, -70, 12, 64, c.base) + rect(1.5, -70, 4.5, 64, c.shade) + rect(-4, y, 8, -y - 66, c.base) + rect(1, y, 3, -y - 66, c.shade) + line(d`M-52 ${y - 8}L0 ${y + 4}L52 ${y - 8}`, c.base, 5);
  s += rect(-5, -58, 10, 18, c.light) + rect(-9, -150, 18, 24, m.ceramic.light) + line('M-5 -144h10M-5 -139h10M-5 -134h6', c.shade, 1.2);
  s += rig('lights', [0, y], [-58, 58].map((x) => halo(t, x, y + 4, 34) + path(d`M${x - 17} ${y - 5}H${x + 17}L${x + 11} ${y + 3}H${x - 11}Z`, t.color.glow) + rect(x - 10, y - 3, 20, 4, t.color.bulb)).join(''));
  s += [-58, 58].map((x) => rect(x - 20, y - 16, 40, 12, c.base) + rect(x + 6, y - 16, 14, 12, c.shade) + snowCap(x - 20, y - 15, 40, 6, m.snow, r)).join('');
  return svg(190, h + 44, s + snowCap(-16, 2, 32, 7, m.snow, r));
}

export function globeLamp(t: StyleTokens, h: number): string {
  const m = t.material, r = rng(4), y = -h + 70;
  let s = '', lights = '', caps = '';
  if (t.theme === '1900s') { // two lanterns on iron scrolls
    const c = m.iron;
    s = path('M-22 0V-8L-14 -14V-44H14V-14L22 -8V0Z', c.base) + path('M4 -44H14V-14L22 -8V0H7Z', c.shade) + path(d`M-6 -44L-4 ${y - 30}H4L6 -44Z`, c.base) + line(d`M-1.500 -46V${y - 28}`, c.light, 1.6) + ellipse(0, -52, 10, 4.4, c.light) + ellipse(0, y + 44, 8, 4, c.light) + path(d`M-7 ${y - 30}L0 ${y - 58}L7 ${y - 30}Z`, c.light) + circle(0, y - 58, 3.4, m.metal.base);
    for (const q of [-1, 1]) {
      const x = q * 44;
      s += line(d`M0 ${y + 24}Q${q * 14} ${y - 34} ${q * 36} ${y - 34}Q${q * 50} ${y - 34} ${x} ${y - 18}M${q * 5} ${y - 4}Q${q * 24} ${y - 4} ${q * 22} ${y - 18}Q${q * 17} ${y - 24} ${q * 14} ${y - 17}`, c.base, 3.6);
      lights += halo(t, x, y + 6, 40) + path(d`M${x - 13} ${y - 6}H${x + 13}L${x + 8} ${y + 24}H${x - 8}Z`, t.color.windowLit) + path(d`M${x} ${y - 1}q6 9 0 17q-6 -8 0 -17Z`, t.color.bulb);
      caps += line(d`M${x - 13} ${y - 6}H${x + 13}L${x + 8} ${y + 24}H${x - 8}ZM${x} ${y + 24}v5`, c.base, 2.4) + path(d`M${x - 18} ${y - 5}L${x} ${y - 20}L${x + 18} ${y - 5}Z`, c.base) + path(d`M${x - 17} ${y - 7}L${x} ${y - 23}L${x + 17} ${y - 7}Q${x} ${y - 12} ${x - 17} ${y - 7}Z`, m.snow.light);
    }
  } else if (t.theme === '1950s') { // three cones that point up and out, like a bouquet
    const c = m.metal;
    s = path('M-18 0L0 -30L18 0Z', m.iron.base) + path('M0 -30L18 0H5Z', m.iron.shade) + path(d`M-4.500 -26L-2 ${y + 20}H2L4.500 -26Z`, c.base) + line(d`M0 ${y + 24}L-38 ${y - 2}M0 ${y + 24}L38 ${y - 2}M0 ${y + 24}V${y - 26}`, c.base, 3.4) + rect(-6, y + 16, 12, 10, t.accents[0]);
    for (const [x, gy, q] of [[-42, y - 8, -1], [42, y - 8, 1], [0, y - 34, 0]]) {
      lights += halo(t, x + q * 4, gy - 10, 40) + path(d`M${x - 14 + q * 6} ${gy - 14}L${x + 14 + q * 6} ${gy - 14}L${x + q * 4} ${gy - 22}Z`, t.color.bulb);
      caps += path(d`M${x + q * 7 - 17} ${gy - 13}H${x + q * 7 + 17}L${x + 3} ${gy + 14}H${x - 3}Z`, [t.accents[1], t.accents[0], t.accents[3]][q + 1]) + path(d`M${x + q * 7 + 5} ${gy - 13}H${x + q * 7 + 17}L${x + 3} ${gy + 14}H${x}Z`, t.color.ink, { opacity: t.shading.opacity.shadow }) + rect(x + q * 7 - 17, gy - 16, 34, 3.4, m.snow.light);
    }
  } else { // three white tubes on a square post
    const c = m.iron;
    s = rect(-16, -12, 32, 12, m.granite.base) + rect(-5, y + 20, 10, -y - 30, c.light) + rect(1, y + 20, 4, -y - 30, c.base) + rect(-46, y + 16, 92, 6, c.light) + rect(-46, y + 20, 92, 2.4, c.base) + rect(-14, -150, 28, 38, t.accents[3]) + rect(-10, -146, 20, 12, m.ceramic.light) + line('M-9 -128h18M-9 -122h12', m.ceramic.light, 2);
    for (const [x, gy, w] of [[-40, y - 18, 34], [40, y - 18, 34], [0, y - 34, 50]]) {
      lights += halo(t, x, gy + w / 2, 42) + rect(x - 9, gy, 18, w, t.color.windowLit) + rect(x - 6, gy + 2, 7, w - 4, t.color.bulb);
      caps += rect(x - 11, gy - 5, 22, 6, c.base) + rect(x - 11, gy + w, 22, 5, c.base) + snowCap(x - 11, gy - 4, 22, 5, m.snow, r);
    }
  }
  return svg(190, h + 30, s + rig('lights', [0, y], lights) + caps + snowCap(-22, 2, 44, 8, m.snow, r) + ellipse(0, 1, 30, 3, m.snow.base));
}

export function stringLights(t: StyleTokens, width: number, sag: number, spacing: number, stars: boolean): string {
  const m = t.material, o = t.shading.opacity, top = -sag - 70, rope = line(hangLine(-width / 2, top, width / 2, top, sag), t.theme === '1900s' ? m.straw.shade : m.iron.shade, 2.6);
  let s = rope, lights = '';
  if (t.theme === '1900s') { // paper lanterns between strings of flags
    hang(-width / 2, top, width / 2, top, sag, Math.round(width / spacing)).forEach(([x, y], i) => {
      if (stars && i % 6 === 3) { const c = t.accents[(i * 2) % 5]; lights += line(d`M${x} ${y}v7`, m.iron.shade, 1.6) + circle(x, y + 27, 34, t.color.glow, { opacity: o.glass }) + ellipse(x, y + 27, 15, 19, c) + ellipse(x, y + 28, 8, 12, t.color.windowLit) + ellipse(x, y + 30, 3, 6, t.color.bulb) + line(d`M${x - 13} ${y + 19}Q${x} ${y + 23} ${x + 13} ${y + 19}M${x - 14.5} ${y + 27}Q${x} ${y + 31} ${x + 14.5} ${y + 27}M${x - 13} ${y + 35}Q${x} ${y + 39} ${x + 13} ${y + 35}`, t.color.ink, 0.9, { opacity: o.shadow }) + rect(x - 6, y + 6, 12, 4, m.metal.base) + rect(x - 6, y + 44, 12, 3.4, m.metal.base); } else if (!stars && i % 3 === 1) lights += circle(x, y + 14, 16, t.color.glow, { opacity: o.glow }) + path(d`M${x - 5} ${y + 4}h10l1.500 16h-13Z`, t.color.windowLit) + ellipse(x, y + 13, 2, 4.4, t.color.bulb) + line(d`M${x - 5} ${y + 4}h10l1.500 16h-13Z`, m.iron.base, 1.4);
      else s += path(d`M${x - 8} ${y}L${x + 8} ${y + 1}L${x} ${y + 17}Z`, i % 3 ? (i % 2 ? m.ceramic.base : t.accents[0]) : t.accents[1]);
    });
  } else if (t.theme === '1950s') // few, big, painted bulbs
    hang(-width / 2, top, width / 2, top, sag, Math.round(width / (spacing * 1.2))).forEach(([x, y], i) => {
      const c = bulbColor(t, i);
      lights += stars && i % 7 === 3 ? line(d`M${x} ${y}v12`, m.iron.shade, 2) + circle(x, y + 32, 38, t.color.glow, { opacity: o.glass }) + path(star(x, y + 32, 27, 6, 4), m.metal.light) + path(star(x, y + 32, 15, 5, 8), t.color.bulb) : rect(x - 3.4, y - 1, 6.8, 8, m.iron.base) + circle(x, y + 14, 17, c, { opacity: o.glow }) + path(d`M${x - 5} ${y + 7}h10l1 6L${x} ${y + 24}L${x - 6} ${y + 13}Z`, c) + line(d`M${x - 2.4} ${y + 10}l-.6 4`, t.color.bulb, 2);
    });
  else { // a dense chain with icicle strings, every lamp another color
    hang(-width / 2, top, width / 2, top, sag, Math.round(width / (spacing * 0.6))).forEach(([x, y], i) => {
      const drop = 1 + ((i * 7) % 4);
      s += line(d`M${x} ${y}v${drop * 11}`, m.iron.shade, 1.1);
      lights += times(drop, (j) => circle(x, y + 5 + j * 11, 8, bulbColor(t, i + j * 2), { opacity: o.glow }) + circle(x, y + 5 + j * 11, 3, bulbColor(t, i + j * 2)) + circle(x - 0.6, y + 4.4 + j * 11, 1.2, t.color.bulb));
    });
  }
  return svg(width, sag + 74, s + rig('lights', [0, top], lights));
}

export function bench(t: StyleTokens, w: number): string {
  const m = t.material, L = -w / 2, r = rng(3);
  let s: string, seat: string;
  if (t.theme === '1900s') { // cast-iron scrolls and many thin slats
    s = [L + 14, -L - 14].map((x) => line(d`M${x - 8} 0Q${x - 2} -18 ${x - 6} -42M${x + 10} 0Q${x + 3} -18 ${x + 7} -42M${x - 6} -42Q${x - 1} -64 ${x - 4} -90Q${x - 10} -97 ${x - 13} -90M${x - 7} -14Q${x} -22 ${x + 7} -14`, m.iron.base, 3.6)).join('') + line(d`M${L + 14} -92Q0 -99 ${-L - 14} -92`, m.iron.base, 4) + times(Math.round((w - 36) / 8), (i) => line(d`M${L + 20 + i * 8} -52V-91`, m.iron.light, 2)) + snowCap(L + 8, -93, w - 16, 5, m.snow, r);
    seat = times(4, (i) => rect(L, -51 + i * 2.8, w, 2.2, i % 2 ? m.fir.base : m.fir.light)) + rect(L, -40, w, 2, m.fir.shade);
  } else if (t.theme === '1950s') { // splayed tapered legs, one bent plywood shell
    s = [L + 24, -L - 24].map((x, i) => path(d`M${x - 3} -42H${x + 3}L${x + (i ? 13 : -10)} 0H${x + (i ? 10 : -13)}Z`, m.woodDark.base) + line(d`M${x} -44L${x + (i ? 4 : -4)} -86`, m.metal.base, 3)).join('') + path(d`M${L + 4} -92H${-L - 4}L${-L - 10} -66H${L + 10}Z`, t.accents[3]) + path(d`M${L + 8} -74H${-L - 8}L${-L - 10} -66H${L + 10}Z`, t.color.ink, { opacity: t.shading.opacity.shadow }) + snowCap(L + 5, -91, w - 10, 5, m.snow, r);
    seat = path(d`M${L - 4} -50H${-L + 4}L${-L - 2} -42H${L + 2}Z`, m.wood.light) + path(d`M${L + 1} -44H${-L - 1}L${-L - 4} -40H${L + 4}Z`, m.wood.shade);
  } else { // concrete blocks and thick planks
    s = [L + 8, -L - 36].map((x) => rect(x, -42, 28, 42, m.granite.base) + rect(x + 18, -42, 10, 42, m.granite.shade) + rect(x + 4, -34, 5, 4, m.granite.shade) + line(d`M${x + 14} -44V-86`, m.granite.shade, 5)).join('') + rect(L, -90, w, 15, m.wood.base) + rect(L, -79, w, 4, m.wood.shade) + rect(L, -70, w, 12, m.wood.base) + rect(L, -61, w, 3, m.wood.shade) + line(d`M${L + 30} -84l6 5 5 -6 6 5`, t.accents[0], 2) + snowCap(L, -89, w, 6, m.snow, r);
    seat = rect(L - 2, -51, w + 4, 10, m.wood.light) + rect(L - 2, -44, w + 4, 5, m.wood.shade);
  }
  return svg(w + 20, 104, s + rig('seat', [0, -44], seat));
}

export function gateSign(t: StyleTokens, text: string, q: 1 | -1, c: Tone): string {
  const m = t.material, o = t.shading.opacity;
  let s: string, light: string;
  if (t.theme === '1900s') { // enamel plate on an iron post, with a pointing hand
    s = line('M0 0V-176', m.iron.base, 5) + circle(0, -178, 5, m.metal.base) + line('M-26 -160Q-14 -176 0 -168Q14 -176 26 -160', m.iron.base, 2.4) + rect(-36, -158, 72, 38, m.iron.base, 8) + rect(-33, -155, 66, 32, m.ceramic.light, 6) + rect(-30, -152, 60, 26, 'none', 5, { stroke: c.base, 'stroke-width': 1.6 }) + lettering(text, -q * 8, -147, 15, c.shade) + g(path('M0 -3H9Q12 -3 12 0T9 3H7V5Q3 8 -5 6V-5Q-2 -7 2 -6Z', m.skin.base) + rect(-10, -6, 6, 12, c.base), { transform: d`translate(${q * 18} -139) scale(${q} 1)` });
    light = circle(0, -140, 44, t.color.glow, { opacity: o.faint });
  } else if (t.theme === '1950s') { // arrow with running bulbs
    const arrow = (k: number) => d`M${-q * (38 - k)} ${-158 + k}H${q * 16}V${-172 + k * 1.6}L${q * (50 - k * 1.4)} -144L${q * 16} ${-116 - k * 1.6}V${-130 - k}H${-q * (38 - k)}Z`;
    s = path('M-3 0L-5 -124H5L3 0Z', m.metal.base) + path(arrow(0), c.shade) + path(arrow(4), c.base) + lettering(text, -q * 10, -152, 16, m.ceramic.light);
    light = circle(0, -144, 46, t.color.glow, { opacity: o.faint }) + [[-34, -158], [-18, -158], [-2, -158], [16, -164], [28, -156], [40, -148], [40, -140], [28, -132], [16, -124], [-2, -130], [-18, -130], [-34, -130]].map(([x, y]) => circle(q * x, y, 2.4, t.color.bulb)).join('');
  } else { // plastic light box
    s = rect(-4, -122, 8, 122, m.granite.base) + rect(1, -122, 3, 122, m.granite.shade) + rect(-44, -168, 88, 48, m.iron.base) + rect(-40, -164, 80, 40, c.light) + rect(-40, -164, 80, 10, m.ceramic.light) + lettering(text, -q * 12, -149, 18, m.ceramic.light) + path(d`M${q * 12} -144h${q * 10}v-8l${q * 13} 12l${-q * 13} 12v-8h${-q * 10}Z`, t.accents[1]);
    light = rect(-48, -172, 96, 56, t.color.glow, 0, { opacity: o.faint });
  }
  return svg(130, 190, s + line(d`M-34 -167H34`, m.snow.light, 4) + rig('lights', [0, -144], light));
}

export function standingTable(t: StyleTokens): string {
  const m = t.material, r = rng(3), o = t.shading.opacity;
  const lamp = circle(6, -114, 35, t.color.glow, { opacity: o.faint }) + circle(6, -114, 20, t.color.glow, { opacity: o.glow });
  let s: string;
  if (t.theme === '1900s') { // a crate on a cask, enamel mugs, a storm lantern
    s = path('M-30 0Q-38 -32 -30 -64H30Q38 -32 30 0Z', m.wood.base) + path('M11 0Q18 -32 11 -64H30Q38 -32 30 0Z', m.wood.shade) + [-12, -52].map((y) => rect(-34, y, 68, 5, m.iron.base)).join('') + rect(-42, -90, 84, 26, m.wood.light) + rect(20, -90, 22, 26, m.wood.shade) + line('M-42 -77H42M-28 -90V-64M28 -90V-64', m.woodDark.light, 1.6) + rect(-46, -96, 92, 7, m.wood.light) + rect(-46, -91, 92, 3, m.wood.shade) + lamp + path('M-3 -100H15V-96H-3ZM-1 -118H13L11 -100H1Z', t.color.windowLit) + ellipse(6, -108, 2.6, 5.4, t.color.bulb) + line('M-3 -97H15M-1 -118L1 -100H11L13 -118ZM-1 -119Q6 -134 13 -119', m.iron.base, 2.2)
      + [-30, 32].map((x) => path(d`M${x - 6} -110H${x + 6}V-97H${x - 6}Z`, m.ceramic.light) + rect(x - 6.6, -111, 13.2, 2.2, m.clothBottom.base) + line(d`M${x + 6} -107q6 4 0 8`, m.ceramic.light, 2)).join('');
  } else if (t.theme === '1950s') { // boomerang top on three pins
    s = path('M-5 -88H-1L-24 0H-28ZM5 -88H1L24 0H28Z', m.iron.base) + line('M0 -88V-2', m.iron.light, 3) + path('M-48 -97H48L40 -88H-40Z', t.accents[3]) + path('M-43 -92H43L40 -88H-40Z', m.ceramic.light) + lamp + path('M-2 -97L2 -120H10L14 -97Z', t.accents[0]) + path('M1 -112H11L12 -101H0Z', t.color.windowLit) + ellipse(6, -107, 2.4, 4.6, t.color.bulb) + [-30, 32].map((x) => path(d`M${x - 7} -112H${x + 7}L${x + 4} -97H${x - 4}Z`, m.ceramic.light) + rect(x - 5.6, -107, 11.2, 3, t.accents[1]) + line(d`M${x + 6} -109l5 1 -3 6`, m.ceramic.light, 1.8)).join('');
  } else { // folding bar table with a stretch cover
    s = path('M-40 -90H40L16 -46L30 0H-30L-16 -46Z', t.accents[0]) + path('M14 -90H40L16 -46L30 0H12L5 -46Z', m.falu.base) + rect(-46, -97, 92, 8, m.ceramic.light) + rect(-46, -92, 92, 3, m.ceramic.shade) + lamp + rect(-4, -118, 20, 21, t.color.windowLit) + rect(-4, -118, 20, 4, m.iron.base) + rect(-4, -100, 20, 4, m.iron.base) + ellipse(6, -107, 3, 5, t.color.bulb) + [-30, 32].map((x) => path(d`M${x - 6.500} -113H${x + 6.5}L${x + 4.6} -97H${x - 4.6}Z`, m.ceramic.light) + rect(x - 5.8, -109, 11.6, 5, t.accents[3]) + rect(x - 7.4, -115, 14.8, 3, m.iron.base)).join('');
  }
  return svg(110, 150, s + snowCap(-38, 2, 76, 7, m.snow, r));
}

/** What a snowman wears on its head, top of the head at y -143. */
export function snowmanHat(t: StyleTokens): string {
  const m = t.material, c = m.iron;
  if (t.theme === '1900s') return rect(-16, -168, 32, 32, c.base) + rect(4, -168, 12, 32, c.shade) + rect(-16, -146, 32, 6, t.accents[0]) + rect(-25, -139, 50, 4.6, c.shade) + rect(-14, -171, 28, 4, m.snow.light);
  if (t.theme === '1950s') return path('M-17 -137L-13 -156L-2 -152L12 -157L17 -137Z', m.wood.base) + path('M4 -137V-154L12 -157L17 -137Z', m.wood.shade) + path('M-17.500 -142H17.500L18 -137H-18Z', c.base) + path('M-29 -138L-8 -140H8L29 -138L10 -134H-10Z', m.wood.shade);
  return path('M-20 -135Q-20 -158 0 -158T20 -135Z', t.accents[3]) + path('M6 -157.500Q20 -155 20 -135H9Z', t.color.ink, { opacity: t.shading.opacity.shadow }) + path('M8 -139L38 -137Q39 -133 34 -133H8Z', t.accents[0]) + circle(0, -158, 2.4, t.accents[0]);
}
