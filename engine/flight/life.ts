/** What lives beside the line and moves: reindeer that look up at the train, smoke over lone houses, and people who hold a lantern up to it. */
import { clamp, hash, mix, noise, smooth, type Timeline } from '../journey/timeline.ts';
import type { JourneyScene, Rgb } from '../journey/types.ts';
import type { Atlas, Drawing } from '../outside/atlas.ts';
import type { Item } from '../outside/world.ts';
import type { createPeople } from '../outside/people.ts';
import { NOSE, type Bend, type V3 } from './path.ts';
import { card, type Card } from './train.ts';
import { KIND, HOLD, type Terrain } from './world.ts';

/** The step of a walking reindeer, m, and the share of it a hoof stands. */
const STRIDE = 1.05, STAND = 0.64, LEG = 0.80;
/** Where the joints are on a body whose middle is 1.02 m up: m ahead of the middle and above the snow; `at`: when in the step the hoof comes down. */
const LEGS = [{ part: 'hind', x: -0.50, far: true, at: 0.5 }, { part: 'fore', x: 0.34, far: true, at: 0.75 }, { part: 'hind', x: -0.32, far: false, at: 0 }, { part: 'fore', x: 0.48, far: false, at: 0.25 }];
const SEE = 420;

interface Deer { X: number; Y: number; dir: number; size: number; coat: number; walks: number; calm: number; r: (n: number) => number }

export function createLife(j: JourneyScene, line: Timeline, art: Atlas, way: Bend, land: Terrain, people: ReturnType<typeof createPeople>, long: number) {
  const bodies = new Map<number, Deer[]>();
  /** The herd stands in loose groups, nobody in front of somebody else. */
  const herd = (i: number, X: number, Y: number, many: number) => {
    let h = bodies.get(i); if (h) return h; h = [];
    for (let n = 0; n < many; n++) {
      const r = (k: number) => hash(i, n, j.seed, 611, k), calf = n > 2 && r(1) < 0.3; let x = 0, y = 0;
      for (let q = 0; q < 40; q++) { x = 5.4 * many * (hash(i, n, 613, q) - 0.5) * (0.6 + 0.4 * hash(i, n, 617, q)); y = 9 * (hash(i, n, 619, q) - 0.5); if (h.every((o) => Math.hypot((o.X - X - x) / 3.3, (o.Y - Y - y) / 7) > 1)) break; }
      h.push({ X: X + x, Y: Y + y, dir: r(2) < 0.5 ? -1 : 1, size: calf ? 0.70 : 0.94 + 0.12 * r(3), coat: calf ? 2 : Math.floor(r(4) * 2.999), walks: r(5) < 0.34 ? 1 : 0, calm: r(6), r });
    }
    bodies.set(i, h); return h;
  };
  /** When the train's nose is at X, and when its tail leaves it. */
  const times = new Map<number, [number, number]>(), passes = (X: number) => { let v = times.get(X); if (!v) { v = [line.time(line.place(X - NOSE)), line.time(line.place(X - NOSE + long))]; times.set(X, v); } return v; };

  return {
    put(cards: Card[], below: Card[], puffs: Card[], glows: Card[], eye: V3, X: number, t: number, light: Rgb, snow: Rgb) {
      const frame = (x: number) => { const p = way.at(x, 0), h = way.heading(x); return { c: [p[0] - eye[0], p[1] - eye[1], -eye[2]] as V3, T: [Math.cos(h), Math.sin(h), 0] as V3, N: [-Math.sin(h), Math.cos(h), 0] as V3 }; };
      for (const l of land.life) {
        if (Math.abs(l.X - X) > SEE) continue;
        if (l.kind === 'herd') { for (const d of herd(l.i, l.X, l.Y, l.many ?? 7)) reindeer(d); continue; }
        // smoke rises from the chimney, straight at first, and the air takes it along
        const spec = land.homes[l.house ?? 0], top = land.height(l.X, l.Y) - 0.15 + spec.wall + spec.roof + 1.15, x0 = l.X + 0.22 * spec.w, y0 = l.Y + spec.d / 2 + 0.5, LIFE = 15, GAP = 0.42;
        for (let k = Math.floor(t / GAP); k * GAP > t - LIFE; k--) {
          const r = (n: number) => hash(k, l.i, 631, n), age = t - k * GAP, u = age / LIFE, wide = 0.55 + 0.30 * age * (0.8 + 0.4 * r(0)), drift = 0.055 * age ** 1.75 * (1 + 0.35 * noise(t / 21, 640 + l.i)) + 0.10 * age * (r(1) - 0.5) * 2, p = way.at(x0 + drift, y0);
          puffs.push({ o: [p[0] - eye[0], p[1] - eye[1], top + 1.15 * age ** 0.86 - eye[2]], U: [wide * 1.35, 0, 0], V: [0, 0, wide * 1.2], at: [0.5, 0.5], kind: KIND.puff, tint: snow.map((c) => c * 1.05) as Rgb, alpha: 0.62 * smooth(0, 0.05, u) * (1 - u) ** 1.5, own: r(2) });
        }
        if (l.greets) greet(l.X, l.Y);
      }

      function part(name: string, X0: number, Y: number, up: number, pivot: [number, number], turn: number, dir: number, size: number, tint: Rgb, tall = 1) {
        const s: Drawing = art[name], f = frame(X0), k = Math.cos(turn), e = Math.sin(turn), v = (a: number, h: number): V3 => [f.T[0] * a * dir, f.T[1] * a * dir, h], w = s.wide * size, q = s.high * size * tall;
        // turned over, the drawing keeps its page and runs the other way
        cards.push({ o: [f.c[0] + f.N[0] * Y, f.c[1] + f.N[1] * Y, f.c[2] + up], U: v(w * k, w * e), V: v(-q * e, q * k), at: pivot, s, kind: KIND.cut, tint });
      }
      function reindeer(d: Deer) {
        const [nose, tail] = passes(d.X), n = `deer-${d.coat}`, z = d.size, wait = 1.2 + 5 * d.r(7), tint = [1.02, 1.03, 1.06] as Rgb, far = tint.map((c) => c * 0.72) as Rgb;
        // some go a few steps away from the noise, along the line, and stop again
        const from = nose - 1 + wait, span = 9 + 7 * d.r(8), pace = 0.85, gone = d.walks * pace * walked(t - from, span), v = d.walks * pace * going(t - from, span), x = d.X + d.dir * gone, up = land.height(x, d.Y) - 0.05, moving = clamp(v / pace);
        // heads go up when it comes, and down to the lichen when it has gone; some do not care
        const alert = d.calm < 0.36 ? 0.25 * smooth(nose, nose + 1.5, t) * (1 - smooth(nose + 4, nose + 6, t)) : smooth(nose - 7 + wait, nose - 5.6 + wait, t) * (1 - smooth(tail + 5 + 9 * d.r(9), tail + 7.5 + 9 * d.r(9), t)), cycle = 11 + 6 * d.r(10), u = ((t + 40 * d.r(11)) % cycle) / cycle, glance = smooth(0.66, 0.72, u) * (1 - smooth(0.92, 0.98, u));
        const high = Math.max(alert, glance * 0.85, moving * 0.8), nibble = (1 - high) * 0.05 * Math.sin(t * 2.6 + 6 * d.r(12)), turn = mix(-1.42, 0.03, high) + nibble + 0.02 * Math.sin(t * 0.7 + 9 * d.r(13)), lean = 1 - high, bob = 0.012 * moving * Math.sin((gone / STRIDE / z) * 4 * Math.PI);
        LEGS.forEach((g, i) => {
          // a hoof that stands stays where it is; then it swings ahead, a little lifted
          const c = (((gone / (STRIDE * z) + g.at + 1) % 1) + 1) % 1, reach = STRIDE * STAND * 0.5, ahead = c < STAND ? mix(reach, -reach, c / STAND) : mix(-reach, reach, smooth(STAND, 1, c)), foot = d.walks * ahead * smooth(0, 0.35, gone), dig = i === 3 && !d.walks ? (1 - high) * Math.max(0, Math.sin(t * 1.9 + 7 * d.r(14))) * smooth(0.10, 0.16, u) * (1 - smooth(0.3, 0.36, u)) : 0;
          const lift = c >= STAND ? 0.10 * Math.sin((Math.PI * (c - STAND)) / (1 - STAND)) * moving : 0.12 * dig, a = Math.atan2(foot * (0.25 + 0.75 * moving) + 0.16 * dig, LEG), tall = (Math.hypot(foot * (0.25 + 0.75 * moving), LEG) - lift) / LEG;
          part(`${n}-${g.part}`, x + d.dir * g.x * z, d.Y + (g.far ? 0.10 : -0.06), up + (0.82 + bob) * z, [0.5, 0.86], a, d.dir, z, g.far ? far : tint, tall);
        });
        part(`${n}-trunk`, x, d.Y, up + (1.02 + bob) * z, [0.86 / 1.6, 0.5], -0.05 * lean, d.dir, z, tint);
        part(`${n}-head`, x + d.dir * (0.50 + 0.07 * lean) * z, d.Y - 0.08, up + (1.12 + bob - 0.16 * lean) * z, [0.55 / 1.5, 0.40 / 1.75], turn, d.dir, z, tint);
        // its shadow in the moon, and the dark under it
        const s = art[`${n}-whole`], p = way.at(x, d.Y), o = (h: number): V3 => [p[0] - eye[0], p[1] - eye[1], up + h - eye[2]];
        below.push({ o: o(0.10), U: [s.wide * z, 0, 0], V: [0, 0, s.high * z], at: [0.45, 0.02], s, flip: d.dir < 0, kind: KIND.shade, tint: [0, 0, 0], hold: HOLD.shadow }, { o: o(0.12), U: [1.9 * z, 0, 0], V: [0, 0.8 * z, 0], at: [0.5, 0.5], kind: KIND.soft, tint: [0.05, 0.055, 0.08], alpha: 0.42, hold: HOLD.fixed });
      }
      /** Somebody comes to the fence with a lantern and a child; they hold it up while the train goes by. */
      function greet(X0: number, Y0: number) {
        const x = X0 - 5.4, y = Y0 - 4.6, [nose, tail] = passes(x), hail = smooth(nose - 9, nose - 7.2, t) * (1 - smooth(tail - 1, tail + 1.2, t)), up = land.height(x, y) - 0.03, items: Item[] = [], lit: Rgb = [light[0] * 0.55 + 0.50, light[1] * 0.55 + 0.34, light[2] * 0.55 + 0.16];
        const [hx, hu] = people.figure(items, 2, x, y, up, -1, 0.35 + 1.95 * hail + 0.13 * hail * Math.sin(t * 2.3), lit), swing = 0.10 * Math.sin(t * 2.1 + 1) * (0.4 + 0.6 * hail);
        people.figure(items, 6, x + 1.05, y - 0.35, land.height(x + 1.05, y - 0.35) - 0.03, -1, 0.1 + hail * (2.55 + 0.42 * Math.sin(t * 7.4)), lit);
        const s = art['hand-lantern']; items.push({ X: x + hx, Y: y - 0.03, up: hu + 0.02, at: [0.5, 0.05], w: s.wide, h: s.high, s, kind: 7, tint: [1.15, 1.08, 1], turn: swing });
        for (const i of items) cards.push(card(i, frame(i.X), 0, i.Y, i.up ?? 0, false));
        const p = way.at(x + hx, y - 0.1), g = 0.96 + 0.04 * noise(t * 3, 650), h = land.height(x + hx, y) + 0.13;
        glows.push({ o: [p[0] - eye[0], p[1] - eye[1], hu - 0.22 - eye[2]], U: [3.2, 0, 0], V: [0, 0, 3.2], at: [0.5, 0.5], kind: KIND.glow, tint: [0.95 * g, 0.66 * g, 0.34 * g] }, { o: [p[0] - eye[0], p[1] - eye[1], h - eye[2]], U: [15, 0, 0], V: [0, 15, 0], at: [0.5, 0.5], kind: KIND.pool, tint: [0.60 * g, 0.40 * g, 0.20 * g], hold: HOLD.fixed });
        for (const q of [x, x + 1.05]) { const f = way.at(q, y); below.push({ o: [f[0] - eye[0], f[1] - eye[1], land.height(q, y) + 0.10 - eye[2]], U: [0.95, 0, 0], V: [0, 0.6, 0], at: [0.5, 0.5], kind: KIND.soft, tint: [0.05, 0.055, 0.08], alpha: 0.45, hold: HOLD.fixed }); }
      }
    },
    passes,
  };
}
/** How fast somebody goes who sets out at 0, walks for `span` s and stops: 0..1, and how far that has brought them, s at full pace. */
const going = (t: number, span: number) => smooth(0, 1.2, t) * (1 - smooth(span - 1.2, span, t));
const walked = (t: number, span: number) => { const up = (x: number) => { const u = clamp(x / 1.2); return 1.2 * (u ** 3 - u ** 4 / 2); }; if (t <= 0) return 0; if (t < 1.2) return up(t); if (t < span - 1.2) return 0.6 + t - 1.2; return 0.6 + span - 2.4 + 0.6 - up(span - Math.min(t, span)); };
