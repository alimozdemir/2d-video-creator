/** Loads asset functions and tokens, and turns finished SVGs into textured planes. */
import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace } from 'three';
import type { StyleTokens } from '../styles/schema.ts';
import type { FilterName } from '../styles/filters/index.ts';
import type { PeopleName } from '../styles/people.ts';
import { dressed, type ThemeName } from '../styles/themes.ts';
import type { TieInfo } from './ties.ts';

const assetFiles = import.meta.glob<Record<string, (params?: unknown, tokens?: StyleTokens) => string>>('../assets/{2d,mat,mono}/*/*.ts');
const tokenFiles = import.meta.glob<{ tokens: StyleTokens }>('../styles/*/tokens.ts');

export async function loadTokens(style: string, theme?: ThemeName, filter?: FilterName, people?: PeopleName): Promise<StyleTokens> {
  const load = tokenFiles[`../styles/${style}/tokens.ts`];
  if (!load) throw new Error(`Unknown style "${style}"`);
  return dressed((await load()).tokens, theme, filter, people);
}

export async function renderAsset(style: string, asset: string, params: Record<string, unknown> | undefined, tokens: StyleTokens): Promise<string> {
  const load = assetFiles[`../assets/${style}/${asset}.ts`];
  if (!load) throw new Error(`No asset "${asset}" in style "${style}"`);
  return Object.values(await load())[0](params, tokens);
}

/** A rig part, in asset units with y up. */
export interface PartInfo { name: string; pivot: [number, number]; parent: string | null; hinge: number[] | null }
/** One picture in paint order. `part` is null for everything that does not move by itself. */
export interface Slice { part: string | null; texture: CanvasTexture; x: number; y: number; width: number; height: number; tie?: undefined }
/** A leash or strap at its place in the paint order. The engine draws it, see ties.ts. */
export interface TieSlice { part: null; tie: TieInfo }

/**
 * Cuts an asset into pictures so that moving parts can be posed separately.
 * A part is cut out when it moves or when something it hangs from moves.
 */
export async function sliceAsset(svgText: string, moving: Set<string>, pixelsPerUnit: number, { show, hide }: { show?: string[]; hide?: string[] } = {}): Promise<{ parts: PartInfo[]; slices: (Slice | TieSlice)[] }> {
  const root = new DOMParser().parseFromString(svgText, 'image/svg+xml').documentElement as unknown as SVGSVGElement;
  const [minX, minY, w, h] = root.getAttribute('viewBox')!.split(' ').map(Number);

  // measure pivots in the live document, where group transforms are resolved
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-99999px;top:0;visibility:hidden';
  host.append(root);
  document.body.append(host);
  const parts = new Map<string, PartInfo>();
  for (const el of root.querySelectorAll<SVGGElement>('[data-rig]')) {
    const name = el.dataset.rig!;
    if (parts.has(name)) continue;
    const [px, py] = el.dataset.pivot!.split(',').map(Number);
    const ctm = el.getCTM()!;
    const enclosing = el.parentElement?.closest<SVGGElement>('[data-rig]')?.dataset.rig;
    parts.set(name, {
      name,
      pivot: [ctm.a * px + ctm.c * py + ctm.e + minX, -(ctm.b * px + ctm.d * py + ctm.f + minY)],
      parent: el.dataset.parent ?? enclosing ?? null,
      hinge: el.dataset.hinge?.split(',').map((v) => Number(v) * ctm.a) ?? null,
    });
  }
  host.remove();

  for (const name of [...(show ?? []), ...(hide ?? [])]) if (!parts.has(name)) throw new Error(`Asset has no part "${name}" (it has: ${[...parts.keys()].join(', ') || 'none'})`);
  for (const name of hide ?? []) root.querySelectorAll(`[data-rig="${name}"]`).forEach((el) => el.remove());
  if (show) for (const leaf of root.querySelectorAll('rect,circle,ellipse,path')) {
    if (!leaf.closest('defs,clipPath') && !show.some((name) => leaf.closest(`[data-rig="${name}"]`))) leaf.remove();
  }

  for (const name of moving) if (!parts.has(name)) throw new Error(`Asset has no part "${name}" (it has: ${[...parts.keys()].join(', ') || 'none'})`);
  const isCut = (name: string | null): boolean => name !== null && parts.has(name) && (moving.has(name) || isCut(parts.get(name)!.parent));

  // number every leaf by the picture it belongs to
  const owners: (string | null)[] = [], ties = new Map<number, TieInfo>();
  let current: string | null | undefined;
  const walk = (el: Element, owner: string | null) => {
    for (const child of el.children) {
      if (child.tagName === 'defs' || child.tagName === 'clipPath') continue;
      const via = child.getAttribute('data-tie');
      if (via) {
        const line = child.firstElementChild!, k = (child as SVGGElement).dataset;
        line.setAttribute('data-slice', String(owners.length));
        ties.set(owners.length, { via: via.split(','), slack: k.slack!.split(',').map(Number), ground: Number(k.ground), width: Number(line.getAttribute('stroke-width')), color: line.getAttribute('stroke')! });
        owners.push(null);
        current = undefined;
        continue;
      }
      const name = child.getAttribute('data-rig');
      const next = name && isCut(name) ? name : owner;
      if (child.tagName === 'g') { walk(child, next); continue; }
      if (current === undefined || current !== next) { owners.push(next); current = next; }
      child.setAttribute('data-slice', String(owners.length - 1));
    }
  };
  walk(root, null);

  const slices: (Slice | TieSlice)[] = [];
  for (const [i, part] of owners.entries()) {
    if (ties.has(i)) { slices.push({ part: null, tie: ties.get(i)! }); continue; }
    const copy = root.cloneNode(true) as SVGSVGElement;
    for (const leaf of copy.querySelectorAll('[data-slice]')) if (leaf.getAttribute('data-slice') !== String(i)) leaf.remove();
    const picture = await rasterize(copy, w, h, pixelsPerUnit);
    if (picture) slices.push({ part, texture: picture.texture, x: minX + picture.x + picture.width / 2, y: -(minY + picture.y + picture.height / 2), width: picture.width, height: picture.height });
  }
  return { parts: [...parts.values()], slices };
}

/** Draws an SVG to a texture and trims empty borders. Returns null when nothing is visible. */
async function rasterize(svg: SVGSVGElement, w: number, h: number, wanted: number) {
  const k = Math.min(wanted, 8000 / Math.max(w, h));
  const pw = Math.ceil(w * k), ph = Math.ceil(h * k);
  svg.setAttribute('width', String(w * k));
  svg.setAttribute('height', String(h * k));
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
  const image = new Image();
  image.src = url;
  await image.decode();
  const full = document.createElement('canvas');
  full.width = pw;
  full.height = ph;
  const ctx = full.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, w * k, h * k);
  URL.revokeObjectURL(url);

  const pixels = new Uint32Array(ctx.getImageData(0, 0, pw, ph).data.buffer);
  let x0 = pw, x1 = -1, y0 = ph, y1 = -1;
  for (let y = 0; y < ph; y++) for (let x = 0, at = y * pw; x < pw; x++, at++) {
    if (pixels[at] >>> 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  }
  if (x1 < 0) return null;
  const pad = 4; // clear border, so filtering never smears the edge
  const cut = document.createElement('canvas');
  cut.width = x1 - x0 + 1 + pad * 2;
  cut.height = y1 - y0 + 1 + pad * 2;
  cut.getContext('2d')!.drawImage(full, pad - x0, pad - y0);
  const texture = new CanvasTexture(cut);
  texture.colorSpace = NoColorSpace;
  texture.premultiplyAlpha = true;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  return { texture, x: (x0 - pad) / k, y: (y0 - pad) / k, width: cut.width / k, height: cut.height / k };
}
