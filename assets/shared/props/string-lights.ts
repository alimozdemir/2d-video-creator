import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, d, hang, hangLine, line, path, rect, rig, star, svg } from '../../kit.ts';
import * as era from '../../eras/street.ts';

/** A run of warm bulbs hung between two points at the same height, with paper stars. */
export interface StringLightsParams { width: number; sag: number; spacing: number; stars: boolean }
export const defaults: StringLightsParams = { width: 800, sag: 90, spacing: 34, stars: true };

export function stringLightsArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;
  function stringLights(params: Partial<StringLightsParams> = {}): string {
    const { width, sag, spacing, stars } = { ...defaults, ...params };
    if (t.theme !== 'pastel') return era.stringLights(t, width, sag, spacing, stars);
    const top = -sag - 70, pts = hang(-width / 2, top, width / 2, top, sag, Math.round(width / spacing));
    let s = line(hangLine(-width / 2, top, width / 2, top, sag), m.iron.shade, 2.6);
    s += rig('lights', [0, top], pts.map(([x, y], i) => stars && i % 6 === 3
      ? line(d`M${x} ${y}v14`, m.iron.shade, 2) + circle(x, y + 32, 42, t.color.glow, { opacity: o.glass }) + path(star(x, y + 32, 25, 10, 5), m.metal.light) + path(star(x, y + 32, 15, 6, 5), t.color.bulb)
      : rect(x - 2, y, 4, 6, m.iron.base) + circle(x, y + 10, 16, t.color.glow, { opacity: o.glow }) + circle(x, y + 10, 5, t.color.bulb)).join(''));
    return svg(width, sag + 74, s);
  }

  return { stringLights };
}
