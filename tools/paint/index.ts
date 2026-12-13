/**
 * Painted art for a scene: an image model repaints every paintable asset in it, see docs/ART.md.
 *   npm run paint -- <scene> [--art anime] [--theme 1900s] [--quality low|high] [--res 1K] [--only gable-house,street] [--redo] [--dry]
 *
 * Opens the scene in headless Chrome, which sends each placement that wants a painting (its drawing in plain colors on a blue
 * backdrop), asks the model for what is missing, and writes assets/painted/<art>/<file>.webp with a .json beside it.
 * A painting that is replaced moves to gen/, nothing is deleted. assets/painted/QUALITY.md lists every painting and its quality.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { toolConfig } from '../vite-shared.ts';
import { artNames, artStyles, BACKDROP, paintable, type ArtName } from '../../styles/art.ts';
import type { PaintRequest } from '../../engine/paint.ts';
import { aspects, generate, model, resolutions, type Aspect, type Resolution } from '../gen/openrouter.ts';
import { bleed, crop, key, pad, png, read, write, type Raster } from '../gen/raster.ts';

const usage = 'npm run paint -- <scene> [--art anime] [--theme 1900s] [--quality low|high] [--res 1K] [--only gable-house,street] [--redo] [--dry]';
const { values: args, positionals: [scene] } = parseArgs({
  allowPositionals: true,
  options: {
    art: { type: 'string', default: 'anime' }, theme: { type: 'string' }, quality: { type: 'string', default: 'low' }, res: { type: 'string', default: '1K' },
    only: { type: 'string' }, redo: { type: 'boolean', default: false }, dry: { type: 'boolean', default: false },
  },
});
const fail = (message: string): never => { console.error(message); process.exit(1); };
if (!scene) fail(usage);
if (!artNames.includes(args.art as ArtName) || args.art === 'drawn') fail(`--art is one of ${artNames.filter((n) => n !== 'drawn').join(', ')}`);
if (!resolutions.includes(args.res as Resolution)) fail(`--res is one of ${resolutions.join(', ')}`);
if (args.quality !== 'high' && args.quality !== 'low') fail('--quality is high or low');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!existsSync(chrome)) fail(`Chrome is not at ${chrome}. Set CHROME to its path.`);

const root = fileURLToPath(new URL('../../', import.meta.url));
const paintedRoot = join(root, 'assets/painted'), folder = join(paintedRoot, args.art), gen = join(folder, 'gen');

// ---- collect what the scene wants
const wanted = new Map<string, PaintRequest>();
let release: (() => void)[] = [];
const config = toolConfig('preview', 5191);
config.plugins!.push({ name: 'paint', configureServer(s) {
  s.middlewares.use('/__hold', (_req, res) => { const done = () => res.end('ok'); release.push(done); setTimeout(done, 300_000); });
  s.middlewares.use('/__release', (_req, res) => { for (const done of release) done(); release = []; res.end('ok'); });
  s.middlewares.use('/__paint', (req, res) => {
    let text = '';
    req.on('data', (d) => { text += d; });
    req.on('end', () => { const r = JSON.parse(text) as PaintRequest; wanted.set(r.file, r); res.end('ok'); });
  });
} });
const server = await createServer({ ...config, configFile: false, logLevel: 'error', server: { ...config.server, strictPort: false, hmr: false } });
await server.listen();
const url = `http://localhost:${(server.httpServer!.address() as { port: number }).port}/?render=1&hold=1&collect=1&art=${args.art}&scene=${encodeURIComponent(scene)}${args.theme ? `&theme=${encodeURIComponent(args.theme)}` : ''}`;
const profile = mkdtempSync(join(tmpdir(), 'paint-'));
const log = await new Promise<string>((done) => {
  const child = spawn(chrome, ['--headless', '--enable-unsafe-swiftshader', '--window-size=1920,1080', '--virtual-time-budget=300000', `--user-data-dir=${profile}`, '--enable-logging=stderr', '--dump-dom', url], { stdio: ['ignore', 'ignore', 'pipe'] });
  let text = '';
  child.stderr.on('data', (d) => { text += d; });
  child.on('close', () => done(text));
});
rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
await Promise.race([server.close(), new Promise((done) => setTimeout(done, 1000))]);
const error = log.split('\n').find((l) => l.includes('CONSOLE') && /Uncaught|Error:/.test(l));
if (error) fail(error.replace(/^.*?CONSOLE[^\]]*\]\s*/, '').slice(0, 400));
if (!wanted.size) fail(`${scene} has nothing to paint in ${args.art}: no ${Object.keys(paintable).join(', ')}.`);

/** --only gable-house,street: files whose name contains any of these. */
const only = args.only?.split(',').map((o) => o.trim()).filter(Boolean);
const todo = [...wanted.values()].filter((r) => (args.redo || !r.has) && (!only || only.some((o) => r.file.includes(o))));
console.log(`${scene}: ${wanted.size} painting${wanted.size === 1 ? '' : 's'} wanted, ${[...wanted.values()].filter((r) => r.has).length} made, ${todo.length} to paint (${args.quality} quality, ${args.res}).`);
if (args.dry) { for (const r of todo) console.log(`  ${r.file}  ${r.asset} ${JSON.stringify(r.params)}${r.omit.length ? ` without ${r.omit.join(', ')}` : ''}`); process.exit(); }

// ---- paint
const ratio = (a: string) => { const [w, h] = a.split(':').map(Number); return w / h; };
mkdirSync(gen, { recursive: true });
let spent = 0;
/** Paints one piece of a drawing: padded to the nearest shape the model paints, so nothing is stretched, then cropped and keyed. */
async function paintPiece(piece: Raster, prompt: string, name: string): Promise<{ raster: Raster; aspect: Aspect; cost: number }> {
  const aspect = aspects.reduce((best, a) => Math.abs(Math.log(ratio(a) * piece.height / piece.width)) < Math.abs(Math.log(ratio(best) * piece.height / piece.width)) ? a : best) as Aspect;
  const wide = ratio(aspect) > piece.width / piece.height;
  const padded = pad(piece, wide ? Math.round(piece.height * ratio(aspect)) : piece.width, wide ? piece.height : Math.round(piece.width / ratio(aspect)), BACKDROP);
  const reference = png(padded.raster);
  writeFileSync(join(gen, `${name}-ref.png`), reference);
  const result = await generate({ prompt, refs: [reference], aspect, resolution: args.res as Resolution, quality: args.quality as 'low' | 'high' });
  writeFileSync(join(gen, `${name}.png`), result.bytes);
  const answer = read(result.bytes, { width: padded.raster.width, height: padded.raster.height });
  let keyed: Raster;
  try { keyed = key(answer, { from: 'border' }).raster; } catch (e) { console.warn(`  ${(e as Error).message}; kept as painted`); keyed = answer; }
  return { raster: crop(keyed, padded.x, padded.y, piece.width, piece.height), aspect, cost: result.cost ?? 0 };
}

/**
 * Drawings wider than 3:1 (ground, rows of roofs) are painted in overlapping tiles of about 2:1, blended where they overlap.
 * In one picture they would get a thin band of the model's frame, and it would invent bigger stones to fill it.
 */
function tiles(width: number, height: number): { x: number; width: number }[] {
  if (width / height <= 3) return [{ x: 0, width }];
  const n = Math.ceil(width / height / 2), overlap = Math.round(height * 0.4), w = Math.ceil((width + (n - 1) * overlap) / n);
  return Array.from({ length: n }, (_, i) => ({ x: Math.min(i * (w - overlap), width - w), width: w }));
}

// a stopped run (spending limit, network) still keeps what it made and updates QUALITY.md
try { for (const [n, r] of todo.entries()) {
  const drawing = read(Buffer.from(r.picture.split(',')[1], 'base64'));
  const prompt = `Image 1 is a flat vector drawing of ${paintable[r.asset].what}, on a plain flat blue background. ${artStyles[r.art].prompt} `
    + (paintable[r.asset].free ? `${paintable[r.asset].free} The same colors and the same night light. Add nothing outside its outline. `
      : 'Keep the drawing exactly as it is: the same outline, size and position, every part and detail (windows, doors, signs, ornaments, stones, snow) in its place and at its size, the same colors and the same night light. '
      + 'Add nothing and remove nothing. Draw no letters or words. ')
    + 'Leave the plain flat blue background around it as it is, with nothing painted on it.';
  const parts = tiles(drawing.width, drawing.height);
  console.log(`[${n + 1}/${todo.length}] ${r.asset} ${r.file}${parts.length > 1 ? ` (${parts.length} tiles)` : ''}...`);
  const started = Date.now();
  // each tile fades in and out over the overlap, and the sum is divided by the weights
  const sum = new Float32Array(drawing.width * drawing.height * 4), weight = new Float32Array(drawing.width * drawing.height);
  let cost = 0, aspect: Aspect = '1:1';
  for (const [i, t] of parts.entries()) {
    const done = await paintPiece(crop(drawing, t.x, 0, t.width, drawing.height), prompt, parts.length > 1 ? `${r.file}-tile${i}` : r.file);
    cost += done.cost;
    aspect = done.aspect;
    const left = i ? parts[i - 1].x + parts[i - 1].width - t.x : 0, right = i < parts.length - 1 ? t.x + t.width - parts[i + 1].x : 0;
    for (let x = 0; x < t.width; x++) {
      const w = Math.min(1, left ? (x + 0.5) / left : 1, right ? (t.width - x - 0.5) / right : 1);
      for (let y = 0; y < drawing.height; y++) {
        const at = y * drawing.width + t.x + x, from = (y * t.width + x) * 4;
        for (let c = 0; c < 4; c++) sum[at * 4 + c] += done.raster.data[from + c] * w;
        weight[at] += w;
      }
    }
  }
  const stitched = new Uint8ClampedArray(sum.length);
  for (let i = 0; i < weight.length; i++) for (let c = 0; c < 4; c++) stitched[i * 4 + c] = sum[i * 4 + c] / (weight[i] || 1);
  spent += cost;
  const painting = bleed({ width: drawing.width, height: drawing.height, data: stitched }, 24);
  const out = join(folder, `${r.file}.webp`), sidecar = `${out}.json`;
  const before = existsSync(sidecar) ? JSON.parse(readFileSync(sidecar, 'utf8')) as { made: string; scenes?: string[] } : null;
  if (existsSync(out)) renameSync(out, join(gen, `${r.file}-${(before?.made ?? 'old').replace(/[:.]/g, '-')}.webp`));
  write(painting, out, { lossy: 90 });
  const scenes = [...new Set([...(before?.scenes ?? []), scene])];
  writeFileSync(sidecar, JSON.stringify({ art: r.art, asset: r.asset, params: r.params, theme: r.theme, omit: r.omit, quality: args.quality, resolution: args.res, aspect, tiles: parts.length, model, prompt, cost, made: new Date().toISOString(), scenes }, null, 2) + '\n');
  console.log(`  ${((Date.now() - started) / 1000).toFixed(0)} s, $${cost.toFixed(3)}`);
} } catch (e) {
  console.error(`Stopped: ${(e as Error).message.slice(0, 300)}`);
  process.exitCode = 1;
}
// a painting that was already there still learns that this scene uses it
for (const r of wanted.values()) {
  const sidecar = join(folder, `${r.file}.webp.json`);
  if (!existsSync(sidecar)) continue;
  const info = JSON.parse(readFileSync(sidecar, 'utf8')) as { scenes?: string[] };
  if (!info.scenes?.includes(scene)) writeFileSync(sidecar, JSON.stringify({ ...info, scenes: [...(info.scenes ?? []), scene] }, null, 2) + '\n');
}
if (todo.length) console.log(`Spent $${spent.toFixed(3)}. npm run look -- ${scene} --art ${args.art}${args.theme ? ` --theme ${args.theme}` : ''}`);
writeQuality();

/** assets/painted/QUALITY.md: every painting, low quality first, so nothing is forgotten when they are made final. */
function writeQuality() {
  type Info = { art: string; asset: string; theme: string; quality: string; resolution: string; cost?: number; made: string; scenes?: string[]; params: unknown; omit: string[] };
  const rows: (Info & { file: string })[] = [];
  for (const art of existsSync(paintedRoot) ? readdirSync(paintedRoot) : []) {
    const dir = join(paintedRoot, art);
    if (!existsSync(dir) || art.endsWith('.md')) continue;
    for (const f of readdirSync(dir).filter((f) => f.endsWith('.webp.json')).sort()) rows.push({ ...JSON.parse(readFileSync(join(dir, f), 'utf8')) as Info, file: `${art}/${f.replace('.json', '')}` });
  }
  const draft = (r: Info) => r.quality === 'low' || r.resolution === '1K';
  const table = (list: typeof rows) => list.length ? ['| Asset | File | Theme | Quality | Size | Scenes |', '|---|---|---|---|---|---|', ...list.map((r) => `| ${r.asset}${r.omit?.length ? ` (without ${r.omit.join(', ')})` : ''} | \`${r.file}\` | ${r.theme} | ${r.quality} | ${r.resolution} | ${(r.scenes ?? []).join(', ')} |`)].join('\n') : 'None.';
  const low = rows.filter(draft), final = rows.filter((r) => !draft(r));
  writeFileSync(join(paintedRoot, 'QUALITY.md'), `# Painted assets: quality

Written by \`npm run paint\`; do not edit by hand. Drafts are made at low quality and 1K, so a look costs little.
When everything looks right, make them final with \`npm run paint -- <scene> --redo --quality high --res 2K\`. The drafts move to \`gen/\`.

## Drafts (low quality or 1K): ${low.length}

${table(low)}

## Final: ${final.length}

${table(final)}
`);
  console.log(`assets/painted/QUALITY.md: ${low.length} draft${low.length === 1 ? '' : 's'}, ${final.length} final.`);
}
