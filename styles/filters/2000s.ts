import { seven, six, tone, type Filter } from './types.ts';

export const y2000: Filter = {
  label: '2000s gloss',
  about: 'Turn-of-the-millennium screens: glossy gradients, icy blue and silver with candy colors, and a bright digital glow.',
  shift: { chroma: 1.08, range: [0.13, 0.97], toward: { dark: '#0F3A7A', bright: '#EAF6FF', amount: 0.24 } },
  colors: {
    facades: seven('#C03C56', '#DC7A38', '#3E9C8A', '#A9BACB', '#CC7CA6', '#D8AC44', '#3E80C6'),
    coats: six('#E8455E', '#2F7FE0', '#FFC23A', '#4DBB5C', '#9A63DC', '#C6CFDA'),
    accents: ['#FF5670', '#FFD048', '#7AD24E', '#36B8F0', '#B277F0', '#F2F8FD'],
    material: { snow: tone('#CDDFF2'), cobble: tone('#46689E'), granite: tone('#8AA3C2'), fir: tone('#1F8466'), ice: tone('#AEE0FA'), metal: tone('#BCC9D8') },
    color: { ink: '#14224A', skyTop: '#08285E', skyBottom: '#2B6FB8', windowLit: '#FFE58A', bulb: '#FFFFFF', glow: '#DC9A4A', fog: '#5F9CD0' },
  },
  shading: { mode: 'gradient' },
  finish: { bloom: { amount: 0.28, warmth: 0 }, contrast: 1.02 },
};
