/** The reader in the armchair, in profile. Keeps the seat, the book and its turning page where the storybook reader has them. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { d, hinge, line, path, rig, svg, times } from '../kit.ts';
import type { ReaderParams } from '../shared/characters/reader.ts';
import { builds } from './body.ts';
import { brush, type Pt } from './brush.ts';
import { heads, type HeadLook } from './head.ts';

export function seated(t: StyleTokens, p: ReaderParams): string {
  const m = t.material, o = t.shading.opacity, b = brush(t, p.top * 7 + p.book + 3), H = heads(t, b), c = t.coats[p.top], cover = t.facades[p.book], woman = p.hair !== 'short', B = builds[woman ? 'woman' : 'man'];
  const era = t.theme, trousers = era === '1900s' || era === '1950s' ? m.iron : m.clothBottom;

  // ---- legs: thighs along the seat, shins down
  const leg = (x: number, near: boolean) => {
    const dark = near ? 0 : 0.35, bare = woman && era === '1950s';
    return b.form([[x - 4, 6.4], [x + 5, 8.6], [x + 12, 6], [x + 19, 3.6], [x + 19, 0.8], [x - 5, 0.6], [x - 6, 3.4]], { tone: near ? m.falu : m.woodDark, size: 1.2, folds: 0.1, lift: -dark })
      + b.form([[x - 4, 46], [x + 4, 52], [x + 7.4, 44], [x + 6.4, 26], [x + 5, 6.6], [x - 3.6, 6.4], [x - 5, 26]], { tone: bare ? m.skin : trousers, size: 1.9, folds: 0.25, lift: -dark, over: b.crease([[x - 5, 16], [x, 14], [x + 4, 15]], 0.8, bare ? m.skin : trousers) })
      + b.form([[x - 48, 58], [x - 20, 60.6], [x, 59], [x + 7.6, 52], [x + 5, 44], [x - 4, 42.6], [x - 26, 43], [x - 48, 43]], { tone: trousers, size: 2.2, folds: 0.25, lie: 82, lift: -dark, over: b.crease([[x - 2, 57], [x - 4, 50], [x - 2, 44]], 1, trousers) });
  };
  let legs = leg(50, false) + leg(42, true);
  const lap = (tone: Tone, low: number, over: string) => b.form([[-8, 59], [14, 62.4], [44, 61.4], [56, 54], [61, 40], [63, low + 2, 1], [48, low - 1], [33, low + 1, 1], [32, 38], [26, 43], [-9, 43.6]], { tone, size: 2.6, folds: 0.4, over: over + b.crease([[44, 60], [47, 46], [45, low]], 1.2, tone) + b.crease([[54, 54], [55, 40], [55, low]], 1.2, tone) + b.crease([[10, 60], [24, 52], [30, 46]], 1.1, tone) });
  if (era === '1900s' && woman) legs += lap(t.coats[1], 8, b.sweep([[28, 12], [64, 13]], 1.4, t.accents[1]));
  else if (era === '1950s' && woman) legs += lap(t.coats[3], 30, times(5, (i) => b.sweep([[-10 + i * 14, 64], [-4 + i * 15, 28]], 1.6, m.ceramic.base, o.glass)));
  else if (p.blanket && era !== '1990s') legs += lap(m.fabricB, 24, times(4, (i) => b.sweep([[-12, 57 - i * 6], [30, 58 - i * 6], [48, 50 - i * 5], [64, 30 - i * 5]], 1.8, m.fabricA.base, o.glow)) + times(6, (i) => b.sweep([[-2 + i * 11, 64], [1 + i * 11, 22]], 1.2, m.paper.light, o.glow)));

  // ---- torso, a little rounded over the book
  const knit = times(7, (i) => b.crease([[-22 + i * 5.2, 96], [-23 + i * 5.2, 48]], 0.5, c));
  let torso = b.form([[-3, 110], [5, 110], [7, 98], [-6, 98]], { tone: m.skin, size: 1, folds: 0, lift: -0.4, rim: false })
    + b.form([[-7, 102], [2, 101], [9, 95], [woman ? 14 : 12, 82], [12.6, 66], [14, 46], [0, 43], [-21, 44], [-24, 62], [-23, 80], [-17, 96]], { tone: c, size: 2.4, folds: 0.3, over: knit + b.crease([[10, 66], [0, 60], [-8, 61]], 1.2, c) + b.crease([[12, 56], [2, 51], [-12, 52]], 1.2, c) + (era === '1900s' ? b.sweep([[-26, 94], [-8, 78], [6, 100]], 7, t.accents[0]) : '') + (era === '1990s' ? times(5, (i) => b.sweep([[-28, 94 - i * 10], [18, 94 - i * 10]], 2.4, t.color.ink, o.shadow)) : '') })
    + b.form([[-8, 104], [0, 103], [7, 104], [8.6, 99], [1, 96.6], [-9, 99]], { tone: era === '1950s' ? m.ceramic : c, size: 1, folds: 0.2 });

  // ---- arms. The far one is behind the book
  const palm = (pts: Pt[], lift: number) => b.form(pts, { tone: m.skin, size: 0.9, folds: 0.08, lift });
  const armL = b.form([[2, 94], [9, 92], [22, 82], [35, 85], [36, 78], [21, 73], [4, 82]], { tone: c, size: 1.8, folds: 0.25, lie: 70, lift: -0.4 }) + palm([[34, 85.6], [39, 88.6], [43, 88], [44, 84.6], [39, 80.4], [35, 79.4]], -0.3);
  const armR = b.form([[-18, 93], [-11, 94], [-6.4, 88], [-4.6, 76], [-6, 65], [-13, 62.4], [-19, 67], [-20.4, 80]], { tone: c, size: 1.9, folds: 0.25, over: b.crease([[-19, 76], [-12, 74], [-7, 76]], 0.9, c) }) + b.form([[-18, 69], [-13, 73.6], [-4, 72.4], [8, 73.6], [17, 78], [20, 71.4], [10, 64.6], [-4, 61.4], [-14, 62]], { tone: c, size: 1.9, folds: 0.25, lie: 100, lift: 0.1, over: b.crease([[-8, 73], [-6, 67], [-8, 62]], 0.9, c) + b.crease([[12, 76], [14, 71], [16, 68]], 0.8, c) }) + palm([[17, 78], [21.6, 80], [26, 80.4], [29, 78.6], [28, 75], [23, 71.6], [19, 71.6]], 0.2) + [0, 1, 2].map((i) => b.sweep([[23 + i, 79.4 - i * 1.8], [28.6, 81.4 - i * 2.2]], 2, m.skin.base) + b.sweep([[23 + i, 78.4 - i * 1.8], [28.6, 80.4 - i * 2.2]], 0.4, m.skin.shade)).join('');

  // ---- book, as the storybook reader has it: the page turns on the same hinge
  const block = path('M36 -75.500L44.500 -101Q36 -107.500 28.500 -107L20.500 -82Q28 -81 36 -75.500Z', m.paper.light), text = times(8, (i) => line(d`M${27.8 + (7 - i) * 0.9 - 5} ${-85.5 - (7 - i) * 2.5 + 0.4}l${i === 3 ? 7 : 10.5} 3.600`, m.paper.shade, 0.55));
  const bookBack = path('M36.500 -74L46 -102.500Q37 -109.500 27.500 -109L19 -82.500Q28 -81 36.500 -74Z', cover.shade) + block + text, page = path('M36 -75.500L44.500 -101Q34 -105.500 24 -102.500L16 -78Q27 -80 36 -75.500Z', m.paper.base) + line('M34.500 -77Q27 -80.500 18.500 -79', m.paper.shade, 0.5);
  const near = b.form([[36.5, 74, 1], [46, 102.5, 1], [32, 102.6], [20, 97.5, 1], [10.5, 69.5, 1], [24, 73.6]], { tone: cover, size: 1.8, folds: 0.1, over: b.sweep([[22, 94], [31, 97.6], [40, 99]], 0.7, m.metal.light) + b.sweep([[15, 75], [24, 77.6], [33, 78]], 0.7, m.metal.light) + b.sweep([[26, 90], [31, 86]], 4, m.metal.light, o.glow) + b.sweep([[43, 103], [33, 74]], 3.6, t.color.ink, o.shadow) });

  // ---- head, bent toward the page
  const look: HeadLook = { x: 1, y: 117, scale: B.head, hat: 'none', hatTone: c, hair: p.hair === 'bun' ? 'updo' : p.hair, hairTone: m[p.hairTone], coat: c, accent: t.accents[0], woman, child: false, beard: false, look: 1, down: true, seed: 4 }, h = H.profile(look), X = (x: number) => 1 + x * B.head, Y = (y: number) => 117 + y * B.head;
  const glasses = !p.glasses ? '' : path(d`M${X(4.4)} ${-Y(0.6)}a2.3 2.1 0 1 0 4.6 0a2.3 2.1 0 1 0 -4.600 0Z`, 'none', { stroke: m.iron.base, 'stroke-width': 0.6 }) + b.sweep([[X(4.4), Y(0.6)], [X(-1.4), Y(0.4)]], 0.6, m.iron.base);
  const head = h.back + h.head + glasses;
  return svg(150, 142, rig('legs', [-10, -50], legs) + rig('torso', [-4, -46], torso) + rig('armL', [6, -90], armL, 'torso') + rig('book', [36, -75], bookBack + rig('page', [36, -75.5], page, 'book', hinge([8.5, -25.5], [-20, -2.5], [-7, -21], [-15.5, -6.5])) + near + line('M40 -101.500q4 -5 2.500 -9.500', t.accents[0], 1.3), 'torso')
    + rig('head', [0, -102], `<g transform="rotate(12 0 -102)">${head}</g>`, 'torso') + rig('armR', [-13, -90], armR, 'torso'), b.defs);
}
