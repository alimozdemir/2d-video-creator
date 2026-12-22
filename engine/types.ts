/** Scene configs are plain data: everything here must survive JSON.stringify. */
import type { Figure, Rink } from './figure-types.ts';
import type { StyleName } from '../styles/active.ts';
import type { PeopleName } from '../styles/people.ts';
import type { ThemeName } from '../styles/themes.ts';
import type { FilterName } from '../styles/filters/index.ts';
import type { ArtName } from '../styles/art.ts';

/** Path to a color in the style's tokens, e.g. `color.rain` or `material.snow.light`. */
export type ColorRole = string;

/** Cycles are whole numbers per loop, so every motion ends where it began. */
export type Motion =
  /** Slow stretch upward from the part's pivot. */
  | { part: string; kind: 'breathe'; amount: number; cycles: number; phase?: number }
  /** Swing around the pivot, in degrees. */
  | { part: string; kind: 'sway'; degrees: number; cycles: number; phase?: number }
  /** Even pendulum swing. With `at` and `duration` it only happens then, easing in and out. */
  | { part: string; kind: 'swing'; degrees: number; cycles: number; phase?: number; at?: number[]; duration?: number }
  /**
   * Moves a jointed arm (`arm`, `fore`, `hand` + L or R) to a new pose at the given seconds and back.
   * elbow and wrist are points in asset units, y up, in the figure's resting pose. `turn` tilts the hand, which otherwise stays upright.
   */
  | { part: 'armL' | 'armR'; kind: 'reach'; elbow: [number, number] | string; wrist: [number, number] | string; at: number[]; duration: number; hold?: number; turn?: number; upright?: boolean }
  /** Fairy lights: brightness ripples across the part. `size` is the ripple width in cm. */
  | { part: string; kind: 'twinkle'; amount: number; cycles: number; size: number }
  /** Uneven brightness. Lights with the same `seed` flicker together. */
  | { part: string; kind: 'flicker'; seed: number; strength: number }
  /** Short movements at given seconds: rotate by `degrees`, stay for the share `hold` of the time (0..1), come back. */
  | { part: string; kind: 'gesture'; degrees: number; at: number[]; duration: number; hold?: number }
  /**
   * An animal that stands: its weight goes to the other legs and back, `amount` cm far, while every foot stays where it is.
   * With `steps` a foot comes up at the given seconds and is put down again. `part` is the chest, e.g. `horse-chest`.
   */
  | { part: string; kind: 'stand'; amount: number; cycles: number; phase?: number; steps?: { leg: 'hindL' | 'foreL' | 'hindR' | 'foreR'; at: number[]; duration: number; hold?: number; /** Only the heel comes up, as when a horse rests a hind leg. */ rest?: boolean }[] }
  /** For parts with a hinge: turn over at the given seconds. */
  | { part: string; kind: 'pageTurn'; at: number[]; duration: number };

export interface Placement {
  id?: string;
  /** `<category>/<file>` under assets/<style>/. */
  asset: string;
  params?: Record<string, unknown>;
  layer: string;
  /** World units (cm). y is up from the bottom of the frame, x is 0 in the middle. The asset stands on this point. */
  x: number;
  y: number;
  /** Order inside the layer: higher is nearer. Ties keep the order of the list. */
  z?: number;
  scale?: number;
  flip?: boolean;
  /** Blend toward a color, for silhouettes and distance. */
  tint?: { color: ColorRole; amount: number };
  motions?: Motion[];
  /** Draw only these parts, or leave these out. */
  show?: string[];
  hide?: string[];
  /** `boost` brightens what is behind, for relighting windows above a dusk tint. */
  blend?: 'normal' | 'screen' | 'boost';
  /** Multiplies the color, mostly useful with `boost`. */
  strength?: number;
  /** Half width in cm of a flat shadow on the ground. */
  shadow?: number;
  /** More shadows for things that are long or stand apart: [x in asset units, half width]. They travel along. */
  shadows?: [number, number][];
  /**
   * Crosses the frame: x runs from `x` to `x + distance`, `cycles` times per loop, and must start and end out of view.
   * With `gait` the figure walks: its legs are solved so that planted feet never slide. `cycles` are full strides per loop.
   * The figure must have the parts of `characters/walker` and face the way it goes.
   * With `paws` the animals in the drawing walk or trot, and wheels roll over the ground they cover. `cycles` are full strides per loop.
   */
  travel?: { distance: number; cycles: number; offset: number; gait?: { cycles: number; armDegrees: number; /** Hands that carry something and must hang straight. */ level?: ('handL' | 'handR')[]; /** An arm that hardly swings, because it holds a leash. */ calm?: 'armL' | 'armR' }; paws?: { cycles: number; pace: 'walk' | 'trot' } };
}

interface FxBase { id?: string; layer: string; z?: number; x: number; y: number; color?: ColorRole; opacity?: number }
/** x and y are the center of the area, except where noted. */
export type Fx =
  | (FxBase & { type: 'rain'; width: number; height: number; count: number; /** Falls per loop for the slowest streak. */ speed: number; slant: number; seed: number })
  | (FxBase & { type: 'glassDrops'; width: number; height: number; beads: number; runners: number; seed: number })
  /** x and y are the point the steam rises from. */
  | (FxBase & { type: 'steam'; width: number; height: number; cycles: number })
  | (FxBase & { type: 'dust'; width: number; height: number; count: number; seed: number })
  | (FxBase & { type: 'fog'; width: number; height: number; cycles: number })
  /** Soft pool of light, added to what is behind it. */
  | (FxBase & { type: 'light'; width: number; height: number; flicker?: { seed: number; strength: number } })
  /** Vertical blend of one color: [position from the top 0..1, opacity], two to four stops. */
  | (FxBase & { type: 'gradient'; width: number; height: number; stops: [number, number][]; blend?: 'normal' | 'screen' | 'multiply' })
  | (FxBase & { type: 'snow'; width: number; height: number; count: number; /** Flake radius in cm, smallest and largest. */ radius: [number, number]; /** Falls per loop for the slowest flake. */ speed: number; /** Sideways swing in cm. */ swing: number; seed: number })
  | (FxBase & { type: 'stars'; width: number; height: number; count: number; seed: number })
  /** Darkens toward a color away from the center. */
  | (FxBase & { type: 'grade'; width: number; height: number; radius: number })
  | (FxBase & { type: 'vignette'; width: number; height: number; radius: number });

export interface Layer {
  id: string;
  /** Depth in cm. 0 moves with the camera 1:1, negative is farther and moves less, positive is nearer and moves more. */
  z: number;
}

/** A sound a scene asks for by name, see audio/background.ts. */
export interface Sound {
  type: 'rain' | 'fire';
  /** 1 is as loud as a video of this sound alone, 0.5 half of that signal, 0.3 under a third. */
  level: number;
  /** -1 only left .. 1 only right. Default 0. */
  pan?: number;
}

export interface SceneConfig {
  name: string;
  style: StyleName;
  /** What people and things look like, see styles/themes.ts. Default pastel. */
  theme?: ThemeName;
  /** How people are drawn, see styles/people.ts. Default: the style's own, painted in 2d. */
  people?: PeopleName;
  /** Colors and picture quality, see styles/filters/. Default none. Any scene works in any theme with any filter. */
  filter?: FilterName;
  /** Drawn from the SVG (default), or painted over by an image model where a painting exists, see docs/ART.md. */
  art?: ArtName;
  type: 'interior' | 'exterior';
  loopSeconds: number;
  size: { width: number; height: number };
  camera: {
    /** Visible width in cm. The height follows from `size`. */
    width: number;
    /** Distance in cm at which parallax halves. Default 500; use more for wide outdoor scenes. */
    depth?: number;
    /** Sideways and vertical drift in cm, with whole cycles per loop. */
    drift: { x: number; y: number; cyclesX: number; cyclesY: number };
  };
  /** Back to front. */
  layers: Layer[];
  placements: Placement[];
  fx: Fx[];
  /** The background sounds, mixed; nothing else is heard. Default: the ambience made from what is in the scene. */
  sound?: Sound[];
  /** Round stage and the figures on it. */
  rink?: Rink;
  figures?: Figure[];
}
