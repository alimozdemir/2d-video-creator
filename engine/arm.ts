import { Matrix4 } from 'three';
import type { Vec } from './gait.ts';
import { progress, riseAndFall } from './motion.ts';
import type { Motion } from './types.ts';

type Reach = Omit<Extract<Motion, { kind: 'reach' }>, 'elbow' | 'wrist'> & { elbow: Vec; wrist: Vec };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const bone = (a: Vec, b: Vec) => ({ angle: Math.atan2(b[1] - a[1], b[0] - a[0]), length: Math.hypot(b[0] - a[0], b[1] - a[1]) });

/** Turn by `angle` and lengthen by `k` along a bone that was drawn at `rest`. */
const turnAndStretch = (angle: number, rest: number, k: number) => new Matrix4().makeRotationZ(angle + rest).multiply(new Matrix4().makeScale(k, 1, 1)).multiply(new Matrix4().makeRotationZ(-rest));
const unstretch = (rest: number, k: number) => new Matrix4().makeRotationZ(rest).multiply(new Matrix4().makeScale(1 / k, 1, 1)).multiply(new Matrix4().makeRotationZ(-rest));

/**
 * Local matrices for upper arm, forearm and hand. The joint angles are blended, not the points, so the arm
 * swings round like an arm. Small length changes stand in for the arm coming toward the viewer.
 */
export function reachPose(motion: Reach, phase: number, loop: number, shoulder: Vec, elbow: Vec, wrist: Vec): [Matrix4, Matrix4, Matrix4] | null {
  const k = riseAndFall(progress(phase, loop, motion.at, motion.duration), motion.hold ?? 0.4);
  if (!k) return null;
  const upper = bone(shoulder, elbow), lower = bone(elbow, wrist), upper2 = bone(shoulder, motion.elbow), lower2 = bone(motion.elbow, motion.wrist);
  const a = wrap(upper2.angle - upper.angle) * k, b = wrap(wrap(lower2.angle - lower.angle) - wrap(upper2.angle - upper.angle)) * k;
  const su = 1 + (upper2.length / upper.length - 1) * k, sl = 1 + (lower2.length / lower.length - 1) * k;
  const hand = (motion.upright === false ? 0 : -(a + b)) + ((motion.turn ?? 0) * Math.PI / 180) * k;
  return [turnAndStretch(a, upper.angle, su), unstretch(upper.angle, su).multiply(turnAndStretch(b, lower.angle, sl)), unstretch(lower.angle, sl).multiply(new Matrix4().makeRotationZ(hand))];
}
