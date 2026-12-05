/** Where a figure is, which way it faces and how fast it goes. Pure maths, periodic over the loop. */
import type { FigureMove, Rink } from './figure-types.ts';

export interface Track {
  x: number;
  depth: number;
  /** Height of the ground relative to the ice. */
  ground: number;
  /** Heading in radians: 0 is to the right, π/2 away from the viewer. */
  yaw: number;
  /** Distance covered since the start, drives the steps. */
  distance: number;
  /** 0 walking on the mat, 1 skating. */
  ice: number;
  /** 0..1, how much the figure is in a spin. */
  spin: number;
  /** Sideways lean into the curve, radians. */
  lean: number;
}

const TAU = Math.PI * 2, rad = Math.PI / 180;
export const ease = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * u * (u * (u * 6 - 15) + 10); };
/** A little perspective: people at the front are larger than at the back. */
export const sizeAt = (rink: Rink, depth: number) => {
  const near = (d: number) => 1 - (d / rink.radius) * (rink.shrink ?? 0.1), far = rink.far;
  if (!far || depth <= far.depth) return near(depth);
  const y = (d: number) => rink.y + rink.tilt * d;
  return near(far.depth) * Math.max(0, (far.horizon - y(depth)) / (far.horizon - y(far.depth)));
};
/** Ground height: the ice, then a ramp down to the square. */
const RAMP = 120;
export const groundAt = (rink: Rink, x: number, depth: number) => -rink.riser * Math.min(1, Math.max(0, (Math.hypot(x, depth) - rink.edge) / RAMP));
/** A visitor's round takes about 25 s, so someone who enters every 10 s always slots in between two others. */
const WALK = 68, SKATE = 203;

type P = [number, number];
const catmull = (a: P, b: P, c: P, d: P, u: number): P => [0, 1].map((i) => 0.5 * (2 * b[i] + (c[i] - a[i]) * u + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * u * u + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * u ** 3)) as P;

interface Visit { points: P[]; s: number[]; time: number[]; total: number; seconds: number; on: number; off: number }

/** The route of one visit, with arc length and arrival time at each point. */
export function visitRoute(rink: Rink, move: Extract<FigureMove, { kind: 'visit' }>): Visit {
  const ring = (deg: number, r = move.radius): P => [r * Math.cos(deg * rad), r * Math.sin(deg * rad)];
  const last = rink.exit - 20 + 360 * move.laps, first = rink.entry + 20;
  const knots: P[] = [...rink.arrive, ring(rink.entry - 2, rink.edge + 40), ring(rink.entry + 7.5, rink.edge - 60)];
  for (let a = first; a < last - 1; a += 8) knots.push(ring(a));
  knots.push(ring(last), ring(rink.exit - 7.5, rink.edge - 60), ring(rink.exit + 2, rink.edge + 40), ...rink.leave);
  const points: P[] = [];
  for (let i = 0; i < knots.length - 1; i++) for (let j = 0; j < 12; j++) points.push(catmull(knots[Math.max(0, i - 1)], knots[i], knots[i + 1], knots[Math.min(knots.length - 1, i + 2)], j / 12));
  points.push(knots[knots.length - 1]);
  const s = [0];
  for (let i = 1; i < points.length; i++) s.push(s[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const inside = points.map((p) => Math.hypot(...p) < rink.radius), on = s[inside.indexOf(true)], off = s[inside.lastIndexOf(true)];
  const speed = (q: number) => WALK + (SKATE - WALK) * ease((q - on + 20) / 480) * ease((off + 20 - q) / 480);
  const time = [0];
  for (let i = 1; i < s.length; i++) time.push(time[i - 1] + (s[i] - s[i - 1]) / speed((s[i] + s[i - 1]) / 2));
  return { points, s, time, total: s[s.length - 1], seconds: time[time.length - 1], on, off };
}

/** A smooth line through knots, with its length at each point. */
function smoothPath(knots: P[]): { points: P[]; s: number[] } {
  const points: P[] = [];
  for (let i = 0; i < knots.length - 1; i++) for (let j = 0; j < 12; j++) points.push(catmull(knots[Math.max(0, i - 1)], knots[i], knots[i + 1], knots[Math.min(knots.length - 1, i + 2)], j / 12));
  points.push(knots[knots.length - 1]);
  const s = [0];
  for (let i = 1; i < points.length; i++) s.push(s[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  return { points, s };
}

/**
 * The route of a walk. Far away a person covers less ground per second and per step, as in a picture with depth:
 * `steps` is the ground covered in the person's own size, which drives the feet.
 */
export function walkRoute(rink: Rink, move: Extract<FigureMove, { kind: 'walk' }>) {
  const { points, s } = smoothPath(move.path), pace = move.pace ?? WALK, time = [0], steps = [0];
  for (let i = 1; i < s.length; i++) {
    const size = sizeAt(rink, (points[i][1] + points[i - 1][1]) / 2), ds = s[i] - s[i - 1];
    time.push(time[i - 1] + ds / (pace * size));
    steps.push(steps[i - 1] + ds / size);
  }
  return { points, s, time, steps, total: s[s.length - 1], seconds: time[time.length - 1] };
}

/** Returns the figure's track at a phase, or null while it is out of sight. */
export function tracker(rink: Rink, move: FigureMove, loop: number): (phase: number) => Track | null {
  if (move.kind === 'sit') {
    const still: Track = { x: move.x, depth: move.depth, ground: groundAt(rink, move.x, move.depth), yaw: move.yaw * rad, distance: 0, ice: 0, spin: 0, lean: 0 };
    return () => still;
  }
  if (move.kind === 'lap') {
    // progress along the rounds, with pauses for spins
    const n = 1200, done = [0], spins = move.spins;
    const around = (t: number, at: number) => ((t - at) % loop + loop) % loop;
    const spinning = (t: number) => { for (const at of spins?.at ?? []) { const u = around(t, at - 1.5); if (u < spins!.duration + 3) return ease(u / 1.5) * ease((spins!.duration + 3 - u) / 1.5); } return 0; };
    for (let i = 0; i < n; i++) done.push(done[i] + 1 - spinning(((i + 0.5) / n) * loop));
    const circle = TAU * move.radius * move.laps;
    return (phase) => {
      const i = Math.min(n - 1, Math.floor(phase * n)), share = (done[i] + (done[i + 1] - done[i]) * (phase * n - i)) / done[n];
      const a = move.start * rad + TAU * move.laps * share, spin = spinning(phase * loop);
      let turn = 0;
      for (const at of spins?.at ?? []) turn += TAU * spins!.turns * ease(around(phase * loop, at) / spins!.duration) * (around(phase * loop, at) < spins!.duration ? 1 : 0);
      const v = (circle / loop) * (1 - spin);
      return { x: move.radius * Math.cos(a), depth: move.radius * Math.sin(a), ground: 0, yaw: a + Math.PI / 2 + turn, distance: circle * share, ice: 1, spin, lean: Math.atan((v * v) / (981 * move.radius)) };
    };
  }
  if (move.kind === 'walk') {
    const route = walkRoute(rink, move), side = move.side ?? 0, n = route.points.length;
    if (route.seconds > loop) throw new Error(`A walk takes ${route.seconds.toFixed(0)} s, longer than the loop`);
    const find = (list: number[], v: number) => { let lo = 0, hi = list.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (list[mid] <= v) lo = mid; else hi = mid; } return lo; };
    const at = (q: number): P => { q = Math.min(route.total, Math.max(0, q)); const i = find(route.s, q), j = Math.min(n - 1, i + 1), u = (q - route.s[i]) / (route.s[j] - route.s[i] || 1); return [route.points[i][0] + (route.points[j][0] - route.points[i][0]) * u, route.points[i][1] + (route.points[j][1] - route.points[i][1]) * u]; };
    const heading = (q: number) => { const a = at(q - 30), b = at(q + 30); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
    return (phase) => {
      const t = (((phase * loop - move.offset) % loop) + loop) % loop;
      if (t >= route.seconds) return null;
      const i = find(route.time, t), j = Math.min(n - 1, i + 1), u = (t - route.time[i]) / (route.time[j] - route.time[i] || 1);
      const q = route.s[i] + (route.s[j] - route.s[i]) * u, yaw = heading(q), [px, pd] = at(q), x = px + side * Math.sin(yaw), depth = pd - side * Math.cos(yaw);
      return { x, depth, ground: groundAt(rink, x, depth), yaw, distance: route.steps[i] + (route.steps[j] - route.steps[i]) * u, ice: 0, spin: 0, lean: 0 };
    };
  }
  const route = visitRoute(rink, move), side = move.side ?? 0;
  if (route.seconds > loop) throw new Error(`A visit takes ${route.seconds.toFixed(0)} s, longer than the loop`);
  const at = (q: number): P => {
    q = Math.min(route.total, Math.max(0, q));
    let lo = 0, hi = route.s.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (route.s[mid] <= q) lo = mid; else hi = mid; }
    const u = (q - route.s[lo]) / (route.s[hi] - route.s[lo] || 1);
    return [route.points[lo][0] + (route.points[hi][0] - route.points[lo][0]) * u, route.points[lo][1] + (route.points[hi][1] - route.points[lo][1]) * u];
  };
  const heading = (q: number) => { const a = at(q - 30), b = at(q + 30); return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  return (phase) => {
    const t = (((phase * loop - move.offset) % loop) + loop) % loop;
    if (t >= route.seconds) return null;
    let lo = 0, hi = route.time.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (route.time[mid] <= t) lo = mid; else hi = mid; }
    const q = route.s[lo] + (route.s[hi] - route.s[lo]) * ((t - route.time[lo]) / (route.time[hi] - route.time[lo] || 1));
    const yaw = heading(q), [px, pd] = at(q), x = px + side * Math.sin(yaw), depth = pd - side * Math.cos(yaw);
    const ice = ease((q - route.on + 10) / 130) * ease((route.off + 10 - q) / 130);
    const bend = Math.sin(heading(q + 40) - heading(q - 40)) / 80, v = WALK + (SKATE - WALK) * ease((q - route.on + 20) / 480) * ease((route.off + 20 - q) / 480);
    return { x, depth, ground: groundAt(rink, x, depth), yaw, distance: q, ice, spin: 0, lean: Math.atan((v * v * bend) / 981) * ice };
  };
}
