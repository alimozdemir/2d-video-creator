import type { StyleTokens } from '../../../styles/schema.ts';
import { between, d, path, rect, rng, snowCap, svg } from '../../kit.ts';

/** Cut spruces leaning in a wooden rack, for sale. */
export interface TreeRackParams { width: number; seed: number }
export const defaults: TreeRackParams = { width: 300, seed: 1 };

export function treeRackArt(t: StyleTokens) {
  const m = t.material;
  function treeRack(params: Partial<TreeRackParams> = {}): string {
    const { width, seed } = { ...defaults, ...params };
    const r = rng(seed);
    let s = '';
    const n = Math.round(width / 46);
    for (let i = 0; i < n; i++) {
      const x = -width / 2 + 34 + i * ((width - 68) / (n - 1)), h = between(r, 160, 225), lean = between(r, -6, 6), c = i % 2 ? m.fir.base : m.fir.shade;
      let q = rect(-4, -30, 8, 30, m.woodDark.base);
      for (let j = 0; j < 8; j++) { const y = -24 - (j * (h - 40)) / 8, w = 40 * (1 - j / 8.6); q += path(d`M0 ${y - 48}L${-w} ${y + 4}l${w * 0.3} -4 ${w * 0.12} 9 ${w * 0.3} -6 ${w * 0.28} 8 ${w * 0.28} -8 ${w * 0.3} 6 ${w * 0.12} -9 ${w * 0.3} 4Z`, j % 2 ? c : m.fir.light) + path(d`M0 ${y - 48}L${w} ${y + 4}l${-w * 0.3} -4 ${-w * 0.12} 9Z`, m.fir.shade) + path(d`M${-w * 0.8} ${y - 3}q${w * 0.2} -10 ${w * 0.5} -7q${-w * 0.2} 8 ${-w * 0.5} 7Z`, m.snow.light); }
      s += `<g transform="translate(${Math.round(x)} 0) rotate(${Math.round(lean)})">${q}</g>`;
    }
    s += rect(-width / 2, -64, width, 10, m.wood.base) + rect(-width / 2, -57, width, 3, m.wood.shade) + rect(-width / 2 + 6, -78, 10, 78, m.wood.light) + rect(width / 2 - 16, -78, 10, 78, m.wood.shade) + snowCap(-width / 2, -63, width, 6, m.snow, r);
    return svg(width + 30, 260, s + path(d`M${-width / 2 - 12} 3Q0 -14 ${width / 2 + 12} 3Z`, m.snow.base));
  }

  return { treeRack };
}
