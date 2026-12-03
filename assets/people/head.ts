/** Heads: skull, face, hair and hats. `y` is measured from the eye line, 1 unit = 1 cm on an adult. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { circle, ellipse, times } from '../kit.ts';
import type { Brush, Pt } from './brush.ts';
import type { HatShape } from './outfit.ts';

export interface HeadLook {
  x: number; y: number; scale: number;
  hat: HatShape; hatTone: Tone;
  /** `updo` and `set` are the turn of the century and the fifties. */
  hair: 'short' | 'long' | 'braid' | 'updo' | 'set';
  hairTone: Tone; coat: Tone; accent: string;
  woman: boolean; child: boolean; beard: boolean;
  /** Where the face points, -1..1. */
  look: number;
  moustache?: boolean;
  /** Eyes closed, and no mouth: the singer's mouth is a part of its own. */
  singing?: boolean;
  /** Looking down at something. */
  down?: boolean;
  /** Lines of age: around the eyes, from the nose to the mouth, across the forehead. */
  old?: boolean;
  seed: number;
}

export function heads(t: StyleTokens, b: Brush) {
  const m = t.material, o = t.shading.opacity;

  function front(p: HeadLook) {
    const s = p.scale, P = (x: number, y: number, c?: 1): Pt => [p.x + x * s, p.y + y * s, c], at = (x: number, y: number) => [p.x + x * s, -(p.y + y * s)] as const;
    const noseX = (f: number) => f * 1.25;
    const f = p.look * 2.5, soft = p.child ? 1 : 0, jaw = p.woman ? 0.9 : 1, W = 7.5 + soft * 0.5, side = p.look >= 0 ? 1 : -1;
    const mark = (pts: Pt[], w: number, color: string, opacity?: number) => b.sweep(pts, w * s, color, opacity);

    // ---- the skull turns a little with the look: the far cheek gets narrower
    const face: Pt[] = [P(0, 11.5), P(5.4, 9.6), P(W, 4), P(W - 0.1 + f * 0.06, -1), P(W - 1 + f * 0.1, -5.2 + soft), P(4.3 * jaw + f * 0.3, -9), P(1.8 * jaw + f * 0.4, -11.2 + soft * 0.6), P(-1.8 * jaw + f * 0.4, -11.2 + soft * 0.6), P(-4.3 * jaw + f * 0.3, -9), P(-W + 1 + f * 0.1, -5.2 + soft), P(-W + 0.1 + f * 0.06, -1), P(-W, 4), P(-5.4, 9.6)];
    const ear = (q: number) => ellipse(...at(q * (W - 0.1) - f * 0.25, -1.6), 1.3 * s, 2.6 * s, q < 0 ? m.skin.base : m.skin.shade);
    // the side of the head away from the light, the cheekbone, and the shadow of the brow
    let on = b.sweep([P(6.9 + f * 0.4, 8), P(6.2 + f * 0.45, 2), P(6.6 + f * 0.4, -3), P(4.4 + f * 0.4, -9.6)], 4.6 * s, m.skin.shade, o.glow) + b.sweep([P(8, 5), P(7.8, -2), P(6, -9)], 3.6 * s, m.skin.shade);
    on += mark([P(-5.4 + f, -8), P(f, -11.6 + soft * 0.6), P(5 + f, -8.2)], 2.4, m.skin.shade, o.glow);
    for (const q of [-1, 1]) {
      const ex = f + q * (3.25 - Math.abs(f) * (q === side ? 0.16 : 0.02)), w = q === side ? 1 - Math.abs(p.look) * 0.2 : 1;
      on += ellipse(...at(ex + q * 0.1, 0.8), 2.5 * s * w, 1.6 * s, m.skin.shade, { opacity: o.glow, filter: 'url(#§b1)' }); // socket
      if (p.singing) on += ellipse(...at(ex, -0.2), 1.5 * s * w, 0.9 * s, m.skin.light, { opacity: o.glow }) + mark([P(ex - 1.7 * w, 0), P(ex, -0.9), P(ex + 1.7 * w, 0)], 0.6, m.hair.shade);
      else {
        on += ellipse(...at(ex, -0.2), 1.35 * s * w, 0.62 * s * (p.child ? 1.25 : 1), m.ceramic.base) + ellipse(...at(ex + p.look * 0.35, -0.1), 0.78 * s, (p.child ? 0.86 : 0.7) * s, p.seed % 3 ? m.hair.base : m.clothBottom.shade) + circle(...at(ex + p.look * 0.35, 0), 0.42 * s, t.color.ink) + circle(...at(ex + p.look * 0.35 - 0.26, 0.26), 0.2 * s, m.ceramic.light);
        on += mark([P(ex - q * 1.6 * w, -0.4), P(ex - q * 0.3, 0.6), P(ex + q * 1.2 * w, 0.4), P(ex + q * 1.9 * w, -0.2)], p.woman ? 0.7 : 0.5, m.hair.shade) + mark([P(ex - 1.4 * w, -1.1), P(ex, -1.4), P(ex + 1.4 * w, -1)], 0.4, m.skin.shade);
      }
      on += mark([P(ex - q * 1.7, p.child ? 3 : 2.6), P(ex + q * 0.3, p.child ? 3.6 : 3.2), P(ex + q * (p.child ? 2 : 2.4) * w, p.child ? 2.8 : 2)], p.woman || p.child ? 0.55 : 0.78, p.hairTone.shade, p.child ? o.glow : undefined);
      on += ellipse(...at(f * 0.9 + q * 4.2, -3.6), 2.4 * s * w, 1.6 * s, m.fabricA.light, { opacity: p.woman || p.child ? o.shadow : o.faint, filter: 'url(#§b1)' }); // cold cheeks
      if (p.old) {
        const xo = ex + q * 1.9 * w;
        on += mark([P(ex - 1.5 * w, -1.9), P(ex, -2.6), P(ex + 1.5 * w, -1.9)], 0.45, m.skin.shade, o.glow) // the skin sags under the eye
          + [0.5, -0.1, -0.7].map((y, i) => mark([P(xo + q * 0.2, y * 0.6), P(xo + q * (1.3 + (i % 2) * 0.3), y * 1.6)], 0.3, m.skin.shade, o.glow)).join(''); // crow's feet
        on += mark([P(noseX(f) + q * 1.9, -2.9), P(noseX(f) + q * 2.9, -5), P(f + q * 3.3, -7.8)], 0.55, m.skin.shade, o.glow); // nose to mouth
      }
    }
    if (p.old) on += [5.2, 6.4].map((y, i) => mark([P(-3.8 + f * 0.5, y - 0.3), P(-1 + f * 0.5, y + 0.1 + i * 0.1), P(1.4 + f * 0.5, y), P(3.8 + f * 0.5, y - 0.4)], 0.35, m.skin.shade, o.glow)).join('');
    // nose: lit ridge, shaded side, nostrils and the shadow under it
    const nx = f * 1.25, nl = p.child ? 3.2 : 4.1;
    on += mark([P(nx * 0.9 + 1.3, 1.6), P(nx + 1.2, -1.4), P(nx + 1.9, -nl + 0.2)], 1.5, m.skin.shade, o.glow) + mark([P(nx * 0.9 - 0.2, 1), P(nx - 0.1, -nl + 1.2)], 1, m.skin.light) + ellipse(...at(nx - 0.1, -nl + 0.4), 1.25 * s, 1 * s, m.skin.light) + ellipse(...at(nx + 0.1, -nl + 0.2), 1.5 * s, 1.1 * s, m.fabricA.light, { opacity: o.faint });
    on += mark([P(nx - 1.7, -nl - 0.2), P(nx, -nl - 0.8), P(nx + 1.9, -nl - 0.1)], 0.7, m.skin.shade) + mark([P(nx - 1, -nl - 0.9), P(nx + 0.4, -nl - 1.4), P(nx + 1.6, -nl - 0.9)], 1, m.skin.shade, o.glow);
    // mouth
    const my = p.child ? -6 : -7, mw = p.woman || p.child ? 2 : 2.4;
    if (!p.singing) on += mark([P(f - mw, my + 0.6), P(f - 0.6, my + 0.7), P(f, my + 0.5), P(f + 0.6, my + 0.7), P(f + mw, my + 0.6)], 0.9, p.woman ? m.fabricA.shade : m.skin.shade) + mark([P(f - mw * 0.8, my - 0.3), P(f, my - 0.9), P(f + mw * 0.8, my - 0.3)], 1.1, p.woman ? m.fabricA.base : m.fabricA.light, o.glow) + mark([P(f - mw - 0.4, my + 0.8), P(f - 1, my + 0.1), P(f + 1, my + 0.1), P(f + mw + 0.4, my + 0.8)], 0.28, m.hair.shade) + mark([P(f - 1.2, my - 2), P(f + 1.2, my - 2)], 0.8, m.skin.shade, o.glow);
    if (p.beard) {
      const beard: Pt[] = [P(-W + 0.3, -1), P(-5.4 + f, -4.6), P(-3 + f, -5.4), P(f, -4.9), P(3 + f, -5.4), P(5.4 + f, -4.6), P(W - 0.3, -1), P(W - 0.3, -7), P(4.6 + f * 0.5, -12.4), P(f * 0.6, -14), P(-4.6 + f * 0.5, -12.4), P(-W + 0.3, -7)];
      return { face, ear, on, beard: b.form(beard, { tone: p.hairTone, size: 0.9 * s, long: 4, folds: 0.35, rim: false }) + mark([P(f - 1.8, my + 0.2), P(f, my - 0.5), P(f + 1.8, my + 0.2)], 1, m.fabricA.shade) + mark([P(f - 3.8, my - 0.6), P(f - 1.2, my + 1.5), P(f, my + 1.2), P(f + 1.2, my + 1.5), P(f + 3.8, my - 0.6)], 1.3, p.hairTone.base) };
    }
    const whisker = p.moustache ? mark([P(f - 4.6, my + 0.2), P(f - 1.8, my + 1.9), P(f, my + 1.5)], 1.5, p.hairTone.base) + mark([P(f + 4.6, my + 0.2), P(f + 1.8, my + 1.9), P(f, my + 1.5)], 1.5, p.hairTone.shade) : '';
    return { face, ear, on, beard: whisker };
  }

  function hairFront(p: HeadLook): { behind: string; over: string } {
    const s = p.scale, P = (x: number, y: number, c?: 1): Pt => [p.x + x * s, p.y + y * s, c], h = p.hairTone, f = p.look * 1.4, W = 7.6 + (p.child ? 0.5 : 0);
    let behind = '', over = '';
    if (p.hair === 'long') {
      behind = b.form([P(0, 11), P(W + 0.6, 6), P(W + 2.2, -4), P(W + 3, -14), P(W + 1.6, -22), P(5, -24), P(0, -20), P(-5, -24), P(-W - 2, -21.5), P(-W - 3, -13), P(-W - 2, -4), P(-W - 0.6, 6)], { tone: h, size: 1.3 * s, long: 8, folds: 0.4 });
      const part = (p.seed % 2 ? 1.6 : -1.6) + f;
      over = [-1, 1].map((q) => b.form([P(part, 13.2), P(q * 4.4 + part * 0.4, 12.6), P(q * (W + 0.2), 7.6), P(q * (W + 1.6), 1), P(q * (W + 1.9), -7), P(q * (W + 2.3), -15), P(q * (W - 0.4), -19.6), P(q * (W - 2.2), -15), P(q * (W - 0.3), -7), P(q * (W - 0.8), 0), P(q * (W - 2.4), 5), P(part, 9.4)], { tone: h, size: 1.1 * s, long: 8, folds: 0.45, lift: q < 0 ? 0.1 : -0.1, over: times(5, (i) => b.sweep([P(part, 11 + i * 0.3), P(q * (4.5 + i * 0.7), 9.4 + i * 0.5), P(q * (W - 0.6 + i * 0.4), 1), P(q * (W - 0.4 + i * 0.4), -12)], 0.5 * s, i % 2 ? h.shade : h.light, o.glow)) })).join('');
    } else if (p.hair === 'updo') {
      over = b.form([P(-W + 0.4, -2), P(-W - 2.2, 3), P(-W - 1.4, p.hat === 'none' ? 9.6 : 7), P(-4, p.hat === 'none' ? 14.6 : 11), P(4, p.hat === 'none' ? 14.6 : 11), P(W + 1.4, p.hat === 'none' ? 9.6 : 7), P(W + 2.2, 3), P(W - 0.4, -2), P(W - 1.4, 3), P(4, 7), P(f, 7.6), P(-4, 7), P(-W + 1.4, 3)], { tone: h, size: 1.1 * s, long: 5, folds: 0.6, over: times(9, (i) => { const q = -1 + i / 4; return b.sweep([P(q * 5, 7 - q * q * 3), P(q * 8.4, 10 - q * q * 5), P(q * 5, 14.2)], 0.6 * s, i % 2 ? h.shade : h.light, o.glow); }) }) + (p.hat === 'none' ? b.form([P(-4, 14), P(-3.6, 17), P(0, 18.4), P(3.6, 17), P(4, 14)], { tone: h, size: 0.9 * s, folds: 0.5 }) : '');
    } else if (p.hair === 'set') {
      const wave = (q: number) => b.form([P(q * (W - 1.6), 5), P(q * (W + 1.2), 4.4), P(q * (W + 2.4), 1), P(q * (W + 1.6), -1.8), P(q * (W + 3), -4.6), P(q * (W + 2.6), -8.6), P(q * (W - 0.4), -11), P(q * (W - 3), -10), P(q * (W - 1), -7.6), P(q * (W - 0.6), -4), P(q * (W - 1.6), -1)], { tone: h, size: 1 * s, folds: 0.6, lift: q < 0 ? 0.12 : -0.12, over: [1.4, -2.6, -6.4].map((y) => b.crease([P(q * (W - 2), y - 0.6), P(q * W, y + 0.8), P(q * (W + 3), y - 0.8)], 0.7 * s, h)).join('') });
      behind = b.form([P(0, 11), P(W + 2, 4), P(W + 3, -6), P(W, -11.5), P(0, -10), P(-W, -11.5), P(-W - 3, -6), P(-W - 2, 4)], { tone: h, size: 1.2 * s, folds: 0.5, lift: -0.2 });
      over = b.form([P(-W + 0.6, 0), P(-W - 1.6, 4), P(-W, 10), P(-4, 13.4), P(4, 13.4), P(W, 10), P(W + 1.6, 4), P(W - 0.6, 0), P(W - 1.6, 4.4), P(4 + f, 8), P(-3 + f, 6.4), P(-W + 1.6, 4)], { tone: h, size: 1.1 * s, folds: 0.6 }) + wave(-1) + wave(1);
    } else {
      const man = !p.woman && !p.child, side = p.seed % 2 ? 1 : -1, high = man ? 13.8 : 13;
      const cap: Pt[] = [P(-W - 0.1, -2.6), P(-W - 0.8, 4), P(-6.4, 10.8), P(-2, high), P(3, high - 0.3), P(6.8, 10.4), P(W + 0.8, 4), P(W + 0.1, -2.6), P(W - 0.7, 0.4), P(W - 1.3, 4.2), P(5 + f * 0.5, 7), P(side * 3 + f, 7.8), P(-side * 1.5 + f, 6.4), P(-5 + f * 0.5, 6.8), P(-W + 1.3, 4.2), P(-W + 0.7, 0.4)];
      const root = side * 3.4 + f, comb = (q: number, n: number) => times(n, (i) => b.sweep([P(root, 8.2 + i * 0.5), P(root + q * (2 + i * 0.8), 10.6 + i * 0.35), P(root + q * (6 + i * 0.5), 7.4 + i * 0.7), P(root + q * (7.4 + i * 0.3), 3 + i)], 0.5 * s, i % 3 ? h.shade : h.light, i % 3 ? undefined : o.glow));
      over = b.form(cap, { tone: h, size: 1 * s, long: 5, folds: 0.5, over: p.hat === 'none' ? comb(-side, 9) + comb(side, 4) : '' });
      if (p.hair === 'braid') { const x = -(W - 0.2); over += times(6, (i) => b.form([P(x - 0.2, -6.4 - i * 3.3), P(x + 2.1, -8 - i * 3.3), P(x + 1.4, -10.6 - i * 3.3), P(x, -11.4 - i * 3.3), P(x - 1.6, -10.4 - i * 3.3), P(x - 2.2, -8 - i * 3.3)], { tone: h, size: 0.7 * s, long: 4, folds: 0.3, lie: i % 2 ? 35 : -35 })) + b.sweep([P(x - 1.4, -29), P(x + 1.4, -29)], 1.4 * s, p.accent) + b.form([P(x - 0.9, -29.6), P(x + 0.9, -29.6), P(x + 1.6, -33), P(x, -35), P(x - 1.5, -33)], { tone: h, size: 0.7 * s, folds: 0.4 }); }
    }
    return { behind, over };
  }

  /** Hats fit a skull `W` wide on each side of `cx`. `face` is the side the face is on, 0 from the front. */
  function hat(p: HeadLook, view: 'front' | 'back' | 'side'): string {
    const s = p.scale, side = view === 'side', cx = side ? -0.9 : 0, W = (side ? 9.9 : 8.3) + (p.child ? 0.5 : 0), P = (x: number, y: number, c?: 1): Pt => [p.x + (x + cx) * s, p.y + y * s, c], at = (x: number, y: number) => [p.x + (x + cx) * s, -(p.y + y * s)] as const, h = p.hatTone, f = view === 'front' ? p.look * 2 : 0;
    const shadow = view === 'back' ? '' : b.soft(b.trace([P(-W + 1.4, 3), P(0, 1.8), P(W - 1, 3)], 2.4 * s), t.color.ink, 1, o.glow);
    const dim = (pts: Pt[], w: number, k = o.shadow) => b.sweep(pts, w * s, t.color.ink, k);
    /** A brim, seen from slightly above: its far half goes behind the crown. */
    const brim = (w: number, y: number, tone: Tone, curl = 0, thick = 1.3) => b.form([P(-w, y + curl), P(-w * 0.6, y - thick), P(f * 0.4, y - thick * 1.5), P(w * 0.6, y - thick), P(w, y + curl), P(w * 0.6, y + thick * 0.8 + curl * 0.3), P(0, y + thick), P(-w * 0.6, y + thick * 0.8 + curl * 0.3)], { tone, size: 1.2 * s, lie: 90, folds: 0.1, over: dim([P(-w, y - 0.6 + curl), P(0, y - thick * 1.4), P(w, y - 0.6 + curl)], 0.9) });
    const beneath = (w: number) => (view === 'back' ? '' : b.soft(b.trace([P(-w, 2.6), P(0, 0.8), P(w, 2.6)], 3.6 * s), t.color.ink, 1, o.glow));
    switch (p.hat) {
      case 'bobble': case 'beanie': {
        const top = p.hat === 'bobble' ? 15.5 : 16.2, crown: Pt[] = [P(-W, 4), P(-W + 0.2, 9), P(-5.2, top - 1.8), P(p.hat === 'beanie' ? (side ? -1.6 : 1.4) : 0, top), P(5.4, top - 1.6), P(W - 0.2, 9), P(W, 4)];
        const ribs = times(9, (i) => { const q = -1 + (i + 0.5) / 4.5; return dim([P(q * W, 4), P(q * W * 0.93, 10), P(q * 2.2, top + 0.4)], 0.55); });
        const band = p.hat === 'bobble' ? m.ceramic : p.coat, cuff: Pt[] = [P(-W - 0.7, 3.2), P(-W - 0.6, 7.6), P(0, 8.6), P(W + 0.6, 7.6), P(W + 0.7, 3.2), P(W * 0.5, 2.3), P(0, 2), P(-W * 0.5, 2.3)];
        return shadow + b.form(crown, { tone: h, size: 1.2 * s, folds: 0.1, rim: false, over: ribs + dim([P(W * 0.75, 4), P(W * 0.72, 10), P(3.4, top)], 4.6) + b.sweep([P(-W * 0.62, 8), P(-W * 0.5, 12), P(-2.6, top - 1)], 2 * s, m.ceramic.light, o.glass) })
          + b.form(cuff, { tone: band, size: 1 * s, folds: 0.1, over: times(13, (i) => b.sweep([P(-W + (i * W) / 6, 2), P(-W + (i * W) / 6, 8.4)], 0.45 * s, band.shade)) }) + (p.hat === 'bobble' ? pompom(...at(side ? -1 : 0, top + 2.4), 3.6 * s) : '');
      }
      case 'fur': return shadow + pelt([P(-W - 1.4, 3), P(-W - 1.8, 8), P(-7, 13.4), P(0, 14.8), P(7, 13.4), P(W + 1.8, 8), P(W + 1.4, 3), P(5, 2.2), P(0, 2.6), P(-5, 2.2)], m.woodDark, s, [p.x + cx * s, p.y + 7 * s]);
      case 'brimmed': return beneath(W) + brim(W * 1.95, 7.4, h, 1.2, 2.2) + b.form([P(-W * 0.8, 8), P(-W * 0.84, 12), P(-W * 0.6, 15.4), P(0, 16.2), P(W * 0.6, 15.4), P(W * 0.84, 12), P(W * 0.8, 8), P(0, 6.8)], { tone: h, size: 1.2 * s, folds: 0.15, over: dim([P(W * 0.6, 7), P(W * 0.5, 15)], 4) }) + b.sweep([P(-W * 0.82, 9), P(0, 7.8), P(W * 0.82, 9)], 2 * s, p.accent) + [[-5.4, 10.6, 2], [-8.4, 10, 1.7], [-6.8, 12.8, 1.8]].map(([x, y, r], i) => pompomLike(...at(x, y), r * s, [p.accent, m.ceramic.light, m.fabricA.light][i])).join('') + b.sweep([P(-8, 12), P(-4, 18.5), P(5, 19.5)], 2.4 * s, m.ceramic.base) + b.sweep([P(-8, 12), P(-4, 18.5), P(5, 19.5)], 0.4 * s, m.ceramic.shade);
      case 'bowler': return beneath(W) + b.form([P(-W * 0.92, 6.6), P(-W * 0.94, 11), P(-W * 0.6, 15.8), P(0, 17), P(W * 0.6, 15.8), P(W * 0.94, 11), P(W * 0.92, 6.6), P(0, 5.4)], { tone: h, size: 1.2 * s, folds: 0.05, warm: true, over: b.sweep([P(-W, 7.8), P(0, 6.6), P(W, 7.8)], 2 * s, t.color.ink) }) + brim(W * 1.36, 6, h, 1.5, 1);
      case 'fedora': return beneath(W) + b.form([P(-W * 0.92, 6.4), P(-W * 0.9, 12), P(-W * 0.62, 16.4), P(-1.4, 14.9, side ? undefined : 1), P(W * 0.62, 16.2), P(W * 0.9, 12), P(W * 0.92, 6.4), P(0, 5.2)], { tone: h, size: 1.2 * s, folds: 0.1, warm: true, over: dim([P(-2, 15), P(-1, 10.5)], 1.6) + b.sweep([P(-W, 8), P(0, 6.8), P(W, 8)], 2.8 * s, t.color.ink) }) + brim(W * 1.5, 5.8, h, side ? 0.4 : -0.2, 1.4);
      case 'flatcap': { const d = side ? 1 : 0; return shadow + b.form([P(-W - 0.4, 5), P(-W - 0.2, 10), P(-5, 13.6), P(3 + d * 3, 13), P(W + 1 + d * 1.6, 9), P(W + 0.6 + d * 2.2, 5.4), P(0, 4.2)], { tone: h, size: 1.4 * s, folds: 0.25, warm: true, over: b.sweep([P(0, 13.6), P(-4, 9), P(-5.4, 4.6)], 0.5 * s, h.shade) + b.sweep([P(0, 13.6), P(4, 9), P(5.4, 4.6)], 0.5 * s, h.shade) }) + (view === 'back' ? '' : side ? b.form([P(W - 4, 5.6), P(W + 2, 6.4), P(W + 4.8, 4.2), P(W - 1, 3.6)], { tone: h, size: 1 * s, folds: 0, lie: 90 }) : b.form([P(-W + 1.4 + f, 5.4), P(f, 6), P(W - 1.4 + f, 5.4), P(W - 2.6 + f, 3.2), P(f * 1.4, 2.4), P(-W + 2.6 + f, 3.2)], { tone: h, size: 1 * s, folds: 0, lift: -0.3 })); }
      case 'pillbox': return b.form([P(-W * 0.72, 9), P(-W * 0.72, 13), P(0, 14.6), P(W * 0.72, 13), P(W * 0.72, 9), P(0, 7.8)], { tone: h, size: 1.2 * s, folds: 0.05, over: dim([P(W * 0.5, 8), P(W * 0.5, 14)], 3) + b.sweep([P(-W, 12), P(0, 13.4), P(W, 12)], 0.5 * s, h.light) }) + b.sweep([P(-W * 0.6, 8.8), P(0, 7.9), P(W * 0.6, 8.8)], 0.8 * s, h.shade);
      case 'cap': { const peak = view === 'back' ? b.form([P(-3.4, 5), P(-2.4, 7.4), P(2.4, 7.4), P(3.4, 5)], { tone: p.hairTone, size: 0.8 * s, folds: 0.3 }) : side ? b.form([P(W - 4, 6), P(W + 2, 6.4), P(W + 8, 4.2), P(W + 7, 3.4), P(W - 1, 4)], { tone: h, size: 1 * s, folds: 0, lie: 90 }) : b.form([P(-W + 1 + f, 6.2), P(f, 7), P(W - 1 + f, 6.2), P(W - 1.4 + f * 1.4, 3.2), P(f * 1.8, 1.8), P(-W + 1.4 + f * 1.4, 3.2)], { tone: h, size: 1 * s, folds: 0, lift: -0.25 });
        return (view === 'back' ? '' : beneath(W)) + b.form([P(-W, 4.4), P(-W, 9), P(-5.6, 13.8), P(0, 15), P(5.6, 13.8), P(W, 9), P(W, 4.4), P(0, 5.2)], { tone: h, size: 1.3 * s, folds: 0.06, over: [-5, 0, 5].map((x) => b.sweep([P(0, 15), P(x * 0.8, 11), P(x, 4.4)], 0.4 * s, t.color.ink, o.glow)).join('') + (view === 'front' ? b.sweep([P(-2.4 + f, 9.6), P(2.4 + f, 9.6)], 3.2 * s, m.ceramic.light) : '') }) + peak + circle(...at(0, 15), 0.9 * s, h.base); }
      case 'headscarf': case 'shawl': {
        const big = p.hat === 'shawl' ? 1.6 : 0, dots = p.hat === 'shawl' ? '' : times(16, (i) => circle(...at(-9 + ((i * 7) % 19), 12 - ((i * 5) % 22)), 0.6 * s, m.ceramic.light, { opacity: o.glow }));
        if (view === 'back') return b.form([P(0, 13.4 + big), P(W, 9), P(W + 1.6 + big, 0), P(W + 1 + big, -10), P(4, -17 - big * 3), P(0, -20 - big * 3), P(-4, -17 - big * 3), P(-W - 1 - big, -10), P(-W - 1.6 - big, 0), P(-W, 9)], { tone: h, size: 1.8 * s, folds: 0.4, over: dots + b.crease([P(-3, -2), P(-1, -10), P(0, -18)], 1, h) });
        if (side) return b.form([P(7, 9), P(2, 13.4 + big), P(-6, 12.6 + big), P(-W - 1 - big, 5), P(-W - 1 - big, -4), P(-6, -13), P(2, -13.6), P(5.4, -11.4), P(1, -8), P(0, -2), P(3, 5)], { tone: h, size: 1.6 * s, folds: 0.4, over: dots }) + b.form([P(3, -11), P(7, -12.6), P(7.6, -16), P(4, -15)], { tone: h, size: 0.9 * s, folds: 0.3 });
        return b.form([P(-0.6, -12.2), P(-5, -14.6), P(-3.6, -18), P(0, -13.6), P(4, -18), P(5, -14.6), P(0.6, -12.2)], { tone: h, size: 0.9 * s, folds: 0.3 }) + b.band([P(-W + 0.4, -3), P(-W + 0.2, 4), P(-4 + f * 0.6, 8.8), P(f * 0.6, 9.8), P(4 + f * 0.6, 8.8), P(W - 0.2, 4), P(W - 0.4, -3)], 1.8 * s, h.base);
      }
      case 'hood': {
        const c = p.coat, trim = m.woodDark, hairs = (pts: Pt[]) => furLine(pts, 2.2 * s, trim);
        if (view === 'back') return b.form([P(0, 14.6), P(W, 10.6), P(W + 2, 2), P(W + 2.4, -8), P(6, -14.6), P(0, -15.6), P(-6, -14.6), P(-W - 2.4, -8), P(-W - 2, 2), P(-W, 10.6)], { tone: c, size: 1.8 * s, folds: 0.3, glaze: true, over: b.sweep([P(0, 14.6), P(0.6, 0), P(0, -15)], 0.6 * s, c.shade) + b.crease([P(-7, -8), P(0, -11), P(7, -8.4)], 1, c) });
        if (side) return b.form([P(8, 11), P(1, 14.8), P(-7, 13), P(-W - 1.8, 5), P(-W - 1, -6), P(-6, -13.6), P(4, -13.6), P(4, -11), P(1, -5), P(1.4, 4)], { tone: c, size: 1.8 * s, folds: 0.3, glaze: true, over: b.crease([P(-7, 8), P(-5, 0), P(-6, -10)], 1, c) }) + hairs([P(7, 11.6), P(3, 6), P(1.6, -2), P(3.4, -10.6)]);
        return hairs([P(-3.4, -12), P(-W + 0.4, -6.4), P(-W - 0.2, 3), P(-5, 9.4), P(0, 11), P(5, 9.4), P(W + 0.2, 3), P(W - 0.4, -6.4), P(3.4, -12)]);
      }
      default: return '';
    }
  }
  /** The part of a hood or scarf that lies behind the face. */
  function cowl(p: HeadLook): string {
    const s = p.scale, P = (x: number, y: number, c?: 1): Pt => [p.x + x * s, p.y + y * s, c], W = 8.3 + (p.child ? 0.5 : 0), hood = p.hat === 'hood', big = p.hat === 'headscarf' ? 0 : 1.4, tone = hood ? p.coat : p.hatTone;
    return b.form([P(0, 13.8 + big), P(W - 2, 11.6 + big * 0.6), P(W + 1.4 + big, 3), P(W + 0.8 + big, -6), P(4.6, -13), P(0, -14.4), P(-4.6, -13), P(-W - 0.8 - big, -6), P(-W - 1.4 - big, 3), P(-W + 2, 11.6 + big * 0.6)], { tone, size: 1.4 * s, folds: 0.35, glaze: hood, over: p.hat === 'headscarf' ? times(18, (i) => circle(p.x + (-9 + ((i * 7) % 19)) * s, -(p.y + (13 - ((i * 5) % 24)) * s), 0.6 * s, m.ceramic.light, { opacity: o.glow })) : '' });
  }
  const pompomLike = (x: number, y: number, r: number, color: string) => circle(x, y, r, color) + b.layer(Array.from({ length: 6 }, (_, i) => b.dab(x, -y, Math.cos(i) * r, Math.sin(i) * r, r * 0.25)).join(''), t.color.ink, o.shadow);
  /** Hairs across a line, long enough to break its edge. */
  function furLine(line: readonly Pt[], r: number, tone: Tone): string {
    let base = '', light = '', dark = '';
    for (let i = 0; i < line.length - 1; i++) { const a = line[i], z = line[i + 1], n = Math.ceil(Math.hypot(z[0] - a[0], z[1] - a[1]) / (r * 0.08)); for (let j = 0; j < n; j++) { const u = (j + b.r()) / n, turn = b.r() * 6.28, x = a[0] + (z[0] - a[0]) * u, y = a[1] + (z[1] - a[1]) * u, mark = b.dab(x + (b.r() - 0.5) * r * 0.9, y + (b.r() - 0.5) * r * 0.9, Math.cos(turn) * r * 0.75, Math.sin(turn) * r * 0.75 - r * 0.2, r * 0.12); if (b.r() < 0.4) base += mark; else if (Math.sin(turn) - Math.cos(turn) > 0) light += mark; else dark += mark; } }
    return b.sweep(line, r * 1.6, tone.base) + b.layer(base, tone.base) + b.layer(dark, tone.shade) + b.layer(light, tone.light);
  }

  const pompom = (x: number, y: number, r: number) => circle(x, y, r * 0.86, m.ceramic.base) + b.layer(Array.from({ length: 34 }, (_, i) => { const a = i * 2.4, q = r * Math.sqrt((i + 0.5) / 34) * 0.7; return b.dab(x + q * Math.cos(a), -y + q * Math.sin(a), Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.16); }).join(''), m.ceramic.light) + b.layer(Array.from({ length: 12 }, (_, i) => { const a = -1.4 + i * 0.16, q = r * (0.4 + 0.4 * ((i * 7) % 5) / 5); return b.dab(x + q * Math.cos(a), -y + q * Math.sin(a), Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35, r * 0.14); }).join(''), m.ceramic.shade);

  /** Fur: the form plus hairs that stand out over its edge. */
  function pelt(pts: Pt[], tone: Tone, s: number, [cx, cy]: [number, number]): string {
    const hairs = (from: number, to: number, size: number) => pts.flatMap((a, i) => { const z = pts[(i + 1) % pts.length]; return Array.from({ length: 5 }, (_, j) => { const u = (j + b.r()) / 5, x = a[0] + (z[0] - a[0]) * u, y = a[1] + (z[1] - a[1]) * u, q = from + b.r() * (to - from), dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1; return b.dab(cx + dx * q, cy + dy * q, (dx / l) * 2 * s * size, (dy / l) * 1.6 * s * size - 0.5 * s, 0.5 * s); }); }).join('');
    return b.form(pts, { tone, size: 1 * s, long: 3, folds: 0.5, rim: false }) + b.layer(hairs(0.86, 1, 1), tone.base) + b.layer(hairs(0.4, 0.92, 1), tone.shade) + b.layer(hairs(0.3, 0.9, 0.9), tone.light, o.glow);
  }

  /** The back of the head. Loose hair falls over the collar, so it is part of the head here. */
  function behind(p: HeadLook): string {
    const s = p.scale, P = (x: number, y: number, c?: 1): Pt => [p.x + x * s, p.y + y * s, c], h = p.hairTone, W = 7.8 + (p.child ? 0.5 : 0), long = p.hair === 'long', covered = p.hat === 'hood' || p.hat === 'shawl' || p.hat === 'headscarf';
    if (covered) return hat(p, 'back');
    const nape = b.form([P(-4.6, -4), P(4.6, -4), P(5, -14), P(-5, -14)], { tone: m.skin, size: 1 * s, folds: 0, lift: -0.4, rim: false }), ears = [-1, 1].map((q) => ellipse(p.x + q * (W - 0.2) * s, -(p.y - 1.6 * s), 1.2 * s, 2.5 * s, q < 0 ? m.skin.base : m.skin.shade)).join('');
    const flow = (n: number, low: number, spread: number) => times(n, (i) => { const q = -1 + (2 * (i + 0.5)) / n; return b.sweep([P(q * 3, 12), P(q * W * 0.95, 4), P(q * W * spread, (low + 4) / 2), P(q * W * spread * 0.9, low + 1)], 0.6 * s, i % 2 ? h.shade : h.light, o.glow); });
    let hair = long ? b.form([P(0, 12.6), P(6, 10.6), P(W + 1, 4), P(W + 1.8, -5), P(W + 2, -14), P(W, -21), P(3, -23.4), P(-2, -22.4), P(-W, -21.4), P(-W - 2, -14), P(-W - 1.8, -5), P(-W - 1, 4), P(-6, 10.6)], { tone: h, size: 1.5 * s, long: 7, folds: 0.5, over: flow(9, -21, 1.2) })
      : p.hair === 'set' ? b.form([P(0, 13), P(W, 8), P(W + 3, -2), P(W + 1.4, -10), P(0, -11.4), P(-W - 1.4, -10), P(-W - 3, -2), P(-W, 8)], { tone: h, size: 1.4 * s, folds: 0.7, over: times(3, (i) => b.crease([P(-W - 1, 1 - i * 4), P(-3, -1 - i * 4), P(3, 0.6 - i * 4), P(W + 1, -1 - i * 4)], 0.8, h)) })
        : b.form([P(0, 12.8), P(6, 10.8), P(W + 0.8, 4), P(W - 0.2, -4), P(4.6, p.hair === 'short' ? -8.4 : -6.6), P(0, p.hair === 'short' ? -9 : -7), P(-4.6, p.hair === 'short' ? -8.4 : -6.6), P(-W + 0.2, -4), P(-W - 0.8, 4), P(-6, 10.8)], { tone: h, size: 1.1 * s, folds: 0.4, over: flow(8, -7, 0.7) });
    if (p.hair === 'updo') hair += b.form([P(-4.4, 5), P(-3, 9), P(3, 9), P(4.4, 5), P(3, 1), P(-3, 1)], { tone: h, size: 1 * s, folds: 0.5, over: b.sweep([P(-3, 4), P(0, 7), P(3, 5), P(0, 2.6)], 0.6 * s, h.shade) });
    if (p.hair === 'braid') hair += times(8, (i) => b.form([P(0, -4 - i * 3.2), P(2.5, -6 - i * 3.2), P(1.6, -8.8 - i * 3.2), P(0, -9.6 - i * 3.2), P(-1.8, -8.6 - i * 3.2), P(-2.5, -6 - i * 3.2)], { tone: h, size: 0.8 * s, long: 4, folds: 0.3, lie: i % 2 ? 35 : -35 })) + b.sweep([P(-1.6, -33), P(1.6, -33)], 1.5 * s, p.accent) + b.form([P(-1, -33.6), P(1, -33.6), P(1.8, -37), P(0, -39), P(-1.8, -37)], { tone: h, size: 0.8 * s, folds: 0.4 });
    return (long ? '' : nape + ears) + hair + hat(p, 'back');
  }

  /** In profile, looking right. */
  function profile(p: HeadLook): { back: string; head: string } {
    const s = p.scale, P = (x: number, y: number, c?: 1): Pt => [p.x + x * s, p.y + y * s, c], at = (x: number, y: number) => [p.x + x * s, -(p.y + y * s)] as const, h = p.hairTone, kid = p.child ? 1 : 0, n = kid ? -1.1 : p.woman ? -0.4 : 0, covered = p.hat === 'hood' || p.hat === 'shawl' || p.hat === 'headscarf';
    const mark = (pts: Pt[], w: number, color: string, k?: number) => b.sweep(pts, w * s, color, k);
    const face: Pt[] = [P(-1, 12), P(5, 10), P(7.8, 5.6), P(8.3, 2.4), P(7.7, 0.4), P(8.9 + n * 0.5, -2), P(10.1 + n, -3.2), P(9.9 + n, -4.4), P(8.5, -5), P(8.9, -6.3), P(8.5, -7), P(8.8, -7.9), P(8, -9), P(8.1, -10.4 + kid * 0.4), P(6.4, -11.7 + kid * 0.4), P(2.4, -10.4), P(-1.8, -7.6), P(-5, -5), P(-9, 0), P(-9, 6), P(-6, 10.6)];
    let on = b.soft(b.trace([P(-2, -7), P(3, -10.2), P(7, -11.4)], 3.6 * s), m.skin.shade, 1) + b.soft(b.trace([P(1, 1), P(0, -3), P(1.6, -8)], 3 * s), m.skin.shade, 1, o.glow) + ellipse(...at(5.4, -3.6), 2 * s, 1.6 * s, m.fabricA.light, { opacity: p.woman || kid ? o.glow : o.shadow, filter: 'url(#§b1)' });
    if (p.down) on += mark([P(4.4, 0), P(6, -0.9), P(7.4, -0.5)], 0.65, m.hair.shade) + mark([P(4, 2.4), P(5.8, 3.1), P(7.6, 2.4)], 0.55, h.shade);
    else on += ellipse(...at(6, 0.7), 1.8 * s, 1.4 * s, m.skin.shade, { opacity: o.glow, filter: 'url(#§b1)' }) + mark([P(4.9, -0.5), P(6, -0.4), P(7, -0.5)], 0.7, m.ceramic.base) + ellipse(...at(6.5, -0.25), 0.5 * s, 0.62 * s, m.hair.shade) + mark([P(4.2, -0.5), P(5.6, 0.35), P(7.2, 0.2)], p.woman ? 0.7 : 0.5, m.hair.shade) + mark([P(4.8, -1.1), P(6.8, -1.2)], 0.35, m.skin.shade) + mark([P(4, 2.4), P(5.8, 3.2), P(7.6, 2.5)], p.woman || kid ? 0.5 : 0.75, h.shade);
    on += mark([P(8.2 + n * 0.5, -4.5), P(9.4 + n, -4.8)], 0.6, m.skin.shade) + mark([P(6.6, -6.5), P(7.8, -6.9), P(8.9, -6.8)], 0.45, m.hair.shade) + mark([P(7.4, -6.2), P(8.8, -6.2)], 0.7, p.woman ? m.fabricA.shade : m.skin.shade, o.glow) + mark([P(7.4, -7.6), P(8.8, -7.6)], 0.8, m.fabricA.light, o.glow) + mark([P(8.6, 1.4), P(9.4 + n, -2)], 0.7, m.skin.light);
    const ear = ellipse(...at(-1.4, -1.4), 1.5 * s, 2.6 * s, m.skin.base) + mark([P(-2, 0.4), P(-0.5, -0.4), P(-1.4, -2.8)], 0.6, m.skin.shade);
    let back = '', hair = covered ? b.form([P(7.4, 6.8), P(5, 11.4), P(0, 12.4), P(-2, 6), P(0.6, 0), P(2.4, 3), P(4.6, 5.8)], { tone: h, size: 1 * s, folds: 0.5 }) : '';
    if (!covered) {
      const strand = (n2: number) => times(n2, (i) => mark([P(4 - i * 0.5, 9.5 + i * 0.2), P(-3 - i * 0.6, 8 - i * 0.5), P(-5 - i * 0.4, 1 - i * 0.6)], 0.5, i % 2 ? h.shade : h.light, o.glow));
      if (p.hair === 'long') {
        back = b.form([P(-4, 10), P(-10, 4), P(-11.6, -8), P(-12, -18), P(-8, -23), P(-3, -20), P(-1.6, -10), P(0, 0)], { tone: h, size: 1.3 * s, long: 7, folds: 0.5 });
        hair = b.form([P(6, 9.6), P(0, 13), P(-6, 12), P(-10, 6), P(-11.2, -4), P(-10, -14), P(-5, -17), P(-1.6, -12), P(-0.4, -5), P(1.4, 1), P(4, 5.6)], { tone: h, size: 1.2 * s, long: 7, folds: 0.5, over: strand(8) });
      } else if (p.hair === 'updo' || p.hair === 'set') {
        hair = b.form([P(6.6, 8), P(3, 13.6), P(-5, 14), P(-10.6, 8), P(-10.6, 0), P(-7, -5), P(-2, -3), P(0, 1), P(3, 4.6)], { tone: h, size: 1.2 * s, folds: 0.6, over: strand(8) });
        hair += p.hair === 'updo' ? b.form([P(-9, 8), P(-13.4, 7), P(-13.6, 2.4), P(-9.6, 2)], { tone: h, size: 1 * s, folds: 0.5 }) : b.form([P(-3, -1), P(-10.6, -1), P(-12, -6), P(-8, -10.6), P(-3, -9.6), P(-1, -5)], { tone: h, size: 1 * s, folds: 0.6, over: mark([P(-9, -3), P(-5, -2.6), P(-4, -7), P(-8, -8)], 0.7, h.shade) });
      } else {
        hair = b.form([P(6.8, 7.6), P(5.4, 11.8), P(-1, 13.6), P(-7.4, 11.6), P(-10, 5), P(-9.4, -2), P(-7, -6.4), P(-4.6, -6), P(-3.4, -1), P(-2.6, 2), P(0.4, 2), P(1, -1.6), P(2, 2.4), P(3.4, 5.8)], { tone: h, size: 1 * s, long: 5, folds: 0.5, over: strand(8) });
        if (p.hair === 'braid') hair += times(8, (i) => b.form([P(-9 - i * 0.3, -3 - i * 3.2), P(-6.8 - i * 0.3, -5 - i * 3.2), P(-7.6 - i * 0.3, -8 - i * 3.2), P(-9.2 - i * 0.3, -8.8 - i * 3.2), P(-11 - i * 0.3, -7.6 - i * 3.2), P(-11.4 - i * 0.3, -5 - i * 3.2)], { tone: h, size: 0.8 * s, long: 4, folds: 0.3, lie: i % 2 ? 35 : -35 })) + mark([P(-13, -32), P(-10, -32)], 1.4, p.accent) + b.form([P(-12.4, -32.6), P(-10.6, -32.6), P(-9.8, -36), P(-11.6, -38), P(-13.2, -36)], { tone: h, size: 0.8 * s, folds: 0.4 });
      }
    }
    const beard = p.beard ? b.form([P(-1.6, 0), P(0.6, -4), P(4, -5.6), P(6.4, -5), P(8.6, -5.3), P(8.9, -6.2), P(6.8, -7), P(8.8, -8), P(9.2, -11), P(7, -14), P(2, -12.6), P(-2.4, -8)], { tone: h, size: 0.9 * s, long: 4, folds: 0.4, rim: false }) : p.moustache ? mark([P(5.2, -6.4), P(7.4, -5.6), P(9.1, -5.4)], 1.5, h.base) : '';
    return { back, head: b.form(face, { tone: m.skin, size: 1.3 * s, folds: 0.03, rim: false, lift: 0.5, over: on }) + beard + hair + (covered || p.hair === 'long' || p.hair === 'updo' || p.hair === 'set' ? '' : ear) + hat(p, 'side') };
  }

  return { front, hairFront, cowl, furLine, behind, profile, hat, covered: (p: HeadLook) => p.hat === 'hood' || p.hat === 'shawl' || p.hat === 'headscarf' };
}
