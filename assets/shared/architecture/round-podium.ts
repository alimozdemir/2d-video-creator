import type { StyleTokens } from '../../../styles/schema.ts';
import { between, circle, d, ellipse, line, path, rig, rng, svg, times } from '../../kit.ts';

/** Stepped round stone podium for the tree. The tree stands `podiumTop` above the origin. */
export interface RoundPodiumParams { radius: number; steps: number; tilt: number; seed: number }
export const defaults: RoundPodiumParams = { radius: 160, steps: 3, tilt: 0.36, seed: 1 };
export const STEP = 15;

export function roundPodiumArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;

  function roundPodium(params: Partial<RoundPodiumParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed), k = p.tilt, cy = -k * p.radius;
    let s = ellipse(0, cy, p.radius + 12, k * p.radius, t.color.ink, { opacity: o.shadow }), lights = '';
    for (let i = 0; i < p.steps; i++) {
      const R = p.radius - i * 30, y = cy - (i + 1) * STEP, ry = k * R;
      s += path(d`M${-R} ${y}A${R} ${ry} 0 0 0 ${R} ${y}V${y + STEP}A${R} ${ry} 0 0 1 ${-R} ${y + STEP}Z`, m.granite.base) + path(d`M${R * 0.5} ${y + ry * 0.866}A${R} ${ry} 0 0 0 ${R} ${y}V${y + STEP}A${R} ${ry} 0 0 1 ${R * 0.5} ${y + STEP + ry * 0.866}Z`, m.granite.shade);
      s += times(13, (j) => { const a = Math.PI * ((j + 0.5 + (i % 2) * 0.5) / 13.5); return line(d`M${R * Math.cos(a)} ${y + ry * Math.sin(a) + 1}v${STEP - 2}`, m.granite.shade, 1); });
      s += ellipse(0, y, R, ry, m.granite.light) + ellipse(0, y - 1.5, R - 3, k * (R - 3), m.snow.base) + ellipse(-3, y - 3, R - 9, k * (R - 9), m.snow.light);
      const n = Math.round(R / 9);
      lights += times(n, (j) => { const a = Math.PI * ((j + 0.5) / n), x = R * Math.cos(a), yy = y + ry * Math.sin(a) + 4; return circle(x, yy, 6.5, t.color.glow, { opacity: o.glow }) + circle(x, yy, 2, t.color.bulb); });
    }
    s += times(16, () => { const a = between(r, 0.1, 3), R = p.radius - 14; return ellipse(R * Math.cos(a), cy - STEP + k * R * Math.sin(a), between(r, 4, 10), 1.6, m.snow.base); });
    return svg(p.radius * 2 + 40, -cy * 2 + p.steps * STEP + 10, s + rig('lights', [0, cy], lights));
  }

  return { roundPodium };
}
