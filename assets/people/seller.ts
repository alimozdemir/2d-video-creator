/** Head, neck and shoulders of someone behind a counter, for buildings that have a seller drawn in. `y` is the height of the counter. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { rig } from '../kit.ts';
import { builds } from './body.ts';
import { brush, mirrored, type Pt } from './brush.ts';
import { heads, type HeadLook } from './head.ts';
import { hairdo, outfit } from './outfit.ts';

export function seller(t: StyleTokens, cx: number, y: number, p: { hat: 'beanie' | 'none'; hair: 'short' | 'long'; hairTone: Tone; coat: number; accent: number; apron: boolean; seed: number }): { body: string; head: string; defs: string } {
  const b = brush(t, p.seed * 13 + 5), H = heads(t, b), w = outfit(t, { height: 170, ...p }), kind = w.kind, B = builds[kind], m = t.material, o = t.shading.opacity, lift = y - 104, at = (pts: readonly Pt[]): Pt[] => pts.map(([x, v, c]) => [x + cx, v + lift, c]), N = B.neck + lift, c = w.coat;
  const half: Pt[] = [[B.neckW + 1, B.neck + 1], [B.shoulderX * 0.6, B.neck - 3.6], [B.shoulderX + 2, B.shoulder], [B.shoulderX + 6, B.shoulder - 8], [B.shoulderX + 8, 116], [B.shoulderX + 7, 104, 1], [0, 104]];
  let body = b.form(at([[-B.neckW, B.neck + 8], [B.neckW, B.neck + 8], [B.neckW + 1, B.neck - 4], [-B.neckW - 1, B.neck - 4]]), { tone: m.skin, size: 1, folds: 0, lift: -0.5, rim: false }) + b.form(at(mirrored(half)), { tone: c, size: 2.4, folds: 0.3, glaze: true, over: b.crease(at([[-B.shoulderX, 124], [-B.shoulderX + 1, 104]]), 1.2, c) + b.crease(at([[B.shoulderX, 124], [B.shoulderX - 1, 104]]), 1.2, c) });
  if (p.apron) body += b.form(at([[-10, 128, 1], [10, 128, 1], [13, 104, 1], [-13, 104, 1]]), { tone: m.paper, size: 2, folds: 0.25 }) + b.sweep(at([[-9, 127], [-6, 142]]), 1.4, m.paper.base) + b.sweep(at([[9, 127], [6, 142]]), 1.4, m.paper.shade);
  const acc = t.accents[p.accent];
  body += b.form([[cx - 8, N + 4.4], [cx, N + 2.6], [cx + 8, N + 4.4], [cx + 9.6, N - 1.4], [cx, N - 6.4], [cx - 9.6, N - 1.4]], { tone: { light: acc, base: acc, shade: acc }, size: 1.4, folds: 0.1, rim: false, over: b.sweep([[cx - 9, N + 1], [cx, N - 2], [cx + 9, N + 1]], 1.2, t.color.ink, o.shadow) });
  const look: HeadLook = { x: cx, y: B.eye + lift, scale: B.head, hat: w.hat, hatTone: w.hatTone, hair: hairdo(t, kind, p.hair), hairTone: p.hairTone, coat: c, accent: acc, woman: kind === 'woman', child: false, beard: false, moustache: t.theme === '1900s' && kind === 'man', look: 0.2, seed: p.seed }, F = H.front(look), h = H.hairFront(look), hidden = H.covered(look);
  const head = (hidden ? H.cowl(look) : F.ear(-1) + F.ear(1)) + b.form(F.face, { tone: m.skin, size: 1.4, folds: 0.04, rim: false, lift: 0.12, over: F.on }) + F.beard + (hidden ? '' : h.over) + H.hat(look, 'front');
  return { body: (hidden ? '' : h.behind) + body, head: rig('head', [cx, -(N + 1)], head), defs: b.defs };
}
