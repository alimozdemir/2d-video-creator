/**
 * Music videos: one loop of a scene under a playlist from a folder, each song's name shown bottom left as it starts.
 *
 *   npm run music -- init <scene> [--name <mix>] [--folder music] [--force]   writes mixes/<mix>.json (default <scene>-music)
 *   npm run music -- sync <mix>                                             adds new songs to the mix file, drops gone ones
 *   npm run music -- plan <mix>                                             prints the order and timing, renders nothing
 *   npm run music -- render <mix> [--minutes 2] [--recapture]               writes videos/<mix>/
 *
 * The loop is captured once and kept in videos/.loops/, so changing the music and rendering again skips Chrome.
 * The final video is encoded once more, because the song names are burned into the picture.
 */
import { randomInt } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { capture, ffmpeg, ffprobe, output, run, type Captured } from '../export/capture.ts';
import { film, pieces } from '../journey/film.ts';
import { titlesAss } from './ass.ts';
import { Mix, type Track } from './config.ts';
import { audioFiles, byNumber, clock, parseName, plan, tracklist, type Song, type Timeline } from './playlist.ts';

const usage = `npm run music -- init <scene> [--name <mix>] [--folder music] [--force]
npm run music -- sync <mix>
npm run music -- plan <mix> [--minutes 2]
npm run music -- render <mix> [--minutes 2] [--recapture]`;
const { values: args, positionals: [command, target] } = parseArgs({
  allowPositionals: true,
  options: { name: { type: 'string' }, folder: { type: 'string' }, force: { type: 'boolean' }, minutes: { type: 'string' }, recapture: { type: 'boolean' } },
});
const repo = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const fail = (message: string): never => { console.error(message); process.exit(1); };
if (!command || !target) fail(usage);
const minutesOverride = args.minutes === undefined ? undefined : Number(args.minutes);
if (minutesOverride !== undefined && !(minutesOverride > 0)) fail(usage);

const mixPath = (name: string) => (name.endsWith('.json') ? resolve(name) : repo(`mixes/${name}.json`));
const folderOf = (mix: Mix) => resolve(repo('.'), mix.music.folder);

async function duration(file: string): Promise<number> {
  const seconds = Number((await output(ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file])).trim());
  if (!(seconds > 0)) throw new Error(`Cannot read the length of ${file}`);
  return seconds;
}

/** Integrated loudness in LUFS, from ffmpeg's EBU R128 meter. */
async function loudness(file: string): Promise<number> {
  const log = await output(ffmpeg, ['-hide_banner', '-nostats', '-i', file, '-map', '0:a:0', '-af', 'ebur128=framelog=quiet', '-f', 'null', '-']);
  const m = /I:\s+(-?[\d.]+) LUFS/.exec(log.slice(log.lastIndexOf('Summary')));
  if (!m) throw new Error(`Cannot measure the loudness of ${file}`);
  return Number(m[1]);
}

const songsIn = (folder: string) => (existsSync(folder) ? readdirSync(folder).filter((f) => audioFiles.test(f) && !f.startsWith('.')).sort(byNumber) : []);

async function newTrack(folder: string, file: string): Promise<Track> {
  return { file, title: parseName(file).title, artist: '', enabled: true, gainDb: 0, seconds: +(await duration(join(folder, file))).toFixed(1) };
}

/** A journey is one long film that is played once, never a loop. */
const isJourney = (scene: string) => existsSync(repo(`journeys/${scene}/journey.json`));

/** Where a scene can be: a hand-written scene, a scenario, a painted plate or a journey. */
function sceneExists(scene: string): boolean {
  if (isJourney(scene)) return true;
  if (existsSync(repo(`scenarios/${scene}.json`)) || existsSync(repo(`plates/${scene}/plate.json`))) return true;
  const walk = (dir: string): boolean => readdirSync(dir, { withFileTypes: true }).some((d) => (d.isDirectory() ? walk(join(dir, d.name)) : d.name === `${scene}.ts`));
  return existsSync(repo('scenes')) && walk(repo('scenes'));
}

/** Title and idea of a scenario or a painted scene. */
function sceneText(scene: string): { title?: string; idea?: string } {
  const file = [`scenarios/${scene}.json`, `plates/${scene}/plate.json`, `journeys/${scene}/journey.json`].map(repo).find(existsSync);
  return file ? JSON.parse(readFileSync(file, 'utf8')) : {};
}

function readMix(path: string): { raw: Record<string, unknown>; mix: Mix } {
  if (!existsSync(path)) fail(`No mix at ${path}. Make one with: npm run music -- init <scene>`);
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  const parsed = Mix.safeParse(raw);
  if (!parsed.success) fail(`${path}:\n${parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n')}`);
  return { raw, mix: parsed.data! };
}

/** The songs the mix plays: the enabled tracks that are in the folder, then any new file, with a note. */
async function songsOf(mix: Mix): Promise<Song[]> {
  const folder = folderOf(mix), files = songsIn(folder), known = new Set(mix.tracks.map((t) => t.file));
  const missing = mix.tracks.filter((t) => t.enabled && !files.includes(t.file)).map((t) => t.file);
  if (missing.length) console.log(`Not in ${mix.music.folder}/, left out:\n  ${missing.join('\n  ')}`);
  const fresh = files.filter((f) => !known.has(f));
  if (fresh.length) console.log(`New in ${mix.music.folder}/, played with their file names as titles (npm run music -- sync to edit them):\n  ${fresh.join('\n  ')}`);
  const tracks = [...mix.tracks.filter((t) => t.enabled && files.includes(t.file)), ...await Promise.all(fresh.map((f) => newTrack(folder, f)))];
  return Promise.all(tracks.map(async (t) => ({ ...t, n: parseName(t.file).n, seconds: await duration(join(folder, t.file)) })));
}

function printPlan(timeline: Timeline) {
  const long = timeline.total >= 3600;
  for (const s of timeline.slots) console.log(`  ${clock(s.start, long).padStart(long ? 8 : 5)}  ${s.song.title}${s.play < s.song.seconds - 0.05 ? `  (cut after ${clock(s.play)})` : ''}`);
  console.log(`  ${clock(timeline.total, long).padStart(long ? 8 : 5)}  end`);
  const plays = new Map<string, number>();
  for (const s of timeline.slots) plays.set(s.song.file, (plays.get(s.song.file) ?? 0) + 1);
  const n = timeline.slots.length;
  console.log(`${n} song${n === 1 ? '' : 's'} (${plays.size} different), ${clock(timeline.total, true)} in all`);
}

async function init() {
  const scene = target!, name = args.name ?? `${scene}-music`, path = mixPath(name);
  if (existsSync(path) && !args.force) fail(`${path} exists. --force writes it again from scratch; npm run music -- sync ${name} only updates its songs.`);
  if (!sceneExists(scene)) console.log(`Note: no scene called ${scene} in scenes/, scenarios/, plates/ or journeys/.`);
  const folderName = args.folder ?? 'music', folder = resolve(repo('.'), folderName);
  mkdirSync(folder, { recursive: true });
  const tracks = await Promise.all(songsIn(folder).map((f) => newTrack(folder, f)));
  // songs for a journey last as long as the ride
  const ride = isJourney(scene) ? { minutes: (JSON.parse(readFileSync(repo(`journeys/${scene}/journey.json`), 'utf8')) as { seconds: number }).seconds / 60, ending: 'cut' as const } : {};
  const mix = Mix.parse({ scene, music: { folder: folderName, seed: randomInt(1, 1_000_000), ...ride }, tracks });
  mkdirSync(repo('mixes'), { recursive: true });
  const { scene: _, ...rest } = mix;
  writeFileSync(path, `${JSON.stringify({ scene, theme: null, filter: null, people: null, art: null, title: null, ...rest }, null, 2)}\n`);
  console.log(`${path}\n${tracks.length} songs from ${folderName}/${tracks.length ? '' : ' (empty: put songs there named like "1-Snow on the Rails.mp3", then npm run music -- sync ' + name + ')'}`);
}

async function sync() {
  const path = mixPath(target!), { raw, mix } = readMix(path);
  const folder = folderOf(mix), files = songsIn(folder);
  const kept = await Promise.all(mix.tracks.filter((t) => files.includes(t.file)).map(async (t) => ({ ...t, seconds: +(await duration(join(folder, t.file))).toFixed(1) })));
  const gone = mix.tracks.filter((t) => !files.includes(t.file)).map((t) => t.file);
  const fresh = await Promise.all(files.filter((f) => !mix.tracks.some((t) => t.file === f)).map((f) => newTrack(folder, f)));
  const tracks = [...kept, ...fresh].sort((a, b) => byNumber(a.file, b.file));
  writeFileSync(path, `${JSON.stringify({ ...raw, tracks }, null, 2)}\n`);
  console.log(`${path}\n  ${fresh.length} new: ${fresh.map((t) => t.file).join(', ') || '-'}\n  ${gone.length} gone: ${gone.join(', ') || '-'}\n  ${tracks.length} songs`);
}

/** The playlist; over a journey it ends with the ride, however long the mix would like to be. */
function planFor(mix: Mix, songs: Song[]): Timeline {
  if (!isJourney(mix.scene)) return plan(mix, songs, minutesOverride);
  const ride = (JSON.parse(readFileSync(repo(`journeys/${mix.scene}/journey.json`), 'utf8')) as { seconds: number }).seconds / 60, wish = minutesOverride ?? mix.music.minutes ?? ride;
  if (wish > ride) console.log(`The ride is ${clock(ride * 60, true)} long, so the video ends there.`);
  return plan(mix, songs, Math.min(wish, ride));
}

async function showPlan() {
  const { mix } = readMix(mixPath(target!));
  const songs = await songsOf(mix);
  if (!songs.length) fail(`No songs in ${mix.music.folder}/`);
  printPlan(planFor(mix, songs));
}

/** Captures the loop, or takes the one kept from an earlier render of the same scene and settings. */
async function loopOf(mix: Mix, seconds: number): Promise<Captured> {
  // draws only what `npm run journey -- render` has not drawn yet
  if (isJourney(mix.scene)) return film(mix.scene, { fps: mix.video.fps, scale: mix.video.scale, crf: '18', workers: 2, again: args.recapture, sound: mix.ambience.enabled, until: seconds });
  const variant = [mix.people, mix.theme, mix.filter, mix.art].filter(Boolean).join('-');
  const dir = repo(`videos/.loops/${mix.scene}${variant ? `-${variant}` : ''}${mix.video.scale !== 1 ? `-x${mix.video.scale}` : ''}-${mix.video.fps}fps-ambience${mix.ambience.loopSeconds}s`);
  const infoFile = join(dir, 'info.json');
  if (!args.recapture && existsSync(infoFile) && existsSync(join(dir, 'loop.mp4'))) {
    console.log(`Loop of ${mix.scene} from ${dir} (--recapture after changing the scene)`);
    return JSON.parse(readFileSync(infoFile, 'utf8'));
  }
  mkdirSync(dir, { recursive: true });
  // the loop is encoded again with the names on it, so it is kept at a higher quality than the final video
  const info = await capture({ scene: mix.scene, fps: mix.video.fps, scale: mix.video.scale, crf: '14', audioSeconds: mix.ambience.loopSeconds, volume: 0, theme: mix.theme ?? undefined, filter: mix.filter ?? undefined, people: mix.people ?? undefined, art: mix.art ?? undefined, dir });
  writeFileSync(infoFile, JSON.stringify(info, null, 2));
  return info;
}

const progress = (label: string, total: number) => (seconds: number) => process.stdout.write(`\r  ${label} ${Math.min(100, (100 * seconds) / total).toFixed(0)}%   `);

async function render() {
  const path = mixPath(target!), name = basename(path, '.json'), { mix } = readMix(path);
  const songs = await songsOf(mix);
  if (!songs.length) fail(`No songs in ${mix.music.folder}/. Put songs there named like "1-Snow on the Rails.mp3".`);
  const timeline = planFor(mix, songs);
  printPlan(timeline);

  const loop = await loopOf(mix, timeline.total), once = isJourney(mix.scene);
  if (loop.seamProblems.length) console.log(`The loop seam has problems, the video repeats it every ${loop.loop} s:\n  ${loop.seamProblems.join('\n  ')}`);
  const out = repo(`videos/${name}/`), work = mkdtempSync(join(tmpdir(), 'music-'));
  mkdirSync(out, { recursive: true });
  const { total } = timeline, v = mix.video, m = mix.music;
  try {
    // every song at the same loudness, then its own gain on top; a quiet song is raised by 12 dB at most
    const gains = new Map<string, number>();
    if (m.loudness !== null) {
      process.stdout.write('  Measuring loudness…');
      for (const file of new Set(timeline.slots.map((s) => s.song.file))) gains.set(file, Math.min(12, m.loudness - await loudness(join(folderOf(mix), file))));
      process.stdout.write('\n');
    }

    // the sound: every song placed at its moment, over the ambience, faded at both ends of the video, kept below -1 dBFS
    const inputs: string[] = [], chains: string[] = [], labels: string[] = [];
    timeline.slots.forEach((s, k) => {
      inputs.push('-i', join(folderOf(mix), s.song.file));
      const gain = (gains.get(s.song.file) ?? 0) + s.song.gainDb;
      chains.push(`[${k}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${s.play.toFixed(3)},asetpts=PTS-STARTPTS,volume=${gain.toFixed(2)}dB,`
        + `afade=t=in:st=0:d=${s.fadeIn},afade=t=out:st=${Math.max(0, s.play - s.fadeOut).toFixed(3)}:d=${s.fadeOut},adelay=${Math.round(s.start * 1000)}:all=1[s${k}]`);
      labels.push(`[s${k}]`);
    });
    chains.push(`${labels.join('')}amix=inputs=${labels.length}:normalize=0:dropout_transition=0,apad=whole_dur=${total.toFixed(3)}[music]`);
    const ambience = mix.ambience.enabled && loop.audioFile && existsSync(loop.audioFile);
    if (ambience) {
      inputs.push(...(once ? [] : ['-stream_loop', '-1']), '-i', loop.audioFile!);
      chains.push(`[${timeline.slots.length}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${mix.ambience.volumeDb}dB[amb]`, '[music][amb]amix=inputs=2:normalize=0:duration=first[both]');
    }
    const fadeOut = Math.min(v.fadeOutSeconds, total / 2);
    chains.push(`[${ambience ? 'both' : 'music'}]atrim=0:${total.toFixed(3)},afade=t=in:st=0:d=${v.fadeInSeconds},afade=t=out:st=${(total - fadeOut).toFixed(3)}:d=${fadeOut},alimiter=limit=0.891:level=0[mix]`);
    const mixFile = join(work, 'mix.m4a');
    await run([...inputs, '-filter_complex', chains.join(';'), '-map', '[mix]', '-c:a', 'aac', '-b:a', '256k', mixFile], { progress: progress('Sound', total) });
    process.stdout.write('\n');

    // the picture: the loop again and again, the names burned in, faded in from and out to black
    const filters = [];
    if (mix.titles.enabled) {
      writeFileSync(join(work, 'titles.ass'), titlesAss(mix, timeline, loop.width, loop.height));
      copyFileSync(join(work, 'titles.ass'), join(out, 'titles.ass'));
      filters.push('ass=titles.ass');
    }
    if (v.fadeInSeconds) filters.push(`fade=t=in:st=0:d=${v.fadeInSeconds}`);
    if (fadeOut) filters.push(`fade=t=out:st=${(total - fadeOut).toFixed(3)}:d=${fadeOut}`);
    const video = join(out, `${name}.mp4`), frames = Math.round(total * v.fps);
    await run([...(once ? pieces(loop.loopFile) : ['-stream_loop', '-1', '-i', loop.loopFile]), '-i', mixFile,
      ...(filters.length ? ['-vf', filters.join(',')] : []), '-map', '0:v', '-map', '1:a', '-frames:v', String(frames), '-t', total.toFixed(3),
      '-c:v', 'libx264', '-preset', v.preset, '-crf', String(v.crf), '-pix_fmt', 'yuv420p', '-g', String(v.fps * 2), '-r', String(v.fps),
      '-c:a', 'copy', '-movflags', '+faststart', video], { cwd: work, progress: progress('Video', total) });
    process.stdout.write('\n');
    await run(['-ss', String(v.thumbnailSecond % loop.loop), ...(once ? pieces(loop.loopFile) : ['-i', loop.loopFile]), '-frames:v', '1', '-q:v', '2', join(out, 'thumbnail.jpg')]);

    const scene = sceneText(mix.scene);
    const title = mix.title ?? scene.title ?? mix.scene.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
    const hours = total / 3600, length = hours >= 1 ? `${+hours.toFixed(1)} hour${hours >= 1.05 ? 's' : ''}` : `${Math.round(total / 60)} minutes`;
    writeFileSync(join(out, 'description.txt'), [
      title, '',
      ...(scene.idea ? [scene.idea, ''] : []),
      `${length} of music${ambience ? `, with the quiet sound of the scene: ${loop.layers}` : ''}.`, '',
      'Tracklist', ...tracklist(timeline), '',
    ].join('\n'));
    writeFileSync(join(out, 'playlist.json'), `${JSON.stringify(timeline.slots.map((s) => ({ start: +s.start.toFixed(2), seconds: +s.play.toFixed(2), file: s.song.file, title: s.song.title })), null, 2)}\n`);
    console.log(['mp4', 'thumbnail.jpg', 'description.txt', ...(mix.titles.enabled ? ['titles.ass'] : []), 'playlist.json'].map((f) => (f === 'mp4' ? video : join(out, f))).join('\n'));
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const commands: Record<string, () => Promise<void>> = { init, sync, plan: showPlan, render };
if (!commands[command!]) fail(usage);
try {
  await commands[command!]();
} catch (e) {
  console.error(`\n${(e as Error).message}`);
  process.exitCode = 1;
}
setTimeout(() => process.exit(), 300);
