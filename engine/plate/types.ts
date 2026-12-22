/**
 * Painted scenes ("plates"): a finished painting, made by a person or an image model, animated in layers.
 * Plain data, like SceneConfig. Every position is in pixels of the painting: x to the right, y down from its top-left corner,
 * so coordinates can be read straight off the image.
 *
 * Back to front, a plate scene is usually:
 *   what is seen through a window (sky, far, mid, near strips that scroll at their own speed, snow)
 *   the glass (frost)
 *   the painting itself, with a hole where the window is
 *   light and air in the room (lamp beams, flames, steam, fairy lights)
 */
import type { Fx, Sound } from '../types.ts';
import type { FilterName } from '../../styles/filters/index.ts';

export type Point = [x: number, y: number];
export interface Rect { x: number; y: number; width: number; height: number }

/** Colors are hex, e.g. `#ffe9c8`. */
export type Hex = string;

/**
 * Cuts a hole into a painting that has none, e.g. its window, so what lies behind can move.
 * The hole is a convex polygon with rounded corners, or several (each pane of a window with glazing bars between them).
 * Inside it, `keep` rules keep what hangs in front of the glass.
 */
export interface Cut {
  /** Corners in order, clockwise or not; or a list of such polygons. */
  hole: Point[] | Point[][];
  /** Corner rounding in px. */
  radius?: number;
  /** Soft edge in px. */
  feather?: number;
  /**
   * Inside these rectangles, pixels that match stay painted:
   * `warm` keeps reds, oranges and yellows (fairy lights, curtains, lamp glare),
   * `dark` keeps what is darker or more colorful than snow and sky (a sprig, a cup),
   * `colorful` only what is warmer or greener than a blue-white view, so dark strokes painted in the view go (a sprig against snow),
   * `red` only strong reds and oranges, even in shadow (a sofa or curtain against a brown, lamplit town),
   * `all` everything (a curtain traced as a `poly`, when its colors are also in the window frame that must go).
   * A rule applies inside `rect`, or inside `poly` (any outline, in painting pixels).
   */
  keep?: { rect?: Rect; poly?: Point[]; where: 'warm' | 'dark' | 'colorful' | 'red' | 'all' }[];
}

/**
 * Small motions of a region of the painting, by bending the picture. Keep amounts to one or two pixels, except on a layer
 * cut out on its own (a tail), where nothing behind gets dragged along. Positions are in painting pixels on every layer.
 */
export interface Warp {
  /**
   * `lift` moves the region up and down (breathing), `sway` swings its lower part sideways (curtains), pinned at the top,
   * `rise` licks it upward in waves that climb and grow toward its top, pinned at the bottom (painted flames: amount can be larger here),
   * `wag` bends it like a tail: still at `pin`, moving more and more toward the far side of the ellipse, across the line from `pin` to `at`
   * (to the left of that line as seen walking from pin to at; for a tail pointing right, up).
   */
  kind: 'lift' | 'sway' | 'rise' | 'wag';
  /** Center and radii of the soft ellipse that moves. */
  at: Point;
  radius: Point;
  /** Pixels at the center. */
  amount: number;
  /** Whole cycles per loop. */
  cycles: number;
  /** 0..1, shifts the cycle. */
  offset?: number;
  /** `wag` only: the still end, e.g. the root of a tail. */
  pin?: Point;
  /**
   * Move only now and then: every `gap` seconds (a random wait between the two) a moment of `seconds` plays `cycles` motions out and
   * back (one-sided: up for lift, toward the left of pin→at for wag), at a random strength between `strength` and 1. Moments start after
   * `start` seconds and end before the loop does. `attack` (0..1, default 0.5) is the part of each motion spent going out: a gust of
   * wind lifts a curtain fast (0.2) and lets it settle slowly. Warps and pulses with the same moments move at the same moments.
   */
  moments?: Moments;
}

/** Now and then: every `gap` seconds (a random wait between the two) a moment of `seconds`, at a strength between `strength` and 1. */
export interface Moments { gap: [min: number, max: number]; seconds: [min: number, max: number]; seed: number; start?: number; strength?: number; attack?: number; /** Fixed start times in seconds, instead of random gaps. */ at?: number[] }

/** A soft-edged rectangle, in painting pixels: outside it the layer is see-through, fading over `feather` px. */
export interface Clip { rect: Rect; feather?: number }

/**
 * Opacity that breathes: down by `amount` (0..1) and back, `cycles` whole times per loop.
 * With `moments` it rests at full opacity and dips `cycles` times in each moment (a lamp flickering as a gust hits); a negative amount flares.
 */
export interface Pulse { amount: number; cycles: number; offset?: number; moments?: Moments }

/**
 * Drawings shown in turn. Drawing 0 is the layer's own `image`, then `images` in order.
 * `cycles`: the whole sequence, over and over, `cycles` times per loop (a fire).
 * `moments`: drawing 0 rests, and every `gap` seconds (a random wait between the two) one of `play` runs, picked at random:
 * a list of [drawing, seconds]. Moments start after `start` seconds and all end before the loop does, so it closes.
 * `at` puts them at fixed seconds instead (a gust of wind that curtains and lamps all feel at once); an entry [seconds, run]
 * plays that run of `play` there rather than one picked at random (the big gust at the times the lamps flicker, breezes between).
 * `rest`: between moments, these drawings in turn, the whole list `cycles` times per loop (a curtain swaying in a breeze).
 * `fade`: seconds each drawing dissolves into the next, for drawings that differ little (a sway); 0 cuts, as a fire wants.
 * `flow`: the drawings are steps of one motion (a curtain: still, breeze, gust, with in-betweens), with the optical flow between
 * each two neighbours in `file` (float16 dx, dy in layer px per `step`-px cell, `width` × `height` cells, one block per pair and
 * way: 0→1, 1→0, 1→2, ...). Both neighbours are bent to the moment between them every frame and one hands over to the other
 * halfway, blended over `blend` (default 0.1) either side, so the cloth moves continuously; keep the neighbours close, as a long
 * blend between different shapes shows a see-through ghost. `along`: how far the picture has moved by each drawing, so the motion
 * is paced by movement, not by drawing number. `play` entries are then [position, seconds]: move to that position (2.5 = halfway
 * from the third drawing to the fourth) over those seconds; give the turning points of each swing, it eases into and out of them.
 * Between moments it rests at 0.
 */
export type Sequence =
  | { images: string[]; cycles: number; fade?: number }
  | {
    images: string[];
    moments: { gap: [min: number, max: number]; play: [drawing: number, seconds: number][][]; seed: number; start?: number; at?: (number | [seconds: number, run: number])[] };
    rest?: { drawings: number[]; cycles: number };
    fade?: number;
    flow?: { file: string; width: number; height: number; step: number; along?: number[]; blend?: number };
  };

/** A layer that moves past the window. It must tile: its right edge continues into its left edge. */
export type StripSource =
  /** An image file, e.g. a generated panorama. `blend` px of its ends are cross-faded, so any image tiles. */
  | { image: string; blend?: number }
  /** Painted at load time, as a stand-in until an image exists. See engine/plate/paint.ts. */
  | { paint: 'sky' | 'far' | 'mid' | 'near'; seed: number; width: number };

export type PlateLayer =
  /**
   * The painting, or a painted overlay (e.g. a generated variant of it). `at` is where its top-left corner lies; default 0,0.
   * `clip` keeps only a soft-edged rectangle of it, `opacity` and `pulse` fade it, `blend: 'screen'` only brightens what lies below:
   * a variant with the lamp brighter, clipped to the lamp and pulsing, makes the lamp glow from inside the painting.
   * `sequence` turns it into the drawings of a hand-drawn animation (fire, a candle): `image`, then each of `images`, shown in turn,
   * the whole sequence `cycles` times per loop, so each drawing holds loopSeconds / (cycles × drawings) seconds.
   * With `moments` instead of `cycles`, `image` is the drawing at rest and the others play only now and then (a blink, a tail flick).
   */
  | { id: string; kind: 'image'; image: string; at?: Point; cut?: Cut; warps?: Warp[]; clip?: Clip; opacity?: number; pulse?: Pulse; blend?: 'normal' | 'screen'; sequence?: Sequence; prompt?: string }
  /**
   * Fills `rect` with a strip that scrolls `cycles` times per loop: positive to the right, negative to the left, 0 stands still.
   * Things move faster the nearer they are. `bob` shakes it a little up and down, as a carriage does on its rails.
   * The strip's height fills the rect; its width follows from its aspect.
   */
  | { id: string; kind: 'strip'; rect: Rect; source: StripSource; cycles: number; bob?: { amount: number; cycles: number }; prompt?: string }
  | { id: string; kind: 'fx'; fx: PlateFx[] };

type Plain<T> = T extends unknown ? Omit<T, 'layer' | 'color'> & { color?: Hex } : never;

/** The engine's own effects (steam, light, dust, snow, gradient, vignette...), with x and y in painting pixels, and the plate effects. */
export type PlateFx =
  | Plain<Fx>
  /** Fairy lights or other bulbs that are painted already: a soft halo over each, breathing out of step. */
  | { type: 'bulbs'; points: Point[]; radius: number; color?: Hex; opacity?: number; amount: number; cycles: number; seed: number }
  /** A beam of light from a lamp: a soft cone from `from` to `to`, with motes drifting in it. */
  | { type: 'beam'; from: Point; to: Point; width: [start: number, end: number]; color?: Hex; opacity?: number; motes: number; seed: number }
  /** Steam over a hot drink: soft wisps that curl wider as they rise, puffs drifting up them. `at` is the middle of the drink's surface. */
  | { type: 'vapor'; at: Point; width: number; height: number; cycles: number; color?: Hex; opacity?: number; seed: number; /** `wisps` (default): three swaying strands. `curl`: one body of steam that thins into drifting filaments and never crosses itself like a braid. */ look?: 'wisps' | 'curl'; /** px the top is blown sideways (smoke in a wind), + right. */ lean?: number; /** In each moment the top is blown `lean` px further, eased in and out (a gust through the room). */ gust?: { lean: number; moments: Moments } }
  /**
   * Raindrops landing on wet ground: a ring that opens and fades, and a few beads thrown up. `area` is the ground (any outline),
   * `size` a splash's half-width at its far and near end, `cycles` about how often each spot is hit per loop.
   */
  | { type: 'splashes'; area: Point[]; count: number; size: [far: number, near: number]; cycles: number; color?: Hex; opacity?: number; seed: number }
  /** Frost growing in from the edges of a pane. Same corners as a cut hole. */
  | { type: 'frost'; hole: Point[]; radius?: number; depth: number; color?: Hex; opacity?: number; seed: number }
  /** Snow seen from a moving carriage: it falls and is swept sideways `drift` times across `rect` per loop. */
  | { type: 'drift'; rect: Rect; count: number; radius: [number, number]; fall: number; drift: number; color?: Hex; opacity?: number; seed: number };

export interface PlateScene {
  kind: 'plate';
  name: string;
  title?: string;
  idea?: string;
  type: 'interior' | 'exterior';
  loopSeconds: number;
  /** Output size of the video. */
  size: { width: number; height: number };
  /** The part of the painting in view, in its pixels. Its shape must match `size`. */
  frame: Rect;
  filter?: FilterName;
  /** The background sounds, mixed; nothing else is heard. Default: a quiet draught or wind. */
  sound?: Sound[];
  /** Back to front. */
  layers: PlateLayer[];
}
