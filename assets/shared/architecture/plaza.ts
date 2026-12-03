import type { StyleTokens } from '../../../styles/schema.ts';
import { between, d, ellipse, line, merged, rect, rng, svg, times } from '../../kit.ts';

/** Snow-covered city square with paving slabs showing through where people walk. */
export interface PlazaParams { width: number; depth: number; /** 0: untouched snow, 1: wide patches of paving where people walk. */ trodden: number; seed: number }
export const defaults: PlazaParams = { width: 3200, depth: 900, trodden: 1, seed: 1 };

export function plazaArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;

  function plaza(params: Partial<PlazaParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed), L = -p.width / 2;
    let s = rect(L, -p.depth, p.width, p.depth, m.granite.shade), y = -p.depth, row = 0, rim = '', snow = '';
    /** Snow lies wherever `bare` is below this. */
    const cover = 1.35 + (1 - p.trodden) * 1.9;
    /** High where people have trodden the snow away. */
    const bare = (x: number, yy: number) => Math.sin(x * 0.0041 + p.seed) + Math.sin(yy * 0.019 + x * 0.0017) + Math.sin(x * 0.0097 - yy * 0.011);
    while (y < 0) {
      const u = (y + p.depth) / p.depth, h = 8 + u * 15, w = 30 + u * 42;
      for (let x = L - (row % 2) * w * 0.5; x < -L; x += w) {
        const b = bare(x, y) + between(r, -0.12, 0.12);
        if (b > cover - 0.45) s += rect(x + 1, y + 1, w - 2, h - 2, r() < 0.25 ? m.granite.light : m.granite.base, 2);
        if (b < cover + 0.15) rim += ellipse(x + w / 2, y + h / 2, w * between(r, 0.72, 0.95), h * between(r, 0.9, 1.15), m.snow.shade);
        // Taller than a row, so that snow two rows apart overlaps. If it only touched, a thin spike of paving would stay between.
        if (b < cover) snow += ellipse(x + w / 2, y + h * 0.4, w * between(r, 0.74, 0.98), h * between(r, 1.2, 1.4), m.snow.base);
      }
      y += h;
      row++;
    }
    s += merged(rim) + merged(snow);
    // soft drifts, footprints and sled-free snow texture
    s += times(170, () => { const x = between(r, L, -L), yy = between(r, -p.depth + 10, -10), w = between(r, 40, 150); return ellipse(x, yy, w, w * 0.07, bare(x, yy) < 1.1 ? m.snow.light : m.snow.shade, { opacity: o.glow }); });
    s += times(430, (i) => { const x = between(r, L, -L), yy = between(r, -p.depth + 20, -8); return bare(x, yy) < 0.4 ? ellipse(x, yy, 6, 2.3, i % 3 ? m.granite.base : m.snow.base, { opacity: o.shadow }) + ellipse(x + 9, yy - 5, 6, 2.3, m.granite.base, { opacity: o.shadow }) : ''; });
    return svg(p.width, p.depth, s + line(d`M${L} ${-p.depth + 1}H${-L}`, m.snow.base, 2));
  }

  return { plaza };
}
