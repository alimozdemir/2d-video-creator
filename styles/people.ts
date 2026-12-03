/** How people are drawn. Independent of theme (what they wear) and filter (colors and film). */
import type { StyleTokens } from './schema.ts';

export const peopleNames = ['painted', 'storybook'] as const;
export type PeopleName = (typeof peopleNames)[number];

export const peopleStyles: Record<PeopleName, { label: string; about: string }> = {
  painted: { label: 'Painted', about: 'Real proportions and faces, soft light and visible brush strokes, like a gouache painting.' },
  storybook: { label: 'Storybook', about: 'Simple toy-like figures with round heads and flat tones.' },
};

const known = new Map<StyleTokens, StyleTokens>();

/** The same tokens with the other kind of people. Always the same object, so drawings can be cached by it. */
export function withPeople(tokens: StyleTokens, name: PeopleName = tokens.people): StyleTokens {
  if (!peopleStyles[name]) throw new Error(`Unknown people "${name}". Choices: ${peopleNames.join(', ')}`);
  if (name === tokens.people) return tokens;
  if (!known.has(tokens)) known.set(tokens, { ...tokens, people: name });
  return known.get(tokens)!;
}
