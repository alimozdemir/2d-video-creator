/** A sturdy horse of 157 cm at the withers, seen from the side and facing right, with or without harness. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import type { Vec } from '../../engine/gait.ts';
import { circle, ellipse, line, rig, times } from '../kit.ts';
import { smooth, type Pt } from '../people/brush.ts';
import { legRig, moved, type Coat, type Joints } from './coat.ts';

export const horseCoats = ['bay', 'chestnut', 'grey', 'black', 'fjord'] as const;
export type HorseCoat = (typeof horseCoats)[number];

export const foreLeg: Joints = [[46, 113], [33, 93], [38, 50], [37, 19], [49, 0]];
export const hindLeg: Joints = [[-46, 122], [-30, 98], [-60, 60], [-55, 19], [-43, 0]];
/** The far legs stand this much farther away. */
const FAR: Vec = [5, 4];
export const withers: Vec = [0, 118];

/** Where reins, traces and shafts are fastened. */
export const fastenings = { bit: [112.5, 148] as Vec, terret: [20, 162] as Vec, trace: [47, 116] as Vec, tug: [13, 112] as Vec };

export function drawHorse(t: StyleTokens, b: Coat, prefix: string, { coat = 'bay' as HorseCoat, harness = true, seed = 1 } = {}): string {
  const m = t.material, o = t.shading.opacity;
  const look: Record<HorseCoat, { tone: Tone; legs: Tone; hair: Tone; hoof: Tone; nose: Tone; sock?: Tone; blaze: boolean }> = {
    bay: { tone: m.woodDark, legs: m.iron, hair: m.iron, hoof: m.iron, nose: m.iron, blaze: seed % 2 === 0 },
    chestnut: { tone: m.wood, legs: m.wood, hair: m.straw, hoof: m.stone, nose: m.woodDark, sock: m.skate, blaze: true },
    grey: { tone: m.skate, legs: m.granite, hair: m.skate, hoof: m.stone, nose: m.granite, blaze: false },
    black: { tone: m.iron, legs: m.iron, hair: m.iron, hoof: m.iron, nose: m.iron, sock: m.skate, blaze: true },
    fjord: { tone: m.straw, legs: m.woodDark, hair: m.ceramic, hoof: m.iron, nose: m.woodDark, blaze: false },
  }, L = look[coat], c = L.tone, glossy = coat !== 'grey' && coat !== 'black';
  const ink = (pts: readonly Pt[], blur: 1 | 2 | 3, opacity: number = o.glow) => b.soft(b.poly(pts), t.color.ink, blur, opacity);
  const shade = (pts: readonly Pt[], w: number, blur: 1 | 2 | 3 = 2, opacity: number = o.glow) => b.soft(b.trace(pts, w), t.color.ink, blur, opacity);
  const shine = (pts: readonly Pt[], w: number, blur: 1 | 2 | 3 = 2, opacity: number = o.glow) => b.soft(b.trace(pts, w), c.light, blur, opacity);

  /** A block that covers a piece of leg from one point to the other. */
  const wide = ([a, z]: Pt[], w: number): Pt[] => [[a[0] - w / 2, a[1], 1], [a[0] + w / 2, a[1], 1], [z[0] + w / 2, z[1], 1], [z[0] - w / 2, z[1], 1]];

  // ---- legs: shoulder or haunch, forearm or gaskin, cannon, hoof
  const hoof = (toe: Vec, dark: number, tone: Tone) => {
    const at = (pts: Pt[]): Pt[] => pts.map(([px, py, q]) => [px + toe[0] - 49, py + toe[1], q] as Pt);
    return b.form(at([[31.6, 21], [36.4, 24], [41.4, 21], [43, 15.6], [45.4, 9.4], [40, 7.4], [34, 8], [32.6, 14]]), { tone, size: 1.5, folds: 0.1, lie: 18, lift: -dark })
      + b.form(at([[34.4, 9.6], [39, 10.6], [44.8, 9.8], [49.4, 1, 1], [49, 0, 1], [35.4, 0, 1], [33.4, 4]]), { tone: L.hoof, size: 1.2, folds: 0.1, lift: 0.1 - dark, over: b.sweep(at([[34, 9.2], [39, 9.8], [45.4, 9]]), 0.8, L.hoof.light, o.glow) + b.sweep(at([[34, 3], [49, 2.6]]), 0.5, t.color.ink, o.shadow) })
      + b.tufts(at([[32, 17.6], [37, 15.6], [42, 18.6]]), 8, 8, 1.5, tone.shade, { out: 108, side: -1 }) + b.tufts(at([[32.4, 16.4], [37.4, 14.4], [43, 17]]), 9, 6.4, 1.2, tone.base, { out: 100, side: -1 });
  };
  const points = (near: boolean) => ({ dark: near ? 0.04 : 0.5, low: L.sock && (near ? seed % 3 !== 0 : seed % 2 === 0) ? L.sock : L.legs });
  const fore = (near: boolean) => {
    const j = near ? foreLeg : moved(foreLeg, ...FAR), { dark, low } = points(near), [s, e, k, f, toe] = j, w = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [x + s[0] - 46, y + s[1] - 113]);
    const upper = b.melt(w([[40, 128], [53, 122], [57, 108], [52, 94], [48, 70], [22, 70], [25, 92], [30, 112]]), 4, b.form(w([[40, 140], [54, 130], [60, 116], [57.6, 103], [49, 93], [43, 83], [33, 81], [24, 86], [22, 96], [26, 110], [31, 128]]), { tone: c, size: 2.2, folds: 0.16, lift: -dark * 0.9 + 0.05, warm: near && glossy, over: shade(w([[30, 106], [28, 94], [34, 84]]), 4) + shine(w([[48, 126], [50, 112], [44, 100]]), 6) }));
    const forearm = b.hung(e, k, 1, 3, b.form(b.bone(e, k, [[0, 10.4, 11], [0.25, 9, 10], [0.55, 6.8, 7.2], [0.82, 5.2, 5.2], [1, 5.4, 6.2]]), { tone: c, size: 2, folds: 0.14, lift: -dark, over: shade([[e[0] + 6, e[1] - 4], [e[0] + 5, e[1] - 22], [k[0] + 1, k[1] + 8]], 2.4) + (L.legs === c ? '' : b.stain(wide([[k[0], k[1] + 14], [k[0], k[1] - 8]], 22), L.legs.base, 3)) }));
    const cannon = b.hung(k, f, 1.5, 2, b.form(b.bone(k, f, [[0, 5.6, 6.6], [0.16, 5.2, 5.8], [0.34, 4.1, 3.6], [0.7, 4, 3.4], [0.9, 5, 4.2], [1, 5.6, 4.8]]), { tone: L.legs, size: 1.5, folds: 0.12, lift: -dark, over: b.sweep([[k[0] - 1, k[1] - 10], [f[0] - 1, f[1] + 6]], 0.8, t.color.ink, o.shadow) + (low === L.legs ? '' : b.stain(wide([[f[0], f[1] + 15], [f[0], f[1] - 14]], 24), low.base, 2)) }));
    return legRig(prefix, `fore${near ? 'R' : 'L'}`, j, [upper, forearm, cannon, b.hung(f, toe, -3, 2, hoof(toe, dark, low))]);
  };
  const hind = (near: boolean) => {
    const j = near ? hindLeg : moved(hindLeg, ...FAR), { dark, low } = points(near), [h, s, k, f, toe] = j, w = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [x + h[0] + 46, y + h[1] - 122]);
    const haunch = b.melt(w([[-66, 136], [-46, 132], [-32, 118], [-27, 104], [-22, 60], [-90, 60], [-90, 116]]), 4, b.form(w([[-60, 148], [-42, 142], [-26, 124], [-19, 106], [-20, 92], [-30, 82], [-46, 78], [-58, 80], [-69, 90], [-77, 104], [-79.4, 119], [-75, 136]]), { tone: c, size: 2.4, folds: 0.16, lift: -dark * 0.9 + 0.04, warm: near && glossy, over: shine(w([[-62, 136], [-64, 122], [-58, 108]]), 9) + shade(w([[-40, 134], [-28, 118], [-24, 102]]), 5, 3, o.shadow) }));
    const gaskin = b.hung(s, k, 2, 3, b.form(b.bone(s, k, [[0, 22, 11], [0.2, 21.4, 10.4], [0.45, 15, 8.6], [0.7, 7.8, 6.6], [0.88, 5.8, 5.6], [1, 6.2, 5.8]]), { tone: c, size: 2, folds: 0.14, lie: -38, lift: -dark, over: shade([[s[0] - 18, s[1] - 2], [s[0] - 22, s[1] - 22], [k[0] + 2, k[1] + 8]], 2.6) + (L.legs === c ? '' : b.stain(wide([[k[0] + 7, k[1] + 12], [k[0], k[1] - 8]], 22), L.legs.base, 3)) }));
    const cannon = b.hung(k, f, 1.5, 2, b.form(b.bone(k, f, [[-0.08, 6.2, 5], [0.06, 7.4, 6.2], [0.2, 6.2, 5.6], [0.42, 4.5, 4], [0.74, 4.3, 3.7], [0.9, 5.2, 4.4], [1, 5.8, 5]]), { tone: L.legs, size: 1.5, folds: 0.12, lift: -dark, over: b.sweep([[k[0] - 2, k[1] - 10], [f[0] - 1.4, f[1] + 6]], 0.8, t.color.ink, o.shadow) + (low === L.legs ? '' : b.stain(wide([[f[0], f[1] + 17], [f[0], f[1] - 14]], 24), low.base, 2)) }));
    return legRig(prefix, `hind${near ? 'R' : 'L'}`, j, [haunch, gaskin, cannon, b.hung(f, toe, -3, 2, hoof(toe, dark, low))]);
  };

  // ---- tail: long hair, pulled together a little at the top
  const tail = b.form([[-70, 146], [-76, 147], [-83, 138], [-88, 118], [-92, 92], [-93, 70], [-90, 56], [-84, 51], [-78, 54], [-74, 64], [-74, 84], [-74, 108], [-72, 128]], { tone: L.hair, size: 1.6, long: 7, folds: 0.5, lift: -0.05, over: b.strands([[[-88, 120], [-92, 90], [-91, 50]], [[-80, 138], [-84, 92], [-84, 46]], [[-72, 140], [-76, 92], [-75, 56]]], 60, 1.1, L.hair) }) + b.tufts([[-92, 58], [-84, 54], [-74, 60]], 11, 15, 2.2, L.hair.base, { out: 88, side: -1 });

  // ---- trunk
  const body: Pt[] = [[30, 157], [16, 152.4], [-6, 148.6], [-30, 151], [-52, 153.4], [-67, 148], [-75.6, 136], [-79, 120], [-76, 104], [-66, 90], [-48, 92], [-28, 88], [-8, 81.6], [14, 78.6], [34, 80], [48, 88], [58, 100], [63.6, 112], [68, 125], [72.6, 137], [70, 150], [58, 160], [42, 161]];
  const ribs = shine([[-30, 136], [-6, 130], [18, 128]], 16, 3) + shine([[-60, 147], [-40, 148], [-16, 145]], 6, 2) + shade([[-34, 96], [-8, 87], [20, 84], [44, 92]], 13, 3) + shade([[-36, 108], [-30, 120], [-34, 136]], 5, 3, o.shadow) + shade([[24, 104], [22, 118], [28, 136]], 6, 3, o.shadow);
  const dapples = coat === 'grey' ? times(34, () => { const x = -62 + b.r() * 92, y = 100 + b.r() * 44, w = 2 + b.r() * 1.6; return b.soft(b.poly([0, 1, 2, 3, 4, 5].map((q) => [x + w * Math.cos(q * 1.05), y + w * 0.9 * Math.sin(q * 1.05)] as Pt)), m.granite.light, 1, o.glow); }) : '';
  const trunk = b.form(body, { tone: c, size: 2.8, folds: 0.14, lie: 90, warm: glossy, over: ribs + dapples });

  // ---- neck, mane and head
  const neck = b.melt([[24, 166], [44, 192], [90, 220], [112, 180], [94, 152], [84, 139], [66, 138], [50, 142], [36, 148], [26, 154]], 4, b.form([[20, 155], [33, 167], [47, 183], [61, 195.6], [76, 202], [88, 194], [94, 182], [89, 169], [81, 155], [73.6, 141], [63, 126], [52, 112], [42, 108], [28, 116], [20, 138]], { tone: c, size: 2.4, folds: 0.16, lie: -42, lift: 0.08, warm: glossy, over: shade([[91, 180], [82, 158], [73, 136], [66, 116]], 8, 3) + shade([[56, 176], [60, 150], [52, 126]], 5, 3, o.shadow) + shine([[70, 188], [66, 166], [58, 140]], 9, 3) }));
  const mane = b.form([[25, 160], [38, 175], [53, 190.6], [68, 201], [80, 204], [82, 196], [79, 184], [72, 174], [64, 165], [55, 156], [46, 148.6], [36, 144], [27, 146]], { tone: L.hair, size: 1.4, long: 6, folds: 0.5, lie: 18, over: b.strands([[[30, 160], [32, 152], [33, 146]], [[46, 180], [50, 166], [53, 154]], [[62, 194], [67, 180], [70, 168]], [[78, 203], [80, 192], [80, 180]]], 50, 1.1, L.hair) })
    + b.tufts([[79, 187], [72, 176], [64, 167], [55, 158], [46, 151], [36, 146.6], [28, 149]], 17, 11, 2.2, L.hair.base, { out: 62, side: 1 }) + b.tufts([[78, 185], [71, 174], [63, 165], [54, 156], [45, 149], [35, 146]], 11, 9, 1.3, L.hair.shade, { out: 58, side: 1 });
  const S = ([x, y, q]: Pt): Pt => [81 + (x - 81) * 0.93, 198 + (y - 198) * 0.93, q], H = (pts: Pt[]) => pts.map(S);
  const skull: Pt[] = H([[75, 199], [82, 203], [92, 199.6], [100, 190], [107, 178.6], [114, 167], [121, 156], [126, 148.4], [126, 141.6], [121.6, 137], [116.6, 138], [112, 141.6], [108, 147.4], [103, 153], [96, 157], [88, 160], [80, 166], [75, 176], [72.6, 188]]);
  const eye = S([95.4, 183.4]), nostril = S([121.6, 148]);
  const face = (L.nose === c ? '' : b.stain(H([[112, 158], [130, 158], [132, 134], [106, 134]]), L.nose.base, 3)) + (L.blaze ? b.sweep(H([[97, 196], [108, 180], [118, 163], [124, 151]]), 4.4, m.skate.light) : '')
    + shade(H([[98, 158], [88, 161], [79, 168], [75, 180]]), 5, 2) + shade(H([[92, 176], [100, 168], [108, 156]]), 3.4, 2, o.shadow) + shine(H([[88, 172], [84, 178], [88, 188]]), 6, 2) + shine(H([[104, 182], [112, 169], [119, 157]]), 3.4, 1)
    + b.sweep(H([[125.4, 141.6], [120, 142.4], [115, 145.6], [112.6, 149]]), 0.9, t.color.ink, o.glow) + ellipse(nostril[0], -nostril[1], 1.7, 2.3, t.color.ink, { transform: `rotate(30 ${nostril[0]} ${-nostril[1]})` }) + b.sweep([[nostril[0] - 2.4, nostril[1] + 2], [nostril[0], nostril[1] + 3.2], [nostril[0] + 2, nostril[1] + 1.6]], 0.8, c.light, o.glow)
    + ink(H([[91, 184], [95, 187.4], [100, 184], [95, 180.4]]), 1) + ellipse(eye[0], -eye[1], 2.5, 2, t.color.ink) + circle(eye[0] - 0.7, -eye[1] - 0.8, 0.6, m.ceramic.light) + b.sweep([[eye[0] - 3.4, eye[1] + 0.4], [eye[0], eye[1] + 2.9], [eye[0] + 3.4, eye[1] + 0.6]], 1, c.shade);
  const ear = (x: number, dark: number) => b.form(([[x - 3.4, 199], [x - 4.2, 206], [x - 1, 215.4], [x + 1.4, 217, 1], [x + 4, 208], [x + 3.4, 200]] as Pt[]), { tone: c, size: 1.2, folds: 0.1, lift: -dark, over: dark ? '' : b.sweep([[x + 0.8, 200], [x + 0.2, 206], [x + 0.8, 213]], 2.6, t.color.ink, o.glow) });
  const forelock = b.form([[80, 204], [86, 204.6], [92, 199], [97, 189], [98, 182, 1], [92, 188], [90, 184, 1], [86, 192], [81, 196]], { tone: L.hair, size: 1.2, long: 5, folds: 0.5, lie: 28 });

  // ---- harness: bridle, collar, saddle and breeching
  const era = t.theme, leather: Tone = era === '1900s' ? m.iron : era === '1950s' ? m.wood : era === '1990s' ? t.coats[1] : m.falu, brass = era === '1990s' ? m.skate.base : m.metal.light, gear = { head: '', chest: '', over: '', breeching: '' };
  if (harness) {
    const strap = (pts: readonly Pt[], w: number) => { const at = smooth(pts, false), cut = { 'stroke-linecap': 'butt' }; return line(at, t.color.ink, w + 1.2, { opacity: o.glow, ...cut }) + line(at, leather.base, w, cut) + line(smooth(pts.map(([x, y]) => [x - w * 0.12, y + w * 0.2] as Pt), false), leather.light, w * 0.3, { opacity: o.glow, ...cut }); }, ring = (x: number, y: number, r: number) => circle(x, -y, r, 'none', { stroke: brass, 'stroke-width': 0.9 });
    const bit = fastenings.bit;
    gear.head = strap(H([[80, 203], [84, 190], [94, 170], [112, 146]]), 2.2) + strap(H([[78, 198], [84, 196], [92, 196], [98, 194]]), 2) + strap(H([[99, 157], [106, 162], [115, 166]]), 2.2) + strap(H([[79, 198], [77, 184], [80, 170], [88, 161]]), 1.5)
      + (era === '1990s' || era === '1950s' ? '' : b.form(H([[88, 188, 1], [94, 190.6], [98, 185], [95, 178, 1], [88.6, 180]]), { tone: leather, size: 1.2, folds: 0.05, lift: 0.1, over: circle(S([92.6, 184.6])[0], -S([92.6, 184.6])[1], 1.1, brass) })) + ring(bit[0], bit[1], 2.4) + circle(S([81.4, 197])[0], -S([81.4, 197])[1], 1.7, brass);
    // the collar lies on the shoulder and covers the foot of the neck
    const ring2: Pt[] = [[28, 159], [33, 161.4], [40, 152], [49, 137], [57, 121], [62, 108], [60, 100], [54, 99.4], [47, 110], [39, 127], [31, 145]];
    gear.over = b.form(ring2, { tone: leather, size: 1.8, folds: 0.1, lie: 28, over: shade([[60, 102], [50, 118], [38, 140], [30, 156]], 2.4, 1) }) + b.sweep([[30.6, 161], [35, 152], [44, 135.6], [52, 120], [57, 105], [57, 101]], 2, era === '1990s' ? m.skate.base : m.metal.base) + b.sweep([[30.4, 161.4], [35, 152.6], [44, 136.4], [52, 120.6]], 0.7, brass) + circle(fastenings.trace[0], -fastenings.trace[1], 2, brass) + circle(31, -163.4, 2.4, brass);
    const bells = era === 'pastel' ? times(5, (i) => { const x = 8 + i * 5.4, y = 160 + Math.sin((i / 4) * Math.PI) * 9; return circle(x, -y, 2.1, m.metal.light) + circle(x + 0.4, -y + 0.8, 0.8, t.color.ink); }) : '';
    gear.breeching = strap([[-72, 146], [-52, 152], [-30, 150], [-4, 147.4], [10, 150]], 2.2) + strap([[-40, 151], [-44, 134], [-46, 117]], 2.2) + strap([[-79, 118.6], [-62, 116.4], [-40, 117], [10, 114]], 3.6);
    gear.chest = strap([[13, 152], [14, 130], [13, 108], [12, 92], [15, 79]], 4.6) + b.form([[6, 152], [13, 157], [24, 157.4], [23, 148], [20, 134], [8, 134]], { tone: leather, size: 1.5, folds: 0.05, lift: 0.1, over: b.sweep([[7, 137], [20, 137]], 0.8, brass) }) + (bells ? b.sweep([[6, 157], [12, 166], [19, 169.4], [26, 166], [31, 157]], 1.8, leather.base) + bells : '') + ring(fastenings.terret[0], fastenings.terret[1] - 2, 2.2)
      + (era === '1990s' ? b.sweep([[8, 126], [19, 126]], 3, m.ceramic.light) : '');
  }

  const anchor = (name: string, [x, y]: Vec, parent: string) => rig(`${prefix}-${name}`, [x, -y], '', `${prefix}-${parent}`), root: [number, number] = [withers[0], -withers[1]];
  return hind(false) + fore(false) + rig(`${prefix}-tail`, [-74, -142], tail, `${prefix}-chest`)
    + rig(`${prefix}-chest`, root, trunk + gear.chest) + hind(true) + (gear.breeching ? rig(`${prefix}-chest`, root, gear.breeching) : '') + fore(true)
    + rig(`${prefix}-neck`, [40, -132], neck, `${prefix}-chest`) + rig(`${prefix}-earL`, [85, -200], ear(87, 0.45), `${prefix}-head`) + rig(`${prefix}-mane`, [58, -190], mane, `${prefix}-neck`)
    + rig(`${prefix}-chest`, root, gear.over)
    + rig(`${prefix}-head`, [80, -192], b.form(skull, { tone: c, size: 1.8, folds: 0.12, lie: 40, lift: 0.06, warm: glossy, over: face }) + gear.head, `${prefix}-neck`) + rig(`${prefix}-ear`, [80, -200], ear(81, 0), `${prefix}-head`) + rig(`${prefix}-head`, [80, -192], forelock, `${prefix}-neck`)
    + anchor('bit', fastenings.bit, 'head') + anchor('terret', fastenings.terret, 'chest') + anchor('trace', fastenings.trace, 'chest') + anchor('tug', fastenings.tug, 'chest');
}
