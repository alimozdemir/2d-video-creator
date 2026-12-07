/**
 * Painted art: an image model's repaint of an asset, laid over the asset's own slices.
 * The SVG keeps deciding the outline (the alpha of every slice), the painting gives the color inside it,
 * so every part still lines up, moves and hides as before. See docs/ART.md.
 */
import type { Texture } from 'three';
import { BACKDROP, paintable, paintingFile, type PaintSpec } from '../styles/art.ts';
import type { Slice, TieSlice } from './assets.ts';

const files = import.meta.glob<string>('../assets/painted/*/*.webp', { eager: true, query: '?url', import: 'default' });

/** A placement that wants a painting, as the paint tool receives it. `picture` is the drawing to repaint. */
export interface PaintRequest extends PaintSpec { file: string; has: boolean; picture: string; size: [number, number] }
export type OnPaint = (request: PaintRequest) => Promise<void>;

const pictures = new Map<string, Promise<HTMLImageElement>>();
const load = (url: string) => {
  if (!pictures.has(url)) pictures.set(url, (async () => { const image = new Image(); image.src = url; await image.decode(); return image; })());
  return pictures.get(url)!;
};

/**
 * Parts that stay drawn when the asset is painted. They are cut into slices of their own even when they do not move,
 * or they would be inside the painted slice and take the painting's colors (a star the model never saw, a clock without hands).
 */
export function keepDrawn(config: { art?: string }, asset: string, art: string): string[] {
  if (!config.art || config.art === 'drawn') return [];
  return (paintable[asset]?.vector ?? []).filter((name) => art.includes(`data-rig="${name}"`));
}

/** Removes parts by name from an SVG document. */
const without = (root: Element, names: string[]) => { for (const name of names) root.querySelectorAll(`[data-rig="${name}"]`).forEach((el) => el.remove()); };

/** The drawing as the model sees it: plain colors (no filter), vector parts and lettering left out, on a flat backdrop. */
async function picture(svg: string, leave: string[]): Promise<{ url: string; size: [number, number] }> {
  const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
  without(root, leave);
  // names and signs: the model would garble the letters, so the boards are repainted blank
  root.querySelectorAll('[data-lettering]').forEach((el) => el.remove());
  const [, , w, h] = root.getAttribute('viewBox')!.split(' ').map(Number);
  // 1600 px along the long side, more for long strips (ground), so their short side keeps 800 px for the model to see stones
  const k = Math.max(1600 / Math.max(w, h), Math.min(800 / Math.min(w, h), 6000 / Math.max(w, h))), pw = Math.round(w * k), ph = Math.round(h * k);
  root.setAttribute('width', String(pw));
  root.setAttribute('height', String(ph));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], { type: 'image/svg+xml' }));
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = pw;
  canvas.height = ph;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = `#${BACKDROP.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
  ctx.fillRect(0, 0, pw, ph);
  ctx.drawImage(image, 0, 0, pw, ph);
  URL.revokeObjectURL(url);
  return { url: canvas.toDataURL('image/png'), size: [w, h] };
}

/**
 * Paints the slices of one placement, when its asset can be painted and its painting exists.
 * `art` is the asset drawn as the scene shows it; `plain` the same drawn without the filter's colors, which the model repaints.
 * Returns whether anything was painted.
 */
export async function paintSlices(spec: Omit<PaintSpec, 'omit'> & { hide?: string[] }, art: string, plain: () => Promise<string>, slices: (Slice | TieSlice)[], onPaint?: OnPaint): Promise<boolean> {
  const rule = paintable[spec.asset];
  if (!rule || spec.art === 'drawn') return false;
  const painted = slices.filter((s): s is Slice => !s.tie && !rule.vector.includes(s.part ?? ''));
  if (!painted.length) return false;
  const omit = (spec.hide ?? []).filter((name) => !rule.vector.includes(name) && !rule.apart?.includes(name)).sort();
  const full: PaintSpec = { art: spec.art, asset: spec.asset, params: spec.params, theme: spec.theme, omit };
  const file = paintingFile(full), url = files[`../assets/painted/${spec.art}/${file}.webp`];
  if (onPaint) {
    const drawing = await picture(await plain(), [...rule.vector, ...omit]);
    await onPaint({ ...full, file, has: !!url, picture: drawing.url, size: drawing.size });
  }
  if (!url) {
    console.warn(`No ${spec.art} painting of ${spec.asset} (${file}); drawn instead. npm run paint -- <scene> makes it.`);
    return false;
  }
  const image = await load(url);
  const [minX, minY, w, h] = new DOMParser().parseFromString(art, 'image/svg+xml').documentElement.getAttribute('viewBox')!.split(' ').map(Number);
  for (const s of painted) {
    const canvas = (s.texture as Texture).image as HTMLCanvasElement, k = canvas.width / s.width;
    const left = s.x - s.width / 2, top = -s.y - s.height / 2;
    const ctx = canvas.getContext('2d')!;
    // keep the drawing's alpha, take the painting's color
    ctx.globalCompositeOperation = 'source-atop';
    ctx.drawImage(image, (minX - left) * k, (minY - top) * k, w * k, h * k);
    ctx.globalCompositeOperation = 'source-over';
    s.texture.needsUpdate = true;
  }
  return true;
}
