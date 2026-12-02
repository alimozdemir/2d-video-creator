import type { StyleTokens } from '../../../styles/schema.ts';
import { circle, d, ellipse, g, line, path, rect, rig, rng, scaleAbout, svg, times } from '../../kit.ts';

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
  hold: 'none' | 'cup' | 'bag' | 'gift' | 'wave' | 'lantern';
  view: 'front' | 'back';
  /** Where the face points, -1..1. */
  look: number;
  pose: 'stand' | 'walk';
  apron: boolean;
  seed: number;
}
export const defaults: TownspersonParams = { height: 170, coat: 0, accent: 1, hat: 'bobble', hair: 'long', hairTone: 'hair', hold: 'none', view: 'front', look: 0.4, pose: 'stand', apron: false, seed: 1 };

export function townspersonArt(t: StyleTokens) {
  const m = t.material;
  function townsperson(params: Partial<TownspersonParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed);
    const c = t.coats[p.coat], acc = t.accents[p.accent], hair = m[p.hairTone];
    const child = p.height < 135;
    const H = 178, k = p.height / 170;
    const hr = child ? 21 : 16.5, hy = child ? -144 : -149;
    const back = p.view === 'back', step = p.pose === 'walk' ? 9 : 0;

    // legs and boots
    const leg = (x: number, dx: number, shade: boolean) => line(d`M${x} -62Q${x + dx * 0.3} -36 ${x + dx} -12`, shade ? m.clothBottom.shade : m.clothBottom.base, 13)
      + path(d`M${x + dx - 8} -22h16v13q${p.look * 8} 1 ${p.look * 7} 9h${-16 - Math.abs(p.look) * 4}q-2 -8 0 -22Z`, m.woodDark.shade) + rect(x + dx - 9, -24, 18, 5, shade ? m.paper.shade : m.paper.base, 2) + rect(x + dx - 9, -3, 19, 3, t.color.ink, 1);
    const legs = rig('legR', [9, -62], leg(9, step, true)) + rig('legL', [-9, -62], leg(-9, -step, false));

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

    // arms
    const w = t.proportions.limb;
    const arm = (side: 1 | -1, data: string, hx: number, hy2: number, held = '') =>
      line(data, side > 0 ? c.shade : c.base, w) + (side < 0 ? g(line(data, c.light, 2), { transform: 'translate(-3 0)' }) : '') + held + circle(hx, hy2, 6.4, acc) + rect(hx - 6, hy2 - 7, 12, 3.4, m.paper.base, 1.5);
    let armR = arm(1, d`M22 -122Q32 -100 ${27 - step} -80`, 27 - step, -74);
    let armL = arm(-1, d`M-22 -122Q-32 -100 ${-27 + step} -80`, -27 + step, -74);
    if (p.hold === 'cup') armR = arm(1, d`M22 -122Q35 -98 ${14} -101`, 13, -101, path(d`M6 -114h13l-2 14h-9Z`, t.accents[0]) + rect(6, -114, 13, 3, m.ceramic.light));
    if (p.hold === 'wave') armR = arm(1, d`M22 -122Q42 -124 40 -150`, 40, -156);
    if (p.hold === 'bag') armR = arm(1, d`M22 -122Q31 -100 28 -80`, 28, -74, line('M22 -56Q28 -84 34 -56', m.woodDark.base, 1.8) + rect(15, -57, 27, 32, m.wood.light, 1) + rect(34, -57, 8, 32, m.wood.shade) + path('M28 -50l5 8h-3l5 8h-14l5 -8h-3Z', m.fir.base) + rect(20, -62, 7, 6, t.accents[0]) + rect(29, -64, 6, 8, t.accents[1]));
    if (p.hold === 'lantern') armR = arm(1, d`M22 -122Q33 -104 32 -90`, 32, -84, circle(32, -62, 26, t.color.glow, { opacity: t.shading.opacity.glow }) + rect(25, -72, 14, 20, t.color.bulb) + line('M25 -72h14v20h-14ZM27 -73L32 -80L37 -73M32 -72v20', m.iron.base, 2));
    if (p.hold === 'gift') {
      armL = arm(-1, d`M-22 -122Q-34 -98 -18 -88`, -17, -88);
      armR = rect(-18, -104, 36, 28, t.accents[(p.accent + 2) % 6], 1) + rect(10, -104, 8, 28, t.color.ink, 0, { opacity: t.shading.opacity.shadow }) + rect(-3, -104, 6, 28, m.ceramic.light) + path('M0 -104q-13 -13 -13 -3t13 3q13 -13 13 -3t-13 3Z', m.ceramic.light) + arm(1, d`M22 -122Q34 -98 18 -88`, 17, -88);
    }

    // head
    const fx = p.look * 5;
    let head = '';
    // loose hair hangs behind the shoulders, so it is its own part under the torso
    const hairBack = p.hair !== 'long' || back ? '' : path(d`M${-hr - 1} ${hy}Q${-hr - 5} ${hy + 24} ${-hr + 3} ${hy + 33}H${hr - 3}Q${hr + 5} ${hy + 24} ${hr + 1} ${hy}Z`, hair.shade);
    if (back) {
      head += circle(0, hy, hr, hair.base) + path(d`M3 ${hy - hr}A${hr} ${hr} 0 0 1 3 ${hy + hr}Q12 ${hy} 3 ${hy - hr}Z`, hair.shade);
      if (p.hair === 'long') head += path(d`M${-hr} ${hy}Q${-hr - 2} ${hy + 30} -8 ${hy + 34}T${hr - 2} ${hy + 28}Q${hr + 2} ${hy + 14} ${hr} ${hy}Z`, hair.base) + line(d`M-6 ${hy + 4}q-2 14 0 26M4 ${hy + 4}q3 14 1 26`, hair.shade, 1.4);
    } else {
      head += circle(0, hy, hr, m.skin.base) + path(d`M6 ${hy - hr * 0.9}A${hr} ${hr} 0 0 1 2 ${hy + hr}Q${hr * 0.9} ${hy + 2} 6 ${hy - hr * 0.9}Z`, m.skin.shade);
      head += circle(fx - 6, hy + 1, 1.7, t.color.ink) + circle(fx + 6, hy + 1, 1.7, t.color.ink) + ellipse(fx - 9, hy + 6, 3.4, 2.2, m.fabricA.light, { opacity: t.shading.opacity.glow }) + ellipse(fx + 9, hy + 6, 3.4, 2.2, m.fabricA.light, { opacity: t.shading.opacity.glow })
        + circle(fx + p.look * 2, hy + 4.5, 2, m.fabricA.light) + line(d`M${fx - 3.5} ${hy + 8.5}q3.5 3 7 0`, m.fabricA.shade, 1.4) + line(d`M${fx - 8} ${hy - 4}q2 -1.6 4 -.6M${fx + 4} ${hy - 4.6}q2 -1 4 .6`, hair.shade, 1.3);
      head += path(d`M${-hr} ${hy + 4}Q${-hr - 1} ${hy - hr} 0 ${hy - hr - 1}Q${hr + 1} ${hy - hr} ${hr} ${hy + 4}Q${hr - 4} ${hy - 6} ${fx + 6} ${hy - 9}Q${fx - 8} ${hy - 6} ${-hr} ${hy + 4}Z`, hair.base);
      if (p.hair === 'short' && p.seed % 3 === 0) head += path(d`M${-hr + 1} ${hy + 3}Q${-hr + 3} ${hy + hr + 5} ${fx} ${hy + hr + 5}T${hr - 1} ${hy + 3}Q${hr - 4} ${hy + 8} ${fx + 5} ${hy + 6.5}Q${fx} ${hy + 5} ${fx - 5} ${hy + 6.5}Q${-hr + 5} ${hy + 8} ${-hr + 1} ${hy + 3}Z`, hair.base) + line(d`M${fx - 3} ${hy + 9.5}q3 2 6 0`, m.fabricA.shade, 1.4);
    }
    if (p.hair === 'braid') head += times(5, (i) => ellipse(-hr + 1 + (back ? hr - 1 : 0), hy + 12 + i * 7, 4.4, 4.6, i % 2 ? hair.shade : hair.base)) + circle(-hr + 1 + (back ? hr - 1 : 0), hy + 45, 2.8, acc);
    const brim = hy - 5;
    if (p.hat === 'bobble' || p.hat === 'beanie') {
      head += path(d`M${-hr - 1} ${brim}Q${-hr} ${hy - hr - 13} 0 ${hy - hr - 13}T${hr + 1} ${brim}Z`, acc) + path(d`M4 ${hy - hr - 13}Q${hr} ${hy - hr - 12} ${hr + 1} ${brim}H9Q11 ${hy - hr - 4} 4 ${hy - hr - 13}Z`, t.color.ink, { opacity: t.shading.opacity.shadow });
      head += times(6, (i) => path(d`M${-hr + 1 + i * 5.6} ${brim - 10}l2.8 -5 2.8 5Z`, m.ceramic.light)) + rect(-hr - 2, brim - 6, hr * 2 + 4, 8, p.hat === 'bobble' ? m.ceramic.base : c.shade, 4) + times(7, (i) => line(d`M${-hr + 2 + i * (hr / 3.4)} ${brim - 4}v4`, m.ceramic.shade, 1));
      if (p.hat === 'bobble') head += circle(0, hy - hr - 15, 6.5, m.ceramic.light) + path(d`M1 ${hy - hr - 8.6}a6.5 6.5 0 0 0 4 -11q-1 7 -4 11Z`, m.ceramic.shade);
    } else if (p.hat === 'fur') head += path(d`M${-hr - 1} ${brim}Q${-hr} ${hy - hr - 10} 0 ${hy - hr - 10}T${hr + 1} ${brim}Z`, m.woodDark.base) + times(11, (i) => circle(-hr - 1 + i * (hr + 1) / 5, brim - 2, 5, i % 2 ? m.wood.base : m.wood.shade)) + ellipse(-hr, brim + 9, 5, 10, m.wood.shade) + ellipse(hr, brim + 9, 5, 10, m.woodDark.light);
    else if (p.hat === 'hood') head += path(d`M${-hr - 5} ${hy + 14}Q${-hr - 8} ${hy - hr - 8} 0 ${hy - hr - 9}T${hr + 5} ${hy + 14}${back ? 'Q0 ' + (hy + 24) + ' ' + (-hr - 5) + ' ' + (hy + 14) : d`Q${hr + 1} ${hy - hr + 3} ${fx} ${hy - hr + 3}T${-hr - 5} ${hy + 14}`}Z`, c.base)
      + (back ? '' : times(13, (i) => { const a = Math.PI * (1 + i / 12); return circle(fx * 0.4 + (hr + 2) * Math.cos(a), hy + 2 + (hr + 2) * Math.sin(a) * 0.95, 4, i % 2 ? m.paper.base : m.paper.shade); }));

    const sized = (part: string) => scaleAbout(part, hy + hr, t.proportions.headRatio / 0.2);
    const body = rig('legs', [0, -60], legs) + rig('hairBack', [0, hy + hr], sized(hairBack), 'head') + rig('torso', [0, -60], torso) + rig('armL', [-22, -122], armL, 'torso') + rig('head', [0, hy + hr], sized(head), 'torso') + rig('armR', [22, -122], armR, 'torso');
    return svg(120 * k, (H + 14) * k, g(body, { transform: `scale(${Math.round(k * 1000) / 1000})` }));
  }

  return { townsperson };
}
