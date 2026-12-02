import type { StyleTokens } from '../../../styles/schema.ts';
import { line, path, rect, svg } from '../../kit.ts';

/** Kick-sled with blanket, a common sight on Swedish winter streets. */
export const defaults = {};

export function kickSledArt(t: StyleTokens) {
  const m = t.material;
  function kickSled(): string {
    return svg(170, 110, line('M-78 -10Q-74 -2 -60 -2H76', m.iron.light, 3.600) + line('M-30 -3V-44H22M22 -3L34 -96M22 -44L-30 -44M-8 -3V-44', m.wood.base, 5) + line('M28 -96H44', m.woodDark.base, 7) + rect(-34, -50, 60, 8, m.wood.light, 2) + path('M-26 -50Q0 -58 20 -50L18 -26Q0 -18 -22 -26Z', t.accents[0]) + line('M-24 -40Q0 -33 19 -40M-23 -32Q0 -25 18 -32', m.ceramic.light, 2.4));
  }

  return { kickSled };
}
