import { seven, six, tone, type Filter } from './types.ts';

export const y1990: Filter = {
  label: '1990s anime tape',
  about: 'Hand-painted cel animation recorded on VHS: thin ink lines, indigo night, amber lights and soft, bleeding color.',
  shift: { chroma: 0.9, range: [0.12, 0.93], toward: { dark: '#2A2C6E', bright: '#E4D8D0', amount: 0.26 } },
  colors: {
    facades: seven('#9C4144', '#BC7444', '#4F7D6C', '#C0AB84', '#A9717A', '#B58F48', '#55728F'),
    coats: six('#B8434A', '#3A6494', '#D19C44', '#417A5E', '#6F5590', '#B9A288'),
    accents: ['#D45656', '#E3B054', '#4F9A72', '#4A90B0', '#8B67A6', '#E9DCC2'],
    material: { snow: tone('#C4CAE4'), cobble: tone('#434A80'), granite: tone('#6F78A6') },
    color: { ink: '#1E1A2C', skyTop: '#1A1B4A', skyBottom: '#4C5FA0', windowLit: '#FFC672', bulb: '#FFEFC6', glow: '#FFA850', fog: '#6F82B8' },
  },
  stroke: { outline: 0.9, detail: 0.5 },
  finish: { saturation: 1.12, grain: { amount: 0.025, size: 2, fps: 15 }, scanlines: { amount: 0.06, size: 4 }, bleed: 2, soft: 0.55, bloom: { amount: 0.22, warmth: 0.4 }, contrast: 1.04, black: '#12112A', white: '#F8F3E6', vignette: 0.15 },
};
