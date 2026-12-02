/**
 * Static frame of the rainy bookshop, for judging asset quality.
 * Layers, rain and lamp flicker become real scene features in Phase 2. Run: node tools/showcase/bookshop.ts <2d|mat|mono>
 */
import { writeFileSync } from 'node:fs';
import type { StyleTokens } from '../../styles/schema.ts';
import { between, circle, d, ellipse, line, rect, rng, times } from '../../assets/kit.ts';

const style = (process.argv[2] ?? '2d') as StyleTokens['name'];
const t: StyleTokens = (await import(`../../styles/${style}/tokens.ts`)).tokens;
const asset = async (file: string) => Object.values(await import(`../../assets/${style}/${file}.ts`))[0] as (params?: object) => string;
const [reader, chair, table, bookshelf, lamp, cup, plant, windowFrame, wall, floor, skyline] = await Promise.all(
  ['characters/reader', 'furniture/chair', 'furniture/table', 'furniture/bookshelf', 'furniture/lamp', 'props/cup', 'nature/plant', 'architecture/window', 'architecture/wall', 'architecture/floor', 'architecture/skyline'].map(asset));

const W = 480, H = 270, FLOOR = 46;
const r = rng(7);
/** World units, y up from the bottom of the frame. */
function place(svg: string, x: number, y: number, scale = 1, flip = false): string {
  const [, , w, h] = svg.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  return `<g transform="translate(${W / 2 + x} ${H - y}) scale(${flip ? -scale : scale} ${scale})">${svg.replace('<svg ', `<svg x="${-w / 2}" y="${-h}" overflow="visible" `)}</g>`;
}
const pool = (x: number, y: number, rx: number, ry: number, a: number) => `<ellipse cx="${W / 2 + x}" cy="${H - y}" rx="${rx}" ry="${ry}" fill="url(#pool)" opacity="${a}" style="mix-blend-mode:screen"/>`;

const WIN = { x: -22, y: 84, w: 190, h: 126 };
let out = place(skyline({ width: 520, height: 210, seed: 3 }), 0, FLOOR + 46);
out += times(150, () => { const x = between(r, 110, 330), y = between(r, 10, 150); return line(d`M${x} ${y}l-1 ${between(r, 4, 9)}`, t.color.rain, 0.3, { opacity: 0.5 }); });
// drops and runs on the glass
out += times(130, () => { const x = between(r, 122, 316), y = between(r, 12, 140), q = between(r, 0.3, 0.95); return ellipse(x, y, q * 0.8, q, t.color.rain, { opacity: 0.55 }) + (r() < 0.16 ? line(d`M${x} ${y}q.6 -5 0 ${-between(r, 8, 22)}`, t.color.rain, 0.45, { opacity: 0.35 }) : ''); });
out += place(wall({ width: 480, height: 240, opening: WIN, pictures: [[122, 190]], seed: 2 }), 0, FLOOR);
out += place(windowFrame({ width: WIN.w, height: WIN.h, panes: 4 }), WIN.x, FLOOR + WIN.y - 12);
out += place(floor({ width: 480, depth: FLOOR + 4, rugX: 34, rugWidth: 260, seed: 2 }), 0, 0);
out += place(bookshelf({ ladder: true, seed: 4, height: 212 }), -186, FLOOR - 4) + place(bookshelf({ seed: 9, height: 212, width: 110 }), 200, FLOOR - 4);
out += rect(0, 0, W, H, 'url(#dusk)', 0, { style: 'mix-blend-mode:multiply' });
out += pool(118, 152, 150, 120, 0.55) + pool(60, 24, 190, 34, 0.5);
out += place(plant({ seed: 2 }), -96, 36, 1.02) + place(lamp({ height: 166 }), 122, 36);
out += place(chair({ fabric: 2, part: 'back' }), 72, 18, 1, true) + place(reader(), 72, 18, 1, true) + place(chair({ fabric: 2, part: 'front' }), 72, 18, 1, true);
out += place(table(), -28, 14) + place(cup(), -32, 14 + 53.8);
out += pool(104, 130, 120, 100, 0.28);
out += times(40, () => circle(between(r, 200, 430), between(r, 60, 230), between(r, 0.2, 0.55), t.color.dust, { opacity: between(r, 0.2, 0.6) }));
out += rect(0, 0, W, H, 'url(#vignette)');

const stop = (at: number, c: string, a = 1) => `<stop offset="${at}" stop-color="${c}" stop-opacity="${a}"/>`;
const defs = `<radialGradient id="pool">${stop(0, t.color.glow, 0.7)}${stop(0.5, t.color.glow, 0.25)}${stop(1, t.color.glow, 0)}</radialGradient>`
  + `<radialGradient id="dusk" cx=".74" cy=".42" r=".8">${stop(0.1, t.color.fog, 0)}${stop(1, t.color.skyBottom, 0.75)}</radialGradient>`
  + `<radialGradient id="vignette" r=".75">${stop(0.6, t.color.skyTop, 0)}${stop(1, t.color.skyTop, 0.55)}</radialGradient>`;
writeFileSync(new URL(`./bookshop-${style}.html`, import.meta.url), `<!doctype html><html lang="en"><meta charset="utf-8"><title>Rainy bookshop</title><style>body{margin:0;background:${t.color.skyTop}}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%"><defs>${defs}</defs>${out}</svg></html>`);
