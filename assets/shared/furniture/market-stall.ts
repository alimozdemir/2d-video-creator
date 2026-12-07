import type { StyleTokens } from '../../../styles/schema.ts';
import { between, circle, d, ellipse, g, hang, hangLine, icicles, lettering, line, path, pick, rect, rig, rng, snowCap, star, svg, times, type Rnd } from '../../kit.ts';
import { stall } from '../../eras/stalls.ts';

/** Falu-red Stortorget market hut. The vendor is a separate character placed behind the counter. */
export interface MarketStallParams {
  width: number;
  goods: 'glogg' | 'cookies' | 'crafts' | 'candles' | 'sausage' | 'candy';
  sign: string;
  part: 'all' | 'back' | 'front';
  seed: number;
}
export const defaults: MarketStallParams = { width: 320, goods: 'glogg', sign: 'GLÖGG', part: 'all', seed: 1 };

export function marketStallArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;
  const COUNTER = -98, EAVES = -232;
  function marketStall(params: Partial<MarketStallParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed);
    const W = p.width, L = -W / 2;

    let back = rect(L + 8, EAVES, W - 16, -EAVES, m.wood.shade) + times((W - 16) / 20, (i) => line(d`M${L + 8 + i * 20} ${EAVES}V0`, m.woodDark.base, 1.6));
    back += rig('glow', [0, EAVES + 30], ellipse(0, EAVES + 30, W * 0.46, 84, t.color.glow, { opacity: o.glow }) + ellipse(0, EAVES + 24, W * 0.3, 52, t.color.windowLit, { opacity: o.glow }));
    for (const y of [EAVES + 62, EAVES + 98]) {
      back += rect(L + 16, y, W - 32, 5, m.wood.light) + rect(L + 16, y + 5, W - 32, 3, m.woodDark.shade);
      let x = L + 20;
      while (x < -L - 34) { const w = between(r, 9, 17), h = between(r, 13, 26); back += shelfItem(p.goods, x, y, w, h, r); x += w + between(r, 2, 6); }
    }

    const era = t.theme === 'pastel' ? null : stall(t, W, p.sign, p.seed, COUNTER, EAVES, r);
    let front = era ? era.counter : rect(L, COUNTER, W, -COUNTER, m.falu.base) + times(W / 17, (i) => rect(L + i * 17, COUNTER, 15.4, -COUNTER, i % 5 === 2 ? m.falu.light : i % 4 === 1 ? m.falu.shade : m.falu.base) + line(d`M${L + i * 17 + 5} ${COUNTER + 18 + (i * 13) % 40}v${14 + (i * 7) % 22}`, m.falu.shade, 1));
    if (!era) {
      front += line(d`M${L + 8} -10L${-8} ${COUNTER + 16}M8 ${COUNTER + 16}L${-L - 8} -10`, m.falu.shade, 1.6);
      front += path(d`M0 -66q-17 -18 -17 -4t17 24q17 -12 17 -24t-17 4Z`, m.ceramic.light) + path('M0 -62q-10 -10 -10 -2t10 14q10 -6 10 -14t-10 2Z', m.falu.light);
      front += rect(L - 3, -9, W + 6, 9, m.falu.shade) + snowCap(L - 6, 0, W + 12, 9, m.snow, r);
      for (const x of [L, -L - 13]) front += rect(x, EAVES - 8, 13, -EAVES + 8, m.ceramic.base) + rect(x + 8, EAVES - 8, 5, -EAVES + 8, m.ceramic.shade);
    }
    // counter and goods
    front += rect(L - 12, COUNTER - 6, W + 24, 10, m.wood.light) + rect(L - 12, COUNTER + 2, W + 24, 5, m.wood.shade) + rect(L, COUNTER + 7, W, 8, t.color.ink, 0, { opacity: o.shadow });
    if (!era) front += times(Math.round(W / 40), (i) => { const q = W / Math.round(W / 40), x = L + i * q, pts = hang(x, COUNTER + 9, x + q, COUNTER + 9, 9, 9); return line(hangLine(x, COUNTER + 9, x + q, COUNTER + 9, 9), m.fir.shade, 6) + pts.map(([a, b], j) => line(d`M${a - 3} ${b + 4}L${a} ${b}l3 4`, j % 2 ? m.fir.light : m.fir.base, 2)).join('') + circle(x + q / 2, COUNTER + 19, 2.6, t.accents[0]); });
    front += counterGoods(p.goods, L, W, COUNTER - 6, r);

    if (era) front += era.roof + rig('lights', [0, EAVES - 4], era.lights);
    else {
      // roof: front slope with shingles under a thick snow blanket
      const ry = EAVES - 4, peak = ry - 92;
      front += path(d`M${L - 30} ${ry}L${L + 14} ${peak}H${-L - 14}L${-L + 30} ${ry}Z`, m.woodDark.base);
      front += times(6, (row) => times((W + 60) / 18, (i) => { const y = ry - 4 - row * 15, inset = ((ry - y) / 92) * 44; const x = L - 28 + i * 18 + (row % 2) * 9; return x > L - 28 + inset && x < -L + 12 - inset ? rect(x, y - 9, 16, 11, (i + row) % 3 ? m.woodDark.light : m.woodDark.shade, 1.5) : ''; }));
      const q = (W + 24) / 5;
      front += path(d`M${L + 2} ${peak - 4}Q${L + 8} ${peak - 17} ${L + 26} ${peak - 17}H${-L - 26}Q${-L - 8} ${peak - 17} ${-L - 2} ${peak - 4}L${-L + 14} ${ry - 32}` + times(5, (i) => d`q${-q / 2} ${i % 2 ? 34 : 13} ${-q} ${i % 2 ? -5 : 5}`) + 'Z', m.snow.shade);
      front += path(d`M${L + 2} ${peak - 4}Q${L + 8} ${peak - 17} ${L + 26} ${peak - 17}H${-L - 26}Q${-L - 8} ${peak - 17} ${-L - 2} ${peak - 4}L${-L + 11} ${ry - 42}` + times(5, (i) => d`q${-q / 2} ${i % 2 ? 31 : 11} ${-q + 1.4} ${i % 2 ? -5 : 5}`) + 'Z', m.snow.light);
      front += line(d`M${L + 40} ${peak + 2}q50 8 96 0M${-L - 100} ${peak + 10}q30 6 60 -2`, m.snow.base, 4);
      front += rect(L - 32, ry - 3, W + 64, 11, m.ceramic.base) + rect(L - 32, ry + 4, W + 64, 4, m.ceramic.shade) + snowCap(L - 32, ry - 2, W + 64, 7, m.snow, r) + icicles(L - 28, ry + 8, W + 56, 15, m.snow.base, r);
      // sign
      const sw = Math.min(W * 0.86, p.sign.length * 22 + 32);
      front += rect(-sw / 2 + 3, ry - 45, sw, 40, t.color.ink, 5, { opacity: o.shadow }) + rect(-sw / 2, ry - 49, sw, 40, m.woodDark.shade, 5) + rect(-sw / 2 + 3, ry - 46, sw - 6, 34, m.woodDark.base, 3) + line(d`M${-sw / 2 + 9} ${ry - 37}h${sw - 18}M${-sw / 2 + 9} ${ry - 20}h${sw - 18}`, m.woodDark.light, 1) + lettering(p.sign, 0, ry - 34, 17, t.color.windowLit) + snowCap(-sw / 2 + 2, ry - 48, sw - 4, 4, m.snow, r);
      // lights under the eaves
      const n = Math.round(W / 20);
      let lights = times(n, (i) => { const x = L + ((i + 0.5) * W) / n, y = ry + 15 + (i % 2) * 4; return line(d`M${x} ${ry + 7}v${y - ry - 9}`, m.iron.base, 1.2) + circle(x, y, 11, t.color.glow, { opacity: o.glow }) + circle(x, y, 4, i % 3 ? t.color.bulb : t.color.windowLit); });
      front += rig('lights', [0, ry], lights);
    }
    return svg(W + 90, 350, (p.part !== 'front' ? rig('back', [0, 0], back) : '') + (p.part !== 'back' ? rig('front', [0, 0], front) : ''));
  }

  function shelfItem(goods: MarketStallParams['goods'], x: number, y: number, w: number, h: number, r: Rnd) {
    const c = pick(r, t.accents);
    if (goods === 'glogg') return path(d`M${x} ${y}v${-h * 0.62}q0 -4 ${w * 0.32} -6v${-h * 0.4}h${w * 0.36}v${h * 0.4}q${w * 0.32} 2 ${w * 0.32} 6v${h * 0.62}Z`, pick(r, [m.falu.shade, m.fir.base, m.falu.base])) + rect(x + 1, y - h * 0.46, w - 2, h * 0.26, m.paper.light);
    if (goods === 'candles') return rect(x + w * 0.2, y - h, w * 0.6, h, pick(r, [m.ceramic.light, t.accents[0], m.ceramic.base])) + ellipse(x + w / 2, y - h - 4, 2, 4, t.color.bulb) + circle(x + w / 2, y - h - 3, 8, t.color.glow, { opacity: o.glow });
    if (goods === 'crafts') return dala(x, y, w * 1.1, pick(r, [t.accents[0], t.accents[3], t.accents[0]]));
    return rect(x, y - h, w, h, m.ceramic.base, 2.5) + rect(x + 1, y - h * 0.7, w - 2, h * 0.65, c, 2) + rect(x - 0.5, y - h - 2, w + 1, 4, t.accents[0], 1.5);
  }

  /** Painted Dala horse, w wide, standing on y. */
  function dala(x: number, y: number, w: number, color: string) {
    const u = w / 20;
    return g(path('M2 0V-13Q2 -16 6 -16H10Q12 -24 17 -25L19 -23L21 -19L19.5 -17.5L16.5 -18.5Q17 -13 16 -10V0H12.500V-7H6V0Z', color) + line('M11.500 -18Q14 -20 15 -24', m.ceramic.light, 1.2) + path('M7 -15h5l-.5 5h-4Z', t.accents[1]) + line('M8 -12.500h3', t.accents[2], 1.2), { transform: d`translate(${x} ${y}) scale(${u})` });
  }

  function heart(x: number, y: number, s: number) {
    return line(d`M${x} ${y - s - 12}v12`, m.falu.light, 1.2) + path(d`M${x} ${y - s * 0.5}q${-s} ${-s} ${-s} 0t${s} ${s * 1.3}q${s} ${-s * 0.4} ${s} ${-s * 1.3}t${-s} 0Z`, m.wood.shade) + line(d`M${x} ${y - s * 0.2}q${-s * 0.7} ${-s * 0.7} ${-s * 0.7} 0t${s * 0.7} ${s * 0.9}q${s * 0.7} ${-s * 0.3} ${s * 0.7} ${-s * 0.9}t${-s * 0.7} 0`, m.ceramic.light, 1.3);
  }

  function counterGoods(goods: MarketStallParams['goods'], L: number, W: number, y: number, r: Rnd) {
    const x0 = L + 22, x1 = -L - 22, top = EAVES + 14;
    let s = '';
    if (goods === 'glogg') {
      const x = x0 + 48;
      s += path(d`M${x - 38} ${y - 40}Q${x - 36} ${y} ${x - 22} ${y}h44Q${x + 36} ${y} ${x + 38} ${y - 40}Z`, m.pot.base) + path(d`M${x + 12} ${y - 40}Q${x + 20} ${y - 10} ${x + 8} ${y}h14Q${x + 36} ${y} ${x + 38} ${y - 40}Z`, m.pot.shade) + line(d`M${x - 30} ${y - 30}q3 18 9 25`, m.pot.light, 4) + ellipse(x, y - 41, 39, 7, m.pot.light) + ellipse(x, y - 41, 33, 5, m.falu.shade) + circle(x - 10, y - 41, 4, t.accents[1]) + circle(x + 13, y - 40, 4, t.accents[1]) + line(d`M${x + 18} ${y - 40}l16 -34`, m.metal.light, 3);
      s += rig('steam', [x, y - 44], line(d`M${x - 12} ${y - 50}q-9 -12 0 -24t0 -24M${x + 6} ${y - 50}q9 -14 0 -28t2 -26`, t.color.steam, 5, { opacity: o.glow }));
      s += times(8, (i) => { const cx = x + 62 + (i % 4) * 19 + (i > 3 ? 9 : 0), cy = y - (i > 3 ? 18 : 0); return i === 7 ? '' : path(d`M${cx - 7} ${cy - 17}h14l-2 17h-10Z`, i % 2 ? t.accents[0] : m.ceramic.light) + rect(cx + 2, cy - 17, 4, 16, t.color.ink, 0, { opacity: o.faint }) + rect(cx - 7, cy - 17, 14, 3, m.ceramic.base); });
      s += path(d`M${x1 - 46} ${y - 12}h44l-6 12h-32Z`, m.straw.shade) + times(6, (i) => circle(x1 - 40 + i * 6.600, y - 14 - (i % 2) * 5, 6, i % 2 ? t.accents[1] : m.pot.light));
    } else if (goods === 'cookies') {
      // gingerbread house, stacks and hanging hearts
      const x = x0 + 40;
      s += rect(x - 26, y - 34, 52, 34, m.wood.shade) + path(d`M${x - 35} ${y - 32}L${x} ${y - 66}L${x + 35} ${y - 32}Z`, m.wood.base) + line(d`M${x - 35} ${y - 32}L${x} ${y - 66}L${x + 35} ${y - 32}`, m.ceramic.light, 5) + times(6, (i) => circle(x - 25 + i * 10, y - 33, 4, i % 2 ? t.accents[0] : m.ceramic.light)) + rect(x - 7, y - 22, 14, 22, m.woodDark.base, 5) + rect(x - 21, y - 22, 9, 10, t.color.windowLit) + rect(x + 12, y - 22, 9, 10, t.color.windowLit) + circle(x, y - 45, 4, t.accents[2]);
      s += times(3, (i) => times(5, (j) => rect(x + 56 + i * 32, y - 6 - j * 6, 26, 5, j % 2 ? m.wood.base : m.wood.shade, 2.5))) + path(d`M${x1 - 56} ${y - 14}h58l-7 14h-44Z`, m.straw.base) + times(7, (i) => circle(x1 - 48 + i * 7, y - 15 - (i % 2) * 5, 6, i % 2 ? m.wood.base : m.wood.light));
      s += times(W / 36 - 1, (i) => heart(L + 34 + i * 36, top + 26 + (i % 2) * 12, 11));
    } else if (goods === 'crafts') {
      s += dala(x0, y, 44, t.accents[0]) + dala(x0 + 48, y, 32, t.accents[3]) + dala(x0 + 84, y, 24, t.accents[0]) + dala(x0 + 112, y, 18, t.accents[1]);
      s += times(3, (i) => { const x = x1 - 94 + i * 34, c = t.coats[(i * 2 + 1) % 6]; return rect(x, y - 24, 30, 24, c.base, 3) + rect(x, y - 13, 30, 3, c.shade) + times(4, (j) => path(d`M${x + 3 + j * 6.500} ${y - 15}l3 -6 3 6Z`, m.ceramic.light)); });
      s += line(d`M${L + 16} ${top + 6}H${-L - 16}`, m.straw.base, 1.6) + times(W / 30 - 1, (i) => { const x = L + 32 + i * 30, c = pick(r, t.coats); return path(d`M${x - 7} ${top + 6}h14v12q8 0 7 8t-8 5q0 9 -6 9t-7 -9Z`, c.light) + rect(x - 8, top + 4, 16, 6, m.ceramic.light, 2) + line(d`M${x - 5} ${top + 20}l3 -4 3 4 3 -4`, m.ceramic.light, 1.6); });
    } else if (goods === 'candles') {
      s += times(W / 17 - 3, (i) => { const x = x0 + 8 + i * 16.500, h = Math.abs(x - W * 0.1) < 26 ? 10 : 15 + ((i * 17) % 30); return rect(x - 4.500, y - h, 9, h, i % 3 ? m.ceramic.light : t.accents[0], 1) + rect(x + 1, y - h, 3.500, h, i % 3 ? m.ceramic.shade : m.falu.base) + circle(x, y - h - 5, 12, t.color.glow, { opacity: o.glow }) + ellipse(x, y - h - 5, 2.400, 5, t.color.bulb); });
      s += times((W - 42) / 58, (i) => { const x = L + 42 + i * 58, yy = top + 27 + (i % 2) * 9; return line(d`M${x} ${top - 6}V${yy - 18}`, m.iron.base, 1.2) + circle(x, yy, 27, t.color.glow, { opacity: o.glass }) + path(star(x, yy, 19, 8, 7), i % 2 ? t.accents[0] : m.ceramic.light) + circle(x, yy, 6, t.color.bulb); });
    } else if (goods === 'sausage') {
      s += times(W / 22 - 1, (i) => { const x = L + 28 + i * 22; return line(d`M${x - 6} ${top}q-2 34 6 36t6 -36`, i % 2 ? m.falu.base : m.pot.shade, 7) + line(d`M${x - 7} ${top + 5}q-1 20 3 26`, m.pot.light, 1.6); });
      s += rect(x0, y - 18, W * 0.4, 18, m.iron.base, 2) + rect(x0 - 3, y - 20, W * 0.4 + 6, 4, m.iron.light) + times(8, (i) => line(d`M${x0 + 10 + i * 14} ${y - 22}l8 -5`, m.pot.base, 6)) + rig('steam', [x0 + 50, y - 26], line(d`M${x0 + 30} ${y - 34}q-9 -13 0 -26M${x0 + 76} ${y - 34}q9 -13 0 -28`, t.color.steam, 5, { opacity: o.glow }));
      s += times(3, (i) => path(d`M${x1 - 100 + i * 34} ${y}q-3 -22 15 -22t15 22Z`, m.straw.base) + path(d`M${x1 - 84 + i * 34} ${y - 22}q18 2 14 22h-8Z`, m.straw.shade) + line(d`M${x1 - 94 + i * 34} ${y - 11}l5 -5M${x1 - 86 + i * 34} ${y - 10}l5 -6`, m.ceramic.light, 1.6));
    } else {
      s += times(W / 40 - 1, (i) => { const x = x0 + i * 38, c = t.accents[i % 5]; return rect(x, y - 32, 30, 32, m.ceramic.base, 4) + rect(x + 2, y - 24, 26, 22, c, 3) + times(6, (j) => circle(x + 7 + (j % 3) * 8, y - 19 + Math.floor(j / 3) * 9, 3, j % 2 ? m.ceramic.light : t.accents[(i + 2) % 5])) + rect(x - 1, y - 37, 32, 6, t.accents[0], 2); });
      s += times(W / 26 - 1, (i) => { const x = L + 32 + i * 26, yy = top; return line(d`M${x} ${yy + 36}V${yy + 8}q0 -9 7 -9t7 9`, m.ceramic.light, 5) + times(4, (j) => line(d`M${x - 2} ${yy + 33 - j * 8}l4 -3`, t.accents[0], 2.400)); });
    }
    return s;
  }

  return { marketStall };
}
