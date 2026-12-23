/**
 * Turns a scene into a video with quiet ambience: wind and bells made from the scene itself, or the rain and fire it asks for.
 *   npm run export -- <scene> [--minutes 60] [--no-audio] [--volume -3] [--fps 30] [--crf 18] [--theme 1900s] [--filter 1970s] [--people storybook] [--art anime]
 * writes videos/<scene>/<scene>.mp4, thumbnail.jpg and description.txt.
 *
 * Headless Chrome draws one loop frame by frame and sends the pixels here, ffmpeg encodes them once,
 * and the loop is then repeated without encoding it again. The sound has its own, longer loop, so it does not repeat every minute.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { capture, run } from './capture.ts';

const usage = 'npm run export -- <scene> [--minutes 60] [--no-audio] [--volume -3] [--fps 30] [--crf 18] [--audio-loop 300] [--thumbnail 22] [--theme 1900s] [--filter 1970s] [--people storybook] [--art anime]';
const { values: args, positionals: [scene] } = parseArgs({
  allowPositionals: true, allowNegative: true,
  options: {
    minutes: { type: 'string', default: '60' }, fps: { type: 'string', default: '30' }, crf: { type: 'string', default: '18' },
    audio: { type: 'boolean', default: true }, volume: { type: 'string', default: '0' }, 'audio-loop': { type: 'string', default: '300' },
    thumbnail: { type: 'string', default: '22' }, theme: { type: 'string' }, filter: { type: 'string' }, people: { type: 'string' }, art: { type: 'string' },
  },
});
if (!scene) { console.error(usage); process.exit(1); }
// a journey is one long film, not a loop
if (existsSync(fileURLToPath(new URL(`../../journeys/${scene}/journey.json`, import.meta.url)))) {
  const done = spawnSync(process.execPath, [fileURLToPath(new URL('../journey/index.ts', import.meta.url)), 'render', scene, '--fps', args.fps, '--crf', args.crf, ...(args.audio ? [] : ['--no-sound'])], { stdio: 'inherit' });
  process.exit(done.status ?? 1);
}
const minutes = Number(args.minutes), fps = Number(args.fps), volume = Number(args.volume);
if (!(minutes > 0) || !(fps > 0) || !Number.isFinite(volume)) { console.error(usage); process.exit(1); }

const variant = [args.people, args.theme, args.filter, args.art].filter(Boolean).join('-');
const name = variant ? `${scene}-${variant}` : scene;
const out = fileURLToPath(new URL(`../../videos/${name}/`, import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'export-'));
mkdirSync(out, { recursive: true });
// the sound loop is never longer than the video, so a short video still hears everything once
const audioSeconds = args.audio ? Math.min(Number(args['audio-loop']), minutes * 60) : 0;

try {
  const info = await capture({ scene, fps, crf: args.crf, audioSeconds, volume, theme: args.theme, filter: args.filter, people: args.people, art: args.art, dir: work });
  const { loopFile, audioFile, layers, seamProblems } = info;
  const video = join(out, `${name}.mp4`), seconds = Math.round(minutes * 60);
  const sound = !!audioFile;
  // the loop is copied, not encoded again; the sound loops by itself and is encoded in one piece, so its seams stay clean
  await run(['-stream_loop', '-1', '-i', loopFile, ...(sound ? ['-stream_loop', '-1', '-i', audioFile!] : []), '-t', String(seconds), '-frames:v', String(Math.round(seconds * fps)), '-map', '0:v', ...(sound ? ['-map', '1:a', '-c:a', 'aac', '-b:a', '160k'] : []), '-c:v', 'copy', '-movflags', '+faststart', video]);
  await run(['-ss', String(Number(args.thumbnail) % info.loop), '-i', loopFile, '-frames:v', '1', '-q:v', '2', join(out, 'thumbnail.jpg')]);

  // a scenario or a painted scene can give the title and idea
  const file = [`../../scenarios/${scene}.json`, `../../plates/${scene}/plate.json`].map((f) => fileURLToPath(new URL(f, import.meta.url))).find(existsSync) ?? '';
  const scenario = file ? JSON.parse(readFileSync(file, 'utf8')) as { title?: string; idea?: string } : {};
  const count = (x: number, unit: string) => `${+x.toFixed(2)} ${unit}${x === 1 ? '' : 's'}`;
  const length = seconds >= 3600 ? count(seconds / 3600, 'hour') : count(seconds / 60, 'minute');
  const title = scenario.title ?? scene.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
  writeFileSync(join(out, 'description.txt'), [
    title,
    '',
    ...(scenario.idea ? [scenario.idea, ''] : []),
    `${length} of ambience${sound ? `, with quiet sound: ${layers}` : ', without sound'}.`,
    '',
  ].join('\n'));
  if (seamProblems.length) console.log(`The loop seam has problems, the video repeats it every ${info.loop} s:\n  ${seamProblems.join('\n  ')}`);
  console.log(`${video}\n${join(out, 'thumbnail.jpg')}\n${join(out, 'description.txt')}`);
} catch (e) {
  console.error(`\n${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
  setTimeout(() => process.exit(), 600);
}
