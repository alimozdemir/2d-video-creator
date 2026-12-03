/**
 * Every style implements this exact shape. Assets only refer to roles
 * (`t.material.wood.base`), never to colors, which is what makes a scene
 * able to swap styles.
 */
import type { PeopleName } from './people.ts';
import type { ThemeName } from './themes.ts';

/** The colors of a style, without its rules for strokes and shading. */
export type Palette = Pick<StyleTokens, 'material' | 'facades' | 'coats' | 'accents' | 'color'>;

/** Light comes from the upper left in every style. */
export interface Tone {
  /** Faces turned to the light. */
  light: string;
  base: string;
  /** Faces turned away, undersides, contact shadows. */
  shade: string;
}

export type MaterialName =
  | 'wall' | 'panel' | 'floor'
  | 'wood' | 'woodDark'
  | 'fabricA' | 'fabricB'
  | 'metal' | 'ceramic' | 'paper'
  | 'leaf' | 'pot'
  | 'skin' | 'hair' | 'clothTop' | 'clothBottom'
  | 'building'
  | 'snow' | 'stone' | 'cobble' | 'roof' | 'iron'
  | 'fir' | 'falu' | 'straw'
  | 'ice' | 'bark' | 'granite' | 'skate';

export interface StyleTokens {
  name: '2d' | 'mat' | 'mono';
  /** What things look like, see themes.ts. The token files say `pastel`; drawings ask this to choose their shapes. */
  theme: ThemeName;
  /** How people are drawn, see people.ts. The token files hold the style's own choice. */
  people: PeopleName;

  material: Record<MaterialName, Tone>;

  /** Plastered house fronts: red, orange, green, cream, rose, mustard, slate. */
  facades: readonly [Tone, Tone, Tone, Tone, Tone, Tone, Tone];

  /** Outerwear for crowds. */
  coats: readonly [Tone, Tone, Tone, Tone, Tone, Tone];

  /** Book spines and other small color accents. */
  accents: readonly [string, string, string, string, string, string];

  /** Single-purpose colors, including the ones /fx reads. */
  color: {
    ink: string;
    skyTop: string;
    skyBottom: string;
    glass: string;
    windowLit: string;
    bulb: string;
    glow: string;
    rain: string;
    steam: string;
    fog: string;
    dust: string;
  };

  /** Widths in cm. `outline: 0` means the style draws no outlines. */
  stroke: {
    outline: number;
    detail: number;
    cap: 'round' | 'butt';
    join: 'round' | 'miter';
  };

  shading: {
    /** flat: base + one hard shade shape. gradient: light→base→shade. hatch: flat fill + hatch lines. */
    mode: 'flat' | 'gradient' | 'hatch';
    /** The only opacities an asset may use. */
    opacity: { faint: number; shadow: number; glass: number; glow: number };
    /** Hatch line spacing in cm, 0 when unused. */
    hatchGap: number;
  };

  /**
   * Drawing proportions inside an asset's fixed bounding box.
   * Outer sizes are shared by all styles and live in the asset contract.
   */
  proportions: {
    /** Corner radius in cm for small / medium / large forms. */
    radius: { s: number; m: number; l: number };
    /** Head height as a share of standing body height. */
    headRatio: number;
    /** Arm and leg thickness in cm. */
    limb: number;
    /** Multiplier on thin parts such as chair legs and lamp poles. */
    chunk: number;
  };
}
