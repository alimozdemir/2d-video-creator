import type { LoadedScene } from '../../engine/scene.ts';
import type { Finding } from './seam.ts';

const TILE = 24;

/** Lets the page update. Unlike a timer, a message is not slowed down while the window is in the background. */
const breathe = () => new Promise<void>((done) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); done(); }; port2.postMessage(0); });

/**
 * Draws every frame of the loop and looks for tiles whose change suddenly spikes against the frames around it:
 * something appeared, vanished or jumped. Snow, rain (a plate's drift and splashes too) and dust are hidden, because flakes cross tiles all the time,
 * and so are a plate's drawing sequences (a hand-drawn fire), which cut from drawing to drawing on purpose.
 */
export async function findPops(scene: LoadedScene, canvas: HTMLCanvasElement, report: (done: number) => void, fps = 30): Promise<Finding[]> {
  const gl = canvas.getContext('webgl2')!, w = canvas.width, h = canvas.height, frames = Math.round(scene.config.loopSeconds * fps);
  const cols = Math.ceil(w / TILE), rows = Math.ceil(h / TILE), noisy = ['snow', 'rain', 'drift', 'splashes', 'glassDrops', 'dust', 'sequence'];
  for (const type of noisy) scene.setFxVisible(type, false);
  scene.setFinishVisible(false); // grain changes everywhere at once
  let before = new Uint8Array(w * h * 4), now = new Uint8Array(w * h * 4);
  const change = [new Float32Array(cols * rows), new Float32Array(cols * rows), new Float32Array(cols * rows)];
  const found: { t: number; x: number; y: number; size: number }[] = [];
  for (let i = -3; i <= frames + 1; i++) {
    scene.renderFrame((i + frames) / fps);
    [before, now] = [now, before];
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, now);
    const next = change.shift()!.fill(0);
    change.push(next);
    // every row: a straight edge that rises one pixel per frame would otherwise show only every second frame
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x += 2) {
      const at = (y * w + x) * 4;
      next[Math.floor(y / TILE) * cols + Math.floor(x / TILE)] += Math.abs(now[at] - before[at]) + Math.abs(now[at + 1] - before[at + 1]) + Math.abs(now[at + 2] - before[at + 2]);
    }
    if (i >= 1) for (let k = 0; k < next.length; k++) {
      const size = change[1][k] / (TILE * TILE * 1.5), around = Math.max(change[0][k], next[k]) / (TILE * TILE * 1.5);
      if (size > 6 && size > around * 3) found.push({ t: (i - 1) / fps, x: ((k % cols) + 0.5) * TILE, y: h - (Math.floor(k / cols) + 0.5) * TILE, size });
    }
    if (i % 30 === 0) { report(Math.max(0, i) / frames); await breathe(); }
  }
  for (const type of noisy) scene.setFxVisible(type, true);
  scene.setFinishVisible(true);
  found.sort((a, b) => b.size - a.size);
  return [{ ok: !found.length, text: `${frames} frames scanned, ${found.length} sudden change${found.length === 1 ? '' : 's'}` },
    ...found.slice(0, 12).map((f) => ({ ok: false, text: `t = ${f.t.toFixed(2)} s at pixel ${Math.round(f.x)}, ${Math.round(f.y)} (strength ${f.size.toFixed(0)})` }))];
}
