/** Our door: opened from inside a few seconds after the train has stopped, closed a few seconds before it leaves. */
import { smoother, type Timeline } from './timeline.ts';

/** Seconds after the arrival / before the departure, and how long the leaf needs. */
export const OPENS = 3.5, CLOSES = 9, SWINGS = 1.7, SHUTS = 2.1;
/** How far it opens, rad. */
export const WIDE = 1.36;

/** The angle of the leaf, rad: 0 is shut. */
export function doorAt(line: Timeline, t: number): number {
  const i = line.standing(t);
  if (i < 0) return 0;
  const { arrive, depart } = line.stops[i], last = i === line.stops.length - 1;
  const open = i === 0 ? 1 : smoother((t - arrive - OPENS) / SWINGS), shut = last ? 0 : smoother((t - (depart - CLOSES)) / SHUTS);
  return WIDE * open * (1 - shut);
}
