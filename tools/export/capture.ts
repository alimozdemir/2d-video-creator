/**
 * Captures one loop of a scene: headless Chrome draws it frame by frame and sends the pixels here, ffmpeg encodes them once.
 * Used by `npm run export` (an hour of ambience) and `npm run music` (the loop under a playlist).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import type { Writable } from 'node:stream';
import { join } from 'node:path';
import { createServer, type Plugin } from 'vite';
import { toolConfig } from '../vite-shared.ts';

export const ffmpeg = process.env.FFMPEG ?? 'ffmpeg';
export const ffprobe = process.env.FFPROBE ?? 'ffprobe';

/** Runs ffmpeg to the end; its complaints end the export. */
export function run(argv: string[], options: { cwd?: string; progress?: (seconds: number) => void } = {}): Promise<void> {
  return new Promise((done, fail) => {
    const progress = options.progress ? ['-progress', 'pipe:1', '-nostats'] : [];
    const child = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...progress, ...argv], { cwd: options.cwd, stdio: ['ignore', options.progress ? 'pipe' : 'inherit', 'pipe'] });
    let log = '';
    child.stderr!.on('data', (d) => { log += d; });
    child.stdout?.on('data', (d: Buffer) => {
      const time = /out_time_us=(\d+)/.exec(d.toString());
      if (time) options.progress!(Number(time[1]) / 1e6);
    });
    child.on('error', fail);
    child.on('close', (code) => (code ? fail(new Error(`ffmpeg stopped: ${log.trim()}`)) : done()));
  });
}

/** Runs a command and returns what it printed. */
export function output(command: string, argv: string[]): Promise<string> {
  return new Promise((done, fail) => {
    const child = spawn(command, argv, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    child.stdout!.on('data', (d) => { out += d; });
    child.stderr!.on('data', (d) => { err += d; });
    child.on('error', fail);
    child.on('close', (code) => (code ? fail(new Error(`${command} stopped: ${err.trim()}`)) : done(out + err)));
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

export interface CaptureOptions {
  scene: string;
  fps: number;
  crf: string;
  /** Pixels per scene pixel: 2 draws a 1920×1080 scene at 3840×2160 (4K). */
  scale?: number;
  /** Seconds of ambience to synthesize; 0 for none. */
  audioSeconds: number;
  volume: number;
  theme?: string; filter?: string; people?: string; art?: string;
  /** Where loop.mp4 and audio.wav go. */
  dir: string;
}

export interface Captured {
  width: number; height: number; fps: number; frames: number; loop: number; title: string;
  /** The sound layers, `;`-separated, or '' when the scene is silent or no sound was asked for. */
  layers: string;
  seamProblems: string[];
  loopFile: string;
  /** Only when sound was asked for and the scene makes one. */
  audioFile?: string;
}

export async function capture(o: CaptureOptions): Promise<Captured> {
  const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (!existsSync(chrome)) throw new Error(`Chrome is not at ${chrome}. Set CHROME to its path.`);
  const { scene, fps } = o;
  const loopFile = join(o.dir, 'loop.mp4'), audioFile = join(o.dir, 'audio.wav');
  rmSync(audioFile, { force: true });

  let info: Omit<Captured, 'layers' | 'seamProblems' | 'loopFile' | 'audioFile'> | null = null, layers = '', seamProblems: string[] = [];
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
        '-vf', 'vflip', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', o.crf, '-pix_fmt', 'yuv420p', '-g', String(fps * 2), '-movflags', '+faststart', loopFile], { stdio: ['pipe', 'inherit', 'pipe'] });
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
      writeFileSync(audioFile, wav(await body(req), rate));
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
  const query = new URLSearchParams({ render: '1', scene, capture: '1', fps: String(fps), audio: String(o.audioSeconds), volume: String(o.volume) });
  if (o.scale && o.scale !== 1) query.set('scale', String(o.scale));
  for (const key of ['people', 'theme', 'filter', 'art'] as const) if (o[key]) query.set(key, o[key]!);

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
    return { ...info!, layers, seamProblems, loopFile, audioFile: o.audioSeconds > 0 && existsSync(audioFile) ? audioFile : undefined };
  } finally {
    browser.removeAllListeners('close');
    browser.kill();
    setTimeout(() => rmSync(profile, { recursive: true, force: true, maxRetries: 5 }), 500);
    await Promise.race([server.close(), new Promise((done) => setTimeout(done, 1000))]);
  }
}
