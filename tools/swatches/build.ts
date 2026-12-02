/** Writes tools/swatches/index.html, the token review sheet. Run: node tools/swatches/build.ts */
import { writeFileSync } from 'node:fs';
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { tokens as flat } from '../../styles/2d/tokens.ts';
import { tokens as mat } from '../../styles/mat/tokens.ts';
import { tokens as mono, makeTokens } from '../../styles/mono/tokens.ts';

/** Primitive shapes lit and stroked by each style's rules. Not an asset. */
function study(t: StyleTokens, id: string): string {
  const m = t.material;
  const { mode, opacity, hatchGap } = t.shading;
  let defs = '';
  let n = 0;
  const line = t.stroke.outline
    ? `stroke="${t.color.ink}" stroke-width="${t.stroke.outline}" stroke-linejoin="${t.stroke.join}"` : '';
  const gradient = (stops: [number, string][], dir = 'x2="1" y2="1"') => {
    const g = `${id}-${n++}`;
    defs += `<linearGradient id="${g}" ${dir}>${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
    return `url(#${g})`;
  };
  /** shape(attrs) draws the form; `side` is the x where its shaded side starts. */
  const form = (tone: Tone, shape: (a: string) => string, side: number, hatch = true) => {
    if (mode === 'gradient') return shape(`fill="${gradient([[0, tone.light], [0.5, tone.base], [1, tone.shade]])}"`);
    const clip = `${id}-${n++}`;
    defs += `<clipPath id="${clip}">${shape('')}</clipPath>`;
    let shade = '';
    if (mode === 'flat') shade = `<rect x="${side}" y="0" width="300" height="200" fill="${tone.shade}"/>`;
    else if (hatch) {
      const pat = `${id}-${n++}`;
      defs += `<pattern id="${pat}" width="${hatchGap}" height="${hatchGap}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V${hatchGap}" stroke="${tone.shade}" stroke-width="${t.stroke.detail * 2}"/></pattern>`;
      shade = `<rect x="${side}" y="0" width="300" height="200" fill="url(#${pat})"/>`;
    }
    return shape(`fill="${tone.base}"`) + `<g clip-path="url(#${clip})">${shade}</g>` + (line ? shape(`fill="none" ${line}`) : '');
  };
  const rect = (x: number, y: number, w: number, h: number, r = 0) => (a: string) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${a}/>`;
  const { s, m: rm } = t.proportions.radius;
  const sky = mode === 'gradient'
    ? `<rect x="24" y="20" width="92" height="84" fill="${gradient([[0, t.color.skyTop], [1, t.color.skyBottom]], 'x2="0" y2="1"')}"/>`
    : `<rect x="24" y="20" width="92" height="84" fill="${t.color.skyTop}"/><rect x="24" y="66" width="92" height="38" fill="${t.color.skyBottom}"/>`;
  let body = `<rect width="260" height="160" fill="${m.wall.base}"/><rect y="106" width="260" height="30" fill="${m.panel.base}"/><rect y="136" width="260" height="24" fill="${m.floor.base}"/>`;
  body += sky;
  for (const [x, y, w] of [[24, 62, 24], [48, 48, 20], [68, 70, 26], [94, 54, 22]]) {
    body += `<rect x="${x}" y="${y}" width="${w}" height="${104 - y}" fill="${m.building.base}"/>`;
    for (let i = 0; i < 3; i++) if ((x + i) % 4) body += `<rect x="${x + 4 + (i % 2) * 8}" y="${y + 6 + i * 9}" width="4" height="5" fill="${t.color.windowLit}"/>`;
  }
  body += `<path d="M24 78 74 20H98L24 104Z" fill="${t.color.glass}" opacity="${opacity.glass}"/>`;
  for (let i = 0; i < 16; i++) body += `<path d="M${28 + (i * 37) % 84} ${26 + (i * 23) % 66}v7" stroke="${t.color.rain}" stroke-width=".6" stroke-linecap="round"/>`;
  body += form(m.wood, (a) => `<path fill-rule="evenodd" clip-rule="evenodd" d="M18 14H122V110H18ZM24 20V104H67V20ZM73 20V104H116V20Z" ${a}/>`, 116);
  // glow and lamp
  body += `<circle cx="206" cy="56" r="50" fill="${t.color.glow}" opacity="${opacity.glow * 0.5}"/><circle cx="206" cy="56" r="32" fill="${t.color.glow}" opacity="${opacity.glow}"/>`;
  const pole = 3 * t.proportions.chunk;
  body += form(m.metal, rect(206 - pole / 2, 60, pole, 50), 206);
  body += form(m.metal, rect(194, 106, 24, 5, s), 210);
  body += `<circle cx="206" cy="66" r="6" fill="${t.color.bulb}"/>`;
  body += form(m.fabricB, (a) => `<path d="M194 36H218L228 64H184Z" ${a}/>`, 212);
  // table, books, cup, plant ball
  body += `<ellipse cx="184" cy="152" rx="54" ry="4" fill="${t.color.ink}" opacity="${opacity.shadow}"/>`;
  body += form(m.woodDark, rect(142, 116, 5 * t.proportions.chunk, 36, s), 145) + form(m.woodDark, rect(222, 116, 5 * t.proportions.chunk, 36, s), 225);
  body += form(m.wood, rect(134, 110, 102, 8, s), 214);
  t.accents.slice(0, 3).forEach((c, i) => { body += rect(140 + i * 2, 104 - i * 6, 32 - i * 3, 6, s / 2)(`fill="${c}" ${line}`); });
  body += form(m.ceramic, rect(176, 97, 13, 13, s), 184, false);
  body += form(m.fabricA, rect(30, 118, 46, 34, rm), 62);
  body += form(m.leaf, (a) => `<circle cx="104" cy="118" r="15" ${a}/>`, 108);
  body += form(m.pot, (a) => `<path d="M92 130H116L112 152H96Z" ${a}/>`, 107);
  return `<svg viewBox="0 0 260 160" role="img" aria-label="${t.name} shading study"><defs>${defs}</defs>${body}</svg>`;
}

const tones = (t: StyleTokens) => Object.entries(t.material).map(([k, v]) =>
  `<div class="tone"><div class="chips"><i style="background:${v.light}"></i><i style="background:${v.base}"></i><i style="background:${v.shade}"></i></div>${k}</div>`).join('');
const colors = (t: StyleTokens) => [...Object.entries(t.color), ...t.accents.map((c, i) => [`accent ${i + 1}`, c])].map(([k, c]) =>
  `<div class="tone"><div class="chips"><i style="background:${c}"></i></div>${k}</div>`).join('');
const column = (t: StyleTokens) => `<section><h2>${t.name}</h2>${study(t, t.name)}
<h3>Materials: light, base, shade</h3><div class="grid">${tones(t)}</div><h3>Single colors and accents</h3><div class="grid">${colors(t)}</div>
<p>Outline ${t.stroke.outline} cm, detail ${t.stroke.detail} cm, shading ${t.shading.mode}, radii ${Object.values(t.proportions.radius).join(' / ')} cm, head ratio ${t.proportions.headRatio}, limb ${t.proportions.limb} cm</p></section>`;
const alternatives = [[225, 'petrol blue (proposed)'], [65, 'sepia'], [165, 'deep green'], [15, 'wine']] as const;

writeFileSync(new URL('./index.html', import.meta.url), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Style tokens</title>
<style>body{font:13px/1.4 system-ui;margin:24px;background:#f4f4f2;color:#222}h1{font-size:20px}h2{margin:0 0 8px}h3{font-size:13px;margin:16px 0 6px}
.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:24px}.alts{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}
svg{width:100%;display:block;border-radius:6px}.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;font-size:11px}.chips{display:flex;height:26px;border-radius:4px;overflow:hidden}.chips i{flex:1}</style>
<h1>Style tokens</h1><div class="cols">${[flat, mat, mono].map(column).join('')}</div>
<h2 style="margin-top:32px">mono in other hues</h2><div class="alts">${alternatives.map(([h, label]) => `<div>${study(h === 225 ? mono : makeTokens(h), `mono${h}`)}<p>${label}, hue ${h}</p></div>`).join('')}</div></html>`);
