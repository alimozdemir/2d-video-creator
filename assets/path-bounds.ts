/** Approximate size of a drawn element, from its attributes. Curves use their control points. */
export function boundsOf(kind: string, tag: string): { w: number; h: number } {
  const n = (name: string) => Number(tag.match(new RegExp(` ${name}="([^"]+)"`))?.[1] ?? 0);
  if (kind === 'rect') return { w: n('width'), h: n('height') };
  if (kind === 'circle') return { w: n('r') * 2, h: n('r') * 2 };
  if (kind === 'ellipse') return { w: n('rx') * 2, h: n('ry') * 2 };

  const data = tag.match(/ d="([^"]+)"/)?.[1] ?? '';
  const size: Record<string, number> = { M: 2, L: 2, T: 2, H: 1, V: 1, Q: 4, S: 4, C: 6, A: 7, Z: 0 };
  let x = 0, y = 0, sx = 0, sy = 0;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  const see = (px: number, py: number) => {
    x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
  };
  for (const [, letter, rest] of data.matchAll(/([a-z])([^a-z]*)/gi)) {
    const cmd = letter.toUpperCase(), rel = letter !== cmd;
    const v = (rest.match(/-?(?:\d*\.\d+|\d+)/g) ?? []).map(Number);
    if (cmd === 'Z') { x = sx; y = sy; continue; }
    for (let i = 0; i + size[cmd] <= v.length; i += size[cmd]) {
      const a = v.slice(i, i + size[cmd]), ox = rel ? x : 0, oy = rel ? y : 0;
      if (cmd === 'H') x = ox + a[0];
      else if (cmd === 'V') y = oy + a[0];
      else {
        if (cmd !== 'A') for (let j = 0; j < a.length - 2; j += 2) see(ox + a[j], oy + a[j + 1]);
        x = ox + a[a.length - 2];
        y = oy + a[a.length - 1];
      }
      see(x, y);
      if (cmd === 'M' && i === 0) { sx = x; sy = y; }
    }
  }
  return x1 < x0 ? { w: 0, h: 0 } : { w: x1 - x0, h: y1 - y0 };
}
