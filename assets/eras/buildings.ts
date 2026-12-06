/** Shop fronts, roofs and whole city blocks of other times. The old town's gables are older than any theme, so they stay. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { between, circle, d, ellipse, lettering, line, path, pick, rect, rig, snowCap, star, svg, times, type Rnd } from '../kit.ts';

const SHOPS = { '1900s': ['BAGERI', 'TOBAK', 'HATTAR', 'KAFFE', 'TYGER', 'URMAKERI'], '1950s': ['RADIO', 'BAR', 'SKOR', 'CAFE', 'FOTO', 'GLASS'], '1990s': ['VIDEO', 'CD', 'DATA', 'PIZZA', 'SPORT', 'FOTO'] } as const;
export const shopName = (t: StyleTokens, seed: number) => (t.theme === 'pastel' ? '' : SHOPS[t.theme][seed % 6]);

/** What hangs over a shop window that is `sw` wide, around x `sx`, with its top at `st`. `name` replaces the theme's shop name. */
export function shopSign(t: StyleTokens, sx: number, sw: number, st: number, seed: number, c: Tone, r: Rnd, name: string = shopName(t, seed)): string {
  const m = t.material, o = t.shading.opacity, w = sw + 30, x = sx - w / 2;
  if (t.theme === '1900s') { // carved fascia with gilt letters, gas brackets on both sides
    return rect(x, st - 42, w, 36, c.shade) + rect(x + 3, st - 39, w - 6, 30, c.base) + rect(x + 6, st - 36, w - 12, 24, 'none', 0, { stroke: m.metal.base, 'stroke-width': 1.2 }) + lettering(name, sx, st - 32, 16, m.metal.light) + rect(x - 5, st - 46, w + 10, 6, c.light) + snowCap(x - 5, st - 45, w + 10, 7, m.snow, r) + [x + 4, x + w - 12].map((q) => rect(q, st - 6, 8, 168, c.base) + rect(q + 5, st - 6, 3, 168, c.shade)).join('')
      + [x + 14, x + w - 14].map((q) => line(d`M${q} ${st - 46}v-9`, m.iron.base, 2) + circle(q, st - 64, 22, t.color.glow, { opacity: o.glass }) + path(d`M${q - 6} ${st - 70}h12l-2.500 14h-7Z`, t.color.windowLit) + line(d`M${q - 7} ${st - 71}L${q} ${st - 77}L${q + 7} ${st - 71}Z`, m.iron.base, 2)).join('');
  }
  if (t.theme === '1950s') { // thin canopy, neon letters and an arrow
    const n = t.accents[seed % 4 === 2 ? 4 : seed % 4];
    return path(d`M${x - 8} ${st - 8}H${x + w + 8}L${x + w + 2} ${st + 2}H${x - 2}Z`, m.ceramic.base) + rect(x - 2, st - 1, w + 4, 4, n) + snowCap(x - 8, st - 7, w + 16, 6, m.snow, r) + times(Math.floor(w / 18), (i) => circle(x + 9 + i * 18, st + 6, 2.4, t.color.bulb))
      + rect(sx - w * 0.42, st - 46, w * 0.84, 32, m.iron.shade) + circle(sx, st - 30, 46, n, { opacity: o.faint }) + lettering(name, sx, st - 39, 18, n) + lettering(name, sx, st - 39, 18, t.color.bulb).replace(/stroke-width="[^"]*"/, 'stroke-width="1"');
  }
  // a plastic light box, posters in the window
  const n = t.accents[seed % 5];
  return rect(x - 4, st - 44, w + 8, 38, m.iron.base) + rect(x, st - 40, w, 30, n) + rect(x, st - 40, w, 7, m.ceramic.light) + lettering(name, sx, st - 30, 16, m.ceramic.light) + rect(x - 8, st - 50, w + 16, 46, t.color.glow, 0, { opacity: o.glass }) + snowCap(x - 4, st - 43, w + 8, 7, m.snow, r)
    + times(3, (i) => rect(sx - sw / 2 + 8 + i * 20, st + 8, 16, 22, pick(r, t.accents)) + rect(sx - sw / 2 + 10 + i * 20, st + 11, 12, 8, m.ceramic.light)) + path(star(sx + sw * 0.3, st + 24, 17, 10, 12), t.accents[0]) + line(d`M${sx + sw * 0.3 - 7} ${st + 24}h14`, m.ceramic.light, 3);
}

/** Things on the roof and the wall that tell the time. `L` is the left edge, `eaves` the top of the wall. */
export function trappings(t: StyleTokens, L: number, W: number, eaves: number, ground: number, seed: number): string {
  const m = t.material, o = t.shading.opacity;
  if (t.theme === '1950s') { // television aerial, and on every third house an upright neon sign
    const x = L + W * 0.22, y = eaves - 60;
    const aerial = line(d`M${x} ${y + 60}V${y - 66}M${x - 30} ${y - 58}H${x + 30}M${x - 24} ${y - 68}v20M${x - 10} ${y - 70}v24M${x + 6} ${y - 70}v24M${x + 22} ${y - 68}v20M${x - 18} ${y - 34}H${x + 18}`, m.iron.light, 2);
    const n = t.accents[Math.floor(seed / 3) % 2 ? 0 : 3], sx = L + 12, word = ['HOTELL', 'DANS', 'BIO'][Math.floor(seed / 3) % 3], sy = -ground - 34 - word.length * 30;
    return aerial + (seed % 3 ? '' : line(d`M${sx - 8} ${sy + 12}h14M${sx - 8} ${-ground - 48}h14`, m.iron.base, 3) + rect(sx - 2, sy, 34, word.length * 30 + 10, m.iron.shade) + rect(sx - 12, sy - 10, 54, word.length * 30 + 30, n, 0, { opacity: o.faint }) + [...word].map((q, i) => lettering(q, sx + 15, sy + 9 + i * 30, 18, n) + lettering(q, sx + 15, sy + 9 + i * 30, 18, t.color.bulb).replace(/stroke-width="[^"]*"/, 'stroke-width="1"')).join(''));
  }
  if (t.theme === '1990s') { // satellite dishes
    return times(2, (i) => { const x = L + 18 + i * (W - 40) * 0.98 - (i ? 6 : 0), y = eaves + 200 + ((seed * 7 + i * 5) % 3) * 60; return line(d`M${x} ${y + 4}l${i ? 10 : -10} 14`, m.iron.base, 2.6) + ellipse(x, y, 15, 17, m.granite.light) + ellipse(x + 2, y + 1, 12, 14, m.ceramic.base) + line(d`M${x + 2} ${y + 4}L${x + 14} ${y - 4}`, m.iron.base, 1.8) + circle(x + 14, y - 4, 2.6, m.iron.base) + path(d`M${x - 13} ${y - 11}Q${x} ${y - 25} ${x + 13} ${y - 11}Q${x} ${y - 17} ${x - 13} ${y - 11}Z`, m.snow.light); });
  }
  return '';
}

/** What stands in a lit window instead of electric stars and candlesticks. */
export function windowLife(t: StyleTokens, kind: number, cx: number, top: number, w: number, h: number, seed: number): string | null {
  const m = t.material, o = t.shading.opacity;
  if (t.theme === '1900s' && kind < 0.78) return kind < 0.36 ? circle(cx, top + h * 0.7, 20, t.color.bulb, { opacity: o.glow }) + path(d`M${cx - 10} ${top + h}h20l-4 -8h-12Z`, m.metal.base) + path(d`M${cx - 6} ${top + h - 8}q-3 -14 3 -20h6q6 6 3 20Z`, t.color.bulb) + path(d`M${cx - 13} ${top + h * 0.62}h26l-6 -14h-14Z`, t.accents[seed % 2 ? 0 : 2]) // oil lamp
    : times(3, (i) => rect(cx - 17 + i * 15, top + h - 22 - (i % 2) * 6, 4, 22 + (i % 2) * 6, m.paper.light) + ellipse(cx - 15 + i * 15, top + h - 27 - (i % 2) * 6, 2.4, 5, t.color.bulb) + circle(cx - 15 + i * 15, top + h - 26 - (i % 2) * 6, 8, t.color.bulb, { opacity: o.glow })) + line(d`M${cx - 22} ${top + h * 0.24}q11 7 22 0t22 0`, m.ceramic.light, 2);
  if (t.theme === '1990s' && kind < 0.5) return times(14, (i) => { const u = i / 14, p = u * 2 * (w + h), [x, y] = p < w ? [p, 0] : p < w + h ? [w, p - w] : p < 2 * w + h ? [2 * w + h - p, h] : [0, 2 * (w + h) - p], c = t.accents[i % 5]; return circle(cx - w / 2 + 5 + x * (1 - 10 / w), top + 5 + y * (1 - 10 / h), 6, c, { opacity: o.glow }) + circle(cx - w / 2 + 5 + x * (1 - 10 / w), top + 5 + y * (1 - 10 / h), 2.8, c); });
  if (t.theme === '1990s' && kind < 0.66) return rect(cx - 15, top + h - 30, 30, 24, m.iron.base) + rect(cx - 12, top + h - 27, 24, 18, t.color.glass) + rect(cx - 8, top + h - 6, 16, 6, m.iron.light); // the television
  return null;
}

export interface Block { width: number; floors: number; tone: number; sign: string; tower: boolean; lit: number }

/** A city block of the 1950s or the 1990s. Null for other times: the stone palace fits those. */
export function cityBlock(t: StyleTokens, p: Block, r: Rnd): string | null {
  if (t.theme !== '1950s' && t.theme !== '1990s') return null;
  const m = t.material, o = t.shading.opacity, c = p.tone < 0 ? m.granite : t.facades[p.tone], W = p.width, L = -W / 2, G = 128, F = 78, top = -(G + p.floors * F), roof = 92, height = -top + roof + 200;
  let s = '', lights = '';
  if (t.theme === '1950s') { // flat roof, window bands, colored panels, a thin canopy
    const bays = Math.max(4, Math.round(W / 52)), panel = t.facades[(Math.max(0, p.tone) + 2) % 7];
    s += rect(L, top - 14, W, 14 - top, m.ceramic.base) + rect(-L - 16, top - 14, 16, 14 - top, m.ceramic.shade) + rect(L + W * 0.12, top - 48, W * 0.34, 36, c.shade) + snowCap(L + W * 0.12, top - 47, W * 0.34, 8, m.snow, r) + line(d`M${-L - 60} ${top - 14}V${top - 84}M${-L - 84} ${top - 74}h48M${-L - 78} ${top - 82}v16M${-L - 42} ${top - 82}v16`, m.iron.light, 2.4) + rect(L - 8, top - 18, W + 16, 10, m.ceramic.light) + rect(L - 8, top - 10, W + 16, 4, m.ceramic.shade) + snowCap(L - 8, top - 17, W + 16, 8, m.snow, r);
    for (let f = 0; f < p.floors; f++) {
      const y = top + f * F + 10;
      s += rect(L + 8, y, W - 24, 40, t.color.skyTop) + rect(L + 8, y + 40, W - 24, F - 44, c.base) + rect(L + 8, y + F - 8, W - 24, 4, c.shade);
      s += times(bays, (b) => {
        const x = L + 8 + (b * (W - 24)) / bays, w = (W - 24) / bays, on = r() < p.lit;
        if (on) lights += rect(x, y, w, 40, t.color.glow, 0, { opacity: o.glass });
        return (on ? rect(x, y, w, 40, t.color.windowLit) + rect(x, y, w, 12, t.color.glow) + (r() < 0.4 ? path(d`M${x + 4} ${y + 40}v-9h${w - 8}v9Z`, panel.base) : path(d`M${x} ${y}h${w * 0.3}v40h${-w * 0.3}Z`, pick(r, [m.paper.base, t.coats[0].base, t.coats[3].base]))) : path(d`M${x + 4} ${y + 30}L${x + w * 0.7} ${y}h${w * 0.2}L${x + 4} ${y + 40}Z`, t.color.glass, { opacity: o.glass })) + ((b + f) % 3 ? '' : rect(x + 3, y + 43, w - 6, F - 53, panel.base)) + rect(x - 1.6, y, 3.2, F - 4, m.ceramic.light);
      }) + snowCap(L + 8, y + 41, W - 24, 3.4, m.snow, r);
    }
    s += rect(L, -G, W, G, m.iron.base) + rect(L + 8, -G + 22, W - 16, G - 30, t.color.windowLit) + rect(L + 8, -G + 22, W - 16, 24, t.color.glow);
    s += times(bays, (b) => { const x = L + 8 + (b * (W - 16)) / bays, w = (W - 16) / bays; return (b % 3 === 1 ? path(d`M${x + w / 2} -78l-12 32h24Z`, m.fir.base) + path(d`M${x + w / 2} -60l-16 34h32Z`, m.fir.base) : times(3, (i) => rect(x + 6 + i * (w / 3.6), -8 - between(r, 14, 44), w / 5, 44, pick(r, t.accents)))) + line(d`M${x} ${-G + 22}V0`, m.metal.base, 2.4); }) + rect(L, -9, W, 9, m.iron.shade);
    s += path(d`M${L - 8} ${-G + 2}H${-L + 8}L${-L + 3} ${-G + 16}H${L - 3}Z`, m.ceramic.light) + path(d`M${L - 4} ${-G + 14}H${-L + 4}V${-G + 18}H${L - 4}Z`, t.accents[0]) + snowCap(L - 6, -G + 3, W + 12, 7, m.snow, r);
    lights += times(Math.floor(W / 26), (i) => circle(L + 13 + i * 26, -G + 22, 8, t.color.glow, { opacity: o.glow }) + circle(L + 13 + i * 26, -G + 22, 2.6, t.color.bulb)) + ellipse(0, -50, W * 0.5, 60, t.color.glow, { opacity: o.faint });
    if (p.tower) s += path(d`M-7 ${top - 14}L-3 ${top - 190}H3L7 ${top - 14}Z`, m.iron.light) + rect(-30, top - 110, 60, 60, m.ceramic.base) + rect(14, top - 110, 16, 60, m.ceramic.shade) + circle(0, top - 80, 21, t.color.windowLit) + line(d`M0 ${top - 80}v-13M0 ${top - 80}l9 5`, t.color.ink, 2.6) + times(12, (i) => circle(17 * Math.cos(i * 0.5236), top - 80 + 17 * Math.sin(i * 0.5236), 1.2, t.color.ink)) + snowCap(-30, top - 109, 60, 7, m.snow, r) + path(star(0, top - 190, 20, 5, 4), t.accents[1]);
    if (p.sign) { const sw = p.sign.length * 30; s += times(p.sign.length, (i) => line(d`M${-sw / 2 + 15 + i * 30} ${top - 12}v-12`, m.iron.base, 2)) + lettering(p.sign, 0, top - 56, 32, t.accents[0]); lights += lettering(p.sign, 0, top - 56, 32, t.accents[0]) + lettering(p.sign, 0, top - 56, 32, t.color.bulb).replace(/stroke-width="[^"]*"/, 'stroke-width="1.6"') + ellipse(0, top - 40, sw * 0.6, 40, t.accents[0], { opacity: o.faint }); }
    return svg(W + 16, height, s + rig('lights', [0, 0], lights));
  }
  // 1990s: mirrored grid, colored frame, a big gable over the entrance
  const bays = Math.max(4, Math.round(W / 46)), q = W / bays, frame = p.tone < 0 ? t.facades[6] : c, mid = Math.min(W * 0.42, 190);
  s += rect(L, top - 10, W, 10 - top, frame.base) + rect(-L - 14, top - 10, 14, 10 - top, frame.shade) + rect(L - 4, top - 18, W + 8, 12, frame.light) + snowCap(L - 4, top - 17, W + 8, 8, m.snow, r) + rect(L + W * 0.08, top - 42, 52, 26, m.granite.base) + times(4, (i) => line(d`M${L + W * 0.08 + 6} ${top - 36 + i * 5}h40`, m.granite.shade, 1.6));
  for (let f = 0; f < p.floors; f++) s += times(bays, (b) => {
    const x = L + b * q + 4, y = top + f * F + 6, w = q - 6, h = F - 12, on = r() < p.lit * 0.8;
    if (on && (f || Math.abs(x + w / 2) > mid / 2 + 12 + w / 2)) lights += rect(x, y, w, h, t.color.glow, 0, { opacity: o.faint });
    return rect(x, y, w, h, on ? t.color.windowLit : t.color.skyBottom) + (on ? rect(x, y, w, 7, t.color.bulb) + (r() < 0.5 ? times(5, (i) => line(d`M${x} ${y + 14 + i * 7}h${w}`, m.paper.shade, 1.4)) : rect(x + w * 0.2, y + h - 18, w * 0.5, 18, m.granite.base)) : path(d`M${x} ${y + h * 0.6}L${x + w} ${y + 6}v${h * 0.3}L${x} ${y + h * 0.95}Z`, t.color.glass, { opacity: o.glass })) + line(d`M${x} ${y + h / 2}h${w}`, frame.shade, 1.6);
  });
  // gable and round window
  s += path(d`M${-mid / 2 - 12} ${top + F}V${top - 6}L0 ${top - 74}L${mid / 2 + 12} ${top - 6}V${top + F}Z`, t.accents[p.tone < 0 ? 0 : (p.tone + 3) % 5]) + path(d`M0 ${top - 74}L${mid / 2 + 12} ${top - 6}V${top + F}H${mid * 0.3}V${top}Z`, t.color.ink, { opacity: o.faint }) + path(d`M${-mid / 2 - 18} ${top - 4}L0 ${top - 82}L${mid / 2 + 18} ${top - 4}L${mid / 2 + 8} ${top - 2}L0 ${top - 68}L${-mid / 2 - 8} ${top - 2}Z`, m.snow.light) + circle(0, top - 14, 26, m.ceramic.light) + circle(0, top - 14, 21, p.tower ? t.color.ink : t.color.windowLit) + (p.tower ? line(d`M0 ${top - 14}v-13M0 ${top - 14}l9 5`, t.accents[1], 2.6) : line(d`M-21 ${top - 14}h42M0 ${top - 35}v42`, m.ceramic.light, 3));
  // shops with light boxes
  const shops = Math.max(2, Math.round(W / 150)), e = W / shops;
  s += rect(L, -G, W, G, m.granite.base) + rect(L, -8, W, 8, m.granite.shade) + times(shops, (i) => {
    const x = L + i * e + 8, w = e - 16, n = t.accents[(i * 2 + p.floors) % 5];
    lights += rect(x - 6, -G - 2, w + 12, 36, n, 0, { opacity: o.faint }) + rect(x, -86, w, 78, t.color.glow, 0, { opacity: o.faint });
    return rect(x, -G + 4, w, 26, n) + rect(x, -G + 4, w, 6, m.ceramic.light) + lettering(['SPORT', 'MODE', 'CD', 'VIDEO', 'SKOR'][(i + p.floors) % 5], x + w / 2, -G + 14, 12, m.ceramic.light) + rect(x, -92, w, 84, t.color.windowLit) + rect(x, -92, w, 8, t.color.bulb) + times(Math.floor(w / 22), (j) => rect(x + 6 + j * 22, -8 - between(r, 18, 50), 14, 50, pick(r, t.accents)) + rect(x + 6 + j * 22, -16, 14, 8, m.ceramic.base)) + line(d`M${x + w / 2} -92V-8`, m.iron.light, 3) + path(star(x + w * 0.25, -70, 12, 7, 10), t.accents[0]);
  });
  s += snowCap(L - 2, -G, W + 4, 7, m.snow, r);
  if (p.sign) { const sw = p.sign.length * 25 + 26, y = top + F * 0.5; s += rect(-sw / 2 - 4, y, sw + 8, 44, m.iron.base) + rect(-sw / 2, y + 4, sw, 36, m.ceramic.light) + lettering(p.sign, 0, y + 12, 20, t.accents[0]); lights += rect(-sw / 2 - 12, y - 8, sw + 24, 60, t.color.glow, 0, { opacity: o.glass }); }
  return svg(W + 16, height, s + rig('lights', [0, 0], lights));
}

/** Signs that shine through the night tint: a light patch over the neon of the 1950s and the light boxes of the 1990s. */
export function signLight(t: StyleTokens, px: number, L: number, W: number, ground: number, seed: number): string {
  if (t.theme !== '1950s' && t.theme !== '1990s') return '';
  const o = t.shading.opacity, sx = -px * 0.94, w = W * 0.46 + 30, n = t.accents[t.theme === '1950s' ? (seed % 4 === 2 ? 4 : seed % 4) : seed % 5];
  const shop = t.theme === '1950s' ? rect(sx - w * 0.42, -248, w * 0.84, 32, n, 0, { opacity: o.glow }) : rect(sx - w / 2, -242, w, 30, n, 0, { opacity: o.shadow });
  if (t.theme === '1990s' || seed % 3) return shop;
  const word = ['HOTELL', 'DANS', 'BIO'][Math.floor(seed / 3) % 3], sy = -ground - 34 - word.length * 30;
  return shop + [...word].map((q, i) => times(3, () => lettering(q, L + 27, sy + 9 + i * 30, 18, t.color.bulb))).join('') + rect(L + 10, sy, 34, word.length * 30 + 10, t.accents[Math.floor(seed / 3) % 2 ? 0 : 3], 0, { opacity: o.glow });
}
