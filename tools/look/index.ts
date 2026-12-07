/**
 * Pictures of a scene, and its motion checks, without opening the preview by hand.
 *   npm run look -- <scene> [--t 5,22,41] [--view x,y,zoom] [--theme 1900s] [--filter 1970s] [--people storybook] [--art anime]   writes looks/<scene>-<t>.png
 *   npm run look -- <scene> --motion                          loop seam and sudden jumps over all frames
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { toolConfig } from '../vite-shared.ts';

// parseArgs takes "--view -650,250,3" for two options, so the value is joined to its name first.
const argv = process.argv.slice(2).join('\n').replace(/^--view\n/m, '--view=').split('\n');
const { values: args, positionals: [scene] } = parseArgs({ args: argv, allowPositionals: true, options: { t: { type: 'string', default: '22' }, view: { type: 'string' }, theme: { type: 'string' }, people: { type: 'string' }, filter: { type: 'string' }, art: { type: 'string' }, motion: { type: 'boolean', default: false } } });
if (!scene) { console.error('npm run look -- <scene> [--t 5,22,41] [--view x,y,zoom] [--theme 1900s] [--filter 1970s] [--people storybook] [--art anime] [--motion]'); process.exit(1); }
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
if (!existsSync(chrome)) { console.error(`Chrome is not at ${chrome}. Set CHROME to its path.`); process.exit(1); }

const out = fileURLToPath(new URL('../../looks/', import.meta.url));
mkdirSync(out, { recursive: true });
const config = toolConfig('preview', 5190);
// headless Chrome takes its picture once the page has loaded; the page holds its load with a frame on /__hold, answered when it calls /__release
let release: (() => void)[] = [];
config.plugins!.push({ name: 'hold', configureServer(s) {
  s.middlewares.use('/__hold', (_req, res) => { const done = () => res.end('ok'); release.push(done); setTimeout(done, 120_000); });
  s.middlewares.use('/__release', (_req, res) => { for (const done of release) done(); release = []; res.end('ok'); });
} });
const server = await createServer({ ...config, configFile: false, logLevel: 'error', server: { ...config.server, strictPort: false, hmr: false } });
await server.listen();
const base = `http://localhost:${(server.httpServer!.address() as { port: number }).port}/?render=1&hold=1&scene=${encodeURIComponent(scene)}${args.people ? `&people=${encodeURIComponent(args.people)}` : ''}${args.theme ? `&theme=${encodeURIComponent(args.theme)}` : ''}${args.filter ? `&filter=${encodeURIComponent(args.filter)}` : ''}${args.art ? `&art=${encodeURIComponent(args.art)}` : ''}`;

/** Opens a page in headless Chrome and returns what Chrome prints. Page errors end the run. */
function open(url: string, extra: string[], seconds: number): Promise<string> {
  const profile = mkdtempSync(join(tmpdir(), 'look-'));
  return new Promise((done, fail) => {
    const child = spawn(chrome, ['--headless', '--hide-scrollbars', '--enable-unsafe-swiftshader', '--window-size=1920,1080', `--virtual-time-budget=${seconds * 1000}`, `--user-data-dir=${profile}`, '--enable-logging=stderr', ...extra, url], { stdio: ['ignore', 'pipe', 'pipe'] });
    let page = '', log = '';
    child.stdout.on('data', (d) => { page += d; });
    child.stderr.on('data', (d) => { log += d; });
    child.on('close', () => {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
      const error = log.split('\n').find((l) => l.includes('CONSOLE') && /Uncaught|Error:/.test(l));
      if (error) fail(new Error(error.replace(/^.*?CONSOLE[^\]]*\]\s*/, '').slice(0, 400))); else done(page);
    });
  });
}

try {
  if (args.motion) {
    const page = await open(`${base}&motion=1&scale=0.5`, ['--dump-dom'], 600);
    const lines = [...(page.match(/<ul id="report">(.*?)<\/ul>/s)?.[1] ?? '').matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((m) => m[1]);
    console.log(lines.length ? lines.join('\n') : 'The motion check gave no result.');
    if (!lines.length || lines.some((l) => l.startsWith('Problem'))) process.exitCode = 1;
  } else for (const t of args.t.split(',')) {
    const file = join(out, `${scene}-${t}${args.people ? `-${args.people}` : ''}${args.theme ? `-${args.theme}` : ''}${args.filter ? `-${args.filter}` : ''}${args.art ? `-${args.art}` : ''}${args.view ? `-${args.view.replaceAll(',', '_')}` : ''}.png`);
    await open(`${base}&t=${t}${args.view ? `&view=${args.view}&detail=3` : ''}`, [`--screenshot=${file}`], 60);
    console.log(file);
  }
} catch (e) { console.error((e as Error).message); process.exitCode = 1; }
// closing can wait forever for a connection the browser left open
await Promise.race([server.close(), new Promise((done) => setTimeout(done, 1000))]);
process.exit();
