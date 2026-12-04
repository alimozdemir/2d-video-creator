/**
 * Small sound tools for the ambience. Every buffer is one loop long and wraps around: events that run past the end
 * continue at the start, and filters are run once over the end of the loop before they write, so the sound has no seam.
 */

/** Seeded random numbers in 0..1 (mulberry32). Sound is as repeatable as the picture. */
export function random(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Runs `step(i, write)` over the last `warm` samples, then over the whole loop: a filter's state at the end flows into the start. */
export function around(n: number, warm: number, step: (i: number, write: boolean) => void): void {
  const w = Math.min(n, Math.round(warm));
  for (let j = 0; j < w; j++) step(n - w + j, false);
  for (let i = 0; i < n; i++) step(i, true);
}

/** Adds `src` into `dst` from `at` on, wrapping at the end. */
export function addAt(dst: Float32Array, at: number, src: Float32Array, gain = 1): void {
  const n = dst.length;
  let k = ((Math.round(at) % n) + n) % n;
  for (let i = 0; i < src.length; i++) { dst[k] += src[i] * gain; if (++k === n) k = 0; }
}

/** Equal-power gains for a position from -1 (left) to 1 (right). */
export function pan(p: number): [number, number] {
  const a = ((Math.max(-1, Math.min(1, p)) + 1) * Math.PI) / 4;
  return [Math.cos(a), Math.sin(a)];
}

/** State-variable filter (Simper's trapezoidal form): stable while its frequency moves. */
export class Svf {
  private ic1 = 0;
  private ic2 = 0;
  private a1 = 0;
  private a2 = 0;
  private a3 = 0;
  private k = 1;
  low = 0;
  band = 0;
  private rate: number;
  constructor(rate: number) { this.rate = rate; }
  /** `q` above 0.5; higher rings more. */
  tune(freq: number, q: number): this {
    const g = Math.tan((Math.PI * Math.min(freq, this.rate * 0.45)) / this.rate);
    this.k = 1 / q;
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
    return this;
  }
  run(x: number): this {
    const v3 = x - this.ic2, v1 = this.a1 * this.ic1 + this.a2 * v3, v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    this.low = v2;
    this.band = v1 * this.k; // unity gain at the center
    return this;
  }
}

/** A loop of white noise. */
export function noise(n: number, rand: () => number): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = rand() * 2 - 1;
  return out;
}

/** Lowpass, in place, without a seam. */
export function lowpass(buf: Float32Array, rate: number, freq: number, q = 0.707): void {
  const f = new Svf(rate).tune(freq, q), out = new Float32Array(buf.length);
  around(buf.length, rate * 0.2, (i, write) => { f.run(buf[i]); if (write) out[i] = f.low; });
  buf.set(out);
}

/**
 * A plain stereo room (after Freeverb): parallel damped combs into allpasses. Returns only the reverberation.
 * `size` 0..1 sets how long it rings, `damp` 0..1 how dull the tail gets.
 */
export function room(left: Float32Array, right: Float32Array, rate: number, { size = 0.75, damp = 0.35 } = {}): [Float32Array, Float32Array] {
  const n = left.length, scale = rate / 44100, spread = Math.round(23 * scale);
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], passes = [556, 441, 341, 225], feedback = 0.7 + 0.28 * size;
  const channel = (input: Float32Array, extra: number) => {
    const out = new Float32Array(n);
    const c = combs.map((len) => ({ buf: new Float32Array(Math.round(len * scale) + extra), pos: 0, store: 0 }));
    const a = passes.map((len) => ({ buf: new Float32Array(Math.round(len * scale) + extra), pos: 0 }));
    around(n, rate * 4, (i, write) => {
      const x = input[i] * 0.015;
      let sum = 0;
      for (const comb of c) {
        const y = comb.buf[comb.pos];
        comb.store = y * (1 - damp) + comb.store * damp;
        comb.buf[comb.pos] = x + comb.store * feedback;
        if (++comb.pos === comb.buf.length) comb.pos = 0;
        sum += y;
      }
      for (const ap of a) {
        const b = ap.buf[ap.pos];
        ap.buf[ap.pos] = sum + b * 0.5;
        if (++ap.pos === ap.buf.length) ap.pos = 0;
        sum = b - sum;
      }
      if (write) out[i] = sum;
    });
    return out;
  };
  return [channel(left, 0), channel(right, spread)];
}

/** Stretches a buffer made at a lower rate to `n` samples, linearly. Filter afterwards to remove the steps. */
export function upsample(src: Float32Array, factor: number, n: number): Float32Array {
  const out = new Float32Array(n), m = src.length;
  for (let i = 0; i < n; i++) {
    const p = i / factor, j = Math.floor(p), f = p - j;
    out[i] = src[j % m] * (1 - f) + src[(j + 1) % m] * f;
  }
  return out;
}
