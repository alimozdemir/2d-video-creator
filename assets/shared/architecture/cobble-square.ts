import type { StyleTokens } from '../../../styles/schema.ts';
import { between, d, ellipse, merged, path, pick, rect, rng, svg } from '../../kit.ts';

/** Cobbled ground seen at a shallow angle: rows grow toward the viewer. */
export interface CobbleSquareParams { width: number; depth: number; seed: number }
export const defaults: CobbleSquareParams = { width: 3600, depth: 560, seed: 5 };

export function cobbleSquareArt(t: StyleTokens) {
  const m = t.material;
  function cobbleSquare(params: Partial<CobbleSquareParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed);
    let s = rect(-p.width / 2, -p.depth, p.width, p.depth, m.cobble.shade);
    let rim = '', drifts = '', shine = '';
    let y = -p.depth, row = 0;
    const drift = (x: number, yy: number) => Math.sin(x * 0.0046 + yy * 0.021 + p.seed) + Math.sin(x * 0.0113 - yy * 0.034);
    while (y < 0) {
      const k = (y + p.depth) / p.depth, h = 8 + k * 16, w0 = 17 + k * 21;
      let x = -p.width / 2 - (row % 2) * w0 * 0.5;
      while (x < p.width / 2) {
        const w = w0 * between(r, 0.78, 1.22);
        const snowy = drift(x, y) + between(r, -0.18, 0.18);
        const c = r() < 0.2 ? m.cobble.light : r() < 0.25 ? m.building.light : m.cobble.base;
        s += rect(x + 1, y + 1, w - 2, h - 2, c, h * 0.36);
        if (snowy > 0.95) {
          // overlapping lenses merge into one drift with a soft, irregular rim
          rim += ellipse(x + w / 2, y + h * 0.6, w * between(r, 0.8, 1.15), h * 0.85, m.snow.shade);
          if (snowy > 1.15) drifts += ellipse(x + w / 2, y + h * 0.4, w * between(r, 0.85, 1.2), h * 0.85, m.snow.base);
          if (snowy > 1.6) shine += ellipse(x + w / 2, y + h * 0.3, w * 0.7, h * 0.34, m.snow.light, { opacity: t.shading.opacity.glow });
        }
        else if (r() < 0.45) s += path(d`M${x + w * 0.18} ${y + h * 0.36}q${w * 0.3} ${-h * 0.34} ${w * 0.6} 0q${-w * 0.3} ${-h * 0.1} ${-w * 0.6} 0Z`, r() < 0.4 ? t.color.glow : m.snow.shade, { opacity: t.shading.opacity.glow });
        x += w;
      }
      y += h;
      row++;
    }
    s += merged(rim) + merged(drifts) + shine;
    // footprints in the snowier parts
    for (let i = 0; i < 260; i++) {
      const x = between(r, -p.width / 2, p.width / 2), fy = between(r, -p.depth + 20, -10);
      if (drift(x, fy) > 1.3) s += ellipse(x, fy, 7, 2.6, pick(r, [m.snow.shade, m.cobble.light]));
    }
    return svg(p.width, p.depth, s);
  }

  return { cobbleSquare };
}
