/**
 * The page side of `npm run export`: draws every frame of one loop and hands the pixels, and the sound, to the
 * export command over plain HTTP. The scene is drawn with `renderFrame(i / fps)`, so no clock is involved.
 */
import type { LoadedScene } from '../../engine/scene.ts';
import { soundOf } from '../../audio/index.ts';
import { checkSeam } from './seam.ts';

const send = async (path: string, body?: BodyInit) => {
  const answer = await fetch(`/__capture/${path}`, { method: 'POST', body });
  if (!answer.ok) throw new Error(`The export command refused ${path}: ${await answer.text()}`);
};

export async function capture(scene: LoadedScene, canvas: HTMLCanvasElement, query: URLSearchParams): Promise<void> {
  try {
    const fps = Number(query.get('fps') ?? 30), loop = scene.config.loopSeconds, frames = Math.round(loop * fps);
    if (Math.abs(frames - loop * fps) > 1e-6) throw new Error(`${loop} s at ${fps} fps is not a whole number of frames`);
    await send('info', JSON.stringify({ width: canvas.width, height: canvas.height, fps, frames, loop, title: scene.config.name }));
    // every capture checks its loop seam first; the frames are drawn again afterwards, so this leaves no trace
    await send('seam', JSON.stringify(checkSeam(scene, canvas, fps)));

    const seconds = Number(query.get('audio') ?? 0);
    if (seconds > 0) {
      const sound = await soundOf(scene.config, { seconds, volume: Number(query.get('volume') ?? 0) });
      const pcm = new Int16Array(sound.left.length * 2);
      for (let i = 0; i < sound.left.length; i++) {
        pcm[2 * i] = Math.round(Math.max(-1, Math.min(1, sound.left[i])) * 32767);
        pcm[2 * i + 1] = Math.round(Math.max(-1, Math.min(1, sound.right[i])) * 32767);
      }
      await send(`audio?rate=${sound.rate}&layers=${encodeURIComponent(sound.layers.join('; '))}`, pcm);
    }

    // a few frames in flight keep both Chrome and ffmpeg busy; the command puts them back in order
    const gl = canvas.getContext('webgl2')!, size = canvas.width * canvas.height * 4, flight: Promise<void>[] = [];
    for (let i = 0; i < frames; i++) {
      scene.renderFrame(i / fps);
      const pixels = new Uint8Array(size);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      flight.push(send(`frame?i=${i}`, pixels));
      if (flight.length >= 4) await flight.shift();
    }
    await Promise.all(flight);
    await send('done');
  } catch (e) {
    await send('error', (e as Error).stack ?? String(e)).catch(() => {});
  }
}
