import type { StyleTokens } from '../../../styles/schema.ts';
import { builds } from '../../people/body.ts';
import type { Elder } from '../../people/outfit.ts';
import { pipeAt } from '../../people/things.ts';
import { townspersonArt } from './townsperson.ts';

/**
 * An old gentleman who stands with a pipe in his mouth and a walking stick in his right hand, in a long overcoat and a hat with a brim or a flat cap.
 * Parts are those of `characters/townsperson`, plus `cane`, which stays on the ground. Give him `idle` from `scenario/people.ts`, and steam from `pipeSmoke` for the pipe.
 */
export interface OldManParams {
  height: number;
  /** Index into tokens.coats. */
  coat: number;
  /** Index into tokens.accents, for the scarf. */
  accent: number;
  hat: Elder['hat'];
  hair: Elder['hair'];
  beard: boolean;
  pipe: boolean;
  cane: boolean;
  /** Where the face points, -1..1. The pipe hangs on that side. */
  look: number;
  seed: number;
}
export const defaults: OldManParams = { height: 168, coat: 4, accent: 3, hat: 'fedora', hair: 'silver', beard: false, pipe: true, cane: true, look: 0.35, seed: 1 };

/** Where smoke leaves the pipe of a painted old man, in cm from his anchor (x right, y up), before the head turns. */
export function pipeSmoke(params: Partial<OldManParams> = {}): [number, number] {
  const p = { ...defaults, ...params }, B = builds.man, k = p.height / 170, [x, y] = pipeAt({ x: p.look * 0.8, y: B.eye, scale: B.head, look: p.look }).smoke;
  return [x * k, y * k];
}

export function oldManArt(t: StyleTokens) {
  const { townsperson } = townspersonArt(t);
  function oldMan(params: Partial<OldManParams> = {}): string {
    const p = { ...defaults, ...params };
    return townsperson({ height: p.height, coat: p.coat, accent: p.accent, hat: 'none', hair: 'short', hairTone: 'hair', hold: 'none', view: 'front', look: p.look, pose: 'stand', apron: false, seed: p.seed, elder: { hat: p.hat, hair: p.hair, beard: p.beard, pipe: p.pipe, cane: p.cane } });
  }
  return { oldMan };
}
