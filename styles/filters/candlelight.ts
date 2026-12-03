import { tone, type Filter } from './types.ts';

export const candlelight: Filter = {
  label: 'Candlelight',
  about: 'For falling asleep: dim, warm and low in blue light, as if the whole scene were lit by candles.',
  shift: { chroma: 0.75, range: [0.1, 0.8], toward: { dark: '#2E1A12', bright: '#E8B878', amount: 0.5 } },
  colors: {
    material: { snow: tone('#A58D76') },
    color: { ink: '#160D0A', skyTop: '#120C0F', skyBottom: '#4A2E26', windowLit: '#F2A94E', bulb: '#FFDDA0', glow: '#E8862F', fog: '#6B4A3A' },
  },
  finish: { bloom: { amount: 0.35, warmth: 0.8 }, soft: 0.3, vignette: 0.5, black: '#0A0605', white: '#FFE2B4' },
};
