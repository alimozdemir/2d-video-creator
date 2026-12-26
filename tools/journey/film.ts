/**
 * The long film of a journey. The picture is drawn in pieces of a minute, each its own file in videos/.loops/<name>-journey-.../, so a
 * stopped render goes on where it was. The sound is worked out for the whole ride. Neither is ever repeated.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { trainLayers, trainSound } from '../../audio/train.ts';
import { timeline, type Timeline } from '../../engine/journey/timeline.ts';
import type { JourneyScene } from '../../engine/journey/types.ts';
import { ffmpeg, type Captured } from '../export/capture.ts';
import { drawMoments } from './draw.ts';

const repo = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
export const PIECE = 60;
/** What every encoder of these films is told; the pieces must be alike to be joined. */
const picture = (fps: number, crf: string) => ['-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', crf, '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-g', String(fps * 2)];

export interface Pen { write(data: Uint8Array): Promise<void>; end(): Promise<void> }
/** An ffmpeg that is fed by hand. */
export function pen(argv: string[]): Pen {
  const child = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...argv], { stdio: ['pipe', 'inherit', 'pipe'] });
  let log = '';
  child.stderr!.on('data', (d) => { log += d; });
  const closed = new Promise<void>((done, fail) => { child.on('error', fail); child.on('close', (code) => (code ? fail(new Error(`ffmpeg stopped: ${log.trim()}`)) : done())); });
  closed.catch(() => {});
  child.stdin!.on('error', () => {});
  return {
    write: (data) => (child.stdin!.write(data) ? Promise.resolve() : Promise.race([new Promise<void>((done) => child.stdin!.once('drain', done)), closed])),
    end: () => { child.stdin!.end(); return closed; },
  };
}
const raw = (w: number, h: number, fps: number) => ['-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(fps), '-i', '-'];

export function readJourney(name: string): { j: JourneyScene; line: Timeline } {
  const j = JSON.parse(readFileSync(repo(`journeys/${name}/journey.json`), 'utf8')) as JourneyScene;
  return { j, line: timeline(j) };
}

/** A ride and those it borrows drawings from, its own first. */
export function lenders(name: string): string[] { const out: string[] = []; for (let n: string | undefined = name; n; n = readJourney(n).j.base) out.push(n); return out; }

/** Everything the picture depends on, so pieces of an older version are noticed. */
function fingerprint(name: string): string {
  const h = createHash('sha256'), add = (dir: string, pick: (f: string) => boolean) => { for (const f of readdirSync(repo(dir)).filter(pick).sort()) h.update(f).update(readFileSync(repo(`${dir}/${f}`))); };
  add('engine/journey', (f) => f.endsWith('.ts')); add(`journeys/${name}`, (f) => f === 'journey.json');
  if (readJourney(name).j.view) { add('engine/outside', (f) => f.endsWith('.ts')); if (readJourney(name).j.view === 'flight') { add('engine/flight', (f) => f.endsWith('.ts')); if (readJourney(name).j.detail) add('engine/flight/fine', (f) => f.endsWith('.ts')); } for (const n of lenders(name)) if (existsSync(repo(`journeys/${n}/svg`))) add(`journeys/${n}/svg`, () => true); }
  for (const n of lenders(name)) if (existsSync(repo(`journeys/${n}/art`))) add(`journeys/${n}/art`, (f) => f !== 'gen');
  return h.digest('hex').slice(0, 16);
}

/** One span of the ride as a clip with its sound. */
export async function clip(name: string, from: number, seconds: number, file: string, o: { fps: number; scale: number; crf?: string; volume?: number; audio?: boolean }): Promise<void> {
  const { line } = readJourney(name), { fps } = o, frames = Math.round(seconds * fps), silent = `${file}.picture.mp4`;
  let p: Pen, w = 0, h = 0; const began = performance.now();
  await drawMoments({
    scene: name, scale: o.scale, shots: Array.from({ length: frames }, (_, i) => ({ t: Math.min(line.seconds, from + i / fps) })),
    size: (a, b) => { w = a; h = b; p = pen([...raw(w, h, fps), ...picture(fps, o.crf ?? '17'), silent]); },
    async frame(i, px) { await p.write(px); if (process.stdout.isTTY && i % fps === fps - 1) process.stdout.write(`\r  ${file.split('/').pop()}: ${i + 1}/${frames}, ${((i + 1) / ((performance.now() - began) / 1000)).toFixed(1)} per second   `); },
  });
  await p!.end(); console.log(`  ${file.split('/').pop()}: ${frames} frames, ${(frames / ((performance.now() - began) / 1000)).toFixed(1)} per second`);
  if (o.audio === false) { renameSync(silent, file); return; }
  const sound = pen(['-f', 's16le', '-ar', '48000', '-ac', '2', '-i', '-', '-i', silent, '-map', '1:v', '-map', '0:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-t', String(seconds), file]);
  await ride(line, from, seconds, o.volume ?? 0, sound);
  rmSync(silent);
}

/** Plays the sound of a span into an ffmpeg. The filters settle for ten seconds before it. */
async function ride(line: Timeline, from: number, seconds: number, volume: number, out: Pen, say?: (done: number) => void) {
  const RATE = 48000, lead = Math.min(from, 10), s = trainSound(line, RATE, volume, from - lead);
  if (lead) s.next(lead);
  for (let t = 0; t < seconds; t += 10) {
    const long = Math.min(10, seconds - t), { left, right } = s.next(long), pcm = Buffer.alloc(left.length * 4);
    for (let i = 0; i < left.length; i++) { pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, left[i])) * 32767), i * 4); pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, right[i])) * 32767), i * 4 + 2); }
    await out.write(pcm); say?.(t + long);
  }
  await out.end();
}

export interface FilmOptions { fps: number; scale: number; crf: string; workers: number; again?: boolean; sound?: boolean; /** Only the first seconds, for a trial. */ until?: number }
export const filmFolder = (name: string, fps: number, scale: number) => repo(`videos/.loops/${name}-journey${scale !== 1 ? `-x${scale}` : ''}-${fps}fps`);

/** Draws what is missing of the film and returns it the way `capture` returns a loop: `loop` is the whole ride, played once. */
export async function film(name: string, o: FilmOptions): Promise<Captured> {
  const { j, line } = readJourney(name), dir = filmFolder(name, o.fps, o.scale), print = fingerprint(name), noteFile = join(dir, 'film.json');
  mkdirSync(dir, { recursive: true });
  const seconds = Math.min(j.seconds, o.until ?? Infinity), count = Math.ceil(seconds / PIECE), piece = (k: number) => join(dir, `piece-${String(k).padStart(4, '0')}.mp4`), had = existsSync(noteFile) ? JSON.parse(readFileSync(noteFile, 'utf8')) as { print: string } : null;
  // drawn anew: the old pieces go first, or a stopped render would later go on between old ones
  if (o.again) for (const f of readdirSync(dir)) if (/^piece-\d+\.mp4(\.part)?$/.test(f)) rmSync(join(dir, f));
  const missing = Array.from({ length: count }, (_, k) => k).filter((k) => !existsSync(piece(k)));
  if (had && had.print !== print && missing.length < count) throw new Error(`The scene changed since the pieces in ${dir} were drawn. --again draws them all anew.`);
  writeFileSync(noteFile, JSON.stringify({ print, seconds: j.seconds, piece: PIECE, fps: o.fps, scale: o.scale }));
  const size = { width: j.size.width * o.scale, height: j.size.height * o.scale }, perPiece = PIECE * o.fps, began = performance.now();
  let done = 0;
  const work = async (list: number[]) => {
    if (!list.length) return;
    let p: Pen | null = null, at = 0;
    const lengths = list.map((k) => Math.min(perPiece, Math.round(j.seconds * o.fps) - k * perPiece));
    const owner = lengths.flatMap((n, q) => Array.from({ length: n }, (_, i) => ({ q, i })));
    await drawMoments({
      scene: name, scale: o.scale, shots: owner.map(({ q, i }) => ({ t: list[q] * PIECE + i / o.fps })),
      async frame(f, px) {
        const { q, i } = owner[f], part = `${piece(list[q])}.part`;
        if (i === 0) p = pen([...raw(size.width, size.height, o.fps), ...picture(o.fps, o.crf), '-f', 'mp4', part]);
        await p!.write(px); at++; done++;
        // a piece counts once it is whole
        if (i === lengths[q] - 1) { await p!.end(); renameSync(part, piece(list[q])); const s = (performance.now() - began) / 1000; console.log(`  piece ${list[q] + 1}/${count}, ${(done / s).toFixed(1)} frames per second, ${((missing.length * perPiece - done) / (done / s) / 60).toFixed(0)} min to go`); }
      },
    });
  };
  if (missing.length) {
    console.log(`${name}: ${missing.length} of ${count} pieces to draw, ${size.width}×${size.height} at ${o.fps} fps, ${o.workers} at a time, into ${dir}`);
    const share = Math.ceil(missing.length / o.workers);
    await Promise.all(Array.from({ length: o.workers }, (_, w) => work(missing.slice(w * share, (w + 1) * share))));
  }
  const list = join(dir, 'film.txt');
  writeFileSync(list, Array.from({ length: count }, (_, k) => `file '${piece(k)}'`).join('\n') + '\n');
  const audioFile = join(dir, 'ambience.m4a'), soundPrint = createHash('sha256').update(readFileSync(repo('audio/train.ts'))).update(JSON.stringify([j.stops, j.speed, j.start, j.brake, j.seconds])).digest('hex').slice(0, 16), soundNote = join(dir, 'ambience.txt');
  if (o.sound !== false && (!existsSync(audioFile) || !existsSync(soundNote) || readFileSync(soundNote, 'utf8') !== soundPrint)) {
    const out = pen(['-f', 's16le', '-ar', '48000', '-ac', '2', '-i', '-', '-c:a', 'aac', '-b:a', '160k', audioFile]);
    await ride(line, 0, j.seconds, 0, out); console.log('  sound done');
    writeFileSync(soundNote, soundPrint);
  }
  const info: Captured = { ...size, fps: o.fps, frames: Math.round(j.seconds * o.fps), loop: j.seconds, title: j.title, layers: trainLayers.join('; '), seamProblems: [], loopFile: list, ...(o.sound !== false ? { audioFile } : {}) };
  if (seconds < j.seconds) return { ...info, loop: seconds };
  writeFileSync(join(dir, 'info.json'), JSON.stringify(info, null, 2));
  return info;
}
/** How ffmpeg reads the pieces as one film. */
export const pieces = (list: string) => ['-f', 'concat', '-safe', '0', '-i', list];
