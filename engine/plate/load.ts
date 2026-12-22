/**
 * Loads a painted scene (see types.ts) into the same interface as code-drawn scenes, so the preview, the loop checks and the export work for both.
 * The picture is a pure function of `t`, like every scene: strips scroll whole widths per loop, every cycle is a whole number.
 */
import { CanvasTexture, Color, DataTexture, Group, HalfFloatType, RGFormat, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Mesh, OrthographicCamera, PlaneGeometry, RepeatWrapping, Scene, WebGLRenderer, WebGLRenderTarget, type Object3D, type ShaderMaterial } from 'three';
import { createFx } from '../../fx/index.ts';
import type { FxInstance } from '../../fx/shared.ts';
import { filters } from '../../styles/filters/index.ts';
import type { StyleTokens } from '../../styles/schema.ts';
import { createFinish, grainFrame } from '../finish.ts';
import { material, planeVertex } from '../materials.ts';
import type { LoadedScene } from '../scene.ts';
import type { Fx, SceneConfig } from '../types.ts';
import { applyCut } from './cut.ts';
import { beam, bulbs, drift, frost, splashes, vapor } from './fx.ts';
import { paintStrip } from './paint.ts';
import { between, pick, rng } from '../../assets/kit.ts';
import type { Clip, Moments, PlateFx, PlateLayer, PlateScene, Point, Sequence, Warp } from './types.ts';

export interface PlateOptions {
  pixelRatio?: number;
  detail?: number;
  /** Turns a file named in the scene into a URL. */
  url: (file: string) => string;
}

const MAX_WARPS = 8;

const imageFragment = `
  uniform sampler2D map; uniform sampler2D map2; uniform float fade; uniform sampler2D flowMap; uniform vec4 flowGrid; uniform vec4 glide; uniform vec2 size; uniform float phase; uniform float opacity; uniform vec3 pulse; uniform vec4 warpA[${MAX_WARPS}]; uniform vec4 warpB[${MAX_WARPS}]; uniform vec4 warpC[${MAX_WARPS}]; uniform int warps; uniform vec2 origin; varying vec2 vUv;
  void main() {
    // painting pixels, y down, as the scene file counts them (origin: where this layer's top-left corner lies)
    vec2 p = vec2(vUv.x, 1.0 - vUv.y) * size + origin;
    vec2 q = p;
    for (int i = 0; i < ${MAX_WARPS}; i++) {
      if (i >= warps) break;
      vec4 a = warpA[i], b = warpB[i], c = warpC[i];
      vec2 d = (p - a.xy) / a.zw;
      float f = 1.0 - smoothstep(0.0, 1.0, length(d));
      f *= f;
      float wave = 6.2832 * (b.z * phase + b.w);
      // a warp that moves now and then gets its strength from the moments (c.z set), one-sided, 0 at rest
      bool now = c.z > 0.5;
      // lift: the region rises and settles; sway: its lower part swings, pinned at the top
      if (b.x < 0.5) q.y += b.y * f * (now ? c.w : 0.5 - 0.5 * cos(wave));
      else if (b.x < 1.5) q.x -= b.y * f * clamp((p.y - a.y + a.w) / (2.0 * a.w), 0.0, 1.0) * (now ? c.w : sin(wave));
      else if (b.x > 2.5) {
        // wag: still at the pin, bending more and more toward the far side, across the pin→center line; inside the ellipse only
        vec2 axis = a.xy - c.xy;
        float reach = 2.0 * length(axis);
        vec2 dir = axis / length(axis), across = vec2(dir.y, -dir.x);
        float along = clamp(dot(p - c.xy, dir) / reach, 0.0, 1.0);
        float inside = 1.0 - smoothstep(0.85, 1.0, length(d));
        q -= across * b.y * pow(along, 1.6) * inside * (now ? c.w : sin(wave));
      }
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
    q -= origin;
    vec2 st = vec2(q.x / size.x, 1.0 - q.y / size.y);
    vec4 c;
    if (flowGrid.w > 0.0) {
      // steps of one motion: both neighbours bent along the flow to how far the motion has got between them (glide.z); one hands
      // over to the other halfway, blended over glide.w either side
      vec2 cell = clamp(q / flowGrid.z, vec2(0.5), flowGrid.xy - 0.5);
      float rows = flowGrid.y * flowGrid.w;
      vec2 fa = texture2D(flowMap, vec2(cell.x / flowGrid.x, (glide.x * flowGrid.y + cell.y) / rows)).xy;
      vec2 fb = texture2D(flowMap, vec2(cell.x / flowGrid.x, (glide.y * flowGrid.y + cell.y) / rows)).xy;
      vec2 qa = q - glide.z * fa, qb = q - (1.0 - glide.z) * fb;
      vec4 ca = texture2D(map, vec2(qa.x / size.x, 1.0 - qa.y / size.y)), cb = texture2D(map2, vec2(qb.x / size.x, 1.0 - qb.y / size.y));
      c = mix(ca, cb, smoothstep(0.5 - glide.w, 0.5 + glide.w, glide.z));
    } else {
      c = texture2D(map, st);
      // a sequence dissolving into its next drawing
      if (fade > 0.0) c = mix(c, texture2D(map2, st), fade);
    }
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
  const own = new Set(['bulbs', 'beam', 'frost', 'drift', 'vapor', 'splashes']);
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
      const flowSpec = layer.sequence && 'moments' in layer.sequence ? layer.sequence.flow : undefined;
      let flowMap: DataTexture | null = null;
      if (flowSpec) {
        const blocks = 2 * (maps.length - 1), cells = flowSpec.width * flowSpec.height;
        const buffer = await fetch(url(flowSpec.file)).then((r) => (r.ok ? r.arrayBuffer() : fail(`Could not load ${flowSpec.file}`)));
        if (buffer.byteLength !== cells * blocks * 4) fail(`${layer.id}: ${flowSpec.file} holds ${buffer.byteLength} bytes, ${blocks} flows of ${flowSpec.width}×${flowSpec.height} need ${cells * blocks * 4}`);
        if (Math.ceil(pic.width / flowSpec.step) !== flowSpec.width || Math.ceil(pic.height / flowSpec.step) !== flowSpec.height) fail(`${layer.id}: the flow's cells do not cover ${pic.width}×${pic.height} in steps of ${flowSpec.step}`);
        flowMap = new DataTexture(new Uint16Array(buffer), flowSpec.width, flowSpec.height * blocks, RGFormat, HalfFloatType);
        flowMap.magFilter = flowMap.minFilter = LinearFilter;
        flowMap.needsUpdate = true;
      }
      const warps = layer.warps ?? [];
      if (warps.length > MAX_WARPS) fail(`${layer.id}: at most ${MAX_WARPS} warps`);
      // unused slots are padded, the shader stops at `warps`
      const flat = (list: number[][]) => new Float32Array([...list, ...Array(MAX_WARPS - list.length).fill([0, 0, 1, 1])].flat());
      const uniforms = {
        map: { value: maps[0] }, map2: { value: maps[0] }, fade: { value: 0 },
        flowMap: { value: flowMap }, flowGrid: { value: flowSpec ? [flowSpec.width, flowSpec.height, flowSpec.step, 2 * (maps.length - 1)] : [1, 1, 1, 0] }, glide: { value: [0, 1, 0, flowSpec?.blend ?? 0.1] }, size: { value: [pic.width, pic.height] }, phase: { value: 0 }, warps: { value: warps.length },
        opacity: { value: layer.opacity ?? 1 }, pulse: { value: layer.pulse?.moments ? [0, 0, 0] : [layer.pulse?.amount ?? 0, layer.pulse?.cycles ?? 0, layer.pulse?.offset ?? 0] },
        warpA: { value: flat(warps.map((w: Warp) => [w.at[0], w.at[1], w.radius[0], w.radius[1]])) },
        warpB: { value: flat(warps.map((w: Warp) => [w.kind === 'lift' ? 0 : w.kind === 'sway' ? 1 : w.kind === 'rise' ? 2 : 3, w.amount, w.cycles, w.offset ?? 0])) },
        warpC: { value: flat(warps.map((w: Warp) => [w.pin?.[0] ?? 0, w.pin?.[1] ?? 0, w.moments ? 1 : 0, 0])) },
        origin: { value: [layer.at?.[0] ?? 0, layer.at?.[1] ?? 0] },
      };
      for (const w of warps) if (w.kind === 'wag' && !w.pin) fail(`${layer.id}: a wag warp needs a pin`);
      const strengths = warps.map((w) => (w.moments ? momentsOf(w.moments, w.cycles, loopSeconds) : null));
      // a pulse in moments: full opacity at rest, dipping (or flaring) only in a moment
      const pulse = layer.pulse, events = pulse?.moments ? momentsOf(pulse.moments, pulse.cycles, loopSeconds) : null, full = layer.opacity ?? 1;
      const mesh = new Mesh(new PlaneGeometry(pic.width, pic.height), material(planeVertex, imageFragment, uniforms, layer.blend ?? 'normal'));
      const [x, y] = to([(layer.at?.[0] ?? 0) + pic.width / 2, (layer.at?.[1] ?? 0) + pic.height / 2]);
      mesh.position.set(x, y, 0);
      const drawingAt = layer.sequence && !flowSpec ? timeline(layer.sequence, maps.length, loopSeconds, layer.id) : () => [0, 0, 0] as const;
      const positionAt = flowSpec && layer.sequence && 'moments' in layer.sequence ? glides(layer.sequence.moments, maps.length, loopSeconds, layer.id, flowSpec.along) : null;
      const update = (phase: number) => {
        uniforms.phase.value = phase;
        strengths.forEach((at, i) => { if (at) uniforms.warpC.value[i * 4 + 3] = at(phase); });
        if (events) uniforms.opacity.value = full * (1 - pulse!.amount * events(phase));
        if (positionAt) {
          const p = positionAt(phase), i = Math.min(Math.floor(p), maps.length - 2);
          uniforms.map.value = maps[i];
          uniforms.map2.value = maps[i + 1];
          uniforms.glide.value = [2 * i, 2 * i + 1, p - i, flowSpec!.blend ?? 0.1];
        } else if (maps.length > 1) { const [a, b, k] = drawingAt(phase); uniforms.map.value = maps[a]; uniforms.map2.value = maps[b]; uniforms.fade.value = k; }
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
      const instance = item.type === 'bulbs' ? bulbs(item, to) : item.type === 'beam' ? beam(item, to) : item.type === 'frost' ? frost(item, to, scale) : item.type === 'drift' ? drift(item, to, loopSeconds) : item.type === 'splashes' ? splashes(item, to, loopSeconds) : item.type === 'vapor' ? vapor(item, to, item.gust ? momentsOf(item.gust.moments, 1, loopSeconds) : undefined) : fail(`Unknown effect ${item.type}`);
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
    layers: plate.layers.map((l, i) => ({ id: l.id, z: i })), placements: [], fx: [], sound: plate.sound,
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
/** A warp's strength at a phase of the loop, for a warp that moves now and then: 0 at rest, up to 1 in a moment. */
function momentsOf(moments: Moments, cycles: number, loopSeconds: number): (phase: number) => number {
  const { gap, seconds, seed, start = 0, strength = 0.6, attack = 0.5 } = moments;
  if (!(attack > 0 && attack < 1)) fail(`moments.attack must be between 0 and 1, got ${attack}`);
  // one motion out and back: out over `attack` of it, back over the rest, eased at both ends
  const shape = (u: number) => (u < attack ? 0.5 - 0.5 * Math.cos((Math.PI * u) / attack) : 0.5 + 0.5 * Math.cos((Math.PI * (u - attack)) / (1 - attack)));
  const r = rng(seed), list: [from: number, to: number, strength: number][] = [];
  if (moments.at) for (const t of moments.at) {
    const length = between(r, seconds[0], seconds[1]);
    if (t + length > loopSeconds - 0.05) fail(`a moment at ${t} s does not end before the loop does`);
    list.push([t, t + length, between(r, strength, 1)]);
  }
  else for (let t = start + between(r, gap[0], gap[1]); ; ) {
    const length = between(r, seconds[0], seconds[1]);
    if (t + length > loopSeconds - 0.05) break;
    list.push([t, t + length, between(r, strength, 1)]);
    t += length + between(r, gap[0], gap[1]);
  }
  return (phase) => {
    const s = phase * loopSeconds;
    for (const [a, b, k] of list) if (s >= a && s < b) { const u = (cycles * (s - a)) / (b - a); return k * shape(u - Math.floor(u)); }
    return 0;
  };
}

/**
 * Which drawings of a sequence show at a phase of the loop: [drawing, next drawing, how far it has dissolved into the next].
 * The whole loop is laid out once as segments [from, to, drawing] in seconds; with `fade`, the last `fade` seconds of each
 * segment dissolve into the next one (the last into the first, so the loop closes).
 */
function timeline(sequence: Sequence, drawings: number, loopSeconds: number, id: string): (phase: number) => readonly [number, number, number] {
  const valid = (d: number) => { if (!Number.isInteger(d) || d < 0 || d >= drawings) fail(`${id}: drawing ${d} does not exist, there are ${drawings}`); };
  const segments: [from: number, to: number, drawing: number][] = [];
  if ('cycles' in sequence) {
    const steps = sequence.cycles * drawings, step = loopSeconds / steps;
    for (let i = 0; i < steps; i++) segments.push([i * step, (i + 1) * step, i % drawings]);
  } else {
    const { gap, play, seed, start = 0, at } = sequence.moments;
    for (const run of play) for (const [d] of run) valid(d);
    // the moments: [from, to, drawing]
    const r = rng(seed), shown: [number, number, number][] = [];
    const place = (t: number, run: [number, number][]) => { for (const [d, sec] of run) { shown.push([t, t + sec, d]); t += sec; } };
    const length = (run: [number, number][]) => run.reduce((s, [, sec]) => s + sec, 0);
    if (at) for (const entry of at) {
      const [t, which] = typeof entry === 'number' ? [entry, -1] : entry;
      if (which >= play.length || (which >= 0 && !Number.isInteger(which))) fail(`${id}: there is no run ${which}, there are ${play.length}`);
      const run = which >= 0 ? play[which] : pick(r, play);
      if (t + length(run) > loopSeconds - 0.05) fail(`${id}: a moment at ${t} s does not end before the loop does`);
      place(t, run);
    }
    else for (let t = start + between(r, gap[0], gap[1]); ; t += between(r, gap[0], gap[1])) {
      const run = pick(r, play);
      if (t + length(run) > loopSeconds - 0.05) break;
      place(t, run);
      t += length(run);
    }
    shown.sort((a, b) => a[0] - b[0]);
    // between moments: the rest drawings on a grid of whole cycles, or drawing 0
    const rest = sequence.rest, slot = rest ? loopSeconds / (rest.cycles * rest.drawings.length) : 0;
    rest?.drawings.forEach(valid);
    const fill = (from: number, to: number) => {
      if (to - from < 1e-6) return;
      if (!rest) { segments.push([from, to, 0]); return; }
      for (let j = Math.floor(from / slot); j * slot < to - 1e-6; j++) segments.push([Math.max(from, j * slot), Math.min(to, (j + 1) * slot), rest.drawings[j % rest.drawings.length]]);
    };
    let t = 0;
    for (const s of shown) { fill(t, s[0]); segments.push(s); t = s[1]; }
    fill(t, loopSeconds);
  }
  // one segment per drawing held: neighbours showing the same drawing join
  const joined: typeof segments = [];
  for (const s of segments) { const last = joined[joined.length - 1]; if (last && last[2] === s[2] && Math.abs(last[1] - s[0]) < 1e-6) last[1] = s[1]; else joined.push([...s]); }
  const fade = sequence.fade ?? 0;
  return (phase) => {
    const s = phase * loopSeconds;
    let i = 0;
    while (i < joined.length - 1 && s >= joined[i][1]) i++;
    const [from, to, d] = joined[i], next = joined[(i + 1) % joined.length][2], f = Math.min(fade, (to - from) * 0.5);
    if (f <= 0 || s < to - f || next === d) return [d, d, 0] as const;
    const u = (s - (to - f)) / f;
    return [d, next, u * u * (3 - 2 * u)] as const;
  };
}

/**
 * Where a motion of keys (a sequence with `flow`) has got at a phase of the loop, 0 being the first key: at rest 0, and in each
 * moment its run of [position, seconds] plays. Points that carry on the same way are passed through at speed; the motion eases
 * only into and out of turning points, as cloth slows where it swings back. With `along` it moves evenly in how far the picture
 * moves, so a pair of drawings far apart is not crossed in a jolt.
 */
function glides(moments: Extract<Sequence, { moments: unknown }>['moments'], keys: number, loopSeconds: number, id: string, along?: number[]): (phase: number) => number {
  const { gap, play, seed, start = 0, at } = moments;
  if (along && (along.length !== keys || along.some((a, i) => i > 0 && !(a > along[i - 1])))) fail(`${id}: flow.along needs ${keys} rising numbers, one a drawing`);
  // position ↔ how far the picture has moved (drawing number itself without `along`)
  const lerp = (x: number, xs: number[], ys: number[]) => { let i = 1; while (i < xs.length - 1 && x > xs[i]) i++; return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]); };
  const steps = Array.from({ length: keys }, (_, i) => i);
  const moved = (p: number) => (along ? lerp(p, steps, along) : p), position = (m: number) => (along ? lerp(m, along, steps) : m);
  for (const run of play) for (const [p] of run) if (!(p >= 0 && p <= keys - 1)) fail(`${id}: position ${p} is outside the keys, 0 to ${keys - 1}`);
  // each swing: the points it passes, [seconds, position], from one turning point to the next
  const r = rng(seed), swings: [number, number][][] = [];
  const length = (run: [number, number][]) => run.reduce((s, [, sec]) => s + sec, 0);
  const place = (t: number, run: [number, number][]) => {
    if (t + length(run) > loopSeconds - 0.05) fail(`${id}: a moment at ${t} s does not end before the loop does`);
    let swing: [number, number][] = [[t, 0]];
    for (const [to, sec] of run) {
      const [, from] = swing[swing.length - 1];
      const way = Math.sign(swing.length > 1 ? from - swing[swing.length - 2][1] : 0);
      if (way && Math.sign(to - from) !== way) { swings.push(swing); swing = [swing[swing.length - 1]]; }
      t += sec;
      swing.push([t, to]);
    }
    swings.push(swing);
    if (swing[swing.length - 1][1] !== 0) fail(`${id}: a run must end at 0, at rest`);
  };
  if (at) for (const entry of at) {
    const [t, which] = typeof entry === 'number' ? [entry, -1] : entry;
    if (which >= play.length) fail(`${id}: there is no run ${which}, there are ${play.length}`);
    place(t, which >= 0 ? play[which] : pick(r, play));
  }
  else for (let t = start + between(r, gap[0], gap[1]); ; t += between(r, gap[0], gap[1])) {
    const run = pick(r, play);
    if (t + length(run) > loopSeconds - 0.05) break;
    place(t, run);
    t += length(run);
  }
  swings.sort((x, y) => x[0][0] - y[0][0]);
  for (let i = 1; i < swings.length; i++) if (swings[i][0][0] < swings[i - 1][swings[i - 1].length - 1][0] - 1e-6) fail(`${id}: moments overlap at ${swings[i][0][0].toFixed(2)} s`);
  return (phase) => {
    const s = phase * loopSeconds;
    for (const swing of swings) {
      const t0 = swing[0][0], t1 = swing[swing.length - 1][0];
      if (s < t0 || s >= t1) continue;
      // eased time through the swing, then straight between the points it passes
      const u = (s - t0) / (t1 - t0), e = t0 + (t1 - t0) * u * u * (3 - 2 * u);
      for (let i = 1; i < swing.length; i++) if (e <= swing[i][0]) {
        const [ta, pa] = swing[i - 1], [tb, pb] = swing[i];
        return position(moved(pa) + ((moved(pb) - moved(pa)) * (e - ta)) / (tb - ta));
      }
      return swing[swing.length - 1][1];
    }
    return 0;
  };
}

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
