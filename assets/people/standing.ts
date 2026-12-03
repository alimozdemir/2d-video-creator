/** Someone who stands, from the front or from behind. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { circle, ellipse, g, rig, svg, times } from '../kit.ts';
import type { TownspersonParams } from '../shared/characters/townsperson.ts';
import { builds, wardrobe, type At } from './body.ts';
import { brush, mirrored, type Pt } from './brush.ts';
import { heads, type HeadLook } from './head.ts';
import { elderly, hairdo, outfit } from './outfit.ts';
import { pipeAt, things } from './things.ts';

export function standing(t: StyleTokens, p: TownspersonParams): string {
  const m = t.material, o = t.shading.opacity, b = brush(t, p.seed * 5 + p.coat + p.height), H = heads(t, b), { weave, quilting, sleeve } = wardrobe(t, b), T = things(t, b), E = p.elder;
  const w = E ? elderly(t, outfit(t, { ...p, hair: 'short' }), E, p.seed) : outfit(t, p), c = w.coat, kind = w.kind, B = builds[kind], child = kind === 'child', woman = kind === 'woman', k = p.height / 170, acc = t.accents[p.accent], yarn: Tone = { light: acc, base: acc, shade: acc };
  // the weight is on one leg: that hip is high, that shoulder low, and the body turns a little toward what it looks at
  const back = p.view === 'back', lean = p.seed % 2 ? 1 : -1, turn = back ? 0 : p.look, tilt = lean * 1.5, shift = lean * 2.4;
  const sway = (y: number) => shift * Math.max(0, Math.min(1, (122 - y) / 30));

  // ---- legs
  const leg = (q: 1 | -1) => {
    const bears = q === lean, W = w.legs.width, tone = w.legs.tone, hipX = q * 7.6 + shift, kneeX = q * (bears ? 5.8 : 8.6) + shift * 0.8 + (bears ? 0 : turn * 2), ankleX = q * (bears ? 5.4 : 10.6) + shift * 0.4, dark = q > 0 ? 0.2 : 0.02, S = w.shoes, sh = S.tone;
    const toe = (back ? 0.4 : 1) * (q * (bears ? 2 : 3.6) + turn * 3), top = S.top, narrow = S.shape === 'heels' ? 3.9 : S.shape === 'tall' ? 4.6 : 5.2;
    let shoe = '';
    if (S.shape === 'shoes' || S.shape === 'heels') {
      const h = S.shape === 'heels' ? 3.4 : 1.2, x = ankleX;
      shoe = b.form(back ? [[x - narrow * 0.8, top], [x - narrow * 0.8, h + 2], [x - narrow * 0.6, h], [x + narrow * 0.6, h], [x + narrow * 0.8, h + 2], [x + narrow * 0.8, top]] : [[x - narrow * 0.76, top], [x - narrow * 0.9 + toe * 0.5, 6.4], [x - narrow * 0.86 + toe, 1.8], [x + toe, 0.6], [x + narrow * 0.86 + toe, 1.8], [x + narrow * 0.9 + toe * 0.5, 6.4], [x + narrow * 0.76, top]], { tone: sh, size: 1.2, folds: 0.1, lift: -dark, over: back ? '' : ellipse(x + toe - 1.4, -3.6, 1.5, 0.8, sh.light, { opacity: o.glow }) }) + (back ? b.sweep([[x, h + 0.6], [x, 0]], S.shape === 'heels' ? 2.4 : narrow * 1.5, t.color.ink) : b.sweep([[x - narrow + toe, 1.3], [x + toe, 0.5], [x + narrow + toe, 1.3]], 1.2, t.color.ink));
    } else {
      const x = ankleX, tr = S.shape === 'trainers', up: Pt[] = back ? [[x - narrow, top], [x - narrow * 1.04, 10], [x - narrow, 1.8], [x, 1], [x + narrow, 1.8], [x + narrow * 1.04, 10], [x + narrow, top]] : [[x - narrow, top], [x - narrow * 0.98, 11], [x - narrow * 1.1 + toe * 0.8, 5.6], [x - narrow * 0.96 + toe, 1.6], [x + toe, 0.8], [x + narrow * 0.96 + toe, 1.6], [x + narrow * 1.1 + toe * 0.8, 5.6], [x + narrow * 0.98, 11], [x + narrow, top]];
      const laces = back ? b.sweep([[x, top - 1], [x + 0.3, 3]], 0.6, sh.shade) : S.shape === 'tall' ? b.crease([[x - 4, 12], [x, 10.6], [x + 4, 12]], 0.8, sh) : times(Math.min(4, Math.floor(top / 5)), (i) => b.sweep([[x - 2 + toe * i * 0.14, 13.4 - i * 2], [x + 2.2 + toe * i * 0.14, 13 - i * 2]], 0.5, tr ? m.ceramic.light : m.straw.shade)) + b.sweep([[x - 4 + toe, 5.6], [x + toe, 4.6], [x + 4 + toe, 5.6]], 0.6, sh.shade);
      shoe = b.form(up, { tone: sh, size: 1.5, folds: 0.15, lift: -dark, over: laces }) + b.sweep([[x - narrow - 0.6 + (back ? 0 : toe), 1.5], [x + (back ? 0 : toe), 0.8], [x + narrow + 0.6 + (back ? 0 : toe), 1.5]], tr ? 2.4 : 1.7, tr ? m.ceramic.base : t.color.ink);
      if (S.shape === 'boots' && top > 18) shoe += b.sweep([[x - narrow, top - 0.4], [x + narrow, top - 0.4]], 2.4, sh.shade);
    }
    const low = S.shape === 'tall' || (S.shape === 'boots' && (woman || child)) ? top - 4 : w.legs.bare ? 6 : Math.min(12, top - 2), wide = w.legs.width > 7, e = wide ? W * 0.98 : W * 0.9, x = ankleX;
    const shank: Pt[] = w.legs.bare ? [[kneeX - 6, B.knee + 14], [kneeX - 5, B.knee], [kneeX + q * 1 - 5.4, B.knee - 13], [x - 3, 14], [x - 3, low], [x + 3, low], [x + 3, 14], [kneeX + q * 1 + 5.4, B.knee - 13], [kneeX + 5, B.knee], [kneeX + 6, B.knee + 14]]
      : [[hipX - W * 1.36, B.hipY - 4], [kneeX - W, B.knee + 3], [x - e, 26], [x - e * (wide ? 1.08 : 0.94), low + 2], [x, low], [x + e * (wide ? 1.08 : 0.94), low + 2], [x + e, 26], [kneeX + W, B.knee + 3], [hipX + W * 1.36, B.hipY - 4]];
    const folds = w.legs.bare ? '' : b.crease([[kneeX - W * 0.9, B.knee + 4], [kneeX - 1, B.knee + 0.6], [kneeX + W * 0.4, B.knee + 2.4]], 0.8, tone) + b.crease([[x - e, 27], [x, 24.4], [x + e * 0.6, 25.8]], 0.8, tone) + b.crease([[x + e, 20.6], [x + 1, 18.6], [x - e * 0.6, 19.6]], 0.8, tone) + b.crease([[hipX - q * 5, B.knee + 24], [kneeX, B.knee + 13], [kneeX + q * 2, B.knee + 7]], 0.8, tone);
    // the coat throws its shadow on the legs
    const cast = b.soft(b.trace([[x - 16, Math.max(w.skirt?.hem ?? 99, 0) < w.hem ? 0 : w.hem - 1], [x + 16, w.hem - 1]], 13), t.color.ink, 3, o.glow);
    const limb = b.form(shank, { tone, size: 2.2, folds: 0.22, lift: -dark, glaze: !w.legs.bare, over: folds + cast }), over = S.shape === 'tall' || (S.shape === 'boots' && (woman || child));
    return rig(q > 0 ? 'legR' : 'legL', [hipX, -B.hipY + 4], over ? limb + shoe : shoe + limb);
  };
  const legs = leg(-lean as 1 | -1) + leg(lean as 1 | -1);

  // ---- coat
  const hem = w.hem, half: Pt[] = [[B.neckW + 1, B.neck + 1], [B.shoulderX * 0.6, B.neck - 3.6], [B.shoulderX + 1, B.shoulder + 0.4], [B.shoulderX + 4.4, B.shoulder - 5], [B.chest + 1.6, B.shoulder - 18], [B.waist + 2 + w.ease, 106], [B.hips + 1.8 + w.ease * 0.6, B.hipY + 1], [w.flare, hem, 1], [w.flare * 0.5, hem - 1.5], [0, hem - 2]];
  const place = (pts: readonly Pt[]): Pt[] => pts.map(([x, y, e]) => [x + sway(y), y + (y > 122 ? (-x * tilt) / 18 : 0), e]);
  const body = place(mirrored(half)), open = turn * 5.4 + 1.2, fold = (pts: Pt[], s = 1) => b.crease(place(pts), s, c);
  let skirt = '';
  if (w.skirt) { const s = w.skirt, n = 7; skirt = b.form(place(mirrored([[B.waist - 2, 98], [B.hips + 1, 84], [s.flare - 4, 34], [s.flare, s.hem, 1], [s.flare * 0.5, s.hem - 1.6], [0, s.hem - 2]])), { tone: s.tone, size: 3, folds: 0.4, glaze: true, over: times(n, (i) => { const q = (i + 0.5) / n * 2 - 1; return b.crease([[q * B.hips * 0.8, 92], [q * s.flare * 0.8, 46], [q * s.flare * 0.96, s.hem]], 1.2, s.tone); }) + b.soft(b.trace([[-26, hem - 2], [26, hem - 2]], 12), t.color.ink, 3, o.glow) + b.sweep([[-s.flare, s.hem + 5], [0, s.hem + 1.4], [s.flare, s.hem + 5]], 1, s.tone.shade) }); }

  let on = weave(w, w.flare + 3, B.neck, hem);
  const deep = B.hipY - hem;
  if (w.quilt) on += quilting(w.flare + 4, B.neck - 6, hem - 2, c);
  else {
    on += fold([[-B.chest, B.shoulder - 17], [-9, B.shoulder - 21], [-3, B.shoulder - 20.6]], 0.9) + fold([[B.chest, B.shoulder - 19], [9, B.shoulder - 24], [4, B.shoulder - 23.6]], 0.9);
    if (deep > 8) on += fold([[-B.waist * 0.8, B.hipY + 8], [-B.hips * 0.86, B.hipY - 8], [-w.flare * 0.78, hem]], 1.3) + fold([[B.waist * 0.6, B.hipY + 10], [B.hips * 0.7, B.hipY - 6], [w.flare * 0.66, hem]], 1.3) + fold([[-4, B.hipY + 2], [-5.4, B.hipY - deep * 0.5], [-w.flare * 0.34, hem]], 1) + (w.flare > 26 ? times(4, (i) => fold([[-9 + i * 6, 98], [-12 + i * 8, 70], [-19 + i * 12.6, hem]], 1.3)) : '');
  }
  if (w.yoke) on += b.layer(b.poly([[-30, B.neck + 8], [30, B.neck + 8], [30, B.neck - 20], [0, B.neck - 21.4], [-30, B.neck - 20]]), w.yoke) + b.soft(b.trace([[15, B.neck], [17, B.neck - 20]], 13), t.color.ink, 2, o.glow) + b.soft(b.trace([[-11, B.neck - 2], [-12, B.neck - 19]], 6), m.ceramic.light, 2, o.glass) + b.sweep([[-30, B.neck - 20], [0, B.neck - 21.4], [30, B.neck - 20]], 1, c.shade);
  const mid = sway(hem);
  if (back) on += b.sweep([[0, B.neck - 4], [sway(106) + 0.4, 106], [mid, hem]], 0.6, c.shade) + (w.belt || w.quilt ? '' : b.sweep([[sway(104) - 11, 104], [sway(104), 103], [sway(104) + 11, 104]], 4, c.shade) + b.sweep([[sway(104) - 11, 104.8], [sway(104), 103.9], [sway(104) + 11, 104.8]], 2.6, c.base) + circle(sway(104) - 8, -103.9, 1, m.woodDark.base) + circle(sway(104) + 8, -103.9, 1, m.woodDark.base)) + (deep > 24 ? b.sweep([[mid * 0.8, B.hipY - 12], [mid, hem - 2]], 1.6, t.color.ink, o.glow) : '');
  else {
    const edge = (w.closure === 'double' ? 5.6 : 0.8) + open, axis = (dx: number): Pt[] => place([[dx, B.neck - 12], [dx + turn * 0.6, 112], [dx + turn, hem - 2]]);
    on += b.soft(b.trace(axis(edge + 1), 2.8), t.color.ink, 1, o.glow) + b.sweep(axis(edge), 0.9, t.color.ink, o.glow) + b.sweep(axis(edge - 0.9), 0.5, c.light, o.glow);
    const button = (x: number, y: number) => { const X = x + sway(y); return circle(X + 0.3, -y + 0.4, 1.3, t.color.ink, { opacity: o.glow }) + circle(X, -y, 1.15, m.woodDark.base) + circle(X - 0.35, -y - 0.35, 0.4, m.woodDark.light); };
    const low = Math.max(hem + 10, 74), first = B.neck - 24;
    if (w.closure === 'single') on += times(Math.floor((first - low) / 13) + 1, (i) => button(open - 2.6, first - i * 13));
    else if (w.closure === 'double') on += times(Math.floor((first - low) / 14) + 1, (i) => button(open - 6, first - i * 14) + button(open + 2.6, first - i * 14));
    else if (w.closure === 'toggle') on += times(Math.floor((first - low) / 13) + 1, (i) => { const y = first - i * 13, X = open + sway(y); return b.sweep([[X - 5.5, y], [X, y - 0.4], [X + 5.5, y]], 0.8, m.straw.base) + b.sweep([[X - 2.6, y - 0.2], [X + 2.6, y - 0.2]], 1.8, m.woodDark.shade); });
    else on += b.sweep(axis(edge - 0.2), 0.5, m.metal.light, o.glow);
    on += [-1, 1].map((q) => { const y = Math.max(hem + 9, B.hipY + (w.quilt ? -2 : 3)), X = q * (B.hips * 0.62) + open * 0.35 + sway(y); return y > B.hipY + 12 ? '' : b.soft(b.trace([[X - 4.6, y - 1], [X + 4.6, y + (q > 0 ? 0.6 : -0.6)]], 2.2), t.color.ink, 1, o.glow) + b.band([[X - 4.6, y - q * 0.6], [X, y], [X + 4.6, y + q * 0.6]], 1.6, c.base) + b.sweep([[X - 4.6, y + 0.7 - q * 0.6], [X, y + 0.8], [X + 4.6, y + 0.7 + q * 0.6]], 0.5, c.light); }).join('');
  }
  if (w.belt) on += b.sweep(place([[-B.waist - 4, 106], [0, 104.6], [B.waist + 4, 106]]), 4.6, t.color.ink, o.shadow) + b.band(place([[-B.waist - 7, 106.8], [0, 105.2], [B.waist + 7, 106.8]]), 3.8, c.base) + b.sweep(place([[-B.waist - 4, 107.8], [0, 106.4], [B.waist + 4, 107.8]]), 0.6, c.light) + (back ? '' : b.band(place([[open - 1, 105], [open - 3, 96], [open - 4, 88]]), 2.8, c.shade) + b.band(place([[open + 0.6, 105], [open + 2, 97], [open + 2.6, 91]]), 2.8, c.base) + b.band(place([[open - 3, 105.4], [open + 3, 105]]), 4.6, c.base));
  // arms and scarf leave soft shadows on the coat
  on += [-1, 1].map((q) => b.soft(b.trace(place([[q * (B.shoulderX + 1), B.shoulder - 8], [q * (B.waist + w.ease + 3), 108], [q * (B.hips + w.ease * 0.6 + 2.4), 84]]), 6), t.color.ink, 2, q > 0 ? o.glow : o.shadow)).join('') + b.soft(b.trace([[-11, B.neck - 6], [1, B.neck - 10], [12, B.neck - 6]], 6), t.color.ink, 2, o.glow) + b.sweep(place([[-w.flare, hem + 1.8], [0, hem - 0.3], [w.flare, hem + 1.8]]), 0.5, c.shade);
  let torso = skirt + (back ? '' : b.form([[-B.neckW, B.neck + 8], [B.neckW, B.neck + 8], [B.neckW + 1, B.neck - 5], [-B.neckW - 1, B.neck - 5]], { tone: m.skin, size: 1, folds: 0, lift: -0.5, rim: false })) + b.form(body, { tone: c, size: 3, folds: 0.3, grow: 1.8, glaze: true, over: on });

  // ---- collar and scarf
  const N = B.neck, nw = B.neckW;
  if (!back && w.collar === 'lapel') torso += [1, -1].map((q) => b.form([[q * (nw + 1.6), N + 2.6], [q * 2.2 + open * 0.5, N - 12], [open * 0.9 + q * 1.4, N - 20], [open * 0.6 + q * 7.6, N - 15.4], [open * 0.4 + q * 8.6, N - 11.4], [open * 0.3 + q * 10.4, N - 11], [q * 10.6, N - 4.6]], { tone: c, size: 1.5, folds: 0.08, lift: q < 0 ? 0.2 : -0.14, glaze: true, over: b.sweep([[open * 0.4 + q * 8.6, N - 11.4], [open * 0.5 + q * 4.4, N - 9.4]], 0.6, t.color.ink, o.glow) })).join('');
  if (w.collar === 'flat' && !back) torso += [1, -1].map((q) => b.form([[q * (nw + 1.4), N + 2], [open * 0.5 + q * 1, N - 6.4], [open * 0.6 + q * 3.6, N - 12.4], [q * 10, N - 10.6], [q * 12, N - 5]], { tone: c, size: 1.5, folds: 0.05, lift: q < 0 ? 0.2 : -0.12, glaze: true })).join('');
  if (w.collar === 'stand' || (back && w.collar !== 'fur')) torso += b.form([[-nw - 3, N + 5], [0, N + 3.4], [nw + 3, N + 5], [nw + 4, N - 3.4], [0, N - 5.6], [-nw - 4, N - 3.4]], { tone: c, size: 1.6, folds: 0.05, glaze: true, over: back ? '' : b.sweep([[open * 0.5 + 0.4, N + 5], [open * 0.6 + 0.4, N - 6]], 0.8, t.color.ink, o.glow) });
  if (w.scarf === 'wrap' || w.scarf === 'long' || w.scarf === 'tucked') {
    const tone = w.scarf === 'tucked' && t.theme !== 'pastel' ? m.ceramic : yarn, dim = (pts: Pt[], s: number, k = o.shadow) => b.sweep(pts, s, t.color.ink, k), fat = w.scarf === 'wrap' ? 1 : 0.4;
    const end = (x: number, long: number) => b.form([[x - 2.6, N - 4], [x + 3, N - 4.4], [x + 3.8, N - long * 0.5], [x + 3.4, N - long, 1], [x - 3.6, N - long - 0.6, 1], [x - 3.4, N - long * 0.5]], { tone, size: 1.5, folds: 0.2, rim: false, over: dim([[x + 2.2, N - 4], [x + 3, N - long]], 3) + dim([[x - 1.2, N - 8], [x - 0.8, N - long]], 0.7) + dim([[x - 4, N - 8], [x + 4, N - 9]], 5) + times(3, (i) => b.sweep([[x - 4.2, N - long + 9 - i * 2.8], [x + 4.2, N - long + 9.4 - i * 2.8]], 0.8, m.paper.base)) }) + times(6, (i) => b.sweep([[x - 3 + i * 1.2, N - long + 0.4], [x - 3.2 + i * 1.26, N - long - 3.4]], 0.6, tone.base));
    if (!back && w.scarf === 'long') torso += end(open - 5, 46) + end(open + 4.2, 38);
    if (!back && w.scarf === 'wrap' && p.seed % 3) torso += end(open - 3, 27);
    torso += b.form([[-nw - 3 - fat, N + 4.6], [0, N + (back ? 5.4 : 2.6)], [nw + 3 + fat, N + 4.6], [nw + 4.4 + fat * 1.4, N - 1.2], [5, N - 5.6 - fat], [-4, N - 6 - fat], [-nw - 4.4 - fat * 1.4, N - 1.2]], { tone, size: 1.6, folds: 0.15, rim: false, over: dim([[-nw - 4, N + 2], [0, N - 1.4], [nw + 5, N + 2.4]], 1.3) + dim([[-nw - 4, N - 1], [-1, N - 4.4], [nw + 4, N - 2]], 0.9) + dim([[nw + 1, N + 5], [nw + 3, N - 1], [4, N - 6]], 4.6) + dim([[-nw, N + 5], [0, N + 2.8], [nw + 2, N + 5]], 3.4) + b.sweep([[-nw - 3.4, N + 0.4], [-3, N - 3]], 0.9, m.ceramic.light, o.glass) });
  }
  if (w.collar === 'fur') torso += back ? H.furLine([[-nw - 8, N - 3], [-nw, N - 1], [nw, N - 1], [nw + 8, N - 3]], 4.2, m.woodDark) : [1, -1].map((q) => H.furLine([[q * (nw + 3), N + 3], [q * (nw + 5), N - 3], [q * (nw + 2) + open * 0.4, N - 11], [q * 2.4 + open * 0.8, N - 18]], 3.4, m.woodDark)).join('');
  if (w.scarf === 'shawl') torso += b.form(place(mirrored([[0, N + 2], [nw + 3, N + 3], [B.shoulderX + 5, B.shoulder - 1], [B.shoulderX + 7, B.shoulder - 14], [11, 112], [0, 103, 1]])), { tone: w.hatTone, size: 2.4, folds: 0.3, glaze: true, over: b.crease([[-6, N - 4], [-10, 124], [-8, 112]], 1, w.hatTone) + b.crease([[6, N - 4], [9, 124], [7, 112]], 1, w.hatTone) + b.sweep([[-22, 125], [-11, 114], [0, 105.6]], 0.8, m.paper.base) + b.sweep([[22, 125], [11, 114], [0, 105.6]], 0.8, m.paper.base) });
  if (p.apron) torso += b.form([[open * 0.4 - 11, B.shoulder - 10], [open * 0.4 + 11, B.shoulder - 10], [B.waist + 1, 104], [B.hips, 66, 1], [0, 64.6], [-B.hips, 66, 1], [-B.waist - 1, 104]], { tone: m.paper, size: 2.6, folds: 0.3, over: b.crease([[-8, 100], [-10, 66]], 1, m.paper) + b.crease([[7, 100], [9, 66]], 1, m.paper) + b.sweep([[-B.waist - 2, 104], [0, 102.6], [B.waist + 2, 104]], 1.6, m.paper.shade) }) + b.sweep([[open * 0.4 - 10, B.shoulder - 10], [-nw - 2, N - 3]], 1.6, m.paper.base) + b.sweep([[open * 0.4 + 10, B.shoulder - 10], [nw + 2, N - 3]], 1.6, m.paper.shade);

  // ---- arms
  const arm = (q: 1 | -1, elbow: At, wrist: At, held = '', { pocket = false, grip = false } = {}) => {
    const n = q > 0 ? 'R' : 'L', sh: At = [q * B.shoulderX * (1 - 0.06 * turn * q), B.shoulder - 6 - q * tilt], s = sleeve(w, B, sh, elbow, wrist, { q, dark: q > 0 ? 0.2 : 0, grip });
    return rig(`arm${n}`, [sh[0], -sh[1]], s.upper + rig(`fore${n}`, [elbow[0], -elbow[1]], s.fore + rig(`hand${n}`, [wrist[0], -wrist[1]], pocket ? s.cuff : held + s.hand + s.cuff)), 'torso');
  };
  const out = B.shoulderX + 4.2 + w.sleeve + Math.max(0, w.ease) * 0.5;
  const down = (q: 1 | -1): At => [q * (out - 0.4 + Math.max(0, w.flare - 22) * 0.3) + shift * 0.6 + turn * 1.6, B.wrist - q * tilt * 0.5];
  const hang = (q: 1 | -1, held = '') => arm(q, [q * out + shift * 0.2, B.elbow - q * tilt * 0.6], down(q), held, { grip: !!held });
  const pocket = (q: 1 | -1) => arm(q, [q * (out + 3.6) + shift * 0.4, B.elbow + 0.5], [q * (B.hips * 0.84 + w.ease * 0.5) + shift, B.hipY + 4], '', { pocket: true });
  let armL = p.seed % 3 === 1 && !back ? pocket(-1) : hang(-1), armR = hang(1);
  const [hx, hy] = down(1), cupAt: At = [8 + turn * 2, B.shoulder - 22], mouth: At = [turn * 3.3, B.eye - 8 * B.head];
  if (p.hold === 'cup') armR = arm(1, [out + 3, B.elbow + 1], [cupAt[0] + 7, cupAt[1] - 2.4], T.cup(cupAt[0], cupAt[1], t.accents[p.accent === 0 ? 3 : 0]), { grip: true });
  if (p.hold === 'wave') armR = arm(1, [out + 9, B.shoulder - 17], [out + 13, B.shoulder + 8]);
  if (p.hold === 'leash') armR = hang(1, rig('leashHand', [hx, -(hy - 5)], ''));
  if (p.hold === 'bag') armR = hang(1, T.bag(hx, hy - 5, p.accent));
  if (p.hold === 'lantern') armR = hang(1, T.lantern(hx, hy - 5));
  // a walking stick, planted beside the near foot. It is not part of the arm, so it stays on the ground while he breathes
  let cane = '';
  if (E?.cane) {
    const wrist: At = [out + 3.6 + shift * 0.6, B.wrist + 3.4];
    armR = arm(1, [out + 1.4 + shift * 0.3, B.elbow + 0.6], wrist, '', { grip: true });
    cane = rig('cane', [wrist[0] + 2.6, 0], T.cane(wrist[0] + 0.3, wrist[1] - 3.6, wrist[0] + 2.6));
  }
  if (p.hold === 'gift') {
    const y = B.shoulder - 25;
    torso += b.soft(b.trace([[-14, y - 12], [16, y - 12]], 9), t.color.ink, 3, o.glow) + T.gift(turn * 2, y, 29, 20, T.wrapping(p.coat, p.accent));
    armL = arm(-1, [-out - 3, B.elbow - 2], [-14 + turn * 2, y - 7.4], '', { grip: true });
    armR = arm(1, [out + 3, B.elbow - 2], [14 + turn * 2, y - 7.4], '', { grip: true });
  }
  /** Where the arm goes when it waves, and when it lifts the cup so that its rim meets the mouth. */
  const spots = ([['waveElbow', out + 8, B.shoulder - 18], ['waveWrist', out + 13, B.shoulder + 6], ['sipElbow', out + 3, B.shoulder - 20], ['sipWrist', mouth[0] + 9.2, mouth[1] - 9.6]] as const).map(([n, x, y]) => rig(n, [x, -y], '')).join('');

  // ---- head
  const look: HeadLook = E
    ? { x: turn * 0.8, y: B.eye, scale: B.head, hat: w.hat, hatTone: w.hatTone, hair: 'short', moustache: !E.beard, hairTone: E.hair === 'silver' ? m.skate : m.granite, coat: c, accent: acc, woman: false, child: false, beard: E.beard, look: turn, old: true, seed: p.seed }
    : { x: turn * 0.8, y: B.eye, scale: B.head, hat: w.hat, hatTone: w.hatTone, hair: hairdo(t, kind, p.hair), moustache: t.theme === '1900s' && kind === 'man' && p.seed % 3 === 1, hairTone: m[p.hairTone], coat: c, accent: acc, woman, child, beard: p.hair === 'short' && !child && p.seed % 3 === 0, look: turn, seed: p.seed };
  const nape = B.neck + 1, hidden = H.covered(look);
  let head: string, hairBack = '';
  if (back) head = H.behind(look);
  else {
    const F = H.front(look), h = H.hairFront(look);
    hairBack = hidden ? '' : h.behind;
    // a bent pipe in the corner of the mouth on the side he looks to: the moustache lies over its stem
    const pipe = E?.pipe ? T.pipe(pipeAt(look)) : '';
    head = (hidden ? H.cowl(look) : F.ear(-1) + F.ear(1)) + b.form(F.face, { tone: m.skin, size: 1.4 * B.head, folds: 0.04, rim: false, lift: 0.12, over: F.on }) + pipe + F.beard + (hidden ? H.hairFront({ ...look, hair: 'short' }).over : h.over) + H.hat(look, 'front');
  }
  const figure = rig('legs', [0, -B.hipY], legs) + rig('hairBack', [0, -nape], hairBack, 'head') + rig('torso', [0, -B.hipY], torso) + armL + rig('head', [0, -nape], head, 'torso') + cane + armR + spots;
  return svg(120 * k, 192 * k, g(figure, { transform: `scale(${Math.round(k * 1000) / 1000})` }), b.defs);
}
