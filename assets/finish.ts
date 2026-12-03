/**
 * Turns shared artwork into one style.
 *
 * Artwork never sees real colors. It receives tokens whose values are names such as
 * `@material.wood.shade`. `bind` resolves those names when the SVG is finished, and
 * that is where a style's shading rules apply:
 *   flat      the name becomes its color, with ink outlines if the filter asks for them
 *   gradient  tones become soft gradients that meet at `base`
 *   hatch     `shade` becomes hatch lines over `base`, larger forms get ink outlines
 *
 * Every bound asset takes other tokens as a second argument. That is how filters reach all of them.
 */
import type { StyleTokens } from '../styles/schema.ts';
import { themes } from '../styles/themes.ts';
import { cut } from './cut.ts';
import { boundsOf } from './path-bounds.ts';

type Asset<P> = (params?: P) => string;

/** Materials that stay clean in hatched styles. */
const NO_HATCH = /^@material\.(snow|ceramic|paper|skin)\./;
const GROUND = /^@material\.(cobble|granite)\./;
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

/** Draws with the style's own tokens, or with the same style dressed in a filter. */
export type Drawable<A extends Record<string, Asset<any>>> = { [K in keyof A]: (params?: Parameters<A[K]>[0], tokens?: StyleTokens) => string };

export function bind<A extends Record<string, Asset<any>>>(tokens: StyleTokens, art: (t: StyleTokens) => A): Drawable<A> {
  const ready = new Map<StyleTokens, { table: Map<string, string>; drawn: A }>();
  const drawWith = (t: StyleTokens) => {
    if (!ready.has(t)) { const table = new Map<string, string>(); ready.set(t, { table, drawn: art(nameColors(t, '@', table)) }); }
    return ready.get(t)!;
  };
  return Object.fromEntries(Object.keys(drawWith(tokens).drawn).map((k) => [k, (params?: unknown, t = tokens) => { const { table, drawn } = drawWith(t); return finish(t, table, drawn[k](params)); }])) as Drawable<A>;
}

/** A theme's way with corners and curves. Light stays round, and so do people and animals. */
function reshape(t: StyleTokens, source: string): string {
  const { corners, cut: straight } = themes[t.theme];
  if (corners === 1 && !straight) return source;
  const person = /data-rig="(torso|\w+-chest)"/.test(source);
  return source.replace(/<(rect|path)\b[^>]*>/g, (tag, kind: string) => {
    if (kind === 'rect') return tag.replace(/ rx="([^"]+)"/, (_, v: string) => ` rx="${Math.round(Number(v) * corners * 100) / 100}"`);
    if (!straight || person || / fill="(none|@color\.(?!ink)[^"]*)"/.test(tag)) return tag;
    return tag.replace(/ d="([^"]+)"/, (_, data: string) => ` d="${cut(data)}"`);
  });
}

function finish(t: StyleTokens, table: Map<string, string>, drawing: string): string {
  const source = reshape(t, drawing);
  const color = (name: string) => table.get(name)!;
  const plain = (s: string) => s.replace(/@[\w.]+/g, color);
  if (t.shading.mode === 'flat' && !t.stroke.outline) return plain(source);

  const [, , w, h] = source.match(/viewBox="([^"]+)"/)![1].split(' ').map(Number);
  // A drawing full of people says `data-ink`, so that its lines match the people around it.
  // Line weights grow with the asset, so a house drawn small still shows its hatching, and shrink for things as small as a cup.
  const least = Number(source.match(/ data-ink="(\d+)"/)?.[1] ?? Math.min(w, h)), weight = least < 40 ? Math.max(0.25, least / 40) : Math.min(3, Math.max(1, least / 160));
  const id = (name: string) => `${t.name}${Math.round(weight * 100)}-${name.slice(1).replaceAll('.', '-')}`;
  const defs = new Map<string, string>();

  const paint = (name: string): string => {
    const tone = name.match(TONE);
    if (!tone || t.shading.mode === 'flat') return color(name);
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
    if (small >= Math.min(5, 5 * weight)) out = out.replace(`fill="${name}"`, `fill="${paint(name)}"`);
    if (t.stroke.outline && !/ (stroke|opacity)=/.test(tag) && !/^@color\.(?!ink)/.test(name) && name !== '@material.skin.shade' && small >= 7 * weight ** 0.5) {
      const heavy = small >= 22 * weight && !name.endsWith('.shade');
      // paving is hundreds of small stones: full lines would turn the ground black
      const width = Math.round((heavy ? t.stroke.outline : t.stroke.detail) * weight * (GROUND.test(name) && !heavy ? 0.45 : 1) * 100) / 100;
      out = out.replace(/\/?>$/, ` stroke="${t.color.ink}" stroke-width="${width}" stroke-linejoin="${t.stroke.join}"/>`);
    }
    return out;
  });
  const open = body.indexOf('>') + 1;
  return plain(body.slice(0, open) + (defs.size ? `<defs>${[...defs.values()].join('')}</defs>` : '') + body.slice(open));
}
