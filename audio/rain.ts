/**
 * Light rain in a garden, heard through an open door: made from nothing but seeded noise, so it is the same on every run.
 * What makes it rain and not hiss are the drops: a far, soft wash of all of them together, a fine patter of thousands of small
 * ones, dull taps on leaves, and now and then a drop that plinks into a puddle.
 */
import { addAt, around, lowpass, noise, pan, random, room, Svf } from './dsp.ts';

/** One loop of rain, left and right. Its level is arbitrary: the caller sets it. */
export function rain(n: number, rate: number, seed = 41): [Float32Array, Float32Array] {
  const left = new Float32Array(n), right = new Float32Array(n), sendL = new Float32Array(n), sendR = new Float32Array(n), seconds = n / rate;
  const add = ([l, r]: [Float32Array, Float32Array], level: number, send: number) => {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += l[i] * l[i] + r[i] * r[i];
    const gain = level / (Math.sqrt(sum / (2 * n)) || 1);
    for (let i = 0; i < n; i++) { left[i] += l[i] * gain; right[i] += r[i] * gain; sendL[i] += l[i] * gain * send; sendR[i] += r[i] * gain * send; }
  };

  add(wash(n, rate, seed), 1, 0);
  // [drops a second, pitch from, to, seconds to fade from, to, ring of the band]
  add(drops(n, rate, seed + 1, 700 * seconds, (rand) => tick(rate, rand, 1500 + 3000 * rand(), 0.0015 + 0.0035 * rand(), 1.6)), 0.75, 0.15);
  add(drops(n, rate, seed + 2, 16 * seconds, (rand) => tick(rate, rand, 600 + 1300 * rand(), 0.004 + 0.007 * rand(), 1.8)), 0.4, 0.3);
  add(drops(n, rate, seed + 3, 2.2 * seconds, (rand) => plink(rate, rand)), 0.16, 0.5);

  const [rl, rr] = room(sendL, sendR, rate, { size: 0.3, damp: 0.6 });
  for (let i = 0; i < n; i++) { left[i] += rl[i]; right[i] += rr[i]; }
  // out in the garden, not at the ear: the air takes the sharpest highs, which leaves them to whatever crackles in the room
  lowpass(left, rate, 5500, 0.6);
  lowpass(right, rate, 5500, 0.6);
  return [left, right];
}

/** All the far drops at once: soft noise without lows or hiss, its strength wandering a little as the shower does. */
function wash(n: number, rate: number, seed: number): [Float32Array, Float32Array] {
  const shared = noise(n, random(seed + 10)), rand = random(seed + 20), seconds = n / rate;
  // whole cycles in the loop, about 9 to 40 s each
  const waves = [40, 23, 14, 9].map((s) => ({ cycles: Math.max(1, Math.round(seconds / s)), at: rand() * Math.PI * 2 }));
  const channel = (own: Float32Array) => {
    const out = new Float32Array(n), high = new Svf(rate).tune(420, 0.6), soft = new Svf(rate).tune(3400, 0.5);
    let level = 1;
    around(n, rate * 0.5, (i, write) => {
      if (i % 64 === 0) level = 1 + 0.06 * waves.reduce((sum, w) => sum + Math.sin((2 * Math.PI * w.cycles * i) / n + w.at), 0);
      const x = shared[i] * 0.45 + own[i] * 0.9;
      high.run(x);
      soft.run(x - high.low - high.band);
      if (write) out[i] = soft.low * level;
    });
    return out;
  };
  return [channel(noise(n, random(seed + 11))), channel(noise(n, random(seed + 12)))];
}

/** `count` drops scattered over the loop and across the width; most are far and faint, few are near. */
function drops(n: number, rate: number, seed: number, count: number, make: (rand: () => number) => Float32Array): [Float32Array, Float32Array] {
  const left = new Float32Array(n), right = new Float32Array(n), rand = random(seed);
  for (let k = 0; k < count; k++) {
    const level = Math.min(2.6, -Math.log(1 - rand() * 0.999)), [gl, gr] = pan((rand() * 2 - 1) * 0.85), at = rand() * n, late = (rand() - 0.5) * 0.0006 * rate, drop = make(rand);
    addAt(left, at, drop, gl * level);
    addAt(right, at + late, drop, gr * level);
  }
  return [left, right];
}

/** A drop on something solid: a very short band of noise. */
function tick(rate: number, rand: () => number, freq: number, fade: number, q: number): Float32Array {
  const len = Math.round(fade * 6 * rate), out = new Float32Array(len), band = new Svf(rate).tune(freq, q), rise = Math.round(0.0006 * rate);
  for (let i = 0; i < len; i++) out[i] = band.run(rand() * 2 - 1).band * Math.exp(-i / (fade * rate)) * Math.min(1, (i + 1) / rise);
  return out;
}

/** A drop into a puddle: the bubble it leaves rings for a moment, its pitch sliding up. */
function plink(rate: number, rand: () => number): Float32Array {
  const freq = 800 + 1300 * rand(), fade = 0.007 + 0.013 * rand(), slide = 0.1 + 0.2 * rand(), len = Math.round(fade * 6 * rate), out = new Float32Array(len), rise = Math.round(0.001 * rate);
  let turn = 0;
  for (let i = 0; i < len; i++) {
    turn += (2 * Math.PI * freq * (1 + (slide * i) / len)) / rate;
    out[i] = Math.sin(turn) * Math.exp(-i / (fade * rate)) * Math.min(1, i / rise);
  }
  return out;
}
