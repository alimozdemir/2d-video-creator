import type { StyleTokens } from '../../../styles/schema.ts';
import { between, circle, clipped, d, ellipse, g, icicles, lettering, line, path, pick, rect, rig, rng, snowCap, svg, times, type Rnd } from '../../kit.ts';
import { seller } from '../../people/seller.ts';
import { kiosk, sellerHead } from '../../eras/stalls.ts';

/** Timber kiosk by the rink: skate rental or hot chocolate. */
export interface RinkHutParams {
  width: number; goods: 'skates' | 'cocoa'; sign: string; seed: number;
  /** Index into tokens.facades for the walls (0 is red); -1 keeps the goods' own color. */
  wall: number;
}
export const defaults: RinkHutParams = { width: 330, goods: 'skates', sign: 'SKRIDSKOR', seed: 1, wall: -1 };

export function rinkHutArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;

  function rinkHut(params: Partial<RinkHutParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed), W = p.width, L = -W / 2, wallH = 224, peak = -wallH - 108, c = p.wall >= 0 ? t.facades[p.wall] : p.goods === 'skates' ? t.facades[6] : m.woodDark;
    const era = t.theme === 'pastel' ? null : kiosk(t, W, wallH, peak, c, p.sign, r);
    let s = era ? era.wall : '';
    if (!era) {
      s = rect(L, -wallH, W, wallH, c.base) + times(W / 15, (i) => rect(L + i * 15, -wallH, 13.6, wallH, i % 6 === 2 ? c.light : i % 5 === 3 ? c.shade : c.base)) + rect(L + W - 22, -wallH, 22, wallH, c.shade);
      // gable
      const gable = path(d`M${L} ${-wallH}L0 ${peak}L${-L} ${-wallH}Z`, c.base);
      s += gable + clipped('gable', gable, times(W / 15, (i) => rect(L + i * 15, peak, 1.4, -peak - wallH, c.shade)) + path(d`M${W * 0.24} ${peak}H${W}V${-wallH}H${W * 0.3}Z`, c.shade, { opacity: o.glow }));
      // round gable window with a snow crystal
      const gy = -wallH - 46;
      s += circle(0, gy, 24, m.skate.light) + circle(0, gy, 19, t.color.windowLit) + times(6, (i) => { const a = (i * Math.PI) / 3; return line(d`M0 ${gy}L${16 * Math.cos(a)} ${gy + 16 * Math.sin(a)}M${10 * Math.cos(a)} ${gy + 10 * Math.sin(a)}l${5 * Math.cos(a + 0.8)} ${5 * Math.sin(a + 0.8)}M${10 * Math.cos(a)} ${gy + 10 * Math.sin(a)}l${5 * Math.cos(a - 0.8)} ${5 * Math.sin(a - 0.8)}`, m.skate.light, 1.8); });
    }
    // serving window
    const x0 = L + 26, w = W - 52, top = -190, sill = -96;
    s += rect(x0 - 7, top - 7, w + 14, sill - top + 14, m.skate.base) + rect(x0, top, w, sill - top, m.wood.shade) + ellipse(0, top + 20, w * 0.48, 66, t.color.windowLit, { opacity: o.glow }) + rect(x0, top, w, 6, t.color.ink, 0, { opacity: o.shadow });
    s += p.goods === 'skates' ? skateShelves(x0, w, top, sill, r) : cocoaBar(x0, w, top, sill, r);
    s += rect(x0 - 16, sill, w + 32, 9, m.wood.light, 1) + rect(x0 - 16, sill + 6, w + 32, 5, m.wood.shade) + rect(x0 - 8, sill + 11, w + 16, 6, t.color.ink, 0, { opacity: o.shadow });
    s += p.goods === 'skates' ? pair(L + 48, -44, 1.5, m.skate.light) + pair(-L - 62, -44, 1.5, t.accents[0]) : steamingCup(0, -24, 1.7);
    s += rect(L - 4, -12, W + 8, 12, m.woodDark.shade) + snowCap(L - 10, 0, W + 20, 10, m.snow, r);
    if (era) return svg(W + 76, -peak + 32, s + era.roof + rig('lights', [0, -wallH], era.lights));
    // sign
    const sw = Math.min(W - 30, p.sign.length * 22 + 34);
    s += rect(-sw / 2 + 3, -wallH - 3, sw, 34, t.color.ink, 4, { opacity: o.shadow }) + rect(-sw / 2, -wallH - 7, sw, 34, m.woodDark.shade, 4) + line(d`M${-sw / 2 + 6} ${-wallH - 2}h${sw - 12}M${-sw / 2 + 6} ${-wallH + 22}h${sw - 12}`, m.metal.base, 1.2) + lettering(p.sign, 0, -wallH + 1.5, 17, t.color.windowLit);
    // thick snow on both roof slopes
    for (const q of [-1, 1]) {
      const e = q * (W / 2 + 24);
      s += line(d`M0 ${peak - 4}L${e} ${-wallH + 10}`, m.woodDark.shade, 12) + path(d`M0 ${peak - 24}Q${e * 0.5} ${(peak - wallH) / 2 - 24} ${e * 1.02} ${-wallH - 8}Q${e * 1.05} ${-wallH + 4} ${e * 0.97} ${-wallH + 5}Q${e * 0.8} ${-wallH - 8} ${e * 0.66} ${-wallH - 30}T${e * 0.3} ${(peak * 0.7 - wallH * 0.3) + 8}T0 ${peak + 2}Z`, q < 0 ? m.snow.light : m.snow.base) + icicles(q < 0 ? e : e - 26, -wallH + 8, 26, 15, m.snow.base, r);
    }
    s += circle(0, peak - 13, 11, m.snow.light);
    const n = 13;
    const lights = times(n * 2 - 1, (i) => { const u = i / (n - 1) - 1, x = u * (W / 2 + 14), y = peak + 12 + Math.abs(u) * (-peak - wallH + 6); return circle(x, y + 5, 9, t.color.glow, { opacity: o.glow }) + circle(x, y + 5, 3.2, t.color.bulb); });
    return svg(W + 76, -peak + 32, s + rig('lights', [0, -wallH], lights));
  }

  /** Two skates tied together by their laces. */
  function pair(x: number, y: number, k: number, boot: string) {
    const one = (dx: number, dy: number, turn: number) => g(path('M-5 -12H3V-4Q10 -4 10 2H-5Z', boot) + rect(-6, 4, 17, 1.6, m.granite.light, 0.6) + line('M-3 2v3M7 2v3', m.granite.base, 1) + line('M0 -9h3M0 -6h3', m.iron.light, 0.7), { transform: d`translate(${dx} ${dy}) rotate(${turn})` });
    return g(line('M-5 -12Q0 -30 5 -12', m.iron.light, 1) + one(-6, 0, 12) + one(7, 2, -8), { transform: d`translate(${x} ${y}) scale(${k})` });
  }

  function skateShelves(x0: number, w: number, top: number, sill: number, r: Rnd) {
    let s = '';
    for (const y of [top + 34, top + 64]) {
      s += rect(x0, y + 5, w, 4, m.wood.light);
      for (let x = x0 + 14; x < x0 + w - 10; x += between(r, 19, 25)) s += g(path('M-5 -12H3V-4Q10 -4 10 2H-5Z', pick(r, [m.skate.light, m.skate.light, m.iron.base, t.coats[1].base, t.accents[0]])) + rect(-6, 3.4, 17, 1.6, m.granite.light, 0.6) + line('M0 -9h3M0 -6h3', m.granite.base, 0.7), { transform: d`translate(${x} ${y})` });
    }
    const cx = x0 + w * 0.62; // attendant
    if (t.people === 'painted') { const q = seller(t, cx, -sill, { hat: 'beanie', hair: 'short', hairTone: m.hair, coat: 0, accent: 3, apron: false, seed: 4 }); return s + `<defs>${q.defs}</defs>` + q.body + q.head; }
    s += path(d`M${cx - 24} ${sill}Q${cx - 24} ${sill - 36} ${cx} ${sill - 36}T${cx + 24} ${sill}Z`, t.coats[0].base) + path(d`M${cx + 5} ${sill - 35}Q${cx + 24} ${sill - 33} ${cx + 24} ${sill}H${cx + 8}Z`, t.coats[0].shade) + rect(cx - 11, sill - 41, 22, 9, t.accents[5], 4);
    return s + rig('head', [cx, sill - 38], t.theme !== 'pastel' ? sellerHead(t, cx, sill - 52, 'beanie', 'short', m.hair, t.coats[0], t.accents[3]) : circle(cx, sill - 52, 15, m.skin.base) + path(d`M${cx - 16} ${sill - 55}Q${cx - 15} ${sill - 76} ${cx} ${sill - 76}T${cx + 16} ${sill - 55}Z`, t.accents[3]) + rect(cx - 17, sill - 60, 34, 7, m.ceramic.base, 3) + circle(cx - 5, sill - 50, 1.6, t.color.ink) + circle(cx + 5, sill - 50, 1.6, t.color.ink) + line(d`M${cx - 3.4} ${sill - 44}q3.4 3 6.800 0`, m.fabricA.shade, 1.3));
  }

  function steamingCup(x: number, y: number, k: number) {
    return g(path('M-15 -20H13Q13 0 4 2H-6Q-15 0 -15 -20Z', m.ceramic.light) + path('M5 -20H13Q13 0 4 2H0Q6 -4 5 -20Z', m.ceramic.base) + line('M13 -16q9 0 7 7t-9 5', m.ceramic.light, 3) + ellipse(-1, -20, 14, 3, m.woodDark.light) + ellipse(-4, -21, 4, 1.8, m.ceramic.light) + ellipse(3, -20.5, 3.4, 1.6, m.ceramic.light) + line('M-6 -27q-4 -5 0 -10M3 -27q4 -5 0 -10', m.ceramic.light, 2), { transform: d`translate(${x} ${y}) scale(${k})` });
  }

  function cocoaBar(x0: number, w: number, top: number, sill: number, r: Rnd) {
    let s = rect(x0, top + 42, w, 4, m.wood.light);
    for (let x = x0 + 8; x < x0 + w - 16; x += between(r, 16, 22)) s += rect(x, top + 24, 12, 18, pick(r, [t.accents[0], m.ceramic.light, t.accents[1], t.coats[3].base]), 2) + rect(x + 1.5, top + 30, 9, 6, m.paper.light);
    const cx = x0 + w * 0.4;
    if (t.people === 'painted') { const q = seller(t, cx, -sill, { hat: 'none', hair: 'long', hairTone: m.straw, coat: 3, accent: 0, apron: true, seed: 5 }); s += `<defs>${q.defs}</defs>` + q.body + q.head; } else {
    s += path(d`M${cx - 24} ${sill}Q${cx - 24} ${sill - 36} ${cx} ${sill - 36}T${cx + 24} ${sill}Z`, t.coats[3].base) + rect(cx - 13, sill - 26, 26, 26, m.paper.base, 2) + rect(cx - 11, sill - 41, 22, 9, t.accents[0], 4);
    s += rig('head', [cx, sill - 38], t.theme !== 'pastel' ? sellerHead(t, cx, sill - 52, 'none', 'long', m.straw, t.coats[3], t.accents[0]) : path(d`M${cx - 15} ${sill - 54}Q${cx - 20} ${sill - 34} ${cx - 13} ${sill - 28}H${cx + 13}Q${cx + 20} ${sill - 34} ${cx + 15} ${sill - 54}Z`, m.straw.base) + circle(cx, sill - 52, 15, m.skin.base) + path(d`M${cx - 16} ${sill - 50}Q${cx - 15} ${sill - 71} ${cx} ${sill - 71}T${cx + 16} ${sill - 50}Q${cx + 4} ${sill - 60} ${cx - 16} ${sill - 50}Z`, m.straw.light) + circle(cx - 5, sill - 50, 1.6, t.color.ink) + circle(cx + 5, sill - 50, 1.6, t.color.ink) + line(d`M${cx - 3.4} ${sill - 44}q3.4 3 6.800 0`, m.fabricA.shade, 1.3));
    }
    s += rect(x0 + w - 62, sill - 44, 30, 44, m.pot.base, 4) + rect(x0 + w - 44, sill - 44, 12, 44, m.pot.shade, 4) + ellipse(x0 + w - 47, sill - 44, 16, 4, m.pot.light) + rect(x0 + w - 52, sill - 14, 8, 4, m.metal.light);
    return s + times(6, (i) => { const x = x0 + 10 + i * 13; return i === 5 ? '' : path(d`M${x} ${sill - 13}h10l-1.600 13h-6.800Z`, i % 2 ? t.accents[0] : m.ceramic.light) + ellipse(x + 5, sill - 13, 5, 1.4, m.ceramic.base); });
  }

  return { rinkHut };
}
