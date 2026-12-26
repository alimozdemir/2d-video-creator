/** The night train as a body: the drawings of its sides, roofs and ends put together carriage by carriage, each one stiff on the bent line. */
import { clamp, hash, smooth } from '../journey/timeline.ts';
import type { Rgb } from '../journey/types.ts';
import type { Atlas, Drawing } from '../outside/atlas.ts';
import type { Item } from '../outside/world.ts';
import type { createTrain } from '../outside/train.ts';
import type { Bend, V3 } from './path.ts';
import type { Town } from './fine/town.ts';
import { KIND } from './world.ts';

/** A drawing in the world, m from the camera's own zero point. */
export interface Card { o: V3; U: V3; V: V3; at: [number, number]; s?: Drawing; flip?: boolean; kind: number; tint: Rgb; alpha?: number; lit?: number; own?: number; /** How it stands (HOLD), where it is not what its kind usually does. */ hold?: number }
/** Half the width of a carriage, and the height where its roof begins. */
export const HALF_WIDE = 1.45, SHOULDER = 3.70;
type Frame = { c: V3; T: V3; N: V3 };
const part = (s: Drawing, y0: number, y1: number): Drawing => ({ ...s, y: s.y + s.h * y0, h: s.h * (y1 - y0) });

/** A flat drawing of the ride seen from the side, as a card in a frame: `x` along it and `y` across it from its middle. */
export function card(i: Item, f: Frame, x: number, y: number, up: number, mirror: boolean): Card {
  const [ax, ay] = i.at ?? [0.5, 1], turn = i.turn ?? 0, k = Math.cos(turn), e = Math.sin(turn), m = mirror ? -1 : 1, v = (a: number, h: number): V3 => [f.T[0] * a * m, f.T[1] * a * m, h];
  return { o: [f.c[0] + f.T[0] * x * m + f.N[0] * y, f.c[1] + f.T[1] * x * m + f.N[1] * y, f.c[2] + up], U: v(i.w * k, i.w * e), V: v(-i.h * e, i.h * k), at: [ax, 1 - ay], s: i.s, flip: i.flip, kind: i.kind === 7 ? KIND.lit : i.kind === 8 ? KIND.plain : i.kind === 3 ? KIND.soft : KIND.cut, tint: i.tint, alpha: i.alpha, lit: i.lit };
}

export function createBody(train: ReturnType<typeof createTrain>, art: Atlas, way: Bend, town?: Town) {
  const one: Rgb = [1, 1, 1], roofs = art['roof-coach'];
  const sides = new Set(['coach-seats', 'coach-sleep', 'coach-bistro', 'coach-luggage', 'engine'].map((n) => art[n]));
  /** Where a stiff body of a length stands: on its two bogies. */
  const frame = (X: number, track: number, zero: V3, reach: number): Frame => {
    const a = way.at(X - reach, track), b = way.at(X + reach, track), d = Math.hypot(b[0] - a[0], b[1] - a[1]), T: V3 = [(b[0] - a[0]) / d, (b[1] - a[1]) / d, 0];
    return { c: [(a[0] + b[0]) / 2 - zero[0], (a[1] + b[1]) / 2 - zero[1], -zero[2]], T, N: [-T[1], T[0], 0] };
  };
  return {
    /** Adds the train to `out`, and returns the boxes its carriages fill. */
    put(out: Card[], glows: Card[], zero: V3, t: number, s: number, v: number, place: number, door: number, light: Rgb) {
      const boxes: { c: V3; T: V3; half: number; speed: number }[] = [], near = train.cars(t, s, v, place, door), far = train.cars(t, s, v, place, 0);
      near.forEach((car, n) => {
        const long = car.engine ? 16 : 26, f = frame(car.x, car.track, zero, car.engine ? 4.4 : 8.8), on = (x: number, y: number, up: number): V3 => [f.c[0] + f.T[0] * x + f.N[0] * y, f.c[1] + f.T[1] * x + f.N[1] * y, f.c[2] + up], dir = (x: number, y: number, up: number): V3 => [f.T[0] * x + f.N[0] * y, f.T[1] * x + f.N[1] * y, up];
        boxes.push({ c: f.c, T: f.T, half: long / 2 + (car.engine ? 0.4 : 0.9), speed: car.speed });
        if (town) {
          const skin = car.items.find((i) => i.s && sides.has(i.s))!.s!, wheels = new Map<number, number>(), doors: { x: number; side: number }[] = []; for (const i of car.items) if (i.s === art.wheel || i.s === art['wheel-fast']) { const x = Math.round((i.X - car.x) * 1000) / 1000; wheels.set(x, i.turn ?? wheels.get(x) ?? 0); }
          for (const side of [-1, 1]) for (const i of (side < 0 ? car : far[n]).items) if (i.s === art.door) doors.push({ x: i.X - car.x, side });
          town.car((Object.keys(art).find((n) => art[n] === skin)!.replace('coach-', '')) as 'seats', f.c, Math.atan2(f.T[1], f.T[0]), car.dir, car.last, [...wheels].map(([x, turn]) => ({ x, turn })), doors);
        }
        for (const side of [-1, 1]) for (const i of (side < 0 ? car : far[n]).items) {
          if (i.kind !== 0 && i.kind !== 7 && i.kind !== 8) continue; if (town && (i.kind !== 7 || car.engine)) continue;
          let item = i, y = HALF_WIDE - Math.min(i.Y, 2.32) * 0.60;
          if (i.s === art.gangway) y = 0.56; else if (i.s === art.coupler) { if (side > 0) continue; y = 0.12; } else if (i.s === art.pantograph) { if (side > 0) continue; y = 0.0; }
          else if (i.s === art.bogie || i.s === art.wheel || i.s === art['wheel-fast']) y = 1.16 - i.Y;
          if (i.s && sides.has(i.s)) { const cut = SHOULDER + (car.engine ? 0.02 : 0); item = { ...i, h: cut, s: part(i.s, 1 - cut / i.s.high, 1) }; }
          if (town) item = { ...item, tint: item.tint.map((c) => c * 1.16) as Rgb };
          out.push(card(item, f, item.X - car.x, side * y, item.up ?? 0, side > 0));
        }
        const add = (name: string, o: V3, U: V3, V: V3, more: Partial<Card> = {}) => out.push({ o, U, V, at: [0.5, 0.5], s: art[name], kind: KIND.cut, tint: one, ...more });
        if (town) {
          const back = car.last ? -car.dir : 0, e = car.dir; if (back) for (const y of [-1.03, 1.03]) glows.push({ o: on(back * 13.05, y, 1.38), U: [1.5, 0, 0], V: [0, 0, 1.5], at: [0.5, 0.5], kind: KIND.glow, tint: [1, 0.16, 0.10] });
          if (car.engine) { for (const y of [-1.12, 1.12]) glows.push({ o: on(e * 7.78, y, 1.985), U: [2.4, 0, 0], V: [0, 0, 2.4], at: [0.5, 0.5], kind: KIND.glow, tint: [1, 0.93, 0.78] }); glows.push({ o: on(e * 7.24, 0, 3.56), U: [1.6, 0, 0], V: [0, 0, 1.6], at: [0.5, 0.5], kind: KIND.glow, tint: [1, 0.93, 0.78] }, { o: on(e * 8.0, 0, 1.99), U: [f.T[0] * e, f.T[1] * e, 0], V: [58, 0, 0], at: [0, 0.5], kind: KIND.beam, tint: [1, 0.92, 0.76], own: s * 0.05 }); }
          return;
        }
        // how a surface looks at the sky, from flat to steep
        if (!car.engine) {
          const rim: [number, number, number, number][] = [[-1.45, 3.70, -1.31, 4.05], [-1.31, 4.05, -0.83, 4.34], [-0.83, 4.34, 0, 4.46], [0, 4.46, 0.83, 4.34], [0.83, 4.34, 1.31, 4.05], [1.31, 4.05, 1.45, 3.70]], all = rim.reduce((a, [y0, z0, y1, z1]) => a + Math.hypot(y1 - y0, z1 - z0), 0); let at = 0;
          for (const [y0, z0, y1, z1] of rim) { const l = Math.hypot(y1 - y0, z1 - z0) / all, shade = (z1 - z0) / (l * all); add('roof-coach', on(0, (y0 + y1) / 2, (z0 + z1) / 2), dir(26, 0, 0), dir(0, y1 - y0, z1 - z0), { s: part(roofs, 1 - at - l, 1 - at), tint: ((k) => [k, k, k])(1 - 0.16 * Math.abs(shade)) as Rgb }); at += l; }
          // vents stand out of the roof
          for (const x of [-8.5, 0, 8.5]) for (const y of [-0.34, 0.34]) add('under', on(x, y, 4.51), dir(1.4, 0, 0), dir(0, 0, 0.16), { tint: [3.4, 3.0, 2.5] });
          for (const x of [-8.5, 0, 8.5]) { for (const e of [-0.7, 0.7]) add('under', on(x + e, 0, 4.51), dir(0, 0.68, 0), dir(0, 0, 0.16), { tint: [3.4, 3.0, 2.5] }); add('under', on(x, 0, 4.59), dir(1.4, 0, 0), dir(0, 0.68, 0), { tint: [6.0, 5.2, 4.2] }); }
          const back = car.last ? (car.dir > 0 ? -1 : 1) : 0;
          for (const e of [-1, 1]) add(e === back ? 'tail' : 'end', on(e * 12.89, 0, 2.275), dir(0, -e * 2.9, 0), dir(0, 0, 4.55), e === back ? {} : { tint: [0.7, 0.7, 0.75] });
          if (!car.last) { const e = -car.dir; add('under', on(e * 13.27, 0, 3.52), dir(0.56, 0, 0), dir(0, 1.12, 0), { tint: [3, 3.2, 4] }); }
          add('under', on(0, 0, 0.62), dir(25.6, 0, 0), dir(0, 2.8, 0));
          if (back) for (const y of [-1.03, 1.03]) glows.push({ o: on(back * 13.05, y, 1.18), U: [1.5, 0, 0], V: [0, 0, 1.5], at: [0.5, 0.5], kind: KIND.glow, tint: [1, 0.16, 0.10] });
        } else {
          for (const e of [-1, 1]) {
            const slope = (x0: number, z0: number, x1: number, z1: number, name: string) => add(name, on(e * (8 - (x0 + x1) / 2), 0, (z0 + z1) / 2), dir(0, -e * 2.9, 0), dir(e * (x0 - x1), 0, z1 - z0), { tint: ((k) => [k, k, k])(1.0) as Rgb });
            slope(0.10, 0.50, 0.20, 2.15, 'nose-low'); slope(0.20, 2.15, 0.85, 3.45, 'nose-glass'); slope(0.85, 3.45, 1.27, 3.72, 'nose-top');
          }
          add('roof-engine', on(0, 0, 3.73), dir(13.5, 0, 0), dir(0, 2.9, 0));
          for (const [x, w, h] of [[-4.2, 1.6, 0.26], [0, 3.2, 0.20], [3.9, 1.4, 0.28]]) for (const y of [-0.75, 0.75]) add('under', on(x, y, 3.73 + h / 2), dir(w, 0, 0), dir(0, 0, h), { tint: [2.8, 3.1, 4.2] });
          add('under', on(0, 0, 0.60), dir(14.6, 0, 0), dir(0, 2.7, 0));
          // the bow that touches the wire
          const e = car.dir; add('bow', on(-e * 5.9 + 0.35 * e, 0, 5.42), dir(0, 2.0, 0), dir(0, 0, 0.32), { kind: KIND.plain });
          const nose = on(e * 8.0, 0, 1.99);
          for (const y of [-1.10, 1.10]) glows.push({ o: on(e * 8.0, y, 1.99), U: [2.4, 0, 0], V: [0, 0, 2.4], at: [0.5, 0.5], kind: KIND.glow, tint: [1, 0.93, 0.78] });
          glows.push({ o: on(e * 7.3, 0, 3.62), U: [1.6, 0, 0], V: [0, 0, 1.6], at: [0.5, 0.5], kind: KIND.glow, tint: [1, 0.93, 0.78] });
          glows.push({ o: nose, U: [f.T[0] * e, f.T[1] * e, 0], V: [58, 0, 0], at: [0, 0.5], kind: KIND.beam, tint: [1, 0.92, 0.76], own: s * 0.05 });
        }
      });
      void light;
      return boxes;
    },
    /** Snow that the wheels take up: every puff stays where it rose, grows, and settles. `power` 0..1. */
    whirl(out: Card[], zero: V3, front: number, v: number, power: number, tint: Rgb) {
      if (power < 0.01) return;
      const step = 1.5, long = train.long, life = 7.5;
      for (let k = Math.floor(front / step); k * step > front - long - v * life; k--) for (const side of [-1, 1]) {
        const r = (n: number) => hash(k, side, n, 951), X = k * step + r(0) * step, behind = front - X; if (behind < 1) continue;
        // beside the train it is stirred again and again; behind the tail it is left alone
        const age = behind > long ? (behind - long) / Math.max(v, 1) : 0, along = Math.min(behind, long), u = age / life; if (u >= 1) continue;
        const grow = 0.55 + 0.9 * smooth(0, 60, along) + 2.6 * Math.sqrt(u), size = grow * (0.8 + 0.7 * r(1)), pulse = 0.35 + 0.65 * smooth(0.25, 0.75, r(2));
        const Y = side * (behind > long ? 1.5 * r(3) * (1 + 1.2 * u) + (1 - smooth(0, 0.12, u)) * 0.8 : 1.75 + 0.45 * r(3) + 0.15 * size), up = -0.35 + 0.30 * size + (0.5 + 1.3 * r(4)) * Math.sin(Math.PI * clamp(0.12 + u)) * (behind > long ? 1 : 0.25);
        const p = way.at(X, Y);
        out.push({ o: [p[0] - zero[0], p[1] - zero[1], up - zero[2]], U: [size * 1.5, 0, 0], V: [0, 0, size * 1.15], at: [0.5, 0.5], kind: KIND.puff, tint, alpha: power * pulse * 0.42 * (1 - u) ** 1.4 * smooth(0, 14, behind), own: r(5) });
      }
    },
  };
}
