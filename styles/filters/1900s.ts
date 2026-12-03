import { seven, six, tone, type Filter } from './types.ts';

export const y1900: Filter = {
  label: '1900s engraving',
  about: 'A hand-tinted engraving from the turn of the century: ink outlines, hatched shadows, gaslight and aged paper.',
  shift: { chroma: 0.5, range: [0.17, 0.93], toward: { dark: '#4A3826', bright: '#E6D2A4', amount: 0.5 } },
  colors: {
    facades: seven('#9A5B45', '#B4824F', '#7C8462', '#C9B68A', '#B08770', '#B89A58', '#7F8A86'),
    coats: six('#8F4A3A', '#50646C', '#B48E47', '#68724C', '#705A66', '#B39C74'),
    accents: ['#A65440', '#C79F52', '#7B875A', '#627F86', '#7D6673', '#E5D5AC'],
    material: { fir: tone('#5C6B44'), snow: tone('#E2DAC6'), cobble: tone('#716552'), granite: tone('#94886F'), ice: tone('#BDC3B2') },
    color: { ink: '#2A1D14', skyTop: '#35353A', skyBottom: '#7E7D78', windowLit: '#EDC678', bulb: '#F8E6B6', glow: '#DFA552', fog: '#A09A8A' },
  },
  stroke: { outline: 1.1, detail: 0.6 },
  shading: { mode: 'hatch', hatchGap: 3.2 },
  finish: { paper: 1, contrast: 1.06, saturation: 0.95, black: '#21170F', white: '#F6E8C6', vignette: 0.3 },
};
