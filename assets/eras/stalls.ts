/** Market stalls and rink kiosks of other times. Counter height, eaves and outer size are those of the `pastel` ones. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { circle, d, ellipse, g, lettering, line, path, rect, snowCap, star, times, type Rnd } from '../kit.ts';
import { headdress, type HatKind } from './hats.ts';
import { bulbColor } from './street.ts';

const burst = (t: StyleTokens, x: number, y: number, r: number) => path(star(x, y, r, r * 0.3, 8), t.accents[1]) + path(star(x, y, r * 0.55, r * 0.2, 4), t.color.bulb);

export function stall(t: StyleTokens, W: number, sign: string, seed: number, COUNTER: number, EAVES: number, r: Rnd): { counter: string; roof: string; lights: string } {
  const m = t.material, o = t.shading.opacity, L = -W / 2, ry = EAVES - 4, cloth: Tone = t.coats[[0, 3, 1, 2][[...sign].reduce((n, q) => n + q.charCodeAt(0), seed) % 4]];
  if (t.theme === '1900s') { // a barrow with a striped canvas roof
    let counter = rect(L + 6, COUNTER + 4, W - 12, 60, m.wood.base) + times((W - 12) / 22, (i) => rect(L + 6 + i * 22, COUNTER + 4, 20.6, 60, i % 4 === 1 ? m.wood.light : i % 3 === 2 ? m.wood.shade : m.wood.base)) + rect(L + 6, COUNTER + 56, W - 12, 8, m.wood.shade) + rect(L + 6, COUNTER + 4, W - 12, 7, t.color.ink, 0, { opacity: o.shadow });
    counter += [L + 24, -L - 32].map((x) => rect(x, -36, 8, 36, m.woodDark.base)).join('') + [-W * 0.24, W * 0.24].map((x) => circle(x, -36, 33, 'none', { stroke: m.iron.base, 'stroke-width': 3 }) + circle(x, -36, 29, 'none', { stroke: t.accents[0], 'stroke-width': 6 }) + times(10, (i) => line(d`M${x} -36L${x + 27 * Math.cos(i * 0.6283)} ${-36 + 27 * Math.sin(i * 0.6283)}`, t.accents[0], 3)) + circle(x, -36, 7, m.iron.base)).join('');
    counter += times(W / 32 - 1, (i) => path(d`M${L + 16 + i * 32} ${COUNTER + 11}h32q-16 20 -32 0Z`, i % 2 ? m.ceramic.base : cloth.base));
    let roof = [L + 4, -L - 11].map((x) => rect(x, EAVES - 60, 7, -EAVES + 60, m.woodDark.light) + rect(x + 4, EAVES - 60, 3, -EAVES + 60, m.woodDark.base)).join('');
    const n = Math.round((W + 60) / 26), top = ry - 76, q = (W + 60) / n, k = (W - 30) / n;
    roof += times(n, (i) => path(d`M${L + 15 + i * k} ${top}h${k}L${L - 30 + (i + 1) * q} ${ry}h${-q}Z`, i % 2 ? m.ceramic.base : cloth.base) + path(d`M${L - 30 + i * q} ${ry}h${q}v12q${-q / 2} 14 ${-q} 0Z`, i % 2 ? m.ceramic.shade : cloth.shade));
    roof += path(d`M${L + 12} ${top + 6}Q${L + 16} ${top - 12} ${L + 34} ${top - 12}H${-L - 34}Q${-L - 16} ${top - 12} ${-L - 12} ${top + 6}q-18 26 -44 12t-52 10t-60 -8t-54 10t-50 -12T${L + 12} ${top + 6}Z`, m.snow.light) + [L + 15, -L - 15].map((x, i) => line(d`M${x} ${top - 2}v-14`, m.woodDark.base, 2.4) + path(d`M${x} ${top - 17}l${i ? -18 : 18} 5l${i ? 18 : -18} 6Z`, t.accents[i ? 1 : 0])).join('');
    const sw = Math.min(W * 0.84, sign.length * 20 + 44), y = ry - 44;
    roof += path(d`M${-sw / 2} ${y + 8}Q${-sw / 2} ${y} ${-sw / 2 + 12} ${y}H${sw / 2 - 12}Q${sw / 2} ${y} ${sw / 2} ${y + 8}V${y + 28}Q${sw / 2} ${y + 35} ${sw / 2 - 12} ${y + 35}H${-sw / 2 + 12}Q${-sw / 2} ${y + 35} ${-sw / 2} ${y + 28}Z`, m.fir.shade) + rect(-sw / 2 + 4, y + 4, sw - 8, 27, 'none', 5, { stroke: m.metal.light, 'stroke-width': 1.4 }) + lettering(sign, 0, y + 10, 15, m.metal.light);
    const lamps = Math.round(W / 92), lights = times(lamps, (i) => { const x = L + ((i + 0.5) * W) / lamps, yy = ry + 20; return line(d`M${x} ${ry + 4}v${14}`, m.iron.base, 1.4) + circle(x, yy + 12, 30, t.color.glow, { opacity: o.glow }) + path(d`M${x - 6} ${yy + 2}h12l2 16h-16Z`, t.color.windowLit) + ellipse(x, yy + 11, 2.4, 5, t.color.bulb) + line(d`M${x - 8} ${yy + 18}h16M${x - 6} ${yy + 2}h12`, m.iron.base, 2.4); });
    return { counter, roof, lights };
  }
  if (t.theme === '1950s') { // a kiosk with a leaning flat roof, tiles and neon
    let counter = rect(L, COUNTER, W, -COUNTER, m.ceramic.base) + times(W / 16, (i) => times(5, (j) => ((i + j) % 2 ? '' : rect(L + i * (W / Math.round(W / 16)), COUNTER + 16 + j * 14, W / Math.round(W / 16), 14, cloth.base)))) + rect(L, -12, W, 12, m.iron.base) + rect(L, COUNTER, W, 14, m.metal.base) + rect(L, COUNTER + 4, W, 3, m.metal.light) + rect(L, COUNTER + 14, W, 6, t.color.ink, 0, { opacity: o.shadow }) + snowCap(L - 6, 0, W + 12, 8, m.snow, r);
    const a = ry - 52, b = ry - 22; // the roof rises to the left
    let roof = path(d`M${L + 18} 0H${L + 8}L${L - 12} ${a + 10}H${L - 2}ZM${-L - 18} 0H${-L - 8}L${-L + 12} ${b + 10}H${-L + 2}Z`, m.metal.shade) + path(d`M${L - 34} ${a}L${-L + 34} ${b}V${b + 12}L${L - 34} ${a + 14}Z`, cloth.base) + path(d`M${L - 34} ${a + 14}L${-L + 34} ${b + 12}V${b + 18}L${L - 34} ${a + 20}Z`, cloth.shade) + path(d`M${L - 34} ${a}L${-L + 34} ${b}L${-L + 28} ${b - 9}L${L * 0.3} ${a - 2}L${L - 26} ${a - 12}Z`, m.snow.light);
    const sw = Math.min(W * 0.8, sign.length * 21 + 34), y = ry - 98;
    roof += line(d`M${-sw * 0.32} ${y + 34}V${ry - 34}M${sw * 0.32} ${y + 34}V${ry - 30}`, m.iron.base, 4) + path(d`M${-sw / 2 - 8} ${y - 2}H${sw / 2}L${sw / 2 + 8} ${y + 36}H${-sw / 2}Z`, m.iron.base) + lettering(sign, 0, y + 8, 18, t.accents[0]) + snowCap(-sw / 2 - 6, y - 1, sw + 4, 5, m.snow, r) + burst(t, -sw / 2 - 12, y + 10, 24);
    const n = Math.round(W / 34), lights = rect(-sw / 2, y + 2, sw, 30, t.accents[0], 0, { opacity: o.faint }) + lettering(sign, 0, y + 8, 18, t.color.bulb).replace(/stroke-width="[^"]*"/, 'stroke-width="1.1"') + times(n, (i) => { const u = (i + 0.5) / n, x = L - 20 + u * (W + 40), yy = a + 22 + (b - a) * u; return circle(x, yy + 4, 15, t.color.glow, { opacity: o.glow }) + circle(x, yy + 3, 5.4, t.color.bulb); });
    return { counter, roof, lights };
  }
  // 1990s: a folding tent with a printed banner over trestle tables
  let counter = path(d`M${L - 6} ${COUNTER + 4}H${-L + 6}L${-L + 2} -10H${L - 2}Z`, cloth.base) + times(W / 36, (i) => path(d`M${L + 8 + i * 36} ${COUNTER + 12}L${L + 14 + i * 36} -10H${L + 4 + i * 36}Z`, cloth.shade)) + rect(L - 6, COUNTER + 4, W + 12, 7, t.color.ink, 0, { opacity: o.shadow }) + rect(-W * 0.3, COUNTER + 24, W * 0.6, 34, m.ceramic.light) + path(star(-W * 0.22, COUNTER + 41, 13, 6, 10), t.accents[0]) + times(3, (i) => rect(-W * 0.14, COUNTER + 30 + i * 8, W * (0.36 - i * 0.07), 4, i ? m.granite.base : t.accents[3]));
  counter += [L + 8, -L - 12].map((x) => rect(x, -12, 4, 12, m.granite.base)).join('') + snowCap(L - 4, 0, W + 8, 7, m.snow, r);
  const top = ry - 92, sw = W + 60;
  let roof = [L - 8, -L + 2].map((x) => rect(x, EAVES - 10, 6, -EAVES + 10, m.granite.light) + rect(x + 3.6, EAVES - 10, 2.4, -EAVES + 10, m.granite.base)).join('');
  roof += path(d`M${-sw / 2} ${ry - 26}L-26 ${top}H26L${sw / 2} ${ry - 26}Z`, m.ceramic.base) + path(d`M8 ${top}H26L${sw / 2} ${ry - 26}H${sw * 0.2}Z`, m.ceramic.shade) + line(d`M-26 ${top}L${-sw * 0.2} ${ry - 26}`, m.ceramic.shade, 1.6) + path(d`M${-sw * 0.36} ${ry - 50}L-30 ${top - 6}H30L${sw * 0.36} ${ry - 50}q-22 14 -46 -2t-48 4t-46 -6t-44 8T${-sw * 0.36} ${ry - 50}Z`, m.snow.light);
  roof += rect(-sw / 2, ry - 28, sw, 34, cloth.base) + rect(-sw / 2, ry - 28, sw, 6, m.ceramic.light) + rect(-sw / 2, ry, sw, 6, cloth.shade) + lettering(sign, 0, ry - 18, 15, m.ceramic.light) + line(d`M${-sw / 2 + 12} ${ry - 8}h${Math.max(10, sw / 2 - sign.length * 9 - 34)}M${sw / 2 - 12} ${ry - 8}h${-Math.max(10, sw / 2 - sign.length * 9 - 34)}`, t.accents[1], 3);
  const n = Math.round(W / 13), lights = rect(-W * 0.2, ry + 10, W * 0.4, 5, t.color.bulb) + ellipse(0, ry + 14, W * 0.34, 26, t.color.windowLit, { opacity: o.glass }) + times(n, (i) => { const x = L - 6 + ((i + 0.5) * (W + 12)) / n, yy = ry + 11 + (i % 3) * 5, c = bulbColor(t, i); return circle(x, yy, 8, c, { opacity: o.glow }) + circle(x, yy, 2.8, c) + circle(x - 0.6, yy - 0.6, 1.1, t.color.bulb); });
  return { counter, roof, lights };
}

/** Walls, roof and sign of a rink kiosk. The serving window (top -190, sill -96) is drawn between the two. */
export function kiosk(t: StyleTokens, W: number, wallH: number, peak: number, c: Tone, sign: string, r: Rnd): { wall: string; roof: string; lights: string } {
  const m = t.material, o = t.shading.opacity, L = -W / 2, sw = Math.min(W - 30, sign.length * 22 + 34);
  if (t.theme === '1900s') { // pavilion with carved boards and flags
    let wall = rect(L, -wallH, W, wallH, c.base) + times(W / 22, (i) => rect(L + i * 22, -wallH, 2, wallH, c.shade)) + rect(L + W - 22, -wallH, 22, wallH, c.shade) + [L - 2, -L - 10].map((x) => rect(x, -wallH, 12, wallH, m.ceramic.base) + rect(x + 8, -wallH, 4, wallH, m.ceramic.shade)).join('') + rect(L, -92, W, 4, m.ceramic.base);
    wall += times(Math.floor(W / 44), (i) => path(d`M${L + 12 + i * 44} -14L${L + 30 + i * 44} -74L${L + 48 + i * 44} -14`, 'none', { stroke: c.light, 'stroke-width': 3 }));
    let roof = path(d`M${L - 26} ${-wallH}L${L * 0.42} ${peak + 34}H${-L * 0.42}L${-L + 26} ${-wallH}Z`, m.roof.base) + path(d`M${L * 0.5} ${peak + 34}Q${L * 0.44} ${peak + 20} ${L * 0.36} ${peak + 20}H${-L * 0.36}Q${-L * 0.44} ${peak + 20} ${-L * 0.5} ${peak + 34}q-20 34 -52 14t-50 8t-48 -10T${L * 0.5} ${peak + 34}Z`, m.snow.light) + times((W + 48) / 16, (i) => path(d`M${L - 24 + i * 16} ${-wallH}h16v6q-8 16 -16 0Z`, m.ceramic.light) + circle(L - 16 + i * 16, -wallH + 6, 2.4, c.shade)) + snowCap(L - 26, -wallH, W + 52, 7, m.snow, r);
    roof += [-1, 0, 1].map((q) => line(d`M${q * W * 0.2} ${peak + 22}v-${q ? 26 : 38}`, m.woodDark.base, 2.6) + path(d`M${q * W * 0.2} ${peak + (q ? -4 : -16)}l26 6l-26 7Z`, q ? m.clothBottom.light : t.accents[1])).join('');
    roof += rect(-sw / 2, -wallH - 46, sw, 32, m.ceramic.light, 6) + rect(-sw / 2 + 3, -wallH - 43, sw - 6, 26, 'none', 4, { stroke: c.base, 'stroke-width': 1.6 }) + lettering(sign, 0, -wallH - 38, 16, m.falu.base);
    return { wall, roof, lights: times(5, (i) => { const x = L + 20 + (i * (W - 40)) / 4, y = -wallH + 18; return line(d`M${x} ${y - 10}v8`, m.iron.base, 1.4) + circle(x, y + 10, 22, t.color.glow, { opacity: o.glow }) + ellipse(x, y + 9, 8, 11, i % 2 ? t.accents[1] : t.accents[0]) + ellipse(x, y + 10, 4, 7, t.color.windowLit); }) };
  }
  if (t.theme === '1950s') { // round-cornered kiosk with a wing roof
    const wall = rect(L, -wallH, W, wallH, m.ceramic.base) + rect(L + W - 26, -wallH, 26, wallH, m.ceramic.shade) + rect(L, -86, W, 60, c.base) + rect(L + W - 26, -86, 26, 60, c.shade) + rect(L, -26, W, 26, m.iron.base) + times(Math.floor(W / 30), (i) => path(d`M${L + 8 + i * 30} -34l9 -18l9 18Z`, i % 2 ? t.accents[1] : m.ceramic.light));
    let roof = path(d`M${L - 34} ${-wallH - 34}L0 ${-wallH - 6}L${-L + 34} ${-wallH - 34}V${-wallH - 22}L0 ${-wallH + 12}L${L - 34} ${-wallH - 22}Z`, t.accents[0]) + path(d`M0 ${-wallH - 6}L${-L + 34} ${-wallH - 34}V${-wallH - 22}L0 ${-wallH + 12}Z`, m.falu.base) + path(d`M${L - 34} ${-wallH - 34}L0 ${-wallH - 6}L${-L + 34} ${-wallH - 34}L${-L + 22} ${-wallH - 42}L0 ${-wallH - 18}L${L - 22} ${-wallH - 42}Z`, m.snow.light);
    roof += line(d`M${-sw * 0.3} ${-wallH - 20}V${peak + 60}M${sw * 0.3} ${-wallH - 20}V${peak + 60}`, m.iron.base, 4) + path(d`M${-sw / 2 - 8} ${peak + 22}H${sw / 2}L${sw / 2 + 8} ${peak + 62}H${-sw / 2}Z`, m.iron.base) + lettering(sign, 0, peak + 33, 18, t.accents[3]) + snowCap(-sw / 2 - 6, peak + 23, sw + 4, 5, m.snow, r) + burst(t, sw / 2 + 4, peak + 18, 24);
    return { wall, roof, lights: rect(-sw / 2, peak + 26, sw, 32, t.accents[3], 0, { opacity: o.faint }) + lettering(sign, 0, peak + 33, 18, t.color.bulb).replace(/stroke-width="[^"]*"/, 'stroke-width="1.1"') + times(16, (i) => { const u = (i + 0.5) / 8 - 1, x = u * (W / 2 + 26), y = -wallH + 14 - Math.abs(u) * 30; return circle(x, y + 3, 12, t.color.glow, { opacity: o.glow }) + circle(x, y + 3, 4.4, t.color.bulb); }) };
  }
  // 1990s: a steel container with a light box on the roof
  const wall = rect(L, -wallH, W, wallH, c.base) + times(W / 14, (i) => rect(L + i * 14, -wallH + 8, 6, wallH - 16, i % 2 ? c.light : c.shade)) + rect(L, -wallH, W, 9, c.shade) + rect(L, -10, W, 10, c.shade) + [L, -L - 9].map((x) => rect(x, -wallH, 9, wallH, c.shade)).join('') + path(d`M${L + 20} -34l10 -16l8 10l12 -18l8 22l14 -14`, 'none', { stroke: t.accents[1], 'stroke-width': 5 });
  const roof = rect(-sw / 2 - 12, -wallH - 62, sw + 24, 58, m.iron.base) + rect(-sw / 2 - 6, -wallH - 56, sw + 12, 46, t.color.windowLit) + rect(-sw / 2 - 6, -wallH - 56, sw + 12, 11, t.accents[0]) + lettering(sign, 0, -wallH - 38, 20, t.coats[1].shade) + snowCap(-sw / 2 - 12, -wallH - 61, sw + 24, 8, m.snow, r) + snowCap(L - 2, -wallH, (W - sw) / 2 - 10, 9, m.snow, r) + snowCap(sw / 2 + 14, -wallH, (W - sw) / 2 - 12, 9, m.snow, r) + rect(L - 14, -wallH + 10, W + 28, 9, t.accents[3]) + rect(L - 14, -wallH + 17, W + 28, 4, t.color.ink, 0, { opacity: o.shadow });
  return { wall, roof, lights: rect(-sw / 2 - 20, -wallH - 70, sw + 40, 74, t.color.glow, 0, { opacity: o.glass }) + times(26, (i) => { const x = L - 8 + (i * (W + 16)) / 25, y = -wallH + 25 + (i % 3) * 5, q = bulbColor(t, i); return circle(x, y, 8, q, { opacity: o.glow }) + circle(x, y, 2.8, q); }) };
}

/** Head of someone behind a counter, dressed for the time. (cx, y) is the middle of the head. */
export function sellerHead(t: StyleTokens, cx: number, y: number, hat: HatKind, hair: 'short' | 'long', hairTone: Tone, coat: Tone, accent: string): string {
  const m = t.material, r = 13.6, dress = headdress(t, { hat, hair, hairTone, coat, accent, child: false, seed: 1, x: cx, y, r, view: 'front', look: 0 });
  return g(dress.behind + circle(cx, y, r, m.skin.base) + circle(cx - 5, y + 2, 1.6, t.color.ink) + circle(cx + 5, y + 2, 1.6, t.color.ink) + line(d`M${cx - 3.4} ${y + 7.6}q3.4 3 6.800 0`, m.fabricA.shade, 1.3) + dress.over);
}
