import type { StyleTokens } from '../../../styles/schema.ts';
import { between, d, ellipse, line, path, pick, rect, rig, rng, svg, times } from '../../kit.ts';

/** City street at night, meant to be seen through a window. */
export interface SkylineParams { width: number; height: number; /** Share of lit windows, 0..1. */ density: number; sky: boolean; seed: number }
export const defaults: SkylineParams = { width: 700, height: 300, density: 0.45, sky: true, seed: 1 };

export function skylineArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;

  function skyline(params: Partial<SkylineParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed);
    const W = p.width, H = p.height, L = -W / 2;
    let s = '', lights = '';
    if (p.sky) {
      s += rect(L, -H, W, H, t.color.skyTop) + times(4, (i) => rect(L, -H * (0.84 - i * 0.16), W, H * (0.84 - i * 0.16), t.color.skyBottom, 0, { opacity: o.shadow }));
      s += times(9, () => { const x = between(r, L, -L), y = between(r, -H, -H * 0.6), w = between(r, 60, 130); return path(d`M${x} ${y}q${w * 0.2} -14 ${w * 0.45} -5q${w * 0.25} -9 ${w * 0.55} 5q${-w * 0.5} 6 ${-w} 0Z`, t.color.fog, { opacity: o.glass }); });
    }
    const block = (x: number, w: number, h: number, near: boolean) => {
      const c = near ? m.building.base : m.building.light, edge = Math.max(4, w * 0.16);
      let b = rect(x, -h, w, h, c) + rect(x + w - edge, -h, edge, h, near ? m.building.shade : m.building.base);
      const roof = r();
      if (roof < 0.4) b += path(d`M${x - 2} ${-h}L${x + w * 0.24} ${-h - w * 0.34}H${x + w * 0.76}L${x + w + 2} ${-h}Z`, m.building.shade);
      else if (roof < 0.65) b += path(d`M${x - 2} ${-h}L${x + w / 2} ${-h - w * 0.5}L${x + w + 2} ${-h}Z`, m.building.shade);
      else b += rect(x - 2, -h - 3, w + 4, 4, m.building.shade) + (near ? rect(x + w * 0.2, -h - 15, 13, 12, m.building.shade, 1) + line(d`M${x + w * 0.7} ${-h}v-20m-5 5h10m-8 4h6`, m.building.shade, 0.8) : '');
      if (roof < 0.65) b += rect(x + w * 0.64, -h - w * 0.4, 6, w * 0.34, m.building.shade) + rect(x + w * 0.64 - 1, -h - w * 0.4, 8, 2, m.building.light);
      const sx = near ? 12 : 8, sy = near ? 18 : 12, ww = near ? 6 : 3.4, wh = near ? 10 : 6;
      for (let yy = -h + 8; yy < -10; yy += sy) for (let xx = x + 5; xx < x + w - edge - ww; xx += sx) {
        const on = r() < p.density;
        if (on) {
          lights += rect(xx, yy, ww, wh, pick(r, [t.color.windowLit, t.color.windowLit, t.color.glow, t.color.bulb]));
          if (near) lights += rect(xx + ww / 2 - 0.3, yy, 0.6, wh, m.building.shade) + rect(xx, yy + wh * 0.4, ww, 0.6, m.building.shade) + (r() < 0.25 ? rect(xx, yy, ww * 0.4, wh, t.accents[0], 0, { opacity: o.glow }) : '');
        } else if (near) b += rect(xx, yy, ww, wh, m.building.shade);
        if (near) b += rect(xx - 0.6, yy + wh, ww + 1.2, 0.9, m.building.light);
      }
      return b;
    };
    for (const near of [false, true]) {
      let x = L;
      while (x < -L) { const w = Math.min(between(r, near ? 44 : 30, near ? 82 : 60), -L - x); if (w > 18) s += block(x, w, H * between(r, near ? 0.26 : 0.46, near ? 0.48 : 0.7), near); x += w; }
      if (!near) {
        // far windows go under the near houses
        s += rig('windowsFar', [0, 0], lights) + rect(L, -H * 0.62, W, H * 0.62, t.color.fog, 0, { opacity: o.glass });
        lights = '';
      }
    }
    // street lamps and their glow
    s += times(W / 110, (i) => { const x = L + 55 + i * 110; lights += ellipse(x + 8, -58, 15, 15, t.color.glow, { opacity: o.faint }) + ellipse(x + 8, -58, 7, 7, t.color.glow, { opacity: o.glow }) + ellipse(x + 8, -58, 3.2, 2.4, t.color.bulb); return line(d`M${x} 0V-58q0 -5 8 -5`, m.iron.shade, 1.8); });
    return svg(W, H, s + rig('windows', [0, 0], lights));
  }

  return { skyline };
}
