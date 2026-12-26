/** What can be seen in the windows by somebody who looks closely: a child at the glass, somebody who reads all night, two at a table in the bistro. The conductor's rounds and those who come to the windows are walks (engine/outside/people.ts). */
import { clamp, hash, noise, smooth, type Timeline } from '../journey/timeline.ts';
import type { JourneyScene, Rgb } from '../journey/types.ts';
import type { Atlas } from '../outside/atlas.ts';
import { coachAt } from '../outside/people.ts';
import type { createTrain } from '../outside/train.ts';
import { NOSE, type Bend, type V3 } from './path.ts';
import type { Card } from './train.ts';
import { KIND } from './world.ts';

export function createStories(j: JourneyScene, line: Timeline, art: Atlas, way: Bend, train: ReturnType<typeof createTrain>) {
  const windowAt = (coach: number, w: number) => { const [x, , wide] = art[`coach-${j.consist![coach]}`].windows![w]; return NOSE - coachAt(coach) - 13 + x + wide / 2; };
  /** Every so often, for a while: 0..1. Each turn has its own moment. */
  const now = (t: number, every: number, lasts: number, soft: number, seed: number) => { const k = Math.floor(t / every), a = k * every + (every - lasts) * hash(k, seed, 701); return smooth(a, a + soft, t) * (1 - smooth(a + lasts - soft, a + lasts, t)); };
  return {
    /** `greeters`: where people stand who hold a lantern up to the train. */
    put(cards: Card[], glows: Card[], eye: V3, X: number, t: number, s: number, place: number, aurora: number, greeters: number[]) {
      for (const story of j.stories ?? []) {
        if (story.kind !== 'child' && story.kind !== 'reader' && story.kind !== 'diners') continue;
        const x0 = s + (story.kind === 'diners' ? NOSE - coachAt(story.coach) - 13 + story.table : windowAt(story.coach, story.window)); if (Math.abs(x0 - X) > 130) continue;
        const p = way.at(x0, 0), h = way.heading(x0), T = [Math.cos(h), Math.sin(h)], N = [-T[1], T[0]];
        const at = (x: number, y: number, up: number): V3 => [p[0] - eye[0] + T[0] * x + N[0] * y, p[1] - eye[1] + T[1] * x + N[1] * y, up - eye[2]];
        /** A drawing in the carriage: x along it from the window's middle, y across it (the glass is at -1.40), turned about a point of it. */
        const put = (name: string, x: number, y: number, up: number, tint: Rgb, o: { pivot?: [number, number]; turn?: number; flip?: boolean; wide?: number; alpha?: number } = {}) => { const d = art[name], a = o.turn ?? 0, m = o.flip ? -1 : 1, w = d.wide * (o.wide ?? 1), k = Math.cos(a), e = Math.sin(a), v = (l: number, q: number): V3 => [T[0] * l * m, T[1] * l * m, q]; cards.push({ o: at(x, y, up), U: v(w * k, w * e), V: v(-d.high * e, d.high * k), at: o.pivot ?? [0.5, 0], s: d, kind: KIND.lit, tint, alpha: o.alpha }); };
        if (story.kind === 'child') {
          const up = train.awake(story.coach, story.window, t); if (up < 0.02) continue;
          const tint: Rgb = [0.10 + 0.90 * up, 0.11 + 0.83 * up, 0.16 + 0.76 * up], sway = 0.012 * Math.sin(t * 0.9) + 0.03 * noise(t / 5, 711), rise = 0.008 * Math.sin(t * 1.7);
          const blink = ((t + 1.3 * noise(Math.floor(t / 4.1), 713)) % 4.1) < 0.15, sky = aurora > 0.35 && now(t, 17, 11, 0.01, 715) > 0.5, greets = greeters.some((g) => Math.abs(g - x0) < 62), leaves = line.stops.some((q) => t > q.depart + 1 && t < q.depart + 13);
          const wave = greets || leaves ? 1 : 0, edge = greets ? Math.max(...greeters.map((g) => 1 - smooth(48, 62, Math.abs(g - x0)))) : Math.max(...line.stops.map((q) => smooth(q.depart + 1, q.depart + 2, t) * (1 - smooth(q.depart + 11.8, q.depart + 13, t)))), w = wave * edge;
          put(blink ? 'child-shut' : sky && !w ? 'child-up' : 'child', sway, -1.12, 1.80 + rise, tint);
          // hands on the glass; one of them waves
          put('child-arm', sway - 0.165, -1.14, 2.17 + rise, tint, { pivot: [0.5, 0.9], turn: 2.62 + 0.03 * noise(t / 3, 717), flip: true });
          put('child-arm', sway + 0.165, -1.14, 2.17 + rise, tint, { pivot: [0.5, 0.9], turn: 2.62 + w * (0.10 + 0.40 * Math.sin(t * 8.2)) });
        } else if (story.kind === 'reader') {
          const here = line.stops.at(-1)!.arrive, done = t > here - 24, out = done || now(t, 210, 6, 0.01, 721) > 0.5 || (aurora > 0.55 && now(t, 60, 13, 0.01, 723) > 0.5), tint: Rgb = [1.0, 0.94, 0.86], rise = 0.006 * Math.sin(t * 1.3), up = 1.66 + rise, y = -0.62;
          put(out ? 'reader-out' : 'reader', -0.10, y, up, tint, { pivot: [0.42 / 1.1, 0] });
          if (done) put('book-shut', 0.26, y - 0.02, up + 0.42, tint);
          else {
            const bx = 0.30, bz = up + 0.40; put('book', bx, y - 0.02, bz, tint);
            // a page goes over about every three quarters of a minute
            const every = 46, k = Math.floor(t / every), a = k * every + 6 + 30 * hash(k, 727), u = clamp((t - a) / 1.3); if (u > 0 && u < 1 && !out) { const c = Math.cos(Math.PI * u * u * (3 - 2 * u)); put('book-leaf', bx, y - 0.03, bz + 0.06 + 0.05 * Math.sin(Math.PI * u), tint, { pivot: [0, 0], wide: Math.max(0.03, Math.abs(c)), flip: c < 0 }); }
          }
          // their own small lamp, so the page is light when the carriage is not
          glows.push({ o: at(0.22, y + 0.1, 2.72), U: [1.7, 0, 0], V: [0, 0, 1.7], at: [0.5, 0.5], kind: KIND.glow, tint: [0.34, 0.24, 0.11] });
        } else {
          const level = train.bistro(place), here = smooth(0.35, 0.75, level); if (here < 0.02) continue; const tint: Rgb = [level, 0.95 * level, 0.88 * level];
          for (const q of [0, 1]) {
            const side = q ? 1 : -1, x = side * 0.70, y = -0.50, up = 1.56 + 0.005 * Math.sin(t * 1.4 + q), sip = now(t + q * 13, 31, 4.6, 1.3, 731 + q), nod = 0.018 * noise(t / 1.7, 733 + q) + 0.05 * sip;
            put(`diner-${q}`, x, y, up, tint, { pivot: [0.36 / 0.8, 0], turn: -nod, flip: q === 1, alpha: here });
            put(`diner-${q}-arm`, x - side * 0.05, y - 0.02, up + 0.32, tint, { pivot: [0.08 / 0.56, 0.10 / 0.36], turn: 0.02 + 1.16 * sip, flip: q === 1, alpha: here });
          }
        }
      }
    },
  };
}
