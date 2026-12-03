import { seven, six, tone, type Filter } from './types.ts';

export const y1970: Filter = {
  label: '1970s warm film',
  about: 'Burnt orange, harvest gold, avocado and brown on warm, slightly faded film, with a soft glow around lights.',
  shift: { chroma: 0.95, range: [0.15, 0.94], toward: { dark: '#4A2A1C', bright: '#F0D59C', amount: 0.36 } },
  colors: {
    facades: seven('#A8412A', '#CC6B2C', '#78803A', '#DABF8A', '#B87559', '#D3982E', '#5A7A72'),
    coats: six('#B4432A', '#3E6E72', '#DDA032', '#6F7A34', '#7E4A55', '#C9A878'),
    accents: ['#D2542E', '#E9AE3A', '#848F3C', '#4A8583', '#94586A', '#F2DDAE'],
    material: { snow: tone('#E6DACB'), cobble: tone('#5F4A48'), granite: tone('#8A7365'), fir: tone('#4A5F33'), ice: tone('#B9C9BE') },
    color: { ink: '#2E1A16', skyTop: '#2A1826', skyBottom: '#7C4B62', windowLit: '#FFC861', bulb: '#FFEBB8', glow: '#E08A3C', fog: '#A0707A' },
  },
  finish: { grain: { amount: 0.035, size: 2, fps: 10 }, bloom: { amount: 0.32, warmth: 1 }, soft: 0.4, contrast: 1.04, black: '#24140F', white: '#FFF3D6', vignette: 0.25 },
};
