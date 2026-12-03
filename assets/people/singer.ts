/** A singer in a Lucia procession: white gown, red sash, candles. */
import type { StyleTokens } from '../../styles/schema.ts';
import { circle, ellipse, g, rig, svg, times } from '../kit.ts';
import type { LuciaParams } from '../shared/characters/lucia.ts';
import { builds } from './body.ts';
import { brush, mirrored, type Pt } from './brush.ts';
import { heads, type HeadLook } from './head.ts';

export function singer(t: StyleTokens, p: LuciaParams): string {
  const m = t.material, o = t.shading.opacity, c = m.ceramic, boy = p.role === 'starboy', seed = Math.round(p.height) + (boy ? 7 : p.role === 'lucia' ? 3 : 5), b = brush(t, seed * 3), H = heads(t, b);
  const B = builds.woman, N = B.neck, k = p.height / 170;
  const flame = (x: number, y: number, halo: number) => circle(x, -y, halo, t.color.glow, { opacity: o.shadow, filter: 'url(#§b3)' }) + b.form([[x, y + 5], [x + 1.7, y + 0.6], [x, y - 2.6], [x - 1.7, y + 0.6]], { tone: { light: t.color.glow, base: t.color.glow, shade: t.color.glow }, size: 1, folds: 0, rim: false }) + ellipse(x, -(y - 0.6), 0.9, 1.9, t.color.bulb);

  // ---- gown: falls from the shoulders in long folds, gathered by the sash
  const gown = mirrored([[B.neckW + 1, N], [B.shoulderX * 0.7, N - 5], [B.shoulderX + 3.6, B.shoulder - 4], [B.chest + 1.4, B.shoulder - 18], [B.waist + 2, 107], [B.hips + 4, 86], [28, 30], [32, 2.4, 1], [16, 0.8], [0, 0.4]]);
  const folds = times(8, (i) => { const q = -0.94 + i * 0.27; return b.crease([[q * 11, 100], [q * 19 + (i % 2) * 1.4, 56], [q * 29, 3]], 1.4, c); }) + [-9, -4, 3, 8].map((x) => b.crease([[x, N - 14], [x * 0.9, 114]], 0.8, c)).join('');
  let torso = b.form([[-B.neckW, N + 8], [B.neckW, N + 8], [B.neckW + 1, N - 4], [-B.neckW - 1, N - 4]], { tone: m.skin, size: 1, folds: 0, lift: -0.5, rim: false }) + b.form(gown, { tone: c, size: 3.2, folds: 0.4, grow: 1.6, warm: true, over: folds + b.soft(b.trace([[24, 128], [20, 100], [30, 4]], 12), t.color.skyBottom, 3, o.glass) + b.soft(b.trace([[-15, 101], [15, 101]], 5), t.color.ink, 2, o.shadow) });
  torso += b.form([[-B.neckW - 2, N + 1.4], [0, N - 3.4], [B.neckW + 2, N + 1.4], [B.neckW + 3, N - 2], [0, N - 6.6], [-B.neckW - 3, N - 2]], { tone: c, size: 1, folds: 0.1 });
  if (!boy) torso += b.form([[-B.waist - 2.4, 108], [0, 106.6], [B.waist + 2.4, 108], [B.waist + 2.8, 102], [0, 100.4], [-B.waist - 2.8, 102]], { tone: m.falu, size: 1.4, folds: 0.3, lie: 90, lift: 0.1 }) + b.form([[5, 104], [9.6, 104], [12, 76], [12.6, 55, 1], [5.4, 54, 1], [5.6, 78]], { tone: m.falu, size: 1.4, folds: 0.4 });

  // ---- sleeves are wide and end at the folded hands
  const sleeve = (q: 1 | -1) => b.form([[q * (B.shoulderX - 2), B.shoulder - 1], [q * (B.shoulderX + 4.6), B.shoulder - 6], [q * (B.shoulderX + 8), 118], [q * (B.shoulderX + 6), 103], [q * 14, 99], [q * 5.6, 106, 1], [q * 4.6, 114, 1], [q * 12, 117], [q * (B.shoulderX - 3), B.shoulder - 12]], { tone: c, size: 2.2, folds: 0.35, lift: q > 0 ? -0.2 : 0, over: b.crease([[q * (B.shoulderX + 6), 111], [q * 15, 110], [q * 8, 112]], 1, c) + b.crease([[q * (B.shoulderX + 4), 104], [q * 14, 104], [q * 7, 108]], 1, c) });
  const fingers = b.form([[-4.6, 111], [-4.6, 116], [-1, 119], [1, 115], [0, 110.4]], { tone: m.skin, size: 0.9, folds: 0.1 }) + b.form([[4.6, 111], [4.6, 116], [1, 119], [-0.6, 115], [0, 110.4]], { tone: m.skin, size: 0.9, folds: 0.1, lift: -0.3, over: [112.6, 114.4].map((y) => b.sweep([[0, y], [4.4, y]], 0.4, m.skin.shade)).join('') });
  const star: Pt[] = Array.from({ length: 10 }, (_, i) => { const a = (Math.PI * i) / 5 + 0.2, q = i % 2 ? 4 : 9.6; return [22 + q * Math.sin(a), 158 + q * Math.cos(a), 1] as Pt; });
  const held = boy ? b.sweep([[-9, 99], [0, 114.6], [22, 152]], 1.7, m.metal.shade) + circle(22, -158, 9, t.color.glow, { opacity: o.glass, filter: 'url(#§b3)' }) + b.form(star, { tone: m.metal, size: 1.4, folds: 0.2 })
    : b.form([[-1.6, 129, 1], [1.6, 129, 1], [1.6, 115, 1], [-1.6, 115, 1]], { tone: c, size: 0.8, folds: 0 }) + b.sweep([[-4.6, 119.4], [0, 118.8], [4.6, 119.4]], 1.6, m.metal.base) + rig('flame', [0, -129], flame(0, 132, 8));

  // ---- head
  const look: HeadLook = { x: 0, y: B.eye, scale: B.head, hat: 'none', hatTone: c, hair: boy ? 'short' : 'long', hairTone: m[p.hairTone], coat: c, accent: t.accents[0], woman: !boy, child: false, beard: false, look: 0, singing: true, seed }, F = H.front(look), h = H.hairFront(look), nape = N + 1, s = B.head, y = (v: number) => B.eye + v * s;
  let head = F.ear(-1) + F.ear(1) + b.form(F.face, { tone: m.skin, size: 1.4, folds: 0.04, rim: false, lift: 0.12, over: F.on }) + rig('mouth', [0, -y(-7.2)], ellipse(0, -y(-7.2), 1.35 * s, 1.4 * s, m.falu.shade) + ellipse(0, -y(-7.9), 0.9 * s, 0.5 * s, m.fabricA.base) + b.sweep([[-1.9, y(-6.5)], [0, y(-5.4)], [1.9, y(-6.5)]], 0.7, m.fabricA.shade) + b.sweep([[-1.4, y(-8.5)], [0, y(-8.9)], [1.4, y(-8.5)]], 0.8, m.fabricA.base)) + h.over;
  // the candle's light on the face from below
  if (!boy) head += b.soft(b.trace([[-5, y(-9.4)], [0, y(-11)], [5, y(-9.4)]], 3), t.color.glow, 2, o.glow);
  if (boy) head += b.form([[-9, y(5)], [-5, y(19)], [0, y(38), 1], [5, y(19)], [9, y(5)], [0, y(3.4)]], { tone: c, size: 1.6, folds: 0.1, over: b.sweep([[6, y(5)], [2, y(36)]], 4, c.shade) }) + [[0, 12, 2.4], [-3, 18, 1.2], [2.4, 22, 1.3]].map(([x, v, r]) => b.layer(b.poly(Array.from({ length: 10 }, (_, i) => { const a = (Math.PI * i) / 5, q = i % 2 ? r * 0.45 : r; return [x + q * Math.sin(a), y(v) + q * Math.cos(a)] as Pt; })), m.metal.base)).join('');
  else {
    const leaves = times(26, (i) => { const q = -1 + (i + 0.5) / 13, x = q * 8.6, v = y(7.6 - q * q * 3.4), a = i * 2.1; return b.layer(b.dab(x, v, Math.cos(a) * 3.4, Math.sin(a) * 2.6, 0.9), i % 3 ? m.fir.base : m.fir.light); });
    head += b.sweep([[-8.8, y(4.2)], [-5, y(6.8)], [0, y(7.6)], [5, y(6.8)], [8.8, y(4.2)]], 2.6, m.fir.shade) + leaves + (p.role === 'lucia' ? times(5, (i) => { const x = -8 + i * 4, v = y(8.4 - Math.abs(i - 2) * 0.7); return b.form([[x - 1.1, v + 13, 1], [x + 1.1, v + 13, 1], [x + 1.1, v, 1], [x - 1.1, v, 1]], { tone: c, size: 0.8, folds: 0 }); }) + rig('crown', [0, -y(21)], ellipse(0, -y(23), 17, 9, t.color.glow, { opacity: o.glass, filter: 'url(#§b4)' }) + times(5, (i) => flame(-8 + i * 4, y(8.4 - Math.abs(i - 2) * 0.7) + 15.4, 5))) : times(5, (i) => circle(-7 + i * 3.5, -y(6.6 - Math.abs(i - 2) * 0.8), 0.9, t.accents[0])));
  }
  const K = p.height / 150;
  return svg(80 * K, 192 * K, g(rig('hairBack', [0, -nape], h.behind, 'head') + rig('torso', [0, 0], torso) + rig('armL', [-B.shoulderX, -B.shoulder + 4], sleeve(-1), 'torso') + rig('head', [0, -nape], head, 'torso') + rig('armR', [B.shoulderX, -B.shoulder + 4], sleeve(1) + held + fingers, 'torso'), { transform: `scale(${Math.round(k * 1000) / 1000})` }), b.defs);
}
