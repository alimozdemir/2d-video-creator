/**
 * The line as it lies in space, and the camera that flies round the train. X is the way along the line, Y the distance beside it (positive to the
 * left of the train), heights are measured from the top of the rails. On the map the line bends: `at` leads from X and Y to a point in the world.
 */
import { along, clamp, mix, noise, smooth, type Timeline } from '../journey/timeline.ts';
import type { FlightKey, JourneyScene } from '../journey/types.ts';
import { cameraAt, F as LONG } from '../outside/lens.ts';

export type V3 = [number, number, number];
/** The bend is kept as points this far apart, m, here and in the shaders, with straight lines between them. */
export const NODE = 8;
/** How far the engine's nose is ahead of the place the timeline counts, m. */
export const NOSE = 44;
/** Beside the line the land follows its bends; farther away everything keeps its place on the map. */
export const FOLLOW = 60;

export interface Bend { at(X: number, Y: number): [number, number]; heading(X: number): number; node(i: number): [number, number, number] }

/** Where the bend's first point lies on the line, m. */
const FROM = -14400;
export function bend(j: JourneyScene, line: Timeline): Bend {
  const from = FROM, count = Math.ceil((line.length + 2 * -from) / NODE) + 2, x = new Float64Array(count), y = new Float64Array(count), turn = new Float64Array(count);
  // straight at the platforms, and in long curves between them; a camera that runs along beside the train keeps it level in the picture, so there the line is straight
  const still = (X: number) => { let k = j.camera ? 0 : 1; for (const s of line.stops) k = Math.min(k, smooth(230, 900, Math.abs(X - s.x))); return k; };
  const heading = (X: number) => (0.30 * noise(X / 1150, j.seed + 801) + 0.14 * noise(X / 520, j.seed + 802)) * still(X);
  for (let i = 0; i < count; i++) {
    turn[i] = heading(from + i * NODE);
    if (i) { const m = (turn[i] + turn[i - 1]) / 2; x[i] = x[i - 1] + Math.cos(m) * NODE; y[i] = y[i - 1] + Math.sin(m) * NODE; }
  }
  const slot = (X: number) => { const u = clamp((X - from) / NODE, 0, count - 1.001), i = Math.floor(u); return [i, u - i]; };
  return {
    heading: (X) => { const [i, k] = slot(X); return mix(turn[i], turn[i + 1], k); },
    at(X, Y) {
      const [i, k] = slot(X), a = mix(turn[i], turn[i + 1], k), near = clamp(Y, -FOLLOW, FOLLOW);
      return [mix(x[i], x[i + 1], k) - Math.sin(a) * near, mix(y[i], y[i + 1], k) + Math.cos(a) * near + Y - near];
    },
    node: (n) => { const i = clamp(n - from / NODE, 0, count - 1); return [x[i], y[i], turn[i]]; },
  };
}

export interface Camera { /** Its place along and beside the line, and its height. */ X: number; Y: number; up: number; /** In the world. */ eye: V3; right: V3; ahead: V3; above: V3; F: number; /** The row of the picture that lies straight ahead: 540 is its middle, below it there is more sky. The lens is shifted, so posts stay upright. */ row: number }

/** The camera of the ride seen from outside (`camera`), in the land with depth: beside the train, looking straight across the line. */
function beside(j: JourneyScene, line: Timeline) {
  const NEAR = 1.45; // the side we see stands this far on our side of the middle of the track
  return {
    track(t: number) { const v = cameraAt(j, line, t); return { X: v.X, Y: -v.far - NEAR, up: v.eye, toX: v.X, toY: 0 }; },
    at(t: number): Camera { const v = cameraAt(j, line, t), Y = -v.far - NEAR; return { X: v.X, Y, up: v.eye, eye: [v.X - FROM, Y, v.eye], ahead: [0, 1, 0], right: [1, 0, 0], above: [0, 0, 1], F: LONG, row: v.horizon }; },
  };
}

/** The camera at a moment. Between two entries it glides; while the train stands it looks at the platform. */
export function cameraOf(j: JourneyScene, line: Timeline, way: Bend) {
  if (j.camera) return beside(j, line);
  const keys = j.flight!, names = ['X', 'Y', 'up', 'toX', 'toY', 'toUp', 'f'] as const, value = (k: FlightKey, n: (typeof names)[number]) => k[n] ?? 1300;
  const spot = (t: number) => {
    const s = line.way(t), place = line.place(s), { a, b, k } = along(keys, place), out = names.map((n) => mix(value(a, n), value(b, n), k));
    for (const [i, stop] of line.stops.entries()) {
      const near = smooth(stop.arrive - 48, stop.arrive - 3, t) * (1 - smooth(stop.depart + 2, stop.depart + 46, t)); if (near <= 0) continue;
      const { from, to } = j.stops[i].flight!, u = clamp((t - stop.arrive + 6) / Math.max(1, stop.depart - stop.arrive + 12)), go = u * u * (3 - 2 * u);
      names.forEach((n, q) => { out[q] = mix(out[q], mix(value(from, n), value(to, n), go), near); });
    }
    return { s, out };
  };
  return {
    /** Where along and beside the line it is, without the breath of the air. */
    track(t: number) { const { s, out } = spot(t); return { X: s + NOSE + out[0], Y: out[1], up: out[2], toX: s + NOSE + out[3], toY: out[4] }; },
    at(t: number): Camera {
      const { s, out: [x, y, up, tx, ty, tu, F] } = spot(t), high = clamp(up / 30, 0.25, 1.2);
      const X = s + NOSE + x + high * 0.9 * noise(t / 13, 831), Y = y + high * 0.8 * noise(t / 11, 832), h = up + high * 0.5 * noise(t / 9, 833);
      const p = way.at(X, Y), q = way.at(s + NOSE + tx, ty), d: V3 = [q[0] - p[0], q[1] - p[1], tu + high * 0.5 * noise(t / 10, 834) - h], long = Math.hypot(...d), ahead: V3 = [d[0] / long, d[1] / long, d[2] / long];
      const flat = Math.hypot(ahead[0], ahead[1]), r: V3 = [ahead[1] / flat, -ahead[0] / flat, 0], u: V3 = [r[1] * ahead[2], -r[0] * ahead[2], r[0] * ahead[1] - r[1] * ahead[0]];
      // it leans a little into the wind
      const roll = 0.008 * noise(t / 8, 835), c = Math.cos(roll), e = Math.sin(roll);
      return { X, Y, up: h, eye: [p[0], p[1], h], ahead, right: [r[0] * c + u[0] * e, r[1] * c + u[1] * e, r[2] * c + u[2] * e], above: [u[0] * c - r[0] * e, u[1] * c - r[1] * e, u[2] * c - r[2] * e], F, row: 540 };
    },
  };
}
