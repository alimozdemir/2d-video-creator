/** Turns a track into a posed body: points in 3D (forward, right, up), then shapes on screen. */
import { footAt } from './gait.ts';
import type { Track } from './figure-path.ts';
import type { Figure, HandHold } from './figure-types.ts';
import type { PeopleName } from '../styles/people.ts';
import { themes, type ThemeName } from '../styles/themes.ts';

export type V3 = [number, number, number];
/** Colors by slot, see `palette` in figure-draw.ts. */
export const C = { coat: 0, legs: 3, skin: 6, hair: 9, skate: 12, accent: 15, trim: 18, blade: 21, hat: 24 } as const;
export const SHAPE = { limb: 0, torso: 1, head: 2, plain: 3, /** A flat ellipse, `ra` wide and `rb` high, for brims. */ disc: 4 } as const;

export interface Shape { type: number; a: V3; b: V3; ra: number; rb: number; color: number; /** Moves the shape nearer in the paint order. */ bias: number; yaw: number; extra: number; /** Sorted by this point instead of its own middle. Keeps a swinging arm on one side of the coat. */ anchor?: V3 }

const TAU = Math.PI * 2;
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const mix3 = (a: V3, b: V3, u: number): V3 => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a: V3) => Math.hypot(...a);

/** Middle joint of a two-bone limb that bends toward `pole`. Pulls the end in when it is out of reach. */
export function joint(root: V3, end: V3, l1: number, l2: number, pole: V3): { mid: V3; end: V3 } {
  let d = sub(end, root), n = len(d);
  const max = (l1 + l2) * 0.998;
  if (n > max) { d = mul(d, max / n); n = max; }
  const dir = mul(d, 1 / n), along = (l1 * l1 + n * n - l2 * l2) / (2 * n), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  let side = sub(pole, mul(dir, dot(pole, dir)));
  side = mul(side, 1 / (len(side) || 1));
  return { mid: add(root, add(mul(dir, along), mul(side, out))), end: add(root, d) };
}

/** One skate through a full stroke: glide on the blade, push out to the side, carry it back in. [u, forward, out, up, toe-out] */
const STROKE: [number, number, number, number, number][] = [[0, 12, 5, 0, 0], [0.24, 5, 5, 0, 0.04], [0.4, -1, 10, 0, 0.25], [0.53, -15, 29, 0, 0.6], [0.63, -25, 29, 6, 0.55], [0.78, -20, 13, 9, 0.25], [0.91, 4, 5, 5, 0.05]];
function stroke(u: number): [number, number, number, number] {
  u -= Math.floor(u);
  const n = STROKE.length, key = (i: number) => { const k = STROKE[((i % n) + n) % n], turns = Math.floor(i / n); return [k[0] + turns, k[1], k[2], k[3], k[4]]; };
  let i = n - 1;
  while (STROKE[i][0] > u) i--;
  const a = key(i - 1), b = key(i), c = key(i + 1), e = key(i + 2), w = c[0] - b[0], x = (u - b[0]) / w;
  return [1, 2, 3, 4].map((q) => {
    const m0 = ((c[q] - a[q]) / (c[0] - a[0])) * w, m1 = ((e[q] - b[q]) / (e[0] - b[0])) * w;
    const v = (2 * x ** 3 - 3 * x * x + 1) * b[q] + (x ** 3 - 2 * x * x + x) * m0 + (3 * x * x - 2 * x ** 3) * c[q] + (x ** 3 - x * x) * m1;
    return q === 3 ? Math.max(0, v) : v;
  }) as [number, number, number, number];
}

const ANKLE = 17;
/** People in boots: the ankle is this high when the sole is on the ground, and one full stride (two steps) is this long, for a 170 cm adult. */
const SOLE = 12, STRIDE = 92;
/** Bones and girths. Painted adults have a real person's proportions, storybook people and all children shorter limbs. */
const storybook = { thigh: 32, shin: 33, upper: 23, fore: 21, hip: 79, top: 42, shoulder: 43, half: 17, scarf: 50.5, nape: 53, leg: [8, 7.2, 6.6], arm: [7, 6.2, 5.9], hand: 5.9, coat: 20.5, chest: 15, wrap: 6.2, boot: 1 };
const painted = { thigh: 36, shin: 36.5, upper: 27.5, fore: 24, hip: 88, top: 45, shoulder: 45, half: 15.6, scarf: 53, nape: 55.5, leg: [7.6, 5.9, 5], arm: [5.9, 5, 4.5], hand: 4.6, coat: 16.6, chest: 14, wrap: 5.2, boot: 0.82 };
const paintedChild = { ...storybook, thigh: 32.5, shin: 33.5, hip: 80, top: 41, shoulder: 41, half: 15, scarf: 48, nape: 50, leg: [7.6, 6.4, 5.8], arm: [6.2, 5.6, 5.2], hand: 5.2, coat: 18.5, chest: 14, wrap: 6, boot: 0.92 };

/** Everything that moves, before it has a body. */
export interface Skeleton {
  B: typeof storybook; child: boolean; sit: boolean; ice: number; spin: number; u: number; breath: number;
  hip: V3; bend: number; twist: number;
  /** A point on the spine, `q` above the hips, moved forward and to the right. */
  at: (q: number, f?: number, side?: number) => V3;
  legs: Record<1 | -1, { top: V3; mid: V3; end: V3; out: number; pitch: number }>;
  arms: Record<1 | -1, { root: V3; mid: V3; end: V3; dir: V3; held: boolean }>;
  /** Where the head is turned to, against the body. */
  glance: number;
  /** How much loose ends trail behind, 0..1. */
  fly: number;
  /** Lean into the curve: everything moves sideways by its height times this. */
  tan: number;
  /** Scale from the 170 cm drawing. */
  k: number;
}

/** Joints in the figure's own axes: forward, right, up, in cm for a 170 cm adult. */
export function skeleton(figure: Figure, track: Track, phase: number, strokeLength: number, people: PeopleName, /** Extra shoulder width under thick jackets. */ broad = 0): Skeleton {
  const { look, move, seed } = figure, child = look.height < 135, real = people === 'painted', B = !real ? storybook : child ? paintedChild : painted;
  const k = look.height / 170, sit = move.kind === 'sit', ice = track.ice, spin = track.spin;
  // skaters who walk on the mat take short, careful steps on their blades; people in boots stride out
  const shod = !!look.shoes, step = shod ? STRIDE : 58, sole = shod ? SOLE : ANKLE;
  const u = track.distance / strokeLength, walk = track.distance / (step * k);
  const breath = Math.sin(TAU * (phase * (14 + (seed % 4)) + seed * 0.13));

  // ---- feet: ankle position plus heading of each foot
  const foot = (side: 1 | -1) => {
    if (sit) { const lift = move.act === 'lace' && side > 0 ? 8 : 0; return { at: [32 + lift * 0.6, side * 10, ANKLE + lift * 0.4] as V3, out: 0.1, pitch: lift ? 0.25 : 0 }; }
    const s = stroke(u + (side > 0 ? 0 : 0.5)), g = footAt(walk + (side > 0 ? 0 : 0.5), step, sole);
    let at = mix3([g.ankle[0], side * 7, g.ankle[1]], [s[0], side * s[1], ANKLE + s[2]], ice), out = s[3] * ice, pitch = g.pitch * (1 - ice) * (shod ? 1 : 0.6) - s[2] * 0.02 * ice;
    if (spin) { at = mix3(at, side > 0 ? [0, 1, ANKLE] : [7, -5, ANKLE + 24], spin); out *= 1 - spin; pitch *= 1 - spin; }
    return { at, out, pitch };
  };
  const feet = { [1]: foot(1), [-1]: foot(-1) } as Record<1 | -1, ReturnType<typeof foot>>;

  // ---- hips and spine
  const crouch = sit ? 0 : ice * (child ? 5 : real ? 9 : 6) * (1 - spin);
  // A walker's hips ride on nearly straight legs: highest over the standing foot, lowest while both feet are down,
  // and they shift a little toward the foot that carries the weight.
  const sway = Math.cos(2 * TAU * (walk - 0.3)), hip: V3 = sit ? [0, 0, 53] : shod
    ? [0, 1.5 * Math.sin(TAU * (walk - 0.05)), B.thigh + B.shin + SOLE - 0.8 + 2 * sway]
    : [-2 * ice, ice * 6 * Math.sin(TAU * (u + 0.02)) * (1 - spin), B.hip - crouch + (1 - ice) * (-3 + sway) + ice * 1.4 * Math.cos(2 * TAU * u)];
  const bend = sit ? (move.act === 'lace' ? 0.78 : 0.06) : mix(0.04, child ? 0.2 : 0.3, ice) * (1 - spin);
  const roll = sit ? 0 : ice * 0.05 * Math.sin(TAU * (u + 0.04)) * (1 - spin);
  const spine: V3 = [Math.sin(bend), Math.sin(roll), Math.cos(bend)], at = (q: number, f = 0, side = 0): V3 => add(add(hip, mul(spine, q)), [f * Math.cos(bend), side, -f * Math.sin(bend)]);
  const twist = sit ? 0 : 0.16 * mix(Math.cos(TAU * walk), Math.sin(TAU * u), ice) * (1 - spin);

  const legs = Object.fromEntries(([1, -1] as const).map((side) => { const f = feet[side], top = add(hip, [shod ? side * 2.5 * Math.cos(TAU * walk) : 0, side * 7.5, -2]), leg = joint(top, f.at, B.thigh, B.shin, [1, side * 0.12, sit ? 0.6 : 0]); return [side, { top, mid: leg.mid, end: leg.end, out: f.out, pitch: f.pitch }]; })) as Skeleton['legs'];
  const fly = sit ? 0 : 0.5 + 0.5 * ice + 0.12 * Math.sin(TAU * (phase * 41 + seed * 0.3));
  const glance = sit ? (move.act === 'lace' ? 0 : 0.6 * Math.sin(TAU * (phase * 2 + seed * 0.17)) ** 3) : 0.55 * Math.sin(TAU * (phase * (2 + (seed % 3)) + seed * 0.21)) ** 3 * (1 - spin);

  // ---- arms
  const arms = 'arms' in move ? move.arms : 'swing', hold: HandHold | undefined = 'hold' in move ? move.hold : undefined;
  const armOf = (side: 1 | -1) => {
    const half = B.half + broad, shoulder = at(B.shoulder - (real ? 5 : 0), side * -half * Math.sin(twist), side * half), beat = mix(Math.sin(TAU * (walk + 0.25)), Math.sin(TAU * u), ice) * side;
    let hand: V3, pole: V3 = [-1, side * 0.6, -0.2];
    if (sit) {
      const tug = Math.sin(TAU * phase * 26) * Math.max(0, Math.sin(TAU * phase * 5));
      hand = move.act === 'lace' ? add(feet[1].at, [4 + tug * 2, side * (4 + Math.abs(tug) * 5), 13 + Math.abs(tug) * 4]) : [23, side * 10, 64];
    } else {
      const swung: V3 = add(shoulder, [mix(-beat * 16, -beat * 24, ice) + 3 + 3 * ice, side * (5 + 7 * ice), (real ? -43 : -35) + Math.abs(beat) * (3 + 6 * ice)]);
      const back: V3 = add(at(8), [-17, side * 3.5, 0]), out: V3 = add(shoulder, [4 + 3 * Math.sin(TAU * u + side), side * 31, -13 + 4 * Math.sin(TAU * (u + side * 0.2))]);
      hand = mix3(swung, arms === 'back' ? back : arms === 'out' ? out : swung, ice);
      if (arms === 'back') pole = [-0.4, side, 0];
      if (spin) { hand = mix3(hand, add(at(37), [15, side * -3, 3]), spin); pole = mix3(pole, [0.1, side, -0.6], spin); }
      if (hold && (hold.side === 'right') === (side > 0)) { hand = [3, (side * hold.gap) / 2 / k, hold.height / k]; pole = [-0.3, 0, -1]; }
    }
    const arm = joint(shoulder, hand, B.upper, B.fore, pole), dir = mul(sub(arm.end, arm.mid), 1 / (len(sub(arm.end, arm.mid)) || 1));
    return { root: shoulder, mid: arm.mid, end: arm.end, dir, held: !!hold && (hold.side === 'right') === side > 0 };
  };
  return { B, child, sit, ice, spin, u, breath, hip, bend, twist, at, legs, arms: { [1]: armOf(1), [-1]: armOf(-1) }, glance, fly, tan: Math.tan(track.lean), k };
}

/** The storybook body: simple shapes in the same axes. Painted people are built in skater-body.ts. */
export function pose(figure: Figure, track: Track, phase: number, strokeLength: number, theme: ThemeName): Shape[] {
  const { look, move } = figure, K = skeleton(figure, track, phase, strokeLength, 'storybook'), { B, child, sit, ice, u, breath, twist, at, glance, fly, k } = K, r = (child ? 20.5 : 16.5) * themes[theme].head, shapes: Shape[] = [];
  // each shape owns its points: neighbors share joints, and the lean below must move every point once
  const put = (type: number, a: V3, b: V3, ra: number, rb: number, color: number, bias = 0, extra = 0, yaw = 0) => shapes.push({ type, a: [...a], b: [...b], ra, rb, color, bias, extra, yaw });

  const lady = !child && look.hair !== 'short', old = theme === '1900s', mid = theme === '1950s', late = theme === '1990s';
  // ---- legs, always painted under the coat. Whoever sits in a long skirt has it over the knees.
  const lap = sit && lady && (old || mid), cloth = lap || (old && lady) ? C.coat : mid && lady ? C.skin : C.legs, wide = lap ? 2.4 : late ? 2.2 : old || mid ? (lady ? -1.6 : 0) : 0;
  for (const side of [1, -1] as const) {
    const leg = K.legs[side], top = leg.top, f = leg;
    const first = shapes.length;
    put(SHAPE.limb, top, leg.mid, B.leg[0] + wide, B.leg[1] + wide, cloth, -26);
    put(SHAPE.limb, leg.mid, add(leg.end, [0, 0, late ? 5 : 9]), B.leg[1] + wide, B.leg[2] + wide, cloth, -25);
    const c = Math.cos(f.out), s = Math.sin(f.out) * side, cp = Math.cos(f.pitch), sp = Math.sin(f.pitch), toe = (q0: number, up: number): V3 => { const q = q0 * cp - up * sp; return add(leg.end, [q * c, q * s, q0 * sp + up * cp]); };
    put(SHAPE.limb, mix3(leg.end, leg.mid, 0.34), toe(-1.5, -3), 7.3 * B.boot, 6.6 * B.boot, C.skate, -24, -4);
    put(SHAPE.limb, toe(-2.5, -5), toe(8.5, -5.6), 5.9, 5.5, C.skate, -23);
    if (!look.shoes) {
      put(SHAPE.plain, toe(-8, -15.6), toe(13, -15.6), 1.15, 1.15, C.blade, -24.6);
      put(SHAPE.plain, toe(-5, -10), toe(-5, -15), 1.1, 1.1, C.blade, -24.5);
      put(SHAPE.plain, toe(8, -10), toe(8, -15), 1.1, 1.1, C.blade, -24.5);
    }
    // one leg is one stack: trousers, blade, boot. Only the two legs change places, when the body turns
    for (const part of shapes.slice(first)) part.anchor = [sit ? 20 : 0, side * 7.5, 40];
  }

  if (lap) put(SHAPE.torso, [33, 0, old ? 15 : 27], [24, 0, 51], old ? 22 : 24, 17, C.coat, -8, 1);

  // ---- coat and scarf
  const flare = late ? 22.5 : mid && lady ? 32 : look.skirt ? 25 : B.coat, low = sit ? -4 : late ? -5 : mid && lady ? -22 : old && !lady ? -22 : look.skirt ? -20 : -12;
  if (old && lady) { // a long bell skirt under a short fitted jacket
    if (!sit) put(SHAPE.torso, at(-43), at(10), 31, 10, C.coat, -0.5, 1, twist * 0.5);
    put(SHAPE.torso, at(-1), at(B.top + breath * 0.3), 17, 14, C.coat, 0.2, 0, twist);
  } else put(SHAPE.torso, at(low), at(B.top + breath * 0.3), flare, late ? B.chest + 3 : B.chest, C.coat, 0, late ? 2 : 0, twist);
  put(SHAPE.limb, at(B.scarf, 2, -6), at(B.scarf, 2, 6), B.wrap, B.wrap, C.accent, 1.5);
  if (!late && !mid) put(SHAPE.limb, at(B.scarf - 1.5, -9, -5), add(at(B.scarf - 1.5, -12, -7), [-13 * fly, -2, -24 + 11 * fly]), 4.6, 4.2, C.accent, 1);
  // the scarf's end and loose hair both hang down the back: one shared depth, hair on top
  const behind: V3 = at(42, -14), nape = shapes.length - 1;

  // ---- head
  const head = add(at(B.nape), [0, 0, r * 0.93]), turned = (f: number, up: number, side = 0): V3 => add(head, [f * Math.cos(glance) - side * Math.sin(glance), f * Math.sin(glance) + side * Math.cos(glance), up]);
  if (lady && old) put(SHAPE.limb, turned(-r * 0.95, r * 0.1), turned(-r * 0.97, r * 0.14), r * 0.42, r * 0.42, C.hair, 2); // a knot
  else if (lady && mid) put(SHAPE.limb, turned(-r * 0.62, -r * 0.5, -5), turned(-r * 0.62, -r * 0.5, 5), r * 0.58, r * 0.58, C.hair, 1.6);
  else if (look.hair === 'long') put(SHAPE.limb, turned(-r * 0.5, -r * 0.35), turned(-r * 0.72 - 4 * ice, -r * 1.75 + 3 * ice), r * 0.66, r * 0.5, C.hair, 1.6);
  if (look.hair === 'braid' && !(lady && (old || mid))) { const tip = turned(-r * 0.95 - 6 * ice, -r * 1.95 + 5 * ice, 2 * Math.sin(TAU * u)); put(SHAPE.limb, turned(-r * 0.75, -r * 0.5), tip, 5.4, 3.8, C.hair, 2); put(SHAPE.plain, tip, add(tip, [-0.6, 0, -2]), 3.4, 3.4, C.accent + 1, 2.2); }
  for (const part of shapes.slice(nape)) part.anchor = behind;
  // before plastic helmets, children wear a knitted cap
  const knit = theme === 'pastel' || child || (late && look.hat === 'beanie'), hat = look.hat === 'helmet' && (old || mid) ? 'bobble' : look.hat;
  put(SHAPE.head, head, head, r, r, C.skin, 2, knit ? { bobble: 0, beanie: 0, helmet: 1, none: 2 }[hat] : 2, glance);
  if (!knit && hat !== 'none') {
    const brim = (wide: number, up: number) => put(SHAPE.disc, turned(0, up), turned(0, up), wide, wide * 0.2, C.hat + 2, 3.2);
    const crown = (up: number, size: number, flat = 0) => put(SHAPE.limb, turned(0, up, -flat), turned(0, up, flat), size, size, C.hat, 3.4);
    if (old && (lady || hat === 'bobble')) { crown(r * 0.86, r * 0.64); brim(lady ? r * 1.7 : r * 1.22, r * 0.66); if (lady) put(SHAPE.limb, turned(-r * 0.1, r * 1.05, r * 0.5), turned(-r * 0.9, r * 1.4, r * 0.9), 3.4, 2, C.trim, 3.6); }
    else if (mid && lady) { put(SHAPE.limb, turned(-r * 0.25, r * 0.78, -r * 0.55), turned(0, r * 0.7, r * 0.7), r * 0.5, r * 0.56, C.accent, 3.4); }
    else { // flat cap, or a baseball cap
      crown(r * 0.7, r * 0.6, r * 0.34);
      put(SHAPE.disc, turned(r * (late ? 1 : 0.86), r * 0.5), turned(r * (late ? 1 : 0.86), r * 0.5), r * 0.66, r * 0.15, C.hat + 2, 3.5);
    }
  }
  if (hat === 'bobble' && knit) put(SHAPE.limb, add(head, [-1.5, 0, r * 1.36]), add(head, [-1.7, 0, r * 1.4]), 6.4, 6.4, C.trim, 3);

  // ---- arms
  const arms = 'arms' in move ? move.arms : 'swing';
  for (const side of [1, -1] as const) {
    const arm = K.arms[side], shoulder = arm.root, dir = arm.dir;
    const first = shapes.length;
    put(SHAPE.limb, shoulder, arm.mid, B.arm[0], B.arm[1], C.coat, 4);
    put(SHAPE.limb, arm.mid, sub(arm.end, mul(dir, 2)), B.arm[1], B.arm[2], C.coat, 4.5, 3.2);
    put(SHAPE.limb, add(arm.end, mul(dir, 3.2)), add(arm.end, mul(dir, 5)), B.hand, B.hand - 0.2, C.accent, 5);
    // hands behind the back stay where they are; every other arm goes with its shoulder
    if (arms !== 'back' || ice < 0.5) for (const part of shapes.slice(first)) part.anchor = at(22, 0, side * 21);
  }

  // lean into the curve: shear, so the blades stay where they are
  const tan = K.tan;
  for (const s of shapes) for (const p of [s.a, s.b]) if (p[2] > 0) p[1] -= p[2] * tan;
  return shapes.map((s) => ({ ...s, a: mul(s.a, k), b: mul(s.b, k), anchor: s.anchor && mul(s.anchor, k), ra: s.ra * k, rb: s.rb * k }));
}
