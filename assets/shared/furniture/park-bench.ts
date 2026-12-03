import type { StyleTokens } from '../../../styles/schema.ts';
import { d, line, rect, rig, rng, snowCap, svg, times } from '../../kit.ts';
import * as era from '../../eras/street.ts';

/** Slatted bench for putting skates on. The seat is 45 cm up. */
export interface ParkBenchParams { width: number }
export const defaults: ParkBenchParams = { width: 190 };

export function parkBenchArt(t: StyleTokens) {
  const m = t.material;

  function parkBench(params: Partial<ParkBenchParams> = {}): string {
    const { width: w } = { ...defaults, ...params }, L = -w / 2, r = rng(3);
    if (t.theme !== 'pastel') return era.bench(t, w);
    let s = [L + 16, -L - 22].map((x) => line(d`M${x} 0V-44M${x + 6} -44L${x + 2} -88`, m.iron.base, 4.6) + line(d`M${x + 12} 0V-40`, m.iron.shade, 4)).join('');
    s += times(3, (i) => rect(L, -90 + i * 13, w, 9, i % 2 ? m.wood.base : m.wood.light, 1.5) + rect(L, -83 + i * 13, w, 2.4, m.wood.shade)) + snowCap(L, -89, w, 6, m.snow, r);
    const seat = rect(L - 2, -50, w + 4, 6, m.wood.light, 1.5) + rect(L - 2, -45, w + 4, 5, m.wood.base, 1) + rect(L - 2, -41, w + 4, 2, m.wood.shade);
    return svg(w + 20, 104, s + rig('seat', [0, -44], seat));
  }

  return { parkBench };
}
