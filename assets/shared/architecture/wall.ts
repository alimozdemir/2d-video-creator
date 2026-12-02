import type { StyleTokens } from '../../../styles/schema.ts';
import { clipped, d, ellipse, g, line, path, rect, rng, svg, times } from '../../kit.ts';

/** Interior wall with wallpaper, rail, wainscot and skirting. The opening is a real hole. */
export interface WallParams {
  width: number;
  height: number;
  /** Hole for a window: x is its center, y the height of its lower edge. Set w to 0 for a closed wall. */
  opening: { x: number; y: number; w: number; h: number };
  /** Framed pictures as [x, center height] pairs. */
  pictures: [number, number][];
  seed: number;
}
export const defaults: WallParams = { width: 600, height: 300, opening: { x: 0, y: 92, w: 160, h: 150 }, pictures: [[150, 190], [196, 176]], seed: 1 };

export function wallArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;
  const RAIL = 86;

  function wall(params: Partial<WallParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed);
    const W = p.width, H = p.height, L = -W / 2, h = p.opening;
    let s = rect(L, -H, W, H, m.wall.base);
    // wallpaper: soft stripes with a sprig in every second one
    const n = Math.round(W / 22), q = W / n;
    s += times(n / 2, (i) => rect(L + i * 2 * q, -H, q, H - RAIL, m.wall.shade, 0, { opacity: o.shadow }));
    s += times(n, (i) => times((H - RAIL) / 26, (j) => {
      const x = L + (i + 0.5) * q, y = -H + 14 + j * 26 + (i % 2) * 13;
      return line(d`M${x} ${y + 5}Q${x + 1} ${y} ${x} ${y - 6}`, m.wall.light, 0.7) + ellipse(x - 2.4, y - 1, 2.2, 1.1, m.wall.light) + ellipse(x + 2.6, y + 1.6, 2.2, 1.1, m.wall.light) + ellipse(x, y - 7, 1.3, 1.9, i % 2 ? m.fabricB.shade : m.fabricA.shade, { opacity: o.glow });
    }));
    // ceiling moulding
    s += rect(L, -H, W, 9, m.panel.light) + rect(L, -H + 9, W, 3, m.panel.shade) + rect(L, -H + 12, W, 4, m.panel.base) + rect(L, -H + 16, W, 5, t.color.ink, 0, { opacity: o.shadow });
    // wainscot
    s += rect(L, -RAIL, W, RAIL, m.panel.base);
    const panels = Math.round(W / 46), pw = W / panels;
    s += times(panels, (i) => {
      const x = L + i * pw + 5, w = pw - 10;
      return rect(x, -RAIL + 13, w, 54, m.panel.shade, t.proportions.radius.s * 0.6) + rect(x + 1.6, -RAIL + 14.6, w - 1.6, 52.4, m.panel.light, t.proportions.radius.s * 0.6) + rect(x + 1.6, -RAIL + 14.6, w - 3.2, 50.8, m.panel.base, t.proportions.radius.s * 0.6)
        + rect(x + 6, -RAIL + 19, w - 12, 42, m.panel.light, 0, { opacity: o.faint }) + line(d`M${x + between2(r, 8, w - 8)} ${-RAIL + 24}v${between2(r, 6, 24)}`, m.panel.shade, 0.5);
    });
    s += rect(L, -RAIL - 4, W, 5, m.panel.light) + rect(L, -RAIL + 1, W, 3, m.panel.shade) + rect(L, -RAIL + 4, W, 3, t.color.ink, 0, { opacity: o.shadow });
    s += rect(L, -13, W, 13, m.panel.light) + rect(L, -13, W, 1.6, m.wall.light) + rect(L, -3, W, 3, m.panel.shade);
    s += p.pictures.map(([x, y], i) => picture(x, -y, i)).join('');
    if (h.w > 0) {
      // reveal shading on the wall around the window
      s += rect(h.x - h.w / 2 - 5, -h.y - h.h - 5, h.w + 14, h.h + 14, t.color.ink, 2, { opacity: o.shadow });
      const hole = d`M${L} ${-H}H${-L}V0H${L}ZM${h.x - h.w / 2} ${-h.y - h.h}V${-h.y}H${h.x + h.w / 2}V${-h.y - h.h}Z`;
      s = clipped('hole', path(hole, 'none', { 'clip-rule': 'evenodd' }), s);
    }
    return svg(W, H, s);
  }

  const between2 = (r: () => number, a: number, b: number) => a + r() * (b - a);

  function picture(x: number, y: number, i: number) {
    const w = i % 2 ? 26 : 34, h = i % 2 ? 34 : 42, c = i % 2 ? m.woodDark : m.metal;
    let s = line(d`M${x - 7} ${y - h / 2}L${x} ${y - h / 2 - 9}L${x + 7} ${y - h / 2}`, m.iron.light, 0.6) + rect(x - w / 2 + 2, y - h / 2 + 2, w, h, t.color.ink, 0, { opacity: o.shadow });
    s += rect(x - w / 2, y - h / 2, w, h, c.base) + rect(x - w / 2, y - h / 2, w, 1.4, c.light) + rect(x + w / 2 - 1.6, y - h / 2, 1.6, h, c.shade) + rect(x - w / 2 + 3, y - h / 2 + 3, w - 6, h - 6, m.paper.base);
    const ix = x - w / 2 + 6, iy = y - h / 2 + 7, iw = w - 12, ih = h - 14;
    s += i % 2
      ? rect(ix, iy, iw, ih, m.paper.light) + line(d`M${x} ${iy + ih - 2}Q${x - 1} ${y} ${x + 1} ${iy + 4}`, m.leaf.shade, 0.9) + times(4, (j) => ellipse(x - 3.4, iy + 6 + j * 4.4, 2.8, 1.3, m.leaf.base) + ellipse(x + 3.8, iy + 4.5 + j * 4.4, 2.8, 1.3, m.leaf.light))
      : rect(ix, iy, iw, ih, t.color.skyBottom) + path(d`M${ix} ${iy + ih}V${iy + ih * 0.62}L${ix + iw * 0.3} ${iy + ih * 0.3}L${ix + iw * 0.55} ${iy + ih * 0.66}L${ix + iw * 0.75} ${iy + ih * 0.46}L${ix + iw} ${iy + ih * 0.7}V${iy + ih}Z`, m.building.shade) + ellipse(ix + iw * 0.76, iy + ih * 0.2, 2.4, 2.4, t.color.bulb);
    return g(s);
  }

  return { wall };
}
