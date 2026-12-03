/** A dog seen from the side, facing right. Five builds, standing on jointed legs or sitting. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import type { Vec } from '../../engine/gait.ts';
import { between, circle, ellipse, line, rig, times } from '../kit.ts';
import { smooth, type Pt } from '../people/brush.ts';
import { breeds, isPoodle, type BreedName } from './breeds.ts';
import { legRig, moved, type Coat, type Joints } from './coat.ts';

export interface DogLook {
  breed: BreedName;
  /** Which of the breed's three colors. */
  color: number;
  pose: 'stand' | 'sit';
  /** A winter coat for the dog. */
  jacket: boolean;
  /** Index into tokens.accents, for collar and jacket. */
  accent: number;
  seed: number;
}

/** Light parts of the coat: where, and how soft. */
interface Colors { tone: Tone; /** Muzzle, chest, belly and feet. */ pale?: Tone; /** Ears and back. */ dark?: Tone; patches?: boolean; nose?: Tone }

export function drawDog(t: StyleTokens, b: Coat, prefix: string, p: DogLook): string {
  const m = t.material, o = t.shading.opacity, B = breeds[p.breed], q = B.withers / 57, sitting = p.pose === 'sit', rough = B.hair !== 'smooth';
  const colors: Record<BreedName, Colors[]> = {
    retriever: [{ tone: m.straw, pale: m.ceramic }, { tone: m.iron }, { tone: m.woodDark }],
    husky: [{ tone: m.granite, pale: m.skate, dark: m.iron }, { tone: m.wood, pale: m.skate, dark: m.woodDark }, { tone: m.skate }],
    dachshund: [{ tone: m.woodDark, pale: m.wood }, { tone: m.iron, pale: m.wood }, { tone: m.wood }],
    terrier: [{ tone: m.skate, dark: m.woodDark, patches: true }, { tone: m.skate, dark: m.iron, patches: true }, { tone: m.wood, pale: m.straw }],
    poodle: [{ tone: m.straw }, { tone: m.iron }, { tone: m.skate }],
    standardPoodle: [{ tone: m.straw }, { tone: m.iron }, { tone: m.skate }],
  }, C = colors[p.breed][p.color % 3], c = C.tone, pale = C.pale, dark = C.dark;
  const size = Math.max(0.55, 1.25 * q), fur = { size, long: rough ? 5 : 3.6, folds: B.hair === 'thick' || B.hair === 'long' ? 0.3 : 0.16 };
  const blurOf = (w: number): 1 | 2 | 3 => (w * q > 5 ? 3 : w * q > 2 ? 2 : 1);
  const patch = (pts: readonly Pt[], tone: Tone, w = 5) => b.stain(pts, tone.base, blurOf(w)), dim = (pts: readonly Pt[], w: number, opacity: number = o.glow) => b.soft(b.trace(pts, w * q), t.color.ink, blurOf(w), opacity), shine = (pts: readonly Pt[], w: number, tone = c) => b.soft(b.trace(pts, w * q), tone.light, blurOf(w), o.glow);
  const curly = (pts: readonly Pt[], lift = 0) => (B.hair === 'curly' ? b.curls(pts, 2.6, c, lift) : '');
  /** A woolly edge for the poodle: the outline swells between its points. */
  const wool = (pts: readonly Pt[], amp = 0.9): Pt[] => {
    if (B.hair !== 'curly') return [...pts];
    const area = pts.reduce((n, [x, y], i) => { const [X, Y] = pts[(i + 1) % pts.length]; return n + x * Y - X * y; }, 0), s = area > 0 ? 1 : -1;
    return pts.flatMap(([x, y], i): Pt[] => { const [X, Y] = pts[(i + 1) % pts.length], l = Math.hypot(X - x, Y - y), n = Math.max(1, Math.round(l / 3.4)); return Array.from({ length: n }, (_, k): Pt[] => { const h = amp * between(b.r, 0.5, 1.5), f = (k + between(b.r, 0.3, 0.7)) / n; return [[x + (X - x) * k / n, y + (Y - y) * k / n], [x + (X - x) * f + s * ((Y - y) / l) * h, y + (Y - y) * f - s * ((X - x) / l) * h]]; }).flat(); });
  };

  // ---- legs
  const w = B.bone * q, scaled = (rows: [number, number, number][], f = w) => rows.map(([a, k, z]) => [a, k * f, z * f] as [number, number, number]);
  const socks = C.patches ? undefined : pale, woolly = B.hair === 'curly' ? 1.45 : 1;
  const paw = (joint: Vec, toe: Vec, dk: number) => {
    const u = toe[0] - joint[0], h = joint[1] - toe[1], [x, y] = toe, tone = socks ?? c;
    return b.form([[joint[0] - 1.9 * w, joint[1] + 0.6 * w], [joint[0] + 0.6 * w, joint[1] + 1.8 * w], [joint[0] + u * 0.55, y + h * 0.98], [x + 0.1 * w, y + h * 0.56], [x + 0.35 * w, y + 0.6 * w], [x, y, 1], [joint[0] - 1.2 * w, y, 1], [joint[0] - 2.2 * w, y + h * 0.4]], { tone, size: size * 0.75, folds: 0.1, lift: 0.05 - dk, over: [0.3, 0.62].map((f) => b.sweep([[joint[0] + u * f + 0.9 * w, y + h * 0.62], [joint[0] + u * f + 1.3 * w, y + 0.2 * w]], 0.5 * w, t.color.ink, o.glow)).join('') });
  };
  const fore = (near: boolean) => {
    const j = near ? B.fore : moved(B.fore, 2.4 * q, 1.5 * q), dk = near ? 0.02 : 0.5, [s, e, k, f, toe] = j, X = s[0], Y = s[1], at = (pts: [number, number][]): Pt[] => pts.map(([x, y]) => [X + x * q * B.bone ** 0.4, Y + y * (Y - e[1]) / 13]);
    const upper = b.melt(at([[-5, 8], [5, 7], [8.4, 0], [6.4, -9], [0, -32], [-18, -32], [-14, -12], [-11, 0]]), blurOf(5.4), b.form(at([[-3, 11], [5, 10], [9.4, 2], [8.4, -6], [2, -13], [-6, -18], [-13, -17], [-15.4, -11], [-12, -2], [-8, 6]]), { tone: c, ...fur, lift: -dk * 0.9 + 0.05, over: dim([[X - 9 * q, Y - 4 * q], [X - 9.6 * q, Y - 10 * q], [e[0] - 1 * q, e[1] - 4 * q]], 3, o.shadow) }));
    const forearm = b.hung(e, k, 0.4 * q, blurOf(3), b.form(wool(b.bone(e, k, scaled([[0, 4.6, 4.6], [0.3, 3.6, 3.9], [0.7, 2.5, 2.7], [1, 2.3, 2.5]], w * woolly)), 0.6), { tone: c, ...fur, size: size * 0.9, lift: -dk, over: (socks ? patch([[k[0] - 9 * w, e[1] - (e[1] - k[1]) * 0.3], [k[0] + 9 * w, e[1] - (e[1] - k[1]) * 0.45], [k[0] + 9 * w, k[1] - 9 * w], [k[0] - 9 * w, k[1] - 9 * w]], socks, 4) : '') + curly(b.bone(e, k, scaled([[0, 4.6, 4.6], [1, 3, 3]], w * woolly)), -dk) }))
      + (B.hair === 'long' ? b.tufts([[e[0] - 3.6 * w, e[1] - 1], [(e[0] + k[0]) / 2 - 2.8 * w, (e[1] + k[1]) / 2], [k[0] - 1.8 * w, k[1] + 2]], 9, 5 * q, 0.9 * q, near ? c.base : c.shade, { out: 28, side: -1 }) : '');
    const cannon = b.hung(k, f, 0.3 * q, blurOf(2), b.form(wool(b.bone(k, f, scaled([[0, 2.3, 2.5], [0.5, 2, 2.1], [1, 2.1, 2.3]], w * woolly)), 0.5), { tone: socks ?? c, ...fur, size: size * 0.8, lift: -dk, over: curly(b.bone(k, f, scaled([[0, 3, 3], [1, 3, 3]], w)), -dk) }));
    return legRig(prefix, `fore${near ? 'R' : 'L'}`, j, [upper, forearm, cannon, paw(f, toe, dk)]);
  };
  const hind = (near: boolean) => {
    const j = near ? B.hind : moved(B.hind, 2.6 * q, 1.5 * q), dk = near ? 0.02 : 0.5, [h, s, k, f, toe] = j, X = h[0], Y = h[1], v = (Y - s[1]) / 12.5, at = (pts: [number, number][]): Pt[] => pts.map(([x, y]) => [X + x * q * (B.bone > 1.3 ? 1.1 : 1), Y + y * v]);
    const thigh = b.melt(at([[-6, 5], [2, 3], [7, -4], [10, -10], [12, -40], [-30, -40], [-30, -6], [-12, 2]]), blurOf(5.4), b.form(wool(at([[-5, 10.6], [3, 9], [9.6, 0], [11.6, -9], [10, -15], [4, -17.6], [-2, -16], [-7.6, -9], [-10.6, 0], [-9.6, 6]])), { tone: c, ...fur, lift: -dk * 0.9 + 0.04, over: shine(at([[-4, 6], [-5, 0], [-2, -8]]), 5) + dim(at([[3, 6], [8, -2], [9.4, -10]]), 3, o.shadow) + curly(at([[-9, 9], [10, 9], [10, -17], [-9, -17]]), -dk) }));
    const gaskin = b.hung(s, k, 0.6 * q, blurOf(3.4), b.form(wool(b.bone(s, k, scaled([[0, 9, 4.6], [0.25, 8.4, 4.2], [0.58, 4.4, 3.1], [0.88, 2.3, 2.3], [1, 2.3, 2.4]], w * (woolly > 1 ? 1.15 : 1))), 0.7), { tone: c, ...fur, size: size * 0.9, lie: -40, lift: -dk, over: (socks ? patch([[k[0] - 9 * w, k[1] + 4 * w], [k[0] + 12 * w, k[1] + 9 * w], [k[0] + 12 * w, k[1] - 9 * w], [k[0] - 9 * w, k[1] - 9 * w]], socks, 4) : '') + curly(b.bone(s, k, scaled([[0, 7, 4], [1, 3, 3]], w)), -dk) }))
      + (B.hair === 'long' ? (() => { const g = b.bone(s, k, scaled([[0, 8.4, 4], [0.25, 7.6, 4], [0.58, 3.8, 3], [0.8, 2, 2]])), n = g.length; return b.tufts([g[n - 2], g[n - 3], g[n - 4], g[n - 5]], 11, 5.4 * q, 1 * q, near ? c.base : c.shade, { out: 24, side: -1 }) + (near ? b.tufts([g[n - 2], g[n - 3], g[n - 4]], 7, 4.4 * q, 0.8 * q, c.light, { out: 16, side: -1, opacity: o.glow }) : ''); })() : '');
    const cannon = b.hung(k, f, 0.2 * q, blurOf(2), b.form(wool(b.bone(k, f, scaled([[-0.06, 2.4, 1.9], [0.12, 2.7, 2.3], [0.5, 2, 2], [1, 2.1, 2.3]], w * woolly)), 0.5), { tone: socks ?? c, ...fur, size: size * 0.8, lift: -dk, over: curly(b.bone(k, f, scaled([[0, 3, 3], [1, 3, 3]], w)), -dk) }));
    return legRig(prefix, `hind${near ? 'R' : 'L'}`, j, [thigh, gaskin, cannon, paw(f, toe, dk)]);
  };

  // ---- a sitting dog turns its trunk down around the shoulder until the rump is on the ground
  const S0 = B.fore[0], hip = B.hind[0], dx = hip[0] - S0[0], low = B.hind[4][1] + (hip[1] - B.hind[1][1]) * (B.bone > 1.3 ? 1.1 : 1.02) + 1.2 * q, angle = sitting ? Math.asin(Math.min(0.95, (S0[1] - low) / Math.hypot(dx, hip[1] - S0[1]))) : 0;
  /** The chest turns less than the rump, so that it does not stick out in front. */
  const T = ([x, y, e]: Pt): Pt => { const a = angle * (0.25 + 0.75 * Math.min(1, Math.max(0, (S0[0] + 7 * q - x) / (22 * q)))), ca = Math.cos(a), sa = Math.sin(a); return [S0[0] + (x - S0[0]) * ca - (y - S0[1]) * sa, S0[1] + (x - S0[0]) * sa + (y - S0[1]) * ca, e]; }, TT = (pts: readonly Pt[]) => (sitting ? pts.map(T) : [...pts]);
  const neckBase = T([...B.neckAt]), nx = sitting ? neckBase[0] - B.neckAt[0] : 0, ny = sitting ? neckBase[1] - B.neckAt[1] : 0, N = (pts: readonly Pt[]): Pt[] => pts.map(([x, y, e]) => [x + nx, y + ny, e]), V = ([x, y]: Vec): Vec => [x + nx, y + ny];

  // ---- trunk
  const tr = B.trunk, belly = tr.filter(([, y], i) => i > 5 && i < 13 && y > 0), back = tr.slice(0, 5);
  const saddle: Pt[] = [...back.map(([x, y]) => [x, y + 6 * q] as Pt), [back[4][0] - 2 * q, back[4][1] - 6 * q], [back[2][0], back[2][1] - 9 * q], [back[0][0] + 5 * q, back[0][1] - 12 * q]];
  let on = (pale && !C.patches ? patch(TT([...belly.map(([x, y]) => [x, y + 5 * q] as Pt), [tr[14][0] + 6 * q, tr[14][1]], [tr[10][0] + 4 * q, tr[10][1] - 12 * q], [tr[7][0], tr[7][1] - 12 * q]]), pale, B.hair === 'smooth' ? 4 : 6) : '') + (dark && !C.patches ? patch(TT(saddle), dark, 7) : '');
  if (C.patches && dark) on += patch(TT([[-6 * q * 1.8, tr[2][1] + 2], [4, tr[1][1] + 3], [3, tr[1][1] - 7], [-4, tr[2][1] - 9], [-11, tr[3][1] - 6]]), dark, 2) + patch(TT([[tr[4][0] - 3, tr[4][1] + 3], [tr[4][0] + 3, tr[4][1] + 3], [tr[4][0] + 2, tr[4][1] - 5], [tr[4][0] - 3, tr[4][1] - 5]]), dark, 2);
  on += shine(TT([[tr[3][0] - 2, tr[3][1] - 5 * q], [tr[2][0], tr[2][1] - 6 * q], [tr[0][0] - 2, tr[0][1] - 9 * q]]), 6) + dim(TT([[tr[6][0] + 3 * q, tr[6][1] + 2 * q], [tr[9][0], tr[9][1] + 2.6 * q], [tr[11][0], tr[11][1] + 3 * q]]), 5) + dim(TT([[tr[7][0] + 4 * q, tr[7][1] + 2 * q], [tr[7][0] + 6 * q, tr[7][1] + 9 * q]]), 3, o.shadow) + curly(TT(tr));
  let trunk = b.form(wool(TT(tr)), { tone: c, ...fur, size: size * 1.1, lie: 90 - (angle * 180) / Math.PI, over: on });
  if (B.hair === 'long' || B.hair === 'thick') trunk += b.tufts(TT([tr[7], tr[8], tr[9], tr[10], tr[11], tr[12]]), 16, 4.6 * q, 1.1 * q, (pale ?? c).base, { out: B.hair === 'long' ? 150 : 162, side: 1 }) + b.tufts(TT([tr[15], tr[14], tr[13], tr[12]]), 8, 4.4 * q, 1 * q, (pale ?? c).base, { out: 18, side: 1 });
  if (B.hair === 'rough') trunk += b.tufts(TT([tr[7], tr[8], tr[9], tr[10], tr[11]]), 12, 2.4, 0.5, c.base, { out: 154, side: 1 });

  // ---- tail. A sitting dog lays it on the ground behind itself
  const root = sitting ? T([...B.tailAt]) : B.tailAt, curled = p.breed === 'husky' || isPoodle(p.breed) || p.breed === 'terrier', ta = sitting ? (curled ? angle * 0.5 : angle * 0.62) : 0, tip = (pts: readonly Pt[]): Pt[] => pts.map(([x, y, e]) => { const a = x - B.tailAt[0], z = y - B.tailAt[1]; return [root[0] + a * Math.cos(ta) - z * Math.sin(ta), Math.max(1.4 * q, root[1] + a * Math.sin(ta) + z * Math.cos(ta)), e]; });
  const far = Math.max(...B.tail.map(([x]) => B.tailAt[0] - x)) * 0.86, thick = B.hair === 'long' ? 6.4 * q : 3.4 * q ** 0.7, X0 = root[0];
  /** Laid flat on the ground behind the dog, in the order of `B.tail`: along the top to the tip and back below. */
  const laid: Pt[] = [[X0 + 3 * q, root[1] + 1.6 * q], [X0 - far * 0.2, thick * 1.2], [X0 - far * 0.5, thick], [X0 - far * 0.8, thick * 0.8], [X0 - far, 1.4 * q], [X0 - far * 0.94, 0.5 * q], [X0 - far * 0.7, 0.3], [X0 - far * 0.4, 0.3], [X0 - far * 0.1, 0.4], [X0 + 5 * q, 1]];
  const tailPts = sitting && !curled ? laid : tip(B.tail), tl = tailPts.length;
  const tail = b.form(wool(tailPts), { tone: c, ...fur, size: size * 0.9, lie: p.breed === 'retriever' || p.breed === 'dachshund' ? -72 : -20, over: (pale && B.hair === 'thick' ? patch([tailPts[3], tailPts[5], tailPts[7], tailPts[8], tailPts[9]], pale, 3) : '') + (dark && B.hair === 'thick' ? patch([tailPts[0], tailPts[1], tailPts[2], tailPts[tl - 2], tailPts[tl - 1]], dark, 4) : '') + curly(tailPts) })
    + (B.hair === 'long' ? (sitting ? b.tufts([tailPts[1], tailPts[2], tailPts[3], tailPts[4]], 9, 5 * q, 1.1 * q, c.light, { out: 8, side: -1, opacity: o.glow }) + b.tufts([tailPts[3], tailPts[4]], 4, 6 * q, 1.2 * q, c.base, { out: 4 }) : b.tufts([tailPts[9], tailPts[8], tailPts[7], tailPts[6], tailPts[5], tailPts[4]], 16, 6 * q, 1.1 * q, c.base, { out: 24, side: -1 })) : B.hair === 'thick' ? b.tufts([tailPts[0], tailPts[1], tailPts[2], tailPts[3], tailPts[4], tailPts[5], tailPts[6]], 16, 4.4 * q, 1.1 * q, (dark ?? c).light, { out: 22, side: 1 }) : B.hair === 'rough' ? b.tufts([tailPts[6], tailPts[5], tailPts[4], tailPts[3]], 6, 2.6, 0.5, c.base, { out: 20, side: -1 }) : '');

  // ---- neck and head
  const [la, lz] = B.neckLine.map(V), nk = N(B.neck), up = (v: Vec, d: number): Pt => [v[0], v[1] + d];
  const neck = b.melt([up([la[0] - 9 * q, la[1] + 2 * q], 0), up([la[0] - 4 * q, la[1]], 40 * q), up([lz[0] + 20 * q, lz[1]], 50 * q), up([lz[0] + 8 * q, lz[1] - 2 * q], 0)], blurOf(B.withers > 50 ? 5.4 : 2.4), b.form(wool(nk), { tone: c, ...fur, lie: -32, lift: 0.06, over: (pale && !C.patches ? patch([nk[3], nk[4], nk[5], nk[6], [nk[6][0] + 9 * q, nk[6][1]], [nk[4][0] + 9 * q, nk[4][1]]], pale, 5) : '') + (dark && !C.patches ? patch([nk[0], nk[1], nk[2], [nk[2][0] - 8 * q, nk[2][1]], [nk[0][0] - 8 * q, nk[0][1]]], dark, 5) : '') + dim([nk[4], nk[5], nk[6]], 4) + curly(nk) }))
    + (B.hair === 'thick' || B.hair === 'long' ? b.tufts([nk[4], nk[5], nk[6]], 8, 5 * q, 1.1 * q, (pale ?? c).base, { out: 22, side: 1 }) : '');
  const hd = N(B.head), E = V(B.eye), nose = V(B.nose), n = hd.length, hq = q ** 0.8, stop = hd.reduce((a, z) => (Math.abs(z[0] - E[0] - 2 * q) + (z[1] < E[1] ? 99 : 0) < Math.abs(a[0] - E[0] - 2 * q) + (a[1] < E[1] ? 99 : 0) ? z : a));
  let face = '';
  if (pale && !C.patches) face += patch([[E[0] + 1 * q, E[1] - 2 * q], [nose[0] + 3, nose[1] + (B.hair === 'thick' ? 4 : 1) * q], [nose[0] + 3, nose[1] - 12 * q], hd[n - 2], [E[0] - 5 * q, E[1] - 5 * q]], pale, 3) + (B.hair === 'thick' ? patch([[E[0] - 1 * q, E[1] + 1.4 * q], [E[0] + 1.4 * q, E[1] + 4.4 * q], [E[0] + 3 * q, E[1] + 2 * q]], pale, 2) : p.breed === 'dachshund' ? circle(E[0] + 0.4, -(E[1] + 1.4), 0.6, pale.base) : '');
  if (dark) face += C.patches ? patch([[E[0] + 1.6, E[1] - 2], [E[0] + 1.6, E[1] + 4], [hd[0][0] - 3, hd[1][1] + 4], [hd[0][0] - 3, hd[n - 1][1] - 2], [E[0] - 3, E[1] - 6]], dark, 2) : patch([[E[0] + 2 * q, stop[1] + 3 * q], [E[0] - 1 * q, E[1] + 1.6 * q], [hd[0][0] - 2 * q, hd[0][1] - 4 * q], [hd[0][0] - 2 * q, hd[2][1] + 5 * q]], dark, 3);
  face += dim([hd[n - 1], hd[n - 2], hd[n - 3]], 3) + dim([[E[0] + 3 * q, E[1] - 1.6 * q], [E[0] + 3.6 * q, E[1] - 4 * q], [E[0] + 2 * q, E[1] - 6 * q]], 1.6, o.faint) + shine([[E[0] - 7 * q, E[1] + 3 * q], [E[0] - 2 * q, E[1] + 3.6 * q]], 3) + (B.hair === 'curly' ? b.curls(hd.slice(0, 4).concat([[E[0] - 2, E[1] - 5]]), 2.4, c) : '');
  face += b.sweep(N(B.mouth), 0.6 * hq, t.color.ink, o.glow) + b.sweep(N(B.mouth), 0.3 * hq, t.color.ink) + ellipse(E[0], -E[1], 1.5 * hq, 1.15 * hq, t.color.ink) + ellipse(E[0] + 0.1 * hq, -E[1], 1.05 * hq, 0.85 * hq, p.breed === 'husky' ? t.color.glass : m.woodDark.base) + circle(E[0] + 0.15 * hq, -E[1], 0.72 * hq, t.color.ink) + circle(E[0] - 0.3 * hq, -E[1] - 0.4 * hq, 0.24 * hq, m.ceramic.light) + b.sweep([[E[0] - 2 * hq, E[1] + 0.1 * hq], [E[0] - 0.2 * hq, E[1] + 1.35 * hq], [E[0] + 1.9 * hq, E[1] + 0.2 * hq]], 0.75 * hq, t.color.ink, o.glow) + b.sweep([[E[0] - 1.4 * hq, E[1] + 2.4 * hq], [E[0] + 0.4 * hq, E[1] + 3 * hq], [E[0] + 2 * hq, E[1] + 2.2 * hq]], 0.8 * hq, c.light, o.glow);
  const head = b.form(wool(hd, 0.5), { tone: c, ...fur, size: size * 0.85, folds: 0.12, lie: 68, lift: 0.08, over: face })
    + ellipse(nose[0], -nose[1], 1.9 * hq, 1.5 * hq, C.nose?.base ?? t.color.ink, { transform: `rotate(20 ${Math.round(nose[0] * 100) / 100} ${-Math.round(nose[1] * 100) / 100})` }) + ellipse(nose[0] - 0.5 * hq, -nose[1] - 0.7 * hq, 0.6 * hq, 0.35 * hq, m.ceramic.light, { opacity: o.glow })
    + (B.hair === 'rough' ? b.tufts([hd[8], hd[9], hd[10], hd[11]], 11, 2.2, 0.6, c.base, { out: 140, side: 1 }) + b.tufts([hd[8], hd[9], hd[10]], 6, 1.8, 0.4, c.shade, { out: 135, side: 1, opacity: o.glow }) : B.hair === 'thick' ? b.tufts([hd[n - 4], hd[n - 3], hd[n - 2], hd[n - 1]], 9, 4.4 * q, 1 * q, (pale ?? c).base, { out: 24, side: 1 }) : '')
    + (B.hair === 'curly' ? b.form(wool([[hd[0][0] - 2, hd[0][1] + 1], [hd[0][0] - 1, hd[2][1] + 1], [hd[2][0] - 1, hd[2][1] + 4.6], [hd[3][0], hd[2][1] + 3.4], [hd[3][0] + 1.6, hd[3][1]], [hd[2][0], hd[2][1] - 2.4], [hd[1][0], hd[1][1] - 3]], 0.9), { tone: c, ...fur, over: b.curls([[hd[0][0] - 2, hd[0][1]], [hd[3][0] + 2, hd[2][1] + 5]], 2.2, c, 0.1) }) : '');
  const earTone = dark ?? (p.breed === 'retriever' && c === m.straw ? { light: m.straw.base, base: m.straw.shade, shade: m.straw.shade } : c), drop = B.ear[0][1] - Math.min(...B.ear.map((e) => e[1])) > 4 * q + 1;
  const ear = (near: boolean) => { const e = N(B.ear).map(([x, y, k]) => [x + (near ? 0 : drop ? 3 : 4.4) * q, y + (near ? 0 : 0.8 * q), k] as Pt); return b.form(wool(e, 0.7), { tone: earTone, ...fur, size: size * 0.8, lift: near ? 0.08 : -0.45, over: drop ? dim([e[1], e[2], e[3]], 2) + curly(e) : near ? b.soft(b.poly([e[0], e[2], e[3], e[5]].map(([x, y]) => [(x * 3 + e[6][0]) / 4 + 0.6 * q, (y * 3 + e[6][1]) / 4] as Pt)), m.fabricA.shade, 1, o.shadow) : '' }) + (near && B.hair === 'long' ? b.tufts([e[3], e[4], e[5], e[6]], 6, 3 * q, 0.8 * q, earTone.base, { out: 40, side: 1 }) : ''); };

  // ---- collar, and a coat against the cold in the taste of the time
  const [ca0, ca1] = B.collar.map(V), acc = t.accents[p.accent], band: Tone = t.theme === '1900s' || t.theme === '1950s' ? m.woodDark : { light: acc, base: acc, shade: acc }, cw = 2.5 * q ** 0.6, mid: Pt = [(ca0[0] + ca1[0]) / 2 + 0.6 * q, (ca0[1] + ca1[1]) / 2 - 2 * q], around = smooth([ca0, mid, ca1].map(([x, y]) => [x, y] as Pt), false), cut = { 'stroke-linecap': 'butt' };
  const collar = line(around, t.color.ink, cw + 0.8, { opacity: o.glow, ...cut }) + line(around, band.base, cw, cut) + circle(mid[0] + 2.6 * q, -(mid[1] - 2 * q), 1 * q ** 0.6, m.metal.light);
  const jk = TT(B.jacket), J = (a: number, z: number, k: number): Pt => [jk[a][0] + (jk[z][0] - jk[a][0]) * k, jk[a][1] + (jk[z][1] - jk[a][1]) * k], wool2: Tone = t.theme === '1900s' ? t.coats[1] : { light: acc, base: acc, shade: acc }, hem: Pt[] = [jk[5], jk[6], jk[7], jk[8], jk[9], jk[10]];
  const pattern = t.theme === '1950s' ? times(7, (i) => b.sweep([J(0, 4, i / 6), J(9, 6, i / 6)], 0.9 * q, m.ceramic.base, o.glow)) + [0.25, 0.5, 0.75].map((k) => b.sweep([J(4, 6, k), J(2, 7, k), J(0, 9, k)], 0.9 * q, t.color.ink, o.shadow)).join('')
    : t.theme === '1990s' ? times(6, (i) => b.soft(b.trace([J(0, 4, (i + 0.5) / 6), J(9, 6, (i + 0.5) / 6)], 2.4 * q), t.color.ink, 1, o.glow)) + b.sweep([J(4, 6, 0.6), J(2, 7, 0.6), J(0, 9, 0.6)], 1.8 * q, m.ceramic.light)
      : t.theme === '1900s' ? b.sweep(hem.map(([x, y]) => [x, y + 1.6 * q] as Pt), 1, m.straw.base) : times(9, (i) => b.sweep([J(0, 4, i / 8), J(9, 6, i / 8)], 0.5 * q, t.color.ink, o.shadow)) + [0.3, 0.42].map((k) => b.sweep([J(4, 6, k), J(2, 7, k), J(0, 9, k)], 1.3 * q, m.paper.base)).join('');
  const jacket = !p.jacket ? '' : b.form(jk, { tone: wool2, size: size, folds: 0.2, lie: 12, over: pattern + dim(hem, 4) }) + b.sweep(hem, 1.5 * q, m.ceramic.base) + (t.theme === '1900s' ? circle(J(8, 1, 0.3)[0], -J(8, 1, 0.3)[1], 1 * q, m.metal.light) : '');

  // ---- everything in paint order
  const part = (name: string, [x, y]: readonly [number, number, ...unknown[]], body: string, parent?: string) => rig(`${prefix}-${name}`, [x, -y], body, parent && `${prefix}-${parent}`);
  const chestAt: Vec = sitting ? [S0[0], 2] : [0, B.fore[0][1]], top = part('earL', V(B.earAt), ear(false), 'head') + part('head', V(B.headAt), head, 'neck') + part('ear', V(B.earAt), ear(true), 'head') + part('leash', ca0, '', 'neck') + part('mouth', nose, '', 'head');
  if (!sitting) return hind(false) + fore(false) + part('tail', root, tail, 'chest') + part('chest', chestAt, trunk) + hind(true) + fore(true) + part('neck', V(B.neckAt), neck, 'chest') + (jacket ? part('chest', chestAt, jacket) : '') + part('neck', V(B.neckAt), collar, 'chest') + top;

  // ---- sitting: straight front legs, a folded thigh with the long foot flat on the ground
  const H = T([...hip]), r = (hip[1] - B.hind[1][1]) * 1.06, reach = B.hind[4][0] - B.hind[3][0], foot = (x: number, y: number, dk: number) => b.form([[x - r * 0.5, y + 3.4 * w], [x + r * 0.7, y + 3.4 * w], [x + r * 1.1 + reach * 0.5, y + 2.8 * w], [x + r * 1.1 + reach, y + 0.8 * w], [x + r * 1.1 + reach * 0.9, y, 1], [x - r * 0.6, y, 1]], { tone: socks ?? c, size: size * 0.8, folds: 0.1, lie: 80, lift: -dk, over: [0.1, 0.5].map((f) => b.sweep([[x + r * 1.1 + reach * f, y + 2.2 * w], [x + r * 1.1 + reach * f + 0.5 * w, y]], 0.5 * w, t.color.ink, o.glow)).join('') });
  const haunch = b.melt([[H[0] - r * 1.3, H[1] + r * 0.6], [H[0] + r * 0.3, H[1] + r * 0.9], [H[0] + r * 1.2, H[1] + r * 0.2], [H[0] + r * 1.6, H[1] - r * 2], [H[0] - r * 1.8, H[1] - r * 2]], blurOf(4), b.form(wool([[H[0] - r * 0.9, H[1] + r * 0.5], [H[0], H[1] + r * 1.04], [H[0] + r * 0.9, H[1] + r * 0.78], [H[0] + r * 1.34, H[1] + r * 0.1], [H[0] + r * 1.16, H[1] - r * 0.6], [H[0] + r * 0.3, H[1] - r * 0.96], [H[0] - r * 0.7, Math.max(0.6, H[1] - r * 0.98)], [H[0] - r * 1.08, H[1] - r * 0.4]]), { tone: c, ...fur, lift: 0.04, over: shine([[H[0] - r * 0.2, H[1] + r * 0.7], [H[0] + r * 0.5, H[1] + r * 0.4]], 5) + dim([[H[0] + r * 1.3, H[1] + r * 0.1], [H[0] + r * 0.8, H[1] - r * 0.7], [H[0] - r * 0.3, H[1] - r * 0.9]], 3) + curly([[H[0] - r, H[1] - r], [H[0] + r, H[1] + r]]) }))
    + (B.hair === 'long' || B.hair === 'thick' ? b.tufts([[H[0] - r * 1.04, H[1] - r * 0.1], [H[0] - r * 0.9, H[1] - r * 0.8]], 5, 4 * q, q, c.shade, { out: 16, side: -1 }) : '');
  const front = (near: boolean) => { const j: Joints = near ? B.fore : moved(B.fore, 2.6 * q, 1.4 * q), dk = near ? 0.02 : 0.5, [s, , k, f, toe] = j, e: Vec = [s[0] - 2.4 * q, s[1] - (s[1] - k[1]) * 0.4]; return b.melt([[s[0] - 20 * q, s[1] - 2 * q], [s[0] + 20 * q, s[1]], [s[0] + 20 * q, -20], [s[0] - 20 * q, -20]], blurOf(5.4), b.form(wool(b.bone([s[0], s[1]], e, scaled([[0, 6, 6.4], [0.6, 5.8, 5.4], [1, 4.8, 4.6]]))), { tone: c, ...fur, lift: -dk, over: curly(b.bone(s, e, scaled([[0, 6, 6], [1, 5, 5]]))) }) + b.hung(e, k, 0.5 * q, blurOf(3), b.form(wool(b.bone(e, k, scaled([[0, 4.8, 4.6], [0.3, 3.5, 3.8], [0.7, 2.5, 2.7], [1, 2.3, 2.5]], w * woolly)), 0.6), { tone: c, ...fur, size: size * 0.9, lift: -dk, over: (socks ? patch([[k[0] - 9 * w, k[1] + 7 * w], [k[0] + 9 * w, k[1] + 5 * w], [k[0] + 9 * w, -9], [k[0] - 9 * w, -9]], socks, 4) : '') + curly(b.bone(e, k, scaled([[0, 5, 5], [1, 3, 3]], w * woolly)), -dk) })) + b.hung(k, f, 0.3 * q, blurOf(2), b.form(wool(b.bone(k, f, scaled([[0, 2.3, 2.5], [0.5, 2, 2.1], [1, 2.1, 2.3]], w * woolly)), 0.5), { tone: socks ?? c, ...fur, size: size * 0.8, lift: -dk })) + paw(f, toe, dk)); };
  return part('chest', chestAt, foot(H[0] + 3 * q, 1.4 * q, 0.5) + front(false)) + part('tail', root, tail) + part('chest', chestAt, trunk + front(true)) + part('haunch', [H[0], 0], foot(H[0], 0, 0.02) + haunch) + part('neck', V(B.neckAt), neck, 'chest') + (jacket ? part('chest', chestAt, jacket) : '') + part('neck', V(B.neckAt), collar, 'chest') + top;
}
