/** Tests the walking maths: planted feet must not slide, legs must not overstretch, nothing may jump. */
import { bodyDrop, legPose, type LegShape, type Vec } from '../../engine/gait.ts';
import { wheelTurn } from '../../engine/vehicle.ts';
import { leg4Pose, legLength, onTrunk, type Leg4, type LegName, type Pace4, type Species, type Trunk } from '../../engine/quadruped.ts';

/** Returns problems for one walking figure. `stride` is the ground covered by a full left-right cycle. */
export function checkWalk(label: string, shape: LegShape, stride: number): string[] {
  const problems: string[] = [], n = 2000;
  let slip = 0, sink = 0, jump = 0, stretch = 0;
  const leg = shape.hip[1] - shape.ankle[1];
  /** Rebuilds the drawn ankle from the joint angles, as the engine does. */
  const ankleOf = (u: number) => {
    const p = legPose(u, stride, shape);
    const rot = ([x, y]: number[], a: number) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    const thigh = rot([shape.knee[0] - shape.hip[0], shape.knee[1] - shape.hip[1]], p.leg), shin = rot([shape.ankle[0] - shape.knee[0], shape.ankle[1] - shape.knee[1]], p.leg + p.shin);
    return { p, x: shape.hip[0] + thigh[0] + shin[0], y: shape.hip[1] + bodyDrop(u, leg) + thigh[1] + shin[1], pitch: p.leg + p.shin + p.foot };
  };
  let last = ankleOf(0), anchor: { contact: number; world: number } | null = null;
  for (let i = 1; i <= n; i++) {
    const u = i / n, now = ankleOf(u), body = u * stride;
    stretch = Math.max(stretch, now.p.stretch);
    jump = Math.max(jump, Math.hypot(now.x - last.x, now.y - last.y) * n / stride);
    if (now.p.planted) {
      // the contact point as drawn: ankle plus the turned offset to heel or ball
      const h = shape.ankle[1], contact = now.pitch < -1e-6 ? 0.85 * h : -0.55 * h, c = Math.cos(now.pitch), s = Math.sin(now.pitch);
      const wx = body + now.x + contact * c + h * s, wy = now.y + contact * s - h * c;
      if (!anchor || anchor.contact !== contact) anchor = { contact, world: wx };
      slip = Math.max(slip, Math.abs(wx - anchor.world));
      sink = Math.max(sink, Math.abs(wy));
    } else anchor = null;
    last = now;
  }
  if (slip > 0.15) problems.push(`${label}: a planted foot slides ${slip.toFixed(2)} cm`);
  if (sink > 0.15) problems.push(`${label}: a planted foot is ${sink.toFixed(2)} cm off the ground`);
  if (stretch > 0.999) problems.push(`${label}: the leg is overstretched`);
  if (jump > 6) problems.push(`${label}: the foot moves ${jump.toFixed(1)}× faster than the body`);
  return problems;
}

/**
 * Follows one leg of a walking or trotting animal through a stride. The paw is rebuilt from the joint angles, as the engine does,
 * so an error anywhere in the chain shows up as a sliding foot.
 */
export function checkFourLegs(label: string, name: LegName, leg: Leg4, stride: number, species: Species, pace: Pace4, trunkAt: (u: number) => Trunk): string[] {
  const problems: string[] = [], n = 2000, j = leg.joints, ground = j[4][1];
  const rot = ([x, y]: Vec, a: number): Vec => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const drawn = (u: number) => {
    const trunk = trunkAt(u), p = leg4Pose(u, stride, name, leg, species, pace, trunk);
    let at = onTrunk(j[0], trunk), a = 0;
    const joints = p.turns.map((t, i) => { a += t; const bone = rot([j[i + 1][0] - j[i][0], j[i + 1][1] - j[i][1]], a); return (at = [at[0] + bone[0], at[1] + bone[1]]); });
    return { p, joints, toe: joints[3], angles: p.turns };
  };
  let slip = 0, sink = 0, dig = 0, stretch = 0, jump = 0, snap = 0, wrong = 0, last = drawn(0), anchor: number | null = null, down = 0;
  for (let i = 1; i <= n; i++) {
    const u = i / n, now = drawn(u), body = u * stride;
    stretch = Math.max(stretch, now.p.stretch);
    jump = Math.max(jump, (Math.hypot(now.toe[0] - last.toe[0], now.toe[1] - last.toe[1]) * n) / stride);
    snap = Math.max(snap, ...now.angles.map((a, q) => Math.abs(a - last.angles[q]) * n));
    if (now.p.planted) {
      down++;
      anchor ??= body + now.toe[0];
      slip = Math.max(slip, Math.abs(body + now.toe[0] - anchor));
      sink = Math.max(sink, Math.abs(now.toe[1] - ground));
    } else { anchor = null; dig = Math.max(dig, ground - now.toe[1]); }
    // a wrist folds forward and a hock folds back, never the other way
    const [upper, lower] = [1, 2].map((q) => Math.atan2(now.joints[q][1] - now.joints[q - 1][1], now.joints[q][0] - now.joints[q - 1][0])), bend = Math.atan2(Math.sin(lower - upper), Math.cos(lower - upper));
    wrong = Math.max(wrong, leg.hind ? -bend : bend);
    last = now;
  }
  const size = legLength(leg) / 100;
  if (slip > 0.15 * Math.max(0.4, size)) problems.push(`${label}: a planted foot slides ${slip.toFixed(2)} cm`);
  if (sink > 0.15 * Math.max(0.4, size)) problems.push(`${label}: a planted foot is ${sink.toFixed(2)} cm off the ground`);
  if (dig > 0.3 * Math.max(0.4, size)) problems.push(`${label}: the toe goes ${dig.toFixed(2)} cm into the ground while it swings`);
  if (stretch > 0.999) problems.push(`${label}: the leg is overstretched (${stretch.toFixed(3)})`);
  if (jump > 6) problems.push(`${label}: the foot moves ${jump.toFixed(1)}× faster than the body`);
  if (snap > 30) problems.push(`${label}: a joint turns too fast (${snap.toFixed(0)} radians per stride)`);
  if (wrong > 0.16) problems.push(`${label}: the ${leg.hind ? 'hock' : 'wrist'} bends the wrong way by ${wrong.toFixed(2)} radians`);
  if (down < n * (pace === 'walk' ? 0.55 : 0.45)) problems.push(`${label}: the foot is on the ground for too little of the stride`);
  return problems;
}

/** A wheel rolls when the point that touches the ground stands still at that moment. */
export function checkWheel(label: string, hub: Vec, ground: Vec, way: number): string[] {
  const radius = hub[1] - ground[1], n = 4000, step = way / n;
  let slip = 0;
  for (let i = 0; i < n; i += 37) {
    // the rim point at the bottom now, and a moment later
    const a = wheelTurn(i * step, radius), b = wheelTurn(i * step + 0.01, radius);
    slip = Math.max(slip, Math.abs(0.01 + radius * Math.sin(b - a)) / 0.01);
  }
  return [...(slip > 0.001 ? [`${label}: the wheel slides ${(slip * 100).toFixed(1)} % of its way`] : []), ...(Math.abs(ground[0] - hub[0]) > 0.01 || ground[1] < -0.01 ? [`${label}: the wheel does not stand on the ground`] : [])];
}
