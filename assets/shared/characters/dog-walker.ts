import type { StyleTokens } from '../../../styles/schema.ts';
import { breeds } from '../../animals/breeds.ts';
import { placed, pivotOf } from '../../inside.ts';
import { svg, tie } from '../../kit.ts';
import { dogArt, type DogParams } from '../animals/dog.ts';
import { townspersonArt, type TownspersonParams } from './townsperson.ts';
import { walkerArt, type WalkerParams } from './walker.ts';

/**
 * Someone with a dog on a leash. `walk`: both seen from the side and facing right, built to walk (`travel` with `gait` and `paws`).
 * `stand`: the person from the front, the dog beside them, standing or sitting. The leash is fastened to the hand and the collar.
 */
export interface DogWalkerParams extends Omit<WalkerParams, 'hold' | 'hat' | 'seat'> {
  hat: TownspersonParams['hat'];
  pose: 'walk' | 'stand';
  /** Where a standing person looks, -1..1. The dog is on the right. */
  look: number;
  breed: DogParams['breed'];
  /** Which of the breed's three colors. */
  dogColor: number;
  dogPose: DogParams['pose'];
  /** The dog wears a winter coat. */
  jacket: boolean;
  /** Index into tokens.accents, for the dog's collar, coat and leash. */
  dogAccent: number;
  seed: number;
}
export const defaults: DogWalkerParams = { height: 170, coat: 1, accent: 0, hat: 'bobble', hair: 'long', hairTone: 'hair', beard: false, length: 0.5, pose: 'walk', look: 0.6, breed: 'retriever', dogColor: 0, dogPose: 'sit', jacket: false, dogAccent: 0, seed: 1 };

/** Where the two stand. The dog walks a tail's length ahead, so that it never gets between the legs. */
export function dogWalkerLayout({ breed, pose, dogPose }: Pick<DogWalkerParams, 'breed' | 'pose' | 'dogPose'>): { person: number; dog: number } {
  const tail = -Math.min(...breeds[breed].tail.map(([x]) => x)), gap = pose === 'walk' ? 42 + tail : dogPose === 'sit' ? 34 + tail * 0.72 : 30 + tail;
  return { person: -60, dog: Math.round(gap - 60) };
}

export function dogWalkerArt(t: StyleTokens) {
  const { walker } = walkerArt(t), { townsperson } = townspersonArt(t), { dog } = dogArt(t);

  function dogWalker(params: Partial<DogWalkerParams> = {}): string {
    const p = { ...defaults, ...params }, at = dogWalkerLayout(p), walks = p.pose === 'walk', b = breeds[p.breed];
    const person = walks ? walker({ ...p, hat: p.hat === 'none' ? 'beanie' : p.hat, hold: 'leash' }) : townsperson({ height: p.height, coat: p.coat, accent: p.accent, hat: p.hat, hair: p.hair, hairTone: p.hairTone, look: p.look, hold: 'leash', seed: p.beard ? p.seed * 3 : p.seed * 3 + 2 });
    const animal = dog({ breed: p.breed, color: p.dogColor, pose: walks ? 'stand' : p.dogPose, jacket: p.jacket, accent: p.dogAccent, seed: p.seed });
    const hand = pivotOf(person, 'leashHand'), ring = pivotOf(animal, 'dog-leash'), from: [number, number] = [hand[0] + at.person, hand[1]], to: [number, number] = [ring[0] + at.dog, ring[1]];
    const color = t.theme === '1900s' || t.theme === '1950s' ? t.material.woodDark.base : t.accents[p.dogAccent];
    // long enough for both to move without a tug
    return svg(270, 194 * Math.max(1, p.height / 170), placed(person, at.person) + placed(animal, at.dog) + tie(['leashHand', 'dog-leash'], [walks ? 0.028 : 0.1], Math.max(1.5, 2 * (b.withers / 57) ** 0.3), color, [from, to], 0.8));
  }
  return { dogWalker };
}
