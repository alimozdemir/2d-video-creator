/**
 * Generates pictures for scenes with an image model through OpenRouter (see openrouter.ts). Every picture is saved with a
 * `.json` beside it that records the model, prompt, references and cost, and the model's raw output goes to a `gen/`
 * folder next to it, so a picture can be reprocessed without paying again (--reuse).
 *
 *   npm run gen -- image <out> --prompt "..." [--ref a.png --ref b.png] [--aspect 16:9] [--res 2K] [--quality high|low] [--fit <file>] [--key top|border]
 *       Makes a picture, edits one (one --ref) or combines several (call them "image 1", "image 2"... in the prompt).
 *       --fit scales the result to the size of a file (so a layer lines up with its painting); --key turns a flat backdrop transparent.
 *   npm run gen -- strip <plate> <layer> [--aspect 21:9] [--res 2K] [--opaque] [--reuse]
 *       Paints a strip that moves past a plate's window from its prompt, in the painting's style (the window is the reference),
 *       as one picture whose ends meet: it is turned by half its width and the model repaints where its ends join; saves it and points the layer at it, keeping its speed on screen.
 *   npm run gen -- layer <plate> <id> --prompt "..." [--ref extra.png] [--key border] [--reuse]
 *       Edits the plate's painting into a new layer of the same size (a variant with the lamp brighter, a figure on its own, the room
 *       without the figure...) and prints the layer to add to plate.json.
 *
 * Every command takes --dry: it prints the request and spends nothing. --ledger <file> books every call in a ledger with a hard limit (see ledger.ts).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import type { PlateLayer, PlateScene, Rect } from '../../engine/plate/types.ts';
import { aspects, body, generate, model, nearestAspect, resolutions, type Aspect, type Request, type Resolution } from './openrouter.ts';
import { booked } from './ledger.ts';
import { crop, cropWrap, key, loopEnds, png, read, size, write } from './raster.ts';

const usage = `npm run gen -- image <out> --prompt "..." [--ref file]... [--aspect 16:9] [--res 2K] [--quality high|low] [--fit file] [--key top|border]
npm run gen -- strip <plate> <layer> [--aspect 21:9] [--res 2K] [--opaque] [--reuse]
npm run gen -- layer <plate> <id> --prompt "..." [--ref file]... [--key border] [--reuse]
All take --dry to print the request without spending anything, and --ledger <file> to keep under a spending limit.`;

const { values: args, positionals: [command, ...rest] } = parseArgs({
  allowPositionals: true,
  options: {
    prompt: { type: 'string' }, ref: { type: 'string', multiple: true, default: [] }, aspect: { type: 'string' }, res: { type: 'string', default: '2K' },
    quality: { type: 'string', default: 'high' }, fit: { type: 'string' }, key: { type: 'string' }, 
    opaque: { type: 'boolean', default: false }, reuse: { type: 'boolean', default: false }, dry: { type: 'boolean', default: false }, ledger: { type: 'string' },
  },
});
const root = fileURLToPath(new URL('../../', import.meta.url));
const fail = (message: string): never => { console.error(message); process.exit(1); };

if (!resolutions.includes(args.res as Resolution)) fail(`--res is one of ${resolutions.join(', ')}`);
if (args.aspect && !aspects.includes(args.aspect as Aspect)) fail(`--aspect is one of ${aspects.join(', ')}`);
if (args.quality !== 'high' && args.quality !== 'low') fail('--quality is high or low');
if (args.key && args.key !== 'top' && args.key !== 'border') fail('--key is top (the backdrop is above the subject) or border (all around it)');

const BACKDROP = 'The background is one flat, even, pure chroma green (#00FF00) with no texture, gradient, shadow or light on it, so it can be keyed out. Nothing in the subject is that green.';

/** Asks the model, or replays its saved answer with --reuse. `raw` is where the answer is kept. */
async function ask(request: Request, raw: string): Promise<{ bytes: Buffer; cost?: number }> {
  const shown = { ...body({ ...request, refs: [] }), input_references: (request.refs ?? []).map((r) => (typeof r === 'string' ? relative(root, r) : `<${r.length} bytes>`)) };
  if (args.dry) { console.log(JSON.stringify(shown, null, 2)); return { bytes: Buffer.alloc(0) }; }
  // --reuse takes what the model already answered and asks only for what is missing
  if (args.reuse && existsSync(raw)) {
    console.log(`Reusing ${relative(root, raw)}`);
    return { bytes: readFileSync(raw) };
  }
  console.log(`Asking ${model} (${request.aspect}, ${request.resolution}, ${request.refs?.length ?? 0} reference${request.refs?.length === 1 ? '' : 's'})...`);
  const started = Date.now(), ledger = args.ledger ?? process.env.GEN_LEDGER;
  const result = ledger ? await booked(ledger, { what: relative(root, raw), aspect: request.aspect, resolution: request.resolution, quality: request.quality, refs: request.refs?.length ?? 0 }, () => generate(request)) : await generate(request);
  mkdirSync(dirname(raw), { recursive: true });
  writeFileSync(raw, result.bytes);
  console.log(`  ${((Date.now() - started) / 1000).toFixed(1)} s${result.cost !== undefined ? `, $${result.cost.toFixed(4)}` : ''} → ${relative(root, raw)}`);
  return result;
}

const rawPath = (out: string, suffix = '') => join(dirname(out), 'gen', `${basename(out, extname(out))}${suffix}.png`);

function record(out: string, info: Record<string, unknown>): void {
  writeFileSync(`${out}.json`, `${JSON.stringify({ model, created: new Date().toISOString(), ...info }, null, 2)}\n`);
}

function loadPlate(name: string): { file: string; folder: string; plate: PlateScene } {
  const folder = join(root, 'plates', name), file = join(folder, 'plate.json');
  if (!existsSync(file)) fail(`There is no ${relative(root, file)}`);
  return { file, folder, plate: JSON.parse(readFileSync(file, 'utf8')) as PlateScene };
}

/** The painting a plate is built on: the image layer with the window cut into it, else its first image layer (a separate view may lie under it). */
function paintingOf(plate: PlateScene) {
  const images = plate.layers.filter((l): l is Extract<PlateLayer, { kind: 'image' }> => l.kind === 'image');
  return images.find((l) => l.cut) ?? images[0] ?? fail(`${plate.name} has no image layer`);
}

/** Changes one layer's source and cycles in plate.json, leaving the rest of the file as it was written. */
function patchStrip(text: string, id: string, source: string, cycles: number): string {
  const start = text.indexOf(`"id": "${id}"`);
  if (start < 0) fail(`Could not find layer ${id} in plate.json`);
  const at = text.indexOf('"source":', start), open = text.indexOf('{', at), close = text.indexOf('}', open);
  const next = text.indexOf('"id":', start + 1);
  if (at < 0 || (next > 0 && at > next)) fail(`Layer ${id} has no "source" to replace`);
  let out = `${text.slice(0, open)}${source}${text.slice(close + 1)}`;
  const c = out.slice(start).search(/"cycles":\s*-?\d+/);
  if (c >= 0 && (next < 0 || start + c < next)) out = out.slice(0, start + c) + out.slice(start + c).replace(/"cycles":\s*-?\d+/, `"cycles": ${cycles}`);
  return out;
}

async function image(out: string): Promise<void> {
  if (!args.prompt) fail('image needs --prompt');
  for (const r of args.ref) if (!existsSync(r)) fail(`There is no ${r}`);
  const fit = args.fit ? size(args.fit) : undefined;
  const aspect = (args.aspect as Aspect | undefined) ?? (fit ? nearestAspect(fit.width, fit.height) : args.ref.length ? 'auto' : '16:9');
  const prompt = args.key ? `${args.prompt}\n${BACKDROP}` : args.prompt!;
  const request: Request = { prompt, refs: args.ref, aspect, resolution: args.res as Resolution, quality: args.quality as 'high' | 'low' };
  const raw = rawPath(out), { bytes, cost } = await ask(request, raw);
  if (args.dry) return;
  let picture = read(bytes, fit);
  if (args.key) picture = key(picture, { from: args.key as 'top' | 'border' }).raster;
  mkdirSync(dirname(out), { recursive: true });
  write(picture, out);
  record(out, { prompt, refs: args.ref.map((r) => relative(dirname(out), r)), aspect, resolution: args.res, quality: args.quality, key: args.key, fit: args.fit, raw: relative(dirname(out), raw), cost });
  console.log(`${relative(root, out)} (${picture.width}×${picture.height})`);
}

async function strip(name: string, id: string): Promise<void> {
  const { file, folder, plate } = loadPlate(name);
  const layer = plate.layers.find((l) => l.id === id);
  if (!layer || layer.kind !== 'strip') return fail(`${name} has no strip layer ${id}`);
  if (!layer.prompt) fail(`${id} has no prompt`);
  const aspect = (args.aspect as Aspect | undefined) ?? '21:9';
  const strips = plate.layers.filter((l) => l.kind === 'strip');
  // the backmost strip is the sky and fills the window; the ones in front need to be see-through above their land
  const opaque = args.opaque || strips[0] === layer, moves = layer.cycles !== 0;
  const painting = paintingOf(plate), source = read(join(folder, painting.image));
  const r: Rect = layer.rect, pad = Math.round(Math.max(r.width, r.height) * 0.08);
  const window = png(crop(source, r.x - pad, r.y - pad, r.width + 2 * pad, r.height + 2 * pad));
  const backdrop = opaque ? '' : `\nOnly the land and what stands on it are painted; there is no sky. ${BACKDROP}`;
  const brief = `Image 1 is the window of a painting. Paint, in exactly its style, brushwork, light and palette, what is seen through that window: ${layer.prompt}\n`
    + 'A wide panorama seen side-on from a moving train, nothing cut off at the top. No window frame, no glass, no curtains, no interior, no people, no text.'
    + (moves ? ' Everything is level: the horizon, the ground line and anything that runs along it (rails, a fence, a road) are straight and horizontal from edge to edge, at the same height at the left and the right edge, so the two ends of the picture can meet.' : '')
    + backdrop;
  const out = join(folder, `${id}.webp`), log: Record<string, unknown>[] = [];
  const settings = { aspect, resolution: args.res as Resolution, quality: args.quality as 'high' | 'low' };
  const first = await ask({ prompt: brief, refs: [window], ...settings }, rawPath(out, '-1'));
  log.push({ prompt: brief, raw: relative(folder, rawPath(out, '-1')), cost: first.cost });
  let picture = args.dry ? undefined : read(first.bytes, { height: read(first.bytes).height });
  if (moves) {
    // the picture turned by half its width: its two ends now meet in the middle, and its new ends are its old middle, which runs on.
    // The model repaints the meeting; the whole repainted picture is the strip, so it starts and ends the same way.
    const prompt = 'Image 1 is a painted panorama whose two ends were put together down its middle, so there is a break there. Repaint the picture as one continuous scene, keeping all of it as it is except the break: the horizon, the ground line and anything that runs along it (rails, a fence, a road) run on straight through the middle at the same height, the land and light flow on, and there is no vertical line. Same style, same scale, same detail.'
      + backdrop;
    const turned = picture ? png(cropWrap(picture, Math.round(picture.width / 2), picture.width)) : Buffer.alloc(0);
    const second = await ask({ prompt, refs: [turned], ...settings }, rawPath(out, '-loop'));
    log.push({ prompt, raw: relative(folder, rawPath(out, '-loop')), cost: second.cost });
    // the model drifts a little at the picture's edges, so its ends are cross-faded over a narrow band
    if (picture) { const repainted = read(second.bytes, { width: picture.width, height: picture.height }); picture = loopEnds(repainted, Math.round(repainted.width * 0.015)); }
  }
  if (args.dry || !picture) return;
  // on screen the strip is as tall as its window at the output size: no need to keep more
  const scaled = read(png(picture), { height: Math.round(r.height * plate.size.width / plate.frame.width) });
  const finished = opaque ? scaled : key(scaled, { from: 'top' }).raster;
  // keep the speed on screen: the same pixels per loop as the source it replaces, in whole cycles
  const shownWidth = (w: number, h: number) => (w / h) * r.height;
  const before = 'image' in layer.source ? (() => { const s = size(join(folder, layer.source.image)); return shownWidth(s.width, s.height); })() : layer.source.width;
  write(finished, out);
  const after = shownWidth(finished.width, finished.height);
  const cycles = layer.cycles === 0 ? 0 : Math.sign(layer.cycles) * Math.max(1, Math.round(Math.abs(layer.cycles) * before / after));
  if (after < r.width && cycles !== 0) fail(`${id}: the strip came out ${Math.round(after)} px wide in the window, narrower than its ${r.width} px; use a wider --aspect`);
  writeFileSync(file, patchStrip(readFileSync(file, 'utf8'), id, `{ "image": "${id}.webp", "blend": 0 }`, cycles));
  record(out, { layer: id, steps: log, aspect, resolution: args.res, opaque, replaced: layer.source, cycles: { before: layer.cycles, after: cycles } });
  console.log(`${relative(root, out)} (${finished.width}×${finished.height}${moves ? ', one picture made to loop' : ''}); ${id} now uses it, ${cycles} cycles per loop (was ${layer.cycles}).`);
}

async function layer(name: string, id: string): Promise<void> {
  if (!args.prompt) fail('layer needs --prompt');
  const { folder, plate } = loadPlate(name), painting = join(folder, paintingOf(plate).image);
  const fit = size(painting), out = join(folder, `${id}.webp`);
  const prompt = `Image 1 is a painting. ${args.prompt}\nKeep the painting's exact framing, perspective, style and light: everything that is not asked to change stays where it is.${args.key ? `\n${BACKDROP}` : ''}`;
  const request: Request = { prompt, refs: [painting, ...args.ref], aspect: nearestAspect(fit.width, fit.height), resolution: args.res as Resolution, quality: args.quality as 'high' | 'low' };
  const raw = rawPath(out), { bytes, cost } = await ask(request, raw);
  if (args.dry) return;
  let picture = read(bytes, fit);
  if (args.key) picture = key(picture, { from: args.key as 'top' | 'border' }).raster;
  write(picture, out);
  record(out, { prompt, refs: request.refs!.map((r) => relative(folder, r as string)), aspect: request.aspect, resolution: args.res, key: args.key, raw: relative(folder, raw), cost });
  console.log(`${relative(root, out)} (${picture.width}×${picture.height}). Add it to plates/${name}/plate.json, e.g. after the painting:`);
  console.log(JSON.stringify({ id, kind: 'image', image: `${id}.webp`, clip: { rect: { x: 0, y: 0, width: fit.width, height: fit.height }, feather: 30 }, pulse: { amount: 0.6, cycles: 4 } }));
}

const [a, b] = rest;
if (command === 'image' && a) await image(a);
else if (command === 'strip' && a && b) await strip(a, b);
else if (command === 'layer' && a && b) await layer(a, b);
else fail(usage);
