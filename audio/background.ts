/**
 * The sounds a scene asks for by name (`sound` in its config), mixed into one background. They replace the made-up ambience of
 * wind and bells: nothing else is heard.
 */
import type { SceneConfig, Sound } from '../engine/types.ts';
import type { Ambience, AmbienceOptions } from './ambience.ts';
import { around, Svf } from './dsp.ts';
import { fire } from './fire.ts';
import { rain } from './rain.ts';

/** The loudness of a sound at level 1, LUFS: about that of a sound video on its own. Level 0.5 is 6 dB under it, 0.3 is 10.5 dB. */
const FULL = -18;
const RATE = 48000;

export type Recording = [Float32Array, Float32Array];

/** `recording` is the fire's, at 48 kHz; it is asked for only when the scene has a fire. */
export async function background(config: SceneConfig, sounds: Sound[], recording: () => Promise<Recording>, { seconds, volume = 0 }: AmbienceOptions): Promise<Ambience> {
  const n = Math.max(1, Math.round(seconds / config.loopSeconds)) * config.loopSeconds * RATE, left = new Float32Array(n), right = new Float32Array(n), layers: string[] = [];
  for (const { type, level, pan = 0 } of sounds) {
    const [l, r] = type === 'rain' ? rain(n, RATE) : fire(n, RATE, await recording());
    const gain = level * Math.pow(10, (FULL + volume - loudness(l, r)) / 20);
    // a balance, not a new place: both sides keep their own sound, and the whole stays as loud
    const bl = Math.min(1, 1 - pan), br = Math.min(1, 1 + pan), even = Math.sqrt(2 / (bl * bl + br * br)), gl = gain * bl * even, gr = gain * br * even;
    for (let i = 0; i < n; i++) { left[i] += l[i] * gl; right[i] += r[i] * gr; }
    layers.push(type === 'rain' ? 'light rain' : 'a softly crackling fire');
  }
  // a loud pop of the fire never jumps out
  const knee = 0.35;
  for (const ch of [left, right]) for (let i = 0; i < n; i++) { const a = Math.abs(ch[i]); if (a > knee) ch[i] = Math.sign(ch[i]) * (knee + (1 - knee) * Math.tanh((a - knee) / (1 - knee))); }
  return { rate: RATE, left, right, layers };
}

/** Loudness as heard, LUFS (EBU R128 without its gate: these sounds never pause). */
export function loudness(l: Float32Array, r: Float32Array): number {
  let sum = 0;
  for (const ch of [l, r]) {
    // the two filters of BS.1770: no lows, highs up by 4 dB
    const shelf = new Svf(RATE).tune(1682, 0.707), low = new Svf(RATE).tune(38, 0.5);
    around(ch.length, RATE * 0.2, (i, write) => {
      shelf.run(ch[i]);
      const high = ch[i] - shelf.low - shelf.band, y = shelf.low + 1.26 * shelf.band + 1.585 * high;
      low.run(y);
      const z = y - low.low - low.band;
      if (write) sum += z * z;
    });
  }
  return -0.691 + 10 * Math.log10(sum / l.length || 1e-12);
}
