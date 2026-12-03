/** All filters, in the order the tools show them. To add one: write the file, list it here. */
import type { StyleTokens } from '../schema.ts';
import { y1900 } from './1900s.ts';
import { y1940 } from './1940s.ts';
import { y1970 } from './1970s.ts';
import { y1980 } from './1980s.ts';
import { y1990 } from './1990s.ts';
import { y2000 } from './2000s.ts';
import { candlelight } from './candlelight.ts';
import { dress, type Filter } from './types.ts';
import { vintage } from './vintage.ts';

export const filterNames = ['none', 'vintage', '1900s', '1940s', '1970s', '1980s', '1990s', '2000s', 'candlelight'] as const;
export type FilterName = (typeof filterNames)[number];

export const filters: Record<FilterName, Filter> = {
  none: { label: 'No filter', about: 'The drawing as it is: warm, clean colors without any film effects.' },
  vintage, '1900s': y1900, '1940s': y1940, '1970s': y1970, '1980s': y1980, '1990s': y1990, '2000s': y2000, candlelight,
};

const dressed = new Map<StyleTokens, Map<string, StyleTokens>>();

/** A style's tokens in a filter. The same pair always returns the same object, so drawings can be cached by it. */
export function filtered(tokens: StyleTokens, name: FilterName = 'none'): StyleTokens {
  const filter = filters[name];
  if (!filter) throw new Error(`Unknown filter "${name}". Filters: ${filterNames.join(', ')}`);
  if (name === 'none') return tokens;
  if (!dressed.has(tokens)) dressed.set(tokens, new Map());
  const known = dressed.get(tokens)!;
  if (!known.has(name)) known.set(name, dress(tokens, filter));
  return known.get(name)!;
}
