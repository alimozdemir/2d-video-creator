import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, d, ellipse, g, line, path, rect, rig, rng, scaleAbout, svg, times } from '../../kit.ts';
import { frontClothes, shopping } from '../../eras/clothes.ts';
import { headdress, isLady, moustache } from '../../eras/hats.ts';
import { standing } from '../../people/standing.ts';
import type { Elder } from '../../people/outfit.ts';

/** A standing figure in winter clothes. Children are the same asset with a smaller height. */
export interface TownspersonParams {
  height: number;
  /** Index into tokens.coats. */
  coat: number;
  /** Index into tokens.accents, for scarf and hat. */
  accent: number;
  hat: 'bobble' | 'beanie' | 'fur' | 'hood' | 'none';
  hair: 'short' | 'long' | 'braid';
  hairTone: 'hair' | 'straw' | 'wood';
  hold: 'none' | 'cup' | 'bag' | 'gift' | 'wave' | 'lantern' | 'leash';
  view: 'front' | 'back';
  /** Where the face points, -1..1. */
  look: number;
  pose: 'stand' | 'walk';
  apron: boolean;
  seed: number;
  /** An old gentleman with his own hat, pipe and stick. Used by `characters/old-man`. */
  elder?: Elder;
}
export const defaults: TownspersonParams = { height: 170, coat: 0, accent: 1, hat: 'bobble', hair: 'long', hairTone: 'hair', hold: 'none', view: 'front', look: 0.4, pose: 'stand', apron: false, seed: 1 };

export function townspersonArt(t: StyleTokens) {
  const m = t.material;
  function townsperson(params: Partial<TownspersonParams> = {}): string {
    const p = { ...defaults, ...params };
    if (t.people === 'painted') return standing(t, p);
    const r = rng(p.seed);
    const E = p.elder, c = t.coats[p.coat], acc = t.accents[p.accent], hair = E ? (E.hair === 'silver' ? m.skate : m.granite) : m[p.hairTone];
    const child = p.height < 135;
    const H = 178, k = p.height / 170;
    const hr = child ? 21 : 16.5, hy = child ? -144 : -149;
    const back = p.view === 'back', step = p.pose === 'walk' ? 9 : 0;

    const look = { hat: p.hat, hair: p.hair, hairTone: hair, coat: c, accent: acc, child, seed: p.seed, x: 0, y: hy, r: hr, view: p.view, look: p.look }, lady = isLady(look);
    const era = t.theme === 'pastel' ? null : { ...frontClothes(t, { coat: c, coatIndex: p.coat, accent: acc, child, lady, seed: p.seed }, back, p.look, p.apron), ...headdress(t, look) };

    // legs and boots. The sole is built from the same numbers as the boot, so they always line up.
    const toe = back ? 0 : p.look * 4; // short enough that the two soles never touch
    const leg = era?.leg ?? ((x: number, dx: number, shade: boolean) => {
      const a = x + dx, l = a - 7.5 + Math.min(0, toe), q = a + 7.5 + Math.max(0, toe);
      const foot = toe >= 0
        ? d`M${a - 7.5} -22H${a + 7.5}V-10Q${q} -9.500 ${q} -3H${l}Z`
        : d`M${a + 7.5} -22H${a - 7.5}V-10Q${l} -9.500 ${l} -3H${q}Z`;
      return line(d`M${x} -62Q${x + dx * 0.3} -36 ${a} -16`, shade ? m.clothBottom.shade : m.clothBottom.base, 13)
        + path(foot, shade ? m.woodDark.shade : m.woodDark.base) + rect(l - 0.6, -3, q - l + 1.2, 3, t.color.ink, 1) + rect(a - 8.6, -25, 17.2, 5.4, shade ? m.paper.shade : m.paper.base, 2.2);
    });
    const legs = rig('legR', [9, -62], leg(10.5, step, true)) + rig('legL', [-9, -62], leg(-10.5, -step, false));

    // coat
    const hem = -46 - (p.seed % 3) * 5;
    const shape = d`M-13 -133Q-25 -131 -26 -112L${-27 - step * 0.3} ${hem}Q0 ${hem + 6} ${27 + step * 0.3} ${hem}L26 -112Q25 -131 13 -133Z`;
    let torso = path(shape, c.base) + path(d`M13 -133Q25 -131 26 -112L${27 + step * 0.3} ${hem}Q18 ${hem + 4} 11 ${hem + 4}Q18 -92 8 -133Z`, c.shade) + path(d`M-13 -133Q-25 -131 -26 -112L-26 -88Q-21 -116 -9 -133Z`, c.light);
    torso += path(d`M${-27 - step * 0.3} ${hem - 4}Q0 ${hem + 2} ${27 + step * 0.3} ${hem - 4}v5Q0 ${hem + 8} ${-27 - step * 0.3} ${hem + 1}Z`, p.seed % 2 ? m.paper.base : c.shade);
    if (back) torso += line(d`M0 -124V${hem + 2}`, c.shade, 1.4) + rect(-12, -92, 24, 5, c.shade, 2) + circle(-9, -89.5, 1.6, m.metal.light) + circle(9, -89.5, 1.6, m.metal.light);
    else {
      torso += line(d`M${p.look * 5} -126V${hem + 3}`, c.shade, 1.5) + times(4, (i) => circle(p.look * 5 + 5, -118 + i * 14, 1.9, m.metal.light));
      torso += line(d`M-21 -80l12 2M12 -78l10 -2`, c.shade, 2.2);
      if (p.apron) torso += path(d`M-16 -112h32l4 54h-40Z`, m.paper.base) + path(d`M8 -112h8l4 54h-9Z`, m.paper.shade) + rect(-9, -86, 18, 13, m.paper.shade, 2);
    }
    // scarf
    torso += rect(-15, -138, 30, 11, acc, 5) + line(d`M-11 -134q11 4 22 0`, c.shade, 1.2);
    if (!back) torso += path(d`M${-9 + p.look * 4} -130l-3 27 4 -1 1 3 4 -2 3 2 2 -29Z`, acc) + line(d`M${-11 + p.look * 4} -113h9M${-11.6 + p.look * 4} -108h9`, m.paper.base, 1.6);
    else if (r() < 0.5) torso += path(d`M2 -130l3 24 8 -1 -1 -23Z`, acc) + line(d`M5 -112h8`, m.paper.base, 1.6);

    if (era) torso = era.torso;

    // arms: upper arm, forearm and hand are separate parts that turn around shoulder, elbow and wrist
    const w = era?.sleeve.w ?? t.proportions.limb;
    type Point = [number, number];
    const arm = (side: 1 | -1, elbow: Point, wrist: Point, held = '') => {
      const tone = side > 0 ? c.shade : c.base, n = side > 0 ? 'R' : 'L', shoulder: Point = [side * 20.5, -121.5];
      const len = Math.hypot(wrist[0] - elbow[0], wrist[1] - elbow[1]), ux = (wrist[0] - elbow[0]) / len, uy = (wrist[1] - elbow[1]) / len;
      const hand: Point = [wrist[0] + ux * 5.5, wrist[1] + uy * 5.5];
      // a thin edge along the sleeve separates it from the coat behind
      const edge = side > 0 ? c.base : c.light, e = w * 0.36;
      const trim = (a: Point, b: Point) => {
        const n = Math.hypot(b[0] - a[0], b[1] - a[1]);
        let nx = (b[1] - a[1]) / n, ny = -(b[0] - a[0]) / n;
        if (nx + ny > 0) { nx = -nx; ny = -ny; } // toward the light, upper left
        return line(d`M${a[0] + nx * e} ${a[1] + ny * e}L${b[0] + nx * e} ${b[1] + ny * e}`, edge, 1.3);
      };
      const cuff = line(d`M${wrist[0] - ux * 2.4} ${wrist[1] - uy * 2.4}L${wrist[0] + ux * 1.2} ${wrist[1] + uy * 1.2}`, era ? (side > 0 ? era.sleeve.cuffFar : era.sleeve.cuff) ?? tone : m.paper.base, w + 1.6, { 'stroke-linecap': 'butt' });
      return rig(`arm${n}`, shoulder, line(d`M${shoulder[0]} ${shoulder[1]}L${elbow[0]} ${elbow[1]}`, tone, w) + trim(shoulder, elbow) + (era?.sleeve.stripe ? line(d`M${shoulder[0] + side * 1.5} ${shoulder[1]}L${elbow[0] + side * 1.5} ${elbow[1]}`, era.sleeve.stripe, 2.6, { 'stroke-linecap': 'butt' }) : '') + (era?.sleeve.puff?.(shoulder[0], shoulder[1], tone, edge) ?? '')
        + rig(`fore${n}`, elbow, line(d`M${elbow[0]} ${elbow[1]}L${wrist[0] - ux * 2} ${wrist[1] - uy * 2}`, tone, w) + trim(elbow, wrist)
          + rig(`hand${n}`, wrist, held + circle(hand[0], hand[1], t.theme === '1990s' || !era ? 6.2 : 5.2, era?.sleeve.hand ?? acc) + cuff)), 'torso');
    };
    const relaxed = (side: 1 | -1, held = '') => arm(side, [side * 28.5, -100], [side * 27, -80], held);
    let armL = relaxed(-1), armR = relaxed(1);
    if (p.hold === 'cup') armR = arm(1, [34, -101], [12, -105], path(d`M0 -119h13l-2 15h-9Z`, t.accents[p.accent === 0 ? 3 : 0]) + rect(0, -119.6, 13, 3, m.ceramic.light, 0.6));
    if (p.hold === 'wave') armR = arm(1, [40, -115], [43, -137]);
    if (p.hold === 'leash') armR = relaxed(1, rig('leashHand', [27, -74], ''));
    if (p.hold === 'bag') armR = relaxed(1, era ? shopping(t, 27, -70) : line('M21 -56Q27 -84 33 -56', m.woodDark.base, 1.8) + rect(14, -57, 27, 32, m.wood.light, 1) + rect(33, -57, 8, 32, m.wood.shade) + path('M27 -50l5 8h-3l5 8h-14l5 -8h-3Z', m.fir.base) + rect(19, -62, 7, 6, t.accents[0]) + rect(28, -64, 6, 8, t.accents[1]));
    if (p.hold === 'lantern') armR = arm(1, [30.5, -103], [32, -88], circle(32, -62, 24, t.color.glow, { opacity: t.shading.opacity.glow }) + rect(25, -72, 14, 20, t.color.bulb) + line('M25 -72h14v20h-14ZM27 -73L32 -80L37 -73M32 -72v20', m.iron.base, 2));
    if (p.hold === 'gift') {
      torso += rect(-18, -104, 36, 28, t.accents[(p.accent + 2) % 6], 1) + rect(10, -104, 8, 28, t.color.ink, 0, { opacity: t.shading.opacity.shadow }) + rect(-3, -104, 6, 28, m.ceramic.light) + path('M0 -104q-13 -13 -13 -3t13 3q13 -13 13 -3t-13 3Z', m.ceramic.light);
      armL = arm(-1, [-30, -101], [-21, -87]);
      armR = arm(1, [30, -101], [21, -87]);
    }
    // the walking stick stands on the ground beside him, so it is not part of the arm
    let cane = '';
    if (E?.cane) {
      armR = arm(1, [31, -100], [32, -82]);
      cane = rig('cane', [35, 0], line(d`M32.2 -78L35 -3`, m.woodDark.base, 3) + line(d`M32.2 -76Q32 -83 36.5 -83T41 -77`, m.woodDark.base, 3) + rect(33.4, -4, 3.2, 4, m.iron.base));
    }

    // head
    const fx = p.look * 5;
    const beard = () => path(d`M${-hr + 1} ${hy + 3}Q${-hr + 3} ${hy + hr + 5} ${fx} ${hy + hr + 5}T${hr - 1} ${hy + 3}Q${hr - 4} ${hy + 8} ${fx + 5} ${hy + 6.5}Q${fx} ${hy + 5} ${fx - 5} ${hy + 6.5}Q${-hr + 5} ${hy + 8} ${-hr + 1} ${hy + 3}Z`, hair.base) + line(d`M${fx - 3} ${hy + 9.5}q3 2 6 0`, m.fabricA.shade, 1.4);
    let head = '';
    // loose hair hangs behind the shoulders, so it is its own part under the torso
    const hairBack = era ? (back ? '' : era.behind) : p.hair !== 'long' || back ? '' : path(d`M${-hr - 1} ${hy}Q${-hr - 5} ${hy + 24} ${-hr + 3} ${hy + 33}H${hr - 3}Q${hr + 5} ${hy + 24} ${hr + 1} ${hy}Z`, hair.shade);
    if (back && era) head += era.over;
    else if (back) {
      head += circle(0, hy, hr, hair.base) + (p.hair === 'long' ? '' : path(d`M3 ${hy - hr}A${hr} ${hr} 0 0 1 3 ${hy + hr}Q12 ${hy} 3 ${hy - hr}Z`, hair.shade));
      if (p.hair === 'long') head += path(d`M${-hr} ${hy}Q${-hr - 2} ${hy + 30} -8 ${hy + 34}T${hr - 2} ${hy + 28}Q${hr + 2} ${hy + 14} ${hr} ${hy}Z`, hair.base) + path(d`M${hr * 0.5} ${hy - 4}H${hr}Q${hr + 2} ${hy + 14} ${hr - 2} ${hy + 28}Q${hr * 0.6} ${hy + 31} ${hr * 0.4} ${hy + 32}Q${hr * 0.75} ${hy + 12} ${hr * 0.5} ${hy - 4}Z`, hair.shade) + line(d`M-6 ${hy + 4}q-2 14 0 26M4 ${hy + 4}q3 14 1 26`, hair.shade, 1.4);
    } else {
      head += circle(0, hy, hr, m.skin.base) + path(d`M6 ${hy - hr * 0.9}A${hr} ${hr} 0 0 1 2 ${hy + hr}Q${hr * 0.9} ${hy + 2} 6 ${hy - hr * 0.9}Z`, m.skin.shade);
      head += circle(fx - 6, hy + 1, 1.7, t.color.ink) + circle(fx + 6, hy + 1, 1.7, t.color.ink) + ellipse(fx - 9, hy + 6, 3.4, 2.2, m.fabricA.light, { opacity: t.shading.opacity.glow }) + ellipse(fx + 9, hy + 6, 3.4, 2.2, m.fabricA.light, { opacity: t.shading.opacity.glow })
        + circle(fx + p.look * 2, hy + 4.5, 2, m.fabricA.light) + line(d`M${fx - 3.5} ${hy + 8.5}q3.5 3 7 0`, m.fabricA.shade, 1.4) + line(d`M${fx - 8} ${hy - 4}q2 -1.6 4 -.6M${fx + 4} ${hy - 4.6}q2 -1 4 .6`, hair.shade, 1.3);
      const bearded = E ? E.beard : p.hair === 'short' && !child && p.seed % 3 === 0, whiskers = E ? !E.beard : t.theme === '1900s' && !lady && !child && p.seed % 3;
      // the pipe goes under the moustache, on the side he looks to
      if (E?.pipe) { const q = p.look >= 0 ? 1 : -1; head += line(d`M${fx + q * 2} ${hy + 9}L${fx + q * 7} ${hy + 11.6}`, t.color.ink, 1.6) + path(d`M${fx + q * 6} ${hy + 9.4}h${q * 5}l${-q * 0.6} 6.4h${-q * 3.8}Z`, m.woodDark.base) + ellipse(fx + q * 8.5, hy + 9.4, 2.5, 0.8, t.color.ink); }
      if (era) head += (whiskers ? moustache(fx, hy + 6.4, hair, false) : '') + (bearded ? beard() : '') + era.over;
      else head += path(d`M${-hr} ${hy + 4}Q${-hr - 1} ${hy - hr} 0 ${hy - hr - 1}Q${hr + 1} ${hy - hr} ${hr} ${hy + 4}Q${hr - 4} ${hy - 6} ${fx + 6} ${hy - 9}Q${fx - 8} ${hy - 6} ${-hr} ${hy + 4}Z`, hair.base) + (E && whiskers ? moustache(fx, hy + 6.4, hair, false) : '');
      if (!era && bearded) head += beard();
    }
    if (!era && p.hair === 'braid') head += times(5, (i) => ellipse(-hr + 1 + (back ? hr - 1 : 0), hy + 12 + i * 7, 4.4, 4.6, i % 2 ? hair.shade : hair.base)) + circle(-hr + 1 + (back ? hr - 1 : 0), hy + 45, 2.8, acc);
    const brim = hy - 5;
    if (era) { /* the hat came with the hair */ } else if (p.hat === 'bobble' || p.hat === 'beanie') {
      head += path(d`M${-hr - 1} ${brim}Q${-hr} ${hy - hr - 13} 0 ${hy - hr - 13}T${hr + 1} ${brim}Z`, acc);
      head += times(6, (i) => path(d`M${-hr + 4 + i * ((hr * 2 - 8) / 6)} ${brim - 9}l${(hr * 2 - 8) / 12} -5 ${(hr * 2 - 8) / 12} 5Z`, m.ceramic.light)) + path(d`M4 ${hy - hr - 13}Q${hr} ${hy - hr - 12} ${hr + 1} ${brim}H9Q11 ${hy - hr - 4} 4 ${hy - hr - 13}Z`, t.color.ink, { opacity: t.shading.opacity.shadow }) + rect(-hr - 2, brim - 6, hr * 2 + 4, 8, p.hat === 'bobble' ? m.ceramic.base : c.shade, 4) + times(7, (i) => line(d`M${-hr + 2 + i * (hr / 3.4)} ${brim - 4}v4`, m.ceramic.shade, 1));
      if (p.hat === 'bobble') head += circle(0, hy - hr - 15, 6.5, m.ceramic.light) + path(d`M1 ${hy - hr - 8.6}a6.5 6.5 0 0 0 4 -11q-1 7 -4 11Z`, m.ceramic.shade);
    } else if (p.hat === 'fur') head += path(d`M${-hr - 1} ${brim}Q${-hr} ${hy - hr - 10} 0 ${hy - hr - 10}T${hr + 1} ${brim}Z`, m.woodDark.base) + times(11, (i) => circle(-hr - 1 + i * (hr + 1) / 5, brim - 2, 5, i % 2 ? m.wood.base : m.wood.shade)) + ellipse(-hr, brim + 9, 5, 10, m.wood.shade) + ellipse(hr, brim + 9, 5, 10, m.woodDark.light);
    else if (p.hat === 'hood') head += path(d`M${-hr - 5} ${hy + 14}Q${-hr - 8} ${hy - hr - 8} 0 ${hy - hr - 9}T${hr + 5} ${hy + 14}${back ? 'Q0 ' + (hy + 24) + ' ' + (-hr - 5) + ' ' + (hy + 14) : d`Q${hr + 1} ${hy - hr + 3} ${fx} ${hy - hr + 3}T${-hr - 5} ${hy + 14}`}Z`, c.base)
      + (back ? '' : times(13, (i) => { const a = Math.PI * (1 + i / 12); return circle(fx * 0.4 + (hr + 2) * Math.cos(a), hy + 2 + (hr + 2) * Math.sin(a) * 0.95, 4, i % 2 ? m.paper.base : m.paper.shade); }));
    if (E) {
      const tone = [m.woodDark, m.granite, m.iron][p.seed % 3];
      if (E.hat === 'flatcap') head += path(d`M${-hr - 1} ${brim}Q${-hr} ${hy - hr - 6} 0 ${hy - hr - 6}T${hr + 1} ${brim}Z`, tone.base) + path(d`M${-hr + 2} ${brim}H${hr + 6}Q${hr + 2} ${brim + 3.4} ${-hr + 2} ${brim + 2.4}Z`, tone.shade);
      else { const top = hy - hr - (E.hat === 'bowler' ? 8 : 10), dent = hy - hr - (E.hat === 'bowler' ? 13 : 6); head += path(d`M${-hr + 2} ${brim}L${-hr + 3.5} ${top}Q0 ${dent} ${hr - 3.5} ${top}L${hr - 2} ${brim}Z`, tone.base) + rect(-hr + 2.4, brim - 5, hr * 2 - 4.8, 3.6, t.color.ink) + rect(-hr - (E.hat === 'bowler' ? 3 : 7), brim - 1.6, hr * 2 + (E.hat === 'bowler' ? 6 : 14), 3.6, tone.shade, 1.8); }
    }

    const sized = (part: string) => scaleAbout(part, hy + hr, t.proportions.headRatio / 0.2);
    const body = rig('legs', [0, -60], legs) + rig('hairBack', [0, hy + hr], sized(hairBack), 'head') + rig('torso', [0, -60], torso) + armL + rig('head', [0, hy + hr], sized(head), 'torso') + cane + armR + (era?.cape ? rig('torso', [0, -60], era.cape) : '');
    const spots = rig('waveElbow', [41, -115], '') + rig('waveWrist', [46, -136], '') + rig('sipElbow', [33, -110], '') + rig('sipWrist', [p.look * 5 + 5.5, -123.5], '');
    return svg(120 * k, (H + 14) * k, g(body + spots, { transform: `scale(${Math.round(k * 1000) / 1000})` }));
  }

  return { townsperson };
}
