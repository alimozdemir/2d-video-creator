import type { StyleTokens, Tone } from '../schema.ts';
import { oklchToHex } from '../oklch.ts';

/** The one hue of this style (OKLCH degrees). Changing it recolors everything. */
export const HUE = 225;

/** Thirteen shades, 0 = darkest. Chroma peaks mid-ramp so the ends stay clean. */
const LIGHTNESS = [0.16, 0.21, 0.26, 0.32, 0.38, 0.45, 0.52, 0.6, 0.68, 0.76, 0.84, 0.91, 0.97];

export function makeRamp(hue: number): string[] {
  return LIGHTNESS.map((l) => oklchToHex(l, 0.015 + 0.055 * Math.sin(Math.PI * l), hue));
}

export function makeTokens(hue: number): StyleTokens {
  const r = makeRamp(hue);
  const tone = (base: number): Tone => ({ light: r[base + 1], base: r[base], shade: r[base - 1] });
  return {
    name: 'mono',
    theme: 'pastel',
  people: 'storybook',
    material: {
      wall: tone(4),
      panel: tone(3),
      floor: tone(2),
      wood: tone(6),
      woodDark: tone(3),
      fabricA: tone(7),
      fabricB: tone(9),
      metal: tone(5),
      ceramic: tone(11),
      paper: tone(11),
      leaf: tone(6),
      pot: tone(8),
      skin: tone(10),
      hair: tone(2),
      clothTop: tone(8),
      clothBottom: tone(4),
      building: tone(2),
      snow: tone(11),
      stone: tone(8),
      cobble: tone(3),
      roof: tone(2),
      iron: tone(1),
      fir: tone(3),
      falu: tone(5),
      straw: tone(9),
      ice: tone(10),
      bark: tone(3),
      granite: tone(6),
      skate: tone(11),
    },
    facades: [tone(4), tone(6), tone(5), tone(8), tone(7), tone(6), tone(4)],
    coats: [tone(5), tone(3), tone(8), tone(6), tone(4), tone(9)],
    accents: [r[5], r[6], r[7], r[8], r[9], r[10]],
    color: {
      ink: r[0],
      skyTop: r[1],
      skyBottom: r[5],
      glass: r[8],
      windowLit: r[11],
      bulb: r[12],
      glow: r[11],
      rain: r[10],
      steam: r[12],
      fog: r[6],
      dust: r[11],
    },
    stroke: { outline: 0.8, detail: 0.5, cap: 'round', join: 'round' },
    shading: {
      mode: 'hatch',
      opacity: { faint: 0.12, shadow: 0.3, glass: 0.15, glow: 0.3 },
      hatchGap: 2.5,
    },
    proportions: {
      radius: { s: 0.8, m: 2.5, l: 7 },
      headRatio: 0.15,
      limb: 9,
      chunk: 1,
    },
  };
}

export const tokens = makeTokens(HUE);
