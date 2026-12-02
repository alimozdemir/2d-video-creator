import type { StyleTokens } from '../../../styles/schema.ts';
import { between, clipped, d, ellipse, line, path, rect, rng, svg, times } from '../../kit.ts';

/** Plank floor seen at a shallow angle, with an optional rug. */
export interface FloorParams { width: number; depth: number; rug: 'none' | 'round' | 'runner'; rugX: number; rugWidth: number; seed: number }
export const defaults: FloorParams = { width: 600, depth: 60, rug: 'round', rugX: 0, rugWidth: 240, seed: 1 };

export function floorArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;

  function floor(params: Partial<FloorParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed);
    const W = p.width, L = -W / 2, D = p.depth;
    let s = rect(L, -D, W, D, m.floor.shade), y = -D, row = 0;
    while (y < -0.01) {
      const h = Math.min(-y, 4.2 + ((y + D) / D) * 7.5);
      let x = L - between(r, 0, 90);
      while (x < -L) {
        const w = between(r, 70, 150), x0 = Math.max(x, L), x1 = Math.min(x + w, -L);
        if (x1 - x0 > 4) {
          s += rect(x0 + 0.3, y + 0.3, x1 - x0 - 0.6, h - 0.6, r() < 0.28 ? m.floor.light : m.floor.base);
          s += times(2, () => { const gx = between(r, x0, x1 - 4), gw = Math.min(x1 - gx - 1, between(r, 14, 50)); return line(d`M${gx} ${y + h * between(r, 0.25, 0.8)}q${gw / 2} ${between(r, -1.2, 1.2)} ${gw} 0`, m.floor.shade, 0.45); });
          s += ellipse(x0 + 2, y + h / 2, 0.6, 0.4, m.woodDark.shade) + ellipse(x1 - 2, y + h / 2, 0.6, 0.4, m.woodDark.shade);
          if (r() < 0.15) s += ellipse(between(r, x0 + 8, x1 - 6), y + h / 2, 2.2, h * 0.16, m.floor.shade);
        }
        x += w;
      }
      y += h;
      row++;
    }
    s += rect(L, -D, W, 5, t.color.ink, 0, { opacity: o.shadow });
    if (p.rug !== 'none') s += rug(p.rugX, -D * 0.48, p.rugWidth, D * 0.74, p.rug === 'round');
    return svg(W, D, s);
  }

  function rug(x: number, y: number, w: number, h: number, round: boolean) {
    const ring = (k: number, fill: string) => round ? ellipse(x, y, (w / 2) * k, (h / 2) * k, fill)
      : path(d`M${x - (w / 2) * k} ${y + (h / 2) * k}L${x - w * 0.46 * k} ${y - (h / 2) * k}H${x + w * 0.46 * k}L${x + (w / 2) * k} ${y + (h / 2) * k}Z`, fill);
    const n = 88;
    let s = round
      ? times(n, (i) => { const a = (i / n) * Math.PI * 2; return line(d`M${x + (w / 2 - 1) * Math.cos(a)} ${y + (h / 2 - 1) * Math.sin(a)}l${4.5 * Math.cos(a)} ${2.4 * Math.sin(a) + 0.8}`, m.paper.shade, 0.9); })
      : times(h / 1.8, (i) => { const u = i / (h / 1.8), q = w * (0.46 + u * 0.04); return line(d`M${x - q} ${y - h / 2 + u * h}l-5 1M${x + q} ${y - h / 2 + u * h}l5 1`, m.paper.shade, 0.9); });
    s += ring(1, m.fabricA.shade) + ring(0.965, m.fabricA.base) + ring(0.86, m.paper.base) + ring(0.82, m.clothBottom.base) + ring(0.6, m.fabricB.base) + ring(0.56, m.fabricA.base) + ring(0.24, m.paper.base) + ring(0.18, m.clothBottom.base);
    if (round) {
      s += times(26, (i) => { const a = (i / 26) * Math.PI * 2, cx = x + w * 0.355 * Math.cos(a), cy = y + h * 0.355 * Math.sin(a); return path(d`M${cx - 4.4} ${cy}L${cx} ${cy - 1.9}L${cx + 4.4} ${cy}L${cx} ${cy + 1.9}Z`, i % 2 ? m.fabricB.base : m.paper.base); });
      s += times(14, (i) => { const a = (i / 14) * Math.PI * 2; return ellipse(x + w * 0.2 * Math.cos(a), y + h * 0.2 * Math.sin(a), 3.4, 1.5, m.fabricB.light); });
    }
    const weave = times(h / 1.5, (i) => line(d`M${x - w / 2} ${y - h / 2 + i * 1.5}h${w}`, t.color.ink, 0.3, { opacity: o.faint }));
    return s + clipped('rug', ring(0.965, 'none'), weave);
  }

  return { floor };
}
