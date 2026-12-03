/** Replaces the curves of a path by straight cuts through their middle. Arcs stay, because they belong to circles. */
import { d } from './kit.ts';

const size: Record<string, number> = { M: 2, L: 2, T: 2, H: 1, V: 1, Q: 4, S: 4, C: 6, A: 7, Z: 0 };

export function cut(data: string): string {
  let out = '', x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, before = '';
  for (const [, letter, rest] of data.matchAll(/([a-z])([^a-z]*)/gi)) {
    const cmd = letter.toUpperCase(), rel = letter !== cmd, v = (rest.match(/-?(?:\d*\.\d+|\d+)/g) ?? []).map(Number);
    if (cmd === 'Z') { out += 'Z'; x = sx; y = sy; before = cmd; continue; }
    for (let i = 0; i + size[cmd] <= v.length; i += size[cmd]) {
      const a = v.slice(i, i + size[cmd]), ox = rel ? x : 0, oy = rel ? y : 0, x0 = x, y0 = y;
      if (cmd === 'H') x = ox + a[0]; else if (cmd === 'V') y = oy + a[0]; else { x = ox + a[a.length - 2]; y = oy + a[a.length - 1]; }
      const to = d`L${x} ${y}`;
      if (cmd === 'M') { out += i ? to : d`M${x} ${y}`; if (!i) { sx = x; sy = y; } }
      else if (cmd === 'A') out += d`A${a[0]} ${a[1]} ${a[2]} ${a[3]} ${a[4]} ${x} ${y}`;
      else if (cmd === 'L' || cmd === 'H' || cmd === 'V') out += to;
      else {
        // the point halfway along the curve
        const smooth = /[QTCS]/.test(before) ? [2 * x0 - cx, 2 * y0 - cy] : [x0, y0];
        let mx: number, my: number;
        if (cmd === 'Q' || cmd === 'T') { [cx, cy] = cmd === 'Q' ? [ox + a[0], oy + a[1]] : smooth; mx = (x0 + 2 * cx + x) / 4; my = (y0 + 2 * cy + y) / 4; }
        else { const [ax, ay] = cmd === 'C' ? [ox + a[0], oy + a[1]] : smooth, j = cmd === 'C' ? 2 : 0; cx = ox + a[j]; cy = oy + a[j + 1]; mx = (x0 + 3 * ax + 3 * cx + x) / 8; my = (y0 + 3 * ay + 3 * cy + y) / 8; }
        out += d`L${mx} ${my}` + to;
      }
      before = cmd;
    }
  }
  return out;
}
