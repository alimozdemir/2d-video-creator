/**
 * Helpers for painted scenes (plates/<name>/plate.json).
 *   npm run plate -- grid <image> [--area x,y,w,h] [--step 50]   a zoomed copy of the image with a pixel grid, to read coordinates off it
 *   npm run plate -- prompts <name>                               the image prompts of a plate, for an image model
 * Writes into looks/. Needs ffmpeg.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import type { PlateScene } from '../../engine/plate/types.ts';

const usage = 'npm run plate -- grid <image> [--area x,y,w,h] [--step 50]\nnpm run plate -- prompts <name>';
const { values: args, positionals: [command, target] } = parseArgs({ allowPositionals: true, options: { area: { type: 'string' }, step: { type: 'string', default: '50' } } });
const root = fileURLToPath(new URL('../../', import.meta.url));

if (command === 'grid' && target) {
  if (!existsSync(target)) { console.error(`There is no file ${target}`); process.exit(1); }
  const step = Number(args.step), out = join(root, 'looks');
  mkdirSync(out, { recursive: true });
  const [x, y, w, h] = args.area?.split(',').map(Number) ?? [];
  const crop = args.area ? `,crop=${w}:${h}:${x}:${y}` : '';
  // lines every `step` pixels of the original, so a point's coordinates are the grid count times the step plus the crop corner
  const zoom = args.area ? Math.max(1, Math.floor(1000 / Math.max(w, h))) : 1;
  const file = join(out, `${basename(target).replace(/\.\w+$/, '')}-grid${args.area ? `-${args.area.replaceAll(',', '_')}` : ''}.png`);
  const run = spawnSync(process.env.FFMPEG ?? 'ffmpeg', ['-v', 'error', '-y', '-i', target, '-vf', `drawgrid=w=${step}:h=${step}:t=1:c=cyan@0.5${crop},scale=iw*${zoom}:ih*${zoom}:flags=neighbor`, file], { stdio: 'inherit' });
  if (run.status) process.exit(1);
  console.log(`${file}\nGrid every ${step} px of the original${args.area ? `, starting at ${x},${y}, shown ${zoom}× larger` : ''}.`);
} else if (command === 'prompts' && target) {
  const file = join(root, 'plates', target, 'plate.json');
  if (!existsSync(file)) { console.error(`There is no ${file}`); process.exit(1); }
  const plate = JSON.parse(readFileSync(file, 'utf8')) as PlateScene;
  const scale = plate.size.width / plate.frame.width;
  for (const layer of plate.layers) {
    if (!('prompt' in layer) || !layer.prompt) continue;
    const size = layer.kind === 'strip'
      ? `${Math.round(('width' in layer.source ? layer.source.width : layer.rect.width * 4) * scale)}×${Math.round(layer.rect.height * scale)} px or larger in that shape`
      : 'the size of the painting';
    const has = layer.kind === 'strip' && 'image' in layer.source ? ` (now ${layer.source.image})` : layer.kind === 'strip' ? ' (now painted as a stand-in)' : '';
    const make = layer.kind === 'strip' ? `npm run gen -- strip ${target} ${layer.id}` : '';
    console.log(`## ${layer.id}${has}\n${size}\n${layer.prompt}${make ? `\nGenerate: ${make}` : ''}\n`);
  }
} else {
  console.error(usage);
  process.exit(1);
}
