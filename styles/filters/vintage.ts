import { seven, six, tone, type Filter } from './types.ts';

export const vintage: Filter = {
  label: 'Vintage postcard',
  about: 'A printed postcard from the 1950s: faded teal, brick and mustard on cream paper, with fine printing dots.',
  shift: { chroma: 0.78, range: [0.16, 0.96], toward: { dark: '#2F4A4C', bright: '#EBD9B0', amount: 0.3 } },
  colors: {
    facades: seven('#A9503B', '#C98245', '#748D6C', '#D3BE92', '#BE8775', '#C7A04C', '#668A8C'),
    coats: six('#B04A38', '#3F6C78', '#CF9C3F', '#5F7F58', '#80617A', '#C2A87F'),
    accents: ['#C9543F', '#E0AE4C', '#6C915F', '#4C8A93', '#8F6A86', '#EFDFBC'],
    material: { snow: tone('#DDDCC8'), cobble: tone('#5C6A6E'), granite: tone('#8B9490') },
    color: { skyTop: '#1E3A44', skyBottom: '#5A8594', windowLit: '#F3CE7E', bulb: '#FBEBC0', glow: '#EDB765', fog: '#849FA6', ink: '#33292A' },
  },
  finish: { paper: 0.5, halftone: { amount: 0.16, size: 4.5 }, misprint: 0.9, contrast: 1.04, black: '#1F2A2B', white: '#FBF1D8', vignette: 0.12 },
};
