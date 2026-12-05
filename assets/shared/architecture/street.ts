import type { StyleTokens } from '../../../styles/schema.ts';
import { between, d, ellipse, merged, path, pick, rect, rng, svg } from '../../kit.ts';

/** A cobbled lane in perspective: it narrows and may bend as it runs away from the viewer. Snow lies along both sides. */
export interface StreetParams {
  /** Cross sections from near to far: [middle x, height above the anchor, half width], in cm of the picture. */
  rows: [number, number, number][];
  seed: number;
}
export const defaults: StreetParams = { rows: [[0, 0, 300], [40, 300, 190], [160, 520, 110]], seed: 3 };

export function streetArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;

  function street(params: Partial<StreetParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed), rows = p.rows, top = rows[rows.length - 1][1];
    /** The cross section at height y, read off between the given ones. */
    const section = (y: number): [number, number] => {
      let i = 0;
      while (i < rows.length - 2 && rows[i + 1][1] < y) i++;
      const a = rows[i], b = rows[i + 1], u = Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1]))), e = u * u * (3 - 2 * u);
      // the middle bends smoothly, the width shrinks evenly
      return [a[0] + (b[0] - a[0]) * e, a[2] + (b[2] - a[2]) * u];
    };
    const steps = 60, left: string[] = [], right: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const y = (top * i) / steps, [c, h] = section(y);
      left.push(`${(c - h).toFixed(1)} ${(-y).toFixed(1)}`);
      right.unshift(`${(c + h).toFixed(1)} ${(-y).toFixed(1)}`);
    }
    let s = path(`M${left.join('L')}L${right.join('L')}Z`, m.cobble.shade), rim = '', drifts = '', shine = '';
    const drift = (x: number, y: number) => Math.sin(x * 0.011 + y * 0.03 + p.seed) + Math.sin(x * 0.023 - y * 0.05);
    // rows of setts, smaller with distance
    let y = 0, row = 0;
    while (y < top) {
      const [c, h] = section(y), k = h / rows[0][2], rh = Math.max(3, 22 * k), w0 = Math.max(5, 34 * k);
      let x = c - h - (row % 2) * w0 * 0.5;
      while (x < c + h) {
        const w = w0 * between(r, 0.8, 1.2), across = (x + w / 2 - c) / h;
        if (Math.abs(across) < 1) {
          const tone = r() < 0.2 ? m.cobble.light : r() < 0.2 ? m.building.light : m.cobble.base;
          s += rect(x + 0.6, -y - rh + 0.6, w - 1.2, rh - 1.2, tone, rh * 0.36);
          // snow banks along the walls, trodden away in the middle
          const snowy = Math.abs(across) * 1.6 + drift(x / k, y) * 0.35 + between(r, -0.1, 0.1);
          if (snowy > 1.05) rim += ellipse(x + w / 2, -y - rh * 0.5, w * 0.95, rh * 0.95, m.snow.shade);
          if (snowy > 1.2) drifts += ellipse(x + w / 2, -y - rh * 0.6, w * 1.05, rh * 0.95, m.snow.base);
          if (snowy > 1.45) shine += ellipse(x + w / 2, -y - rh * 0.7, w * 0.7, rh * 0.36, m.snow.light, { opacity: o.glow });
          else if (r() < 0.3) s += path(d`M${x + w * 0.2} ${-y - rh * 0.62}q${w * 0.3} ${-rh * 0.3} ${w * 0.6} 0q${-w * 0.3} ${-rh * 0.1} ${-w * 0.6} 0Z`, r() < 0.5 ? t.color.glow : m.snow.shade, { opacity: o.glow });
        }
        x += w;
      }
      y += rh;
      row++;
    }
    s += merged(rim) + merged(drifts) + shine;
    // footprints along the middle
    for (let i = 0; i < 160; i++) {
      const fy = between(r, 10, top - 10), [c, h] = section(fy), k = h / rows[0][2];
      s += ellipse(c + between(r, -0.5, 0.5) * h, -fy, 6 * k, 2.4 * k, pick(r, [m.snow.shade, m.cobble.light]), { opacity: o.shadow });
    }
    const reach = Math.max(...rows.map(([c, , h]) => Math.abs(c) + h)) + 10;
    return svg(reach * 2, top + 10, s);
  }

  return { street };
}
