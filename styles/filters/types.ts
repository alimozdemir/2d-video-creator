/**
 * A filter dresses a style in the colors and the picture quality of an era or a mood.
 * It never touches sizes, positions or motion, so it fits every asset and every scene.
 */
import type { MaterialName, StyleTokens, Tone } from '../schema.ts';
import { hexToOklab, oklabToHex } from '../oklch.ts';

type Seven<T> = readonly [T, T, T, T, T, T, T];
type Six<T> = readonly [T, T, T, T, T, T];

/** How every color is moved, so that new assets and materials are covered without extra work. */
export interface Shift {
  /** Multiplies color strength. 0 is gray. */
  chroma: number;
  /** Lightness (0..1) of the darkest and the brightest color. Raised darks look faded, lowered brights look dim. */
  range: [dark: number, bright: number];
  /** Pulls every color toward this pair, dark colors toward the first. 0 leaves the hues alone, 1 replaces them. */
  toward?: { dark: string; bright: string; amount: number };
}

/** The last step over the finished picture. Sizes are in pixels of a 1080p frame. Anything left out is off. */
export interface Finish {
  /** Film grain that changes `fps` times a second. Keep it low: it costs video bitrate and tires the eyes. */
  grain?: { amount: number; size: number; fps: number };
  /** Paper fibers and blotches that never move. */
  paper?: number;
  /** Printed dots in the mid tones. */
  halftone?: { amount: number; size: number };
  /** Dark lines of a tube television. */
  scanlines?: { amount: number; size: number };
  /** Sideways smear of the colors, as on video tape. */
  bleed?: number;
  /** Printing plates that do not quite meet. */
  misprint?: number;
  /** Glow around lights. `warmth` tints it, as on film. */
  bloom?: { amount: number; warmth: number };
  /** Softens the whole picture. */
  soft?: number;
  /** Darkens the corners. */
  vignette?: number;
  /** Multiplies color strength of the whole picture, lights included. */
  saturation?: number;
  contrast?: number;
  /** Colors that black and white turn into. */
  black?: string;
  white?: string;
}

export interface Filter {
  label: string;
  /** One sentence for people who choose, and for the LLM. */
  about: string;
  /** Left out: the style's own colors. */
  shift?: Shift;
  /** Colors chosen by hand. They win over `shift`. */
  colors?: {
    material?: Partial<Record<MaterialName, Tone>>;
    /** Red, orange, green, cream, rose, mustard, slate: keep the order readable, scenarios ask for them by name. */
    facades?: Seven<Tone>;
    /** Red, blue, yellow, green, purple, beige. */
    coats?: Six<Tone>;
    /** Red, yellow, green, blue, purple, cream. */
    accents?: Six<string>;
    color?: Partial<StyleTokens['color']>;
  };
  stroke?: Partial<StyleTokens['stroke']>;
  shading?: Partial<StyleTokens['shading']>;
  finish?: Finish;
}

/** A tone from its middle color. Shadows lean a little toward blue, as in the 2d style. */
export function tone(base: string): Tone {
  const [L, a, b] = hexToOklab(base);
  return { light: oklabToHex(Math.min(0.97, L + 0.07), a * 1.02, b * 1.04), base, shade: oklabToHex(L * 0.84 - 0.012, a * 0.95, b * 0.88 - 0.006) };
}
export const seven = (...c: Seven<string>) => c.map(tone) as unknown as Seven<Tone>;
export const six = (...c: Six<string>) => c.map(tone) as unknown as Six<Tone>;

function shifted(hex: string, s: Shift): string {
  const [L0, a, b] = hexToOklab(hex), L = s.range[0] + (s.range[1] - s.range[0]) * L0, k = s.toward?.amount ?? 0;
  if (!s.toward) return oklabToHex(L, a * s.chroma, b * s.chroma);
  const [, da, db] = hexToOklab(s.toward.dark), [, ba, bb] = hexToOklab(s.toward.bright);
  return oklabToHex(L, (a * s.chroma) * (1 - k) + (da + (ba - da) * L0) * k, (b * s.chroma) * (1 - k) + (db + (bb - db) * L0) * k);
}

const everyColor = <T>(value: T, change: (hex: string) => string): T =>
  typeof value === 'string' ? (value.startsWith('#') ? change(value) as T : value)
    : Array.isArray(value) ? value.map((v) => everyColor(v, change)) as T
      : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, everyColor(v, change)])) as T : value;

/** The style's tokens, dressed in a filter. */
export function dress(tokens: StyleTokens, filter: Filter): StyleTokens {
  const t = filter.shift ? everyColor(tokens, (hex) => shifted(hex, filter.shift!)) : tokens, c = filter.colors ?? {};
  return {
    ...t,
    material: { ...t.material, ...c.material }, facades: c.facades ?? t.facades, coats: c.coats ?? t.coats, accents: c.accents ?? t.accents, color: { ...t.color, ...c.color },
    stroke: { ...t.stroke, ...filter.stroke }, shading: { ...t.shading, ...filter.shading },
  };
}
