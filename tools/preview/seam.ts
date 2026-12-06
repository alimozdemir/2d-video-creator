import type { LoadedScene } from '../../engine/scene.ts';

export interface Finding { ok: boolean; text: string }

/** Compares real pixels: is the loop closed, is the motion smooth across the seam, and is a frame repeatable? */
export function checkSeam(scene: LoadedScene, canvas: HTMLCanvasElement, fps = 30): Finding[] {
  const gl = canvas.getContext('webgl2')!, loop = scene.config.loopSeconds, dt = 1 / fps;
  const grab = (t: number) => {
    scene.renderFrame(t);
    const px = new Uint8Array(canvas.width * canvas.height * 4);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px;
  };
  const compare = (a: Uint8Array, b: Uint8Array) => {
    let sum = 0, max = 0;
    for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); sum += d; if (d > max) max = d; }
    return { mean: sum / (a.length * 0.75), max };
  };

  const first = grab(0), sample = grab(loop * 0.2871);
  const closed = compare(first, grab(loop));
  const repeat = compare(sample, grab(loop * 0.2871));
  // how far things move per frame is judged without film grain, which changes everywhere on some frames and not on others,
  // and without drawing sequences, which cut to the next drawing on some frames only (their loop is closed by whole cycles)
  scene.setFinishVisible(false);
  scene.setFxVisible('sequence', false);
  const seam = compare(grab(loop - dt), grab(0));
  const steps = Array.from({ length: 24 }, (_, i) => { const t = ((i + 0.5) / 24) * loop; return compare(grab(t), grab(t + dt)).mean; }).sort((a, b) => a - b);
  const typical = steps[12], largest = steps[23];
  scene.setFinishVisible(true);
  scene.setFxVisible('sequence', true);
  const again = compare(sample, grab(loop * 0.2871));
  const blank = sample.every((v, i) => v === sample[i % 4]);
  return [
    { ok: !blank, text: blank ? 'The frame is blank' : 'The frame has content' },
    { ok: closed.max === 0, text: `t = ${loop} against t = 0: largest pixel difference ${closed.max}` },
    { ok: seam.mean <= largest * 1.15, text: `Step across the seam ${seam.mean.toFixed(3)}, inside the loop typically ${typical.toFixed(3)}, at most ${largest.toFixed(3)} (mean change per frame at ${fps} fps)` },
    { ok: !repeat.max && !again.max, text: `Same frame drawn again after ${steps.length * 2 + 2} others: largest pixel difference ${Math.max(repeat.max, again.max)}` },
  ];
}
