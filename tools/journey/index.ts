/**
 * Long rides that never repeat (journeys/<name>/journey.json, docs/JOURNEYS.md): stills, checks, samples and the whole film.
 *
 *   npm run journey -- plan <name>                                          prints the timetable of the video and who is on board
 *   npm run journey -- look <name> --t 95,1:20:05,stop:3-10 [--view x,y,zoom] [--sheet 4] [--out name]   stills in looks/, or one sheet of them
 *   npm run journey -- samples <name> [--only northern-lights]              the short clips named in `samples`, with sound
 *   npm run journey -- overview <name> [--seconds 90]                       the whole ride in a minute and a half
 *   npm run journey -- check <name>                                         timetable, speed, who is on board, and whether any view comes back
 *   npm run journey -- words <name>                                         title, text and chapters for the upload
 *   npm run journey -- render <name> [--no-sound] [--workers 2] [--fps 30] [--scale 1] [--again]   the film, thumbnail and description in videos/<name>/;
 *                                                                           stopped, the same command goes on where it was
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { timeline } from '../../engine/journey/timeline.ts';
import type { JourneyScene } from '../../engine/journey/types.ts';
import { ffmpeg, run } from '../export/capture.ts';
import { clip, film, pen, pieces } from './film.ts';
import { drawMoments, type Shot } from './draw.ts';
import { check } from './check.ts';

const usage = 'npm run journey -- plan|look|samples|overview|check|words|render <name> [...]  (see the top of tools/journey/index.ts)';
const { values: args, positionals: [command, name] } = parseArgs({
  allowPositionals: true, allowNegative: true,
  options: { t: { type: 'string' }, view: { type: 'string' }, sheet: { type: 'string' }, width: { type: 'string', default: '640' }, out: { type: 'string' }, scale: { type: 'string', default: '1' }, fps: { type: 'string', default: '30' }, notes: { type: 'boolean', default: false }, only: { type: 'string' }, seconds: { type: 'string', default: '90' }, sound: { type: 'boolean', default: true }, workers: { type: 'string', default: '2' }, again: { type: 'boolean', default: false }, crf: { type: 'string', default: '18' }, thumbnail: { type: 'string' } },
});
const repo = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const fail = (message: string): never => { console.error(message); process.exit(1); };
if (!command || !name) fail(usage);
const dataFile = repo(`journeys/${name}/journey.json`);
if (!existsSync(dataFile)) fail(`There is no journeys/${name}/journey.json`);
const j = JSON.parse(readFileSync(dataFile, 'utf8')) as JourneyScene, line = timeline(j);
const two = (x: number) => String(Math.floor(x)).padStart(2, '0');
export const clock = (t: number) => `${Math.floor(t / 3600)}:${two((t / 60) % 60)}:${two(t % 60)}`;
const day = (m: number) => `${two((m / 60) % 24)}:${two(m % 60)}`;

/** 95 | 1:20:05 | stop:3-10 (seconds round the arrival) | leave:3+5 | at:12.5 | a..b/step */
function moments(text: string): number[] {
  return text.split(',').flatMap((part) => {
    const span = /^(.+)\.\.(.+)\/([\d.]+)$/.exec(part);
    if (span) { const [a, b] = [one(span[1]), one(span[2])], out = []; for (let t = a; t <= b + 1e-6; t += Number(span[3])) out.push(t); return out; }
    return [one(part)];
  });
}
function one(part: string): number {
  const m = /^(stop|leave):(\d+)([+-][\d.]+)?$/.exec(part);
  if (m) return line.stops[Number(m[2])][m[1] === 'stop' ? 'arrive' : 'depart'] + Number(m[3] ?? 0);
  const near = /^at:([\d.]+)([+-][\d.]+)?$/.exec(part);
  if (near) return line.time(Number(near[1])) + Number(near[2] ?? 0);
  return part.split(':').reduce((sum, x) => sum * 60 + Number(x), 0);
}

function encode(argv: string[], pixels: Buffer): Promise<void> {
  return new Promise((done, bad) => {
    const child = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...argv], { stdio: ['pipe', 'inherit', 'inherit'] });
    child.on('error', bad); child.on('close', (c) => (c ? bad(new Error('ffmpeg failed')) : done()));
    child.stdin.on('error', () => {}); child.stdin.end(pixels);
  });
}

async function look() {
  const list = moments(args.t ?? '60'), views = args.view ? args.view.split(';').map((v) => v.split(',').map(Number)) : [null];
  const shots: Shot[] = views.flatMap((v) => list.map((t) => ({ t, view: v ? [v[0] - 960, 1080 - v[1], v[2]] as [number, number, number] : undefined })));
  const out = repo('looks/'); mkdirSync(out, { recursive: true });
  let W = 1920, H = 1080, sheet: Buffer | null = null;
  const cols = Math.min(Number(args.sheet ?? 1), shots.length), w = Number(args.width), rows = Math.ceil(shots.length / cols);
  let h = 0;
  await drawMoments({
    scene: name!, shots, look: args.notes, scale: Number(args.scale),
    size: (a, b) => { W = a; H = b; h = Math.round((w * H) / W); if (args.sheet) sheet = Buffer.alloc(cols * w * rows * h * 3); },
    async frame(i, px, note) {
      if (note) console.log(JSON.stringify(note));
      if (!sheet) { const f = join(out, `${args.out ?? name}-${shots.length > 1 ? `${i}-` : ''}${shots[i].t.toFixed(2)}.png`); await encode(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-i', '-', '-vf', 'vflip', '-pix_fmt', 'rgb24', f], px); console.log(f); return; }
      const x0 = (i % cols) * w, y0 = Math.floor(i / cols) * h, k = W / w;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let r = 0, g = 0, b = 0, n = 0;
        const n0 = Math.max(1, Math.round(k));
        for (let v = 0; v < n0; v++) for (let u = 0; u < n0; u++) { const o = ((H - 1 - Math.min(H - 1, Math.floor(y * k) + v)) * W + Math.min(W - 1, Math.floor(x * k) + u)) * 4; r += px[o]; g += px[o + 1]; b += px[o + 2]; n++; }
        const o = ((y0 + y) * cols * w + x0 + x) * 3; sheet![o] = r / n; sheet![o + 1] = g / n; sheet![o + 2] = b / n;
      }
    },
  });
  if (sheet) { const f = join(out, `${args.out ?? `${name}-sheet`}.jpg`); await encode(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${cols * w}x${rows * h}`, '-i', '-', '-q:v', '2', f], sheet); console.log(f); }
}

function plan() {
  console.log(`${j.title}: ${clock(j.seconds)}, ${(line.length / 1000).toFixed(0)} km of line`);
  j.stops.forEach((s, i) => { const k = line.stops[i]; console.log(`${clock(k.arrive)}  ${day(line.clock(k.arrive))}  ${s.name.padEnd(16)} stands ${s.stand} s, on ${j.trips.filter((p) => p.on === i).map((p) => p.who).join(' ') || '-'}; off ${j.trips.filter((p) => p.off === i).map((p) => p.who).join(' ') || '-'}`); });
}

const videos = () => { const dir = repo(`videos/${name}/`); mkdirSync(dir, { recursive: true }); return dir; };
const start = (s: { stop?: number; at?: number; offset?: number }) => (s.stop !== undefined ? line.stops[s.stop].arrive : line.time(s.at!)) + (s.offset ?? 0);

async function samples() {
  for (const [id, s] of Object.entries(j.samples ?? {})) {
    if (args.only && !args.only.split(',').includes(id)) continue;
    await clip(name!, Math.max(0, start(s)), s.seconds, join(videos(), `sample-${id}.mp4`), { fps: Number(args.fps), scale: Number(args.scale), audio: args.sound });
  }
}

/** The whole ride quickly. Stops get more of the time than their share, so one can read their names. */
async function overview() {
  const fps = Number(args.fps), long = Number(args.seconds), frames = Math.round(long * fps), weight: number[] = [];
  for (let t = 0; t < j.seconds; t++) weight.push(line.speed(t) < 6 ? 1.7 : 1);
  const sum = weight.reduce((a, b) => a + b, 0), shots: { t: number }[] = [];
  let k = 0, gone = 0;
  for (let i = 0; i < frames; i++) { const want = (i / frames) * sum; while (gone + weight[k] <= want) gone += weight[k++]; shots.push({ t: k + (want - gone) / weight[k] }); }
  const file = join(videos(), 'overview.mp4');
  let p!: ReturnType<typeof pen>;
  await drawMoments({ scene: name!, shots, size: (w, h) => { p = pen(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(fps), '-i', '-', '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', file]); }, frame: (_, px) => p.write(px) });
  await p.end(); console.log(file);
}

async function render() {
  const info = await film(name!, { fps: Number(args.fps), scale: Number(args.scale), crf: args.crf, workers: Number(args.workers), again: args.again, sound: args.sound }), out = videos(), file = join(out, `${name}.mp4`), sound = args.sound && info.audioFile;
  await run([...pieces(info.loopFile), ...(sound ? ['-i', info.audioFile!] : []), '-map', '0:v', ...(sound ? ['-map', '1:a', '-c:a', 'copy'] : []), '-c:v', 'copy', '-t', String(j.seconds), '-movflags', '+faststart', file], { progress: (s) => void (process.stdout.isTTY && process.stdout.write(`\r  Joining ${((100 * s) / j.seconds).toFixed(0)}%   `)) });
  const at = args.thumbnail ? one(args.thumbnail) : j.thumbnail ? start(j.thumbnail) : 60;
  await drawMoments({ scene: name!, shots: [{ t: at }], frame: (_, px) => encode(['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '1920x1080', '-i', '-', '-vf', 'vflip', '-frames:v', '1', '-q:v', '2', join(out, 'thumbnail.jpg')], px) });
  writeFileSync(join(out, 'description.txt'), describe(sound ? info.layers : ''));
  console.log([file, join(out, 'thumbnail.jpg'), join(out, 'description.txt')].join('\n'));
}

function describe(layers: string): string {
  const [first, last] = [j.stops[0], j.stops.at(-1)!];
  if (j.upload) {
    // every stop and every great moment is a chapter: the first at 0:00:00, none shorter than YouTube's 10 s
    const u = j.upload, marks = [...j.stops.map((s, i) => ({ t: i ? line.stops[i].arrive : 0, name: `${s.name} · ${s.arrive ?? s.depart}` })), ...u.chapters.map((c) => ({ t: line.time(c.at), name: c.name }))].sort((a, b) => a.t - b.t).filter((c, i, all) => !i || c.t - all[i - 1].t >= 10);
    return [`TITLE: ${u.title}`, '', ...u.lines.flatMap((l) => [l, '']), `${clock(j.seconds)}, one ride from beginning to end: nothing is repeated.${layers ? ` Quiet sound: ${layers}.` : ''}`, '', 'CHAPTERS', ...marks.map((c) => `${clock(c.t)} ${c.name}`), '', u.note, '', u.tags.slice(0, 3).map((t) => `#${t.split(' ').map((w) => w[0].toUpperCase() + w.slice(1)).join('')}`).join(' '), '', `TAGS: ${u.tags.join(', ')}`, ''].join('\n');
  }
  return [j.title, '', j.idea, '', `${clock(j.seconds)}, one ride from beginning to end: nothing is repeated.${layers ? ` Quiet sound: ${layers}.` : ''}`, '', 'Stops (time in the video, name, time by the timetable)',
    ...j.stops.map((s, i) => `${clock(i ? line.stops[i].arrive : 0)}  ${s.name}  ${s.arrive ?? s.depart}`), '', `After the timetable of the real night train, ${first.name} ${first.depart} to ${last.name} ${last.arrive}. The ride is shortened; the land ${j.view === 'outside' ? 'and the train are drawn' : 'outside is painted'}, not filmed.`, ''].join('\n');
}

/** Writes only what is said about the video, without a render. */
function words() { console.log(describe('')); }

const commands: Record<string, () => Promise<void> | void> = { words, look, plan, samples, overview, render, check: () => check(name!, args.sound) };
if (!commands[command!]) fail(usage);
try { await commands[command!](); } catch (e) { console.error(`\n${(e as Error).message}`); process.exitCode = 1; }
setTimeout(() => process.exit(), 700);
