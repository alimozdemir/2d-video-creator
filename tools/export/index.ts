/**
 * Turns a scene into a video with quiet ambience: wind and bells, made from the scene itself.
 *   npm run export -- <scene> [--minutes 60] [--no-audio] [--volume -3] [--fps 30] [--crf 18] [--theme 1900s] [--filter 1970s] [--people storybook]
 * writes videos/<scene>/<scene>.mp4, thumbnail.jpg and description.txt.
 *
 * Headless Chrome draws one loop frame by frame and sends the pixels here, ffmpeg encodes them once,
 * and the loop is then repeated without encoding it again. The sound has its own, longer loop, so it does not repeat every minute.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import type { Writable } from 'node:stream';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer, type Plugin } from 'vite';
import { toolConfig } from '../vite-shared.ts';

const usage = 'npm run export -- <scene> [--minutes 60] [--no-audio] [--volume -3] [--fps 30] [--crf 18] [--audio-loop 300] [--thumbnail 22] [--theme 1900s] [--filter 1970s] [--people storybook]';
const { values: args, positionals: [scene] } = parseArgs({
  allowPositionals: true, allowNegative: true,
  options: {
    minutes: { type: 'string', default: '60' }, fps: { type: 'string', default: '30' }, crf: { type: 'string', default: '18' },
    audio: { type: 'boolean', default: true }, volume: { type: 'string', default: '0' }, 'audio-loop': { type: 'string', default: '300' },
    thumbnail: { type: 'string', default: '22' }, theme: { type: 'string' }, filter: { type: 'string' }, people: { type: 'string' },
  },
});
if (!scene) { console.error(usage); process.exit(1); }
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!existsSync(chrome)) { console.error(`Chrome is not at ${chrome}. Set CHROME to its path.`); process.exit(1); }
const ffmpeg = process.env.FFMPEG ?? 'ffmpeg';
const minutes = Number(args.minutes), fps = Number(args.fps), volume = Number(args.volume);
if (!(minutes > 0) || !(fps > 0) || !Number.isFinite(volume)) { console.error(usage); process.exit(1); }

const variant = [args.people, args.theme, args.filter].filter(Boolean).join('-');
const name = variant ? `${scene}-${variant}` : scene;
const out = fileURLToPath(new URL(`../../videos/${name}/`, import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'export-'));
mkdirSync(out, { recursive: true });

/** Runs ffmpeg to the end; its complaints end the export. */
function run(argv: string[]): Promise<void> {
  return new Promise((done, fail) => {
    const child = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...argv], { stdio: ['ignore', 'inherit', 'pipe'] });
    let log = '';
    child.stderr!.on('data', (d) => { log += d; });
    child.on('error', fail);
    child.on('close', (code) => (code ? fail(new Error(`ffmpeg stopped: ${log.trim()}`)) : done()));
  });
}

const body = (req: IncomingMessage) => new Promise<Buffer>((done, fail) => { const parts: Buffer[] = []; req.on('data', (d: Buffer) => parts.push(d)); req.on('end', () => done(Buffer.concat(parts))); req.on('error', fail); });

/** 16-bit stereo PCM with a WAV header. */
function wav(pcm: Buffer, rate: number): Buffer {
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVE', 8); head.write('fmt ', 12);
  head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([head, pcm]);
}

interface Info { width: number; height: number; fps: number; frames: number; loop: number; title: string }
let info: Info | null = null, layers = '', seamProblems: string[] = [];
let encoder: ChildProcess | null = null, encoded: Promise<void> | null = null;
const waiting = new Map<number, Buffer>();
let nextFrame = 0, started = 0;
let finish!: () => void, abort!: (e: Error) => void;
const captured = new Promise<void>((done, fail) => { finish = done; abort = fail; });

/** Writes the frames that are due, in order, and waits while ffmpeg is behind. */
async function flush(stdin: Writable) {
  while (waiting.has(nextFrame)) {
    const frame = waiting.get(nextFrame)!;
    waiting.delete(nextFrame++);
    if (!stdin.write(frame)) await new Promise((done) => stdin.once('drain', done));
  }
}

const routes: Record<string, (req: IncomingMessage, url: URL) => Promise<string | void>> = {
  async info(req) {
    info = JSON.parse((await body(req)).toString());
    const { width, height, frames, loop } = info!;
    console.log(`${scene}: ${loop} s loop, ${frames} frames of ${width}×${height} at ${fps} fps`);
    encoder = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${width}x${height}`, '-r', String(fps), '-i', '-',
      // WebGL hands the rows over bottom first
      '-vf', 'vflip', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', args.crf, '-pix_fmt', 'yuv420p', '-g', String(fps * 2), '-movflags', '+faststart', join(work, 'loop.mp4')], { stdio: ['pipe', 'inherit', 'pipe'] });
    let log = '';
    encoder.stderr!.on('data', (d) => { log += d; });
    encoded = new Promise((done, fail) => encoder!.on('close', (code) => (code ? fail(new Error(`ffmpeg stopped: ${log.trim()}`)) : done())));
    encoded.catch(abort);
    started = performance.now();
  },
  async seam(req) {
    const findings: { ok: boolean; text: string }[] = JSON.parse((await body(req)).toString());
    for (const f of findings) console.log(`  ${f.ok ? 'OK' : 'Problem'}: ${f.text}`);
    seamProblems = findings.filter((f) => !f.ok).map((f) => f.text);
  },
  async audio(req, url) {
    const rate = Number(url.searchParams.get('rate'));
    layers = url.searchParams.get('layers') ?? '';
    writeFileSync(join(work, 'audio.wav'), wav(await body(req), rate));
    console.log(`  Sound: ${layers || 'nothing in this scene makes a sound'}`);
  },
  async frame(req, url) {
    if (!encoder) throw new Error('frames came before info');
    waiting.set(Number(url.searchParams.get('i')), await body(req));
    await flush(encoder.stdin!);
    if (nextFrame % fps === 0 || nextFrame === info!.frames) {
      const rate = nextFrame / ((performance.now() - started) / 1000);
      process.stdout.write(`\r  Frames ${nextFrame}/${info!.frames}, ${rate.toFixed(1)} per second   `);
    }
  },
  async done() {
    process.stdout.write('\n');
    encoder!.stdin!.end();
    await encoded;
    finish();
  },
  async error(req) { abort(new Error((await body(req)).toString())); },
};

const receiver: Plugin = {
  name: 'capture',
  configureServer(server) {
    server.middlewares.use('/__capture', (req: IncomingMessage, res: ServerResponse) => {
      const url = new URL(req.url ?? '/', 'http://x'), route = routes[url.pathname.slice(1)];
      if (!route) { res.statusCode = 404; res.end('unknown'); return; }
      route(req, url).then(() => res.end('ok'), (e: Error) => { res.statusCode = 500; res.end(e.message); abort(e); });
    });
  },
};

const config = toolConfig('preview', 5191);
const server = await createServer({ ...config, configFile: false, logLevel: 'error', plugins: [...(config.plugins ?? []), receiver], server: { ...config.server, strictPort: false, hmr: false } });
await server.listen();
const port = (server.httpServer!.address() as { port: number }).port;
// the sound loop is never longer than the video, so a short video still hears everything once
const audioSeconds = args.audio ? Math.min(Number(args['audio-loop']), minutes * 60) : 0;
const query = new URLSearchParams({ render: '1', scene, capture: '1', fps: String(fps), audio: String(audioSeconds), volume: String(volume) });
for (const key of ['people', 'theme', 'filter'] as const) if (args[key]) query.set(key, args[key]!);

const profile = mkdtempSync(join(tmpdir(), 'export-chrome-'));
const browser = spawn(chrome, ['--headless', '--hide-scrollbars', '--enable-unsafe-swiftshader', ...(process.env.EXPORT_GPU ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : []), '--window-size=1920,1080',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `--user-data-dir=${profile}`, '--enable-logging=stderr', '--remote-debugging-port=0', `http://localhost:${port}/?${query}`], { stdio: ['ignore', 'ignore', 'pipe'] });
browser.stderr!.on('data', (d: Buffer) => {
  if (process.env.DEBUG) process.stderr.write(d);
  const error = d.toString().split('\n').find((l) => l.includes('CONSOLE') && /Uncaught|Error:/.test(l));
  if (error) abort(new Error(error.replace(/^.*?CONSOLE[^\]]*\]\s*/, '').slice(0, 400)));
});
browser.on('close', () => abort(new Error('Chrome closed before the capture was done')));

try {
  await captured;
  browser.removeAllListeners('close');
  browser.kill();
  const loopFile = join(work, 'loop.mp4'), audioFile = join(work, 'audio.wav'), video = join(out, `${name}.mp4`), seconds = Math.round(minutes * 60);
  const sound = args.audio && existsSync(audioFile);
  // the loop is copied, not encoded again; the sound loops by itself and is encoded in one piece, so its seams stay clean
  await run(['-stream_loop', '-1', '-i', loopFile, ...(sound ? ['-stream_loop', '-1', '-i', audioFile] : []), '-t', String(seconds), '-frames:v', String(Math.round(seconds * fps)), '-map', '0:v', ...(sound ? ['-map', '1:a', '-c:a', 'aac', '-b:a', '160k'] : []), '-c:v', 'copy', '-movflags', '+faststart', video]);
  await run(['-ss', String(Number(args.thumbnail) % info!.loop), '-i', loopFile, '-frames:v', '1', '-q:v', '2', join(out, 'thumbnail.jpg')]);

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
  if (seamProblems.length) console.log(`The loop seam has problems, the video repeats it every ${info!.loop} s:\n  ${seamProblems.join('\n  ')}`);
  console.log(`${video}\n${join(out, 'thumbnail.jpg')}\n${join(out, 'description.txt')}`);
} catch (e) {
  console.error(`\n${(e as Error).message}`);
  process.exitCode = 1;
} finally {
  browser.removeAllListeners('close');
  browser.kill();
  rmSync(work, { recursive: true, force: true });
  setTimeout(() => rmSync(profile, { recursive: true, force: true, maxRetries: 5 }), 500);
  await Promise.race([server.close(), new Promise((done) => setTimeout(done, 1000))]);
  setTimeout(() => process.exit(), 600);
}
