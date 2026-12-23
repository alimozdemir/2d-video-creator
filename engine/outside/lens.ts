/**
 * The camera of a ride seen from outside: it runs along beside the train and looks across the line at the mountains.
 * X runs along the track in the direction of travel, to the right in the picture; Y is the distance beyond the rails, m (negative: on our side);
 * heights are measured from the top of the rails, up is positive.
 */
import { along, clamp, mix, noise, smooth, type Timeline } from '../journey/timeline.ts';
import type { CameraKey, JourneyScene } from '../journey/types.ts';

export const W = 1920, H = 1080, F = 1400, CX = 960;
export interface View { /** Middle of the picture, m along the line. */ X: number; far: number; eye: number; horizon: number }
export const px = (v: View, X: number, z: number) => CX + ((X - v.X) * F) / z;
export const py = (v: View, up: number, z: number) => v.horizon + ((v.eye - up) * F) / z;

/** How far the engine's nose is ahead of the place the timeline counts, m. */
export const FRONT = 44;

export function cameraAt(j: JourneyScene, line: Timeline, t: number): View {
  const s = line.way(t), keys = j.camera!, place = line.place(s), { a, b, k } = along(keys, place), v = (n: keyof CameraKey) => mix(a[n], b[n], k);
  let far = v('far'), eye = v('eye'), horizon = v('horizon'), lead = v('lead');
  // at a stop it comes near, and drifts along the platform while the train stands
  for (const [i, stop] of line.stops.entries()) {
    const near = smooth(stop.arrive - 62, stop.arrive - 6, t) * (1 - smooth(stop.depart + 4, stop.depart + 62, t));
    if (near <= 0) continue;
    const c = j.stops[i].camera ?? { far: 32, eye: 6.0, horizon: 560, from: 6, to: -4 }, u = clamp((t - stop.arrive) / Math.max(1, stop.depart - stop.arrive)), go = u * u * (3 - 2 * u);
    far = mix(far, c.far, near); eye = mix(eye, c.eye, near); horizon = mix(horizon, c.horizon, near); lead = mix(lead, mix(c.from, c.to, go), near);
  }
  // a hand holds it: it breathes a little
  return { X: s + lead + 0.5 * noise(t / 23, 31), far: far + 0.5 * noise(t / 31, 32), eye: eye + 0.12 * noise(t / 17, 33), horizon: horizon + 2 * noise(t / 27, 34) };
}
