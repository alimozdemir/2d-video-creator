import type { StyleTokens } from '../../../styles/schema.ts';
import { svg } from '../../kit.ts';
import { coatBrush } from '../../animals/coat.ts';
import { drawHorse, type HorseCoat } from '../../animals/horse.ts';

/** A horse on its own, seen from the side and facing right. It can stand or walk, see docs/ANIMATION.md. */
export interface HorseParams { coat: HorseCoat; harness: boolean; seed: number }
export const defaults: HorseParams = { coat: 'bay', harness: false, seed: 1 };

export function horseArt(t: StyleTokens) {
  function horse(params: Partial<HorseParams> = {}): string {
    const p = { ...defaults, ...params }, b = coatBrush(t, p.seed * 17 + 3), body = drawHorse(t, b, 'horse', p);
    return svg(270, 225, body, b.defs + b.masks());
  }
  return { horse };
}
