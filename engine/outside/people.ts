/**
 * People who get on and off, seen from the camera's side. Every step is planned beforehand: a foot that is down stays where it is, and body,
 * knees and arms follow. Like everything here it depends on the time alone.
 */
import { clamp, hash, mix, smooth, type Timeline } from '../journey/timeline.ts';
import type { JourneyScene, Rgb } from '../journey/types.ts';
import type { Atlas } from './atlas.ts';
import { FRONT } from './lens.ts';
import { HIGH, type Item } from './world.ts';

const FLOOR = 1.15, PACE = 1.22, AISLE = 0.85, STEP = 1.28;
/** Seconds after the arrival the doors are open, and before the departure they begin to close. */
export const OPENS = 4, CLOSES = 7;

interface Leg { t0: number; t1: number; X0: number; Y0: number; X1: number; Y1: number }
interface Walk { who: number; /** Where the train stood, m along the line: inside it they ride along. */ base: number; legs: Leg[]; from: number; until: number; seat?: { X: number; at: number; till: number; face: number } }

/** Metres from the train's nose to the middle of a carriage. */
export const coachAt = (k: number) => 16.6 + 13 + k * 26.55;

/** How long a walk takes that starts and ends standing. */
const time = (d: number) => d / PACE + 0.75;
const gone = (d: number, t: number, T: number) => { const u = clamp(t / T), a = 0.75 / T, f = (x: number) => (x < a ? (x * x) / (2 * a) : x > 1 - a ? 1 - a - ((1 - x) * (1 - x)) / (2 * a) : x - a / 2); return (d * f(u)) / (1 - a); };

export function createPeople(j: JourneyScene, line: Timeline, art: Atlas) {
  const kinds = Object.keys(art).filter((n) => /^p\d+-side$/.test(n)).length, walks: Walk[] = [];
  const doorX = (coach: number, d: number) => FRONT - coachAt(coach) - 13 + art[`coach-${j.consist![coach]}`].doors![d] + 0.475;
  const windowX = (coach: number, w: number) => { const [x, , wide] = art[`coach-${j.consist![coach]}`].windows![w]; return FRONT - coachAt(coach) - 13 + x + wide / 2; };
  const queue = new Map<string, number>();
  const turn = (stop: number, coach: number, door: number, t: number, gap: number) => { const k = `${stop}/${coach}/${door}`, at = Math.max(t, queue.get(k) ?? 0); queue.set(k, at + gap); return at; };
  const chain = (t: number, points: [number, number][], pause: number[] = []): Leg[] => points.slice(1).map(([X1, Y1], i) => { const [X0, Y0] = points[i], t0 = t + (pause[i] ?? 0.12); t = t0 + time(Math.hypot(X1 - X0, Y1 - Y0)); return { t0, t1: t, X0, Y0, X1, Y1 }; });

  const spot = (w: Walk, t: number): [number, number] | null => {
    if (t < w.from || t > w.until || !w.legs.length) return null;
    const g = w.legs.findLast((l) => t >= l.t0) ?? w.legs[0], D = Math.hypot(g.X1 - g.X0, g.Y1 - g.Y0), k = D ? clamp(gone(D, t - g.t0, g.t1 - g.t0) / D) : 0;
    return [mix(g.X0, g.X1, k), mix(g.Y0, g.Y1, k)];
  };
  /** Of the ways somebody could take over the platform, the first on which nobody comes too near to them. */
  const settle = (stop: number, make: (n: number) => Walk) => {
    const s = line.stops[stop], others = walks.filter((w) => w.base === s.x); let best!: Walk, room = -1;
    for (let n = 0; n < 60 && room < 0.62; n++) {
      const w = make(n); let near = 9;
      for (let t = Math.max(s.arrive, 0); t < s.depart + 70 && near > room; t += 0.15) { const p = spot(w, t); if (!p || p[1] > -1.75) continue; for (const o of others) { const q = spot(o, t); if (q && q[1] < -1.75) near = Math.min(near, Math.hypot(p[0] - q[0], p[1] - q[1])); } }
      if (near > room) { room = near; best = w; }
    }
    walks.push(best);
  };
  // with stories, whoever rides along unseen stands behind the end of the carriage, where there is no window
  const rounds = j.stories?.find((q) => q.kind === 'rounds'), gather = j.stories?.find((q) => q.kind === 'gather'), away = rounds ? 1.0 : -2;
  // the conductor steps out at every stop and is the last to get in again
  const own = kinds - 1, k = 1, dx = doorX(k, 1);
  line.stops.forEach((s, i) => {
    turn(i, k, 1, s.arrive + OPENS - 0.6, 3.2);
    const X = s.x + dx + 1.9, first = i === 0, last = i === line.stops.length - 1, legs: Leg[] = [];
    if (!first) legs.push(...chain(s.arrive + OPENS - 0.6, [[s.x + dx + away, AISLE], [s.x + dx, AISLE], [s.x + dx, -2.65], [X, -2.65]]));
    if (!last) legs.push(...chain(s.depart - CLOSES - 5.6, [[X, -2.65], [s.x + dx, -2.65], [s.x + dx, AISLE], [s.x + dx + away, AISLE]]));
    walks.push({ who: own, base: s.x, legs, from: first ? -1e9 : legs[0].t0, until: last ? 1e9 : legs.at(-1)!.t1 });
  });

  const trips = j.trips.map((p, i) => ({ ...p, i, who: Number(p.who.replace(/\D/g, '')) % kinds }));
  // those who leave go first, then the others get on
  for (const p of trips) {
    const k = p.coach!, windows = art[`coach-${j.consist![k]}`].windows!, w = windows[(p.window ?? 0) % windows.length], r = (n: number) => hash(p.i, 501, n), left = FRONT - coachAt(k) - 13, seat = left + w[0] + w[2] / 2;
    const door = (X: number) => (Math.abs(doorX(k, 0) - X) < Math.abs(doorX(k, 1) - X) ? 0 : 1), sits = j.consist![k] !== 'sleep';
    const a = line.stops[p.on], b = line.stops[p.off], x0 = a.x, x1 = b.x, inDoor = p.from ? (p.from < 0 ? 0 : 1) : door(seat), outDoor = p.to ? (p.to < 0 ? 0 : 1) : door(seat), dOn = doorX(k, inDoor), dOff = doorX(k, outDoor), face = r(1) < 0.5 ? -1 : 1;
    const away = sits ? AISLE : 3.4;
    // getting off
    const outAt = turn(p.off, k, outDoor, b.arrive + OPENS + 1 + 3 * r(2), 2.6), up = Math.abs(dOff - seat), leave = outAt - time(up) - 0.3 - (sits ? 0 : 2.6);
    let off!: Leg[];
    settle(p.off, (n) => { const lane = -3.3 - 1.6 * hash(p.i, 503, n), to = (r(4) < 0.5 ? -1 : 1) * (n % 5 > 2 ? -1 : 1); off = chain(leave + 0.4 * Math.floor(n / 6), [...(sits ? [] : [[x1 + seat, away] as [number, number]]), [x1 + seat, AISLE], [x1 + dOff, AISLE], [x1 + dOff, lane], [x1 + dOff + to * (150 + 20 * r(5)), lane]]); return { who: p.who, base: x1, legs: off, from: off[0].t0 - 0.01, until: off.at(-1)!.t1 }; });
    off = walks.at(-1)!.legs;
    // getting on
    const room = a.depart - a.arrive, goAt = turn(p.on, k, inDoor, a.arrive + (p.on ? OPENS + 6 + 5 * r(8) + (queue.get(`${p.on}/${k}/${inDoor}`) ? 1.5 : 0) : 14 + (room - 60) * r(8)), 3.0), late = p.on === 0 && r(9) < 0.7;
    settle(p.on, (n) => {
      const q = (m: number) => hash(p.i, 505, m, n), side = q(1) < 0.5 ? -1 : 1, waitLane = -3.3 - 1.7 * q(2), wait = x0 + dOn + side * (1.2 + (3.5 + n * 0.12) * q(3)), start: [number, number][] = late ? [[x0 + dOn + side * (24 + 22 * q(4)), waitLane]] : [[wait, waitLane]];
      const on = chain(goAt + 0.4 * Math.floor(n / 6) - time(Math.abs(start[0][0] - x0 - dOn)), [...start, [x0 + dOn, waitLane], [x0 + dOn, AISLE], [x0 + seat, AISLE], ...(sits ? [] : [[x0 + seat, away] as [number, number]])]);
      return { who: p.who, base: x0, legs: on, from: -1e9, until: on.at(-1)!.t1, seat: sits ? { X: seat, at: on.at(-1)!.t1, till: off[0].t0 - 0.01, face } : undefined };
    });
  }
  // ---- what happens in the seats while the train runs: walks with the train's own places (base 0)
  const MIDDLE = 1.15, seated = (coach: number, t: number) => walks.filter((w) => w.seat && w.seat.at < t && w.seat.till > t).map((w) => w.seat!.X).filter((X) => X > doorX(coach, 0) && X < doorX(coach, 1)).concat((j.stories ?? []).flatMap((s) => (s.kind === 'reader' && s.coach === coach ? [windowX(coach, s.window)] : [])));
  if (rounds) line.stops.slice(0, -1).forEach((s, i) => {
    const from = s.depart + 20, until = line.stops[i + 1].arrive - 14, home = dx + away, night = line.time(rounds.night[0]) < from && from < line.time(rounds.night[1]);
    /** Through a carriage and back; on the way out they stop at everybody who sits there. */
    const through = (coach: number, end: number) => { const dir = Math.sign(end - home), at = night ? [] : seated(coach, from).map((X) => X - 0.5 * dir).sort((a, b) => dir * (a - b)); return { points: [...at, end, home].map((X) => [X, MIDDLE] as [number, number]), pause: at.length ? [0.12, ...at.map((_, n) => 2.6 + 2.2 * hash(i, coach, n, 511)), 6] : [0.12, 5] }; };
    const a = through(k, doorX(k, 0) - 1), b = through(k - 1, doorX(k - 1, 1) + 1), legs = chain(from, [[home, MIDDLE], ...a.points], a.pause); let t = legs.at(-1)!.t1;
    const more = chain(t + 4, [[home, MIDDLE], ...b.points], b.pause); if (more.at(-1)!.t1 < until) { legs.push(...more); t = more.at(-1)!.t1; } if (t < until) walks.push({ who: own, base: 0, legs, from, until: t });
  });
  const T0 = gather ? line.time(gather.from) : 1e9, T1 = gather ? line.time(gather.to) : 1e9;
  if (gather) for (const coach of [0, 1, 2]) {
    const windows = art[`coach-${j.consist![coach]}`].windows!, taken = seated(coach, T0), free = windows.map((_, w) => ({ X: windowX(coach, w), w })).filter(({ X, w }) => taken.every((x) => Math.abs(x - X) > 0.9) && hash(coach, w, 521) < 0.86);
    for (const left of [true, false]) {
      const edge = left ? doorX(coach, 0) - 1 : doorX(coach, 1) + 1, mine = free.filter(({ X }) => (Math.abs(X - doorX(coach, 0)) < Math.abs(X - doorX(coach, 1))) === left).sort((a, b) => Math.abs(b.X - edge) - Math.abs(a.X - edge));
      // who goes farthest goes first, and comes back last
      mine.forEach(({ X, w }, n) => { const r = (m: number) => hash(coach, w, 523, m), x = X + 0.36 * (r(1) - 0.5), at = T0 + 3 + 3.6 * n + 1.4 * r(2), back = T1 + 3.6 * (mine.length - n) + 1.4 * r(3), come = chain(at, [[edge, MIDDLE], [x, MIDDLE], [x, 0.35]]), go = chain(back, [[x, 0.35], [x, MIDDLE], [edge, MIDDLE]]); walks.push({ who: Math.floor(r(4) * (kinds - 1.001)), base: 0, legs: [...come, ...go], from: at, until: go.at(-1)!.t1 }); });
    }
  }
  /** How far somebody in a seat has turned to the window: only while the others stand there too. */
  const turned = (who: number, X: number, t: number) => { const r = hash(Math.round(X * 10), who, 527); return t > T0 + 2 + 16 * r && t < T1 + 4 + 12 * r; };

  /** One foot along a walk of D metres: where it is, and how high. The steps are planned so that both feet are together at both ends. */
  function foot(i: number, d: number, D: number): [number, number] {
    const n = Math.max(1, Math.round((2 * D) / STEP)), L = (2 * D) / n;
    // foot i comes down at half steps j = i, i+2, ...
    let at = 0;
    for (let q = i ? 1 : 2; q <= n + 1; q += 2) {
      const land = Math.min(D, (q * L) / 2), t0 = Math.max(0, (q - 2) * (L / 2) + 0.3 * L), t1 = Math.min(D, (q * L) / 2 - 0.3 * L > 0 ? (q * L) / 2 - 0.3 * L : 0.2 * L);
      if (land - at < 1e-6) break;
      if (d <= t0) return [at, 0];
      if (d < t1) { const u = (d - t0) / (t1 - t0); return [mix(at, land, u * u * (3 - 2 * u)), 0.10 * Math.sin(Math.PI * u) * clamp((land - at) / 0.6)]; }
      at = land;
    }
    return [at, 0];
  }

  type Light = (X: number, Y: number) => Rgb;
  /** The parts of one person, painted from the far arm to the near one. */
  function draw(out: Item[], who: number, X: number, Y: number, up: number, view: 'side' | 'front' | 'back', face: number, feet: [number, number][], stride: number, light: Light, own: number, sitting = 0, reach?: number) {
    const n = `p${who}`, tall = art[`${n}-side`].tall! / 1.76, carry = art[`${n}-side`].carry, tint = light(X, Y), dark = tint.map((c) => c * 0.72) as Rgb;
    const part = (name: string, x: number, h: number, dy: number, at: [number, number], turn: number, t: Rgb, k = 1): void => { const s = art[`${n}-${name}`]; out.push({ X: x, Y: Y + dy, up: h, w: s.wide, h: s.high * k, s, kind: 8, flip: view === 'side' && face < 0, tint: t, at: view === 'side' && face < 0 ? [1 - at[0], at[1]] : at, turn: turn * face, own }); };
    const thigh = 0.44 * tall, hipDown = Math.max(...feet.map(([a, l]) => a * a * 0.45 - l * 0.15)), hip = 0.865 * tall - hipDown * 0.42 - sitting * 0.43 * tall;
    if (view === 'side') {
      const leg = (i: number, t: Rgb, dy: number) => {
        if (sitting > 0.5) return;
        const [a, l] = feet[i], y = l - hip, d = Math.min(Math.hypot(a, y), 2 * thigh - 1e-3), to = Math.atan2(a, -y), knee = Math.acos(clamp(d / (2 * thigh), -1, 1));
        const A = to + knee, B = to - knee, kx = Math.sin(A) * thigh, ky = -Math.cos(A) * thigh, S = art[`${n}-shin`], T = art[`${n}-thigh`];
        part('shin', X + face * kx, up + hip + ky, dy + 0.002, [0.16 / S.wide, 0.05 / S.high], B + (l > 0 ? 0 : 0), t); part('thigh', X, up + hip, dy + 0.001, [0.5, 0.08 / T.high], A, t);
      };
      const swing = 0.42 * stride, arm = art[`${n}-arm`], shoulder: [number, number] = [0.5, (arm.high - 0.60 * tall) / arm.high];
      part('arm', X + face * 0.01, up + hip + 0.52 * tall, 0.03, shoulder, carry === 'case' ? 0.1 : swing + 0.05, dark);
      leg(1, dark, 0.02); leg(0, tint, 0.01);
      // the case rolls behind, a bag hangs from the hand
      const b = art[`${n}-bag`];
      if (b && !sitting) { if (carry === 'case') { const LEAN = 0.48, high = (0.865 * tall + 0.52 * tall - Math.cos(0.42) * 0.55 * tall) / Math.cos(LEAN), hand = X - face * Math.sin(0.42) * 0.55 * tall; out.push({ X: hand - face * high * Math.sin(LEAN), Y: Y + 0.012, up: up + 0.02, w: b.wide, h: high, s: b, kind: 8, flip: face > 0, tint, at: [face > 0 ? 0.806 : 0.194, 1], turn: -face * LEAN, own }); } }
      part('side', X, up + hip - 0.88 * tall, 0, [0.5, 1], 0, tint);
      const a = reach ?? (carry === 'case' ? -0.42 : -swing + 0.05);
      if (b && !sitting && carry === 'hand') { const hx = X + face * Math.sin(a) * 0.56 * tall, hy = up + hip + 0.52 * tall - Math.cos(a) * 0.56 * tall; out.push({ X: hx, Y: Y - 0.004, up: hy - 0.40, w: b.wide, h: b.high, s: b, kind: 8, flip: face < 0, tint, at: [0.5, 1], turn: 0, own }); }
      part('arm', X, up + hip + 0.52 * tall, -0.01, shoulder, sitting ? 0.5 : a, tint);
    } else {
      const dir = view === 'back' ? 1 : -1, s = art[`${n}-leg`];
      [1, 0].forEach((i) => { const side = (i ? -1 : 1) * 0.085 * tall * dir, [a, l] = feet[i], q = Y + a * dir, long = hip - l; out.push({ X: X + side, Y: Y + 0.01 + (a * dir > 0 ? 0.004 : 0), up: up + hip + 0.06, w: s.wide, h: (long + 0.06 + 0.06), s, kind: 8, tint: a * dir > 0.02 ? dark : tint, at: [0.5, 0], own, phase: q }); });
      const b = art[`${n}-bag`];
      if (b && carry === 'case') out.push({ X: X - 0.36, Y: Y + (view === 'back' ? -0.02 : 0.02), up, w: b.wide * 0.8, h: b.high, s: b, kind: 8, tint, at: [0.5, 1], own });
      part(view, X, up + hip - 0.88 * tall, 0, [0.5, 1], 0.02 * stride, tint);
      if (b && carry === 'hand') out.push({ X: X + 0.27, Y: Y - 0.01, up: up + hip - 0.44 * tall, w: b.wide * 0.8, h: b.high, s: b, kind: 8, tint, at: [0.5, 1], own });
    }
  }

  const level = (Y: number) => mix(HIGH, FLOOR, smooth(-1.75, -1.15, Y));
  /** Tall people bend a little to look out: the windows end at 2.8 m. */
  const stoop = (who: number, Y: number) => Math.max(0, FLOOR + art[`p${who}-side`].tall! - mix(2.60, 2.72, smooth(0.4, 1.0, Y)));
  walks.sort((a, b) => a.from - b.from);
  return {
    trips, walks,
    /** Somebody who stands anywhere, seen from the side, with one arm at an angle (0 hangs, pi / 2 points ahead). Returns where the hand is: m ahead of them, m up. */
    figure(out: Item[], who: number, X: number, Y: number, up: number, face: number, arm: number, tint: Rgb): [number, number] { draw(out, who, X, Y, up, 'side', face, [[0.05, 0], [-0.05, 0]], 0, () => tint, 0, 0, arm); const tall = art[`p${who}-side`].tall! / 1.76; return [face * Math.sin(arm) * 0.56 * tall, up + (0.865 + 0.52) * tall - Math.cos(arm) * 0.56 * tall]; },
    /** Whether the doors stand open, 0..1. */
    door(t: number) { let v = 0; for (const [i, s] of line.stops.entries()) v = Math.max(v, (i ? smooth(s.arrive + OPENS - 2.2, s.arrive + OPENS - 0.6, t) : t < s.depart ? 1 : 0) * (i === line.stops.length - 1 ? 1 : 1 - smooth(s.depart - CLOSES + 1, s.depart - CLOSES + 2.6, t))); return v; },
    put(out: Item[], t: number, X: number, reach: number, s: number, v: number, light: Light) {
      for (const w of walks) {
        // in a chair at the window
        if (w.seat && t >= w.seat.at && t < w.seat.till) {
          const x = s + w.seat.X; if (Math.abs(x - X) > reach) continue;
          const down = smooth(w.seat.at + 0.3, w.seat.at + 1.3, t) * (1 - smooth(w.seat.till - 1.4, w.seat.till - 0.4, t));
          draw(out, w.who, x, AISLE, FLOOR, turned(w.who, w.seat.X, t) ? 'front' : 'side', w.seat.face, [[0, 0], [0, 0]], 0.05 * Math.sin(t / 3 + w.who), light, v, down); continue;
        }
        if (t < w.from || t > w.until || !w.legs.length || t < w.legs[0].t0 - 1200) continue;
        let g = w.legs.findLast((l) => t >= l.t0) ?? w.legs[0];
        const far = Math.hypot(g.X1 - g.X0, g.Y1 - g.Y0), d = gone(far, t - g.t0, g.t1 - g.t0), k = far ? clamp(d / far) : 0, y = mix(g.Y0, g.Y1, k), aboard = y > -1, x = mix(g.X0, g.X1, k) + (aboard ? s - w.base : 0);
        if (Math.abs(x - X) > reach) continue;
        // waiting for the train they look at it; the conductor looks along it
        const standing = t < g.t0 || t > g.t1 + 0.4, along = Math.abs(g.X1 - g.X0) > Math.abs(g.Y1 - g.Y0), inside = w.base === 0 && !w.seat && y > 0, conductor = w.who === own && standing && !inside;
        if (y < -1.8) for (const w of [1.0, 0.55]) out.push({ X: x, Y: y + 0.05, up: HIGH, at: [0.5, 0.5], w, h: w * 0.17, kind: 3, tint: [0.05, 0.06, 0.12], alpha: 0.42 });
        const view = conductor ? 'front' : standing && t < g.t0 && g === w.legs[0] ? 'back' : along ? 'side' : g.Y1 > g.Y0 ? 'back' : 'front';
        const feet = [0, 1].map((i) => { const [a, l] = foot(i, d, far); return [a - d, l] as [number, number]; }), stride = clamp((feet[0][0] - feet[1][0]) / 0.7, -1, 1);
        draw(out, w.who, x, y, level(y) - (inside ? stoop(w.who, y) : 0), view, along ? Math.sign(g.X1 - g.X0) || 1 : 1, standing ? [[0, 0], [0, 0]] : feet, standing ? 0 : stride, light, aboard ? v : 0);
      }
    },
    /** Everybody who is about at a moment, with the places of their feet: for the check. The train is taken to stand where they use it. */
    about(t: number) {
      return walks.flatMap((w, i) => {
        if (!w.legs.length || t < w.legs[0].t0 - 60 || t > w.until) return [];
        const g = w.legs.findLast((l) => t >= l.t0) ?? w.legs[0], D = Math.hypot(g.X1 - g.X0, g.Y1 - g.Y0), d = gone(D, t - g.t0, g.t1 - g.t0), k = D ? clamp(d / D) : 0;
        return [{ id: i, leg: g.t0, X: mix(g.X0, g.X1, k), Y: mix(g.Y0, g.Y1, k), feet: [0, 1].map((q) => foot(q, d, D)), door: Math.abs(g.X1 - g.X0) < 0.01 && Math.min(g.Y0, g.Y1) < -1.75 && Math.max(g.Y0, g.Y1) > -1.75 && t > g.t0 && t < g.t1 }];
      });
    },
  };
}
