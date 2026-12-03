import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, clipped, d, ellipse, g, line, path, rect, rig, scaleAbout, svg, times } from '../../kit.ts';
import { legParts, shopping, sideClothes } from '../../eras/clothes.ts';
import { headdress, isLady, moustache } from '../../eras/hats.ts';
import { walking } from '../../people/walking.ts';

/**
 * A figure in winter clothes seen from the side, facing right, built to walk.
 * Legs: `legL/R` (hip) > `shinL/R` (knee) > `footL/R` (ankle). Arms: `armL/R` > `foreL/R` > `handL/R`. L is the far side.
 */
export interface WalkerParams {
  height: number;
  /** Index into tokens.coats. */
  coat: number;
  /** Index into tokens.accents, for scarf, hat and mittens. */
  accent: number;
  hat: 'bobble' | 'beanie' | 'fur' | 'hood';
  hair: 'short' | 'long' | 'braid';
  hairTone: 'hair' | 'straw' | 'wood';
  beard: boolean;
  hold: 'none' | 'bag' | 'gift' | 'lantern' | 'leash' | 'reins';
  /** Coat length: 0 short, 1 long. */
  length: number;
  /** Only what shows of someone who sits under a blanket. Used by carriages. */
  seat?: boolean;
}
export const defaults: WalkerParams = { height: 170, coat: 0, accent: 1, hat: 'bobble', hair: 'long', hairTone: 'hair', beard: false, hold: 'none', length: 0.5 };

export function walkerArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;
  type Point = [number, number];

  function walker(params: Partial<WalkerParams> = {}): string {
    const p = { ...defaults, ...params };
    if (t.people === 'painted') return walking(t, p);
    const c = t.coats[p.coat], acc = t.accents[p.accent], hair = m[p.hairTone];
    const k = p.height / 170, child = p.height < 135, q = child ? 21 : 16.5, x = 2, y = -132.5 - q + (child ? 9 : 0);
    const seed = Math.round(p.height) + p.coat * 3 + p.accent, look = { hat: p.hat, hair: p.hair, hairTone: hair, coat: c, accent: acc, child, seed, x, y, r: q, view: 'side' as const, look: 1 }, lady = isLady(look);
    const era = t.theme === 'pastel' ? null : { ...sideClothes(t, { coat: c, coatIndex: p.coat, accent: acc, child, lady, seed }, p.length), ...headdress(t, look) }, w = era?.sleeve.w ?? t.proportions.limb;

    // ---- legs: round joints overlap, so a bent knee or ankle never opens a gap
    const leg = (near: boolean) => {
      if (era) return legParts(near ? 'R' : 'L', era.leg(near));
      const n = near ? 'R' : 'L', cloth = near ? m.clothBottom.base : m.clothBottom.shade, boot = near ? m.woodDark.base : m.woodDark.shade;
      const foot = circle(0, -11, 7.3, boot) + path('M-7.300 -11V-3H15.500Q16 -8.500 9.500 -9.800Q7.300 -10.500 7.300 -13Z', boot) + rect(-8, -3, 24, 3, t.color.ink, 1);
      const shin = line('M1 -43L0 -20', cloth, 12.6) + rect(-7.3, -24, 14.6, 13.5, boot) + rect(-8.5, -27, 17, 5.6, near ? m.paper.base : m.paper.shade, 2.2);
      return rig(`leg${n}`, [0, -74], line('M0 -74L1 -43', cloth, 14) + rig(`shin${n}`, [1, -43], rig(`foot${n}`, [0, -11], foot) + shin));
    };

    // ---- arms
    const arm = (near: boolean, elbow: Point, wrist: Point, held = '') => {
      const n = near ? 'R' : 'L', tone = near ? c.base : c.shade, shoulder: Point = [-1, -120];
      const len = Math.hypot(wrist[0] - elbow[0], wrist[1] - elbow[1]), ux = (wrist[0] - elbow[0]) / len, uy = (wrist[1] - elbow[1]) / len;
      // thin seams on both edges keep the sleeve readable against a coat of the same color
      const seams = (a: Point, b: Point, skip: number) => {
        const n2 = Math.hypot(b[0] - a[0], b[1] - a[1]), vx = (b[0] - a[0]) / n2, vy = (b[1] - a[1]) / n2, e = w / 2 - 0.3;
        return !near ? '' : [-1, 1].map((q) => line(d`M${a[0] + vx * skip + vy * e * q} ${a[1] + vy * skip - vx * e * q}L${b[0] + vy * e * q} ${b[1] - vx * e * q}`, c.shade, 1)).join('');
      };
      const cuff = line(d`M${wrist[0] - ux * 2.4} ${wrist[1] - uy * 2.4}L${wrist[0] + ux * 1.2} ${wrist[1] + uy * 1.2}`, era ? (near ? era.sleeve.cuff : era.sleeve.cuffFar) ?? tone : near ? m.paper.base : m.paper.shade, w + 1.6, { 'stroke-linecap': 'butt' });
      return rig(`arm${n}`, shoulder, line(d`M${shoulder[0]} ${shoulder[1]}L${elbow[0]} ${elbow[1]}`, tone, w + 1) + seams(shoulder, elbow, 5) + (near && era?.sleeve.stripe ? line(d`M${shoulder[0]} ${shoulder[1]}L${elbow[0]} ${elbow[1]}`, era.sleeve.stripe, 2.6, { 'stroke-linecap': 'butt' }) : '') + (near && era?.sleeve.puff ? era.sleeve.puff(shoulder[0], shoulder[1], tone, c.shade) : '')
        + rig(`fore${n}`, elbow, line(d`M${elbow[0]} ${elbow[1]}L${wrist[0] - ux * 2} ${wrist[1] - uy * 2}`, tone, w) + seams(elbow, wrist, 0)
          + rig(`hand${n}`, wrist, held + circle(wrist[0] + ux * 5.5, wrist[1] + uy * 5.5, t.theme === '1990s' || !era ? 6.2 : 5.2, era?.sleeve.hand ?? acc) + cuff)), 'torso');
    };
    const bag = era ? shopping(t, 0, -70) : line('M-6 -55Q0 -84 6 -55', m.woodDark.base, 1.8) + rect(-13, -56, 27, 32, m.wood.light, 1) + rect(6, -56, 8, 32, m.wood.shade) + path('M-1 -49l5 8h-3l5 8h-14l5 -8h-3Z', m.fir.base) + rect(-8, -61, 7, 6, t.accents[0]) + rect(1, -63, 6, 8, t.accents[1]);
    const lantern = circle(20, -66, 24, t.color.glow, { opacity: o.glow }) + rect(13, -76, 14, 20, t.color.bulb) + line('M13 -76h14v20h-14ZM15 -77L20 -85L25 -77M20 -76v20', m.iron.base, 2);
    const carries = p.hold === 'gift';
    const armL = p.hold === 'reins' ? arm(false, [5, -101], [23, -100], rig('reinHandL', [28, -100], '')) : carries ? arm(false, [6, -99], [24, -89]) : arm(false, [-3, -100], [0, -80]);
    const armR = p.hold === 'reins' ? arm(true, [0, -99], [18, -98], rig('reinHand', [24, -98], '')) : p.hold === 'leash' ? arm(true, [-1, -99], [12, -87], rig('leashHand', [15.6, -84], '')) : carries ? arm(true, [-1, -98], [17, -86]) : p.hold === 'lantern' ? arm(true, [-1, -99], [15, -90], lantern) : arm(true, [-3, -100], [0, -80], p.hold === 'bag' ? bag : '');

    // ---- coat
    const hem = -50 + p.length * 8;
    const body = d`M-9 -133Q-18 -130 -18.500 -110L-24 ${hem}Q0 ${hem + 5} 26 ${hem}L17.500 -108Q16 -129 8 -133Z`;
    let torso = path(body, c.base) + path(d`M3 -133H8Q16 -129 17.500 -108L26 ${hem}Q17 ${hem + 2.4} 9 ${hem + 3}Q13 -92 3 -133Z`, c.shade) + path(d`M-9 -133Q-18 -130 -18.500 -110L-20 -84Q-15 -112 -6 -133Z`, c.light);
    torso += line(d`M14 -112Q17 -84 20 ${hem + 1}`, c.light, 0.9) + times(4, (i) => circle(13.8 + i * 1, -110 + i * 14, 1.7, m.metal.light)) + path(d`M-23.600 ${hem - 4}Q0 ${hem + 1} 25.500 ${hem - 4}L26 ${hem + 0.6}Q0 ${hem + 5.6} -24 ${hem + 0.6}Z`, p.coat % 2 ? m.paper.base : c.shade);
    torso += path('M-11 -130Q-24 -126 -25 -106L-18.500 -108Q-17 -120 -6 -126Z', acc) + line('M-24.600 -109l6 -1.600M-24 -113l6 -1.800', m.paper.base, 1.4) + rect(-13, -138, 25, 11, acc, 5) + line('M-9 -134.500q9 4 18 0', t.color.ink, 1, { opacity: o.shadow });
    if (era) torso = era.torso;
    if (carries) torso += rect(12, -110, 30, 27, t.accents[(p.accent + 2) % 6], 1) + rect(34, -110, 8, 27, t.color.ink, 0, { opacity: o.shadow }) + rect(23, -110, 5.4, 27, m.ceramic.light) + path('M26 -110q-12 -12 -12 -3t12 3q12 -12 12 -3t-12 3Z', m.ceramic.light);

    // ---- head in profile
    const hairBack = era ? era.behind : p.hair !== 'long' ? '' : path(d`M${x - q + 1} ${y - 2}Q${x - q - 7} ${y + 22} ${x - q - 1} ${y + 36}Q${x - 4} ${y + 38} ${x + 2} ${y + 18}V${y}Z`, hair.base) + line(d`M${x - q + 3} ${y + 6}q-4 12 0 26M${x - 8} ${y + 8}q-2 12 0 24`, hair.shade, 1.3);
    let head = circle(x, y, q, m.skin.base) + circle(x + q - 0.4, y + 3.6, 2.7, m.skin.base) + path(d`M${x + q * 0.2} ${y + q * 0.98}A${q} ${q} 0 0 0 ${x + q * 0.98} ${y + q * 0.2}Q${x + q * 0.5} ${y + q * 0.72} ${x + q * 0.2} ${y + q * 0.98}Z`, m.skin.shade);
    head += circle(x + q * 0.52, y - 0.5, 1.8, t.color.ink) + line(d`M${x + q * 0.38} ${y - 5.4}q2.600 -1.600 5 0`, hair.shade, 1.3) + ellipse(x + q * 0.34, y + 5.4, 3.4, 2.3, m.fabricA.light, { opacity: o.glow }) + line(d`M${x + q * 0.5} ${y + 8.6}q2.600 2 5 .2`, m.fabricA.shade, 1.3);
    if (!era) head += path(d`M${x + q * 0.5} ${y - q * 0.86}Q${x - q * 0.1} ${y - q * 0.5} ${x - q * 0.12} ${y + 2}Q${x - q * 0.2} ${y + q * 0.8} ${x - q * 0.55} ${y + q * 0.84}A${q} ${q} 0 0 1 ${x + q * 0.5} ${y - q * 0.86}Z`, hair.base, { stroke: hair.base, 'stroke-width': 1.4 }) + line(d`M${x - q * 0.7} ${y - 2}q0 8 4 12`, hair.shade, 1.1);
    if (p.beard) head += path(d`M${x - q * 0.2} ${y + 2}Q${x} ${y + q + 7} ${x + q * 0.6} ${y + q + 4}Q${x + q} ${y + q * 0.8} ${x + q * 0.94} ${y + 6.4}Q${x + q * 0.6} ${y + 5} ${x + q * 0.4} ${y + 7}Q${x + q * 0.1} ${y + 8} ${x - q * 0.2} ${y + 2}Z`, hair.base) + line(d`M${x + q * 0.56} ${y + 9.4}q2 1.200 4 0`, m.fabricA.shade, 1.3);
    if (era) head += (t.theme === '1900s' && !lady && !child && !p.beard ? moustache(x + q * 0.74, y + 6, hair, true) : '') + era.over;
    else if (p.hair === 'braid') head += times(5, (i) => ellipse(x - q * 0.72 - i * 0.6, y + 12 + i * 7, 4.4, 4.6, i % 2 ? hair.shade : hair.base)) + circle(x - q * 0.72 - 3, y + 45, 2.8, acc);
    const brim = y - 5;
    if (era) { /* the hat came with the hair */ } else if (p.hat === 'bobble' || p.hat === 'beanie') {
      head += path(d`M${x - q - 1} ${brim}Q${x - q - 1} ${y - q - 12} ${x - 1} ${y - q - 12}T${x + q + 1} ${brim}Z`, acc);
      head += times(6, (i) => path(d`M${x - q + 4 + i * ((q * 2 - 8) / 6)} ${brim - 9}l${(q * 2 - 8) / 12} -5 ${(q * 2 - 8) / 12} 5Z`, m.ceramic.light)) + path(d`M${x + 4} ${y - q - 11}Q${x + q} ${y - q - 8} ${x + q + 1} ${brim}H${x + 9}Q${x + 11} ${y - q - 3} ${x + 4} ${y - q - 11}Z`, t.color.ink, { opacity: o.shadow }) + rect(x - q - 2, brim - 6, q * 2 + 4, 8, p.hat === 'bobble' ? m.ceramic.base : c.shade, 4) + times(7, (i) => line(d`M${x - q + 2 + i * (q / 3.4)} ${brim - 4}v4`, m.ceramic.shade, 1));
      if (p.hat === 'bobble') head += circle(x - 3, y - q - 14, 6.5, m.ceramic.light) + path(d`M${x - 2} ${y - q - 7.6}a6.5 6.5 0 0 0 4 -11q-1 7 -4 11Z`, m.ceramic.shade);
    } else if (p.hat === 'fur') head += path(d`M${x - q - 1} ${brim}Q${x - q} ${y - q - 10} ${x} ${y - q - 10}T${x + q + 1} ${brim}Z`, m.woodDark.base) + times(11, (i) => circle(x - q - 1 + (i * (q + 1)) / 5, brim - 2, 5, i % 2 ? m.wood.base : m.wood.shade)) + ellipse(x - 4, brim + 9, 5.6, 10, m.wood.shade);
    else head += path(d`M${x + q * 0.55} ${y - q - 2}Q${x - q - 9} ${y - q - 12} ${x - q - 7} ${y + 6}Q${x - q - 5} ${y + q + 4} ${x + q * 0.2} ${y + q + 4}Q${x - q * 0.1} ${y} ${x + q * 0.55} ${y - q - 2}Z`, c.base) + times(8, (i) => { const u = i / 7; return circle(x + q * (0.55 - 0.62 * Math.sin(u * Math.PI)), y - q - 1 + u * (q * 2 + 4), 4, i % 2 ? m.paper.base : m.paper.shade); });

    const neck = -132.5;
    const sized = (part: string) => scaleAbout(part, neck, t.proportions.headRatio / 0.2);
    return svg(130 * k, 194 * k, g((p.seat ? '' : leg(false)) + armL + (p.seat ? '' : leg(true)) + rig('hairBack', [0, neck], p.hat === 'hood' && !era ? '' : sized(hairBack), 'head') + rig('torso', [0, -74], p.seat ? clipped('seat', rect(-60, -200, 120, 121, t.color.ink), torso) : (era?.skirt ? rig('skirt', [0, -93], era.skirt) : '') + torso) + rig('head', [0, neck], sized(head), 'torso') + armR + (era?.cape ? rig('torso', [0, -74], era.cape) : ''), { transform: `scale(${Math.round(k * 1000) / 1000})` }));
  }

  return { walker };
}
