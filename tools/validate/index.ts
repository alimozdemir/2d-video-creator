/** Checks every catalog asset in every style, and in every filter for the active styles. Run: npm run validate */
import { existsSync, globSync, readFileSync } from 'node:fs';
import { XMLValidator } from 'fast-xml-parser';
import { catalog, exportName } from '../../assets/catalog.ts';
import { compose } from '../../scenario/compose.ts';
import { Scenario } from '../../scenario/schema.ts';
import { checkScene } from './scene.ts';
import type { SceneConfig } from '../../engine/types.ts';
import { activeStyles, allStyles } from '../../styles/active.ts';
import type { StyleTokens } from '../../styles/schema.ts';
import { dressed, themeNames } from '../../styles/themes.ts';
import { peopleNames } from '../../styles/people.ts';
import { filterNames } from '../../styles/filters/index.ts';

const root = new URL('../../', import.meta.url);
const RIG = ['head', 'torso', 'armL', 'armR'];
const problems: string[] = [];
let checked = 0;

// Source rules: no raw colors, no hidden sources of change.
for (const file of globSync('{assets,engine,fx,scenes,scenario}/**/*.ts', { cwd: root })) {
  const source = readFileSync(new URL(file, root), 'utf8');
  if (/['"`]#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(/i.test(source)) problems.push(`${file}: raw color in source`);
  if (/Math\.random|Date\.now|new Date|performance\.now|requestAnimationFrame|setTimeout|setInterval/.test(source)) problems.push(`${file}: non-deterministic call`);
}

/** The same asset must have the same size and parts in every style. */
const reference = new Map<string, { size: string; parts: string[] }>();

for (const style of allStyles) for (const [theme, filter] of activeStyles.includes(style) ? [...themeNames.map((n) => [n, 'none'] as const), ...filterNames.slice(1).map((n) => ['pastel', n] as const)] : [['pastel', 'none'] as const]) for (const people of activeStyles.includes(style) && filter === 'none' ? peopleNames : [undefined]) {
  const tokens: StyleTokens = dressed((await import(new URL(`styles/${style}/tokens.ts`, root).href)).tokens, theme, filter, people), plain = theme === 'pastel' && filter === 'none' && people !== 'storybook';
  const colors = new Set((JSON.stringify(tokens).match(/#[0-9a-f]{6}/gi) ?? []).map((c) => c.toUpperCase()));
  const opacities = new Set(Object.values(tokens.shading.opacity));

  const listed = new Set(catalog.map((a) => `assets/${style}/${a.category}/${a.file}.ts`));
  for (const file of globSync(`assets/${style}/**/*.ts`, { cwd: root })) if (plain && !listed.has(file)) problems.push(`${file}: not in assets/catalog.ts`);

  for (const { file, category, variants } of catalog) {
    const path = `assets/${style}/${category}/${file}.ts`;
    // inactive styles may lag behind, but whatever they have must still be correct
    if (!existsSync(new URL(path, root))) { if (activeStyles.includes(style)) problems.push(`${path}: missing`); continue; }
    const make = (await import(new URL(path, root).href))[exportName(file)];
    if (typeof make !== 'function') { problems.push(`${path}: does not export ${exportName(file)}`); continue; }

    variants.forEach((params, i) => {
      if (plain) checked++;
      const found = new Set<string>();
      const out: string = make(params, tokens);
      const xml = XMLValidator.validate(out);
      if (xml !== true) found.add(`invalid SVG: ${xml.err.msg}`);
      if (/NaN|undefined|Infinity|@[a-z]/.test(out)) found.add('unresolved value in output');
      if (out !== make(params, tokens)) found.add('output differs between calls');

      const [x, y, w, h] = (out.match(/^<svg [^>]*viewBox="([^"]+)"/)?.[1] ?? '').split(' ').map(Number);
      if (!(w > 0 && h > 0)) found.add('bad viewBox');
      if (!(Math.abs(x + w / 2) <= 0.02 && Math.abs(y + h) <= 0.02)) found.add('anchor is not bottom-center');

      for (const [, c] of out.matchAll(/(?:fill|stroke|stop-color)="([^"]+)"/g)) if (c !== 'none' && !c.startsWith('url(#') && !colors.has(c.toUpperCase())) found.add(`color ${c} is not a token`);
      for (const [, v] of out.matchAll(/opacity="([^"]+)"/g)) if (!opacities.has(Number(v))) found.add(`opacity ${v} is not a token`);
      const ids = new Set([...out.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
      for (const [, ref] of out.matchAll(/url\(#([^)]+)\)/g)) if (!ids.has(ref)) found.add(`missing definition ${ref}`);

      const parts = [...out.matchAll(/data-rig="([^"]+)" data-pivot="([^"]+)"/g)].map((m) => m[1]);
      if (category === 'characters') for (const part of RIG) if (!parts.includes(part)) found.add(`missing rig group ${part}`);

      const key = `${file}#${i}`, known = reference.get(key), missing = known?.parts.filter((q) => !parts.includes(q)) ?? [];
      if (!known) reference.set(key, { size: `${w}×${h}`, parts });
      else if (known.size !== `${w}×${h}`) found.add(`size ${w}×${h} differs from ${known.size} in ${allStyles[0]}`);
      // a theme may add a part, such as a long skirt, but motions written for one look must work in all
      else if (missing.length) found.add(`parts missing: ${missing.join(', ')}`);

      for (const p of found) problems.push(`${path} variant ${i}, theme ${theme}, filter ${filter}${people ? `, people ${people}` : ''}: ${p}`);
    });
  }
}

// Every scene, and every scenario turned into a scene.
let walkers = 0, animals = 0, skaters = 0, scenes = 0;
const toCheck: { scene: SceneConfig; problems: string[] }[] = [];
for (const file of globSync('scenes/**/*.ts', { cwd: root })) toCheck.push({ scene: ((await import(new URL(file, root).href)) as { scene: SceneConfig }).scene, problems: [] });
for (const file of globSync('scenarios/*.json', { cwd: root })) {
  const parsed = Scenario.safeParse(JSON.parse(readFileSync(new URL(file, root), 'utf8')));
  if (parsed.success) toCheck.push(compose(parsed.data));
  else problems.push(`${file}: ${parsed.error.issues.map((q) => `${q.path.join('.')} ${q.message}`).join('; ')}`);
}
for (const { scene, problems: own } of toCheck) {
  const result = await checkScene(scene);
  problems.push(...own.map((q) => `${scene.name}: ${q}`), ...result.problems);
  walkers += result.walkers;
  animals += result.animals;
  skaters += scene.figures?.length ?? 0;
  scenes++;
}

for (const p of problems) console.log(`FAIL ${p}`);
console.log(`${problems.length ? `${problems.length} problem(s)` : 'All good'}: ${catalog.length} assets, ${checked} variations in ${themeNames.length} themes, ${filterNames.length} filters and ${peopleNames.length} kinds of people, ${scenes} scenes with ${walkers} walkers, ${animals} walking animals and ${skaters} skaters checked. Required styles: ${activeStyles.join(', ')}.`);
process.exit(problems.length ? 1 : 0);
