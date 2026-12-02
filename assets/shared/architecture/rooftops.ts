import type { StyleTokens } from '../../../styles/schema.ts';
import { between, circle, d, line, path, rect, rig, rng, svg, times } from '../../kit.ts';

/** Distant snowy old-town skyline with two slim spires. */
export interface RooftopsParams { width: number; height: number; seed: number }
export const defaults: RooftopsParams = { width: 3600, height: 900, seed: 8 };

export function rooftopsArt(t: StyleTokens) {
  const m = t.material;
  function rooftops(params: Partial<RooftopsParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed);
    let s = '', lights = '';
    for (const [depth, tone] of [[1, m.building.light], [0.8, m.building.base]] as const) {
      for (const k of depth === 1 ? [-0.34, 0.41] : []) {
        const x = p.width * k, y = -p.height * 0.66;
        s += rect(x - 38, y, 76, -y, tone) + path(d`M${x - 46} ${y}L${x - 12} ${y - 90}L${x} ${-p.height}L${x + 12} ${y - 90}L${x + 46} ${y}Z`, m.building.base) + line(d`M${x - 44} ${y}L${x - 12} ${y - 88}L${x} ${-p.height + 4}`, m.snow.shade, 5) + circle(x, y + 46, 14, t.color.windowLit);
      }
      let x = -p.width / 2;
      while (x < p.width / 2) {
        const w = between(r, 150, 290), h = p.height * depth * between(r, 0.42, 0.62), rise = between(r, 70, 140);
        s += rect(x, -h, w, h, tone) + path(d`M${x - 8} ${-h}L${x + w * 0.3} ${-h - rise}H${x + w * 0.7}L${x + w + 8} ${-h}Z`, m.building.shade) + path(d`M${x - 8} ${-h}L${x + w * 0.3} ${-h - rise}H${x + w * 0.7}l12 26q-30 14 -60 4t-${w * 0.2} 22Z`, m.snow.shade);
        s += rect(x + w * 0.56, -h - rise - 34, 24, 50, m.building.shade) + rect(x + w * 0.56 - 3, -h - rise - 40, 30, 9, m.snow.base, 4);
        lights += times(w / 34, (i) => times(6, (j) => r() < 0.3 ? rect(x + 14 + i * 34, -h + 22 + j * 46, 13, 20, r() < 0.5 ? t.color.windowLit : t.color.glow) : ''));
        x += w - 4;
      }
      if (depth === 1) {
        // far windows go under the nearer roofs
        s += rig('windowsFar', [0, 0], lights);
        lights = '';
      }
    }
    return svg(p.width, p.height, s + rig('windows', [0, 0], lights));
  }

  return { rooftops };
}
