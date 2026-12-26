/** The night train itself, put together from its drawings: engine, carriages, what lies behind their windows, wheels that turn. */
import { along, clamp, hash, mix, noise, smooth, type Timeline } from '../journey/timeline.ts';
import type { JourneyScene, Rgb } from '../journey/types.ts';
import type { Atlas } from './atlas.ts';
import { FRONT } from './lens.ts';
import { coachAt } from './people.ts';
import type { Year } from './seasons.ts';
import { COOL, RED, type Item } from './world.ts';

const ENGINE = 16;

export function createTrain(j: JourneyScene, line: Timeline, art: Atlas, year?: Year) {
  const consist = j.consist!, long = coachAt(consist.length - 1) + 13;
  const lamp = (place: number, key: 'table' | 'wall') => { const { a, b, k } = along(j.lamps, place); return mix(a[key], b[key], k); };
  /** When the light in a sleeping cabin goes out and on again, and when its blind comes down, as places on the line. */
  const cabin = (coach: number, i: number) => { const r = (n: number) => hash(coach, i, n, 701); return { out: line.time(5.2 + 5.2 * r(1) ** 0.8), on: line.time(17.6 + 1.0 * r(2)), blind: r(3) < 0.62 ? line.time(3.2 + 5.6 * r(4)) : 1e9, raise: line.time(17.9 + 0.9 * r(5)), cell: Math.floor(r(6) * 5.999), night: r(7) < 0.12 }; };
  const cabins = consist.map((kind, c) => (kind === 'sleep' ? art['coach-sleep'].windows!.map((_, i) => cabin(c, i)) : []));
  const up = (j.stories ?? []).flatMap((s) => (s.kind === 'child' ? [{ c: s.coach, i: s.window, spans: s.awake.map(([a, b]) => [a <= 0 ? -9 : line.time(a), b >= j.stops.length - 1 ? 1e9 : line.time(b)]) }] : []));
  /** 0..1: how far a child is up in a cabin; -1: there is none. */
  const awake = (c: number, i: number, t: number) => { const k = up.find((u) => u.c === c && u.i === i); return k ? k.spans.reduce((v, [a, b]) => Math.max(v, smooth(a, a + 0.5, t) * (1 - smooth(b - 0.4, b, t))), 0) : -1; };
  for (const u of up) Object.assign(cabins[u.c][u.i], { cell: 0, blind: 1e9, night: false });
  const lightIn = (c: number, i: number, t: number) => { const a = awake(c, i, t); if (a >= 0) return a; const k = cabins[c][i], on = t < k.out ? 1 : smooth(k.on, k.on + 0.4, t); return k.night ? Math.max(0.42, on) : t < k.out ? 1 : t < k.out + 0.3 ? 1 - (t - k.out) / 0.3 : on; };
  const drawn = (c: number, i: number, t: number) => { const k = cabins[c][i]; return smooth(k.blind, k.blind + 2.2, t) * (1 - smooth(k.raise, k.raise + 1.8, t)); };

  /** The outside of a carriage or the engine; the snow it has gathered lies over it. */
  const skin = (out: Item[], name: string, more: Omit<Item, 's' | 'kind' | 'tint'>, load: number) => {
    const one: Rgb = [1, 1, 1];
    if (load < 0.995 && art[`${name}-bare`]) out.push({ ...more, s: art[`${name}-bare`], kind: 0, tint: one });
    if (load > 0.005) out.push({ ...more, s: art[name], kind: 0, tint: one, ...(load < 0.995 ? { Y: more.Y - 0.002, alpha: load } : {}) });
  };
  let load = 1;
  /** One carriage; `x` is its middle, dir 1 runs to the right. */
  function coach(out: Item[], kind: string, c: number, x: number, Y: number, s: number, v: number, dir: number, t: number, place: number, night: Rgb, ours: boolean, door: number) {
    const body = art[`coach-${kind}`], left = x - 13, seats = lamp(place, 'table'), one: Rgb = [1, 1, 1];
    const base = { own: v, kind: 7 as const }, dimmed = (k: number): Rgb => [mix(0.055, 1.02, k), mix(0.075, 0.98, k), mix(0.15, 0.92, k)];
    if (kind === 'sleep') {
      out.push({ X: x, Y: Y + 2.32, up: 1.0, w: 23, h: 2.75, s: art['in-luggage'], tint: dimmed(0.16 + 0.35 * seats), ...base });
      body.windows!.forEach(([wx, wy, w, h], i) => {
        const k = lightIn(c, i, t), b = drawn(c, i, t), level = k * (0.92 + 0.10 * hash(c, i, 709));
        out.push({ X: left + wx + w / 2, Y: Y + 2.3 - 0.001 * i, up: 1.0, w: 2.19, h: 2.75, s: art[`cell-${cabins[c][i].cell}`], tint: dimmed(level), ...base });
        if (b > 0.001) { const s0 = art.blind, part = Math.max(0.02, b); out.push({ X: left + wx + w / 2, Y: Y + 0.10, up: wy + h + 0.05, at: [0.5, 0], w: 1.24, h: 1.06 * part, s: { ...s0, y: s0.y + s0.h * (1 - part), h: s0.h * part }, tint: [mix(0.09, 0.98, level), mix(0.11, 0.90, level), mix(0.19, 0.80, level)], ...base }); }
      });
    } else out.push({ X: x, Y: Y + 2.3, up: 1.0, w: 23, h: 2.75, s: art[`in-${kind}`], tint: dimmed(kind === 'bistro' ? Math.max(0.12, place < 5.4 || place > 17.9 ? 1 : 1 - 0.75 * smooth(5.4, 5.6, place) * (1 - smooth(17.6, 17.9, place))) : clamp(seats * 1.05)), ...base });
    if (ours) for (const d of body.doors!) out.push({ X: left + d + 0.475, Y: Y + 1.15, up: 0.93, w: 2.3, h: 2.75, s: art.entrance, tint: dimmed(0.45 + 0.5 * seats), ...base });
    const lit = 0.03 + 0.05 * seats;
    skin(out, `coach-${kind}`, { X: x, Y, up: 0, w: 26, h: body.high, own: v, lit: 0, foot: 0 }, load);
    if (ours) for (const d of body.doors!) out.push({ X: left + d - 0.03 + 0.505 + (d < 13 ? 1 : -1) * 0.98 * door, Y: Y - 0.05, up: 1.12, w: art.door.wide, h: art.door.high, s: art.door, kind: 8, tint: one, own: v, lit });
    // a door that is shut has a lit pane; behind the train of others the holes are covered too
    else for (const d of body.doors!) out.push({ X: left + d + 0.475, Y: Y - 0.04, up: 1.12, w: art.door.wide, h: art.door.high, s: art.door, kind: 8, tint: one, own: v });
    for (const q of [-8.8, 8.8]) bogie(out, x + q, Y, s, v, dir, 0.46);
    out.push({ X: x - 13.27, Y: Y + 0.3, up: 0.85, w: 1.05, h: 3.1, s: art.gangway, kind: 8, tint: one, own: v }, { X: x - 13.27, Y: Y + 0.05, up: 0.72, w: 0.8, h: 0.5, s: art.coupler, kind: 8, tint: one, own: v });
    void night;
  }
  function bogie(out: Item[], X: number, Y: number, s: number, v: number, dir: number, r: number) {
    const fast = smooth(3, 7, Math.abs(v)), turn = -((dir * s) / r) % (Math.PI * 2);
    for (const q of [-1.25, 1.25]) {
      const w = { X: X + q, Y: Y + 0.04, up: r, w: r * 2.04, h: r * 2.04, at: [0.5, 0.5] as [number, number], kind: 8 as const, tint: [1, 1, 1] as Rgb, own: v };
      if (fast < 1) out.push({ ...w, s: art.wheel, turn });
      if (fast > 0) out.push({ ...w, Y: Y + 0.035, s: art['wheel-fast'], alpha: fast });
    }
    out.push({ X, Y: Y + 0.03, up: 0.02, w: 4.0, h: 1.1, s: art.bogie, kind: 8, tint: [1, 1, 1], own: v });
  }
  function engine(out: Item[], front: number, Y: number, s: number, v: number, dir: number, t: number, air: number) {
    const x = front - (dir * ENGINE) / 2, one: Rgb = [1, 1, 1], at = (d: number) => front - dir * d;
    for (const d of [1.87, 14.13]) out.push({ X: at(d), Y: Y + 0.3, up: 2.05, w: 1.9, h: 1.35, s: art.cab, kind: 7, tint: d < 8 ? [0.75, 0.72, 0.7] : [0.3, 0.3, 0.36], own: v });
    skin(out, 'engine', { X: x, Y, up: 0, w: 16, h: 4.7, flip: dir < 0, own: v }, load);
    for (const d of [3.6, 12.4]) bogie(out, at(d), Y, s, v, dir, 0.52);
    // the bow follows the wire
    out.push({ X: at(12.6), Y: Y + 0.02, up: 3.70, w: 3.4, h: 2.02 + 0.015 * noise(s / 9, 77), s: art.pantograph, kind: 8, flip: dir < 0, tint: one, own: v });
    out.push({ X: at(3.6), Y: Y + 0.02, up: 3.70, w: 3.4, h: 0.62, s: art.pantograph, kind: 8, flip: dir > 0, tint: one, own: v });
    out.push({ X: front, Y: Y - 0.2, up: 1.99, at: [0.5, 0.5], w: 5.5, h: 5.5, kind: 1, tint: [1, 0.93, 0.78], own: v, pool: 0 });
    out.push({ X: front, Y: Y - 0.2, up: 1.99, at: [dir > 0 ? 0 : 1, 0.5], w: 62, h: 15, kind: 5, flip: dir < 0, tint: [1, 0.92, 0.76], alpha: 0.10 + 0.34 * air, own: v, phase: s * 0.05 });
    void t;
  }

  return {
    long, awake,
    /** The light over the seats, and in the bistro. */
    seats: (place: number) => clamp(lamp(place, 'table') * 1.05), bistro: (place: number) => Math.max(0.12, place < 5.4 || place > 17.9 ? 1 : 1 - 0.75 * smooth(5.4, 5.6, place) * (1 - smooth(17.6, 17.9, place))),
    /** Every carriage with what belongs to it, one side of it, for a view from any side: `x` is its middle, `track` 0 or 4.6. */
    cars(t: number, s: number, v: number, place: number, door: number) {
      const out: { x: number; track: number; engine: boolean; dir: number; speed: number; last: boolean; items: Item[] }[] = [], night: Rgb = [1, 1, 1], front = s + FRONT;
      const car = (x: number, track: number, isEngine: boolean, dir: number, speed: number, last: boolean, fill: (items: Item[]) => void) => { const items: Item[] = []; fill(items); out.push({ x, track, engine: isEngine, dir, speed, last, items }); };
      load = 1;
      car(front - 8, 0, true, 1, v, false, (i) => engine(i, front, 0, s, v, 1, t, 0));
      consist.forEach((kind, c) => { const x = front - coachAt(c); car(x, 0, false, 1, v, c === consist.length - 1, (i) => coach(i, kind, c, x, 0, s, v, 1, t, place, night, true, door)); });
      for (const m of j.trains) {
        const T = line.time(m.at), x0 = line.x(m.at) + FRONT + m.speed * (t - T); if (Math.abs(x0 - front) > 2600) continue;
        car(x0 + 8, 4.6, true, -1, m.speed, false, (i) => engine(i, x0, 0, m.speed * t, m.speed, -1, t, 0));
        for (let c = 0; c < 4; c++) { const x = x0 + coachAt(c); car(x, 4.6, false, -1, m.speed, c === 3, (i) => coach(i, 'seats', 20 + c, x, 0, m.speed * t, m.speed, 1, t, 0, night, false, 0)); }
      }
      return out;
    },
    put(out: Item[], X: number, far: number, t: number, s: number, v: number, place: number, night: Rgb, door: number, air: number) {
      const reach = 0.72 * far + 18, front = s + FRONT, now = year?.(s); load = now?.load ?? 1;
      if (Math.abs(front - 8 - X) < reach + 70) engine(out, front, 0, s, v, 1, t, air);
      consist.forEach((kind, c) => { const x = front - coachAt(c); if (Math.abs(x - X) < reach) coach(out, kind, c, x, 0, s, v, 1, t, place, night, true, door); });
      const tail = front - long;
      if (Math.abs(tail - X) < reach) for (const up of [1.55]) out.push({ X: tail - 0.05, Y: -0.6, up, at: [0.5, 0.5], w: 2.2, h: 2.2, kind: 1, tint: RED, own: v });
      // snow whirls up beside the wheels, more the faster we run, and hangs behind the last carriage
      const power = smooth(5, 21, v) * (now ? smooth(0.3, 0.9, now.cover) : 1);
      if (power > 0.01) {
        const phase = (x: number) => ((x - X) + ((X - 0.42 * s) % 4096));
        // one cloud from the nose to the tail
        for (const [Y, k] of [[-1.7, 0.62], [1.9, 0.5]]) { const w = long + 1, x = front + 1 - w / 2; out.push({ X: x, Y, up: -0.5, w, h: 2.5, kind: 6, tint: [0.70, 0.77, 0.94], alpha: power * k, phase: phase(x), own: v, lit: w }); }
        const w = 52, x = tail - w / 2; if (Math.abs(x - X) < reach + 20) out.push({ X: x, Y: -0.4, up: -0.6, w, h: 5.2, kind: 6, tint: [0.70, 0.77, 0.94], alpha: power * 0.75, phase: phase(x), side: 0.75, own: v, lit: w });
      }
      // trains the other way, as far as there are two tracks
      for (const m of j.trains) {
        const T = line.time(m.at), x0 = line.x(m.at) + FRONT + m.speed * (t - T); if (Math.abs(x0 - X) > reach + 140) continue;
        engine(out, x0, 4.6, m.speed * t, m.speed, -1, t, air * 0.6);
        for (let c = 0; c < 4; c++) coach(out, 'seats', 20 + c, x0 + coachAt(c), 4.6, m.speed * t, m.speed, 1, t, 0, night, false, 0);
        out.push({ X: x0 - 1, Y: 4.4, up: 2, at: [0.5, 0.5], w: 4, h: 4, kind: 1, tint: COOL, own: m.speed });
      }
    },
    /** How bright the snow beside the train is lit, metre by metre from its nose to its tail. */
    shine(t: number, place: number, into: Uint8Array) {
      const seats = lamp(place, 'table'); into.fill(0);
      const n = into.length / 4, at = (d: number) => Math.floor((d / long) * n);
      consist.forEach((kind, c) => { const m = coachAt(c); art[`coach-${kind}`].windows!.forEach(([wx, , w], i) => {
        const level = kind === 'sleep' ? lightIn(c, i, t) * (1 - 0.55 * drawn(c, i, t)) : kind === 'bistro' ? (place > 5.5 && place < 17.8 ? 0.25 : 1) : seats, a = m + 13 - wx - w, b = m + 13 - wx;
        for (let q = Math.max(0, at(a)); q <= Math.min(n - 1, at(b)); q++) into[q * 4] = Math.round(255 * clamp(level));
      }); });
    },
  };
}
