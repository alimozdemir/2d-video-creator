/**
 * Four-legged walking without sliding feet. Pure maths, no drawing, so tools/validate can test it.
 * Coordinates: asset units, y up, the animal faces +x. Every leg stands on the height of its own toe,
 * because the far legs stand a little farther away and so higher in the picture.
 */
import type { Vec } from './gait.ts';

export type Species = 'horse' | 'dog';
export type Pace4 = 'walk' | 'trot';
export type LegName = 'hindL' | 'foreL' | 'hindR' | 'foreR';
export const legNames: readonly LegName[] = ['hindL', 'foreL', 'hindR', 'foreR'];

/**
 * A leg as drawn: shoulder, elbow, wrist, foot joint, toe for a front leg, hip, knee, hock, foot joint, toe for a hind leg.
 * A front leg folds its wrist forward and its elbow back. A hind leg folds its knee forward and its hock back.
 */
export interface Leg4 { joints: readonly [Vec, Vec, Vec, Vec, Vec]; hind: boolean }
export interface Leg4Pose { /** Turns against the drawn pose in radians, each inside its parent. */ turns: [number, number, number, number]; /** Where the toe is when it must not slide, or null while the foot is in the air. */ planted: Vec | null; /** How far the leg is stretched, 1 = straight. */ stretch: number }
/** The trunk moves as one piece: up by `rise`, forward by `go`, and turned by `pitch` around `pivot`. */
export interface Trunk { go: number; rise: number; pitch: number; pivot: Vec }

/** When each foot lands, in strides. Walking: left hind, left front, right hind, right front. Trotting: diagonal pairs. */
export const footfall: Record<Pace4, Record<LegName, number>> = {
  walk: { hindL: 0, foreL: 0.25, hindR: 0.5, foreR: 0.75 },
  trot: { hindL: 0, foreR: 0, hindR: 0.5, foreL: 0.5 },
};

interface Style { /** Share of a stride on the ground. */ duty: number; /** How high the foot comes, and how far the wrist or hock folds in the air (radians). */ lift: number; fold: number; /** How far the hock opens to push off. */ push: number; /** Heel raised before the toe leaves, and foot hanging back in the air. */ roll: number; hang: number }
/** lift is a share of the leg's length. */
const styles: Record<Species, Record<Pace4, { fore: Style; hind: Style }>> = {
  horse: {
    walk: { fore: { duty: 0.63, lift: 0.1, fold: 0.95, push: 0, roll: 0.7, hang: 0.75 }, hind: { duty: 0.63, lift: 0.085, fold: 0.42, push: 0.1, roll: 0.75, hang: 0.4 } },
    trot: { fore: { duty: 0.5, lift: 0.15, fold: 1.25, push: 0, roll: 0.7, hang: 0.8 }, hind: { duty: 0.5, lift: 0.13, fold: 0.6, push: 0.12, roll: 0.75, hang: 0.5 } },
  },
  dog: {
    walk: { fore: { duty: 0.62, lift: 0.12, fold: 0.95, push: 0, roll: 0.75, hang: 0.9 }, hind: { duty: 0.62, lift: 0.1, fold: 0.45, push: 0.14, roll: 0.8, hang: 0.4 } },
    trot: { fore: { duty: 0.53, lift: 0.16, fold: 1.2, push: 0, roll: 0.8, hang: 0.9 }, hind: { duty: 0.53, lift: 0.14, fold: 0.6, push: 0.18, roll: 0.85, hang: 0.5 } },
  },
};

const TAU = Math.PI * 2;
const smooth = (x: number) => { const u = Math.min(1, Math.max(0, x)); return u * u * u * (u * (u * 6 - 15) + 10); };
const turn = ([x, y]: Vec, a: number): Vec => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]];
const plus = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1]];
const length = (v: Vec) => Math.hypot(v[0], v[1]);
const angle = (v: Vec) => Math.atan2(v[1], v[0]);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const onTrunk = (p: Vec, t: Trunk): Vec => plus(plus(t.pivot, turn(minus(p, t.pivot), t.pitch)), [t.go, t.rise]);
const still: Trunk = { go: 0, rise: 0, pitch: 0, pivot: [0, 0] };

/** Length from shoulder or hip to the ground, the measure for everything else. */
export const legLength = ({ joints: j }: Leg4) => j[0][1] - j[4][1];

/** Bends the leg so that its foot joint reaches `foot` while the foot is turned by `pitch` and the wrist or hock is folded by `fold`. */
function solve({ joints: [root, mid, low, joint], hind }: Leg4, trunk: Trunk, foot: Vec, pitch: number, fold: number): Omit<Leg4Pose, 'planted'> {
  const top = onTrunk(root, trunk), upper = minus(mid, root), bend = hind ? fold : -fold;
  // the two lower bones count as one, whose shape follows from the fold
  const lower = plus(minus(low, mid), turn(minus(joint, low), bend)), la = length(upper), lb = length(lower), to = minus(foot, top), d = length(to), reach = Math.min(d, (la + lb) * 0.9999);
  const open = Math.acos(Math.min(1, Math.max(-1, (la * la + reach * reach - lb * lb) / (2 * la * reach)))), a = angle(to) + (hind ? open : -open);
  const middle = plus(top, [la * Math.cos(a), la * Math.sin(a)]), first = wrap(a - angle(upper)), second = wrap(angle(minus(foot, middle)) - angle(lower) - first);
  return { turns: [first, second, bend, wrap(pitch - first - second - bend)], stretch: d / (la + lb) };
}

/** Where the foot joint is, `u` (0..1) after the foot landed. */
function footAt(u: number, stride: number, leg: Leg4, s: Style): { joint: Vec; pitch: number; fold: number; planted: Vec | null } {
  const { joints: [, , , joint, toe], hind } = leg, heel = minus(joint, toe);
  const ground = (q: number) => {
    const at: Vec = [toe[0] + s.duty * stride * (0.5 - q), toe[1]], pitch = -s.roll * smooth((q - 0.6) / 0.4);
    return { joint: plus(at, turn(heel, pitch)), pitch, fold: -s.push * smooth((q - 0.45) / 0.55), planted: at };
  };
  u -= Math.floor(u);
  if (u < s.duty) return ground(u / s.duty);
  const v = (u - s.duty) / (1 - s.duty), a = ground(1), b = ground(0), m = -stride * (1 - s.duty), v2 = v * v, v3 = v2 * v;
  // cubic whose speed matches the ground at both ends: no jerk when the foot leaves or lands
  const x = (2 * v3 - 3 * v2 + 1) * a.joint[0] + (v3 - 2 * v2 + v) * m + (3 * v2 - 2 * v3) * b.joint[0] + (v3 - v2) * m;
  const k = smooth(v), folded = Math.sin(Math.PI * v ** (hind ? 0.9 : 0.8)) ** 2, hanging = Math.sin(Math.PI * v ** 0.75) ** 2;
  return {
    joint: [x, a.joint[1] + (b.joint[1] - a.joint[1]) * k + s.lift * legLength(leg) * Math.sin(Math.PI * v ** 0.9) ** 2],
    pitch: a.pitch * (1 - k) - s.hang * hanging, fold: a.fold * (1 - smooth(v / 0.6)) + s.fold * folded, planted: null,
  };
}

/** One leg of a walking or trotting animal, `u` strides into the walk. */
export function leg4Pose(u: number, stride: number, name: LegName, leg: Leg4, species: Species, pace: Pace4, trunk: Trunk = still): Leg4Pose {
  const foot = footAt(u - footfall[pace][name], stride, leg, styles[species][pace][leg.hind ? 'hind' : 'fore']);
  return { ...solve(leg, trunk, foot.joint, foot.pitch, foot.fold), planted: foot.planted };
}

/** One leg of a standing animal: the foot stays where it is drawn while the trunk moves, or comes up by `raise` (0..1) and back. A resting leg keeps its toe on the ground. */
export function stand4Pose(leg: Leg4, species: Species, trunk: Trunk, raise = 0, resting = false): Leg4Pose {
  const s = styles[species].walk[leg.hind ? 'hind' : 'fore'], { joints: [, , , joint, toe] } = leg, pitch = -s.roll * 0.9 * raise;
  return { ...solve(leg, trunk, plus(plus(toe, turn(minus(joint, toe), pitch)), [0, resting ? 0 : s.lift * 0.7 * legLength(leg) * raise ** 2]), pitch, s.fold * (resting ? 0.35 : 0.6) * raise ** 2), planted: raise && !resting ? null : toe };
}

export interface Carriage4 { trunk: Trunk; neck: number; head: number; ear: number; tail: number; mane: number }
/** What the rest of the animal does in step with its legs. `leg` is the length of a front leg, `span` the distance from hip to shoulder. */
export function trunkPose(u: number, species: Species, pace: Pace4, leg: number, span: number, pivot: Vec): Carriage4 {
  const twice = (at: number) => Math.cos(2 * TAU * (u - at)), horse = species === 'horse';
  if (pace === 'trot') {
    // springs up between two diagonal pairs
    const rise = leg * (-0.035 - 0.022 * twice(0.265));
    return { trunk: { go: 0, rise, pitch: 0.008 * twice(0.1), pivot }, neck: 0.02 * twice(0.3), head: -0.018 * twice(0.34), ear: 0.11 * twice(0.4), tail: 0.07 * twice(0.36), mane: 0.04 * twice(0.4) };
  }
  // the front is highest over a straight front leg, the back a quarter of a stride later. The horse nods with it
  const high = 0.065, lift = leg * 0.011 * twice(high);
  return {
    trunk: { go: 0, rise: -leg * (horse ? 0.024 : 0.03), pitch: (2 * lift) / span, pivot },
    neck: (horse ? 0.05 : 0.03) * twice(high + 0.05), head: -(horse ? 0.026 : 0.02) * twice(high + 0.08), ear: (horse ? 0.05 : 0.06) * twice(high + 0.16), tail: 0.045 * Math.cos(TAU * (u - 0.1)) + 0.015 * twice(0.2), mane: 0.035 * twice(high + 0.16),
  };
}
