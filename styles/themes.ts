/**
 * A theme decides what things look like: clothes, hats, lamps, stalls, shop fronts, lights, and how round their shapes are.
 * It never changes sizes, anchors or the parts that move, so every scene works in every theme. Colors and film effects are
 * a separate choice, see filters/.
 */
import type { FilterName } from './filters/index.ts';
import { filtered } from './filters/index.ts';
import { withPeople, type PeopleName } from './people.ts';
import type { StyleTokens } from './schema.ts';

export const themeNames = ['pastel', '1900s', '1950s', '1990s'] as const;
export type ThemeName = (typeof themeNames)[number];

export interface Theme {
  label: string;
  /** One sentence for people who choose, and for the LLM. */
  about: string;
  /** A filter that suits it. Only a hint: theme and filter are chosen separately. */
  suits: FilterName;
  /** Multiplies every rounded corner. 0 is sharp. */
  corners: number;
  /** Turns the curves of buildings and objects into straight cuts. People are drawn by hand instead. */
  cut: boolean;
  /** Head size and limb thickness against the style's own. */
  head: number;
  limb: number;
}

export const themes: Record<ThemeName, Theme> = {
  pastel: { label: 'Pastel', about: 'Today, as in a picture book: round shapes, knitted hats with bobbles, duffle coats, warm fairy lights.', suits: 'none', corners: 1, cut: false, head: 1, limb: 1 },
  '1900s': { label: '1900s', about: 'Turn of the century: long skirts and frock coats, bowlers and wide-brimmed hats, gas lamps, candles on the tree, striped canvas stalls.', suits: '1900s', corners: 0.5, cut: false, head: 0.86, limb: 0.92 },
  '1950s': { label: '1950s vintage', about: 'Mid-century: swing coats and trench coats, fedoras and headscarves, sharp cut shapes, neon signs, cone lamps, big colored bulbs.', suits: 'vintage', corners: 0, cut: true, head: 0.88, limb: 0.94 },
  '1990s': { label: '1990s', about: 'Puffer jackets, baggy jeans and baseball caps, boxy shapes, tarpaulin stalls with plastic banners, sodium street lights, many-colored light chains.', suits: '1990s', corners: 0.3, cut: false, head: 0.96, limb: 1.14 },
};

const known = new Map<StyleTokens, Map<ThemeName, StyleTokens>>();

/** A style's tokens for a theme. The same pair always returns the same object, so drawings can be cached by it. */
export function inTheme(tokens: StyleTokens, name: ThemeName = 'pastel'): StyleTokens {
  const theme = themes[name];
  if (!theme) throw new Error(`Unknown theme "${name}". Themes: ${themeNames.join(', ')}`);
  if (name === 'pastel') return tokens;
  if (!known.has(tokens)) known.set(tokens, new Map());
  const made = known.get(tokens)!, p = tokens.proportions;
  if (!made.has(name)) made.set(name, { ...tokens, theme: name, proportions: { ...p, radius: { s: p.radius.s * theme.corners, m: p.radius.m * theme.corners, l: p.radius.l * theme.corners }, headRatio: p.headRatio * theme.head, limb: p.limb * theme.limb } });
  return made.get(name)!;
}

/** People, then shapes, then colors. */
export const dressed = (tokens: StyleTokens, theme?: ThemeName, filter?: FilterName, people?: PeopleName): StyleTokens => filtered(inTheme(withPeople(tokens, people), theme), filter);
