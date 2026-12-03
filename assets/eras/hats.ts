/** Hats and hair of other times. One drawing serves the front, the back and the side view. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { circle, d, ellipse, line, path, rect, times } from '../kit.ts';

export type HatKind = 'bobble' | 'beanie' | 'fur' | 'hood' | 'none';
export interface Head {
  hat: HatKind; hair: 'short' | 'long' | 'braid'; hairTone: Tone; coat: Tone; accent: string; child: boolean; seed: number;
  /** Center and radius of the head. */
  x: number; y: number; r: number;
  view: 'front' | 'back' | 'side';
  /** Where the face points, -1..1. Side view always faces right. */
  look: number;
}
/** Women's clothes go with long hair or a braid, men's with short hair. */
export const isLady = (h: { hair: string; child: boolean }) => h.hair !== 'short' && !h.child;

/** Hair that hangs or puffs behind the head, then everything on top of it. The face is drawn between the two. */
export function headdress(t: StyleTokens, h: Head): { behind: string; over: string } {
  const m = t.material, o = t.shading.opacity, { x, y, r, hairTone: hair, accent: acc, coat: c } = h, lady = isLady(h), back = h.view === 'back', side = h.view === 'side', f = side ? 1 : h.look;
  const shadow = (data: string) => path(data, t.color.ink, { opacity: o.shadow });
  /** A dome over the head from `low` up to `high`, half as wide as `w`. */
  const dome = (w: number, low: number, high: number, fill: string, flat = 0.55) => path(d`M${x - w} ${low}C${x - w} ${low - (low - high) * 0.9} ${x - w * flat} ${high} ${x} ${high}S${x + w} ${low - (low - high) * 0.9} ${x + w} ${low}Z`, fill) + shadow(d`M${x + w * 0.35} ${low}Q${x + w * 0.5} ${(low + high) / 2} ${x + w * 0.2} ${high + 1}C${x + w * 0.75} ${high + 1} ${x + w} ${low - (low - high) * 0.8} ${x + w} ${low}Z`);
  let behind = '', over = '';
  const brim = y - r * 0.36;

  // ---- hair on the skull, shared by all eras: a cap of hair that leaves the face free
  const skull = (puff: number) => back ? circle(x, y, r + puff, hair.base) + path(d`M${x + 3} ${y - r - puff}A${r + puff} ${r + puff} 0 0 1 ${x + 3} ${y + r + puff}Q${x + 12} ${y} ${x + 3} ${y - r - puff}Z`, hair.shade)
    : side ? path(d`M${x + r * 0.62} ${y - r * 0.78 - puff}Q${x} ${y - r * 0.5} ${x - r * 0.1} ${y + 1}Q${x - r * 0.2} ${y + r * 0.7} ${x - r * 0.55} ${y + r * 0.84}Q${x - r - puff * 1.6} ${y + r * 0.5} ${x - r - puff} ${y - r * 0.2}Q${x - r * 0.8} ${y - r - puff * 1.6} ${x + r * 0.62} ${y - r * 0.78 - puff}Z`, hair.base) + line(d`M${x - r * 0.7} ${y - 3}q1 8 5 11`, hair.shade, 1.1)
      : path(d`M${x - r} ${y + 4}Q${x - r - 2 - puff} ${y - r - puff} ${x} ${y - r - 1 - puff}Q${x + r + 2 + puff} ${y - r - puff} ${x + r} ${y + 4}Q${x + r - 3.5} ${y - 5} ${x + f * 5 + 5} ${y - 8.5}Q${x + f * 5 - 7} ${y - 6} ${x - r} ${y + 4}Z`, hair.base);
  const braid = () => times(5, (i) => ellipse(x + (back ? 0 : side ? -r * 0.72 - i * 0.6 : -r + 1), y + 12 + i * 7, 4.4, 4.6, i % 2 ? hair.shade : hair.base)) + path(d`M${x + (back ? 0 : side ? -r * 0.72 - 3 : -r + 1)} ${y + 46}l-6 -4v8ZM${x + (back ? 0 : side ? -r * 0.72 - 3 : -r + 1)} ${y + 46}l6 -4v8Z`, acc);

  if (t.theme === '1900s') {
    const dark = m.iron, felt = h.seed % 2 ? m.woodDark : dark;
    over += skull(lady ? 2.6 : 0);
    if (h.hair === 'braid' && h.child) over += braid();
    if (h.hair === 'long' && h.child) behind += side ? path(d`M${x - r + 1} ${y - 2}Q${x - r - 6} ${y + 18} ${x - r + 1} ${y + 28}Q${x - 2} ${y + 28} ${x + 1} ${y + 12}V${y}Z`, hair.base) : path(d`M${x - r - 1} ${y}Q${x - r - 4} ${y + 20} ${x - r + 2} ${y + 28}H${x + r - 2}Q${x + r + 4} ${y + 20} ${x + r + 1} ${y}Z`, back ? hair.base : hair.shade);
    if (lady) over += side || back ? ellipse(x - (side ? r * 0.95 : 0), y + (side ? 1 : 4), 6.5, 6, hair.shade) + ellipse(x - (side ? r : 0), y + (side ? 0 : 3), 4.4, 4, hair.base) : '';
    const by = y - r * 0.62;
    if (lady && h.hat === 'bobble') { // wide brim with ribbon, flowers and a feather
      over += path(d`M${x - 15} ${by - 1}Q${x - 16} ${by - 15} ${x} ${by - 16}T${x + 15} ${by - 1}Z`, felt.light) + path(d`M${x + 5} ${by - 15}Q${x + 15} ${by - 13} ${x + 15} ${by - 1}H${x + 7}Z`, felt.base) + path(d`M${x - 15.6} ${by - 7}Q${x} ${by - 2} ${x + 15.6} ${by - 7}V${by}H${x - 15.6}Z`, acc);
      over += path(d`M${x - r - 15} ${by + 2}Q${x - r} ${by - 6} ${x} ${by - 3}T${x + r + 15} ${by - 1}Q${x + r} ${by + 6} ${x} ${by + 4.6}T${x - r - 15} ${by + 2}Z`, felt.base) + line(d`M${x - r - 13} ${by + 1.6}Q${x - r} ${by - 4.4} ${x} ${by - 1.4}T${x + r + 12} ${by - 1.4}`, felt.light, 1.3);
      over += path(d`M${x - 8} ${by - 8}Q${x - 26} ${by - 24} ${x - 33} ${by - 11}Q${x - 24} ${by - 15} ${x - 8} ${by - 3}Z`, m.ceramic.light) + line(d`M${x - 9} ${by - 6}Q${x - 22} ${by - 18} ${x - 31} ${by - 12.5}`, m.ceramic.shade, 0.9) + [[-8, -7], [-2, -5.4], [-6, -2.4]].map(([a, b], i) => circle(x + a, by + b, 3.3, i % 2 ? m.fabricA.light : m.ceramic.light) + circle(x + a, by + b, 1.2, m.metal.base)).join('');
    } else if (lady && h.hat === 'beanie') // toque, worn tilted, with an upright feather
      over += path(d`M${x - r * 0.86} ${by + 2}L${x - r * 0.66} ${by - 14}Q${x} ${by - 19} ${x + r * 0.7} ${by - 12}L${x + r * 0.9} ${by - 1}Q${x} ${by + 5} ${x - r * 0.86} ${by + 2}Z`, c.shade) + path(d`M${x - r * 0.88} ${by + 2}Q${x} ${by + 5.4} ${x + r * 0.92} ${by - 1}L${x + r * 0.84} ${by - 6}Q${x} ${by - 1} ${x - r * 0.8} ${by - 4}Z`, acc) + path(d`M${x + 8} ${by - 3}Q${x + 4} ${by - 24} ${x + 13} ${by - 27}Q${x + 17} ${by - 14} ${x + 11} ${by - 3}Z`, m.ceramic.light) + line(d`M${x + 9.6} ${by - 4}Q${x + 8} ${by - 18} ${x + 12.4} ${by - 25}`, m.ceramic.shade, 0.9);
    else if (h.hat === 'hood' && (lady || h.child)) { // shawl over the head, or a child's bonnet
      const s = h.child ? c : { light: acc, base: acc, shade: acc };
      over += back ? circle(x, y, r + 3, s.base) + path(d`M${x - r - 3} ${y}L${x - 5} ${y + r + 14}H${x + 5}L${x + r + 3} ${y}Z`, s.base) + shadow(d`M${x + 4} ${y - r - 3}A${r + 3} ${r + 3} 0 0 1 ${x + r + 3} ${y}L${x + 5} ${y + r + 14}Q${x + 14} ${y} ${x + 4} ${y - r - 3}Z`)
        : side ? path(d`M${x + r * 0.66} ${y - r * 0.8}Q${x - r * 0.4} ${y - r * 1.5} ${x - r - 4} ${y - 1}Q${x - r - 2} ${y + r + 2} ${x + r * 0.2} ${y + r + 3}Q${x - r * 0.34} ${y} ${x + r * 0.66} ${y - r * 0.8}Z`, s.base) + shadow(d`M${x - r - 4} ${y - 1}Q${x - r - 2} ${y + r + 2} ${x + r * 0.2} ${y + r + 3}Q${x - r * 0.5} ${y + r * 0.6} ${x - r - 4} ${y - 1}Z`)
          : path(d`M${x - r - 3.6} ${y + 5}Q${x - r - 4} ${y - r - 5} ${x} ${y - r - 5}T${x + r + 3.6} ${y + 5}Q${x + r} ${y + r + 1} ${x + 3} ${y + r + 3}H${x - 3}Q${x - r} ${y + r + 1} ${x - r - 3.6} ${y + 5}Q${x - r + 4} ${y + r * 0.8} ${x} ${y + r * 0.86}Q${x + r - 2} ${y + r * 0.8} ${x + r - 2.4} ${y + 1}Q${x + r - 4} ${y - r + 4} ${x} ${y - r + 4}T${x - r + 2.4} ${y + 1}Q${x - r + 2} ${y + r * 0.5} ${x} ${y + r * 0.86}Q${x - r} ${y + r * 0.8} ${x - r - 3.6} ${y + 5}Z`, s.base);
      if (h.child && !back) over += side ? line(d`M${x + r * 0.6} ${y - r * 0.8}Q${x - r * 0.34} ${y} ${x + r * 0.2} ${y + r + 2}`, m.ceramic.light, 3) : line(d`M${x - r + 2} ${y + 4}Q${x - r + 3} ${y - r + 3.6} ${x} ${y - r + 3.6}T${x + r - 2} ${y + 4}`, m.ceramic.light, 3);
    } else if (h.hat === 'fur') over += dome(r * 0.92, brim, y - r - 11, m.woodDark.base, 0.8) + times(9, (i) => circle(x - r * 0.96 + (i * r * 0.96) / 4, brim - 3, 5, i % 2 ? m.wood.shade : m.woodDark.light));
    else if (h.child && h.hat === 'bobble') // sailor cap with ribbon
      over += path(d`M${x - r - 2} ${by + 1}Q${x - r - 5} ${by - 12} ${x} ${by - 13}T${x + r + 2} ${by + 1}Z`, m.ceramic.light) + path(d`M${x + 5} ${by - 12.6}Q${x + r + 4} ${by - 10} ${x + r + 2} ${by + 1}H${x + 9}Z`, m.ceramic.shade) + rect(x - r - 0.6, by - 2.6, r * 2 + 1.2, 6, t.coats[1].shade, 1) + path(d`M${x - (side ? r : r * 0.7)} ${by + 2}l-5 15 4 -1 3 3 1 -16Z`, t.coats[1].shade);
    else if (h.hat === 'bobble') // bowler
      over += dome(r * 0.88, by, y - r - 12, felt.base, 0.6) + rect(x - r * 0.9, by - 4.6, r * 1.8, 4.6, acc) + path(d`M${x - r - 5} ${by - 2.4}Q${x - r - 1} ${by + 3.4} ${x} ${by + 2.6}T${x + r + 5} ${by - 2.4}Q${x + r} ${by + 5.8} ${x} ${by + 5}T${x - r - 5} ${by - 2.4}Z`, felt.shade) + line(d`M${x - r * 0.5} ${by - 9}Q${x - r * 0.46} ${y - r - 8} ${x - 2} ${y - r - 10}`, felt.light, 1.6);
    else if (h.hat === 'hood') // top hat
      over += path(d`M${x - r * 0.78} ${by}L${x - r * 0.86} ${by - 23}H${x + r * 0.86}L${x + r * 0.78} ${by}Z`, dark.base) + path(d`M${x + r * 0.2} ${by}V${by - 23}H${x + r * 0.86}L${x + r * 0.78} ${by}Z`, dark.shade) + rect(x - r * 0.6, by - 21, 2.2, 15, dark.light) + rect(x - r * 0.8, by - 5, r * 1.6, 5, acc) + path(d`M${x - r - 5} ${by - 2}Q${x - r} ${by + 3} ${x} ${by + 2.4}T${x + r + 5} ${by - 2}Q${x + r} ${by + 5.4} ${x} ${by + 4.8}T${x - r - 5} ${by - 2}Z`, dark.shade);
    else if (h.hat === 'beanie') over += flatCap(h.seed % 2 ? m.wood : m.granite);
  } else if (t.theme === '1950s') {
    over += skull(lady ? 1 : 0);
    if (lady) { // set hair that turns out at the jaw
      if (side) behind += path(d`M${x - r * 0.1} ${y - 2}L${x - r - 3} ${y - 2}L${x - r - 8} ${y + 13}L${x - r - 1} ${y + 18}L${x - r * 0.2} ${y + 13}Z`, hair.base);
      else behind += path(d`M${x - r - 1} ${y - 3}L${x - r - 7} ${y + 13}L${x - r + 2} ${y + 17}H${x + r - 2}L${x + r + 7} ${y + 13}L${x + r + 1} ${y - 3}Z`, back ? hair.base : hair.shade);
      if (back) over += behind;
      over += side ? line(d`M${x - r * 0.3} ${y - 1}q-3 8 -6 12M${x - r * 0.65} ${y - 3}q-2 8 -5 13`, hair.shade, 1.2) : '';
    } else if (h.hair === 'braid') over += braid();
    else if (h.hair === 'long') behind += path(d`M${x - r - 1} ${y}L${x - r - 3} ${y + 18}H${x + (side ? 0 : r + 3)}L${x + (side ? 2 : r + 1)} ${y}Z`, back || side ? hair.base : hair.shade);
    const by = y - r * 0.58;
    if (lady && h.hat === 'hood') // headscarf with dots, tied under the chin
      over += (back ? path(d`M${x - r - 2} ${y - 4}L${x - r * 0.6} ${y - r - 4}H${x + r * 0.6}L${x + r + 2} ${y - 4}L${x + 3} ${y + r + 13}H${x - 3}Z`, acc)
        : side ? path(d`M${x + r * 0.5} ${y - r}L${x - r * 0.2} ${y - r - 5}L${x - r - 3} ${y - r * 0.3}L${x - r - 7} ${y + r * 0.9}L${x - r * 0.1} ${y + r * 0.6}L${x + r * 0.36} ${y + r + 3}L${x + r * 0.54} ${y + r}L${x + r * 0.06} ${y + r * 0.2}Z`, acc)
          : path(d`M${x - r - 3} ${y + 4}L${x - r * 0.7} ${y - r - 2}L${x} ${y - r - 5}L${x + r * 0.7} ${y - r - 2}L${x + r + 3} ${y + 4}L${x + 4} ${y + r + 3}H${x - 4}ZM${x - r + 2} ${y + 3}L${x} ${y + r}L${x + r - 2} ${y + 3}L${x + r * 0.6} ${y - r * 0.56}L${x} ${y - r * 0.72}L${x - r * 0.6} ${y - r * 0.56}Z`, acc, { 'fill-rule': 'evenodd' }) + path(d`M${x - 1} ${y + r + 1}l-7 8 5 1ZM${x + 1} ${y + r + 1}l7 8 -5 1Z`, acc))
        + [[-0.5, -0.98], [0.05, -1.04], [0.5, -0.92], [-0.82, -0.62]].map(([a, b]) => (side && a > 0.3 ? '' : circle(x + a * r, y + b * r, 1.5, m.ceramic.light))).join('');
    else if (lady && h.hat === 'bobble') over += path(d`M${x - r * 0.72} ${by - 1}L${x - r * 0.66} ${by - 13}H${x + r * 0.66}L${x + r * 0.72} ${by - 1}Z`, acc) + shadow(d`M${x + r * 0.2} ${by - 1}V${by - 13}H${x + r * 0.66}L${x + r * 0.72} ${by - 1}Z`) + path(d`M${x - 6} ${by - 7}l-7 -5v9ZM${x - 6} ${by - 7}l7 -5v9Z`, m.ceramic.light); // pillbox with a bow
    else if (lady && h.hat === 'beanie') over += path(d`M${x - r * 0.9} ${by + 1}L${x - r - 7} ${by - 7}L${x - r * 0.4} ${by - 14}L${x + r * 0.7} ${by - 10}L${x + r * 0.92} ${by + 1}Z`, acc) + shadow(d`M${x - r * 0.9} ${by + 1}L${x - r - 7} ${by - 7}L${x + r * 0.8} ${by - 5}L${x + r * 0.92} ${by + 1}Z`) + line(d`M${x - 3} ${by - 12}l1 -5`, acc, 2); // beret
    else if (h.hat === 'fur') over += path(d`M${x - r - 1} ${brim + 1}L${x - r * 0.8} ${y - r - 10}H${x + r * 0.8}L${x + r + 1} ${brim + 1}Z`, m.wood.shade) + path(d`M${x - r - 3} ${brim + 1}l1.500 -9H${x + r + 1.5}l1.500 9Z`, m.woodDark.light) + times(7, (i) => line(d`M${x - r + 1 + (i * r) / 3.2} ${brim - 6}l-2 5`, m.woodDark.base, 1.2));
    else if (h.child && (h.hat === 'bobble' || h.hat === 'hood')) over += path(d`M${x - r - 1} ${brim}L${x - 3} ${y - r - 18}H${x + 3}L${x + r + 1} ${brim}Z`, acc) + shadow(d`M${x + 4} ${brim}L${x + 1} ${y - r - 18}H${x + 3}L${x + r + 1} ${brim}Z`) + times(2, (i) => line(d`M${x - r + 2 + i * 5} ${brim - 10 - i * 8}H${x + r - 2 - i * 5}`, m.ceramic.light, 2.6)) + rect(x - r - 2, brim - 5, r * 2 + 4, 7, m.ceramic.base) + circle(x, y - r - 18, 5, m.ceramic.light); // pointed knit cap
    else if (h.hat === 'bobble' || h.hat === 'hood') { // fedora, or a pork-pie hat
      const felt = h.seed % 2 ? m.granite : m.wood, top = h.hat === 'bobble' ? 17 : 11;
      over += path(d`M${x - r * 0.88} ${by}L${x - r * 0.7} ${by - top}L${x - r * 0.1} ${by - top + (h.hat === 'bobble' ? 3 : 0)}L${x + r * 0.62} ${by - top}L${x + r * 0.9} ${by}Z`, felt.base) + path(d`M${x + r * 0.3} ${by}L${x + r * 0.2} ${by - top + 1.4}L${x + r * 0.62} ${by - top}L${x + r * 0.9} ${by}Z`, felt.shade) + path(d`M${x - r * 0.9} ${by}L${x - r * 0.82} ${by - 5}H${x + r * 0.83}L${x + r * 0.92} ${by}Z`, m.iron.base);
      over += path(d`M${x - r - 7} ${by + (side ? -2 : 1)}L${x - r * 0.5} ${by - 1}H${x + r * 0.6}L${x + r + 7} ${by + 2}L${x + r * 0.5} ${by + 3.6}H${x - r * 0.6}Z`, felt.shade);
    } else if (h.hat === 'beanie') over += flatCap(h.seed % 2 ? m.granite : c);
    else if (!lady && !back) over += side ? path(d`M${x - 4} ${y - r - 1}L${x + r * 0.5} ${y - r - 5}L${x + r * 0.9} ${y - r * 0.6}L${x + r * 0.3} ${y - r * 0.7}Z`, hair.base) : path(d`M${x - r * 0.5} ${y - r * 0.9}L${x - 2} ${y - r - 6}L${x + r * 0.7} ${y - r * 0.86}L${x + 4} ${y - r * 0.6}Z`, hair.base); // quiff
  } else {
    // 1990s
    over += skull(0);
    if (h.hair === 'long') { behind += side ? path(d`M${x - r * 0.1} ${y - 4}H${x - r - 1}L${x - r - 4} ${y + 33}H${x - r * 0.3}Z`, hair.base) + line(d`M${x - r * 0.8} ${y + 2}L${x - r - 0.5} ${y + 30}`, hair.shade, 1.2) : path(d`M${x - r - 1} ${y - 3}L${x - r - 2} ${y + 32}H${x - r + 9}V${y + 10}H${x + r - 9}V${y + 32}H${x + r + 2}L${x + r + 1} ${y - 3}Z`, hair.shade); if (back) over += path(d`M${x - r - 1} ${y - 3}L${x - r - 2} ${y + 34}H${x + r + 2}L${x + r + 1} ${y - 3}Z`, hair.base) + line(d`M${x - 6} ${y + 4}v27M${x + 5} ${y + 4}v27`, hair.shade, 1.4); }
    if (h.hair === 'braid') over += side || back ? ellipse(x - (side ? r + 3 : 0), y - (side ? 4 : 3), 4, 4, acc) + path(d`M${x - (side ? r + 4 : 2)} ${y - 4}q-11 7 -7 25q6 2 10 -1q4 -12 2 -24Z`, hair.base) : path(d`M${x - r - 1} ${y - r * 0.5}q-9 2 -9 22q5 3 8 0q1 -10 4 -15Z`, hair.base) + circle(x - r, y - r * 0.5, 3.2, acc); // ponytail with scrunchie
    if (h.hat === 'bobble') { // baseball cap
      over += dome(r + 0.8, brim - 1, y - r - 6, acc, 0.6) + line(d`M${x} ${y - r - 5.6}V${brim - 2}`, t.color.ink, 0.8, { opacity: o.shadow }) + circle(x, y - r - 6, 1.8, acc);
      if (back) over += path(d`M${x - 7} ${brim - 1}v-4q7 -6 14 0v4Z`, hair.base);
      else over += side ? path(d`M${x + r * 0.5} ${brim - 4.5}L${x + r + 14} ${brim - 1.6}Q${x + r + 15} ${brim + 1.4} ${x + r + 11} ${brim + 1}L${x + r * 0.5} ${brim}Z`, c.shade) : path(d`M${x + f * 4 - r * 0.9} ${brim - 3}Q${x + f * 5} ${brim - 8} ${x + f * 4 + r * 0.9} ${brim - 3}L${x + f * 7 + r * 0.9} ${brim + 2}Q${x + f * 8} ${brim - 2.6} ${x + f * 7 - r * 0.9} ${brim + 2}Z`, c.shade) + rect(x + f * 3 - 4, brim - 13, 8, 6, m.ceramic.light, 1);
    } else if (h.hat === 'beanie') over += dome(r + 0.6, brim - 2, y - r - 8, acc, 0.75) + rect(x - r - 1.4, brim - 9, r * 2 + 2.8, 10, acc) + rect(x - r - 1.4, brim - 9, r * 2 + 2.8, 10, t.color.ink, 0, { opacity: o.faint }) + times(9, (i) => line(d`M${x - r + 1 + (i * r) / 4.2} ${brim - 7.6}v7`, t.color.ink, 0.8, { opacity: o.shadow })) + (back ? '' : rect(x + f * 4 - 3.4, brim - 7, 6.8, 5, m.ceramic.light)); // cuffed beanie with a label
    else if (h.hat === 'fur') over += path(d`M${x - r * 0.86} ${brim - 4}L${x - r * 0.72} ${y - r - 6}H${x + r * 0.72}L${x + r * 0.86} ${brim - 4}Z`, c.base) + path(d`M${x + r * 0.2} ${brim - 4}V${y - r - 6}H${x + r * 0.72}L${x + r * 0.86} ${brim - 4}Z`, c.shade) + path(d`M${x - r * 0.88} ${brim - 5}H${x + r * 0.88}L${x + r + 6} ${brim + 3.4}Q${x} ${brim + 0.6} ${x - r - 6} ${brim + 3.4}Z`, c.light) + line(d`M${x - r * 0.92} ${brim - 2.4}H${x + r * 0.92}`, c.shade, 0.9); // bucket hat
    else if (h.hat === 'hood') over += back ? path(d`M${x - r - 4} ${y + r + 2}V${y - 4}Q${x - r - 2} ${y - r - 7} ${x} ${y - r - 7}T${x + r + 4} ${y - 4}V${y + r + 2}Z`, acc) + shadow(d`M${x + 5} ${y - r - 6}Q${x + r + 3} ${y - r - 4} ${x + r + 4} ${y - 4}V${y + r + 2}H${x + 8}Z`)
      : side ? path(d`M${x + r * 0.5} ${y - r - 3}Q${x - r - 6} ${y - r - 10} ${x - r - 5} ${y + 5}L${x - r - 2} ${y + r + 4}H${x + r * 0.24}Q${x - r * 0.1} ${y} ${x + r * 0.5} ${y - r - 3}Z`, acc) + shadow(d`M${x - r - 5} ${y + 5}L${x - r - 2} ${y + r + 4}H${x + r * 0.24}Q${x - r * 0.6} ${y + r} ${x - r - 5} ${y + 5}Z`)
        : path(d`M${x - r - 4.6} ${y + r + 2}V${y - 4}Q${x - r - 3} ${y - r - 7} ${x} ${y - r - 7}T${x + r + 4.6} ${y - 4}V${y + r + 2}H${x + r - 2}Q${x + r + 1} ${y - r + 3} ${x} ${y - r + 3}T${x - r + 2} ${y + r + 2}Z`, acc);
    else if (h.hair === 'short' && !back && !side) over += path(d`M${x + f * 4} ${y - r - 1}Q${x - r - 1} ${y - r + 1} ${x - r + 1} ${y - 1}Q${x - 3} ${y - 4} ${x + f * 4} ${y - r - 1}Q${x + 5} ${y - 4} ${x + r - 1} ${y - 1}Q${x + r + 1} ${y - r + 1} ${x + f * 4} ${y - r - 1}Z`, hair.base); // curtains
    if (h.seed % 7 === 3 && h.hat !== 'hood' && h.hat !== 'fur') over += side ? ellipse(x - 4, y + 2, 5.2, 6.2, m.iron.base) + ellipse(x - 4, y + 2, 3, 3.8, t.accents[1]) + line(d`M${x - 4} ${y - 3}Q${x - 5} ${y - r - 8} ${x - 2} ${y - r - 8}`, m.iron.base, 1.8) : line(d`M${x - r - 1} ${y}Q${x - r} ${y - r - 10} ${x} ${y - r - 10}T${x + r + 1} ${y}`, m.iron.base, 2) + rect(x - r - 4, y - 4, 6, 12, m.iron.base) + rect(x + r - 2, y - 4, 6, 12, m.iron.base) + rect(x - r - 4, y - 1, 2.4, 6, t.accents[1]); // headphones
  }
  return { behind, over };

  function flatCap(cloth: Tone): string {
    const by = y - r * 0.5;
    return path(d`M${x - r - 2} ${by + 1}Q${x - r - 4} ${by - 13} ${x} ${by - 14}T${x + r + 3} ${by - 1}L${x + r * 0.8} ${by + 1}Z`, cloth.base) + path(d`M${x + 4} ${by - 13.6}Q${x + r + 3} ${by - 11} ${x + r + 3} ${by - 1}L${x + 9} ${by + 1}Q${x + 11} ${by - 7} ${x + 4} ${by - 13.6}Z`, cloth.shade) + line(d`M${x} ${by - 13}Q${x - 7} ${by - 7} ${x - 8} ${by}`, cloth.shade, 0.9)
      + (back ? '' : side ? path(d`M${x + r * 0.3} ${by - 2}L${x + r + 8} ${by + 1}Q${x + r + 8} ${by + 4} ${x + r + 3} ${by + 3.4}L${x + r * 0.3} ${by + 1.6}Z`, cloth.shade) : path(d`M${x + f * 4 - r * 0.8} ${by - 1}Q${x + f * 5} ${by - 5} ${x + f * 4 + r * 0.8} ${by - 1}L${x + f * 5 + r * 0.7} ${by + 3}Q${x + f * 6} ${by - 1} ${x + f * 5 - r * 0.7} ${by + 3}Z`, cloth.shade));
  }
}

/** A moustache, for the men of the 1900s. (x, y) is right under the nose. */
export const moustache = (x: number, y: number, hair: Tone, side: boolean) => path(side ? d`M${x - 3} ${y}q4 -2 7 1q-2 2 -6 1.400q-3 2 -5 1q2 -1 4 -3.400Z` : d`M${x} ${y}q5 -1.600 8 3q-5 1 -8 -.6q-3 1.600 -8 .6q3 -4.600 8 -3Z`, hair.base);
