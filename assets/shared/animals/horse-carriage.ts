import type { StyleTokens } from '../../../styles/schema.ts';
import type { Vec } from '../../../engine/gait.ts';
import { coatBrush } from '../../animals/coat.ts';
import { drawCarriage, seats, swingle } from '../../animals/carriage.ts';
import { drawHorse, fastenings, type HorseCoat } from '../../animals/horse.ts';
import { inside, pivotOf, renamed } from '../../inside.ts';
import { d, g, rig, svg, tie } from '../../kit.ts';
import { walkerArt, type WalkerParams } from '../characters/walker.ts';

type Sitter = Partial<Pick<WalkerParams, 'height' | 'coat' | 'accent' | 'hat' | 'hair' | 'hairTone' | 'beard'>>;
/**
 * A horse in harness, or a pair, with an open carriage, a driver with reins, and up to two guests under a blanket. Seen from the side, facing right.
 * It waits, or drives with `travel` and `paws`: the hooves are planted and the wheels roll.
 */
export interface HorseCarriageParams {
  horses: 1 | 2;
  horse: HorseCoat;
  /** Color of the carriage, index into tokens.coats. In the 1900s theme 0 is black lacquer. */
  paint: number;
  driver: Sitter;
  guests: Sitter[];
  /** Set when the whole drawing is flipped, so that a sign can still be read. */
  mirrored: boolean;
  seed: number;
}
export const defaults: HorseCarriageParams = { horses: 1, horse: 'bay', paint: 0, driver: { coat: 1, accent: 0, hat: 'fur', hair: 'short', beard: true, height: 178 }, guests: [], mirrored: false, seed: 1 };
/** Middle of the near horse, and how far behind it the second one goes. */
const HORSE = 130, SECOND: Vec = [10, 17];

export function horseCarriageArt(t: StyleTokens) {
  const { walker } = walkerArt(t);

  function horseCarriage(params: Partial<HorseCarriageParams> = {}): string {
    const p = { ...defaults, ...params }, b = coatBrush(t, p.seed * 19 + p.paint), pair = p.horses === 2, at = ([x, y]: Vec, q: Vec = [0, 0]): Vec => [x + HORSE + q[0], y + q[1]];
    const C = drawCarriage(t, b, p.paint, { pair, tug: at(fastenings.tug), mirrored: p.mirrored });
    const horse = (prefix: string, coat: HorseCoat, seed: number, [x, y]: Vec) => g(drawHorse(t, b, prefix, { coat, seed, harness: true }), { transform: d`translate(${HORSE + x} ${-y})` });

    /** Someone from the waist up on a seat. The rest is under a blanket. */
    const sit = (look: Sitter, [x, y]: Vec, prefix: string, hold: WalkerParams['hold']) => {
      const art = walker({ accent: 1, ...look, hold, seat: true }), k = (look.height ?? 170) / 170, up = y + 9 * k - pivotOf(art, 'torso')[1];
      return { art: g(renamed(inside(art), prefix, 'coach'), { transform: d`translate(${x} ${-up})` }), hand: (part: string): Vec => { const [hx, hy] = pivotOf(art, part); return [hx + x, hy + up]; } };
    };
    const driver = sit(p.driver, seats.driver, '', 'reins'), guests = p.guests.slice(0, 2).map((look, i) => sit(look, [seats.guest[0] + (i ? 20 : 0), seats.guest[1] + (i ? 6 : 0)], `guest${i + 1}-`, 'none').art);
    const coach = (body: string) => rig('coach', [-110, -62], body), leather = t.theme === '1990s' ? t.coats[1].shade : t.theme === '1950s' ? t.material.woodDark.base : t.material.iron.base;
    const rein = (name: string, hand: string, q: Vec, whole: boolean) => tie([...(whole ? [`${name}-bit`] : []), `${name}-terret`, hand], whole ? [-0.02, -0.013] : [-0.016], 1.5, leather, [...(whole ? [at(fastenings.bit, q)] : []), at(fastenings.terret, q), driver.hand(hand)]);
    const trace = (name: string, q: Vec) => tie([`${name}-trace`, 'swingle'], [-0.006], 2.6, leather, [at(fastenings.trace, q), swingle]);

    const body = C.farWheels + C.frame + C.shaftFar + rig('swingle', [swingle[0], -swingle[1]], '')
      + (pair ? horse('horse2', p.horse === 'bay' ? 'chestnut' : p.horse, p.seed + 1, SECOND) + trace('horse2', SECOND) : '') + C.middle
      + coach(C.hood + C.seatBack) + [...guests].reverse().join('') + coach((guests.length ? C.guestRug : '') + C.side + C.seat) + rein(pair ? 'horse2' : 'horse', 'reinHandL', pair ? SECOND : [0, 0], pair)
      + driver.art + coach(C.driverRug + C.front) + C.nearWheels + coach(C.guards + C.lamp) + horse('horse', p.horse, p.seed, [0, 0]) + C.shaft + trace('horse', [0, 0]) + rein('horse', 'reinHand', [0, 0], true);
    return svg(544, 252, g(body, { 'data-ink': 194 }), b.defs + b.masks());
  }
  return { horseCarriage };
}
