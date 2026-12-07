/**
 * How things are rendered: drawn from the SVG as always, or painted over by an image model.
 * Independent of theme (shapes and clothes), filter (colors and film) and people.
 * See docs/ART.md.
 */
import type { ThemeName } from './themes.ts';

export const artNames = ['drawn', 'anime', 'cartoon'] as const;
export type ArtName = (typeof artNames)[number];

export const artStyles: Record<ArtName, { label: string; about: string; prompt: string }> = {
  drawn: { label: 'Drawn', about: 'The SVG drawings as they are.', prompt: '' },
  anime: {
    label: 'Anime (painted)',
    about: 'Buildings repainted by Flux as hand-painted anime film backgrounds. Everything else stays drawn.',
    prompt: 'Repaint it as a hand-painted background from a classic Japanese animated feature film: clean poster-color (gouache) painting with soft, smooth color washes and gentle gradients, '
      + 'a few loose brush marks on plaster, stone and snow, slightly rounded hand-drawn edges, soft cel-style shadows, luminous warm lamplight glowing in the lit windows against a calm blue winter night. '
      + 'Clean and airy, not gritty: no grain, no grime, no noise, no cracks.',
  },
  cartoon: {
    label: '1940s cartoon',
    about: 'Buildings redrawn by Flux as a frame of a 1940s hand-drawn cartoon: ink outlines, flat cel colors. Everything else stays drawn.',
    prompt: 'Redraw it as a background from a 1940s hand-drawn animated cartoon series: confident black ink outlines of even weight around every shape, '
      + 'flat solid fills of color like painted animation cels, shadows as one flat darker shape with a hard edge, simple stylized shapes, slightly wobbly hand-inked lines, '
      + 'a limited, slightly faded vintage palette. It must look like a frame from an old 2D animated film. '
      + 'Not realistic, and not a painting: no oil paint, no watercolor, no gouache texture, no brush strokes, no gradients, no grain, no photographic light.',
  },
};

/**
 * Assets that can be painted. `vector` parts stay drawn: they move (clock hands, a seller's head) or they are light
 * that the scene adds on top (window glow). They are left out of the picture the model repaints.
 * `apart` parts never lie over the rest, so a placement that hides one can use the painting of the whole.
 * `free` lets the model redraw the details: it replaces "keep every detail" in the prompt with what must stay.
 */
export const paintable: Record<string, { what: string; vector: string[]; apart?: string[]; free?: string }> = {
  'architecture/gable-house': { what: 'a narrow old plastered town house with a decorated gable, seen from the front', vector: ['lights', 'sideLights'], apart: ['side'] },
  'architecture/city-facade': { what: 'a city apartment building facade', vector: ['lights'] },
  'architecture/church-tower': { what: 'an old church tower with a clock and a spire', vector: ['hourHand', 'minuteHand'] },
  'architecture/rooftops': { what: 'a distant row of snowy old-town rooftops with two slim spires', vector: [] },
  'architecture/rink-hut': { what: 'a small wooden kiosk hut with a sign', vector: ['lights', 'head'] },
  // ground
  'architecture/cobble-square': { what: 'a snowy cobblestone town square seen from slightly above', vector: [] },
  'architecture/plaza': { what: 'a snowy paved city plaza seen from slightly above', vector: [] },
  'architecture/street': { what: 'a snowy cobbled street running away into the distance', vector: [] },
  'architecture/ice-rink': { what: 'a round outdoor ice rink seen from slightly above', vector: [] },
  'architecture/rink-rail': { what: 'the wooden railing around an ice rink, hung with garlands', vector: ['lights'] },
  'architecture/round-podium': { what: 'a low round stepped podium', vector: ['lights'] },
  // things in the square; what glows, twinkles or steams stays drawn
  'furniture/market-stall': {
    what: 'a wooden Christmas market stall with a sign board and goods on its shelves', vector: ['lights', 'steam', 'glow'],
    free: 'Keep its outline, size and position, and the big parts where they are: the roof, the sign board, the posts, the shelves and the counter. '
      + 'Redraw everything on them freely as simple cartoon shapes: the goods, jars, bottles and hanging things need not match the drawing one by one. Leave the sign board blank, with no letters or words.',
  },
  'furniture/park-bench': { what: 'a park bench', vector: [] },
  'nature/christmas-tree': { what: 'a decorated Christmas tree with baubles and snow', vector: ['lights', 'star'] },
  'nature/light-tree': { what: 'a bare winter tree wrapped in fairy lights', vector: ['lights'] },
  'props/barrel-table': { what: 'a barrel used as a standing table', vector: [] },
  'props/gate-sign': { what: 'a wooden sign on posts', vector: ['lights'] },
  'props/globe-lamp': { what: 'an old street lamp post with a round glass globe', vector: ['lights'] },
  'props/julbock': { what: 'a Swedish straw Christmas goat tied with red ribbons', vector: [] },
  'props/kick-sled': { what: 'a wooden Scandinavian kick sled', vector: [] },
  'props/snowman': { what: 'a snowman with a hat and scarf', vector: [] },
  'props/stone-well': { what: 'an old stone well with snow on top', vector: [] },
  'props/street-lamp': { what: 'an old cast-iron street lamp post with a lantern', vector: ['lights'] },
  'props/string-lights': { what: 'a wire of hanging fairy lights', vector: ['lights'] },
  'props/tree-rack': { what: 'a wooden rack of Christmas trees for sale', vector: [] },
};

/** Backdrop behind the drawing the model repaints, as RGB. Blue, since some facades are green. */
export const BACKDROP: [number, number, number] = [0, 32, 255];

/** What a painting is made from. Two placements with the same of these share one painting. */
export interface PaintSpec { art: ArtName; asset: string; params: Record<string, unknown>; theme: ThemeName; omit: string[] }

const stable = (v: unknown): string => Array.isArray(v) ? `[${v.map(stable).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`).join(',')}}`
  : JSON.stringify(v);

/** FNV-1a, 32 bit, as 8 hex digits. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** File name of a painting, in assets/painted/<art>/. */
export function paintingFile({ asset, params, theme, omit }: PaintSpec): string {
  return `${asset.replace('/', '-')}-${hash(stable({ params, theme, omit: [...omit].sort() }))}`;
}
