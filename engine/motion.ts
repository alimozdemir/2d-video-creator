/** Every function here is periodic in `phase` (0..1 = one loop). */
import { Matrix4 } from 'three';
import { flicker } from '../fx/flicker.ts';
import type { Motion } from './types.ts';

const TAU = Math.PI * 2;
export const wave = (phase: number, cycles: number, offset = 0) => Math.sin(TAU * (phase * cycles + offset));
const smooth = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * u * (u * (u * 6 - 15) + 10); };

/** 0 → 1 → 0 with a pause at the top. `hold` is the share of the time spent there. */
export const riseAndFall = (u: number, hold = 0) => { const ramp = (1 - hold) / 2; return u < 0 ? 0 : smooth(Math.min(u, 1 - u) / ramp); };

/** Progress 0..1 of the event running now, or -1. Works across the loop seam. */
export function progress(phase: number, loop: number, at: number[], duration: number): number {
  for (const start of at) {
    const since = (((phase * loop - start) % loop) + loop) % loop;
    if (since < duration) return since / duration;
  }
  return -1;
}

export interface Pose { matrix: Matrix4; brightness: number; opacity: number; /** amount, ripple size, position in the twinkle cycle */ twinkle: [number, number, number] }

/** Applies one motion to a pose. The matrix acts around the part's pivot, y up. */
export function applyMotion(motion: Motion, phase: number, loop: number, hinge: number[] | null, pose: Pose): void {
  const m = new Matrix4();
  switch (motion.kind) {
    case 'breathe': {
      const s = motion.amount * (0.5 - 0.5 * Math.cos(TAU * (phase * motion.cycles + (motion.phase ?? 0))));
      pose.matrix.multiply(m.makeScale(1 + s * 0.35, 1 + s, 1));
      break;
    }
    case 'sway':
      // a second, slower wave keeps the swing from looking mechanical
      pose.matrix.multiply(m.makeRotationZ((motion.degrees * Math.PI / 180) * (0.7 * wave(phase, motion.cycles, motion.phase) + 0.3 * wave(phase, Math.max(1, Math.round(motion.cycles / 3)), 0.21))));
      break;
    case 'swing': {
      const on = motion.at ? riseAndFall(progress(phase, loop, motion.at, motion.duration ?? 2), 0.5) : 1;
      pose.matrix.multiply(m.makeRotationZ((motion.degrees * Math.PI / 180) * wave(phase, motion.cycles, motion.phase) * on));
      break;
    }
    case 'reach':
      break; // moves three parts at once, see engine/arm.ts
    case 'stand':
      break; // moves the whole animal, see engine/animals.ts
    case 'twinkle':
      pose.twinkle = [motion.amount, motion.size, (phase * motion.cycles) % 1];
      break;
    case 'flicker':
      pose.brightness *= flicker(phase, motion.seed, motion.strength);
      break;
    case 'gesture': {
      const k = riseAndFall(progress(phase, loop, motion.at, motion.duration), motion.hold);
      if (k) pose.matrix.multiply(m.makeRotationZ((motion.degrees * Math.PI / 180) * k));
      break;
    }
    case 'pageTurn': {
      const u = progress(phase, loop, motion.at, motion.duration);
      if (u < 0 || !hinge) break;
      const [sx, sy, ax, ay, bx, by, cx, cy] = hinge;
      // the first 80% turns the page, then it fades on the far side and a new one appears in its place
      const turn = smooth(u / 0.8), k = [(1 - turn) ** 2, 2 * turn * (1 - turn), turn ** 2];
      const back = u > 0.9;
      const ex = back ? ax : ax * k[0] + (bx * 2 - (ax + cx) / 2) * k[1] + cx * k[2];
      const ey = back ? ay : ay * k[0] + (by * 2 - (ay + cy) / 2) * k[1] + cy * k[2];
      pose.opacity *= u < 0.8 ? 1 : back ? (u - 0.9) * 10 : 1 - (u - 0.8) * 10;
      // linear map that keeps the spine in place and sends the resting edge to (ex, ey)
      const det = ax * sy - sx * ay;
      const a = (ex * sy - sx * ay) / det, b = (-ex * sx + sx * ax) / det;
      const c = (ey * sy - sy * ay) / det, d = (-ey * sx + sy * ax) / det;
      // SVG y points down, the engine's up: flip the mixed terms
      pose.matrix.multiply(m.set(a, -b, 0, 0, -c, d, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1));
      break;
    }
  }
}
