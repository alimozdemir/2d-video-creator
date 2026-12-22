/**
 * A wood fire of any length from a short recording. Looped as it is, 17 seconds give themselves away: the same loud pop comes back
 * four times a minute. So the recording is cut into pieces of a few seconds, laid in a new order, every piece at a slightly
 * different speed and half of them mirrored. They cross over where nothing crackles, and the last piece runs into the first.
 */
import { around, random, Svf } from './dsp.ts';

/** Seconds two pieces overlap. */
const cross = 0.45;

/** One loop of fire, left and right. Its level is that of the recording. */
export function fire(n: number, rate: number, recording: [Float32Array, Float32Array], seed = 5): [Float32Array, Float32Array] {
  const rand = random(seed), [srcL, srcR] = recording, x = Math.round(cross * rate);
  // the first and last second of the recording fade in and out
  const from = Math.round(1.3 * rate), to = srcL.length - Math.round(0.6 * rate);
  if (to - from < 8 * rate) throw new Error('The fire recording is too short: at least 10 seconds are needed');
  const count = Math.max(2, Math.round(n / rate / 4.6)), weights = Array.from({ length: count }, () => 0.7 + 0.6 * rand()), whole = weights.reduce((a, b) => a + b, 0);
  const edges = [0];
  for (const w of weights) edges.push(edges.at(-1)! + (w / whole) * n);

  const crackle = crackles(srcL, srcR, rate), out: [Float32Array, Float32Array] = [new Float32Array(n), new Float32Array(n)], used: [number, number][] = [];
  for (let k = 0; k < count; k++) {
    const start = Math.round(edges[k]), len = Math.round(edges[k + 1]) - start + x, speed = 0.95 + 0.1 * rand(), span = len * speed, mirrored = rand() < 0.5;
    // of some places in the recording, the one that was not just heard and is calm where the pieces cross
    let best = from, least = Infinity;
    for (let c = 0; c < 40; c++) {
      const at = from + rand() * (to - from - span), overlap = used.slice(-2).reduce((sum, [a, b], i) => sum + (i + 1) * Math.max(0, Math.min(b, at + span) - Math.max(a, at)) / span, 0);
      const cost = 3 * overlap + crackle(at, at + x) + crackle(at + span - x, at + span);
      if (cost < least) { least = cost; best = at; }
    }
    used.push([best, best + span]);
    for (let i = 0; i < len; i++) {
      // equal power, for the roar of two pieces is not the same roar
      const gain = i < x ? Math.sin((Math.PI / 2) * (i / x)) : i >= len - x ? Math.cos((Math.PI / 2) * ((i - len + x) / x)) : 1, at = best + i * speed, j = (start + i) % n;
      out[mirrored ? 1 : 0][j] += between(srcL, at) * gain;
      out[mirrored ? 0 : 1][j] += between(srcR, at) * gain;
    }
  }

  // the recording is mostly roar; a small stove across the room is mostly crackle
  for (const ch of out) {
    const body = new Svf(rate).tune(190, 0.6), rumble = new Svf(rate).tune(60, 0.707), copy = ch.slice();
    around(n, rate * 0.5, (i, write) => {
      body.run(copy[i]);
      const y = copy[i] - 0.8 * (body.low + body.band);
      rumble.run(y);
      if (write) ch[i] = y - rumble.low - rumble.band;
    });
    // a loud pop is startling in a quiet room: above four times the usual level it is held back, and it never passes eight
    let sum = 0;
    for (let i = 0; i < n; i++) sum += ch[i] * ch[i];
    const knee = 4 * Math.sqrt(sum / n);
    for (let i = 0; i < n; i++) { const a = Math.abs(ch[i]); if (a > knee) ch[i] = Math.sign(ch[i]) * knee * (1 + Math.tanh(a / knee - 1)); }
  }
  return out;
}

/** How loud the loudest crackle is between two samples, against the usual one. */
function crackles(l: Float32Array, r: Float32Array, rate: number): (a: number, b: number) => number {
  const step = 256, top = new Float32Array(Math.ceil(l.length / step)), low = new Svf(rate).tune(2000, 0.707);
  for (let i = 0; i < l.length; i++) {
    const x = l[i] + r[i], j = Math.floor(i / step);
    low.run(x);
    top[j] = Math.max(top[j], Math.abs(x - low.low - low.band));
  }
  const usual = top.slice().sort()[Math.floor(top.length * 0.9)] || 1;
  return (a, b) => { let most = 0; for (let j = Math.floor(a / step); j <= b / step && j < top.length; j++) most = Math.max(most, top[j]); return most / usual; };
}

/** The recording between two samples (Catmull-Rom). */
function between(src: Float32Array, at: number): number {
  const i = Math.floor(at), f = at - i, a = src[i - 1] ?? 0, b = src[i] ?? 0, c = src[i + 1] ?? 0, d = src[i + 2] ?? 0;
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}
