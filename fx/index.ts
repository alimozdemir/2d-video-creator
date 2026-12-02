import type { Fx } from '../engine/types.ts';
import type { StyleTokens } from '../styles/schema.ts';
import { dust } from './dust.ts';
import { fog } from './fog.ts';
import { glassDrops } from './glass-drops.ts';
import { grade, light, vignette } from './light.ts';
import { gradient } from './gradient.ts';
import { rain } from './rain.ts';
import type { FxInstance } from './shared.ts';
import { snow, stars } from './snow.ts';
import { steam } from './steam.ts';

export type { FxInstance } from './shared.ts';

const makers = { rain, glassDrops, steam, dust, fog, light, grade, vignette, gradient, snow, stars };

export function createFx(fx: Fx, tokens: StyleTokens): FxInstance {
  const make = makers[fx.type] as ((fx: Fx, tokens: StyleTokens) => FxInstance) | undefined;
  if (!make) throw new Error(`Unknown effect "${fx.type}"`);
  return make(fx, tokens);
}
