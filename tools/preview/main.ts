import { loadScene, type LoadedScene } from '../../engine/scene.ts';
import { loadPlate } from '../../engine/plate/load.ts';
import type { PlateScene } from '../../engine/plate/types.ts';
import { journeyShell, loadJourney, type LoadedJourney } from '../../engine/journey/load.ts';
import type { JourneyScene } from '../../engine/journey/types.ts';
import { loadOutside } from '../../engine/outside/load.ts';
import { loadFlight } from '../../engine/flight/load.ts';
import type { SceneConfig } from '../../engine/types.ts';
import { compose } from '../../scenario/compose.ts';
import type { Scenario } from '../../scenario/schema.ts';
import { activeStyles } from '../../styles/active.ts';
import { peopleNames, peopleStyles, type PeopleName } from '../../styles/people.ts';
import { themeNames, themes, type ThemeName } from '../../styles/themes.ts';
import { filterNames, filters, type FilterName } from '../../styles/filters/index.ts';
import { artNames, artStyles, type ArtName } from '../../styles/art.ts';
import { findPops } from './pops.ts';
import { checkSeam, type Finding } from './seam.ts';
import { capture } from './capture.ts';
import { drawAsked } from './frames.ts';
import { soundOf } from '../../audio/index.ts';

declare global {
  interface Window {
    /** Draws the scene at `t` seconds. */
    renderFrame: (t: number) => void;
    /** True once every asset is loaded and the first frame is drawn. */
    ready: boolean;
  }
}

const files = import.meta.glob<{ scene: SceneConfig }>('../../scenes/*/*/*.ts', { eager: true });
const written = Object.values(files).map((f) => f.scene).filter((s) => activeStyles.includes(s.style));
// scenarios are composed into scenes right here, so a changed JSON file shows up at once
const scenarios = import.meta.glob<{ default: Scenario }>('../../scenarios/*.json', { eager: true });
// painted scenes: a painting animated in layers, see docs/PLATES.md
const plateFiles = import.meta.glob<{ default: PlateScene }>('../../plates/*/plate.json', { eager: true });
const plateImages = import.meta.glob<string>('../../plates/*/*.{webp,png,jpg,jpeg,bin}', { eager: true, query: '?url', import: 'default' });
const plates = new Map(Object.entries(plateFiles).map(([path, f]) => [f.default.name, { plate: f.default, folder: path.slice(0, path.lastIndexOf('/') + 1) }]));
const plateShell = (p: PlateScene): SceneConfig => ({ name: p.name, style: '2d', type: p.type, filter: p.filter, loopSeconds: p.loopSeconds, size: p.size, camera: { width: p.frame.width, drift: { x: 0, y: 0, cyclesX: 1, cyclesY: 1 } }, layers: [], placements: [], fx: [] });
// long rides that never repeat, see docs/JOURNEYS.md
const journeyFiles = import.meta.glob<{ default: JourneyScene }>('../../journeys/*/journey.json', { eager: true });
const journeyArt = import.meta.glob<string>(['../../journeys/*/art/*.webp', '../../journeys/*/art/*.json', '../../journeys/*/svg/*.svg', '../../journeys/*/svg/*.json'], { eager: true, query: '?url', import: 'default' });
const journeys = new Map(Object.entries(journeyFiles).map(([path, f]) => [f.default.name, { journey: f.default, folder: path.slice(0, path.lastIndexOf('/') + 1) }]));
const scenes = [...written, ...Object.values(scenarios).map((f) => compose(f.default).scene), ...[...plates.values()].map(({ plate }) => plateShell(plate)), ...[...journeys.values()].map(({ journey }) => journeyShell(journey))];
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const picker = $<HTMLSelectElement>('scene'), peoplePicker = $<HTMLSelectElement>('people'), themePicker = $<HTMLSelectElement>('theme'), filterPicker = $<HTMLSelectElement>('filter'), artPicker = $<HTMLSelectElement>('art'), slider = $<HTMLInputElement>('time'), play = $<HTMLButtonElement>('play'), message = $('message');
const query = new URLSearchParams(location.search);
document.body.classList.toggle('render', query.has('render'));

let current: LoadedScene | null = null, playing = false, time = 0;
window.ready = false;
// for npm run look: a frame that loads only once the scene is drawn holds the page's load, so headless Chrome does not take its picture while images still decode
if (query.has('hold')) { const frame = document.createElement('iframe'); frame.src = '/__hold'; frame.style.display = 'none'; document.body.append(frame); }

function show(t: number) {
  if (!current) return;
  const loop = current.config.loopSeconds;
  // a journey has an end; everything else goes round
  time = journeys.has(current.config.name) ? Math.min(loop, Math.max(0, t)) : ((t % loop) + loop) % loop;
  current.renderFrame(time);
  slider.value = String(time);
  const line = (current as Partial<LoadedJourney>).line;
  $('clock').textContent = line ? `${clockOf(time)}, ${dayTime(line.clock(time))}, ${line.speed(time).toFixed(0)} m/s` : `${time.toFixed(2)} s`;
}

const two = (x: number) => String(Math.floor(x)).padStart(2, '0');
const clockOf = (t: number) => `${Math.floor(t / 3600)}:${two((t / 60) % 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`, dayTime = (m: number) => `${two((m / 60) % 24)}:${two(m % 60)}`;
/** The stops of a journey, to go straight to an arrival. */
function stopsOf(loaded: LoadedScene) {
  const line = (loaded as Partial<LoadedJourney>).line, journey = journeys.get(loaded.config.name)?.journey, menu = $<HTMLSelectElement>('stops');
  (menu.parentElement as HTMLElement).hidden = !line;
  for (const id of ['seam', 'pops', 'jump']) $(id).hidden = !!line;
  if (!line || !journey) return;
  menu.replaceChildren(new Option('go to a stop', ''), ...journey.stops.flatMap((s, i) => [new Option(`${s.name}${i ? ', arriving' : ''}`, String(Math.max(0, line.stops[i].arrive - (i ? 20 : 0)))), ...(i < journey.stops.length - 1 ? [new Option(`${s.name}, leaving`, String(line.stops[i].depart - 20))] : [])]), ...journey.landmarks.map((m) => new Option(`near ${m.sprite}`, String(Math.max(0, line.time(m.at) - 8)))));
  menu.onchange = () => { if (menu.value) show(Number(menu.value)); };
}

// Looking closer changes the camera only, never the scene.
const view = { x: 0, y: 0, zoom: 1 };
let detail = Number(query.get('detail') ?? 1);
function look() {
  if (!current) return;
  const w = current.config.camera.width / view.zoom, full = current.config.camera.width, ratio = current.config.size.height / current.config.size.width;
  view.x = Math.min((full - w) / 2, Math.max((w - full) / 2, view.x));
  view.y = Math.min(full * ratio - (w * ratio) / 2, Math.max((w * ratio) / 2, view.y));
  current.setView(view.x, view.y, view.zoom);
  $('zoom').textContent = view.zoom === 1 ? 'Scroll to zoom, drag to move' : `${view.zoom.toFixed(1)}× at ${Math.round(view.x)}, ${Math.round(view.y)}`;
  show(time);
}
function inspect(canvas: HTMLCanvasElement) {
  const unit = () => current!.config.camera.width / view.zoom / canvas.clientWidth;
  canvas.onwheel = (e) => {
    e.preventDefault();
    if (!current) return;
    const box = canvas.getBoundingClientRect(), dx = e.clientX - box.left - box.width / 2, dy = box.height / 2 - (e.clientY - box.top);
    const before = unit();
    view.zoom = Math.min(12, Math.max(1, view.zoom * Math.exp(-e.deltaY * 0.002)));
    view.x += dx * (before - unit());
    view.y += dy * (before - unit());
    look();
  };
  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = (e) => { if (e.buttons && current) { view.x -= e.movementX * unit(); view.y += e.movementY * unit(); look(); } };
}

async function open(source: SceneConfig) {
  const config: SceneConfig = { ...source, people: (peoplePicker.value || source.people) as PeopleName | undefined, theme: (themePicker.value || source.theme) as ThemeName | undefined, filter: (filterPicker.value || source.filter) as FilterName | undefined, art: (artPicker.value || source.art) as ArtName | undefined };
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
    const painted = plates.get(config.name), ride = journeys.get(config.name), options = { pixelRatio: Number(query.get('scale') ?? 1), detail };
    // for npm run paint: every placement that wants a painting is sent to the tool
    const onPaint = query.has('collect') ? async (request: object) => { await fetch('/__paint', { method: 'POST', body: JSON.stringify(request) }); } : undefined;
    const loaded: LoadedScene = ride
      ? await (ride.journey.view === 'flight' ? loadFlight : ride.journey.view === 'outside' ? loadOutside : loadJourney)(canvas, ride.journey, { pixelRatio: options.pixelRatio, ...drawingsOf(ride) })
      : painted
      ? await loadPlate(canvas, { ...painted.plate, filter: config.filter }, { ...options, url: (file) => plateImages[painted.folder + file] ?? fail(`${config.name}: there is no file ${file} next to plate.json`) })
      : await loadScene(canvas, config, { ...options, onPaint });
    if (!query.has('render')) canvas.style.cssText = `aspect-ratio:${config.size.width}/${config.size.height}`;
    current = loaded;
    const [x, y, zoom] = query.has('view') ? query.get('view')!.split(',').map(Number) : [view.x, view.y || 1, view.zoom];
    Object.assign(view, { x, y, zoom });
    look();
    inspect(canvas);
    window.renderFrame = loaded.renderFrame;
    slider.max = String(config.loopSeconds);
    $('report').replaceChildren();
    stopsOf(loaded);
    $('layers').replaceChildren($('layers').querySelector('legend')!, ...loaded.config.layers.map((layer) => {
      const label = document.createElement('label'), box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = true;
      box.onchange = () => { loaded.setLayerVisible(layer.id, box.checked); show(time); };
      label.append(box, ` ${layer.id} (${layer.z})`);
      return label;
    }));
    show(time || Number(query.get('t') ?? 0));
    message.textContent = '';
    window.ready = true;
    if (query.has('hold')) void fetch('/__release');
    // for npm run look --motion: check everything and leave the result in the page
    if (query.has('motion')) list([...checkSeam(loaded, canvas), ...await findPops(loaded, canvas, () => {})]);
    // for npm run journey: draw the moments the command asks for
    if (query.has('frames')) await drawAsked(loaded, canvas);
    // for npm run export: draw every frame and send it to the command
    if (query.has('capture')) await capture(loaded, canvas, query);
  } catch (e) {
    message.textContent = `Could not load the scene.\n${(e as Error).message}`;
    if (query.has('hold')) void fetch('/__release');
    throw e;
  }
}

/** A ride's own files, and those of the rides it borrows from. */
function drawingsOf({ journey, folder }: { journey: JourneyScene; folder: string }) {
  const folders = [folder]; for (let b = journey.base; b; b = journeys.get(b)?.journey.base) folders.push(folder.replace(/[^/]+\/$/, `${b}/`)); const find = (file: string) => folders.map((f) => journeyArt[f + file]).find(Boolean);
  return { url: (file: string) => find(file) ?? fail(`${journey.name}: there is no file ${file}`), painted: (name: string) => find(`art/${name}.webp`), kits: [...folders].reverse().map((f) => journeyArt[`${f}svg/kit.json`]).filter(Boolean) };
}
function fail(message: string): never { throw new Error(message); }

// Playback only moves the time slider. Scenes never see a clock.
let last = 0, next = 0;
function tick(now: number) {
  if (!playing) return;
  show(time + (last ? (now - last) / 1000 : 0) * Number($<HTMLSelectElement>('speed').value));
  last = now;
  next = requestAnimationFrame(tick);
}
function setPlaying(on: boolean) {
  playing = on;
  last = 0;
  play.textContent = on ? 'Pause' : 'Play';
  // one loop only, however quickly it is stopped and started
  cancelAnimationFrame(next);
  if (on) next = requestAnimationFrame(tick);
  listen();
}

// The sound the export adds, one loop of it, played along while the scene plays. Made the first time it is asked for.
const soundButton = $<HTMLButtonElement>('sound');
let soundOn = false, audio: AudioContext | null = null, sound: { key: string; buffer: AudioBuffer; layers: string[] } | null = null, voice: AudioBufferSourceNode | null = null;
let asked = 0;
async function listen() {
  const ask = ++asked;
  voice?.stop();
  voice = null;
  if (!soundOn || !playing || !current) return;
  const config = current.config, key = JSON.stringify([config.name, config.theme, config.filter, config.people]);
  audio ??= new AudioContext();
  if (sound?.key !== key) {
    const made = await soundOf(config, { seconds: config.loopSeconds, rate: audio.sampleRate });
    // paused, or another scene, while the sound was made
    if (ask !== asked) return;
    const buffer = audio.createBuffer(2, made.left.length, made.rate);
    buffer.copyToChannel(made.left, 0);
    buffer.copyToChannel(made.right, 1);
    sound = { key, buffer, layers: made.layers };
  }
  soundButton.title = sound.layers.join('; ');
  voice = audio.createBufferSource();
  voice.buffer = sound.buffer;
  voice.loop = true;
  voice.playbackRate.value = Number($<HTMLSelectElement>('speed').value);
  voice.connect(audio.destination);
  void audio.resume();
  voice.start(0, time % sound.buffer.duration);
}
soundButton.onclick = () => { soundOn = !soundOn; soundButton.textContent = soundOn ? 'Sound on' : 'Sound off'; listen(); };
$<HTMLSelectElement>('speed').onchange = () => listen();

play.onclick = () => setPlaying(!playing);
slider.oninput = () => { setPlaying(false); show(Number(slider.value)); };
$('jump').onclick = () => { if (current) { show(current.config.loopSeconds - 3); setPlaying(true); } };
const list = (findings: Finding[]) => $('report').replaceChildren(...findings.map(({ ok, text }) => {
    const li = document.createElement('li');
    li.className = ok ? '' : 'bad';
    li.textContent = `${ok ? 'OK' : 'Problem'}: ${text}`;
    return li;
  }));
$('seam').onclick = () => {
  if (!current) return;
  setPlaying(false);
  const keep = time;
  list(checkSeam(current, $<HTMLCanvasElement>('canvas')));
  show(keep);
};
$('pops').onclick = async () => {
  if (!current) return;
  setPlaying(false);
  const keep = time;
  list(await findPops(current, $<HTMLCanvasElement>('canvas'), (done) => { $('report').textContent = `Scanning ${Math.round(done * 100)}%`; }));
  show(keep);
};
const step = (frames: number) => { setPlaying(false); show(time + frames / 30); };
$('back').onclick = () => step(-1);
$('next').onclick = () => step(1);
document.onkeydown = (e) => { if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return; if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); };
// reload with finer textures, so a close-up shows the drawing and not the blur
$('sharp').onclick = () => { if (current) { detail = Math.min(4, Math.max(1, Math.ceil(view.zoom))); void open(scenes.find((s) => s.name === picker.value)!); } };
for (const [key, menu, names, label] of [['people', peoplePicker, peopleNames, (n: string) => peopleStyles[n as PeopleName].label], ['theme', themePicker, themeNames, (n: string) => themes[n as ThemeName].label], ['filter', filterPicker, filterNames, (n: string) => filters[n as FilterName].label], ['art', artPicker, artNames, (n: string) => artStyles[n as ArtName].label]] as const) {
  menu.replaceChildren(new Option('as the scene says', ''), ...names.map((n) => new Option(label(n), n)));
  menu.value = query.get(key) ?? '';
  if (query.get(key) && !menu.value) console.error(`Error: there is no ${key} "${query.get(key)}". Choices: ${names.join(', ')}`);
  menu.onchange = () => { void open(scenes.find((s) => s.name === picker.value)!); };
}
picker.replaceChildren(...scenes.map((s) => new Option(s.name, s.name)));
picker.onchange = () => { detail = 1; time = 0; Object.assign(view, { x: 0, y: 0, zoom: 1 }); void open(scenes.find((s) => s.name === picker.value)!); };
const wanted = query.get('scene') ?? scenes[0].name, first = scenes.find((s) => s.name === wanted);
picker.value = first?.name ?? scenes[0].name;
if (!first) console.error(`Error: there is no scene "${wanted}"`);
void open(first ?? scenes[0]);
