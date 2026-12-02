/**
 * Static wide frame of the Christmas market, for judging asset quality.
 * The real scene config and engine are Phase 2. Run: node tools/showcase/gamla-stan.ts <2d|mat|mono>
 */
import { writeFileSync } from 'node:fs';
import type { StyleTokens } from '../../styles/schema.ts';
import { between, circle, d, ellipse, path, pick, rect, rng, times } from '../../assets/kit.ts';
import type { GableHouseParams } from '../../assets/shared/architecture/gable-house.ts';
import type { MarketStallParams } from '../../assets/shared/furniture/market-stall.ts';
import type { TownspersonParams } from '../../assets/shared/characters/townsperson.ts';

const style = (process.argv[2] ?? '2d') as StyleTokens['name'];
const t: StyleTokens = (await import(`../../styles/${style}/tokens.ts`)).tokens;
const asset = async (file: string) => Object.values(await import(`../../assets/${style}/${file}.ts`))[0] as (params?: object) => string;
const gableHouse = await asset('architecture/gable-house');
const churchTower = await asset('architecture/church-tower');
const rooftops = await asset('architecture/rooftops');
const cobbleSquare = await asset('architecture/cobble-square');
const christmasTree = await asset('nature/christmas-tree');
const marketStall = await asset('furniture/market-stall');
const townsperson = await asset('characters/townsperson');
const lucia = await asset('characters/lucia');
const barrelTable = await asset('props/barrel-table');
const julbock = await asset('props/julbock');
const kickSled = await asset('props/kick-sled');
const snowman = await asset('props/snowman');
const stoneWell = await asset('props/stone-well');
const streetLamp = await asset('props/street-lamp');
const stringLights = await asset('props/string-lights');
const treeRack = await asset('props/tree-rack');

const W = 3200, H = 1800, GROUND = 500;
const r = rng(2026);

/** World units, y up from the bottom of the frame. */
function place(asset: string, x: number, y: number, scale = 1, flip = false): string {
  const [, , w, h] = asset.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  const body = asset.replace('<svg ', `<svg x="${-w / 2}" y="${-h}" overflow="visible" `);
  return `<g transform="translate(${W / 2 + x} ${H - y}) scale(${flip ? -scale : scale} ${scale})">${body}</g>`;
}
const shadow = (x: number, y: number, w: number) => ellipse(W / 2 + x, H - y, w, w * 0.11, t.color.ink, { opacity: t.shading.opacity.glow });
const pool = (x: number, y: number, rx: number, ry: number, a = 0.5) => `<ellipse cx="${W / 2 + x}" cy="${H - y}" rx="${rx}" ry="${ry}" fill="url(#pool)" opacity="${a}" style="mix-blend-mode:screen"/>`;

// ---- sky
let out = rect(0, 0, W, H, 'url(#sky)');
out += times(170, () => circle(between(r, 0, W), between(r, 0, 620), between(r, 0.8, 2.6), r() < 0.8 ? t.material.snow.base : t.color.bulb, { opacity: between(r, 0.25, 0.9) }));
out += times(7, (i) => { const x = i * 520 - 100, y = 120 + (i * 137) % 330; return path(d`M${x} ${y}q70 -46 150 -20q60 -50 150 -8q90 -22 160 24q60 2 80 22H${x - 60}q10 -18 60 -18Z`, t.color.fog, { opacity: 0.16 }); });

// ---- far roofs and the church
out += place(rooftops({ seed: 8 }), 0, GROUND - 60, 1.06) + rect(0, 0, W, H, 'url(#haze)');
out += place(churchTower({ height: 1650 }), 680, GROUND - 60, 0.76) + rect(0, 0, W, H, 'url(#haze)', 0, { opacity: 0.3 });

// ---- house row
const houses: [number, Partial<GableHouseParams>][] = [
  [-1545, { width: 330, facade: 6, gable: 'mansard', quoins: false, seed: 11, lit: 0.6, floorHeight: 198 }],
  [-1215, { width: 320, facade: 3, gable: 'triangle', quoins: true, seed: 12, lit: 0.7, floorHeight: 190 }],
  [-875, { width: 352, facade: 0, gable: 'stepped', quoins: true, seed: 13, lit: 0.75, floorHeight: 214 }],
  [-537, { width: 318, facade: 1, gable: 'bell', quoins: true, seed: 14, lit: 0.7, floorHeight: 203 }],
  [-226, { width: 300, facade: 2, gable: 'stepped', quoins: false, seed: 15, lit: 0.65, floorHeight: 182 }],
  [88, { width: 322, facade: 4, gable: 'mansard', quoins: false, seed: 16, lit: 0.7, floorHeight: 208 }],
  [398, { width: 292, facade: 5, gable: 'triangle', quoins: false, seed: 17, lit: 0.7, floorHeight: 188 }],
  [980, { width: 330, facade: 4, gable: 'bell', quoins: true, seed: 18, lit: 0.7, floorHeight: 211 }],
  [1310, { width: 326, facade: 5, gable: 'stepped', quoins: false, seed: 19, lit: 0.65, floorHeight: 184 }],
  [1630, { width: 310, facade: 2, gable: 'mansard', quoins: false, seed: 20, lit: 0.6 }],
];
// alley between the two blocks: side walls in shade, warm depth
const alley = W / 2 + 680;
out += pool(680, GROUND + 120, 200, 420, 0.9);
out += path(d`M${alley - 140} ${H - GROUND - 900}l62 70V${H - GROUND}h-62Z`, t.facades[5].shade) + path(d`M${alley + 140} ${H - GROUND - 900}l-62 70V${H - GROUND}h62Z`, t.facades[4].shade);
out += times(7, (i) => rect(alley - 122 + (i % 2) * 218, H - GROUND - 770 + i * 92, 26, 52, i % 3 ? t.color.windowLit : t.color.skyTop) );
let windowGlow = '';
houses.forEach(([x, p]) => {
  const house = gableHouse(p);
  out += place(house, x, GROUND - 6);
  // the `lights` group is drawn again above the dusk tint, so lit windows stay bright
  const at = house.indexOf('<g data-rig="lights"');
  windowGlow += place(house.slice(0, house.indexOf('>') + 1) + house.slice(at), x, GROUND - 6);
});
// evening falls on the upper floors; the market warms the lower ones
out += rect(0, 0, W, H - GROUND, 'url(#dusk)', 0, { style: 'mix-blend-mode:multiply' }) + rect(0, H - GROUND - 620, W, 620, 'url(#warm)', 0, { style: 'mix-blend-mode:screen' });
out += `<g style="mix-blend-mode:color-dodge" opacity=".85">${windowGlow}</g>`;

// ---- ground
out += place(cobbleSquare({ depth: 540 }), 0, -20) + rect(0, H - GROUND - 12, W, 26, t.color.ink, 0, { opacity: 0.35 });
out += rect(0, H - GROUND - 12, W, GROUND + 12, 'url(#groundshade)');

// ---- garlands high over the square
for (const [x1, x2, sag] of [[-2020, -1380, 80], [-1380, -698, 84], [-698, -77, 76], [544, 815, 34], [815, 1146, 44], [1146, 1780, 80]])
  out += place(stringLights({ width: x2 - x1, sag }), (x1 + x2) / 2, 1030 - sag - 70) + circle(W / 2 + x1, H - 1030, 6, t.material.iron.light);

// ---- everything standing on the square, sorted back to front
type Item = { y: number; s: string };
const items: Item[] = [];
const add = (asset: string, x: number, y: number, scale = 1, flip = false, sh = 0) => items.push({ y, s: (sh ? shadow(x, y, sh) : '') + place(asset, x, y, scale, flip) });
const person = (x: number, y: number, p: Partial<TownspersonParams>, scale = 1, flip = false) => add(townsperson({ seed: Math.round(Math.abs(x) + y), ...p }), x, y, scale, flip, 38 * scale * ((p.height ?? 170) / 170));

const stall = (x: number, y: number, p: Partial<MarketStallParams>, vendor: Partial<TownspersonParams>, scale = 1.12) => {
  const w = (p.width ?? 320) * scale;
  items.push({ y, s: pool(x, y - 14, w * 0.92, 92, 0.75) + shadow(x, y, w * 0.6) + place(marketStall({ ...p, part: 'back' }), x, y, scale) + place(townsperson({ apron: true, ...vendor }), x + w * 0.1, y + 24, scale) + place(marketStall({ ...p, part: 'front' }), x, y, scale) + pool(x, y + 160 * scale, w * 0.75, 190, 0.4) });
};
stall(-1395, 372, { goods: 'candles', sign: 'LJUS', seed: 3, width: 290 }, { coat: 4, accent: 1, hat: 'bobble', hairTone: 'straw' });
stall(-1010, 396, { goods: 'cookies', sign: 'PEPPARKAKOR', seed: 5, width: 320 }, { coat: 3, accent: 0, hat: 'beanie', hair: 'braid', hairTone: 'wood' });
stall(-622, 396, { goods: 'glogg', sign: 'GLÖGG', seed: 7, width: 310 }, { coat: 1, accent: 0, hat: 'fur', hair: 'short', seed: 3, hold: 'wave' });
stall(738, 396, { goods: 'crafts', sign: 'HANTVERK', seed: 9, width: 320 }, { coat: 2, accent: 3, hat: 'bobble', hairTone: 'straw' });
stall(1112, 396, { goods: 'sausage', sign: 'KORV', seed: 11, width: 300 }, { coat: 0, accent: 5, hat: 'beanie', hair: 'short', seed: 6 });
stall(1476, 372, { goods: 'candy', sign: 'POLKAGRIS', seed: 13, width: 300 }, { coat: 5, accent: 0, hat: 'bobble', hairTone: 'wood' });

items.push({ y: 330, s: pool(60, 320, 560, 130, 0.95) + shadow(60, 326, 250) + place(christmasTree({ height: 1060, width: 530 }), 60, 330) + pool(60, 800, 480, 620, 0.2) });
add(stoneWell(), 424, 316, 0.98, false, 140);
add(treeRack({ width: 250, seed: 4 }), -330, 400, 0.95, false, 130);
add(streetLamp({ height: 440 }), -812, 352, 1, false, 26);
add(streetLamp({ height: 440 }), 926, 352, 1, false, 26);
add(julbock({ height: 215 }), -300, 236, 1.05, false, 100);
add(snowman(), 1010, 172, 1.05, false, 50);
for (const [x, y] of [[-560, 226], [-806, 186], [1240, 210]]) { items.push({ y: y - 1, s: pool(x, y, 190, 48, 0.8) }); add(barrelTable(), x, y, 1.08, false, 42); }

// customers at the counters, seen from behind
const hats: TownspersonParams['hat'][] = ['bobble', 'beanie', 'fur', 'hood', 'none', 'bobble'];
const any = (seed: number): Partial<TownspersonParams> => { const q = rng(seed); return { coat: Math.floor(q() * 6), accent: Math.floor(q() * 6), hat: pick(q, hats), hair: pick(q, ['short', 'long', 'braid', 'long'] as const), hairTone: pick(q, ['hair', 'straw', 'wood'] as const), height: between(q, 158, 182) }; };
[[-1462, 322], [-1318, 310], [-1086, 338], [-1030, 330], [-900, 336], [-704, 336], [-548, 330], [642, 338], [702, 330], [852, 340], [1066, 338], [1196, 326], [1432, 316], [1556, 312]]
  .forEach(([x, y], i) => person(x, y, { ...any(i + 31), view: 'back', hold: i % 4 === 1 ? 'bag' : 'none' }));
person(-968, 326, { height: 108, view: 'back', coat: 2, accent: 0, hat: 'bobble', hair: 'braid', hairTone: 'straw' });
person(1490, 306, { height: 112, view: 'back', coat: 0, accent: 3, hat: 'bobble', hair: 'short' });

// Lucia choir in front of the tree
items.push({ y: 186, s: pool(62, 190, 330, 72, 0.95) });
([[-96, 'starboy', 'hair'], [-36, 'maid', 'wood'], [162, 'maid', 'hair'], [222, 'starboy', 'straw'], [108, 'maid', 'straw'], [12, 'maid', 'hair']] as const).forEach(([x, role, hairTone], i) => add(lucia({ role, hairTone, height: 142 + (i % 3) * 6 }), x, 226 - (i > 3 ? 12 : 0), 1.08, false, 36));
add(lucia({ role: 'lucia', hairTone: 'straw', height: 158 }), 62, 194, 1.12, false, 38);

// people around the square
person(-606, 218, { coat: 1, accent: 1, hat: 'beanie', hair: 'short', hold: 'cup', look: 0.8, seed: 3 }, 1.06);
person(-512, 216, { coat: 0, accent: 5, hat: 'bobble', hairTone: 'straw', hold: 'cup', look: 0.8 }, 1.06, true);
person(-856, 176, { coat: 3, accent: 0, hat: 'fur', hair: 'short', hold: 'cup', look: 0.8, seed: 6 }, 1.08);
person(-756, 174, { coat: 4, accent: 1, hat: 'hood', hairTone: 'wood', hold: 'cup', look: 0.8 }, 1.08, true);
person(-1240, 226, { coat: 2, accent: 3, hat: 'bobble', hold: 'bag', look: 0.7, pose: 'walk' }, 1.04);
person(-1174, 220, { coat: 5, accent: 0, hat: 'beanie', hair: 'short', look: -0.6, pose: 'walk', seed: 9 }, 1.04);
person(-1120, 206, { height: 106, coat: 0, accent: 1, hat: 'bobble', hair: 'braid', hairTone: 'straw', hold: 'lantern', look: 0.5, pose: 'walk' }, 1.04);
person(-396, 176, { height: 104, coat: 4, accent: 1, hat: 'bobble', hairTone: 'wood', view: 'back', hold: 'wave' }, 1.08);
person(-176, 178, { height: 172, coat: 3, accent: 5, hat: 'beanie', view: 'back', hair: 'short' }, 1.1);
person(330, 166, { height: 170, coat: 0, accent: 1, hat: 'bobble', view: 'back', hairTone: 'straw' }, 1.1);
person(392, 164, { height: 180, coat: 1, accent: 5, hat: 'fur', view: 'back', hair: 'short' }, 1.1);
person(520, 214, { coat: 2, accent: 0, hat: 'hood', hairTone: 'hair', hold: 'gift', look: 0.6, pose: 'walk' }, 1.06);
person(718, 212, { coat: 4, accent: 5, hat: 'bobble', hold: 'bag', look: -0.7, pose: 'walk', hairTone: 'wood' }, 1.06, true);
person(786, 206, { height: 178, coat: 3, accent: 1, hat: 'beanie', hair: 'short', look: -0.7, pose: 'walk', seed: 12 }, 1.06);
person(924, 166, { height: 104, coat: 0, accent: 3, hat: 'bobble', hair: 'short', hold: 'wave', look: 0.8 }, 1.08);
person(1096, 160, { height: 112, coat: 2, accent: 0, hat: 'bobble', hair: 'braid', hairTone: 'straw', look: -0.8 }, 1.08);
person(1190, 200, { coat: 5, accent: 0, hat: 'fur', hair: 'short', hold: 'cup', look: 0.8, seed: 15 }, 1.07);
person(1292, 198, { coat: 1, accent: 1, hat: 'bobble', hairTone: 'straw', hold: 'cup', look: 0.8 }, 1.07, true);
person(1462, 204, { coat: 3, accent: 0, hat: 'bobble', hold: 'gift', look: -0.5, pose: 'walk' }, 1.06);
// nearest row, larger
add(kickSled(), -1372, 78, 1.3, false, 100);
person(-1290, 70, { coat: 0, accent: 5, hat: 'beanie', hairTone: 'wood', look: -0.7, hair: 'long', pose: 'walk' }, 1.32);
person(-1400, 96, { height: 100, coat: 1, accent: 1, hat: 'bobble', hair: 'short', look: -0.6 }, 1.28);
person(-560, 62, { height: 178, coat: 1, accent: 0, hat: 'beanie', view: 'back', hair: 'short', pose: 'walk' }, 1.34);
person(-478, 60, { coat: 2, accent: 5, hat: 'bobble', view: 'back', hairTone: 'hair', hold: 'bag', pose: 'walk' }, 1.34);
person(640, 58, { coat: 3, accent: 1, hat: 'bobble', view: 'back', hairTone: 'straw' }, 1.34);
person(706, 56, { height: 108, coat: 0, accent: 5, hat: 'bobble', view: 'back', hair: 'braid', hairTone: 'straw' }, 1.34);
person(776, 60, { height: 180, coat: 4, accent: 2, hat: 'fur', view: 'back', hair: 'short' }, 1.34);
items.sort((a, b) => b.y - a.y).forEach((i) => { out += i.s; });

// ---- air: warm bloom, falling snow, vignette
out += pool(0, GROUND, 1900, 420, 0.28);
for (const [n, lo, hi, a] of [[900, 1, 2, 0.6], [330, 2, 3.4, 0.8], [70, 4, 7, 0.75]]) out += times(n, () => circle(between(r, 0, W), between(r, 0, H), between(r, lo, hi), t.material.snow.light, { opacity: a }));
out += rect(0, 0, W, H, 'url(#vignette)');

const stop = (o: number, c: string, a = 1) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`;
const vertical = (id: string, stops: string) => `<linearGradient id="${id}" x2="0" y2="1">${stops}</linearGradient>`;
const defs = vertical('sky', stop(0, t.color.skyTop) + stop(0.65, t.color.skyBottom))
  + vertical('haze', stop(0.15, t.color.fog, 0) + stop(0.6, t.color.fog, 0.5)) + vertical('dusk', stop(0.1, t.color.skyBottom, 0.55) + stop(0.75, t.color.fog, 0.15) + stop(1, t.color.fog, 0))
  + vertical('warm', stop(0, t.color.glow, 0) + stop(1, t.color.glow, 0.42)) + vertical('groundshade', stop(0, t.color.glow, 0.16) + stop(0.45, t.color.skyTop, 0) + stop(1, t.color.skyTop, 0.55))
  + `<radialGradient id="pool">${stop(0, t.color.glow, 0.75)}${stop(0.45, t.color.glow, 0.3)}${stop(1, t.color.glow, 0)}</radialGradient>`
  + `<radialGradient id="vignette" cy=".55" r=".75">${stop(0.6, t.color.skyTop, 0)}${stop(1, t.color.skyTop, 0.6)}</radialGradient>`;
const frame = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%"><defs>${defs}</defs>${out}</svg>`;
writeFileSync(new URL(`./gamla-stan-${style}.html`, import.meta.url), `<!doctype html><html lang="en"><meta charset="utf-8"><title>Gamla Stan Christmas market</title><style>body{margin:0;background:${t.color.skyTop}}svg{display:block}</style>${frame}</html>`);
console.log(`${(frame.length / 1e6).toFixed(1)} MB`);
