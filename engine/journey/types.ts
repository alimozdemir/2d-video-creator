/**
 * A journey: one long train ride that never repeats, seen from inside a carriage. Plain data (journeys/<name>/journey.json).
 * Unlike a scene or a plate it is no loop: `seconds` is the whole length, and every picture is a pure function of the time in it.
 * See docs/JOURNEYS.md.
 */
import type { FilterName } from '../../styles/filters/index.ts';

/** A place on the line: 3 is the fourth stop, 3.25 a quarter of the way (in metres) from there to the next one. */
export type Place = number;
export type Rgb = [number, number, number];

export interface Stop {
  /** What the sign on the platform says. */
  name: string;
  /** Times of the real timetable, "HH:MM". The first stop has no arrival, the last no departure. */
  arrive?: string;
  depart?: string;
  /** Seconds the train stands here in the video. */
  stand: number;
  /** The station building (a sprite), and how far behind the platform it stands, m. */
  station?: string;
  stationAt?: number;
  /** 0 a lonely halt .. 1 a city: how much town lies around it. */
  town: number;
  /** Inside a rock tunnel (Arlanda C). */
  underground?: boolean;
  /** People on the platform who do not use our door. */
  others?: number;
  /** Seen from outside: the camera while the train stands; it glides from one place along the train to the other. */
  camera?: { far: number; eye: number; horizon: number; from: number; to: number };
  /** Seen from the air: where the camera goes while the train stands. */
  flight?: { from: FlightKey; to: FlightKey };
  /** A train that passes or waits behind the platform while we stand. */
  train?: { sprite: string; from: number; speed: number };
}

/** The land at a place; between two entries everything changes gradually. */
export interface Land {
  at: Place;
  /** 0 open country .. 1 unbroken forest. */
  forest: number;
  /** Usual distance from the track to the edge of the forest, m. */
  edge: number;
  /** How often each kind of tree is picked. */
  trees: Partial<Record<'spruce' | 'taiga' | 'pine' | 'birch', number>>;
  /** Height of a grown tree here, m. */
  tall: number;
  /** Houses per km. */
  houses: number;
  /** Which hills stand on the horizon, and how high, 0..1. */
  hills: Partial<Record<'hill-a' | 'hill-b' | 'hill-c', number>>;
  height: number;
  /** Small things by the track, per 100 m. */
  shrubs: number;
}

/** What the sky does; between two entries everything changes gradually. */
export interface Sky {
  at: Place;
  /** 0 clear .. 1 overcast. */
  clouds: number;
  /** 0 none .. 1 thick snowfall. */
  snow: number;
  /** How far one sees, m. */
  sight: number;
  /** 0..1. */
  aurora: number;
  /** 0 deep night .. 1 the blue light before a polar-night morning. */
  dawn: number;
}

export interface Water { at: Place; /** Length along the track, and where it begins and ends, m from the track. */ length: number; near: number; far: number; frozen: boolean; /** The track runs on a bridge this high, m. */ bridge?: number; /** Seen from the air: which side of the line it lies on; 1 (left) is usual. */ side?: 1 | -1 }
export interface Landmark { at: Place; sprite: string; /** Distance from the track, m. */ z: number; /** Height in m, else its painted size. */ height?: number; flip?: boolean; /** m along the track from `at`. */ shift?: number; /** Lets the forest stand back round it, m. */ clear?: number; lift?: number }
export interface Crossing { at: Place; car?: boolean }
export interface Train { at: Place; sprite: string; /** Its speed, m/s; negative comes towards us. */ speed: number; z: number }

/** Someone who gets on at one stop and off at another. Stops by index in `stops`. */
export interface Trip { who: string; on: number; off: number; /** 0..3, a chair at the window; without one they walk on into the next carriage. */ seat?: number; /** They come from and leave to this side of the platform: -1 left, 1 right. */ from?: number; to?: number; /** Seen from outside: which carriage behind the engine, and which window. */ coach?: number; window?: number }

/** Where the camera beside the train is; between two entries it glides. */
export interface CameraKey { at: Place; /** m from the rails, m above them, the row of the picture where the horizon lies, m the middle of the picture is ahead of the first carriages' joint. */ far: number; eye: number; horizon: number; lead: number }

/** Where the camera that flies round the train is, and what it looks at: m ahead of the engine's nose, m to the left of the line, m above the rails; f is how long its lens is, px (1300 unless said). */
export interface FlightKey { at: Place; X: number; Y: number; up: number; toX: number; toY: number; toUp: number; f?: number }

/** What the time of year does to the land seen from outside; between two entries everything changes gradually along the line. Without it, it is winter everywhere. */
export interface Season {
  at: Place;
  /** How much of the ground lies under snow, 0..1. */
  cover: number;
  /** The same for the mountains: from the foot up to the line where the snow begins, 1 covers them whole. */
  tops: number;
  /** How many of their leaves the birches carry, 0..1, and which: 0 spring green .. 0.5 gold .. 1 red. */
  leaf: number;
  hue: number;
  /** Rain, leaves in the wind, mist over the meadows: 0..1. */
  rain: number;
  falling: number;
  mist: number;
  /** Snow that has settled on the train, 0..1. */
  load: number;
  /** Grass and moor in white light. */
  grass: Rgb;
  /** How far the light is that of the sun and not that of the night, 0..1, and its colours. */
  day: number;
  low: Rgb;
  high: Rgb;
  light: Rgb;
  /** The sun's height above the horizon of the picture, px, and its place in it. */
  sun: number;
  sunX: number;
}

export interface Person { /** m. */ height: number; /** Leg sprite and its trouser and boot tint. */ leg: number; trousers: Rgb; boot: Rgb }

/** How bright the lamps are, by clock-independent place on the line. */
export interface Lamps { at: Place; table: number; wall: number; candle: number }

/** What lives beside the line, each once ('flight' in fine detail only): a lone house with smoke over its chimney, `greets` with somebody who holds a lantern up to the train, or a herd of reindeer. `Y`: m from the rails. */
export interface Life { at: Place; kind: 'home' | 'herd'; Y: number; /** Which house, `home-…` in `~bodies`. */ house?: number; greets?: boolean; /** How many reindeer. */ many?: number }
/** What can be seen in the windows. `coach` and `window` as in a trip; `from` and `to` are places on the line. */
export type Story =
  | { kind: 'child'; coach: number; window: number; /** When the child is up and at the glass, and the lamp in the cabin burns. */ awake: [Place, Place][] }
  | { kind: 'reader'; coach: number; window: number }
  | { kind: 'diners'; coach: number; /** m along the inside of the carriage where the table stands. */ table: number; to: Place }
  /** The conductor goes through the seats between the stops. By night they stop at nobody. */
  | { kind: 'rounds'; night: [Place, Place] }
  /** People come to the free windows of the seats and look out. */
  | { kind: 'gather'; from: Place; to: Place };
/** The line crosses the Arctic Circle: a sign on the camera's side, and a row of snow lanterns out into the land. */
export interface ArcticCircle { at: Place; /** Where the sign stands, m beside the rails (negative: on the camera's side). */ sign: number; /** How far the row of lanterns reaches, m. */ row: number; /** What the card says. */ card: [string, string] }
/** What is written when the video is uploaded: `description.txt` begins with it. */
export interface Upload { title: string; lines: string[]; tags: string[]; /** Chapters between the stops. */ chapters: { at: Place; name: string }[]; note: string }

export interface JourneyScene {
  kind: 'journey';
  name: string;
  title: string;
  idea: string;
  type: 'interior' | 'exterior';
  /** 'outside': the camera runs along beside the train (engine/outside), and every picture is an SVG. */
  view?: 'outside' | 'flight';
  /** 'flight': the camera flies round the train through a land with depth (engine/flight), made of the same drawings. */
  flight?: FlightKey[];
  /** 'outside', and 'flight' too: then the camera does not fly but runs along beside the train as in 'outside'. */
  camera?: CameraKey[];
  /** Another ride whose drawings (svg/, art/) serve here too, and those of the ride it borrows from; its own come first. */
  base?: string;
  /** 'fine': mountains cut by water, and houses, bridges and the train as solid bodies (engine/flight/fine). */
  detail?: 'fine';
  seasons?: Season[];
  /** The carriages behind the engine, by the names of their drawings. */
  consist?: string[];
  /** The whole length of the video, s. */
  seconds: number;
  size: { width: number; height: number };
  seed: number;
  source: string;
  filter?: FilterName;
  /** m/s between the stops: usual speed, by place. */
  speed: { at: Place; value: number }[];
  /** Seconds to get up to speed, and to brake. */
  start: number;
  brake: number;
  stops: Stop[];
  land: Land[];
  sky: Sky[];
  lamps: Lamps[];
  water: Water[];
  landmarks: Landmark[];
  crossings: Crossing[];
  trains: Train[];
  trips: Trip[];
  /** How many snowflakes hang in the air round the camera in the thickest snow ('flight' only); 9000 if not given, and larger ones if given. */
  flakes?: number;
  life?: Life[];
  stories?: Story[];
  circle?: ArcticCircle;
  /** Small cards at the top left: the name of each stop and the time of day. */
  cards?: boolean;
  upload?: Upload;
  /** The moment on the thumbnail. */
  thumbnail?: { stop?: number; at?: Place; offset?: number };
  /** The clips `npm run journey -- samples` makes: from a stop's arrival or a place, `offset` seconds later, and how long. */
  samples: Record<string, { stop?: number; at?: Place; offset?: number; seconds: number }>;
}
