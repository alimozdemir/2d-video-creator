/** Every SVG of a ride, drawn once onto big pages, which become the layers of one texture. A painting of the same name takes the place of a drawing. */
import type { DataArrayTexture } from 'three';
import { pages, type Sprite } from '../journey/kit.ts';

export interface Drawing extends Sprite {
  /** Size, m. */
  wide: number; high: number;
  windows?: [number, number, number, number][]; doors?: number[]; long?: number;
  hip?: number; tall?: number; carry?: string;
}
export type Atlas = Record<string, Drawing>;
interface Listed { w: number; h: number; ppm: number; group: string }

export const PAGE = 4096;
const GAP = 4;

export async function drawAtlas(kits: string[], url: (file: string) => string, painted: (name: string) => string | undefined, scale: number, anisotropy: number, more: (layer: number) => OffscreenCanvas[]): Promise<{ atlas: Atlas; map: DataArrayTexture }> {
  const list = Object.entries(Object.assign({}, ...await Promise.all(kits.map(async (k) => (await fetch(k)).json()))) as Record<string, Listed>).filter(([n]) => n[0] !== '~');
  const size = ([, d]: [string, Listed]) => { const k = Math.min(d.ppm * scale, (PAGE - 2 * GAP) / d.w, (PAGE - 2 * GAP) / d.h); return { k, w: Math.ceil(d.w * k), h: Math.ceil(d.h * k) }; };
  const sorted = list.map((e) => ({ name: e[0], d: e[1], ...size(e) })).sort((a, b) => b.h - a.h || (a.name < b.name ? -1 : 1));
  // rows of equal height, filled from the tallest down
  const rows: { page: number; y: number; h: number; x: number }[] = [], tops: number[] = [], atlas: Atlas = {};
  for (const s of sorted) {
    let row = rows.find((r) => r.h >= s.h && r.h < s.h * 1.7 + 30 && r.x + s.w + GAP <= PAGE);
    if (!row) {
      let page = tops.findIndex((y) => y + s.h + GAP <= PAGE);
      if (page < 0) { page = tops.length; tops.push(GAP); }
      row = { page, y: tops[page], h: s.h, x: GAP }; tops[page] += s.h + GAP; rows.push(row);
    }
    const { w, h, ppm: _, ...rest } = s.d as Listed & Record<string, unknown>;
    atlas[s.name] = { ...rest, page: row.page, x: row.x, y: row.y, w: s.w, h: s.h, ppm: s.k, foot: 0, wide: w, high: h } as Drawing;
    row.x += s.w + GAP;
  }
  const sheets = tops.map(() => new OffscreenCanvas(PAGE, PAGE)), pens = sheets.map((c) => c.getContext('2d')!);
  await Promise.all(sorted.map(async (s) => {
    const image = new Image(); image.src = painted(s.name) ?? url(`svg/${s.name}.svg`);
    await image.decode();
    const a = atlas[s.name]; pens[a.page].drawImage(image, a.x, a.y, a.w, a.h);
  }));
  return { atlas, map: await pages([], anisotropy, [...sheets, ...more(sheets.length)]) };
}
