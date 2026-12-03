/** Someone who walks, in profile, facing right. Legs are built for engine/gait.ts: hip > knee > ankle. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { circle, clipped, g, rect, rig, svg, times } from '../kit.ts';
import type { WalkerParams } from '../shared/characters/walker.ts';
import { builds, wardrobe, type At } from './body.ts';
import { brush, type Pt } from './brush.ts';
import { heads, type HeadLook } from './head.ts';
import { hairdo, outfit } from './outfit.ts';
import { things } from './things.ts';

/** Someone who sits is drawn down to here, the rest is under a blanket or behind the side of a carriage. */
export const seatLine = (kind: 'man' | 'woman' | 'child') => builds[kind].hipY - 9;

export function walking(t: StyleTokens, p: WalkerParams): string {
  const m = t.material, o = t.shading.opacity, seed = Math.round(p.height) + p.coat * 3 + p.accent, b = brush(t, seed * 3 + 11), H = heads(t, b), { weave, quilting, sleeve } = wardrobe(t, b), T = things(t, b);
  const w = outfit(t, { ...p, seed }), c = w.coat, kind = w.kind, B = builds[kind], child = kind === 'child', woman = kind === 'woman', k = p.height / 170, acc = t.accents[p.accent], yarn: Tone = { light: acc, base: acc, shade: acc };
  const ankleY = 11, hip: At = [0, B.hipY - 4], knee: At = [1.4, B.knee], ankle: At = [0, ankleY];

  // ---- legs: round joints overlap, so a bent knee or ankle never opens a gap
  const leg = (near: boolean) => {
    const n = near ? 'R' : 'L', dark = near ? 0.04 : 0.5, W = w.legs.width, tone = w.legs.tone, S = w.shoes, sh = S.tone, high = S.shape === 'tall' || (S.shape === 'boots' && (woman || child)), heel = S.shape === 'heels', slim = S.shape === 'heels' || S.shape === 'shoes' ? 0.84 : 1, top = slim < 1 ? Math.min(S.top, 12) : Math.min(S.top, 19);
    const foot = b.form(heel ? [[-4.4, 9], [-6, 6], [-5.8, 3.2], [-1, 2.8], [8, 0.8], [13.4, 1], [14.6, 2.8], [12, 4.8], [8, 5.4], [3, 4.6], [-1, 5.6]] : [[-5.2 * slim, top], [-5.8 * slim, 9], [-6.4, 4.6], [-6, 1.2], [-1, 1], [8, 0.8], [13.4, 1], [15, 3.6], [12.4, 6.8], [7, 9.6], [5 * slim, 12.4], [4.8 * slim, top]], { tone: sh, size: 1.4, folds: 0.15, lie: 20, lift: 0.2 - dark, over: (S.shape === 'trainers' || S.shape === 'boots' ? times(3, (i) => b.sweep([[2.6 + i * 1.9, 12.4 - i * 1.8], [5.6 + i * 1.8, 11 - i * 1.6]], 0.5, S.shape === 'trainers' ? m.ceramic.light : m.straw.shade)) : '') + (heel ? '' : b.sweep([[6, 7.6], [8, 4.4], [8, 2]], 0.5, sh.shade)) }) + (heel ? b.sweep([[-5, 4], [-5.4, 0]], 1.9, t.color.ink) + b.sweep([[2, 1.2], [8, 0.6], [14.4, 1.4]], 1, t.color.ink) : b.sweep([[-8, 1.4], [4, 0.8], [16.4, 1.6]], S.shape === 'trainers' ? 2.4 : 1.7, S.shape === 'trainers' ? m.ceramic.base : t.color.ink));
    const instep = w.legs.bare ? b.form([[-3, 14], [3, 14], [4.6, 10], [9, 6.4], [6, 4], [-4, 5]], { tone: m.skin, size: 1, folds: 0, lift: -dark }) : '';
    const e = W > 7 ? W * 1.02 : W * 0.86, low = w.legs.bare ? 9 : high ? 14 : 8;
    const calf: Pt[] = w.legs.bare ? [[knee[0] - 4.6, knee[1] + 3], [knee[0], knee[1] + 5.4], [knee[0] + 4.8, knee[1] + 2], [4.4, 36], [3, 20], [2.8, low], [-2.8, low], [-3.4, 20], [-6, 34], [-5, 42]]
      : [[knee[0] - W, knee[1]], [knee[0] - W * 0.7, knee[1] + W * 0.7], [knee[0], knee[1] + W], [knee[0] + W * 0.7, knee[1] + W * 0.7], [knee[0] + W, knee[1]], [e + 0.6, 24], [e * 1.02, low], [0, low - 1], [-e * 1.04, low], [-e - 1.4, 30]];
    const shaft = high ? b.form([[-5.4, S.top], [0, S.top + 0.6], [5.4, S.top], [5, 18], [5.2, ankleY - 1], [0, ankleY - 5], [-5.6, ankleY - 1], [-5.4, 18]], { tone: sh, size: 1.5, folds: 0.2, lift: 0.1 - dark, over: b.crease([[-5, 15], [0, 13.4], [4, 14.6]], 0.8, sh) + b.sweep([[-6, S.top - 0.8], [6, S.top - 0.8]], 1.6, sh.shade) }) : '';
    const shin = b.form(calf, { tone, size: 2, folds: 0.2, lift: -dark, glaze: !w.legs.bare, over: w.legs.bare ? '' : b.crease([[-e, 24], [0, 21.6], [e * 0.7, 23]], 0.8, tone) + b.crease([[e, 17], [0, 15.4], [-e * 0.7, 16.4]], 0.8, tone) + b.crease([[knee[0] - W, knee[1] - 3], [knee[0], knee[1] - 5], [knee[0] + W * 0.5, knee[1] - 3.4]], 0.8, tone) });
    const thigh = b.form([[-W * 1.4, hip[1]], [-W, hip[1] + 6], [W, hip[1] + 6], [W * 1.4, hip[1]], [knee[0] + W * 1.06, knee[1] + 8], [knee[0] + W, knee[1]], [knee[0] + W * 0.7, knee[1] - W * 0.7], [knee[0], knee[1] - W], [knee[0] - W * 0.7, knee[1] - W * 0.7], [knee[0] - W, knee[1]], [knee[0] - W * 1.1, knee[1] + 8]], { tone, size: 2.2, folds: 0.2, lift: -dark, glaze: !w.legs.bare, over: b.soft(b.trace([[-18, w.hem], [18, w.hem]], 13), t.color.ink, 3, o.glow) });
    return rig(`leg${n}`, [hip[0], -hip[1]], thigh + rig(`shin${n}`, [knee[0], -knee[1]], rig(`foot${n}`, [ankle[0], -ankle[1]], w.legs.bare ? instep + foot : foot) + shin + shaft));
  };

  // ---- coat. Its hem is just wide enough for a step
  const D = child ? 1.05 : woman ? 0.93 : 1, ease = Math.max(0, w.ease) * 0.6, hem = Math.max(w.hem, 38), half = Math.max(w.flare * (woman ? 0.72 : 0.62), 11.4 + (B.hipY - hem) * 0.17) + ease * 0.4, N = B.neck, sY = B.shoulder;
  const body: Pt[] = [[4, N + 2], [8 * D, N - 7], [(woman ? 13.4 : 12.4) * D + ease, sY - 15], [(woman ? 10.4 : 12) * D + ease + w.ease * 0.3, 106], [12.4 * D + ease, B.hipY + 2], [half, hem, 1], [half * 0.4, hem - 1.6], [-half * 0.5, hem - 1.6], [-half - 0.6, hem, 1], [-13.6 * D - ease, B.hipY + 1], [-(woman ? 8.4 : 10) * D - ease, 108], [-12.6 * D - ease, sY - 12], [-10.6, sY - 1], [-5.4, N]];
  const fold = (pts: Pt[], s = 1) => b.crease(pts, s, c);
  let on = weave(w, half + 3, N, hem) + (w.quilt ? quilting(half + 4, N - 6, hem - 2, c) : fold([[-8, B.hipY + 4], [-10, B.hipY - 10], [-half * 0.74, hem]], 1.2) + fold([[5, B.hipY + 8], [7, B.hipY - 8], [half * 0.6, hem]], 1.2) + fold([[-2, B.hipY], [-2.4, hem]], 0.9) + fold([[11, sY - 20], [5, sY - 25], [1, sY - 24]], 0.9));
  if (w.yoke) on += b.layer(b.poly([[-30, N + 8], [30, N + 8], [30, N - 21], [-30, N - 20]]), w.yoke) + b.sweep([[-30, N - 20], [30, N - 21]], 1, c.shade);
  // the front edge, where it closes
  const edge = (dx: number): Pt[] => [[7.4 * D + dx, N - 8], [(woman ? 11 : 10) * D + ease + dx, sY - 17], [(woman ? 8.4 : 9.6) * D + ease + dx, 106], [10 * D + ease + dx, B.hipY], [half - 3 + dx, hem]];
  on += b.soft(b.trace(edge(-0.4), 2), t.color.ink, 1, o.glow) + b.sweep(edge(0), 0.7, t.color.ink, o.glow);
  if (w.closure === 'single' || w.closure === 'double') on += times(4, (i) => { const q = edge(w.closure === 'double' ? -3.4 : 1.2)[1 + Math.min(2, i)], y = sY - 14 - i * 13, x = q[0] - (i === 3 ? 0.6 : 0); return y < hem + 8 ? '' : circle(x, -y, 1.1, m.woodDark.base) + circle(x - 0.3, -y - 0.3, 0.4, m.woodDark.light); });
  if (w.belt) on += b.sweep([[-24, 105.2], [24, 104]], 4.6, t.color.ink, o.shadow) + b.band([[-30, 106.6], [30, 105]], 3.8, c.base) + b.sweep([[-30, 107.8], [30, 106.2]], 0.6, c.light);
  on += b.soft(b.trace([[4, sY - 10], [4, 108], [7, 86]], 6), t.color.ink, 2, o.glow) + b.soft(b.trace([[-8, N - 6], [2, N - 10], [12, N - 6]], 6), t.color.ink, 2, o.glow) + b.sweep([[-half, hem + 1.8], [0, hem - 0.2], [half, hem + 1.8]], 0.5, c.shade);
  let torso = b.form([[-3.6, N + 7], [5, N + 7], [6, N - 4], [-6, N - 4]], { tone: m.skin, size: 1, folds: 0, lift: -0.5, rim: false }) + b.form(body, { tone: c, size: 2.8, folds: 0.28, grow: 1.8, glaze: true, over: on });
  const skirt = !w.skirt ? '' : b.form([[6, 100], [13, 86], [w.skirt.flare * 0.78, 34], [w.skirt.flare * 0.86, w.skirt.hem, 1], [0, w.skirt.hem - 1.8], [-w.skirt.flare * 1.02, w.skirt.hem, 1], [-w.skirt.flare * 0.8, 40], [-15, 88], [-8, 100]], { tone: w.skirt.tone, size: 2.8, folds: 0.4, glaze: true, over: times(6, (i) => { const q = (i + 0.5) / 6 * 2 - 1, f = w.skirt!.flare; return b.crease([[q * 11, 92], [q * f * 0.7, 44], [q * f * 0.92, 5]], 1.2, w.skirt!.tone); }) + b.soft(b.trace([[-22, hem - 2], [22, hem - 2]], 12), t.color.ink, 3, o.glow) });

  // ---- collar and scarf
  if (w.collar === 'lapel' || w.collar === 'flat') torso += b.form([[-6, N + 4], [4, N + 1], [9.6, N - 9], [10.4 * D, N - (w.collar === 'lapel' ? 19 : 12)], [4.4, N - 12], [-1, N - 6], [-6.6, N - 3]], { tone: c, size: 1.4, folds: 0.05, lift: 0.1, glaze: true });
  if (w.collar === 'stand') torso += b.form([[-6, N + 5], [6.4, N + 4], [8, N - 5], [0, N - 6.6], [-7.4, N - 3]], { tone: c, size: 1.5, folds: 0.05, glaze: true });
  const wool = w.scarf === 'tucked' && t.theme !== 'pastel' ? m.ceramic : yarn, dim = (pts: Pt[], s: number) => b.sweep(pts, s, t.color.ink, o.shadow);
  if (w.scarf !== 'none' && w.scarf !== 'shawl') {
    if (w.scarf === 'long' || (w.scarf === 'wrap' && seed % 2)) torso += b.form([[-5, N], [-10, N - 2], [-14.4, N - 12], [-17, N - 25, 1], [-11, N - 27, 1], [-9, N - 14], [-4, N - 6]], { tone: wool, size: 1.4, folds: 0.2, rim: false, over: [0, 3].map((q) => b.sweep([[-19, N - 20 - q], [-8, N - 22.4 - q]], 0.8, m.paper.base)).join('') + dim([[-8, N - 4], [-11, N - 27]], 2) });
    torso += b.form([[-6.4, N + 4.4], [0, N + 3], [7.6, N + 3.4], [9.8, N - 2], [6, N - 6.6], [-2, N - 7], [-8.4, N - 2.6]], { tone: wool, size: 1.5, folds: 0.15, rim: false, over: dim([[-8, N + 1], [0, N - 1.6], [10, N + 0.6]], 1.2) + dim([[-8, N - 2], [0, N - 4.6], [9, N - 3]], 0.9) + dim([[-6, N + 5], [0, N + 3], [8, N + 4]], 3) });
  }
  if (w.collar === 'fur') torso += H.furLine([[-7, N + 2], [-1, N - 3], [6, N - 7], [10 * D, N - 15]], 3.6, m.woodDark);
  const shawl = w.scarf !== 'shawl' ? '' : b.form([[-5, N + 2], [5, N + 1], [11, N - 8], [14, 124], [13, 112, 1], [2, 110], [-8, 104], [-15, 96, 1], [-15, 118], [-12.4, N - 8]], { tone: w.hatTone, size: 2.2, folds: 0.35, glaze: true, over: b.sweep([[14, 114], [2, 111.6], [-8, 106], [-15.6, 98]], 0.8, m.paper.base) + b.crease([[0, N - 4], [5, 124], [6, 112]], 1, w.hatTone) + b.crease([[-5, N - 4], [-8, 122], [-7, 106]], 1, w.hatTone) });

  // ---- arms
  const arm = (near: boolean, elbow: At, wrist: At, held = '', grip = false) => {
    const n = near ? 'R' : 'L', at: At = [-1, sY - 7], s = sleeve(w, B, at, elbow, wrist, { q: 1, dark: near ? 0.02 : 0.45, side: true, grip });
    return rig(`arm${n}`, [at[0], -at[1]], s.upper + rig(`fore${n}`, [elbow[0], -elbow[1]], s.fore + rig(`hand${n}`, [wrist[0], -wrist[1]], held + s.hand + s.cuff)), 'torso');
  };
  const carries = p.hold === 'gift', drives = p.hold === 'reins', rest: [At, At] = [[-3.6, B.elbow], [0.6, B.wrist]], gy = sY - 28;
  const grip = (name: string, x: number, y: number) => rig(name, [x, -y], '');
  const armL = drives ? arm(false, [4, B.elbow + 1], [23, B.elbow + 0.6], grip('reinHandL', 28, B.elbow + 0.6), true) : carries ? arm(false, [5, B.elbow + 1], [22, gy - 9], '', true) : arm(false, ...rest);
  const armR = drives ? arm(true, [1, B.elbow - 0.6], [19.6, B.elbow - 1.4], grip('reinHand', 24.6, B.elbow - 1.6), true) : p.hold === 'leash' ? arm(true, [-1.6, B.elbow], [10.6, B.wrist + 8], grip('leashHand', 14, B.wrist + 4.6), true) : carries ? arm(true, [0, B.elbow - 1], [17, gy - 10], '', true) : p.hold === 'lantern' ? arm(true, [-1, B.elbow], [13, B.wrist + 10], T.lantern(17, B.wrist + 6.4), true) : arm(true, ...rest, p.hold === 'bag' ? T.bag(1, B.wrist - 5, p.accent) : '', p.hold === 'bag');
  if (carries) torso += T.gift(25, gy, 25, 19, T.wrapping(p.coat, p.accent));

  // ---- head
  const look: HeadLook = { x: 1.6, y: B.eye, scale: B.head, hat: w.hat, hatTone: w.hatTone, hair: hairdo(t, kind, p.hair), moustache: t.theme === '1900s' && kind === 'man' && !p.beard, hairTone: m[p.hairTone], coat: c, accent: acc, woman, child, beard: p.beard, look: 1, seed }, head = H.profile(look), neck = N + 1;
  return svg(130 * k, 194 * k, g((p.seat ? '' : leg(false)) + armL + (p.seat ? '' : leg(true)) + rig('hairBack', [0, -neck], head.back, 'head') + rig('torso', [0, -B.hipY], (p.seat ? clipped('seat', rect(-60, -200, 120, 200 - seatLine(kind), t.color.ink), torso) : (skirt ? rig('skirt', [0, -96], skirt) : '') + torso)) + rig('head', [0, -neck], head.head, 'torso') + armR + (shawl ? rig('torso', [0, -B.hipY], shawl) : ''), { transform: `scale(${Math.round(k * 1000) / 1000})` }), b.defs);
}
