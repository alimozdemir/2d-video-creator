/**
 * The page side of `npm run journey`: the command says which moments it wants, the page draws them and sends the pixels back.
 * Used for stills, for checks and for one piece of a long film after the other.
 */
import type { LoadedJourney } from '../../engine/journey/load.ts';
import type { LoadedScene } from '../../engine/scene.ts';

interface Job { from: number; t: number[]; view?: [number, number, number]; hide?: string[]; look?: boolean }

export async function drawAsked(scene: LoadedScene, canvas: HTMLCanvasElement): Promise<void> {
  const send = async (path: string, body?: BodyInit) => { const answer = await fetch(`/__journey/${path}`, { method: 'POST', body }); if (!answer.ok) throw new Error(`${path}: ${await answer.text()}`); return answer; };
  try {
    const gl = canvas.getContext('webgl2')!, size = canvas.width * canvas.height * 4, flight: Promise<unknown>[] = [], spare: Uint8Array<ArrayBuffer>[] = [];
    await send('ready', JSON.stringify({ width: canvas.width, height: canvas.height }));
    for (;;) {
      const job = await (await send('next')).json() as Job | null;
      if (!job) break;
      scene.setView(...(job.view ?? [0, 540, 1]));
      for (const [k, t] of job.t.entries()) {
        scene.renderFrame(t);
        const pixels = spare.pop() ?? new Uint8Array(size);
        gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        const note = job.look ? `&look=${encodeURIComponent(JSON.stringify((scene as LoadedJourney).look(t)))}` : '';
        flight.push(send(`frame?i=${job.from + k}${note}`, pixels).then(() => spare.push(pixels)));
        if (flight.length >= 4) await flight.shift();
      }
    }
    await Promise.all(flight);
    await send('done');
  } catch (e) { await send('error', (e as Error).stack ?? String(e)).catch(() => {}); }
}
