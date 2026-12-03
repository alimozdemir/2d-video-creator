/** Tests the walking maths: planted feet must not slide, legs must not overstretch, nothing may jump. */
import { bodyDrop, legPose, type LegShape } from '../../engine/gait.ts';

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
