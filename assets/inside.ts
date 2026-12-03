/** Puts finished drawings into a larger one, e.g. a walker into a walker with a dog. */
import { d, g } from './kit.ts';

/** Everything between the svg tags. Ids are already unique. */
export const inside = (art: string) => art.slice(art.indexOf('>') + 1, art.lastIndexOf('</svg>'));
export const placed = (art: string, x: number, y = 0) => g(inside(art), { transform: d`translate(${x} ${-y})` });

/** Where a part turns, in the coordinates of the drawing, y up. Understands the scale that people have around them. */
export function pivotOf(art: string, part: string): [number, number] {
  const at = art.match(new RegExp(`data-rig="${part}" data-pivot="([^"]+)"`)), k = Number(art.match(/<g transform="scale\(([^)]+)\)"/)?.[1] ?? 1);
  if (!at) throw new Error(`no part "${part}"`);
  const [x, y] = at[1].split(',').map(Number);
  return [x * k, -y * k];
}

/** Gives every part of a drawing its own name, and hangs loose parts on `parent`. */
export const renamed = (art: string, prefix: string, parent?: string) => art.replace(/ data-rig="([^"]+)"/g, ` data-rig="${prefix}$1"`).replace(/ data-parent="([^"]+)"/g, ` data-parent="${prefix}$1"`)
  .replace(new RegExp(` data-rig="${prefix}torso" data-pivot="([^"]+)"(?! data-parent)`, 'g'), (tag) => (parent ? `${tag} data-parent="${parent}"` : tag));
