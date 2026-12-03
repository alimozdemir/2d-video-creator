import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, d, line, path, rect, rig, svg, times } from '../../kit.ts';
import { bulbColor } from '../../eras/street.ts';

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
    if (t.theme === 'pastel') s += line(rope(h - 4), m.wood.shade, 5.4) + line(rope(h - 3), m.wood.light, 2.2);
    else s = era(posts, (i) => at(p.from + i * step), rope, h);
    for (let i = 0; i < posts; i++) {
      const n = 11;
      const point = (u: number): [number, number] => { const [x, y] = at(p.from + (i + u) * step); return [x, y - h + 4 + 12 * 4 * u * (1 - u)]; };
      if (t.theme === '1950s' || t.theme === '1990s') { lights += times(t.theme === '1950s' ? 3 : 6, (j) => { const k = t.theme === '1950s' ? 3 : 6, [x, y] = point((j + 0.5) / k), c = bulbColor(t, i + j); return circle(x, y, t.theme === '1950s' ? 9 : 6, c, { opacity: o.glow }) + circle(x, y, t.theme === '1950s' ? 3.4 : 2.2, c); }); s += line('M' + Array.from({ length: n }, (_, j) => d`${point(j / (n - 1))[0]} ${point(j / (n - 1))[1]}`).join('L'), m.iron.base, 1.4); continue; }
      s += line('M' + Array.from({ length: n }, (_, j) => d`${point(j / (n - 1))[0]} ${point(j / (n - 1))[1]}`).join('L'), m.fir.shade, 5.4);
      s += times(n - 1, (j) => { const [x, y] = point((j + 0.5) / (n - 1)); return line(d`M${x - 3} ${y + 4}L${x} ${y - 1}l3 5`, j % 2 ? m.fir.light : m.fir.base, 1.8); });
      if (t.theme === '1900s') { const [x, y] = at(p.from + (i + 0.5) * step); lights += i % 2 ? '' : circle(x, y - h + 24, 18, t.color.glow, { opacity: o.glow }) + rect(x - 4, y - h + 18, 8, 12, t.color.windowLit) + line(d`M${x - 4} ${y - h + 18}h8v12h-8ZM${x} ${y - h + 18}v-6`, m.iron.base, 1.4); continue; }
      lights += times(4, (j) => { const [x, y] = point((j + 0.6) / 4.2); return circle(x, y + 3, 7.5, t.color.glow, { opacity: o.glow }) + circle(x, y + 3, 2.3, t.color.bulb); });
    }
    return svg(R * 2 + 60, -cy + k * R + h + 20, s + rig('lights', [0, cy], lights));
  }

  /** Railings of other times: iron scrolls, bent tube with cut panels, or steel barriers. */
  function era(posts: number, post: (i: number) => [number, number], rope: (lift: number) => string, h: number): string {
    const spans = (f: (a: [number, number], b: [number, number], i: number) => string) => times(posts, (i) => f(post(i), post(i + 1), i)), cap = ([x, y]: [number, number], w: number) => rect(x - w / 2, y - h - 6, w, 4, m.snow.light);
    if (t.theme === '1900s') return line(rope(6), m.iron.base, 2.4) + spans(([ax, ay], [bx, by]) => times(5, (j) => { const u = (j + 0.5) / 5, x = ax + (bx - ax) * u, y = ay + (by - ay) * u; return line(d`M${x} ${y - 6}V${y - h + 6}`, m.iron.base, 1.6) + circle(x, y - h * 0.5, 3.4, 'none', { stroke: m.iron.light, 'stroke-width': 1.4 }); })) + times(posts + 1, (i) => { const [x, y] = post(i); return rect(x - 3, y - h, 6, h, m.iron.base) + circle(x, y - h - 3, 4.4, m.metal.base) + rect(x - 3, y - h - 8, 6, 2.6, m.snow.light); }) + line(rope(h - 3), m.iron.light, 4);
    if (t.theme === '1950s') return spans(([ax, ay], [bx, by], i) => path(d`M${ax} ${ay - 10}L${(ax + bx) / 2} ${(ay + by) / 2 - h + 12}L${bx} ${by - 10}Z`, [t.accents[0], m.ceramic.light, t.accents[3], t.accents[1]][i % 4])) + times(posts + 1, (i) => { const p = post(i), [x, y] = p; return path(d`M${x - 2} ${y - h}H${x + 2}L${x + 4} ${y}H${x - 4}Z`, m.metal.base) + cap(p, 7); }) + line(rope(8), m.metal.shade, 2.4) + line(rope(h - 2), m.metal.light, 4);
    return spans(([ax, ay], [bx, by], i) => times(8, (j) => { const u = (j + 0.5) / 8; return line(d`M${ax + (bx - ax) * u} ${ay + (by - ay) * u - 8}V${ay + (by - ay) * u - h + 2}`, m.granite.light, 1.3); }) + (i % 4 === 1 ? path(d`M${ax + 4} ${ay - h + 8}L${bx - 4} ${by - h + 8}V${by - 14}L${ax + 4} ${ay - 14}Z`, t.accents[i % 5]) + path(d`M${ax + 4} ${ay - h + 18}L${bx - 4} ${by - h + 18}V${by - h + 25}L${ax + 4} ${ay - h + 25}Z`, m.ceramic.light) : '')) + times(posts + 1, (i) => { const p = post(i), [x, y] = p; return line(d`M${x} ${y - h}V${y}M${x - 7} ${y}h14`, m.granite.base, 3.4) + cap(p, 8); }) + line(rope(8), m.granite.base, 3) + line(rope(h), m.granite.light, 4);
  }

  return { rinkRail };
}
