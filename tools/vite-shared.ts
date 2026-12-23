import { fileURLToPath } from 'node:url';
import type { UserConfig } from 'vite';

const repo = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));

export const toolConfig = (folder: string, port: number): UserConfig => ({
  root: repo(`tools/${folder}`),
  server: { port, strictPort: true, fs: { allow: [repo('.')] } },
  plugins: [{
    name: 'watch-project',
    // Vite only watches its root, so new files elsewhere would go unnoticed until a restart.
    configureServer(server) {
      server.watcher.add(['assets', 'styles', 'scenes', 'scenario', 'scenarios', 'plates', 'journeys', 'engine', 'fx'].map(repo));
    },
  }],
});
