/** Cuts a window hole into a flat painting: alpha 0 inside the hole, except where a keep rule finds something in front of the glass. */
import type { Cut, Point } from './types.ts';

/** Signed distance to a convex polygon with rounded corners: negative inside. */
export function roundedPolygon(hole: Point[], radius: number): (x: number, y: number) => number {
  const n = hole.length;
  // wind counterclockwise in y-down pixels, so inward normals are consistent
  const area = hole.reduce((s, [x, y], i) => { const [u, v] = hole[(i + 1) % n]; return s + x * v - u * y; }, 0);
  const pts = area < 0 ? [...hole].reverse() : hole;
  // move every edge inward by the radius and intersect neighbors: the rounded shape is that inset polygon grown by the radius
  const lines = pts.map((p, i) => {
    const q = pts[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy);
    const nx = -dy / len, ny = dx / len; // inward for this winding
    return { p: [p[0] + nx * radius, p[1] + ny * radius], d: [dx, dy] };
  });
  const inset = lines.map((a, i) => {
    const b = lines[(i + n - 1) % n];
    const den = a.d[0] * b.d[1] - a.d[1] * b.d[0];
    const t = ((b.p[0] - a.p[0]) * b.d[1] - (b.p[1] - a.p[1]) * b.d[0]) / den;
    return [a.p[0] + a.d[0] * t, a.p[1] + a.d[1] * t] as Point;
  });
  return (x, y) => {
    let d = Infinity, inside = true;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = inset[i], [bx, by] = inset[(i + 1) % n];
      const ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
      const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
      d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
      if (ex * wy - ey * wx < 0) inside = false;
    }
    return (inside ? -d : d) - radius;
  };
}

const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How strongly a pixel belongs to what hangs in front of the glass, 0..1. */
const rules = {
  warm: (r: number, g: number, b: number) => smooth(35, 70, r - b) * smooth(90, 130, r),
  dark: (r: number, g: number, b: number) => Math.max(smooth(95, 65, 0.3 * r + 0.59 * g + 0.11 * b), smooth(30, 60, Math.max(r, g) - b)),
  colorful: (r: number, g: number, b: number) => smooth(25, 55, Math.max(r, g) - b),
  red: (r: number, g: number, b: number) => smooth(40, 75, r - Math.max(g, b)),
};

/** Writes the cut into the alpha of `pixels` (RGBA, `width` wide), in place. */
export function applyCut(pixels: Uint8ClampedArray, width: number, height: number, cut: Cut): void {
  const holes = (Array.isArray(cut.hole[0]?.[0]) ? cut.hole : [cut.hole]) as Point[][];
  // panes lie apart (glazing bars between them), so each is cut on its own
  for (const hole of holes) cutOne(pixels, width, height, hole, cut);
}

function cutOne(pixels: Uint8ClampedArray, width: number, height: number, hole: Point[], cut: Cut): void {
  const sdf = roundedPolygon(hole, cut.radius ?? 0), feather = Math.max(0.5, cut.feather ?? 1);
  const xs = hole.map((p) => p[0]), ys = hole.map((p) => p[1]);
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - feather)), x1 = Math.min(width, Math.ceil(Math.max(...xs) + feather));
  const y0 = Math.max(0, Math.floor(Math.min(...ys) - feather)), y1 = Math.min(height, Math.ceil(Math.max(...ys) + feather));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const inside = smooth(feather, -feather, sdf(x + 0.5, y + 0.5));
    if (inside <= 0) continue;
    const i = (y * width + x) * 4, r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    let keep = 0;
    for (const k of cut.keep ?? []) {
      const { x: kx, y: ky, width: kw, height: kh } = k.rect;
      if (x >= kx && x < kx + kw && y >= ky && y < ky + kh) keep = Math.max(keep, rules[k.where](r, g, b));
    }
    pixels[i + 3] = Math.round(pixels[i + 3] * (1 - inside * (1 - keep)));
  }
}
