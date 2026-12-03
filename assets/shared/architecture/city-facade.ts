import type { StyleTokens } from '../../../styles/schema.ts';
import { between, circle, d, ellipse, lettering, line, path, pick, rect, rig, rng, snowCap, star, svg, times } from '../../kit.ts';
import { cityBlock } from '../../eras/buildings.ts';

/** Grand stone city building with a shopping arcade, pilasters and a snowy mansard roof. Drawn for a distant row. */
export interface CityFacadeParams { width: number; floors: number; /** Index into tokens.facades, or -1 for granite. */ tone: number; sign: string; tower: boolean; lit: number; seed: number }
export const defaults: CityFacadeParams = { width: 620, floors: 4, tone: -1, sign: 'VARUHUS', tower: false, lit: 0.6, seed: 1 };

export function cityFacadeArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;

  function cityFacade(params: Partial<CityFacadeParams> = {}): string {
    const p = { ...defaults, ...params };
    const block = cityBlock(t, p, rng(p.seed));
    if (block) return block;
    const r = rng(p.seed), c = p.tone < 0 ? m.granite : t.facades[p.tone], W = p.width, L = -W / 2, G = 128, F = 78, top = -(G + p.floors * F), roof = 92;
    const bays = Math.max(3, Math.round(W / 68)), q = W / bays;
    let s = '', lights = '';
    // mansard
    s += path(d`M${L - 2} ${top}L${L + 22} ${top - roof}H${-L - 22}L${-L + 2} ${top}Z`, m.roof.base) + path(d`M${-L - 70} ${top}L${-L - 80} ${top - roof}H${-L - 22}L${-L + 2} ${top}Z`, m.roof.shade) + times(6, (i) => line(d`M${L + 4 + i * 3.6} ${top - 10 - i * 14}H${-L - 4 - i * 3.6}`, m.roof.shade, 1.4));
    s += path(d`M${L + 14} ${top - roof + 30}L${L + 20} ${top - roof - 8}H${-L - 20}L${-L - 14} ${top - roof + 30}` + times(8, (i) => d`q${-(W - 28) / 16} ${i % 2 ? 14 : -10} ${-(W - 28) / 8} 0`) + 'Z', m.snow.base) + rect(L + 18, top - roof - 12, W - 36, 8, m.snow.light, 4);
    if (p.tower) s += rect(-34, top - roof - 74, 68, 84, c.base) + rect(12, top - roof - 74, 22, 84, c.shade) + circle(0, top - roof - 36, 22, m.skate.light) + circle(0, top - roof - 36, 18, t.color.windowLit) + line(d`M0 ${top - roof - 36}v-12M0 ${top - roof - 36}l9 5`, t.color.ink, 2.4) + path(d`M-42 ${top - roof - 72}Q-30 ${top - roof - 118} 0 ${top - roof - 152}Q30 ${top - roof - 118} 42 ${top - roof - 72}Z`, t.facades[2].base) + path(d`M-42 ${top - roof - 74}Q-30 ${top - roof - 120} 0 ${top - roof - 154}Q-8 ${top - roof - 110} 10 ${top - roof - 90}Q-14 ${top - roof - 82} -42 ${top - roof - 74}Z`, m.snow.light) + line(d`M0 ${top - roof - 150}v-26`, m.metal.base, 3) + circle(0, top - roof - 178, 4, m.metal.light);
    // walls
    s += rect(L, top, W, -top, c.base) + rect(L, top, 12, -top, c.light) + rect(-L - 20, top, 20, -top, c.shade);
    s += times(70, () => { const x = between(r, L + 10, -L - 30), y = between(r, top + 4, -G); return rect(x, y, between(r, 10, 26), 5, r() < 0.5 ? c.light : c.shade, 0, { opacity: o.shadow }); });
    s += times(bays, (b) => {
      const x = L + (b + 0.5) * q;
      let v = rect(L + b * q - 4, top + 8, 8, -top - G - 8, c.light) + rect(L + b * q + 2, top + 8, 2.4, -top - G - 8, c.shade);
      // dormer
      if (b % 2) v += rect(x - 14, top - 46, 28, 46, c.light) + rect(x - 9, top - 38, 18, 30, r() < p.lit ? t.color.windowLit : t.color.skyTop) + line(d`M${x} ${top - 38}v30`, m.paper.base, 1.6) + path(d`M${x - 19} ${top - 44}Q${x} ${top - 68} ${x + 19} ${top - 44}Z`, m.snow.light);
      for (let f = 0; f < p.floors; f++) {
        const y = top + f * F + 16, w = Math.min(34, q * 0.5), h = F - 28, on = r() < p.lit;
        v += rect(x - w / 2 - 4, y - 4, w + 8, h + 8, c.light) + rect(x - w / 2, y, w, h, on ? t.color.windowLit : t.color.skyTop) + (on ? rect(x - w / 2, y, w, h * 0.3, t.color.glow) : path(d`M${x - w / 2} ${y + h * 0.7}L${x + w / 2} ${y}v${h * 0.2}L${x - w / 2} ${y + h * 0.9}Z`, t.color.glass, { opacity: o.glass }));
        if (on && r() < 0.5 && t.theme !== '1900s') v += r() < 0.5 ? path(star(x, y + h * 0.5, 8, 3.4, 5), t.accents[0]) : path(d`M${x - 10} ${y + h}L${x} ${y + h - 12}l10 12h-3l-7 -8 -7 8Z`, m.falu.base) + times(5, (i) => circle(x - 8 + i * 4, y + h - 13 - (2 - Math.abs(i - 2)) * 3, 1.3, t.color.bulb));
        v += line(d`M${x} ${y}v${h}M${x - w / 2} ${y + h * 0.36}h${w}`, m.paper.base, 1.8) + rect(x - w / 2 - 6, y + h + 3, w + 12, 4, c.shade) + snowCap(x - w / 2 - 6, y + h + 4, w + 12, 4, m.snow, r);
        if (on) lights += rect(x - w / 2, y, w, h, t.color.glow, 0, { opacity: o.glass });
      }
      return v;
    });
    s += rect(L - 6, top - 4, W + 12, 9, c.light) + rect(L - 4, top + 5, W + 8, 5, c.shade) + times(W / 12, (i) => rect(L + i * 12, top + 5, 5, 5, c.light)) + snowCap(L - 6, top - 3, W + 12, 7, m.snow, r);
    // arcade with lit shop windows
    s += rect(L - 3, -G - 5, W + 6, 8, c.light) + snowCap(L - 3, -G - 4, W + 6, 6, m.snow, r) + rect(L, -G + 3, W, G - 3, c.shade);
    s += times(bays, (b) => {
      const x = L + (b + 0.5) * q, w = q * 0.78, arch = (k: number) => d`M${x - w / 2 + k} 0V-64Q${x - w / 2 + k} ${-108 + k} ${x} ${-108 + k}T${x + w / 2 - k} -64V0Z`;
      let v = path(arch(-4), c.light) + path(arch(0), t.color.windowLit) + rect(x - w / 2, -16, w, 16, m.woodDark.base);
      v += times(4, (i) => { const gx = x - w / 2 + 5 + i * (w / 4.2), gh = between(r, 10, 26), tone = pick(r, t.accents); return rect(gx, -16 - gh, w / 5.4, gh, tone, 1.5) + line(d`M${gx + w / 10.8} ${-16 - gh}v${gh}`, m.ceramic.light, 1.6); });
      v += b % 2 ? path(d`M${x} -86l-13 26h26Z`, m.fir.base) + circle(x, -87, 3, t.color.bulb) : path(star(x, -76, 12, 5, 6), m.ceramic.light);
      lights += ellipse(x, -50, w * 0.6, 54, t.color.glow, { opacity: o.faint });
      return v + line(d`M${x} 0V-106`, m.woodDark.base, 2) + rect(x - w / 2 - 6, -14, 5, 14, c.light);
    });
    if (p.sign) { const sw = p.sign.length * 27 + 30; s += rect(-sw / 2, -G - 30, sw, 34, m.woodDark.shade, 3) + lettering(p.sign, 0, -G - 24, 21, t.color.bulb); lights += rect(-sw / 2 - 6, -G - 36, sw + 12, 46, t.color.glow, 10, { opacity: o.glass }); }
    return svg(W + 16, -top + roof + 200, s + rig('lights', [0, 0], lights));
  }

  return { cityFacade };
}
