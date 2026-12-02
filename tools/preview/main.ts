import { loadScene, type LoadedScene } from '../../engine/scene.ts';
import type { SceneConfig } from '../../engine/types.ts';
import { activeStyles } from '../../styles/active.ts';
import { checkSeam } from './seam.ts';

declare global {
  interface Window {
    /** Draws the scene at `t` seconds. */
    renderFrame: (t: number) => void;
    /** True once every asset is loaded and the first frame is drawn. */
    ready: boolean;
  }
}

const files = import.meta.glob<{ scene: SceneConfig }>('../../scenes/*/*/*.ts', { eager: true });
const scenes = Object.values(files).map((f) => f.scene).filter((s) => activeStyles.includes(s.style));
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const picker = $<HTMLSelectElement>('scene'), slider = $<HTMLInputElement>('time'), play = $<HTMLButtonElement>('play'), message = $('message');
const query = new URLSearchParams(location.search);
document.body.classList.toggle('render', query.has('render'));

let current: LoadedScene | null = null, playing = false, time = 0;
window.ready = false;

function show(t: number) {
  if (!current) return;
  const loop = current.config.loopSeconds;
  time = ((t % loop) + loop) % loop;
  current.renderFrame(time);
  slider.value = String(time);
  $('clock').textContent = `${time.toFixed(2)} s`;
}

async function open(config: SceneConfig) {
  window.ready = false;
  message.textContent = 'Loading…';
  setPlaying(false);
  current?.dispose();
  current = null;
  // a fresh canvas, because a WebGL context cannot be handed over
  const canvas = document.createElement('canvas');
  canvas.id = 'canvas';
  $('canvas').replaceWith(canvas);
  try {
    const loaded = await loadScene(canvas, config, { pixelRatio: Number(query.get('scale') ?? 1) });
    if (!query.has('render')) canvas.style.cssText = `aspect-ratio:${config.size.width}/${config.size.height}`;
    current = loaded;
    window.renderFrame = loaded.renderFrame;
    slider.max = String(config.loopSeconds);
    $('report').replaceChildren();
    $('layers').replaceChildren($('layers').querySelector('legend')!, ...config.layers.map((layer) => {
      const label = document.createElement('label'), box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = true;
      box.onchange = () => { loaded.setLayerVisible(layer.id, box.checked); show(time); };
      label.append(box, ` ${layer.id} (${layer.z})`);
      return label;
    }));
    show(Number(query.get('t') ?? 0));
    message.textContent = '';
    window.ready = true;
  } catch (e) {
    message.textContent = `Could not load the scene.\n${(e as Error).message}`;
    throw e;
  }
}

// Playback only moves the time slider. Scenes never see a clock.
let last = 0;
function tick(now: number) {
  if (!playing) return;
  show(time + (last ? (now - last) / 1000 : 0));
  last = now;
  requestAnimationFrame(tick);
}
function setPlaying(on: boolean) {
  playing = on;
  last = 0;
  play.textContent = on ? 'Pause' : 'Play';
  if (on) requestAnimationFrame(tick);
}

play.onclick = () => setPlaying(!playing);
slider.oninput = () => { setPlaying(false); show(Number(slider.value)); };
$('jump').onclick = () => { if (current) { show(current.config.loopSeconds - 3); setPlaying(true); } };
$('seam').onclick = () => {
  if (!current) return;
  setPlaying(false);
  const keep = time;
  $('report').replaceChildren(...checkSeam(current, $<HTMLCanvasElement>('canvas')).map(({ ok, text }) => {
    const li = document.createElement('li');
    li.className = ok ? '' : 'bad';
    li.textContent = `${ok ? 'OK' : 'Problem'}: ${text}`;
    return li;
  }));
  show(keep);
};
picker.replaceChildren(...scenes.map((s) => new Option(s.name, s.name)));
picker.onchange = () => open(scenes.find((s) => s.name === picker.value)!);
picker.value = query.get('scene') ?? scenes[0].name;
void open(scenes.find((s) => s.name === picker.value) ?? scenes[0]);
