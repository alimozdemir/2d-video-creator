import type { StyleTokens } from '../../../styles/schema.ts';
import { svg } from '../../kit.ts';
import { breeds } from '../../animals/breeds.ts';
import { coatBrush } from '../../animals/coat.ts';
import { drawDog, type DogLook } from '../../animals/dog.ts';

/** A dog on its own, standing or sitting, for beside someone. `characters/dog-walker` has one on a leash. */
export type DogParams = DogLook;
export const defaults: DogParams = { breed: 'retriever', color: 0, pose: 'stand', jacket: false, accent: 0, seed: 1 };

export function dogArt(t: StyleTokens) {
  function dog(params: Partial<DogParams> = {}): string {
    const p = { ...defaults, ...params }, b = coatBrush(t, p.seed * 13 + p.color), k = breeds[p.breed].withers, body = drawDog(t, b, 'dog', p);
    return svg(Math.max(k * 2.1, 100), Math.max(k * 1.62, 54), body, b.defs + b.masks());
  }
  return { dog };
}
