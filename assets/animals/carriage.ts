/** An open carriage for two, with a box for the driver. One form per theme, always the same size, wheels and seats. Facing right. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import type { Vec } from '../../engine/gait.ts';
import { circle, clipped, d, ellipse, g, lettering, line, rig, times } from '../kit.ts';
import { smooth, type Pt } from '../people/brush.ts';
import type { Coat } from './coat.ts';

/** Hub and radius of the wheels, and the tops of the two seats. */
export const wheelsAt = { B: { x: -170, r: 54 }, F: { x: -42, r: 41 } } as const;
export const seats = { guest: [-168, 96] as Vec, driver: [-54, 122] as Vec };
/** Where the far wheels and the far shaft are drawn. */
const FAR: Vec = [9, 6];
export const swingle: Vec = [13, 58], shaftRoot: Vec = [4, 60];

export function drawCarriage(t: StyleTokens, b: Coat, paint: number, { pair = false, tug = [141, 112] as Vec, mirrored = false } = {}) {
  const m = t.material, o = t.shading.opacity, era = t.theme, color = era === '1900s' && paint === 0 ? m.iron : t.coats[paint], trim = era === '1900s' ? m.metal.base : era === '1990s' ? m.skate.base : m.ceramic.base, iron = m.iron;
  const dim = (pts: readonly Pt[], w: number, blur: 1 | 2 | 3 = 2, opacity: number = o.glow) => b.soft(b.trace(pts, w), t.color.ink, blur, opacity), bar = (pts: readonly Pt[], w: number, tone: Tone, dark = false) => line(smooth(pts, false), t.color.ink, w + 1.2, { opacity: o.glow }) + line(smooth(pts, false), dark ? tone.shade : tone.base, w) + (dark ? '' : line(smooth(pts.map(([x, y]) => [x - w * 0.1, y + w * 0.22] as Pt), false), tone.light, w * 0.28, { opacity: o.glow }));

  // ---- wheels. Their own light does not turn, so it is painted beside them
  const rubber = era === '1950s' || era === '1990s', spokes = { pastel: 12, '1900s': 14, '1950s': 10, '1990s': 8 }[era], rimTone: Tone = era === 'pastel' ? m.fabricB : era === '1900s' ? m.falu : era === '1950s' ? m.ceramic : m.skate;
  function wheel(name: 'F' | 'B', far: boolean): { turning: string; light: string } {
    const { x: x0, r } = wheelsAt[name], x = x0 + (far ? FAR[0] : 0), g = far ? FAR[1] : 0, y = g + r, tyre = rubber ? (era === '1990s' ? 8 : 5.6) : 2.6, felloe = rubber ? 3 : 5, R = r - tyre / 2, inner = r - tyre - felloe / 2, hub = r * 0.15 + 2.4, ring = (q: number, w: number, c: string) => circle(x, -y, q, 'none', { stroke: c, 'stroke-width': w });
    const tone = (v: Tone) => (far ? v.shade : v.base);
    const spoke = (i: number) => { const a = (i / spokes) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), w = (era === '1900s' ? 2.2 : era === '1990s' ? 3.4 : 3) * (r / 50), at = (q: number, z: number) => d`${x + c * q - s * z} ${-(y + s * q + c * z)}`; return line(`M${at(hub, 0)}L${at(inner, 0)}`, t.color.ink, w + 1.2, { opacity: o.glow, 'stroke-linecap': 'butt' }) + line(`M${at(hub, 0)}L${at(inner, 0)}`, tone(rimTone), w, { 'stroke-linecap': 'butt' }) + (far ? '' : line(`M${at(hub + 1, w * 0.22)}L${at(inner - 1, w * 0.22)}`, rimTone.light, w * 0.3, { opacity: o.glow })); };
    const marks = far || !b.painted ? '' : times(spokes * 2, (i) => { const a = ((i + b.r()) / (spokes * 2)) * Math.PI * 2, q = inner + (b.r() - 0.5) * felloe * 0.6; return b.sweep([[x + Math.cos(a) * q, y + Math.sin(a) * q], [x + Math.cos(a + 0.07) * q, y + Math.sin(a + 0.07) * q], [x + Math.cos(a + 0.15) * q, y + Math.sin(a + 0.15) * q]], 1, i % 2 ? rimTone.light : rimTone.shade, o.glow); });
    const art = times(spokes, spoke) + ring(inner, felloe + 1, t.color.ink) + ring(inner, felloe, tone(rimTone)) + marks + ring(R, tyre, rubber ? t.color.ink : tone(iron)) + (era === '1950s' ? ring(r - tyre + 0.8, 1.8, far ? m.skate.shade : m.skate.light) : rubber ? ring(R, 1, tone(iron)) : ring(r - 0.6, 0.8, iron.light)) + times(spokes / 2, (i) => { const a = ((i + 0.5) / (spokes / 2)) * Math.PI * 2; return circle(x + Math.cos(a) * inner, -(y + Math.sin(a) * inner), 0.8, iron.shade); })
      + circle(x, -y, hub + 1, t.color.ink) + circle(x, -y, hub, tone(rimTone)) + circle(x, -y, hub * 0.66, tone(era === 'pastel' ? color : iron)) + circle(x, -y, hub * 0.34, trim) + times(5, (i) => circle(x + Math.cos(i * 1.257) * hub * 0.82, -(y + Math.sin(i * 1.257) * hub * 0.82), 0.6, t.color.ink));
    const full = `${name}${far ? 'L' : ''}`, arc = (from: number, to: number, q: number): Pt[] => [0, 1, 2, 3, 4].map((i) => { const a = ((from + ((to - from) * i) / 4) * Math.PI) / 180; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
    return { turning: rig(`wheel${full}`, [x, -y], art) + rig(`wheel${full}-ground`, [x, -g], ''), light: far ? dim(arc(60, 130, r * 0.8), 12, 3) : b.soft(b.trace(arc(100, 170, R), tyre), m.ceramic.light, 1, o.glow) + dim(arc(-75, 20, r - tyre), tyre + felloe, 2, o.shadow) + dim(arc(58, 122, r * 0.82), 15, 3) };
  }
  const far = [wheel('B', true), wheel('F', true)], near = [wheel('B', false), wheel('F', false)];

  // ---- axles, springs and the beam between them
  const spring = (x: number, y: number, w: number) => bar([[x - w, y], [x, y - 5], [x + w, y]], 2.4, iron) + bar([[x - w, y], [x, y + 5], [x + w, y]], 2.4, iron);
  const frame = bar([[-170, 54], [-120, 47], [-42, 43]], 5, era === '1990s' ? m.granite : m.woodDark, true) + bar([[-170, 54], [-160, 54]], 6, iron) + bar([[-42, 41], [-16, 48], [6, 60]], 5.4, m.woodDark) + bar([[6, 64], [14, 54]], 4.4, iron) + spring(-172, 63, 26) + spring(-44, 62, 20) + bar([[-44, 66], [-44, 84]], 6, iron, true) + bar([[-30, 46], [-26, 72], [-14, 88]], 3, iron);

  // ---- shafts beside the horse, or a pole between two
  const pole = (q: Vec, dark: boolean) => bar([[shaftRoot[0] + q[0], shaftRoot[1] + q[1]], [30 + q[0], 76 + q[1]], [62 + q[0], 98 + q[1]], [104 + q[0], 110 + q[1]], [tug[0] + q[0], tug[1] + q[1]], [tug[0] + 40 + q[0], tug[1] + 1 + q[1]]], 4.6, era === '1990s' ? m.granite : m.wood, dark) + (dark ? '' : circle(tug[0] + 40 + q[0], -(tug[1] + 1 + q[1]), 2.8, trim));
  const shaft = pair ? '' : rig('shaft', [shaftRoot[0], -shaftRoot[1]], pole([0, 0], false) + bar([[tug[0] - 3, tug[1] + 11], [tug[0] - 4, tug[1] + 2], [tug[0] + 1, tug[1] - 4], [tug[0] + 4, tug[1] + 2], [tug[0] + 3, tug[1] + 11]], 2.4, m.iron)), shaftFar = pair ? '' : rig('shaftL', [shaftRoot[0] + 4, -(shaftRoot[1] + 5)], pole([4, 5], true));
  const middle = pair ? bar([[-16, 54], [30, 70], [100, 92], [190, 112]], 5, m.wood, true) : '';

  // ---- body of the carriage
  const tub: Record<typeof era, Pt[]> = {
    pastel: [[-208, 134], [-209, 110], [-203, 86], [-184, 70], [-150, 63], [-112, 62], [-88, 68], [-80, 84], [-78, 106], [-92, 101], [-120, 100], [-146, 105], [-170, 118], [-192, 132]],
    '1900s': [[-206, 132, 1], [-207, 110], [-200, 84], [-180, 68], [-146, 60], [-108, 59], [-86, 64], [-82, 84], [-74, 106, 1], [-96, 98], [-122, 94], [-150, 98], [-172, 112], [-190, 128]],
    '1950s': [[-210, 134, 1], [-204, 72, 1], [-180, 62, 1], [-92, 62, 1], [-78, 106, 1], [-128, 104, 1], [-162, 116, 1], [-188, 134, 1]],
    '1990s': [[-208, 134, 1], [-208, 64, 1], [-80, 64, 1], [-78, 108, 1], [-196, 108, 1], [-196, 134, 1]],
  }, shell = tub[era], panel = shell.map(([x, y, e]) => [-146 + (x + 146) * 0.86, 88 + (y - 88) * 0.74 - 1, e] as Pt);
  const back: Pt[] = era === '1950s' || era === '1990s' ? [[-214, 140, 1], [-198, 144, 1], [-188, 100, 1], [-206, 92, 1]] : [[-215, 138], [-206, 145], [-196, 142], [-188, 122], [-184, 98], [-204, 92]];
  const hood = era !== '1900s' ? '' : b.form([[-236, 130], [-228, 144], [-210, 152], [-196, 148], [-194, 136], [-206, 126], [-222, 120]], { tone: iron, size: 2, folds: 0.3, over: times(4, (i) => b.crease([[-230 + i * 8, 126 + i * 2], [-226 + i * 8, 140 + i * 2]], 1.4, iron)) });
  const seatBack = b.form(back, { tone: era === '1990s' ? m.clothBottom : m.falu, size: 2, folds: 0.15, over: era === '1990s' ? '' : times(3, (i) => circle(-203 + i * 4, -(134 - i * 12), 1, trim)) });
  const light1 = shell.slice(-6);
  let side = b.form(shell, { tone: color, size: 2.6, folds: 0.08, lie: 90, rim: false, over: dim([[-206, 78], [-150, 66], [-84, 70]], 12, 3) + b.soft(b.trace(light1.map(([x, y]) => [x, y - 5] as Pt), 7), color.light, 2, o.glow) })
    + line(smooth(panel), trim, era === '1900s' ? 0.9 : 1.5) + line(d`M-112 -${era === '1900s' ? 96 : 101}L-112 -66M-146 -${era === '1900s' ? 99 : 105}L-146 -66`, t.color.ink, 0.9, { opacity: o.glow }) + ellipse(-118, -88, 2.6, 1, trim) + line(smooth(shell, true), t.color.ink, 0.8, { opacity: o.glow }) + line(smooth(light1, false), trim, 2);
  side += bar([[-136, 62], [-134, 44], [-122, 43]], 2.4, iron) + bar([[-138, 43.6], [-112, 43.6]], 3, era === '1990s' ? m.granite : iron);
  if (era === 'pastel') {
    const swag: Pt[] = [[-203, 126], [-186, 110], [-166, 104], [-152, 103], [-138, 94], [-122, 92], [-110, 98], [-96, 92], [-80, 101]];
    side += b.sweep(swag, 8, m.fir.shade) + b.tufts(swag, 64, 7.4, 1.7, m.fir.base, { out: 60 }) + b.tufts(swag, 64, 7.4, 1.7, m.fir.base, { out: 60, side: -1 }) + b.tufts(swag, 50, 6, 1.1, m.fir.light, { out: 40 }) + b.tufts(swag, 40, 6, 1.1, m.fir.light, { out: 44, side: -1 }) + ([[-190, 113], [-152, 102], [-111, 97], [-80, 100]] as Pt[]).map(([x, y]) => b.form([[x, y], [x - 5, y + 4], [x - 7, y], [x - 4, y - 2]], { tone: m.fabricA, size: 1, folds: 0.2 }) + b.form([[x, y], [x + 5, y + 4], [x + 7, y], [x + 4, y - 2]], { tone: m.fabricA, size: 1, folds: 0.2 }) + b.sweep([[x, y], [x - 3, y - 9]], 1.8, m.fabricA.base) + b.sweep([[x, y], [x + 3, y - 8]], 1.8, m.fabricA.shade) + circle(x, -y, 1.6, m.fabricA.light)).join('');
  }
  if (era === '1950s') side += line('M-205 -84L-86 -84', m.skate.light, 2.4) + line('M-205 -81.500L-86 -81.500', t.color.ink, 0.8, { opacity: o.glow });
  if (era === '1990s') side += line('M-205 -82L-83 -82', m.ceramic.base, 7) + line('M-205 -75L-83 -75', t.accents[1], 2.4) + b.form([[-205, 112, 1], [-199, 101, 1], [-211, 101, 1]], { tone: { light: t.accents[0], base: t.accents[0], shade: t.accents[0] }, size: 1, folds: 0, over: circle(-205, -105, 1.6, m.fabricB.base) });

  // ---- the driver's box, footboard and dash
  const box: Pt[] = era === '1950s' || era === '1990s' ? [[-84, 120, 1], [-34, 120, 1], [-34, 108, 1], [-48, 84, 1], [-80, 84, 1]] : [[-84, 118], [-60, 121], [-36, 120], [-32, 110], [-42, 92], [-60, 83], [-78, 86]];
  const seat = b.form([[-84, 127], [-60, 127.6], [-33, 126], [-31, 121], [-58, 119.4], [-85, 120]], { tone: era === '1990s' ? m.clothBottom : m.falu, size: 1.8, folds: 0.15, lie: 90 }) + bar([[-84, 122], [-90, 138], [-87, 146]], 3, iron);
  const front = b.form(box, { tone: color, size: 2.2, folds: 0.08, rim: false, over: dim([[-80, 88], [-58, 85], [-40, 92]], 8, 2) }) + line(smooth(box.map(([x, y, e]) => [-58 + (x + 58) * 0.78, 103 + (y - 103) * 0.72, e] as Pt)), trim, era === '1900s' ? 0.8 : 1.3) + (era === '1990s' ? g(lettering('TUR', 0, -107, 9, m.ceramic.light), { transform: mirrored ? 'translate(-59 0) scale(-1 1)' : 'translate(-59 0)' }) : '') + bar([[-52, 86], [-26, 88], [2, 101]], 4.4, era === '1990s' ? m.granite : m.woodDark) + b.form([[-1, 100], [3, 99], [12, 120], [13, 130], [8, 131], [5, 120]], { tone: era === '1900s' ? iron : color, size: 1.6, folds: 0.05, lie: 20 });

  // ---- mudguards and the lamps
  const guard = (x: number, r: number, from: number, to: number) => { const pts = [0, 1, 2, 3, 4, 5].map((i): Pt => { const a = ((from + ((to - from) * i) / 5) * Math.PI) / 180; return [x + Math.cos(a) * r, (r > 50 ? 54 : 41) + Math.sin(a) * r]; }); return bar(pts, 3.4, era === 'pastel' ? color : iron); };
  const guards = guard(-170, 62, 18, 152) + guard(-42, 47, 50, 150);
  const L: Vec = [-27, 112], glass = era === '1990s' ? t.color.bulb : t.color.windowLit;
  const lampBody = bar([[L[0] - 9, L[1] - 6], [L[0] - 3, L[1] - 9]], 2, iron) + (era === '1990s' || era === '1950s' ? circle(L[0], -L[1], 6.4, iron.base) + circle(L[0], -L[1], 5.2, era === '1950s' ? m.skate.base : iron.light) : b.form([[L[0] - 5.4, L[1] + 8, 1], [L[0] + 5.4, L[1] + 8, 1], [L[0] + 4, L[1] - 8, 1], [L[0] - 4, L[1] - 8, 1]], { tone: era === '1900s' ? m.metal : iron, size: 1.2, folds: 0 }) + b.form([[L[0] - 3, L[1] + 14], [L[0], L[1] + 16], [L[0] + 3, L[1] + 14], [L[0] + 6.4, L[1] + 7.4, 1], [L[0] - 6.4, L[1] + 7.4, 1]], { tone: era === '1900s' ? m.metal : iron, size: 1.2, folds: 0 }));
  const lamp = lampBody + rig('lights', [L[0], -L[1]], circle(L[0], -L[1], 22, t.color.glow, b.painted ? { opacity: o.shadow, filter: 'url(#§b4)' } : { opacity: o.shadow }) + circle(L[0], -L[1], 11, t.color.glow, b.painted ? { opacity: o.glow, filter: 'url(#§b3)' } : { opacity: o.glow }) + (era === '1990s' || era === '1950s' ? circle(L[0], -L[1], 4.4, glass) : d`` + clipped('lamp', circle(L[0], -L[1], 60, glass), line(d`M${L[0]} ${-L[1] - 5.6}V${-L[1] + 5.6}`, glass, 6.4, { 'stroke-linecap': 'butt' })) + ellipse(L[0], -L[1] + 0.6, 1.6, 3.6, t.color.bulb)), 'coach');

  // ---- blankets over the knees
  const plaid = (pts: Pt[], tone: Tone, line1: string, line2: string) => { const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return b.form(pts, { tone, size: 2.2, folds: 0.35, lie: 60, over: times((x1 - x0) / 9, (i) => b.sweep([[x0 + i * 9, y1 + 4], [x0 + i * 9 + 3, (y0 + y1) / 2], [x0 + i * 9 + 1, y0 - 4]], i % 2 ? 1.2 : 2.4, line1, o.glow)) + times((y1 - y0) / 9, (i) => b.sweep([[x0 - 4, y0 + 5 + i * 9], [(x0 + x1) / 2, y0 + 8 + i * 9], [x1 + 4, y0 + 3 + i * 9]], i % 2 ? 1.2 : 2.4, line2, o.glow)) + dim([pts[0], pts[pts.length - 1]], 6) }); };
  const rugs = era === '1900s' ? [m.woodDark, m.metal.base, m.falu.light] as const : era === '1950s' ? [t.coats[3], m.ceramic.base, t.color.ink] as const : era === '1990s' ? [t.coats[4], m.skate.base, t.accents[1]] as const : [m.fabricB, m.fabricA.base, m.paper.light] as const;
  const guestRug = plaid([[-186, 104], [-180, 113], [-160, 117], [-136, 116], [-122, 111], [-114, 98], [-112, 84], [-184, 84]], ...rugs), driverRug = b.form([[-16, 93], [-8, 95], [-2, 98], [2, 101], [3, 105], [-1, 106], [-8, 105], [-16, 103]], { tone: m.iron, size: 1.3, folds: 0.1, lie: 70 }) + plaid([[-74, 126], [-70, 139], [-54, 143], [-36, 143], [-20, 140], [-12, 133], [-6, 121], [-4, 106], [-10, 100], [-20, 103], [-27, 113], [-36, 119], [-60, 120]], ...rugs);

  return { farWheels: far.map((w) => w.turning + w.light).join(''), nearWheels: near.map((w) => w.turning + w.light).join(''), frame, shaft, shaftFar, middle, hood, seatBack, side, seat, front, guards, lamp, guestRug, driverRug };
}
