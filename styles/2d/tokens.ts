import type { Palette, StyleTokens } from '../schema.ts';
import { seven, six, tone } from '../filters/types.ts';

/**
 * Natural colors: Scandinavian earth pigments (Falu red, ochre, linen, sage, Gustavian blue-gray), wool and wood.
 * Low color strength and a soft blue-gray dusk, so the picture is warm and calm to watch for hours.
 */
const natural: Palette = {
  material: {
    wall: tone('#6F7C72'), panel: tone('#5B5F55'), floor: tone('#8C6A4E'),
    wood: tone('#B58E64'), woodDark: tone('#6E5444'),
    fabricA: tone('#B0685A'), fabricB: tone('#D6B377'),
    metal: tone('#B89C6A'), ceramic: tone('#EDE3D2'), paper: tone('#F0E6D3'),
    leaf: tone('#7F9468'), pot: tone('#B97B5B'),
    skin: tone('#DDAF90'), hair: tone('#5A4238'), clothTop: tone('#C9A46E'), clothBottom: tone('#5C6470'),
    building: tone('#4B4A50'),
    snow: tone('#DCD8D0'), stone: tone('#B8AC9C'), cobble: tone('#5E5852'), roof: tone('#4E4442'), iron: tone('#3A3836'),
    fir: tone('#47614F'), falu: tone('#94473B'), straw: tone('#D8BA80'),
    ice: tone('#C9D2D2'), bark: tone('#5E4A40'), granite: tone('#8E8982'), skate: tone('#F0ECE4'),
  },
  facades: seven('#A65A48', '#C48A5C', '#8A9478', '#DCCCB0', '#C29486', '#CCA868', '#82909A'),
  coats: six('#A55548', '#5D6E80', '#C59E5E', '#717E60', '#82707A', '#C4B298'),
  accents: ['#B8604E', '#D4AE68', '#7E9270', '#708C9A', '#927A88', '#EDE4D4'],
  color: {
    ink: '#2E2724',
    skyTop: '#1F232B',
    skyBottom: '#4F5866',
    glass: '#9DB0B6',
    windowLit: '#ECC688',
    bulb: '#FBEDCF',
    glow: '#E0A866',
    rain: '#B9C6CC',
    steam: '#F3ECE0',
    fog: '#747B84',
    dust: '#EEDDBC',
  },
};

/** The first colors: saturated storybook tones against a deep blue night. The filters were tuned on them and still start from them. */
export const vivid: Palette = {
  material: {
    wall: { light: '#3D7A7C', base: '#2F6468', shade: '#234E54' },
    panel: { light: '#2C5A60', base: '#21484F', shade: '#18383F' },
    floor: { light: '#A65F3A', base: '#8A4B2E', shade: '#6B3824' },
    wood: { light: '#DD9150', base: '#C4743A', shade: '#99552B' },
    woodDark: { light: '#8F4F35', base: '#713A29', shade: '#532A20' },
    fabricA: { light: '#F4776B', base: '#DE5750', shade: '#B23F42' },
    fabricB: { light: '#FFD06B', base: '#F2B544', shade: '#CC8D2C' },
    metal: { light: '#E6C27A', base: '#C79B4F', shade: '#94702F' },
    ceramic: { light: '#FFF7E8', base: '#F3E3C9', shade: '#D2B996' },
    paper: { light: '#FFF9EC', base: '#F7E9CF', shade: '#DBC5A0' },
    leaf: { light: '#7CC576', base: '#4FA35D', shade: '#347849' },
    pot: { light: '#F08A5B', base: '#D66C41', shade: '#A84E2E' },
    skin: { light: '#F6C39C', base: '#E5A67B', shade: '#C28059' },
    hair: { light: '#6B3D3A', base: '#4E2A2C', shade: '#371D22' },
    clothTop: { light: '#FFC65C', base: '#F0A93A', shade: '#C98226' },
    clothBottom: { light: '#4C69A8', base: '#39528A', shade: '#2A3D6B' },
    building: { light: '#33427A', base: '#263263', shade: '#1B254D' },
    snow: { light: '#F4F7FF', base: '#D5DEF2', shade: '#A3B1D6' },
    stone: { light: '#CDBDA8', base: '#A89A8C', shade: '#776F78' },
    cobble: { light: '#5F608A', base: '#4A4C76', shade: '#36385E' },
    roof: { light: '#54415A', base: '#3D3049', shade: '#2A2137' },
    iron: { light: '#45435E', base: '#2C2B45', shade: '#1B1A32' },
    fir: { light: '#3F8A60', base: '#27664C', shade: '#164439' },
    falu: { light: '#BD483C', base: '#97322F', shade: '#682027' },
    straw: { light: '#F3D283', base: '#D6AB52', shade: '#A17B37' },
    ice: { light: '#D6EAF7', base: '#B3D2EA', shade: '#87AED4' },
    bark: { light: '#75544F', base: '#553B3E', shade: '#3A282F' },
    granite: { light: '#9A9AB4', base: '#77789A', shade: '#575A7E' },
    skate: { light: '#FBF8F2', base: '#E2DDDB', shade: '#B2AEBB' },
  },
  facades: [
    { light: '#C94C3C', base: '#A73731', shade: '#7A2629' },
    { light: '#E5913F', base: '#CB7331', shade: '#9A5126' },
    { light: '#74A07C', base: '#558267', shade: '#3A5F52' },
    { light: '#E8CF9C', base: '#CDB07C', shade: '#9E8462' },
    { light: '#D69284', base: '#B9736A', shade: '#8C5455' },
    { light: '#E2B04C', base: '#C49338', shade: '#946C2D' },
    { light: '#7391AD', base: '#57748E', shade: '#3E556D' },
  ],
  coats: [
    { light: '#D9574C', base: '#B83F3C', shade: '#872B32' },
    { light: '#4C78A8', base: '#365D8A', shade: '#264468' },
    { light: '#F0B94A', base: '#D3982F', shade: '#A07024' },
    { light: '#5D9468', base: '#41754F', shade: '#2D553D' },
    { light: '#8A6BA6', base: '#6C4F88', shade: '#4D3766' },
    { light: '#D9C3A5', base: '#B89F82', shade: '#8B765F' },
  ],
  accents: ['#E4574C', '#F2B544', '#4FA35D', '#3F8FB5', '#8C5BA6', '#F3E3C9'],
  color: {
    ink: '#2A1B2B',
    skyTop: '#141B40',
    skyBottom: '#3B4A8C',
    glass: '#8FB8E0',
    windowLit: '#FFD36E',
    bulb: '#FFF3C4',
    glow: '#FFC25A',
    rain: '#B7D4F2',
    steam: '#FFF7E8',
    fog: '#6C7CBC',
    dust: '#FFE3A3',
  },
};

export const tokens: StyleTokens = {
  name: '2d',
  theme: 'pastel',
  people: 'painted',
  ...natural,
  stroke: { outline: 0, detail: 1, cap: 'round', join: 'round' },
  shading: {
    mode: 'flat',
    opacity: { faint: 0.14, shadow: 0.25, glass: 0.2, glow: 0.4 },
    hatchGap: 0,
  },
  proportions: {
    radius: { s: 1.5, m: 4, l: 10 },
    headRatio: 0.2,
    limb: 11,
    chunk: 1.3,
  },
};
