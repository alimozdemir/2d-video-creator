import { rng } from '../assets/kit.ts';

/**
 * Brightness of an uneven flame or old bulb, around 1. Periodic in `phase` (0..1).
 * The same seed gives the same flicker, so a lamp and its pool of light stay in step.
 */
export function flicker(phase: number, seed: number, strength: number): number {
  const r = rng(seed);
  let v = 0;
  for (let i = 0; i < 6; i++) {
    const cycles = 5 + Math.floor(r() * 12) + i * i * 9;
    v += Math.sin(Math.PI * 2 * (phase * cycles + r())) / (1 + i * 0.7);
  }
  // a few soft dips per loop, a quarter to half a second long: a draught, not a strobe
  let dip = 0;
  for (let i = 0; i < 4; i++) {
    const at = r(), width = 0.003 + r() * 0.004;
    const away = Math.abs(((phase - at + 1.5) % 1) - 0.5);
    dip += Math.exp(-((away / width) ** 2)) * (0.4 + r() * 0.5);
  }
  return 1 + strength * (v * 0.28 - dip);
}
