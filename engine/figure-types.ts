/** Figures that turn all the way round. Plain data, like the rest of a scene. */
export interface FigureLook {
  height: number;
  /** Index into tokens.coats. */
  coat: number;
  /** Index into tokens.accents, for hat, scarf and mittens. */
  accent: number;
  hat: 'bobble' | 'beanie' | 'helmet' | 'none';
  hair: 'short' | 'long' | 'braid';
  hairTone: 'hair' | 'straw' | 'wood';
  /** Wider coat that flares over the hips. */
  skirt?: boolean;
  /** Dark hockey skates instead of white ones. */
  darkSkates?: boolean;
}

/** Holding hands with someone at the `side`, whose center is `gap` cm away. Both use the same hand `height`. */
export interface HandHold { side: 'left' | 'right'; gap: number; height: number }
export type Arms = 'swing' | 'back' | 'out';

export type FigureMove =
  /** Rounds at a fixed radius, counterclockwise seen from above. `strokes` are full left-right pushes per loop. */
  | { kind: 'lap'; radius: number; laps: number; start: number; strokes: number; arms: Arms; hold?: HandHold; /** Slow down and turn on the spot at these seconds. */ spins?: { at: number[]; duration: number; turns: number } }
  /**
   * The whole visit: from `from`, through the entry gate, `laps` + a bit round the ice, out of the exit gate, to `to`.
   * Starts `offset` seconds into the loop. Both ends must be hidden behind something.
   */
  | { kind: 'visit'; offset: number; laps: number; radius: number; arms: Arms; /** Distance to the right of the path, for people side by side. */ side?: number; hold?: HandHold }
  | { kind: 'sit'; x: number; depth: number; yaw: number; act: 'lace' | 'rest' };

export interface Figure { id?: string; look: FigureLook; move: FigureMove; seed: number }

/** The round stage the figures use. Depth is measured away from the viewer, from the center of the ice. */
export interface Rink {
  layer: string;
  /** Center of the ice in the frame, world cm. */
  x: number;
  y: number;
  radius: number;
  /** Outer edge of the deck. */
  edge: number;
  /** Height of the podium. */
  riser: number;
  tilt: number;
  /** Where people get on and off, in degrees: 0 is right, -90 toward the viewer. */
  entry: number;
  exit: number;
  /** Hidden places where visits begin and end, as [x, depth], then the way to the gate. */
  arrive: [number, number][];
  leave: [number, number][];
}
