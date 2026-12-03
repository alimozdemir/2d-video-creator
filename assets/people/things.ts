/** What people carry, painted like them. (x, y) is the middle of the hand that holds it. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { circle, ellipse, times } from '../kit.ts';
import type { Brush, Pt } from './brush.ts';

export function things(t: StyleTokens, b: Brush) {
  const m = t.material, o = t.shading.opacity, plain = (color: string): Tone => ({ light: color, base: color, shade: color });
  const dim = (pts: Pt[], w: number) => b.sweep(pts, w, t.color.ink, o.shadow);

  /** A paper cup, 11 cm tall. Its rim is 6.4 above the hand. */
  const cup = (x: number, y: number, color: string) => b.form([[x - 4, y + 6.4, 1], [x + 4, y + 6.4, 1], [x + 3, y - 5, 1], [x - 3, y - 5, 1]], { tone: plain(color), size: 1, folds: 0, rim: false, over: dim([[x + 2.8, y + 6], [x + 2.2, y - 5]], 2.6) + b.sweep([[x - 2.4, y + 5], [x - 1.8, y - 4]], 0.8, m.ceramic.light, o.glow) }) + b.form([[x - 4.5, y + 7.4], [x, y + 8], [x + 4.5, y + 7.4], [x + 4.4, y + 5.9], [x, y + 5.4], [x - 4.4, y + 5.9]], { tone: m.ceramic, size: 0.8, folds: 0, lie: 90 });

  const gift = (x: number, y: number, W: number, H: number, color: string) => b.form([[x - W / 2, y + H / 2, 1], [x + W / 2, y + H / 2 + 0.4, 1], [x + W / 2 - 0.4, y - H / 2, 1], [x - W / 2 + 0.3, y - H / 2 - 0.3, 1]], { tone: plain(color), size: 1.8, folds: 0, over: dim([[x + W * 0.4, y + H], [x + W * 0.4, y - H]], W * 0.34) + dim([[x - W, y - H * 0.46], [x + W, y - H * 0.46]], 3) + b.sweep([[x - W * 0.4, y + H], [x - W * 0.42, y - H]], 2, m.ceramic.light, o.glass) + b.sweep([[x, y + H * 2], [x, y - H * 2]], 3, m.ceramic.base) + b.sweep([[x - W * 2, y], [x + W * 2, y]], 2.8, m.ceramic.base) + dim([[x + W * 0.42, y + H], [x + W * 0.42, y - H]], 4) })
    + b.form([[x, y + H / 2], [x - 5, y + H / 2 + 5], [x - 8, y + H / 2 + 2], [x - 4, y + H / 2 - 0.4]], { tone: m.ceramic, size: 0.8, folds: 0.3 }) + b.form([[x, y + H / 2], [x + 5, y + H / 2 + 5], [x + 8, y + H / 2 + 2], [x + 4, y + H / 2 - 0.4]], { tone: m.ceramic, size: 0.8, folds: 0.3, lift: -0.2 });

  /** Hangs from the hand by its ring. */
  const lantern = (x: number, y: number) => circle(x, -(y - 15), 15, t.color.glow, { opacity: o.shadow, filter: 'url(#§b4)' }) + circle(x, -(y - 15), 10, t.color.glow, { opacity: o.glow, filter: 'url(#§b3)' }) + b.sweep([[x - 4.6, y - 7], [x - 3, y], [x, y + 1.6], [x + 3, y], [x + 4.6, y - 7]], 0.8, m.iron.shade) + b.form([[x - 5.6, y - 9, 1], [x + 5.6, y - 9, 1], [x + 5, y - 23, 1], [x - 5, y - 23, 1]], { tone: plain(t.color.windowLit), size: 1.2, folds: 0, rim: false, over: ellipse(x, -(y - 17), 2.6, 5, t.color.bulb) }) + b.form([[x, y - 4], [x + 7, y - 9, 1], [x - 7, y - 9, 1]], { tone: m.iron, size: 1, folds: 0 }) + [-5.3, 0, 5.3].map((q) => b.sweep([[x + q, y - 8.6], [x + q * 0.94, y - 23.4]], 1, m.iron.shade)).join('') + b.sweep([[x - 7, y - 23.4], [x + 7, y - 23.4]], 2.2, m.iron.base);

  /** Shopping: a paper bag, a wicker basket around 1900, a string-handled box in the fifties, plastic in the nineties. */
  function bag(x: number, y: number, seed: number): string {
    const handle = (w: number, color: string) => b.sweep([[x - w, y - 12], [x - w * 0.6, y - 2], [x, y + 1], [x + w * 0.6, y - 2], [x + w, y - 12]], 1, color), top = y - 11;
    if (t.theme === '1900s') return handle(9, m.woodDark.base) + b.form([[x - 12, top], [x + 12, top], [x + 10, top - 14], [x - 10, top - 14]], { tone: m.straw, size: 1.4, folds: 0.1, over: times(5, (i) => dim([[x - 13, top - 2 - i * 2.8], [x + 13, top - 2 - i * 2.8]], 0.8)) + times(9, (i) => dim([[x - 12 + i * 3, top], [x - 10 + i * 2.5, top - 14]], 0.6)) }) + b.sweep([[x - 12.6, top], [x + 12.6, top]], 2.4, m.straw.light) + [-6, 0, 6].map((q, i) => circle(x + q, -(top + 2.4), 3, [m.fabricA.base, m.paper.base, m.fabricA.light][i])).join('');
    if (t.theme === '1990s') return b.form([[x - 3, y - 1], [x + 3, y - 1], [x + 9, top - 6], [x + 11, top - 22], [x, top - 26], [x - 11, top - 22], [x - 9, top - 6]], { tone: m.ceramic, size: 1.8, folds: 0.5, over: b.sweep([[x - 8, top - 13], [x + 8, top - 13]], 4, t.accents[seed % 5]) + dim([[x + 6, top], [x + 8, top - 22]], 4) });
    const tone = t.theme === '1950s' ? plain(t.accents[seed % 5]) : m.wood, H = t.theme === '1950s' ? 17 : 27, W = t.theme === '1950s' ? 14 : 11.5;
    return handle(6, m.woodDark.shade) + (t.theme === '1950s' ? '' : b.form([[x - 7, top + 4], [x - 1, top + 6], [x + 2, top + 3], [x + 8, top + 5], [x + 8, top - 2], [x - 7, top - 2]], { tone: m.paper, size: 1, folds: 0.3 })) + b.form([[x - W, top, 1], [x + W, top + 0.3, 1], [x + W - 0.4, top - H, 1], [x - W + 0.4, top - H - 0.3, 1]], { tone, size: 1.8, folds: 0.15, over: dim([[x + W * 0.7, top + 2], [x + W * 0.7, top - H]], W * 0.6) + (t.theme === '1950s' ? b.sweep([[x, top + 1], [x, top - H]], 1, m.ceramic.light) + b.sweep([[x - W, top - H / 2], [x + W, top - H / 2]], 1, m.ceramic.light) : b.sweep([[x, top - 7], [x - 5, top - 16]], 3.4, m.fir.base) + b.sweep([[x, top - 7], [x + 5, top - 16]], 3.4, m.fir.shade) + b.sweep([[x, top - 14], [x, top - 20]], 1.6, m.woodDark.base)) });
  }

  /** A bent pipe clenched at `mouth`, seen from the front: the stem drops to the side `q`, the briar bowl hangs beside the chin. `s` is the size of the head. */
  function pipe({ mouth: [x, y], q, s }: { mouth: readonly [number, number]; q: 1 | -1; s: number }): string {
    const P = (dx: number, dy: number, c?: 1): Pt => [x + q * dx * s, y + dy * s, c], [bx, top] = P(PIPE_BOWL[0], PIPE_BOWL[1]), r = 1.45 * s, low = y - 7.6 * s;
    const bowl = b.form([[bx - r, top, 1], [bx + r, top, 1], [bx + r * 1.08, top - 2.2 * s], [bx + r * 0.8, low + 0.8 * s], [bx, low], [bx - r * 0.8, low + 0.8 * s], [bx - r * 1.08, top - 2.2 * s]], { tone: m.woodDark, size: 0.7 * s, folds: 0, lie: 0, over: b.sweep([[bx - r * 0.55, top - 0.6 * s], [bx - r * 0.6, low + 1.4 * s]], 0.5 * s, m.wood.light, o.glow) + dim([[bx + r * 0.6, top - 0.4 * s], [bx + r * 0.5, low + 1 * s]], 0.9 * s) });
    const stem = b.sweep([P(-0.4, 0.1), P(1.4, -0.7), P(2.6, -2.2), P(3.3, -4.6)], 0.95 * s, t.color.ink) + b.sweep([P(0.2, 0.25), P(1.5, -0.4), P(2.4, -1.6)], 0.3 * s, m.ceramic.light, o.glass);
    return stem + bowl + ellipse(bx, -top, r * 0.98, 0.42 * s, t.color.ink) + ellipse(bx, -top + 0.05 * s, r * 0.6, 0.22 * s, t.color.glow, { opacity: o.glow });
  }

  /** A walking stick, its crook in the fist around (x, y), its rubber tip on the ground at `tipX`. The crook runs outward through the fist, and its end hooks down beside the knuckles. */
  function cane(x: number, y: number, tipX: number): string {
    const crook: Pt[] = [[x, y - 3], [x + 0.6, y + 0.2], [x + 3, y + 1.4], [x + 5.6, y + 0.6], [x + 6.6, y - 1.6], [x + 6.4, y - 4.2]];
    const shaft = b.form([[x - 1.05, y + 1.2], [x + 1.05, y + 1.2], [tipX + 1, 3.6], [tipX - 1, 3.6]], { tone: m.woodDark, size: 0.6, folds: 0, rim: false, over: b.sweep([[x - 0.5, y], [tipX - 0.5, 4]], 0.5, m.woodDark.light, o.glow) + dim([[x + 0.7, y], [tipX + 0.7, 4]], 0.6) });
    const tip = b.form([[tipX - 1.15, 4, 1], [tipX + 1.15, 4, 1], [tipX + 1.2, 0, 1], [tipX - 1.2, 0, 1]], { tone: m.iron, size: 0.5, folds: 0, rim: false });
    return b.sweep(crook, 2.3, m.woodDark.base) + b.sweep(crook.slice(0, 4), 0.7, m.woodDark.light, o.glow) + shaft + tip;
  }

  /** Paper in another color than the coat and the scarf behind it. */
  const wrapping = (coat: number, accent: number) => { const own = [0, 3, 1, 2, 4, 5][coat]; return t.accents[[accent + 2, accent + 3, accent + 4].map((i) => i % 5).find((i) => i !== own && i !== accent)!]; };
  return { cup, gift, lantern, bag, wrapping, pipe, cane };
}

/** The top of the pipe's bowl from the mouth, in head units across (toward the side it hangs) and up. Smoke rises from here. */
export const PIPE_BOWL = [4.8, -2.8] as const;

/** Where a front-facing head holds its pipe: the corner of the mouth on the side the face turns to. Same frame as `HeadLook`. */
export function pipeAt(look: { x: number; y: number; scale: number; look: number }) {
  const s = look.scale, f = look.look * 2.5, q: 1 | -1 = look.look >= 0 ? 1 : -1, mouth = [look.x + (f + q * 1.6) * s, look.y - 6.6 * s] as const;
  return { mouth, q, s, smoke: [mouth[0] + q * PIPE_BOWL[0] * s, mouth[1] + PIPE_BOWL[1] * s] as const };
}
