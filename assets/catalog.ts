/** Every asset that each style must provide, with the variations shown in the gallery and checked by the validator. */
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
];
