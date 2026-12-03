/** Checks every catalog asset in every style. Run: npm run validate */
import { existsSync, globSync, readFileSync } from 'node:fs';
import { XMLValidator } from 'fast-xml-parser';
import { catalog, exportName } from '../../assets/catalog.ts';
import { checkCrowd } from './crowd.ts';
import { checkWalk } from './motion.ts';
import type { Vec } from '../../engine/gait.ts';
import type { SceneConfig } from '../../engine/types.ts';
import { activeStyles, allStyles } from '../../styles/active.ts';
import type { StyleTokens } from '../../styles/schema.ts';

const root = new URL('../../', import.meta.url);
const RIG = ['head', 'torso', 'armL', 'armR'];
const problems: string[] = [];
let checked = 0;

// Source rules: no raw colors, no hidden sources of change.
for (const file of globSync('{assets,engine,fx,scenes}/**/*.ts', { cwd: root })) {
  const source = readFileSync(new URL(file, root), 'utf8');
  if (/['"`]#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(/i.test(source)) problems.push(`${file}: raw color in source`);
  if (/Math\.random|Date\.now|new Date|performance\.now|requestAnimationFrame|setTimeout|setInterval/.test(source)) problems.push(`${file}: non-deterministic call`);
}

/** The same asset must have the same size and parts in every style. */
const reference = new Map<string, string>();

for (const style of allStyles) {
  const tokens: StyleTokens = (await import(new URL(`styles/${style}/tokens.ts`, root).href)).tokens;
  const colors = new Set((JSON.stringify(tokens).match(/#[0-9a-f]{6}/gi) ?? []).map((c) => c.toUpperCase()));
  const opacities = new Set(Object.values(tokens.shading.opacity));

  const listed = new Set(catalog.map((a) => `assets/${style}/${a.category}/${a.file}.ts`));
  for (const file of globSync(`assets/${style}/**/*.ts`, { cwd: root })) if (!listed.has(file)) problems.push(`${file}: not in assets/catalog.ts`);

  for (const { file, category, variants } of catalog) {
    const path = `assets/${style}/${category}/${file}.ts`;
    // inactive styles may lag behind, but whatever they have must still be correct
    if (!existsSync(new URL(path, root))) { if (activeStyles.includes(style)) problems.push(`${path}: missing`); continue; }
    const make = (await import(new URL(path, root).href))[exportName(file)];
    if (typeof make !== 'function') { problems.push(`${path}: does not export ${exportName(file)}`); continue; }

    variants.forEach((params, i) => {
      checked++;
      const found = new Set<string>();
      const out: string = make(params);
      const xml = XMLValidator.validate(out);
      if (xml !== true) found.add(`invalid SVG: ${xml.err.msg}`);
      if (/NaN|undefined|Infinity|@[a-z]/.test(out)) found.add('unresolved value in output');
      if (out !== make(params)) found.add('output differs between calls');

      const [x, y, w, h] = (out.match(/^<svg [^>]*viewBox="([^"]+)"/)?.[1] ?? '').split(' ').map(Number);
      if (!(w > 0 && h > 0)) found.add('bad viewBox');
      if (!(Math.abs(x + w / 2) <= 0.02 && Math.abs(y + h) <= 0.02)) found.add('anchor is not bottom-center');

      for (const [, c] of out.matchAll(/(?:fill|stroke|stop-color)="([^"]+)"/g)) if (c !== 'none' && !c.startsWith('url(#') && !colors.has(c.toUpperCase())) found.add(`color ${c} is not a token`);
      for (const [, v] of out.matchAll(/opacity="([^"]+)"/g)) if (!opacities.has(Number(v))) found.add(`opacity ${v} is not a token`);
      const ids = new Set([...out.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
      for (const [, ref] of out.matchAll(/url\(#([^)]+)\)/g)) if (!ids.has(ref)) found.add(`missing definition ${ref}`);

      const parts = [...out.matchAll(/data-rig="([^"]+)" data-pivot="([^"]+)"/g)].map((m) => m[1]);
      if (category === 'characters') for (const part of RIG) if (!parts.includes(part)) found.add(`missing rig group ${part}`);

      const key = `${file}#${i}`, shape = `${w}×${h} [${parts.join(',')}]`;
      if (!reference.has(key)) reference.set(key, shape);
      else if (reference.get(key) !== shape) found.add(`size or parts differ from ${allStyles[0]}: ${shape} vs ${reference.get(key)}`);

      for (const p of found) problems.push(`${path} variant ${i}: ${p}`);
    });
  }
}

// Every walker in every scene, with the legs exactly as drawn.
let walkers = 0, figureCount = 0;
for (const file of globSync('scenes/**/*.ts', { cwd: root })) {
  const { scene } = (await import(new URL(file, root).href)) as { scene: SceneConfig };
  problems.push(...new Set(checkCrowd(scene)));
  figureCount += scene.figures?.length ?? 0;
  for (const p of scene.placements) {
    if (!p.travel?.gait) continue;
    walkers++;
    const art: string = Object.values(await import(new URL(`assets/${scene.style}/${p.asset}.ts`, root).href) as Record<string, (q?: object) => string>)[0](p.params);
    const k = Number(art.match(/<g transform="scale\(([^)]+)\)"/)?.[1] ?? 1);
    const joint = (name: string): Vec => { const [x, y] = art.match(new RegExp(`data-rig="${name}" data-pivot="([^"]+)"`))![1].split(',').map(Number); return [x * k, -y * k]; };
    const stride = Math.abs(p.travel.distance) * p.travel.cycles / p.travel.gait.cycles / (p.scale ?? 1);
    for (const n of ['L', 'R']) problems.push(...checkWalk(`${scene.name}, walker at y ${p.y}, leg ${n}`, { hip: joint(`leg${n}`), knee: joint(`shin${n}`), ankle: joint(`foot${n}`) }, stride));
  }
}

for (const p of problems) console.log(`FAIL ${p}`);
console.log(`${problems.length ? `${problems.length} problem(s)` : 'All good'}: ${catalog.length} assets, ${checked} variations, ${walkers} walkers and ${figureCount} skaters checked. Required styles: ${activeStyles.join(', ')}.`);
process.exit(problems.length ? 1 : 0);
