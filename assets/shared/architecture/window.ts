import type { StyleTokens } from '../../../styles/schema.ts';
import { between, d, ellipse, line, path, rect, rig, rng, svg, times } from '../../kit.ts';

/** Tall shop window seen from inside. The panes are see-through; the `glass` part marks where rain goes. */
export interface WindowParams {
  width: number;
  height: number;
  /** Number of columns. */
  panes: number;
  curtains: boolean;
  /** Books and a candle on the sill. */
  sillItems: boolean;
  seed: number;
}
export const defaults: WindowParams = { width: 160, height: 150, panes: 3, curtains: true, sillItems: true, seed: 1 };

export function windowArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity, k = t.proportions.chunk;
  /** Distance from the sill's underside to the lower edge of the opening. */
  const SILL = 12;

  function window(params: Partial<WindowParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed);
    const W = p.width, H = p.height, L = -W / 2, top = -SILL - H, f = 5 * k, bar = 2.6 * k;
    const transom = top + H * 0.26;

    // glass first: faint reflections and colored upper lights
    const iw = W - f * 2, cw = iw / p.panes;
    let glass = rect(L + f, top + f, iw, H - f * 2, t.color.glass, 0, { opacity: o.faint });
    glass += times(p.panes, (i) => {
      const x = L + f + i * cw;
      return path(d`M${x + cw * 0.08} ${-SILL - f - 20}L${x + cw * 0.7} ${transom + 6}h${cw * 0.16}L${x + cw * 0.08} ${-SILL - f - 4}Z`, t.color.glass, { opacity: o.faint })
        + rect(x, top + f, cw, transom - top - f, [t.accents[1], t.accents[2], t.accents[0]][i % 3], 0, { opacity: o.glass });
    });

    // frame
    const post = (x: number, y: number, w: number, h: number) => rect(x, y, w, h, m.wood.base) + (w < h ? rect(x, y, w * 0.3, h, m.wood.light) + rect(x + w * 0.74, y, w * 0.26, h, m.wood.shade) : rect(x, y, w, h * 0.3, m.wood.light) + rect(x, y + h * 0.74, w, h * 0.26, m.wood.shade));
    let s = times(p.panes - 1, (i) => post(L + f + (i + 1) * cw - bar / 2, top + f, bar, H - f * 2));
    s += post(L + f, transom - bar / 2, iw, bar) + post(L + f, transom + (H - f - (transom - top)) * 0.5, iw, bar * 0.8);
    // lead diamonds in the upper lights
    s += times(p.panes, (i) => { const x = L + f + i * cw, h = transom - top - f; return line(d`M${x + cw / 2} ${top + f}L${x + cw - 2} ${top + f + h / 2}L${x + cw / 2} ${transom - 1}L${x + 2} ${top + f + h / 2}Z`, m.iron.base, 0.8); });
    s += post(L, top, f, H) + post(-L - f, top, f, H) + post(L, top, W, f) + post(L, -SILL - f, W, f);
    s += times(5, () => { const y = between(r, top + 10, -SILL - 30); return line(d`M${L + f * 0.5} ${y}v${between(r, 6, 18)}`, m.wood.shade, 0.5); });
    s += rect(-cw / 2 + 4, -SILL - f - 26, 2, 9, m.metal.base, 1) + ellipse(-cw / 2 + 5, -SILL - f - 17, 1.8, 1.8, m.metal.light);
    // casing and sill
    s += line(d`M${L - 3.5} ${-SILL}V${top - 3.5}H${-L + 3.5}V${-SILL}`, m.woodDark.base, 7) + line(d`M${L - 5.6} ${-SILL}V${top - 5.6}H${-L + 5.6}`, m.woodDark.light, 1.2);
    s += rect(L - 14, top - 12, W + 28, 6, m.woodDark.light, 1) + rect(L - 11, top - 6.5, W + 22, 2.5, m.woodDark.shade);
    s += rect(L - 14, -SILL, W + 28, 5, m.wood.light, 1) + rect(L - 14, -SILL + 4, W + 28, 2, m.wood.shade) + rect(L - 8, -SILL + 6, W + 16, 6, m.woodDark.base) + rect(L - 8, -SILL + 6, W + 16, 2, t.color.ink, 0, { opacity: o.shadow });
    if (p.sillItems) s += sill(L, r);
    if (p.curtains) s += rig('curtains', [0, top - 14], curtain(L, top, W, H, -1) + curtain(L, top, W, H, 1) + pole(L, top, W));
    return svg(W + 80, H + SILL + 26, rig('glass', [0, -SILL], glass) + s);
  }

  function sill(L: number, r: () => number) {
    let y = -SILL, s = '';
    for (let i = 0; i < 4; i++) {
      const c = t.coats[(i * 2 + 1) % 6], w = 20 - i * 1.6, x = L + 34 + between(r, -2, 2), h = 2.6 + (i % 2) * 0.8;
      y -= h;
      s += rect(x, y, w, h, c.base, 0.5) + rect(x + w - 2, y + 0.5, 2, h - 1, m.paper.light) + rect(x, y + h - 0.7, w, 0.7, c.shade) + rect(x + 3, y + 0.8, 5, 0.6, m.metal.light);
    }
    const x = L + 41, cy = y;
    s += rect(x - 4, cy - 1.2, 9, 1.2, m.metal.base, 0.6) + rect(x - 1.4, cy - 9, 3.6, 8, m.ceramic.light) + rect(x + 1, cy - 9, 1.2, 8, m.ceramic.shade);
    s += rig('flame', [x + 0.4, cy - 9], ellipse(x + 0.4, cy - 12, 8, 8, t.color.glow, { opacity: o.glass }) + path(d`M${x + 0.4} ${cy - 16}q2.4 4 0 6.4q-2.400 -2.400 0 -6.400Z`, t.color.bulb));
    // small cactus at the other end
    const px = -L - 30;
    return s + path(d`M${px - 5} ${-SILL - 8}h10l-1.4 8h-7.2Z`, m.pot.base) + path(d`M${px + 2} ${-SILL - 8}h3l-1.4 8h-2Z`, m.pot.shade) + rect(px - 5.6, -SILL - 9.6, 11.2, 2.4, m.pot.light, 0.8) + ellipse(px, -SILL - 15, 4, 6.6, m.leaf.base) + ellipse(px + 4.6, -SILL - 16, 2, 3.4, m.leaf.shade) + times(3, (i) => line(d`M${px - 2 + i * 2} ${-SILL - 20}v10`, m.leaf.light, 0.5)) + ellipse(px, -SILL - 21.6, 1.8, 1.3, t.accents[0]);
  }

  const pole = (L: number, top: number, W: number) => rect(L - 26, top - 16, W + 52, 2.6, m.metal.base, 1.2) + rect(L - 26, top - 16, W + 52, 0.8, m.metal.light) + ellipse(L - 27, top - 14.7, 3.4, 3.4, m.metal.base) + ellipse(-L + 27, top - 14.7, 3.4, 3.4, m.metal.base) + times(5, (i) => ellipse(L - 20 + i * 5, top - 14.4, 1, 2.6, m.metal.light) + ellipse(-L + 20 - i * 5, top - 14.4, 1, 2.6, m.metal.light));

  function curtain(L: number, top: number, W: number, H: number, side: 1 | -1) {
    const x = (v: number) => side * (W / 2 + v);
    const y0 = top - 13, tie = top + H * 0.62, end = -2, c = m.fabricA;
    let s = path(d`M${x(24)} ${y0}L${x(-18)} ${y0}Q${x(-16)} ${top + H * 0.36} ${x(6)} ${tie}Q${x(0)} ${tie + 22} ${x(-3)} ${end}H${x(25)}Q${x(20)} ${tie + 24} ${x(19)} ${tie}Q${x(26)} ${top + H * 0.3} ${x(24)} ${y0}Z`, c.base);
    s += path(d`M${x(24)} ${y0}H${x(14)}Q${x(17)} ${top + H * 0.34} ${x(15)} ${tie}Q${x(14)} ${tie + 24} ${x(16)} ${end}H${x(25)}Q${x(20)} ${tie + 24} ${x(19)} ${tie}Q${x(26)} ${top + H * 0.3} ${x(24)} ${y0}Z`, c.shade);
    s += [-12, -5, 2, 9].map((v, i) => line(d`M${x(v)} ${y0 + 2}Q${x(v + 3)} ${top + H * 0.36} ${x(8 + i * 2)} ${tie - 2}M${x(8 + i * 2)} ${tie + 4}Q${x(3 + i * 4)} ${tie + 24} ${x(1 + i * 5)} ${end - 2}`, i % 2 ? c.light : c.shade, 1.1)).join('');
    return s + line(d`M${x(4)} ${tie + 1}Q${x(12)} ${tie + 5} ${x(21)} ${tie - 1}`, m.fabricB.base, 3) + line(d`M${x(5)} ${tie + 3}v8`, m.fabricB.light, 1.6) + rect(Math.min(x(-3), x(25)), end - 2.4, 28, 1.6, m.fabricB.base);
  }

  return { window };
}
