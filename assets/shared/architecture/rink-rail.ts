import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, d, line, rect, rig, svg, times } from '../../kit.ts';

/** A stretch of the rink's railing with garland and lights. Same origin and angles as `ice-rink`, so pieces can be sorted by depth. */
export interface RinkRailParams { radius: number; tilt: number; from: number; to: number; /** Height of the posts. */ height: number }
export const defaults: RinkRailParams = { radius: 880, tilt: 0.36, from: -144, to: -90, height: 58 };

export function rinkRailArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;
  /** Podium riser plus the deck outside the railing. */
  const BASE = 22 + 20 * 0.36;

  function rinkRail(params: Partial<RinkRailParams> = {}): string {
    const p = { ...defaults, ...params };
    const R = p.radius, k = p.tilt, cy = -(BASE + k * R), h = p.height;
    const at = (deg: number): [number, number] => [R * Math.cos((deg * Math.PI) / 180), cy - k * R * Math.sin((deg * Math.PI) / 180)];
    const [x0, y0] = at(p.from), [x1, y1] = at(p.to);
    const rope = (lift: number) => d`M${x0} ${y0 - lift}A${R} ${k * R} 0 0 0 ${x1} ${y1 - lift}`;
    const posts = Math.max(1, Math.round((p.to - p.from) / 9)), step = (p.to - p.from) / posts;
    let s = line(rope(h * 0.5), m.woodDark.shade, 3.4) + line(rope(h * 0.5 + 0.8), m.woodDark.light, 1);
    let lights = '';
    s += times(posts + 1, (i) => { const [x, y] = at(p.from + i * step); return rect(x - 3.4, y - h - 3, 6.8, h + 3, m.woodDark.base, 1) + rect(x + 1, y - h - 3, 2.4, h + 3, m.woodDark.shade) + rect(x - 4.6, y - h - 7, 9.2, 5, m.snow.light, 2.4); });
    s += line(rope(h - 4), m.wood.shade, 5.4) + line(rope(h - 3), m.wood.light, 2.2);
    for (let i = 0; i < posts; i++) {
      const n = 11;
      const point = (u: number): [number, number] => { const [x, y] = at(p.from + (i + u) * step); return [x, y - h + 4 + 12 * 4 * u * (1 - u)]; };
      s += line('M' + Array.from({ length: n }, (_, j) => d`${point(j / (n - 1))[0]} ${point(j / (n - 1))[1]}`).join('L'), m.fir.shade, 5.4);
      s += times(n - 1, (j) => { const [x, y] = point((j + 0.5) / (n - 1)); return line(d`M${x - 3} ${y + 4}L${x} ${y - 1}l3 5`, j % 2 ? m.fir.light : m.fir.base, 1.8); });
      lights += times(4, (j) => { const [x, y] = point((j + 0.6) / 4.2); return circle(x, y + 3, 7.5, t.color.glow, { opacity: o.glow }) + circle(x, y + 3, 2.3, t.color.bulb); });
    }
    return svg(R * 2 + 60, -cy + k * R + h + 20, s + rig('lights', [0, cy], lights));
  }

  return { rinkRail };
}
