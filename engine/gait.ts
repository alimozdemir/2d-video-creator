/**
 * Walking without sliding feet. Pure maths, no drawing, so tools/validate can test it.
 * Coordinates: asset units, y up, the figure faces +x, the ground is y = 0.
 */
export type Vec = [number, number];

export interface LegShape { hip: Vec; knee: Vec; ankle: Vec }
export interface LegPose { /** Turns relative to the drawn pose, in radians, each inside its parent. */ leg: number; shin: number; foot: number; /** The point that must not slide, or null while the foot is in the air. */ planted: Vec | null; /** How far the leg is stretched, 1 = straight. */ stretch: number }

/** Share of a stride during which a foot is on the ground. */
const DUTY = 0.6;
const HEEL = -0.55, BALL = 0.85; // contact points, from the ankle, in ankle heights
const smooth = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * u * (u * (u * 6 - 15) + 10); };
const turn = ([x, y]: Vec, a: number): Vec => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/** Height change of the whole body. It is lowest when both feet are down, and over the standing foot the knee is nearly straight. */
export function bodyDrop(u: number, legLength: number): number {
  return legLength * (-0.032 + 0.026 * Math.cos(4 * Math.PI * (u - DUTY / 2)));
}

/** One full stride (two steps), in cm of the 170 cm drawing: an unhurried walk. A child's legs are shorter for its size. */
export const STRIDE = 86, CHILD_STRIDE = 76;
/** Whole strides for a walk of `distance` frame units by someone drawn at `scale` and `k` (height / 170). Rounded up, so a stride is never too long. */
export const strides = (distance: number, scale: number, k: number) => Math.max(1, Math.ceil(Math.abs(distance) / (scale * k * (k < 135 / 170 ? CHILD_STRIDE : STRIDE))));

function onGround(s: number, stride: number, h: number): { ankle: Vec; pitch: number; planted: Vec } {
  const x = (DUTY * stride) / 2 - DUTY * stride * s;
  const strike = 0.2 * (1 - smooth(s / 0.3)), off = -0.6 * smooth((s - 0.6) / 0.4);
  const pitch = strike + off, contact = (pitch < 0 ? BALL : HEEL) * h;
  const [ax, ay] = turn([-contact, h], pitch);
  return { ankle: [x + contact + ax, ay], pitch, planted: [x + contact, 0] };
}

/** Where the ankle is, seen from the hip's ground point, `u` (0..1) through one stride. */
export function footAt(u: number, stride: number, h: number): { ankle: Vec; pitch: number; planted: Vec | null } {
  u -= Math.floor(u);
  if (u < DUTY) return onGround(u / DUTY, stride, h);
  const v = (u - DUTY) / (1 - DUTY), a = onGround(1, stride, h), b = onGround(0, stride, h);
  // cubic whose speed matches the ground at both ends: no jerk when the foot leaves or lands
  const m = -stride * (1 - DUTY), v2 = v * v, v3 = v2 * v;
  const x = (2 * v3 - 3 * v2 + 1) * a.ankle[0] + (v3 - 2 * v2 + v) * m + (3 * v2 - 2 * v3) * b.ankle[0] + (v3 - v2) * m;
  const k = smooth(v);
  return { ankle: [x, a.ankle[1] + (b.ankle[1] - a.ankle[1]) * k + h * 0.5 * Math.sin(Math.PI * v) ** 2], pitch: a.pitch + (b.pitch - a.pitch) * k, planted: null };
}

const angle = (a: Vec, b: Vec) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const distance = (a: Vec, b: Vec) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function legPose(u: number, stride: number, { hip, knee, ankle }: LegShape): LegPose {
  const thigh = distance(hip, knee), shin = distance(knee, ankle), foot = footAt(u, stride, ankle[1]);
  const top: Vec = [0, hip[1] + bodyDrop(u, thigh + shin)], d = distance(top, foot.ankle);
  const reach = Math.min(d, (thigh + shin) * 0.9999);
  // the knee always bends forward
  const thighAngle = angle(top, foot.ankle) + Math.acos((thigh * thigh + reach * reach - shin * shin) / (2 * thigh * reach));
  const bent: Vec = [top[0] + thigh * Math.cos(thighAngle), top[1] + thigh * Math.sin(thighAngle)];
  const leg = thighAngle - angle(hip, knee), lower = angle(bent, foot.ankle) - angle(knee, ankle) - leg;
  return { leg, shin: lower, foot: foot.pitch - leg - lower, planted: foot.planted, stretch: d / (thigh + shin) };
}
