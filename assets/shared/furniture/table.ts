import type { StyleTokens } from '../../../styles/schema.ts';
import { d, ellipse, line, path, rect, svg, times } from '../../kit.ts';

/** Small round side table. The top surface is 55 cm up. */
export interface TableParams { width: number; books: boolean; doily: boolean }
export const defaults: TableParams = { width: 60, books: true, doily: true };

export function tableArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity, k = t.proportions.chunk;

  function table(params: Partial<TableParams> = {}): string {
    const p = { ...defaults, ...params };
    const w = p.width / 2, c = m.wood, q = 1.7 * k;
    const leg = (x: number, foot: number, light: boolean) => path(d`M${x - q} -44Q${x - q * 0.4} -26 ${foot - q * 0.7} 0H${foot + q * 0.7}Q${x + q * 1.4} -26 ${x + q} -44Z`, light ? c.base : c.shade);
    let s = ellipse(0, -0.6, w * 0.95, 2.6, t.color.ink, { opacity: o.shadow }) + leg(-w * 0.32, -w * 0.4, false) + leg(w * 0.32, w * 0.4, false);
    s += ellipse(0, -16, w * 0.6, 2.6, c.shade) + ellipse(0, -17.4, w * 0.6, 2.6, c.light);
    if (p.books) {
      const tones = [t.coats[1], t.facades[0], t.coats[3], t.facades[5]];
      s += tones.map((b, i) => { const bw = w * (0.86 - i * 0.07), x = -bw / 2 + (i % 2 ? 1.6 : -1), y = -21 - i * 3.7; return rect(x, y, bw, 3.4, b.base, 0.5) + rect(x, y + 2.5, bw, 0.9, b.shade) + rect(x + bw - 2.2, y + 0.5, 2.2, 2.3, m.paper.light) + rect(x + 3, y + 0.9, bw * 0.3, 0.8, m.metal.light); }).join('');
    }
    s += leg(-w * 0.66, -w * 0.8, true) + leg(w * 0.66, w * 0.8, true);
    // apron with drawer
    s += rect(-w * 0.82, -51, w * 1.64, 9, c.base, 1) + rect(w * 0.5, -51, w * 0.32, 9, c.shade, 1) + rect(-w * 0.42, -49.6, w * 0.84, 6.2, c.shade, 0.6) + rect(-w * 0.42 + 0.6, -49, w * 0.84 - 1.2, 5, c.light, 0.5) + ellipse(0, -46.4, 1.5, 1.2, m.metal.light);
    s += path(d`M${-w} -53.600Q${-w} -50 ${-w + 4} -50H${w - 4}Q${w} -50 ${w} -53.600Z`, c.shade) + ellipse(0, -53.6, w, 2.9, c.light) + line(d`M${-w * 0.7} -53.400q${w * 0.5} 1 ${w * 1.1} 0M${-w * 0.3} -54.800q${w * 0.4} .6 ${w * 0.8} 0`, c.base, 0.4);
    if (p.doily) s += ellipse(0, -53.9, w * 0.62, 1.9, m.ceramic.light) + times(15, (i) => ellipse(-w * 0.6 + (i * w * 1.2) / 14, -53.4 + 1.5 * Math.sin((i / 14) * Math.PI), 1.5, 0.8, m.ceramic.light)) + ellipse(0, -53.9, w * 0.42, 1.1, m.ceramic.base);
    return svg(p.width + 4, 62, s);
  }

  return { table };
}
