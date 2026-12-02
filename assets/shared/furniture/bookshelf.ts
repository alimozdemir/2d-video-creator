import type { StyleTokens, Tone } from '../../../styles/schema.ts';
import { between, circle, d, ellipse, g, line, path, pick, rect, rng, svg, times, type Rnd } from '../../kit.ts';

/** Tall shop bookcase packed with books and small objects. */
export interface BookshelfParams {
  width: number;
  height: number;
  shelves: number;
  /** How much of the shelf is books rather than ornaments, 0..1. */
  fill: number;
  ladder: boolean;
  seed: number;
}
export const defaults: BookshelfParams = { width: 120, height: 220, shelves: 6, fill: 0.85, ladder: false, seed: 1 };

export function bookshelfArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;
  const covers: Tone[] = [...t.coats, ...t.facades, m.paper, m.woodDark, m.falu, m.fir];

  function bookshelf(params: Partial<BookshelfParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed);
    const W = p.width, H = p.height, L = -W / 2, side = 4.5, base = 13, crown = 12;
    const c = m.wood;
    let s = rect(L + 2, -H + 6, W - 4, H - 6, m.woodDark.shade) + times(W / 12, (i) => line(d`M${L + 6 + i * 12} ${-H + 12}V${-base}`, m.woodDark.base, 0.5));
    const bay = (H - base - crown) / p.shelves;
    for (let i = 0; i < p.shelves; i++) {
      const y = -base - i * bay, x0 = L + side, x1 = -L - side;
      s += rect(x0, y - bay, W - side * 2, 6, t.color.ink, 0, { opacity: o.glow }) + rect(x0, y - bay, 3, bay, t.color.ink, 0, { opacity: o.shadow });
      s += shelfRow(x0 + 1, x1 - 1, y - 1.5, bay - 6, p.fill, r);
      s += rect(x0, y - 1.5, W - side * 2, 3.4, c.light) + rect(x0, y + 0.3, W - side * 2, 1.6, c.shade);
      if (i > 0) { const lx = between(r, x0 + 14, x1 - 30); s += rect(lx, y - 1.2, 13, 2.8, m.metal.base, 0.4) + rect(lx + 1, y - 0.7, 11, 1.8, m.paper.light) + line(d`M${lx + 2.4} ${y + 0.2}h8`, t.color.ink, 0.35); }
    }
    for (const x of [L, -L - side]) s += rect(x, -H + crown - 2, side, H - crown + 2, c.base) + rect(x, -H + crown - 2, 1.3, H - crown + 2, c.light) + rect(x + side - 1, -H + crown - 2, 1, H - crown + 2, c.shade) + times(6, () => { const y = between(r, -H + 20, -20); return line(d`M${x + 2.2} ${y}v${between(r, 5, 16)}`, c.shade, 0.35); });
    // plinth and crown
    s += rect(L - 1, -base + 2, W + 2, base - 2, c.base) + rect(L - 1, -base + 2, W + 2, 1.4, c.light) + path(d`M${L + 10} 0Q${L + 12} -6 ${L + 22} -6H${-L - 22}Q${-L - 12} -6 ${-L - 10} 0Z`, m.woodDark.shade);
    s += rect(L - 1, -H + 6, W + 2, crown - 6, c.base) + rect(L - 1, -H + crown - 2, W + 2, 2, c.shade) + path(d`M${L - 1} ${-H + 7}L${L - 5} ${-H}H${-L + 5}L${-L + 1} ${-H + 7}Z`, c.light) + rect(L - 5, -H, W + 10, 1.8, c.base) + times(W / 5, (i) => rect(L + 1 + i * 5, -H + 7.6, 2.6, 2.4, c.shade));
    if (p.ladder) s += ladder(W * 0.16, H);
    return svg(W + 30, H + 2, s);
  }

  function shelfRow(x0: number, x1: number, y: number, room: number, fill: number, r: Rnd) {
    let s = '', x = x0;
    while (x < x1 - 4.7) {
      const left = x1 - x;
      if (r() < (1 - fill) * 0.55 && left > 18) {
        const w = Math.min(left, between(r, 16, 24));
        s += object(x + w / 2, y, Math.min(room, 24), Math.floor(r() * 7), r);
        x += w;
        continue;
      }
      if (r() < 0.1 && left > 24) { // lying stack
        const n = 2 + Math.floor(r() * 4);
        let yy = y;
        for (let i = 0; i < n; i++) { const c = pick(r, covers), h = between(r, 2.2, 3.8), w = between(r, 17, 22); yy -= h; s += rect(x + (22 - w) / 2, yy, w, h - 0.2, c.base, 0.3) + rect(x + (22 - w) / 2, yy + h - 1, w, 0.8, c.shade) + rect(x + (22 - w) / 2 + 3, yy + h * 0.3, 1, h * 0.4, m.metal.light) + rect(x + (22 - w) / 2 + w - 4, yy + h * 0.3, 1, h * 0.4, m.metal.light); }
        x += 23;
        continue;
      }
      // a run of one series, or single volumes
      const series = r() < 0.22, run = series ? 3 + Math.floor(r() * 4) : 1, c0 = pick(r, covers), w0 = between(r, 2.2, 4.6), h0 = room * between(r, 0.66, 0.97);
      for (let i = 0; i < run && x + w0 < x1; i++) {
        const lean = !series && r() < 0.06 && x + w0 + 6 < x1;
        const b = spine(w0, h0, c0, series ? 2 : Math.floor(r() * 5), r);
        if (lean) { s += g(b, { transform: d`translate(${x + 0.6} ${y}) rotate(9 ${w0} 0)` }); x += w0 + h0 * 0.16; }
        else { s += g(b, { transform: d`translate(${x} ${y})` }); x += w0 + 0.25; }
      }
    }
    return s;
  }

  /** One book, standing with its lower left corner at the origin. */
  function spine(w: number, h: number, c: Tone, kind: number, r: Rnd) {
    const gold = r() < 0.6 ? m.metal.light : m.paper.light;
    let s = rect(0, -h, w, h, c.base, 0.4) + rect(0, -h, w * 0.22, h, c.light, 0.3) + rect(w * 0.76, -h, w * 0.24, h, c.shade, 0.3);
    if (kind === 0) s += rect(0, -h * 0.86, w, 0.6, gold) + rect(0, -h * 0.82, w, 0.4, gold) + rect(0, -h * 0.12, w, 0.6, gold);
    else if (kind === 1) s += rect(w * 0.14, -h * 0.8, w * 0.72, h * 0.22, m.paper.base) + times(3, (i) => rect(w * 0.26, -h * 0.77 + i * h * 0.06, w * 0.48, 0.45, t.color.ink));
    else if (kind === 2) s += times(4, (i) => rect(0, -h * (0.2 + i * 0.2), w, 0.9, c.shade) + rect(0, -h * (0.2 + i * 0.2), w, 0.35, gold)) + rect(w * 0.2, -h * 0.56, w * 0.6, h * 0.08, gold);
    else if (kind === 3) s += line(d`M${w / 2} ${-h * 0.82}V${-h * 0.34}`, gold, Math.min(1, w * 0.26)) + circle(w / 2, -h * 0.14, w * 0.2, gold);
    else s += rect(0, -h, w, h * 0.16, c.shade) + rect(w * 0.24, -h * 0.6, w * 0.52, h * 0.3, gold, 0.3);
    return s;
  }

  function object(x: number, y: number, h: number, kind: number, r: Rnd) {
    if (kind === 0) return path(d`M${x - 5} ${y}h10l-2 -2.400h-6Z`, m.woodDark.light) + line(d`M${x - 6.5} ${y - h * 0.8}A${h * 0.36} ${h * 0.36} 0 0 0 ${x + 4} ${y - 3.4}`, m.metal.base, 0.9) + circle(x, y - h * 0.54, h * 0.31, t.color.glass) + path(d`M${x - 4} ${y - h * 0.7}q3 -3 6 -1t2 5q-3 1 -4 4t-4 -2t0 -6Z`, m.leaf.base) + path(d`M${x + 3} ${y - h * 0.42}q3 -1 3 1t-3 2Z`, m.leaf.base);
    if (kind === 1) return rect(x - 7.5, y - h * 0.72, 15, h * 0.72, m.woodDark.light, 2) + rect(x + 4, y - h * 0.72, 3.5, h * 0.72, m.woodDark.base, 1.5) + circle(x, y - h * 0.4, 5.4, m.metal.base) + circle(x, y - h * 0.4, 4.5, m.paper.light) + line(d`M${x} ${y - h * 0.4}v-3.200M${x} ${y - h * 0.4}l2.200 1.200`, t.color.ink, 0.6) + times(12, (i) => circle(x + 3.8 * Math.cos(i * 0.5236), y - h * 0.4 + 3.8 * Math.sin(i * 0.5236), 0.25, t.color.ink));
    if (kind === 2) return path(d`M${x - 4.6} ${y - 7}h9.2l-1.400 7h-6.400Z`, m.pot.base) + rect(x - 5.2, y - 8.4, 10.4, 2.2, m.pot.light, 0.6) + times(9, (i) => { const a = -2.7 + i * 0.28; return line(d`M${x} ${y - 8}Q${x + 5 * Math.cos(a)} ${y - 13} ${x + 9 * Math.cos(a)} ${y - 9 + 10 * Math.sin(a)}`, i % 3 ? m.leaf.base : m.leaf.light, 1.4); });
    if (kind === 3) return path(d`M${x - 3} ${y}q-5 -5 -2.600 -11q2.600 -3 2.600 -8h6q0 5 2.600 8q2.400 6 -2.600 11Z`, t.coats[1].light) + path(d`M${x + 1} ${y}q4 -5 2 -11q-2 -3 -2 -8h2q0 5 2.600 8q2.400 6 -2.600 11Z`, t.coats[1].shade) + line(d`M${x - 5} ${y - 9}q5 2 10 0`, m.ceramic.light, 0.8);
    if (kind === 4) return rect(x - 8, y - 18, 16, 18, m.metal.base, 0.6) + rect(x - 6.4, y - 16.4, 12.8, 14.8, m.paper.light) + rect(x - 5, y - 15, 10, 12, t.color.skyBottom) + circle(x, y - 9, 2.6, m.skin.base) + path(d`M${x - 4.4} ${y - 3}q0 -4 4.400 -4t4.400 4Z`, t.coats[0].base);
    if (kind === 5) { // sleeping cat figurine
      return ellipse(x, y - 4, 8, 4.4, m.straw.base) + circle(x - 6, y - 5, 3.6, m.straw.base) + path(d`M${x - 9} ${y - 7}l.4 -3.400 2.600 1.800ZM${x - 5.600} ${y - 8.400}l2 -2.600 1 3.400Z`, m.straw.shade) + line(d`M${x + 7} ${y - 3}q2 3 -6 2.400`, m.straw.shade, 1.6) + line(d`M${x - 7.600} ${y - 5}q.8 .6 1.600 0`, t.color.ink, 0.4);
    }
    return rect(x - 6, y - 9, 12, 9, m.falu.base, 1) + rect(x - 6.6, y - 11, 13.2, 3, m.falu.light, 0.8) + rect(x - 3.4, y - 7, 6.8, 4, m.paper.light, 0.4) + line(d`M${x - 2.4} ${y - 5}h${between(r, 3, 5)}`, t.color.ink, 0.4);
  }

  function ladder(x: number, H: number) {
    const top = -H * 0.88, lean = 12, rail = (dx: number) => line(d`M${x + dx + lean} 0L${x + dx} ${top}`, m.woodDark.shade, 3.4) + line(d`M${x + dx + lean - 0.5} 0L${x + dx - 0.5} ${top}`, m.woodDark.light, 1.8);
    return rect(-60, top + 5, 120, 1.6, m.metal.base) + times(8, (i) => { const y = -14 - i * (-top / 8.6), q = x + lean * (1 + y / -top); return rect(q, y, 26, 3, m.wood.light, 0.8) + rect(q, y + 2, 26, 1.2, m.wood.shade); }) + rail(0) + rail(26) + circle(x + 1, top + 5, 2, m.metal.light) + circle(x + 27, top + 5, 2, m.metal.light);
  }

  return { bookshelf };
}
