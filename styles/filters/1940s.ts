import type { Filter } from './types.ts';

export const y1940: Filter = {
  label: '1940s film noir',
  about: 'Black-and-white cinema: silver light, deep soft shadows, glowing lamps and a little film grain.',
  shift: { chroma: 0, range: [0.08, 0.93] },
  // gray light adds to all three channels, so it has to be darker than colored light
  colors: { color: { skyTop: '#111113', skyBottom: '#5A5A5E', windowLit: '#D2D2D2', glow: '#8A8A8A', bulb: '#F4F4F4' } },
  finish: { grain: { amount: 0.05, size: 1.8, fps: 10 }, bloom: { amount: 0.4, warmth: 0 }, soft: 0.5, saturation: 0, contrast: 1.15, black: '#0B0B0D', white: '#F5F3EC', vignette: 0.4 },
};
