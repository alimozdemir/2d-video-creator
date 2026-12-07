/**
 * Pixel work on generated pictures, in node: decode and encode through ffmpeg, everything else on raw RGBA.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface Raster { width: number; height: number; data: Uint8ClampedArray }

const ffmpeg = process.env.FFMPEG ?? 'ffmpeg';
const ffprobe = process.env.FFPROBE ?? 'ffprobe';

function run(cmd: string, args: string[], input?: Buffer): Buffer {
  const r = spawnSync(cmd, args, { input, maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new Error(`${cmd} failed: ${r.stderr?.toString().slice(-600)}`);
  return r.stdout;
}

export function size(file: string): { width: number; height: number } {
  const [width, height] = run(ffprobe, ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file]).toString().trim().split(',').map(Number);
  return { width, height };
}

/** Decodes a file or encoded bytes, optionally scaled to `to` (one side may be 0 to keep the aspect). */
export function read(source: string | Buffer, to?: { width?: number; height?: number }): Raster {
  let dir: string | undefined, file = source as string;
  if (typeof source !== 'string') { dir = mkdtempSync(join(tmpdir(), 'gen-')); file = join(dir, 'in'); writeFileSync(file, source); }
  try {
    const src = size(file);
    let width = to?.width || 0, height = to?.height || 0;
    if (!width && !height) ({ width, height } = src);
    else if (!width) width = Math.round(src.width * height / src.height);
    else if (!height) height = Math.round(src.height * width / src.width);
    const data = run(ffmpeg, ['-v', 'error', '-i', file, '-vf', `scale=${width}:${height}:flags=lanczos`, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-']);
    return { width, height, data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length) };
  } finally {
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
}

/** Writes .png or .webp (with alpha). `lossy` (0..100) makes a smaller .webp, for paintings that need no exact pixels. */
export function write(r: Raster, file: string, { lossy }: { lossy?: number } = {}): void {
  const codec = file.endsWith('.webp') ? ['-c:v', 'libwebp', ...(lossy ? ['-lossless', '0', '-quality', String(lossy), '-alpha_quality', '100'] : ['-lossless', '1', '-quality', '80']), '-pix_fmt', lossy ? 'yuva420p' : 'bgra'] : ['-pix_fmt', 'rgba'];
  run(ffmpeg, ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${r.width}x${r.height}`, '-i', '-', ...codec, '-frames:v', '1', file], Buffer.from(r.data.buffer, r.data.byteOffset, r.data.length));
}

export function png(r: Raster): Buffer {
  return run(ffmpeg, ['-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${r.width}x${r.height}`, '-i', '-', '-f', 'image2pipe', '-c:v', 'png', '-'], Buffer.from(r.data.buffer, r.data.byteOffset, r.data.length));
}

/** Re-encodes a picture as a high-quality JPEG. */
export function jpeg(bytes: Buffer): Buffer {
  return run(ffmpeg, ['-v', 'error', '-i', '-', '-q:v', '2', '-f', 'image2pipe', '-c:v', 'mjpeg', '-'], bytes);
}

export function crop(r: Raster, x: number, y: number, width: number, height: number): Raster {
  x = Math.max(0, Math.round(x)); y = Math.max(0, Math.round(y));
  width = Math.min(Math.round(width), r.width - x); height = Math.min(Math.round(height), r.height - y);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let j = 0; j < height; j++) data.set(r.data.subarray(((y + j) * r.width + x) * 4, ((y + j) * r.width + x + width) * 4), j * width * 4);
  return { width, height, data };
}

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Makes a flat backdrop see-through, as a green screen is keyed: by how much its own channel (green for a green backdrop)
 * stands above the other two, so motion-blurred and soft edges get partial alpha instead of a green fringe. The backdrop
 * color is read from the picture itself (the median of its top rows, or of its whole border), since a model never paints it
 * exactly as asked. Partly see-through pixels are unmixed from it, and no pixel keeps more of its hue than the others
 * (despill), so the subject should not itself be strongly that color.
 */
export function key(r: Raster, { from = 'top', soft = [0.15, 0.7] }: { from?: 'top' | 'border'; soft?: [number, number] } = {}): { raster: Raster; color: [number, number, number] } {
  const { width: w, height: h, data } = r, rows = Math.max(2, Math.round(h * 0.03)), samples: number[][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x += 3) {
    const edge = y < rows || (from === 'border' && (x < rows || x >= w - rows || y >= h - rows));
    if (edge) samples.push([data[(y * w + x) * 4], data[(y * w + x) * 4 + 1], data[(y * w + x) * 4 + 2]]);
  }
  const median = (i: number) => samples.map((s) => s[i]).sort((a, b) => a - b)[samples.length >> 1];
  const k: [number, number, number] = [median(0), median(1), median(2)];
  const top = k.indexOf(Math.max(...k)), [o1, o2] = [0, 1, 2].filter((c) => c !== top);
  const strength = k[top] - Math.max(k[o1], k[o2]);
  if (strength < 60) throw new Error(`The backdrop (rgb ${k.join(', ')}) is not a strong flat color, so it cannot be keyed`);
  const out = new Uint8ClampedArray(data);
  for (let i = 0; i < out.length; i += 4) {
    const excess = out[i + top] - Math.max(out[i + o1], out[i + o2]);
    const a = 1 - smooth(soft[0] * strength, soft[1] * strength, excess);
    if (a < 1 && a > 0.02) for (let c = 0; c < 3; c++) out[i + c] = (out[i + c] - (1 - a) * k[c]) / a;
    if (excess > 0) out[i + top] = Math.min(out[i + top], Math.max(out[i + o1], out[i + o2]));
    out[i + 3] = Math.round(a * 255);
  }
  return { raster: { width: w, height: h, data: out }, color: k };
}

const wrap = (x: number, w: number) => ((x % w) + w) % w;

/** A full-height stretch `width` px wide from `x0` of a strip that loops, so it may run over its end into its start. */
export function cropWrap(r: Raster, x0: number, width: number): Raster {
  const data = new Uint8ClampedArray(width * r.height * 4);
  for (let x = 0; x < width; x++) { const sx = wrap(x0 + x, r.width); for (let y = 0; y < r.height; y++) data.set(r.data.subarray((y * r.width + sx) * 4, (y * r.width + sx) * 4 + 4), (y * width + x) * 4); }
  return { width, height: r.height, data };
}

/** Cross-fades the last `blend` px of a picture into its first ones, so it loops; it comes out `blend` px narrower. */
export function loopEnds(r: Raster, blend: number): Raster {
  const width = r.width - blend, data = new Uint8ClampedArray(width * r.height * 4);
  for (let y = 0; y < r.height; y++) for (let x = 0; x < width; x++) {
    const o = (y * width + x) * 4, a = (y * r.width + x) * 4;
    if (x >= blend) { data.set(r.data.subarray(a, a + 4), o); continue; }
    const f = (x + 0.5) / blend, b = (y * r.width + width + x) * 4;
    for (let c = 0; c < 4; c++) data[o + c] = r.data[b + c] * (1 - f) + r.data[a + c] * f;
  }
  return { width, height: r.height, data };
}

/** Places `r` in the middle of a larger canvas filled with `color`. */
export function pad(r: Raster, width: number, height: number, color: [number, number, number]): { raster: Raster; x: number; y: number } {
  const x = Math.floor((width - r.width) / 2), y = Math.floor((height - r.height) / 2), data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set([...color, 255], i);
  for (let j = 0; j < r.height; j++) data.set(r.data.subarray(j * r.width * 4, (j + 1) * r.width * 4), ((y + j) * width + x) * 4);
  return { raster: { width, height, data }, x, y };
}

/**
 * Grows the colors of the opaque pixels `px` pixels out into the see-through ones, and makes those opaque.
 * For a picture that is used through someone else's alpha: where the two outlines differ a little, it shows color, not backdrop.
 */
export function bleed(r: Raster, px: number): Raster {
  const { width: w, height: h } = r, out = new Uint8ClampedArray(r.data);
  let filled = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) filled[i] = out[i * 4 + 3] >= 128 ? 1 : 0;
  for (let i = 0; i < w * h; i++) if (filled[i]) out[i * 4 + 3] = 255;
  for (let pass = 0; pass < px; pass++) {
    const next = filled.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (filled[i]) continue;
      let n = 0, rr = 0, gg = 0, bb = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= w || Y >= h || !filled[Y * w + X]) continue;
        const j = (Y * w + X) * 4;
        rr += out[j]; gg += out[j + 1]; bb += out[j + 2]; n++;
      }
      if (n) { out.set([rr / n, gg / n, bb / n, 255], i * 4); next[i] = 1; }
    }
    filled = next;
  }
  return { width: w, height: h, data: out };
}
