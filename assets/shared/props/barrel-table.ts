import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, d, ellipse, line, path, rect, rng, snowCap, svg } from '../../kit.ts';
import * as era from '../../eras/street.ts';

/** Barrel used as a standing table, with mugs and a lantern. */
export const defaults = {};

export function barrelTableArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;
  const glow = (x: number, y: number, r: number) => circle(x, y, r * 0.8, t.color.glow, { opacity: o.faint }) + circle(x, y, r * 0.45, t.color.glow, { opacity: o.glow });
  function barrelTable(): string {
    if (t.theme !== 'pastel') return era.standingTable(t);
    const r = rng(3), c = m.wood;
    let s = path('M-32 0Q-42 -42 -32 -88H32Q42 -42 32 0Z', c.base) + path('M12 0Q20 -42 12 -88H32Q42 -42 32 0Z', c.shade) + path('M-32 0Q-42 -42 -32 -88h9Q-31 -42 -23 0Z', c.light) + line('M-14 0Q-19 -42 -14 -88M2 0V-88', c.shade, 1.6);
    for (const [y, w] of [[-12, 70], [-32, 75], [-62, 75], [-80, 70]]) s += rect(-w / 2, y, w, 5, m.iron.light, 1) + rect(w * 0.18, y, w * 0.32, 5, m.iron.base);
    s += rect(-46, -96, 92, 8, c.light, 3) + rect(-44, -89, 88, 4, m.woodDark.shade) + glow(6, -114, 44) + rect(-5, -122, 22, 26, t.color.windowLit) + rect(3, -110, 6, 14, m.ceramic.light) + ellipse(6, -115, 2.6, 5, t.color.bulb) + line('M-5 -122h22v26h-22ZM-3 -123L6 -133L15 -123', m.iron.base, 2.6);
    s += [-30, 32].map((x, i) => rect(x - 6, -110, 12, 14, i ? m.ceramic.light : t.accents[0], 1.5) + line(d`M${x + 6} -107q6 4 0 8`, i ? m.ceramic.light : t.accents[0], 2)).join('');
    return svg(110, 150, s + snowCap(-44, 2, 88, 7, m.snow, r));
  }

  return { barrelTable };
}
