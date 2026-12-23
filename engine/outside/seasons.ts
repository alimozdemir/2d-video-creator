/** The year along the line: what `seasons` of a ride says about a place, worked out in between. */
import { along, mix, type Timeline } from '../journey/timeline.ts';
import type { JourneyScene, Rgb, Season } from '../journey/types.ts';

/** How the shader changes a drawing that was made for the winter: needles, leaves, hills, small plants and stones. */
export const SKIN: Record<'none' | 'needles' | 'leaves' | 'hills' | 'plants' | 'stone', number> = { none: 0, needles: 1, leaves: 2, hills: 3, plants: 4, stone: 5 };

export type Year = (X: number) => Season;
/** The season at a place, m along the line; undefined for a ride through one winter night. */
export function yearOf(j: JourneyScene, line: Timeline): Year | undefined {
  const list = j.seasons; if (!list?.length) return undefined;
  const keys = Object.keys(list[0]) as (keyof Season)[]; let last = NaN, kept!: Season;
  return (X) => {
    if (X === last) return kept;
    const at = line.place(X), { a, b, k } = along(list, at), out: Record<string, number | Rgb> = {};
    for (const n of keys) { const p = a[n], q = b[n]; out[n] = Array.isArray(p) ? p.map((v, i) => mix(v, (q as Rgb)[i], k)) as Rgb : mix(p, q as number, k); }
    last = X; kept = { ...out as unknown as Season, at };
    return kept;
  };
}
