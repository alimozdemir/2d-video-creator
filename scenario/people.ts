/** Turns described people into asset params, figure looks and small motions. */
import type { FigureLook } from '../engine/figure-types.ts';
import type { Motion } from '../engine/types.ts';
import { accents, coats, type Look } from './schema.ts';

const tones = { dark: 'hair', blond: 'straw', auburn: 'wood' } as const;
/** Heights vary a little, but always the same for the same seed. */
export const heightOf = (look: Look, seed: number) => (look.age === 'child' ? 104 + (seed * 7) % 17 : 162 + (seed * 11) % 20);
const beard = (look: Look) => look.beard && look.age === 'adult' && look.hair === 'short';

export const standing = (look: Look, seed: number, more: Record<string, unknown> = {}) => ({
  // the asset draws a beard for short hair when its seed divides by 3
  seed: beard(look) ? seed * 3 : seed * 3 + 1,
  height: heightOf(look, seed), coat: coats.indexOf(look.coat), accent: accents.indexOf(look.accent), hat: look.hat, hair: look.hair, hairTone: tones[look.hairColor], ...more,
});
export const walking = (look: Look & { carries: string }, seed: number) => ({
  height: heightOf(look, seed), coat: coats.indexOf(look.coat), accent: accents.indexOf(look.accent), hat: look.hat === 'none' ? 'beanie' : look.hat, hair: look.hair, hairTone: tones[look.hairColor],
  beard: beard(look), length: (seed % 5) / 4, hold: { nothing: 'none', bag: 'bag', present: 'gift', lantern: 'lantern' }[look.carries],
});
export const skating = (look: Look, seed: number): FigureLook => ({
  height: heightOf(look, seed), coat: coats.indexOf(look.coat), accent: accents.indexOf(look.accent), hair: look.hair, hairTone: tones[look.hairColor],
  hat: look.age === 'child' ? 'helmet' : look.hat === 'bobble' ? 'bobble' : look.hat === 'none' ? 'none' : 'beanie',
  skirt: look.age === 'adult' && look.hair !== 'short' && seed % 2 === 0, darkSkates: look.hair === 'short',
});

/** Quiet life for someone who stands: breathing, shifting weight, a look to the side that rests there. */
export function idle(seed: number): Motion[] {
  const at = [(seed * 7) % 17, 20 + (seed * 11) % 15, 41 + (seed * 5) % 12], side = seed % 2 ? 1 : -1;
  return [
    { part: 'torso', kind: 'breathe', amount: 0.012, cycles: 14 + (seed % 4), phase: (seed % 7) / 7 },
    { part: 'torso', kind: 'sway', degrees: 0.6, cycles: 3 + (seed % 3), phase: (seed % 11) / 11 },
    { part: 'head', kind: 'gesture', degrees: 5 * side, at: [at[0], at[2]], duration: 4.5, hold: 0.6 },
    { part: 'head', kind: 'gesture', degrees: -4 * side, at: [at[1]], duration: 5.5, hold: 0.7 },
  ];
}
export const wave = (k: number, at: number[]): Motion[] => [
  { part: 'armR', kind: 'reach', elbow: [41 * k, 115 * k], wrist: [46 * k, 136 * k], at, duration: 3.4, hold: 0.6, upright: false },
  { part: 'foreR', kind: 'swing', degrees: 16, cycles: 84, at, duration: 3.4 },
];
export const sip = (k: number, look: number, at: number[]): Motion[] => [
  { part: 'armR', kind: 'reach', elbow: [33 * k, 110 * k], wrist: [(look * 5 + 5.5) * k, 123.5 * k], at, duration: 4, hold: 0.35, turn: 10 },
  { part: 'head', kind: 'gesture', degrees: look > 0 ? -2 : 2, at: at.map((s) => s + 0.5), duration: 3, hold: 0.3 },
];
