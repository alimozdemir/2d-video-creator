import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, d, line, path, rect, svg, times } from '../../kit.ts';
import * as era from '../../eras/street.ts';

/** Snowman with knitted hat and coal buttons. */
export const defaults = {};

export function snowmanArt(t: StyleTokens) {
  const m = t.material;
  function snowman(): string {
    const c = m.snow;
    const ball = (y: number, r: number) => circle(0, y, r, c.light) + path(d`M${r * 0.2} ${y - r * 0.98}A${r} ${r} 0 0 1 ${-r * 0.3} ${y + r * 0.95}Q${r * 0.8} ${y + r * 0.5} ${r * 0.2} ${y - r * 0.98}Z`, c.base) + path(d`M${r * 0.7} ${y - r * 0.7}A${r} ${r} 0 0 1 ${r * 0.1} ${y + r * 0.99}Q${r * 0.9} ${y + r * 0.5} ${r * 0.7} ${y - r * 0.7}Z`, c.shade);
    let s = path('M-64 2Q0 -16 64 2Z', c.base) + line('M-26 -84L-62 -110M-52 -103l-4 -14M26 -84L60 -104M50 -98l10 -1', m.woodDark.base, 3.6) + ball(-36, 40) + ball(-84, 29) + ball(-122, 21);
    s += rect(-21, -108, 42, 10, t.accents[0], 5) + path('M8 -102l4 32 10 -2 -3 -31Z', m.falu.base) + times(3, (i) => circle(0, -92 + i * 13, 2.8, t.color.ink)) + circle(-7, -126, 2.4, t.color.ink) + circle(7, -126, 2.4, t.color.ink) + path('M0 -122l22 5 -22 3Z', t.accents[1]) + times(5, (i) => circle(-7 + i * 3.500, -112 + (i === 0 || i === 4 ? -2 : 0), 1.2, t.color.ink));
    if (t.theme !== 'pastel') return svg(140, 172, s + era.snowmanHat(t));
    return svg(140, 172, s + path('M-20 -133Q-18 -160 0 -160T20 -133Z', t.accents[3]) + rect(-22, -138, 44, 9, m.ceramic.light, 4) + circle(0, -162, 6, m.ceramic.light));
  }

  return { snowman };
}
