/**
 * The sound of a carriage at night for a journey: a muffled draught, and a soft hum of the rails that rises and falls with the speed and
 * is gone while the train stands. No voices, no bells, no knocks. It never goes round: it is worked out for the whole ride, piece by piece.
 */
import type { Timeline } from '../engine/journey/timeline.ts';
import { random, Svf } from './dsp.ts';

export const trainLayers = ['a muffled draught', 'a soft hum of the rails that follows the speed'];

/** Fills buffers one after the other, from `from` seconds into the ride. The state of the filters goes on from piece to piece, so there is no seam. */
export function trainSound(line: Timeline, rate: number, volume = 0, from = 0): { next(seconds: number): { left: Float32Array; right: Float32Array } } {
  const rand = random(94), level = Math.pow(10, (-37 + volume) / 20);
  const ears = [0, 1].map(() => ({ draught: new Svf(rate), air: new Svf(rate), low: new Svf(rate), hum: new Svf(rate), floor: new Svf(rate).tune(48, 0.707), brown: 0 }));
  const shared = { low: new Svf(rate), hum: new Svf(rate) };
  let n = 0;
  /** Slow wandering, -1..1: smooth steps between random values, every wander with its own pace. */
  const wander = (pace: number) => { let a = rand() * 2 - 1, b = rand() * 2 - 1, u = rand(); return (dt: number) => { u += dt / pace; if (u >= 1) { u -= 1; a = b; b = rand() * 2 - 1; } return a + (b - a) * u * u * (3 - 2 * u); }; };
  const gust = wander(7.3), long = wander(31), tone = wander(17), weave = wander(4.1);
  const BLOCK = 128;
  return {
    next(seconds) {
      const count = Math.round(seconds * rate), left = new Float32Array(count), right = new Float32Array(count), out = [left, right];
      for (let i = 0; i < count; i += BLOCK) {
        const t = from + n / rate, dt = BLOCK / rate, v = line.speed(Math.min(t, line.seconds)), k = Math.min(1, v / 23), g = gust(dt), l = long(dt), w = tone(dt), m = weave(dt);
        const draught = 0.42 + 0.10 * g + 0.10 * l + 0.10 * k, hum = Math.pow(k, 1.5) * (1 + 0.12 * m + 0.10 * l);
        for (const e of ears) { e.draught.tune(210 + 60 * w + 50 * k + 30 * g, 0.75); e.air.tune(620 + 140 * w, 0.8); }
        // the wheels sound darker or brighter with the speed
        shared.low.tune(64 + 30 * k, 1.1); shared.hum.tune(105 + 62 * k + 5 * w, 2.0);
        for (let s = i; s < Math.min(count, i + BLOCK); s++) {
          const both = rand() * 2 - 1, rail = shared.low.run(both).low * 1.5 + shared.hum.run(both).band * 0.62;
          ears.forEach((e, c) => {
            const x = rand() * 2 - 1, own = e.draught.run(x).low * 1.25 + e.air.run(x).band * 0.055;
            const y = own * draught * 2.1 + rail * hum * 2.0;
            e.floor.run(y);
            // nothing under 48 Hz, and a soft knee: no moment stands out
            out[c][s] = Math.tanh((y - e.floor.low) * 1.2) * level * 6.2;
          });
          n++;
        }
      }
      return { left, right };
    },
  };
}
