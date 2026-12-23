/**
 * When the train is where. Pure maths without a clock: the speed is a smooth function of time, the way travelled is its integral,
 * and both can be asked for any moment.
 */
import type { JourneyScene, Place } from './types.ts';

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Smooth in speed and in push: nobody spills their cocoa. */
export const smoother = (x: number) => { const t = clamp(x); return t * t * t * (t * (t * 6 - 15) + 10); };
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** A repeatable random number in 0..1 for whole numbers. */
export function hash(...n: number[]): number {
  let h = 0x811c9dc5;
  for (const v of n) { h = Math.imul(h ^ (v | 0), 0x01000193); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 16), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Smooth noise along a line, -1..1. */
export function noise(x: number, seed: number): number {
  const i = Math.floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10);
  return mix(hash(i, seed), hash(i + 1, seed), u) * 2 - 1;
}

const minutes = (clock: string) => { const [h, m] = clock.split(':').map(Number); return h * 60 + m; };

export interface StopTime { /** s in the video. */ arrive: number; depart: number; /** m along the line. */ x: number; /** Minutes since the first departure, by the timetable. */ clockIn: number; clockOut: number }

export interface Timeline {
  seconds: number;
  length: number;
  stops: StopTime[];
  /** m/s. */
  speed(t: number): number;
  /** Metres from the first stop. */
  way(t: number): number;
  /** Minutes of the day by the timetable. While the train stands, the clock runs as clocks do. */
  clock(t: number): number;
  /** Metres along the line of a place such as 3.25. */
  x(place: Place): number;
  /** The place at a number of metres. */
  place(x: number): Place;
  /** When the train passes a place. */
  time(place: Place): number;
  /** The stop where the train stands at t, or -1; `near`: also this many seconds before and after. */
  standing(t: number, before?: number, after?: number): number;
}

const STEP = 0.25;

export function timeline(j: JourneyScene): Timeline {
  const n = j.stops.length;
  // the timetable, as minutes since the first departure; it runs past midnight
  const clockIn: number[] = [], clockOut: number[] = [];
  let day = 0, last = minutes(j.stops[0].depart!);
  const start = last;
  const next = (c: string) => { let m = minutes(c) + day; if (m < last - 1) { day += 1440; m += 1440; } last = m; return m - start; };
  j.stops.forEach((s, i) => {
    clockIn.push(i ? next(s.arrive!) : 0);
    clockOut.push(i === 0 ? 0 : i < n - 1 ? next(s.depart!) : clockIn[i]);
  });
  const stand = j.stops.reduce((sum, s) => sum + s.stand, 0), running = j.seconds - stand;
  const ride = j.stops.slice(1).map((_, i) => clockIn[i + 1] - clockOut[i]), all = ride.reduce((a, b) => a + b, 0);
  if (running < (n - 1) * (j.start + j.brake + 20)) throw new Error(`${j.name}: ${j.seconds} s leave only ${Math.round(running)} s to drive ${n - 1} legs; stand shorter or make it longer`);

  const arrive: number[] = [], depart: number[] = [];
  let t = 0;
  j.stops.forEach((s, i) => { arrive.push(t); t += s.stand; depart.push(t); if (i < n - 1) t += (running * ride[i]) / all; });

  const table = (list: { at: number; value: number }[], at: number) => {
    let i = 0;
    while (i < list.length - 1 && at > list[i + 1].at) i++;
    const a = list[i], b = list[Math.min(i + 1, list.length - 1)];
    return a === b || at <= a.at ? a.value : mix(a.value, b.value, smooth(a.at, b.at, at));
  };
  const leg = (at: number) => { let i = 0; while (i < n - 1 && at >= arrive[i + 1]) i++; return i; };
  const speed = (at: number) => {
    const i = leg(at);
    if (at <= depart[i] || i >= n - 1) return 0;
    const from = depart[i], to = arrive[i + 1], u = (at - from) / (to - from);
    const up = smoother((at - from) / j.start), down = smoother((to - at) / j.brake);
    // a driver never holds one speed: slower through curves, faster on the straight
    const sway = 1 + 0.10 * noise(at / 47, j.seed + 11) + 0.05 * noise(at / 19, j.seed + 12);
    return table(j.speed, i + u) * up * down * mix(1, sway, Math.min(up, down));
  };

  const count = Math.ceil(j.seconds / STEP) + 2, way = new Float64Array(count), v = new Float64Array(count);
  v[0] = 0;
  for (let k = 1; k < count; k++) {
    const a = (k - 1) * STEP, b = k * STEP;
    v[k] = speed(b);
    way[k] = way[k - 1] + (STEP / 6) * (v[k - 1] + 4 * speed((a + b) / 2) + v[k]);
  }
  const wayAt = (at: number) => {
    const x = clamp(at, 0, j.seconds) / STEP, k = Math.min(Math.floor(x), count - 2), u = x - k, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * way[k] + (u3 - 2 * u2 + u) * STEP * v[k] + (3 * u2 - 2 * u3) * way[k + 1] + (u3 - u2) * STEP * v[k + 1];
  };
  const stops = j.stops.map((_, i) => ({ arrive: arrive[i], depart: depart[i], x: wayAt(arrive[i]), clockIn: clockIn[i], clockOut: clockOut[i] }));
  const x = (place: Place) => { const i = Math.min(Math.floor(place), n - 1), k = place - i; return i >= n - 1 ? stops[n - 1].x + k * 5000 : place < 0 ? place * 5000 : mix(stops[i].x, stops[i + 1].x, k); };
  return {
    seconds: j.seconds, length: stops[n - 1].x, stops, speed, way: wayAt, x,
    place(m) {
      if (m <= 0) return m / 5000;
      let i = 0;
      while (i < n - 1 && m >= stops[i + 1].x) i++;
      return i >= n - 1 ? n - 1 + (m - stops[n - 1].x) / 5000 : i + (m - stops[i].x) / (stops[i + 1].x - stops[i].x);
    },
    clock(at) {
      const i = leg(at);
      // seconds pass as seconds while the train stands, and the stop ends at the timetable's minute; the ride between is the part told faster
      const from = (k: number) => (k >= n - 1 ? clockIn[k] : clockOut[k] - (depart[k] - arrive[k]) / 60);
      if (at <= depart[i] || i >= n - 1) return start + from(i) + (at - arrive[i]) / 60;
      return start + mix(clockOut[i], from(i + 1), (at - depart[i]) / (arrive[i + 1] - depart[i]));
    },
    time(place) {
      const goal = x(place);
      let a = 0, b = j.seconds;
      for (let k = 0; k < 50; k++) { const m = (a + b) / 2; if (wayAt(m) < goal) a = m; else b = m; }
      return (a + b) / 2;
    },
    standing(at, before = 0, after = 0) { return stops.findIndex((s) => at >= s.arrive - before && at <= s.depart + after); },
  };
}

/** Values between the entries of a list ordered by place. */
export function along<T extends { at: number }>(list: T[], at: number): { a: T; b: T; k: number } {
  let i = 0;
  while (i < list.length - 1 && at > list[i + 1].at) i++;
  const a = list[i], b = list[Math.min(i + 1, list.length - 1)];
  return { a, b, k: a === b || at <= a.at ? 0 : smooth(a.at, b.at, at) };
}
