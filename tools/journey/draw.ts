/** Lets a headless Chrome draw any moments of a journey and hands the pixels over in order. */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type Plugin } from 'vite';
import { toolConfig } from '../vite-shared.ts';

export interface Shot { t: number; view?: [number, number, number] }
export interface DrawOptions {
  scene: string;
  scale?: number;
  shots: Shot[];
  /** Pixels come bottom row first, RGBA. */
  frame: (i: number, pixels: Buffer, look: Record<string, unknown> | null) => Promise<void> | void;
  size?: (width: number, height: number) => void;
  look?: boolean;
  query?: Record<string, string>;
}

const body = (req: IncomingMessage) => new Promise<Buffer>((done, fail) => { const parts: Buffer[] = []; req.on('data', (d: Buffer) => parts.push(d)); req.on('end', () => done(Buffer.concat(parts))); req.on('error', fail); });

export async function drawMoments(o: DrawOptions): Promise<void> {
  const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (!existsSync(chrome)) throw new Error(`Chrome is not at ${chrome}. Set CHROME to its path.`);
  let finish!: () => void, abort!: (e: Error) => void, at = 0, due = 0, chain = Promise.resolve();
  const drawn = new Promise<void>((done, fail) => { finish = done; abort = fail; });
  const waiting = new Map<number, [Buffer, Record<string, unknown> | null]>();
  const same = (a: Shot, b: Shot) => String(a.view) === String(b.view);
  const routes: Record<string, (req: IncomingMessage, url: URL) => Promise<string>> = {
    async ready(req) { const s = JSON.parse((await body(req)).toString()); o.size?.(s.width, s.height); return 'ok'; },
    async next(req) {
      await body(req);
      if (at >= o.shots.length) return 'null';
      const from = at;
      while (at < o.shots.length && at - from < 120 && same(o.shots[at], o.shots[from])) at++;
      return JSON.stringify({ from, t: o.shots.slice(from, at).map((s) => s.t), view: o.shots[from].view, look: o.look });
    },
    async frame(req, url) {
      const look = url.searchParams.get('look');
      waiting.set(Number(url.searchParams.get('i')), [await body(req), look ? JSON.parse(look) : null]);
      while (waiting.has(due)) { const i = due++, [pixels, l] = waiting.get(i)!; waiting.delete(i); chain = chain.then(() => o.frame(i, pixels, l)); chain.catch(abort); }
      await chain;
      return 'ok';
    },
    async done(req) { await body(req); await chain; finish(); return 'ok'; },
    async error(req) { abort(new Error((await body(req)).toString())); return 'ok'; },
  };
  const receiver: Plugin = {
    name: 'journey',
    configureServer(server) {
      server.middlewares.use('/__journey', (req: IncomingMessage, res: ServerResponse) => {
        const url = new URL(req.url ?? '/', 'http://x'), route = routes[url.pathname.slice(1)];
        if (!route) { res.statusCode = 404; res.end('unknown'); return; }
        route(req, url).then((text) => res.end(text), (e: Error) => { res.statusCode = 500; res.end(e.message); abort(e); });
      });
    },
  };
  const config = toolConfig('preview', 5195);
  // no file watching: a film in the making must not change because a file did
  const server = await createServer({ ...config, configFile: false, logLevel: 'error', cacheDir: mkdtempSync(join(tmpdir(), 'journey-vite-')), plugins: [receiver], server: { ...config.server, strictPort: false, hmr: false, watch: null } });
  await server.listen();
  const port = (server.httpServer!.address() as { port: number }).port, query = new URLSearchParams({ render: '1', scene: o.scene, frames: '1', ...(o.scale && o.scale !== 1 ? { scale: String(o.scale) } : {}), ...o.query });
  const profile = mkdtempSync(join(tmpdir(), 'journey-chrome-'));
  const browser = spawn(chrome, ['--headless', '--hide-scrollbars', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1920,1080', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', `--user-data-dir=${profile}`, '--enable-logging=stderr', '--remote-debugging-port=0', `http://localhost:${port}/?${query}`], { stdio: ['ignore', 'ignore', 'pipe'] });
  browser.stderr!.on('data', (d: Buffer) => {
    if (process.env.DEBUG) process.stderr.write(d);
    const error = d.toString().split('\n').find((l) => l.includes('CONSOLE') && /Uncaught|Error:|ERROR:/.test(l));
    if (error) abort(new Error(error.replace(/^.*?CONSOLE[^\]]*\]\s*/, '').slice(0, 1500)));
  });
  browser.on('close', () => abort(new Error('Chrome closed before everything was drawn')));
  try { await drawn; } finally {
    browser.removeAllListeners('close');
    browser.kill();
    setTimeout(() => rmSync(profile, { recursive: true, force: true, maxRetries: 5 }), 500);
    await Promise.race([server.close(), new Promise((done) => setTimeout(done, 1000))]);
  }
}
