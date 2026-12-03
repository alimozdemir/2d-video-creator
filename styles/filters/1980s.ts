import { seven, six, tone, type Filter } from './types.ts';

export const y1980: Filter = {
  label: '1980s neon',
  about: 'Synthwave night: violet sky, magenta and cyan neon, glowing windows and the faint lines of a tube television.',
  shift: { chroma: 1.05, range: [0.12, 0.96], toward: { dark: '#2A1060', bright: '#F6C6F0', amount: 0.42 } },
  colors: {
    facades: seven('#9C2460', '#B8506E', '#1B6F80', '#7F6CB8', '#8A3F94', '#B4707A', '#3B48A6'),
    coats: six('#E0397A', '#2F7FD0', '#F2B04E', '#1FA398', '#8A48D0', '#C9A6D8'),
    accents: ['#FF4F8B', '#FFC55C', '#2FCFB4', '#37B6F2', '#B062F0', '#F6DDF7'],
    material: { snow: tone('#C9C0F0'), cobble: tone('#3C2F78'), granite: tone('#6A5CAE'), fir: tone('#14706E'), ice: tone('#9FC4F5'), building: tone('#2B1B66'), roof: tone('#321A58') },
    color: { ink: '#190A33', skyTop: '#140833', skyBottom: '#7A2C96', windowLit: '#FFB468', bulb: '#FFE4F6', glow: '#DC3F8C', fog: '#8A55C8', steam: '#FBE0FA' },
  },
  finish: { scanlines: { amount: 0.1, size: 3 }, bloom: { amount: 0.5, warmth: 0 }, bleed: 1.2, contrast: 1.04, vignette: 0.25 },
};
