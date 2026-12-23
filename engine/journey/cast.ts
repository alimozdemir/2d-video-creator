/**
 * Who is where: every passenger gets on once and off once, by the list `trips` of the journey. From that list come their whole ways:
 * waiting on the platform, through the door, along the carriage to a seat, the hours in it, and out again. A pure function of time.
 *
 * Feet are planned first and bodies follow them: a walk is a whole number of steps, and a foot that carries weight stays where it is.
 */
import { across, WALL } from './lens.ts';
import { CLOSES, OPENS, SWINGS } from './door.ts';
import { clamp, hash, mix, noise, smoother, type Timeline } from './timeline.ts';
import type { JourneyScene, Trip } from './types.ts';

export type View = 'side' | 'q' | 'front' | 'back';
export interface Foot { /** m ahead of the body along the way walked. */ ahead: number; /** m to the other side of the way looked: away from us in the side view. */ off: number; lift: number; /** rad, heel up is positive. */ pitch: number }
export interface Actor {
  who: string;
  /** In the carriage, or on the platform of a stop. */
  aboard: boolean; stop: number;
  /** m from the middle of the picture, to the left; from the stop's middle on a platform. */
  dx: number; z: number;
  view: View;
  /** 1 faces right, -1 left. */
  face: 1 | -1;
  walking: boolean;
  feet: [Foot, Foot];
  /** Steps done, for arms, hips and shoulders. */
  gait: number;
  /** 0 stands .. 1 sits; `seat` once they have sat down for good. */
  sit: number; seat?: number;
  pose?: { name: Pose; before: Pose; fade: number; since: number };
  /** Seconds, for breathing and small shifts of weight. */
  own: number;
  bag: 'hand' | 'floor';
}
export type Pose = 'awake' | 'busy' | 'asleep';

const STEP = 0.66, PACE = 1.72;
/** Where one walks in the carriage, and through the door. */
export const AISLE = 3.47, DOOR = -1.72, GONE = 3.35;
/** The chairs: where the hips are, m to the left of the middle, and which way one looks. */
export const SEATS = [130, 576, 806, 1267].map((x, i) => ({ dx: across(x, 4.06), face: (i % 2 ? -1 : 1) as 1 | -1 }));
export const SEATZ = 4.06;
const REST: [Foot, Foot] = [{ ahead: 0.05, off: 0, lift: 0, pitch: 0 }, { ahead: -0.05, off: 0, lift: 0, pitch: 0 }];

interface Act { from: number; long: number; kind: 'stand' | 'walk' | 'sit' | 'seated' | 'rise'; x0: number; z0: number; x1: number; z1: number; view: View; face: 1 | -1; steps: number }

/** One way, written forwards from any start time. */
class Way {
  acts: Act[] = [];
  t: number; x: number; z: number; view: View; face: 1 | -1;
  /** The moment they step over the sill. */
  door = 0;
  constructor(t: number, x: number, z: number, view: View, face: 1 | -1) { this.t = t; this.x = x; this.z = z; this.view = view; this.face = face; }
  private add(kind: Act['kind'], long: number, x1 = this.x, z1 = this.z, steps = 0) { this.acts.push({ from: this.t, long, kind, x0: this.x, z0: this.z, x1, z1, view: this.view, face: this.face, steps }); this.t += long; this.x = x1; this.z = z1; return this; }
  stand(long: number) { return long > 0 ? this.add('stand', long) : this; }
  /** Turning is quick: a three-quarter view lies between the side and the front. */
  turn(view: View, face: 1 | -1 = this.face) {
    if (view === this.view && face === this.face) return this;
    if (view !== 'back' && this.view !== 'back') { this.face = view === 'side' ? face : this.face; this.view = this.view === 'side' && view === 'side' ? 'front' : 'q'; this.add('stand', 0.17); }
    this.view = view; this.face = face;
    return this.add('stand', 0.12);
  }
  walk(x: number, z: number, view?: View, pace = PACE) {
    const along = x - this.x, away = z - this.z, D = Math.hypot(along, away);
    if (D < 0.05) return this;
    const side = Math.abs(along) > Math.abs(away);
    if (view === undefined) { if (side) this.turn('side', along < 0 ? 1 : -1); else this.turn(away < 0 ? 'front' : 'back'); }
    const steps = Math.max(1, Math.round(D / STEP)), long = (steps + 2) / pace, t0 = this.t;
    if ((this.z - WALL) * (z - WALL) < 0) this.door = t0 + long * (0.08 + 0.84 * ((WALL - this.z) / away));
    return this.add('walk', long, x, z, steps);
  }
  sit(seat: number) { const s = SEATS[seat]; this.add('sit', 1.75, s.dx, SEATZ); return this; }
  seated(long: number) { return this.add('seated', long); }
  rise(x: number) { this.add('rise', 1.7, x, SEATZ - 0.06); return this; }
  shift(by: number) { for (const a of this.acts) a.from += by; this.t += by; this.door += by; return this; }
}

/** The body's place on a walk of `m` steps after `q` of its m + 2 beats: it speeds up over the first two and slows over the last two. */
const body = (q: number, m: number) => (m < 2 ? m * smoother(q / (m + 2)) : q <= 0 ? 0 : q < 2 ? (q * q) / 4 : q <= m ? q - 1 : q < m + 2 ? m - ((m + 2 - q) * (m + 2 - q)) / 4 : m);
/** Where foot 0 or 1 is after q beats, in steps along the way, and how it swings. */
function foot(which: 0 | 1, q: number, m: number): { at: number; swing: number } {
  // swing j lands at j - 1/2 steps after j beats; the last two close beside each other at the end
  const lands = (j: number) => (j <= 0 ? 0 : Math.min(j - 0.5, m));
  let j = Math.ceil(q);
  if ((j % 2 === 0 ? 0 : 1) !== which) j--;
  // j is this foot's last begun or finished swing
  const from = lands(j - 2), to = lands(j), k = clamp((q - (j - 1) - 0.06) / 0.88);
  if (j < 1) return { at: 0, swing: 0 };
  if (j > m + 2) return { at: m, swing: 0 };
  return { at: mix(from, to, k * k * (3 - 2 * k)), swing: k > 0 && k < 1 ? k : 0 };
}

export interface Cast { at(t: number): Actor[]; /** Who sits or stands in the carriage, or beyond it in the train. */ aboard(t: number): string[]; trips: { trip: Trip; on: number; off: number }[] }

export function createCast(j: JourneyScene, line: Timeline): Cast {
  const n = j.stops.length, ways: { trip: Trip | null; who: string; acts: Act[]; from: number; to: number; stop: number; k: number; in: boolean }[] = [];
  const doors: { trip: Trip; on: number; off: number }[] = j.trips.map((trip) => ({ trip, on: 0, off: 0 }));

  for (let i = 0; i < n; i++) {
    const { arrive, depart } = line.stops[i];
    // those who have the longest way from their seat go last
    const offs = j.trips.map((trip, k) => ({ trip, k })).filter((p) => p.trip.off === i).sort((a, b) => (a.trip.seat === undefined ? 0 : 1) - (b.trip.seat === undefined ? 0 : 1) || a.k - b.k);
    const ons = j.trips.map((trip, k) => ({ trip, k })).filter((p) => p.trip.on === i).sort((a, b) => hash(a.k, j.seed, 5) - hash(b.k, j.seed, 5));
    let next = arrive + OPENS + SWINGS + (i === n - 1 ? 3 : 1.6);
    offs.forEach(({ trip, k }, q) => {
      const r = (m: number) => hash(k, i, j.seed, 700 + m), way = new Way(0, GONE, AISLE, 'side', 1);
      if (trip.seat !== undefined) {
        const s = SEATS[trip.seat], up = s.dx - s.face * 0.42;
        way.x = s.dx; way.z = SEATZ; way.face = s.face; way.view = 'side';
        way.rise(up).stand(1.2 + r(1)).walk(up - s.face * 0.05, AISLE, 'side');
        // whoever looks left turns round first
        if (s.face < 0) way.turn('side', 1);
      }
      way.walk(DOOR, AISLE).stand(0.1 + 0.3 * r(2));
      const zp = 6.35 + 0.5 * (q % 2) + 0.25 * r(3), to = trip.to === 1 ? -1 : 1;
      way.walk(DOOR, zp, 'back');
      way.acts[way.acts.length - 1].view = 'back';
      way.view = 'back';
      way.stand(0.15).walk(to > 0 ? 7.2 : -7.5, zp);
      way.shift(next - way.door);
      next += 3.7 + 0.9 * r(4);
      ways.push({ trip, who: trip.who, acts: way.acts, from: way.acts[0].from, to: way.t, stop: i, k, in: false });
      doors[k].off = way.door;
    });
    // the first stop has time: people come one by one; elsewhere they follow as soon as the last one is out
    const slack = i === 0 ? 14 : 4.3;
    let turn = i === 0 ? 26 : next + (offs.length ? 1.8 : 1.2) + 3.2;
    ons.forEach(({ trip, k }, q) => {
      const r = (m: number) => hash(k, i, j.seed, 800 + m), wx = 0.15 + 1.12 * q + 0.35 * r(1), wz = 7.15 + 0.75 * (q % 2) + 0.3 * r(2), side = trip.from === -1 ? 1 : -1;
      const way = new Way(0, wx, wz, 'q', 1), last = turn > depart - CLOSES - 6 ? 0 : 0.2 * r(3);
      const go = (w: Way) => {
        w.walk(DOOR, wz).stand(0.05).walk(DOOR, AISLE).turn('side', -1);
        if (trip.seat === undefined) w.walk(-GONE * -1, AISLE);
        else {
          const s = SEATS[trip.seat], up = s.dx - s.face * 0.42;
          w.walk(up, AISLE).turn('side', s.face).stand(0.35).walk(up - 0.02 * s.face, SEATZ - 0.06, 'side').stand(0.6).sit(trip.seat);
        }
        return w;
      };
      go(way).shift(turn + last - way.door);
      const start = way.acts[0].from, before: Act[] = [];
      // some stand there already, looking out for the train; others come walking along the platform
      const comes = i === 0 ? q > 0 : r(5) < 0.45, there = new Way(0, wx, wz, 'q', 1);
      if (comes) {
        const came = new Way(0, side > 0 ? 7.2 : -7.5, wz, 'side', side > 0 ? 1 : -1);
        came.walk(wx, wz).turn(r(6) < 0.5 ? 'q' : 'front', 1);
        const begin = Math.max(i === 0 ? 1.5 + q * 5 : arrive + 1, Math.min(start - came.t - 1.5, (i === 0 ? 4 + q * 11 : arrive + 2.5) + 2 * r(7)));
        if (begin + came.t < start - 0.2) { came.shift(begin); before.push(...came.acts, { ...came.acts.at(-1)!, kind: 'stand', from: came.t, long: start - came.t, x0: wx, z0: wz, x1: wx, z1: wz, steps: 0 }); }
      }
      if (!before.length) {
        there.t = Math.max(0, arrive - 60); const look = arrive + 2 + 2.5 * r(8);
        there.stand(Math.max(0, Math.min(look, start - 0.3) - there.t)).turn('front');
        there.stand(start - there.t); before.push(...there.acts);
      }
      const acts = [...before, ...way.acts];
      turn += slack + (i === 0 ? 5 * r(9) : 0.8 * r(9));
      ways.push({ trip, who: trip.who, acts, from: acts[0].from, to: way.t, stop: i, k, in: true });
      doors[k].on = way.door;
    });
    // travellers who use the other doors: they only cross our view
    const free = [...new Set(j.trips.map((p) => p.who))].filter((w) => j.trips.every((p) => p.who !== w || p.on > i + 1 || p.off < i - 1));
    for (let q = 0; q < Math.min(j.stops[i].others ?? 0, free.length); q++) {
      const r = (m: number) => hash(q, i, j.seed, 900 + m), who = free.splice(Math.floor(r(0) * free.length * 0.999), 1)[0], z = 8.9 + 0.75 * q, to = r(1) < 0.5 ? 1 : -1;
      const way = new Way((i === 0 ? 6 + q * 21 : arrive + 5 + q * 9) + 5 * r(2), -to * (z * 0.66 + 1), z, 'side', to > 0 ? -1 : 1);
      if (r(3) < 0.35) way.walk(to * (0.6 + 1.6 * r(4)), z).turn('q', 1).stand(6 + 9 * r(5)).turn('side', to > 0 ? -1 : 1);
      way.walk(to * (z * 0.72 + 1), z);
      if (way.t < depart - 1) ways.push({ trip: null, who, acts: way.acts, from: way.acts[0].from, to: way.t, stop: i, k: 500 + i * 10 + q, in: false });
    }
  }
  // the time in the seat joins the two ways
  const seats = j.trips.map((trip, k) => ({ trip, k })).filter((p) => p.trip.seat !== undefined).map(({ trip, k }) => ({ trip, k, from: ways.find((w) => w.k === k && w.in)!.to, to: ways.find((w) => w.k === k && !w.in)!.from }));

  /** What someone in a seat does, by the hour: they look out, read or drink, and sleep through the middle of the night. */
  const poseAt = (k: number, from: number, to: number, t: number) => {
    const list: { at: number; name: Pose }[] = [{ at: from, name: 'awake' }];
    let at = from + 45 + 60 * hash(k, j.seed, 31), name: Pose = 'awake';
    const night = line.time(7.6 + 1.6 * hash(k, j.seed, 32)), dawn = line.time(16.3 + 1.5 * hash(k, j.seed, 33));
    for (let i = 0; at < Math.min(to - 25, t + 1) && i < 200; i++) {
      const r = hash(k, i, j.seed, 34), sleepy = at > night && at < dawn;
      const next: Pose = sleepy ? (name === 'asleep' ? (r < 0.75 ? 'awake' : 'busy') : 'asleep') : name === 'awake' ? 'busy' : 'awake';
      list.push({ at, name: next }); name = next;
      at += next === 'asleep' ? 420 + 700 * hash(k, i, j.seed, 35) : sleepy ? 50 + 80 * hash(k, i, j.seed, 35) : next === 'busy' ? 170 + 260 * hash(k, i, j.seed, 35) : 60 + 130 * hash(k, i, j.seed, 35);
    }
    // awake again in good time before they get up
    if (to - 25 > from && t > to - 25) list.push({ at: to - 25, name: 'awake' });
    let i = list.length - 1;
    while (i > 0 && list[i].at > t) i--;
    return { name: list[i].name, before: list[Math.max(0, i - 1)].name, fade: i ? clamp((t - list[i].at) / 0.45) : 1, since: t - list[i].at };
  };

  function state(w: { who: string; acts: Act[]; k: number; stop: number }, t: number): Actor {
    let i = 0;
    while (i < w.acts.length - 1 && t >= w.acts[i + 1].from) i++;
    const a = w.acts[i], u = clamp((t - a.from) / Math.max(a.long, 1e-6)), own = t + 100 * hash(w.k, 41);
    const base: Actor = { who: w.who, aboard: false, stop: w.stop, dx: a.x1, z: a.z1, view: a.view, face: a.face, walking: false, feet: REST, gait: 0, sit: 0, own, bag: 'hand' };
    if (a.kind === 'walk') {
      const q = u * (a.steps + 2), across = a.view === 'side', way = across ? Math.abs(a.x1 - a.x0) : Math.abs(a.z1 - a.z0), rest1 = across ? a.z1 - a.z0 : a.x1 - a.x0, L = way / a.steps, M = rest1 / a.steps, S = body(q, a.steps), k = S / a.steps;
      const feet = [0, 1].map((f): Foot => { const { at, swing } = foot(f as 0 | 1, q, a.steps), h = swing ? Math.sin(Math.PI * swing) : 0; return { ahead: (at - S) * L * (across && (a.x1 - a.x0) * -a.face < 0 ? -1 : 1), off: (at - S) * M, lift: 0.075 * h * (1 - 0.35 * swing), pitch: swing ? 0.75 * Math.sin(Math.PI * Math.min(1, swing * 1.5)) * (1 - swing) - 0.22 * Math.sin(Math.PI * swing) * swing : 0 }; }) as [Foot, Foot];
      // feet that close beside each other stand as people stand, one a little ahead
      const rest = Math.max(1 - q, q - (a.steps + 1), 0);
      feet.forEach((f, n2) => { f.ahead += rest * REST[n2].ahead; });
      Object.assign(base, { dx: mix(a.x0, a.x1, k), z: mix(a.z0, a.z1, k), walking: true, feet, gait: q });
    } else if (a.kind === 'sit') Object.assign(base, { dx: a.x0, z: mix(a.z0, a.z1, u), sit: smoother(u) });
    else if (a.kind === 'rise') Object.assign(base, { dx: a.x1, z: mix(a.z0, a.z1, u), sit: 1 - smoother(u) });
    base.aboard = base.z < WALL;
    return base;
  }

  return {
    trips: doors,
    aboard: (t) => doors.filter((d) => t >= d.on && t < d.off).map((d) => d.trip.who),
    at(t) {
      const out: Actor[] = [];
      for (const w of ways) if (t >= w.from && t < w.to) out.push(state(w, t));
      for (const s of seats) if (t >= s.from && t < s.to) {
        const seat = SEATS[s.trip.seat!];
        out.push({ who: s.trip.who, aboard: true, stop: -1, dx: seat.dx, z: SEATZ, view: 'side', face: seat.face, walking: false, feet: REST, gait: 0, sit: 1, seat: s.trip.seat, pose: poseAt(s.k, s.from, s.to, t), own: t + 100 * hash(s.k, 41), bag: 'floor' });
      }
      return out.sort((a, b) => b.z - a.z);
    },
  };
}
export { noise };
