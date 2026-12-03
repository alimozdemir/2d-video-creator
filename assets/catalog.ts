/** Every asset that each active style must provide (see styles/active.ts), with the variations shown in the gallery and checked by the validator. */
export type Category = 'characters' | 'furniture' | 'props' | 'architecture' | 'nature';

export interface CatalogEntry {
  /** File name under assets/<style>/<category>/. The export is the camelCase form. */
  file: string;
  category: Category;
  /** The first variation is the default look. */
  variants: Record<string, unknown>[];
}

export const exportName = (file: string) => file.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());

export const catalog: CatalogEntry[] = [
  { file: 'townsperson', category: 'characters', variants: [
    {}, { coat: 1, accent: 0, hat: 'beanie', hair: 'short', hold: 'cup', seed: 3 }, { coat: 2, hat: 'fur', hair: 'braid', hairTone: 'straw', hold: 'gift' },
    { coat: 3, hat: 'hood', hold: 'lantern', pose: 'walk' }, { coat: 4, hat: 'none', view: 'back', hold: 'bag' }, { height: 108, coat: 0, accent: 3, hold: 'wave', hair: 'short' }, { coat: 5, apron: true, hairTone: 'wood' } ] },
  { file: 'walker', category: 'characters', variants: [{}, { coat: 1, accent: 0, hat: 'beanie', hair: 'short', beard: true, height: 180 }, { coat: 4, accent: 5, hat: 'hood', hold: 'gift' }, { coat: 3, accent: 0, hat: 'fur', hair: 'short', hold: 'bag', length: 1 }, { height: 108, coat: 0, accent: 1, hair: 'braid', hairTone: 'straw', hold: 'lantern' }] },
  { file: 'lucia', category: 'characters', variants: [{}, { role: 'lucia' }, { role: 'starboy', hairTone: 'hair' }] },
  { file: 'market-stall', category: 'furniture', variants: [
    {}, { goods: 'cookies', sign: 'PEPPARKAKOR', seed: 2 }, { goods: 'crafts', sign: 'HANTVERK', seed: 3 }, { goods: 'candles', sign: 'LJUS', seed: 4 }, { goods: 'sausage', sign: 'KORV', seed: 5 }, { goods: 'candy', sign: 'POLKAGRIS', seed: 6 } ] },
  { file: 'barrel-table', category: 'props', variants: [{}] },
  { file: 'julbock', category: 'props', variants: [{}, { height: 120 }] },
  { file: 'kick-sled', category: 'props', variants: [{}] },
  { file: 'snowman', category: 'props', variants: [{}] },
  { file: 'stone-well', category: 'props', variants: [{}] },
  { file: 'street-lamp', category: 'props', variants: [{}, { height: 300 }] },
  { file: 'string-lights', category: 'props', variants: [{}, { width: 400, sag: 40, stars: false }] },
  { file: 'tree-rack', category: 'props', variants: [{}, { width: 200, seed: 5 }] },
  { file: 'gable-house', category: 'architecture', variants: [
    {}, { gable: 'bell', facade: 1, seed: 2 }, { gable: 'triangle', facade: 5, quoins: false, seed: 3 }, { gable: 'mansard', facade: 6, quoins: false, seed: 4 }, { gable: 'stepped', facade: 2, floors: 2, bays: 2, width: 240, seed: 5, lit: 0.3 } ] },
  { file: 'church-tower', category: 'architecture', variants: [{}, { height: 1400, hour: 8.5 }] },
  { file: 'rooftops', category: 'architecture', variants: [{}, { width: 1800, seed: 3 }] },
  { file: 'cobble-square', category: 'architecture', variants: [{ width: 1400 }, { width: 1400, seed: 9 }] },
  { file: 'christmas-tree', category: 'nature', variants: [{}, { height: 500, width: 290, seed: 8 }] },

  // Rainy bookshop
  { file: 'reader', category: 'characters', variants: [{}, { hair: 'long', hairTone: 'straw', top: 1, book: 5, glasses: false }, { hair: 'short', hairTone: 'wood', top: 3, book: 6, blanket: false }] },
  { file: 'chair', category: 'furniture', variants: [{}, { fabric: 0, pillow: false }, { fabric: 6, part: 'back' }, { fabric: 6, part: 'front' }] },
  { file: 'table', category: 'furniture', variants: [{}, { width: 80, books: false, doily: false }] },
  { file: 'bookshelf', category: 'furniture', variants: [{}, { ladder: true, seed: 2 }, { width: 80, height: 160, shelves: 4, fill: 0.6, seed: 3 }] },
  { file: 'lamp', category: 'furniture', variants: [{}, { lit: false, height: 140 }] },
  { file: 'cup', category: 'props', variants: [{}, { color: 3, saucer: false }] },
  { file: 'plant', category: 'nature', variants: [{}, { size: 60, leaves: 8, stand: false, seed: 4 }] },
  { file: 'window', category: 'architecture', variants: [{}, { width: 120, panes: 2, curtains: false, sillItems: false }] },
  { file: 'wall', category: 'architecture', variants: [{}, { opening: { x: 0, y: 0, w: 0, h: 0 }, width: 400, pictures: [[-60, 180], [0, 190], [60, 176]] }] },
  { file: 'floor', category: 'architecture', variants: [{}, { width: 400, rug: 'runner', rugWidth: 260, seed: 3 }, { width: 400, rug: 'none' }] },
  { file: 'skyline', category: 'architecture', variants: [{}, { density: 0.2, sky: false, seed: 5 }] },

  // City ice rink
  { file: 'ice-rink', category: 'architecture', variants: [{}, { radius: 400, gates: [-90] }] },
  { file: 'rink-rail', category: 'architecture', variants: [{}, { from: 20, to: 160 }] },
  { file: 'round-podium', category: 'architecture', variants: [{}, { radius: 110, steps: 2 }] },
  { file: 'rink-hut', category: 'architecture', variants: [{}, { goods: 'cocoa', sign: 'CHOKLAD', seed: 2 }] },
  { file: 'city-facade', category: 'architecture', variants: [{}, { width: 460, floors: 5, tone: 3, sign: '', tower: true, seed: 2 }] },
  { file: 'plaza', category: 'architecture', variants: [{ width: 1600 }] },
  { file: 'light-tree', category: 'nature', variants: [{}, { height: 340, seed: 5 }] },
  { file: 'globe-lamp', category: 'props', variants: [{}] },
  { file: 'gate-sign', category: 'props', variants: [{}, { text: 'UT', arrow: 'left', tone: 0 }] },
  { file: 'park-bench', category: 'furniture', variants: [{}, { width: 130 }] },
];
