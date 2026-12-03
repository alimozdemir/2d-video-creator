/** How a leash, a rein or a strap hangs between two points. Pure maths, shared by the drawings and the engine. */
import type { Vec } from './gait.ts';

/** Points from `a` to `b` for a rope of the given length, y up. It is straight when pulled tight, and lies on the ground instead of sinking in. */
export function rope(a: Vec, b: Vec, length: number, ground = -Infinity, count = 24): Vec[] {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]), sag = length > d ? Math.sqrt(0.375 * d * (length - d)) : 0;
  return Array.from({ length: count + 1 }, (_, i) => { const q = i / count, y = a[1] + (b[1] - a[1]) * q - sag * 4 * q * (1 - q); return [a[0] + (b[0] - a[0]) * q, Math.max(y, ground)]; });
}

/**
 * One rope through several points. `slack` is the extra length of each stretch against the resting pose, 0.05 = 5 % longer.
 * Below 0 it is a fixed sag instead, as a share of the distance, for reins and traces that somebody keeps under tension.
 */
export function ropeThrough(now: readonly Vec[], rest: readonly Vec[], slack: readonly number[], ground = -Infinity): Vec[] {
  return now.slice(1).flatMap((b, i) => { const a = now[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]), l = slack[i] < 0 ? d * (1 + slack[i] ** 2 / 0.375) : Math.hypot(rest[i + 1][0] - rest[i][0], rest[i + 1][1] - rest[i][1]) * (1 + slack[i]), pts = rope(a, b, l, ground); return i ? pts.slice(1) : pts; });
}
