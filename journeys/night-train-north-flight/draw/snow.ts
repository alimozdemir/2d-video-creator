/**
 * The snow of the valley floor, as two sheets that repeat on all sides: `art/snow-field.webp` (24 m wide: drifts the wind made, worked out here) and
 * `art/snow-powder.webp` (2.4 m wide: how lumps, crumbs and crust catch the light, 0.5 on the whole; from `art/gen/crust.png`, a generated picture).
 * The height of the drifts is red * 256 + green, from 0 to 65535 over the metres in `snow.json`. Run: node journeys/night-train-north-flight/draw/snow.ts [preview.png]
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { read, write } from '../../../tools/gen/raster.ts';

const art = (f: string) => fileURLToPath(new URL(`../art/${f}`, import.meta.url)), N = 1024, FIELD = 24;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a: number, b: number, x: number) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const hash = (x: number, y: number, s: number) => { let n = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801 | 0) ^ Math.imul(s, 958282501); n = Math.imul(n ^ (n >>> 15), 2246822519 | 0); n ^= n >>> 13; n = Math.imul(n, 3266489917 | 0); n ^= n >>> 16; return (n >>> 0) / 4294967296; };
/** Smooth noise that repeats after `nx` and `ny` cells; u and v from 0 to 1 over the picture. About -0.7 to 0.7. */
function noise(u: number, v: number, nx: number, ny: number, s: number): number {
  const x = u * nx, y = v * ny, i = Math.floor(x), k = Math.floor(y), fx = x - i, fy = y - k, q = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), w = (a: number, n: number) => ((a % n) + n) % n;
  const g = (a: number, b: number) => { const r = hash(w(i + a, nx), w(k + b, ny), s) * 6.2832; return Math.cos(r) * (fx - a) + Math.sin(r) * (fy - b); };
  const a = g(0, 0), b = g(1, 0), c = g(0, 1), d = g(1, 1), ux = q(fx), uy = q(fy); return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
/** The same without the net it is made on showing: two nets, one of them turned. */
const turned = (u: number, v: number, n: number, s: number) => noise(u + 2 * v, v - u, n, n, s) + noise(u - v, v + 2 * u, n, n, s + 50);
const each = (f: (u: number, v: number, x: number, y: number) => number) => { const h = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = f(x / N, y / N, x, y); return h; };
const at = (h: Float32Array, x: number, y: number) => { const i = Math.floor(x), k = Math.floor(y), fx = x - i, fy = y - k, a = i & (N - 1), b = (i + 1) & (N - 1), c = (k & (N - 1)) * N, d = ((k + 1) & (N - 1)) * N; return (h[c + a] * (1 - fx) + h[c + b] * fx) * (1 - fy) + (h[d + a] * (1 - fx) + h[d + b] * fx) * fy; };

// ---- drifts: soft heaps that the wind pushes along x, the higher the faster, until they break over into sharp edges on their lee side
function field(): Float32Array {
  const m = N / FIELD, warp = each((u, v) => noise(u, v, 3, 3, 5) * 0.09 + noise(u, v, 7, 7, 6) * 0.03), warp2 = each((u, v) => noise(u, v, 3, 3, 15) * 0.09 + noise(u, v, 7, 7, 16) * 0.03);
  const rough = each((u, v) => smooth(-0.12, 0.30, noise(u, v, 3, 4, 21) + 0.4 * noise(u, v, 8, 9, 22)));
  let h = each((u, v, x, y) => {
    const k = y * N + x, U = u + warp[k], V = v + warp2[k], r = rough[k];
    return 0.30 * noise(U, V, 3, 4, 1) + 0.17 * noise(U, V, 5, 9, 2) + (0.25 + 0.9 * r) * (0.085 * noise(U, V, 11, 19, 3) + 0.040 * noise(U, V, 21, 37, 4)) + r * 0.016 * noise(U, V, 43, 71, 8);
  });
  for (let step = 0; step < 26; step++) { // the push, and what is too steep slides down
    const o = h; h = each((_u, _v, x, y) => at(o, x - (o[y * N + x] + 0.10) * 0.26 * m, y));
    for (let r = 0; r < 2; r++) { const p = h; h = each((_u, _v, x, y) => { const c = p[y * N + x]; let s = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const d = p[((y + b) & (N - 1)) * N + ((x + a) & (N - 1))] - c, most = 0.95 / m; if (d > most) s += (d - most) * 0.24; else if (d < -most) s += (d + most) * 0.24; } return c + s; }); }
  }
  // grooves along the wind where the snow is hard, and the small ripples of the soft places
  return each((u, v, x, y) => {
    const k = y * N + x, r = rough[k], U = u + warp[k] * 0.4, V = v + warp2[k] * 0.4, up = clamp((h[y * N + ((x + 3) & (N - 1))] - h[y * N + ((x - 3) & (N - 1))]) * 1.6 * m / 6 + 0.5);
    return h[k] + r * up * (0.022 * noise(U, V, 13, 61, 31) + 0.012 * noise(U, V, 29, 127, 32)) + 0.004 * (1 - 0.5 * r) * (turned(U, V, 23, 35) + turned(U, V, 41, 36) * 0.6) + 0.0022 * turned(U, V, 83, 37);
  });
}

// ---- the surface: a picture of real snow, made to repeat, with an even brightness on the whole. Its light comes from above, a little from the right
function powder(): Float32Array {
  const S = 1200, G = S - N, p = read(art('gen/crust.png'), { width: S, height: S }), raw = (x: number, y: number) => p.data[(y * S + x) * 4 + 1] / 255;
  // the edges run into each other over a broad seam
  const side = (i: number) => (i < G ? smooth(0, 1, i / G) : 1), lit = each((_u, _v, x, y) => {
    const a = side(x), b = side(y), w = [a * b, (1 - a) * b, a * (1 - b), (1 - a) * (1 - b)], v = [raw(x, y), a < 1 ? raw(x + N, y) : 0, b < 1 ? raw(x, y + N) : 0, a < 1 && b < 1 ? raw(x + N, y + N) : 0], n = Math.hypot(...w);
    return w.reduce((s, q, i) => s + q * (v[i] - 0.68), 0) / n;
  });
  let mean = lit; for (const step of [1, 2, 4, 8, 16, 32, 64]) for (const [a, b] of [[step, 0], [0, step]]) { const o = mean; mean = each((_u, _v, x, y) => (o[y * N + x] * 2 + o[((y + b) & (N - 1)) * N + ((x + a) & (N - 1))] + o[((y - b) & (N - 1)) * N + ((x - a) & (N - 1))]) / 4); }
  return lit.map((x, i) => x - mean[i] * 0.85);
}
function light(name: string, h: Float32Array) {
  const far = Math.sqrt(h.reduce((s, x) => s + x * x, 0) / h.length), data = new Uint8ClampedArray(N * N * 4); h.forEach((x, i) => { const v = 127.5 + (x / far) * 34; data.set([v, v, v, 255], i * 4); });
  write({ width: N, height: N, data }, art(`${name}.webp`), { lossy: 92 }); return data;
}

function save(name: string, h: Float32Array, wide: number, most: number) {
  // most: how steep it is on the whole (the root of the mean square)
  const m = N / wide; let sum = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = h[y * N + x]; sum += (h[y * N + ((x + 1) & (N - 1))] - c) ** 2 + (h[((y + 1) & (N - 1)) * N + x] - c) ** 2; }
  const steep = Math.sqrt(sum / N / N) * m, k = most / steep; let low = Infinity, high = -Infinity; h = h.map((x) => x * k); for (const x of h) { low = Math.min(low, x); high = Math.max(high, x); }
  const data = new Uint8ClampedArray(N * N * 4); h.forEach((x, i) => { const v = Math.round(((x - low) / (high - low)) * 65535); data[i * 4] = v >> 8; data[i * 4 + 1] = v & 255; data[i * 4 + 3] = 255; });
  write({ width: N, height: N, data }, art(`${name}.webp`)); console.log(name, `${wide} m wide, ${(high - low).toFixed(3)} m high, steepness ${steep.toFixed(3)} -> ${most}`); return { h, wide, high: +(high - low).toFixed(4) };
}
/** How it looks under a low moon, to judge it without the ride. */
function preview(sheets: { h: Float32Array; wide: number }[], file: string) {
  const data = new Uint8ClampedArray(N * N * 4 * sheets.length), az = 0.6, rise = 0.42, l = [Math.cos(az) * Math.cos(rise), Math.sin(az) * Math.cos(rise), Math.sin(rise)];
  sheets.forEach(({ h, wide }, s) => { const m = N / wide; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = h[y * N + x], gx = (at(h, x + 1, y) - at(h, x - 1, y)) * m / 2, gy = (at(h, x, y + 1) - at(h, x, y - 1)) * m / 2, d = Math.max(0, (l[2] - gx * l[0] - gy * l[1]) / Math.hypot(gx, gy, 1)) / l[2]; let see = 1;
    for (let i = 1; i < 40; i++) { const r = i * 1.3, up = c + (r / m) * Math.tan(rise) - at(h, x + Math.cos(az) * r, y + Math.sin(az) * r); see = Math.min(see, clamp(1 + up * m * 0.45)); }
    const e = [0.218, 0.263, 0.35].map((q, i) => (q * d * see + [0.0165, 0.029, 0.079][i]) ** (1 / 2.2) * 255), o = (y * N * sheets.length + s * N + x) * 4; data.set([...e, 255], o);
  } }); write({ width: N * sheets.length, height: N, data }, file);
}
const a = save('snow-field', field(), FIELD, 0.17); light('snow-powder', powder());
writeFileSync(art('snow.json'), `${JSON.stringify({ field: a.high })}\n`);
if (process.argv[2]) preview([a], process.argv[2]);
