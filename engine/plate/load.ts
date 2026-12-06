/**
 * Loads a painted scene (see types.ts) into the same interface as code-drawn scenes, so the preview, the loop checks and the export work for both.
 * The picture is a pure function of `t`, like every scene: strips scroll whole widths per loop, every cycle is a whole number.
 */
import { CanvasTexture, Color, Group, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Mesh, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, WebGLRenderer, WebGLRenderTarget, type Object3D, type ShaderMaterial } from 'three';
import { createFx } from '../../fx/index.ts';
import type { FxInstance } from '../../fx/shared.ts';
import { filters } from '../../styles/filters/index.ts';
import type { StyleTokens } from '../../styles/schema.ts';
import { createFinish, grainFrame } from '../finish.ts';
import { material, planeVertex } from '../materials.ts';
import type { LoadedScene } from '../scene.ts';
import type { Fx, SceneConfig } from '../types.ts';
import { applyCut } from './cut.ts';
import { beam, bulbs, drift, frost, vapor } from './fx.ts';
import { paintStrip } from './paint.ts';
import type { Clip, PlateFx, PlateLayer, PlateScene, Point, Warp } from './types.ts';

export interface PlateOptions {
  pixelRatio?: number;
  detail?: number;
  /** Turns a file named in the scene into a URL. */
  url: (file: string) => string;
}

const MAX_WARPS = 8;

const imageFragment = `
  uniform sampler2D map; uniform vec2 size; uniform float phase; uniform float opacity; uniform vec3 pulse; uniform vec4 warpA[${MAX_WARPS}]; uniform vec4 warpB[${MAX_WARPS}]; uniform int warps; varying vec2 vUv;
  void main() {
    // painting pixels, y down, as the scene file counts them
    vec2 p = vec2(vUv.x, 1.0 - vUv.y) * size;
    vec2 q = p;
    for (int i = 0; i < ${MAX_WARPS}; i++) {
      if (i >= warps) break;
      vec4 a = warpA[i], b = warpB[i];
      vec2 d = (p - a.xy) / a.zw;
      float f = 1.0 - smoothstep(0.0, 1.0, length(d));
      f *= f;
      float wave = 6.2832 * (b.z * phase + b.w);
      // lift: the region rises and settles; sway: its lower part swings, pinned at the top
      if (b.x < 0.5) q.y += b.y * f * (0.5 - 0.5 * cos(wave));
      else if (b.x < 1.5) q.x -= b.y * f * clamp((p.y - a.y + a.w) / (2.0 * a.w), 0.0, 1.0) * sin(wave);
      else {
        // rise: waves that climb the region (their crests move up as the phase turns), stronger toward its top, pinned at the bottom;
        // whole multiples of the wave, so the loop closes
        vec2 s = (p - a.xy) / a.w;
        float up = clamp((a.y + a.w - p.y) / (2.0 * a.w), 0.0, 1.0);
        up = up * (0.35 + 0.65 * up);
        float side = 0.55 * sin(9.0 * s.y + wave + 2.0 * sin(3.0 * s.x + 1.3))
                   + 0.30 * sin(17.0 * s.y + 2.0 * wave + 6.0 * s.x)
                   + 0.15 * sin(29.0 * s.y + 3.0 * wave - 9.0 * s.x);
        float lick = 0.6 * sin(13.0 * s.y + 2.0 * wave + 4.0 * s.x + 0.7) + 0.4 * sin(23.0 * s.y + 3.0 * wave - 5.0 * s.x);
        q.x += b.y * f * up * side;
        q.y += 0.8 * b.y * f * up * (0.5 + 0.5 * lick);
      }
    }
    // the texture is premultiplied, so filtering next to a cut edge does not pull in the black of see-through pixels
    vec4 c = texture2D(map, vec2(q.x / size.x, 1.0 - q.y / size.y));
    float k = opacity * (1.0 - pulse.x * (0.5 - 0.5 * cos(6.2832 * (pulse.y * phase + pulse.z))));
    gl_FragColor = c * k;
  }`;

const stripFragment = `
  uniform sampler2D map; uniform float phase; uniform float cycles; uniform float repeat; uniform vec2 bob; uniform float height; varying vec2 vUv;
  void main() {
    float shake = bob.x * (0.65 * sin(6.2832 * bob.y * phase) + 0.35 * sin(6.2832 * (2.0 * bob.y * phase + 0.3)));
    vec2 uv = vec2(fract(vUv.x * repeat - phase * cycles), clamp(vUv.y + shake / height, 0.001, 0.999));
    vec4 c = texture2D(map, uv);
    gl_FragColor = vec4(c.rgb * c.a, c.a);
  }`;

async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await img.decode().catch(() => fail(`Could not load ${src}`));
  return img;
}

const canvasOf = (img: HTMLImageElement) => {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  c.getContext('2d')!.drawImage(img, 0, 0);
  return c;
};

/** Fades a picture out beyond a rectangle, over `feather` px. */
function clip(pic: HTMLCanvasElement, { rect, feather = 0 }: Clip, [ox, oy]: Point = [0, 0]): void {
  const ctx = pic.getContext('2d')!, data = ctx.getImageData(0, 0, pic.width, pic.height), px = data.data;
  // the rect is in painting pixels; the picture's top-left corner lies at ox, oy
  for (let y = 0; y < pic.height; y++) for (let x = 0; x < pic.width; x++) {
    const d = Math.max(rect.x - x - ox, x + ox - rect.x - rect.width, rect.y - y - oy, y + oy - rect.y - rect.height);
    const k = d <= -feather ? 1 : d >= 0 ? 0 : -d / feather;
    px[(y * pic.width + x) * 4 + 3] *= k * k * (3 - 2 * k);
  }
  ctx.putImageData(data, 0, 0);
}

/** Cross-fades the last `blend` pixels of an image into its first ones, so it tiles. */
function tile(img: HTMLImageElement, blend: number): HTMLCanvasElement {
  const src = canvasOf(img);
  if (blend <= 0) return src;
  const w = src.width - blend, out = document.createElement('canvas');
  out.width = w;
  out.height = src.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(src, 0, 0);
  const head = document.createElement('canvas');
  head.width = blend;
  head.height = src.height;
  const h = head.getContext('2d')!;
  h.drawImage(src, -w, 0);
  const fade = h.createLinearGradient(0, 0, blend, 0);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  // the tail sits over the head and fades out, so the right edge runs on into the left
  h.globalCompositeOperation = 'destination-in';
  h.fillStyle = fade;
  h.fillRect(0, 0, blend, src.height);
  ctx.drawImage(head, 0, 0);
  return out;
}

const texture = (canvas: HTMLCanvasElement, repeat = false, premultiply = false) => {
  const t = new CanvasTexture(canvas);
  t.premultiplyAlpha = premultiply;
  t.minFilter = LinearFilter;
  t.generateMipmaps = false;
  if (repeat) t.wrapS = RepeatWrapping;
  return t;
};

/** The engine's effects read colors from style tokens; plates give hex colors, which are lent to them as made-up tokens. */
function tokensFor(list: PlateFx[]): { tokens: StyleTokens; fx: Fx[]; plate: PlateFx[] } {
  const hex: Record<string, string> = {};
  const tokens = { color: { steam: '#FFF7E8', glow: '#FFC25A', dust: '#FFE3A3', skyTop: '#141B40', skyBottom: '#3A3F6B', rain: '#C9D3E6', ink: '#1E1A2B' }, material: { snow: { light: '#FFFFFF' } }, hex } as unknown as StyleTokens;
  const own = new Set(['bulbs', 'beam', 'frost', 'drift', 'vapor']);
  const fx: Fx[] = [], plate: PlateFx[] = [];
  for (const item of list) {
    if (own.has(item.type)) { plate.push(item); continue; }
    const color = item.color ? `hex.c${Object.keys(hex).length}` : undefined;
    if (item.color) hex[color!.slice(4)] = item.color;
    fx.push({ ...item, layer: '', color } as Fx);
  }
  return { tokens, fx, plate };
}

export async function loadPlate(canvas: HTMLCanvasElement, source: PlateScene, { pixelRatio = 1, detail = 1, url }: PlateOptions): Promise<LoadedScene> {
  const plate: PlateScene = JSON.parse(JSON.stringify(source));
  check(plate);
  const { frame, size, loopSeconds } = plate;
  const W = frame.width, H = frame.height;
  // painting pixels to world units: x from the middle of the frame, y up from its bottom
  const to = ([x, y]: Point): [number, number] => [x - frame.x - W / 2, frame.y + H - y];
  const scale = (size.width / W) * pixelRatio * detail;

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(size.width, size.height, false);
  renderer.setClearColor(new Color(0, 0, 0), 1);
  const finish = filters[plate.filter ?? 'none'].finish, pass = finish ? createFinish(finish) : null;
  const picture = pass ? new WebGLRenderTarget(canvas.width, canvas.height, { samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter }) : null;
  let finished = true;
  const camera = new OrthographicCamera(-W / 2, W / 2, H, 0, -10, 10);
  const scene = new Scene();

  const groups = new Map<string, Group>();
  const updates: ((phase: number) => void)[] = [];
  const effects: { type: string; object: Object3D }[] = [];
  let order = 0;
  const add = (group: Group, object: Object3D) => {
    object.traverse((o) => { if (o instanceof Mesh) { o.renderOrder = order++; o.frustumCulled = false; } });
    group.add(object);
  };

  const built = await Promise.all(plate.layers.map((layer) => build(layer)));
  plate.layers.forEach((layer, i) => {
    const group = new Group();
    groups.set(layer.id, group);
    scene.add(group);
    for (const { object, update, type } of built[i]) {
      add(group, object);
      if (update) updates.push(update);
      if (type) effects.push({ type, object });
    }
  });

  async function build(layer: PlateLayer): Promise<{ object: Object3D; update?: (phase: number) => void; type?: string }[]> {
    if (layer.kind === 'image') {
      // the drawings of a sequence are prepared like the layer's own image and shown in turn
      const pics = await Promise.all([layer.image, ...(layer.sequence?.images ?? [])].map(async (file) => {
        const pic = canvasOf(await loadImage(url(file)));
        if (layer.cut) {
          const ctx = pic.getContext('2d')!, data = ctx.getImageData(0, 0, pic.width, pic.height);
          applyCut(data.data, pic.width, pic.height, layer.cut);
          ctx.putImageData(data, 0, 0);
        }
        if (layer.clip) clip(pic, layer.clip, layer.at);
        return pic;
      }));
      const pic = pics[0];
      if (pics.some((p) => p.width !== pic.width || p.height !== pic.height)) fail(`${layer.id}: every drawing of a sequence must be the size of ${layer.image}`);
      const maps = pics.map((p) => texture(p, false, true));
      const warps = layer.warps ?? [];
      if (warps.length > MAX_WARPS) fail(`${layer.id}: at most ${MAX_WARPS} warps`);
      // unused slots are padded, the shader stops at `warps`
      const flat = (list: number[][]) => new Float32Array([...list, ...Array(MAX_WARPS - list.length).fill([0, 0, 1, 1])].flat());
      const uniforms = {
        map: { value: maps[0] }, size: { value: [pic.width, pic.height] }, phase: { value: 0 }, warps: { value: warps.length },
        opacity: { value: layer.opacity ?? 1 }, pulse: { value: [layer.pulse?.amount ?? 0, layer.pulse?.cycles ?? 0, layer.pulse?.offset ?? 0] },
        warpA: { value: flat(warps.map((w: Warp) => [w.at[0], w.at[1], w.radius[0], w.radius[1]])) },
        warpB: { value: flat(warps.map((w: Warp) => [w.kind === 'lift' ? 0 : w.kind === 'sway' ? 1 : 2, w.amount, w.cycles, w.offset ?? 0])) },
      };
      const mesh = new Mesh(new PlaneGeometry(pic.width, pic.height), material(planeVertex, imageFragment, uniforms, layer.blend ?? 'normal'));
      const [x, y] = to([(layer.at?.[0] ?? 0) + pic.width / 2, (layer.at?.[1] ?? 0) + pic.height / 2]);
      mesh.position.set(x, y, 0);
      const steps = (layer.sequence?.cycles ?? 0) * maps.length;
      const update = (phase: number) => {
        uniforms.phase.value = phase;
        if (maps.length > 1) uniforms.map.value = maps[Math.floor(phase * steps) % maps.length];
      };
      // a sequence swaps drawings on purpose; its type lets the jump check leave it out
      return [{ object: mesh, update: warps.length || layer.pulse || maps.length > 1 ? update : undefined, type: maps.length > 1 ? 'sequence' : undefined }];
    }
    if (layer.kind === 'strip') {
      const { rect, source } = layer;
      const strip = 'image' in source ? tile(await loadImage(url(source.image)), source.blend ?? 0) : paintStrip(source.paint, source.seed, source.width, rect.height, scale);
      const stripWidth = (strip.width / strip.height) * rect.height;
      if (layer.cycles !== 0 && stripWidth < rect.width) fail(`${layer.id}: the strip is ${Math.round(stripWidth)} px wide at this height, narrower than the ${rect.width} px it must fill, so the same things would show twice at once`);
      const uniforms = { map: { value: texture(strip, true) }, phase: { value: 0 }, cycles: { value: layer.cycles }, repeat: { value: rect.width / stripWidth }, bob: { value: [layer.bob?.amount ?? 0, layer.bob?.cycles ?? 0] }, height: { value: rect.height } };
      const mesh = new Mesh(new PlaneGeometry(rect.width, rect.height), material(planeVertex, stripFragment, uniforms));
      const [x, y] = to([rect.x + rect.width / 2, rect.y + rect.height / 2]);
      mesh.position.set(x, y, 0);
      return [{ object: mesh, update: (phase) => { uniforms.phase.value = phase; } }];
    }
    const { tokens, fx, plate: own } = tokensFor(layer.fx);
    const made: { object: Object3D; update: (phase: number) => void; type: string }[] = [];
    for (const item of fx) {
      // the engine's effects take world units; their x and y are a center (steam: where it rises from)
      const [x, y] = to([item.x, item.y]);
      const instance: FxInstance = createFx({ ...item, x, y }, tokens);
      made.push({ ...instance, type: item.type });
    }
    for (const item of own) {
      const instance = item.type === 'bulbs' ? bulbs(item, to) : item.type === 'beam' ? beam(item, to) : item.type === 'frost' ? frost(item, to, scale) : item.type === 'drift' ? drift(item, to, loopSeconds) : item.type === 'vapor' ? vapor(item, to) : fail(`Unknown effect ${item.type}`);
      made.push({ ...instance, type: item.type });
    }
    return made;
  }

  function renderFrame(t: number): void {
    const phase = (((t % loopSeconds) + loopSeconds) % loopSeconds) / loopSeconds;
    for (const update of updates) update(phase);
    renderer.setRenderTarget(finished ? picture : null);
    renderer.render(scene, camera);
    if (!pass || !picture || !finished) return;
    renderer.setRenderTarget(null);
    pass.draw(renderer, picture.texture, canvas.width, canvas.height, canvas.height / 1080, grainFrame(finish!, phase, loopSeconds));
  }

  // the preview and the export read a scene config; this one describes the plate in its terms
  const config: SceneConfig = {
    name: plate.name, style: '2d', type: plate.type, filter: plate.filter, loopSeconds, size,
    camera: { width: W, drift: { x: 0, y: 0, cyclesX: 1, cyclesY: 1 } },
    layers: plate.layers.map((l, i) => ({ id: l.id, z: i })), placements: [], fx: [],
  };

  return {
    config,
    renderFrame,
    setLayerVisible(id, visible) { groups.get(id)!.visible = visible; },
    setFxVisible(type, visible) { for (const e of effects) if (e.type === type) e.object.visible = visible; },
    setFinishVisible(visible) { finished = visible; },
    setView(x, y, zoom) {
      const w = W / zoom, h = H / zoom;
      const cx = Math.min(W / 2 - w / 2, Math.max(w / 2 - W / 2, x)), cy = Math.min(H - h / 2, Math.max(h / 2, y));
      Object.assign(camera, { left: cx - w / 2, right: cx + w / 2, top: cy + h / 2, bottom: cy - h / 2 });
      camera.updateProjectionMatrix();
    },
    dispose() {
      scene.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as ShaderMaterial[]) { m.uniforms?.map?.value?.dispose(); m.dispose(); } } });
      pass?.dispose();
      picture?.dispose();
      renderer.dispose();
    },
  };
}

/** Whole cycles only, so the loop closes; a frame the shape of the video. */
function check(plate: PlateScene): void {
  const walk = (value: unknown, path: string): void => {
    if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) {
      if (/^(cycles|fall|drift)$/.test(k) && typeof v === 'number' && !Number.isInteger(v)) fail(`${path}.${k} must be a whole number, got ${v}`);
      walk(v, `${path}.${k}`);
    }
  };
  walk(plate.layers, plate.name);
  const a = plate.frame.width / plate.frame.height, b = plate.size.width / plate.size.height;
  if (Math.abs(a / b - 1) > 0.002) fail(`${plate.name}: the frame is ${plate.frame.width}×${plate.frame.height}, which is not the shape of ${plate.size.width}×${plate.size.height}`);
}

function fail(message: string): never {
  throw new Error(message);
}
