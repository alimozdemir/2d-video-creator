/**
 * Turns shared artwork into one style.
 *
 * Artwork never sees real colors. It receives tokens whose values are names such as
 * `@material.wood.shade`. `bind` resolves those names when the SVG is finished, and
 * that is where a style's shading rules apply:
 *   flat      the name becomes its color
 *   gradient  tones become soft gradients that meet at `base`
 *   hatch     `shade` becomes hatch lines over `base`, larger forms get ink outlines
 */
import type { StyleTokens } from '../styles/schema.ts';
import { boundsOf } from './path-bounds.ts';

type Asset<P> = (params?: P) => string;

/** Materials that stay clean in hatched styles. */
const NO_HATCH = /^@material\.(snow|ceramic|paper|skin)\./;
const TONE = /^(@.*)\.(light|base|shade)$/;

function nameColors<T>(value: T, name: string, table: Map<string, string>): T {
  if (typeof value === 'string' && value.startsWith('#')) {
    table.set(name, value);
    return name as T;
  }
  if (Array.isArray(value)) return value.map((v, i) => nameColors(v, `${name}.${i}`, table)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, nameColors(v, name === '@' ? `@${k}` : `${name}.${k}`, table)])) as T;
  }
  return value;
}

export function bind<A extends Record<string, Asset<any>>>(tokens: StyleTokens, art: (t: StyleTokens) => A): A {
  const table = new Map<string, string>();
  const drawn = art(nameColors(tokens, '@', table));
  return Object.fromEntries(Object.entries(drawn).map(([k, draw]) => [k, (params?: unknown) => finish(tokens, table, draw(params))])) as A;
}

function finish(t: StyleTokens, table: Map<string, string>, source: string): string {
  const color = (name: string) => table.get(name)!;
  const plain = (s: string) => s.replace(/@[\w.]+/g, color);
  if (t.shading.mode === 'flat') return plain(source);

  const [, , w, h] = source.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  // Line weights grow with the asset, so a house drawn small still shows its hatching.
  const weight = Math.min(3, Math.max(1, Math.min(w, h) / 160));
  const id = (name: string) => `${t.name}${Math.round(weight * 100)}-${name.slice(1).replaceAll('.', '-')}`;
  const defs = new Map<string, string>();

  const paint = (name: string): string => {
    const tone = name.match(TONE);
    if (!tone) return color(name);
    const [, root, level] = tone;
    const c = (l: string) => color(`${root}.${l}`);
    if (t.shading.mode === 'gradient') {
      const [from, to] = level === 'light' ? ['light', 'base'] : level === 'shade' ? ['base', 'shade'] : ['light', 'base'];
      // `base` only reaches its light tone outside the form, so it meets `shade` without a seam.
      const at = level === 'base' ? 'x1="-.45" y1="-.45" x2=".8" y2=".8"' : level === 'shade' ? 'x1="-.1" y1="-.1" x2=".75" y2=".9"' : 'x2="1.2" y2="1.2"';
      defs.set(name, `<linearGradient id="${id(name)}" ${at}><stop offset="0" stop-color="${c(from)}"/><stop offset="1" stop-color="${c(to)}"/></linearGradient>`);
    } else {
      if (level !== 'shade' || NO_HATCH.test(name)) return color(name);
      const gap = Math.round(t.shading.hatchGap * weight * 10) / 10;
      defs.set(name, `<pattern id="${id(name)}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${gap}" height="${gap}" fill="${c('base')}"/><rect width="${Math.round(gap * 50) / 100}" height="${gap}" fill="${c('shade')}"/></pattern>`);
    }
    return `url(#${id(name)})`;
  };

  const ink = (tag: string, width: number) =>
    tag.replace(/ fill="[^"]*"/, ` fill="${t.color.ink}"`).replace(/\/?>$/, ` stroke="${t.color.ink}" stroke-width="${width}"/>`);
  const shaped = source.replace(/<g data-merge="1">(.*?)<\/g>/gs, (_, inner: string) => {
    const flat = plain(inner);
    const rim = t.stroke.outline && inner.includes('.shade"') ? flat.replace(/<(?:ellipse|circle|rect|path)\b[^>]*>/g, (tag) => ink(tag, t.stroke.outline * 2 * Math.min(weight, 1.5))) : '';
    return `<g>${rim}${flat}</g>`;
  });

  const body = shaped.replace(/<(rect|circle|ellipse|path)\b[^>]*>/g, (tag, kind: string) => {
    const name = tag.match(/ fill="(@[^"]+)"/)?.[1];
    if (!name) {
      // Thick strokes are forms too (arms, legs, straw bundles): back them with an ink stroke.
      const wide = Number(tag.match(/ stroke-width="([^"]+)"/)?.[1] ?? 0);
      if (!t.stroke.outline || wide < 8 || / opacity=/.test(tag) || !/ stroke="@/.test(tag)) return tag;
      return tag.replace(/ stroke="[^"]+"/, ` stroke="${t.color.ink}"`).replace(/ stroke-width="[^"]+"/, ` stroke-width="${Math.round((wide + t.stroke.detail * 2 * weight) * 100) / 100}"`) + tag;
    }
    const size = boundsOf(kind, tag);
    const small = Math.min(size.w, size.h);
    let out = tag;
    // Tiny marks keep their flat tone: shading inside them would only read as noise.
    if (small >= 5) out = out.replace(`fill="${name}"`, `fill="${paint(name)}"`);
    if (t.stroke.outline && !/ (stroke|opacity)=/.test(tag) && !/^@color\.(?!ink)/.test(name) && name !== '@material.skin.shade' && small >= 7 * weight ** 0.5) {
      const heavy = small >= 22 * weight && !name.endsWith('.shade');
      const width = Math.round((heavy ? t.stroke.outline : t.stroke.detail) * weight * 100) / 100;
      out = out.replace(/\/?>$/, ` stroke="${t.color.ink}" stroke-width="${width}" stroke-linejoin="${t.stroke.join}"/>`);
    }
    return out;
  });
  const open = body.indexOf('>') + 1;
  return plain(body.slice(0, open) + (defs.size ? `<defs>${[...defs.values()].join('')}</defs>` : '') + body.slice(open));
}
