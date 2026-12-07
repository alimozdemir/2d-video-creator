import { Color, Group, Matrix4, Mesh, OrthographicCamera, PlaneGeometry, Scene, Vector3, WebGLRenderer, WebGLRenderTarget, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, type ShaderMaterial } from 'three';
import { createFx, type FxInstance } from '../fx/index.ts';
import { tileNoise } from '../fx/shared.ts';
import type { StyleTokens } from '../styles/schema.ts';
import { loadTokens, renderAsset, sliceAsset } from './assets.ts';
import { keepDrawn, paintSlices, type OnPaint } from './paint.ts';
import { reachPose } from './arm.ts';
import { createFinish, grainFrame } from './finish.ts';
import { filters } from '../styles/filters/index.ts';
import { createFigure } from './figure-draw.ts';
import { createPaintedFigure } from './skater-paint.ts';
import { animalNames, animalParts, animateAnimals, readAnimal } from './animals.ts';
import { rollOn, vehicleParts } from './vehicle.ts';
import { createTie } from './ties.ts';
import { bodyDrop, legPose, type LegShape, type Vec } from './gait.ts';
import { material, roleColor, planeVertex, shadowFragment } from './materials.ts';
import { applyMotion, wave, type Pose } from './motion.ts';
import type { Motion, Placement, SceneConfig } from './types.ts';


const spriteFragment = `
  uniform sampler2D map; uniform float brightness; uniform float opacity; uniform vec3 tint; uniform float tintAmount; uniform vec3 twinkle; uniform float strength; varying vec2 vUv; varying vec2 vPos;
  ${tileNoise}
  void main() {
    vec4 c = texture2D(map, vUv);
    vec3 rgb = mix(c.rgb, tint * c.a, tintAmount);
    float glow = brightness;
    if (twinkle.x > 0.0) glow *= 1.0 - twinkle.x * (0.5 + 0.5 * sin(6.2832 * (twinkle.z + 4.0 * tileNoise(vPos / twinkle.y + 64.0, vec2(128.0)))));
    // halos fade as a whole; solid things only get darker, they never turn see-through
    float solid = smoothstep(0.6, 0.95, c.a);
    vec4 halo = vec4(rgb, c.a) * min(glow, 1.2), body = vec4(rgb * mix(1.0, glow, 0.5), c.a);
    vec4 lit = mix(halo, body, solid);
    gl_FragColor = vec4(min(lit.rgb, vec3(min(lit.a, 1.0))) * strength, min(lit.a, 1.0)) * opacity;
  }`;

/** Extra joint matrices that belong to a whole limb, refreshed before each frame. */
type Limb = (phase: number, loop: number) => void;
interface RigNode { extra: Matrix4 | null; group: Group; offset: Vector3; hinge: number[] | null; motions: Motion[]; materials: ShaderMaterial[] }

export interface LoadedScene {
  config: SceneConfig;
  /** Draws the scene at `t` seconds. The picture depends on `t` alone. */
  renderFrame(t: number): void;
  setLayerVisible(id: string, visible: boolean): void;
  /** Inspection only: hides every effect of a type, e.g. snow while looking for jumps. */
  setFxVisible(type: string, visible: boolean): void;
  /** Inspection only: shows the picture without the filter's film or print finish. */
  setFinishVisible(visible: boolean): void;
  /** Inspection only: look at a point (world cm) with magnification. The next renderFrame uses it. */
  setView(x: number, y: number, zoom: number): void;
  dispose(): void;
}

export async function loadScene(canvas: HTMLCanvasElement, source: SceneConfig, { pixelRatio = 1, detail = 1, onPaint }: { pixelRatio?: number; detail?: number; onPaint?: OnPaint } = {}): Promise<LoadedScene> {
  // a round trip through JSON keeps scene configs honest: plain data only
  const config: SceneConfig = JSON.parse(JSON.stringify(source));
  const tokens = await loadTokens(config.style, config.theme, config.filter, config.people);
  // painted art is made from the drawing in plain colors, so one painting serves every filter
  let plain: Promise<StyleTokens> | undefined;
  const plainTokens = () => (plain ??= loadTokens(config.style, config.theme, undefined, config.people));
  const { width, height } = config.size;
  const viewW = config.camera.width, viewH = (viewW * height) / width;
  checkConfig(config);
  const depth = config.camera.depth ?? 500;

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, stencil: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = LinearSRGBColorSpace; // values are already sRGB, pass them through
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);
  // filters with a film or print finish draw into a picture first
  const finish = filters[config.filter ?? 'none'].finish, pass = finish ? createFinish(finish) : null;
  const picture = pass ? new WebGLRenderTarget(canvas.width, canvas.height, { samples: 4, stencilBuffer: true, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter }) : null;
  let finished = true;
  const bg = roleColor(tokens, 'color.skyTop');
  renderer.setClearColor(new Color().setRGB(bg.x, bg.y, bg.z, LinearSRGBColorSpace), 1);
  // x is centered, y runs from 0 at the bottom of the frame
  const camera = new OrthographicCamera(-viewW / 2, viewW / 2, viewH, 0, -10, 10);
  const scene = new Scene();

  const layers = new Map(config.layers.map((l) => [l.id, { group: new Group(), shift: depth / (depth - l.z) }]));
  for (const { group } of layers.values()) scene.add(group);
  const layerOf = (id: string) => layers.get(id) ?? fail(`Unknown layer "${id}"`);

  const nodes: RigNode[] = [];
  const travelers: { object: Group; p: Placement }[] = [];
  const limbs: Limb[] = [];
  const ties: (() => void)[] = [];
  const effects: FxInstance[] = [];
  const effectOf = new Map<unknown, FxInstance>();
  const pixelsPerUnit = (width * pixelRatio * 2 * detail) / viewW; // twice the output size, for smooth slow motion

  // one paint order for pictures and effects together
  const items = [...config.placements.map((item) => ({ item, fx: false as const })), ...config.fx.map((item) => ({ item, fx: true as const }))]
    .map((entry, i) => ({ ...entry, layer: config.layers.findIndex((l) => l.id === entry.item.layer), z: entry.item.z ?? (entry.fx ? 1000 : 0), i }))
    .sort((a, b) => a.layer - b.layer || a.z - b.z || a.i - b.i);
  let order = 0;
  const build = await Promise.all(items.map((entry) => entry.fx ? null : place(entry.item as Placement, config, tokens, pixelsPerUnit, plainTokens, onPaint)));
  items.forEach((entry, i) => {
    const { group } = layerOf(entry.item.layer);
    if (entry.fx) {
      const fx = createFx(entry.item, tokens);
      // meshes only: on a group, renderOrder would lift it above the whole scene
      fx.object.traverse((o) => { if (o instanceof Mesh) { o.renderOrder = order++; o.frustumCulled = false; } });
      group.add(fx.object);
      effects.push(fx);
      effectOf.set(entry.item, fx);
    } else {
      const placed = build[i]!;
      for (const mesh of placed.meshes) mesh.renderOrder = order++;
      group.add(placed.object);
      nodes.push(...placed.nodes);
      limbs.push(...placed.limbs);
      ties.push(...placed.ties);
      if (entry.item.travel) travelers.push({ object: placed.object, p: entry.item });
    }
  });

  // figures slot into their layer by the height they stand on, so they pass behind and in front of things
  const rink = config.rink, figures = (rink ? config.figures ?? [] : []).map((f, i) => (tokens.people === 'painted' ? createPaintedFigure : createFigure)(f, rink!, tokens, config.loopSeconds, i));
  const slots: { z: number; order: number }[] = [];
  let iceOrder = 0;
  if (rink) {
    const { group } = layerOf(rink.layer);
    for (const f of figures) group.add(f.object);
    let n = 0;
    items.forEach((entry, i) => {
      // paint order counts meshes, so walk through them again
      const meshes: Mesh[] = [];
      if (entry.fx) effectOf.get(entry.item)!.object.traverse((o) => { if (o instanceof Mesh) meshes.push(o); }); else meshes.push(...build[i]!.meshes);
      n += meshes.length;
      if (entry.item.layer !== rink.layer) { if (!slots.length) iceOrder = n - 1; return; }
      if (entry.z <= ICE_Z) iceOrder = n - 1;
      slots.push({ z: entry.z, order: n - 1 });
    });
  }

  function renderFrame(t: number): void {
    const loop = config.loopSeconds;
    const phase = (((t % loop) + loop) % loop) / loop;
    const { drift } = config.camera;
    const cx = drift.x * wave(phase, drift.cyclesX), cy = drift.y * wave(phase, drift.cyclesY, 0.25);
    for (const { group, shift } of layers.values()) group.position.set(-cx * shift, -cy * shift, 0);
    for (const { object, p: { x, y, travel } } of travelers) {
      const u = phase * travel!.cycles + travel!.offset;
      object.position.set(x + travel!.distance * (u - Math.floor(u)), y, 0);
    }
    for (const limb of limbs) limb(phase, loop);
    for (const node of nodes) {
      const pose: Pose = { matrix: new Matrix4().makeTranslation(node.offset), brightness: 1, opacity: 1, twinkle: [0, 1, 0] };
      if (node.extra) pose.matrix.multiply(node.extra);
      for (const motion of node.motions) applyMotion(motion, phase, loop, node.hinge, pose);
      node.group.matrix.copy(pose.matrix);
      for (const m of node.materials) { m.uniforms.brightness.value = pose.brightness; m.uniforms.opacity.value = pose.opacity; m.uniforms.twinkle.value = pose.twinkle; }
    }
    for (const update of ties) update();
    for (const f of figures) {
      const y = f.update(phase);
      if (y === null) continue;
      let order = iceOrder;
      for (const slot of slots) if (slot.z <= -y) order = Math.max(order, slot.order);
      f.setOrder(order + 0.2 + 0.7 * (1 - y / viewH), iceOrder + 0.2);
    }
    for (const fx of effects) fx.update(phase);
    renderer.setRenderTarget(finished ? picture : null);
    renderer.render(scene, camera);
    if (!pass || !picture || !finished) return;
    renderer.setRenderTarget(null);
    pass.draw(renderer, picture.texture, canvas.width, canvas.height, canvas.height / 1080, grainFrame(finish!, phase, loop));
  }

  return {
    config,
    renderFrame,
    setFxVisible(type, visible) { config.fx.forEach((fx) => { if (fx.type === type) effectOf.get(fx)!.object.visible = visible; }); },
    setFinishVisible(visible) { finished = visible; },
    setView(x, y, zoom) {
      const w = viewW / zoom, h = viewH / zoom;
      const cx = Math.min(viewW / 2 - w / 2, Math.max(w / 2 - viewW / 2, x)), cy = Math.min(viewH - h / 2, Math.max(h / 2, y));
      Object.assign(camera, { left: cx - w / 2, right: cx + w / 2, top: cy + h / 2, bottom: cy - h / 2 });
      camera.updateProjectionMatrix();
    },
    setLayerVisible(id, visible) { layerOf(id).group.visible = visible; },
    dispose() {
      scene.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as ShaderMaterial[]) { m.uniforms.map?.value.dispose(); m.dispose(); } } });
      pass?.dispose();
      picture?.dispose();
      renderer.dispose();
    },
  };
}

async function place(p: Placement, config: SceneConfig, tokens: StyleTokens, pixelsPerUnit: number, plainTokens: () => Promise<StyleTokens>, onPaint?: OnPaint) {
  const motions = p.motions ?? [], scale = p.scale ?? 1;
  const art = await renderAsset(config.style, p.asset, p.params, tokens);
  const paws = p.travel?.paws, lively = paws || motions.some((m) => m.kind === 'stand');
  const { parts, slices } = await sliceAsset(art, new Set([...(lively ? animalParts(art) : []), ...(paws ? vehicleParts(art) : []), ...motions.flatMap((m) => m.kind === 'reach' ? limbParts(m.part) : [m.part]), ...(p.travel?.gait ? GAIT_PARTS.concat(art.includes('data-rig="skirt"') ? 'skirt' : []) : []), ...keepDrawn(config, p.asset, art)]), pixelsPerUnit * scale, p)
    .catch((e: Error) => fail(`${p.asset}: ${e.message}`));
  if (config.art && config.art !== 'drawn') {
    await paintSlices({ art: config.art, asset: p.asset, params: p.params ?? {}, theme: config.theme ?? 'pastel', hide: p.hide }, art, async () => renderAsset(config.style, p.asset, p.params, await plainTokens()), slices, onPaint);
  }
  const object = new Group();
  object.position.set(p.x, p.y, 0);
  object.scale.set(p.flip ? -scale : scale, scale, 1);

  // the shadow stays on the ground, everything else may bob
  const body = new Group();
  object.add(body);
  // animals rise and fall with their own steps, not with the person beside them
  const own = new Group(), beasts = animalNames(art);
  object.add(own);
  const nodes = new Map<string, RigNode>();
  const used = new Set(slices.map((s) => s.part));
  const nodeFor = (name: string): RigNode => {
    const known = nodes.get(name);
    if (known) return known;
    const info = parts.find((q) => q.name === name) ?? fail(`${p.asset}: no part "${name}"`);
    const parent = info.parent && parts.some((q) => q.name === info.parent) ? { node: nodeFor(info.parent), pivot: parts.find((q) => q.name === info.parent)!.pivot } : null;
    const group = new Group();
    group.matrixAutoUpdate = false;
    const node: RigNode = { extra: null, group, offset: new Vector3(info.pivot[0] - (parent?.pivot[0] ?? 0), info.pivot[1] - (parent?.pivot[1] ?? 0), 0), hinge: info.hinge, motions: motions.filter((m) => m.part === name), materials: [] };
    (parent?.node.group ?? (beasts.includes(name.split('-')[0]) ? own : body)).add(group);
    nodes.set(name, node);
    return node;
  };
  for (const name of used) if (name) nodeFor(name);

  const tint = roleColor(tokens, p.tint?.color ?? 'color.ink');
  const ties: (() => void)[] = [];
  const meshes = slices.map((s) => {
    if (s.tie) {
      const rest = s.tie.via.map((name): Vec => (parts.find((q) => q.name === name) ?? fail(`${p.asset}: no part "${name}"`)).pivot);
      const made = createTie(s.tie, object, s.tie.via.map((name) => nodeFor(name).group), rest, { ink: roleColor(tokens, 'color.ink'), outlined: tokens.stroke.outline > 0, tint, tintAmount: p.tint?.amount ?? 0 });
      ties.push(made.update);
      return made.mesh;
    }
    const node = s.part ? nodeFor(s.part) : null;
    const pivot = s.part ? parts.find((q) => q.name === s.part)!.pivot : [0, 0];
    const mat = material(planeVertex, spriteFragment, { map: { value: s.texture }, brightness: { value: 1 }, opacity: { value: 1 }, tint: { value: tint }, tintAmount: { value: p.tint?.amount ?? 0 }, twinkle: { value: [0, 1, 0] }, strength: { value: p.strength ?? 1 } }, p.blend);
    const mesh = new Mesh(new PlaneGeometry(s.width, s.height), mat);
    mesh.position.set(s.x - pivot[0], s.y - pivot[1], 0);
    (node?.group ?? body).add(mesh);
    node?.materials.push(mat);
    return mesh;
  });
  const limbs: Limb[] = [];
  const pivot = (name: string): Vec => (parts.find((q) => q.name === name) ?? fail(`${p.asset}: no part "${name}"`)).pivot;
  for (const arm of ['armL', 'armR'] as const) {
    // a goal can be an empty part of the drawing, such as `sipWrist`, so it fits every kind of figure
    const spot = (q: Vec | string): Vec => (typeof q === 'string' ? pivot(q) : q), reaches = motions.filter((m) => m.kind === 'reach').filter((m) => m.part === arm).map((m) => ({ ...m, elbow: spot(m.elbow), wrist: spot(m.wrist) }));
    if (!reaches.length) continue;
    const names = limbParts(arm), [s, e, w] = names.map(pivot), joints = names.map(nodeFor);
    limbs.push((phase, loop) => {
      let pose: ReturnType<typeof reachPose> = null;
      for (const reach of reaches) pose ??= reachPose(reach, phase, loop, s, e, w);
      joints.forEach((n, i) => { n.extra = pose?.[i] ?? null; });
    });
  }
  const has = (name: string) => parts.some((q) => q.name === name), turnPart = (name: string, matrix: Matrix4) => { nodeFor(name).extra = matrix; };
  if (lively) {
    const animals = beasts.map((name) => readAnimal(name, pivot));
    limbs.push(...animateAnimals(animals, p, scale, has, turnPart));
    if (paws) limbs.push(...rollOn(animals, p, scale, has, pivot, turnPart));
  }
  const gait = p.travel?.gait;
  if (gait) {
    const stride = Math.abs(p.travel!.distance) * p.travel!.cycles / gait.cycles / scale;
    const legs = (['R', 'L'] as const).map((n, i) => ({ shift: i / 2, shape: { hip: pivot(`leg${n}`), knee: pivot(`shin${n}`), ankle: pivot(`foot${n}`) } as LegShape, nodes: [`leg${n}`, `shin${n}`, `foot${n}`].map(nodeFor) }));
    for (let i = 0; i < 200; i++) if (legPose(i / 200, stride, legs[0].shape).stretch > 0.999) fail(`${p.asset}: a stride of ${stride.toFixed(0)} cm is too long for these legs, raise gait.cycles`);
    const skirt = parts.some((q) => q.name === 'skirt'), { hip, ankle } = legs[0].shape;
    const set = (name: string, angle: number) => { const n = nodeFor(name); n.extra = (n.extra ?? new Matrix4()).makeRotationZ(angle); };
    limbs.push((phase) => {
      const u = phase * gait.cycles;
      body.position.y = bodyDrop(u, hip[1] - ankle[1]);
      for (const leg of legs) {
        const pose = legPose(u + leg.shift, stride, leg.shape);
        [pose.leg, pose.shin, pose.foot].forEach((a, i) => { leg.nodes[i].extra = (leg.nodes[i].extra ?? new Matrix4()).makeRotationZ(a); });
      }
      // each arm swings against the leg on its side, the elbow follows a little late
      for (const [n, side] of [['R', -1], ['L', 1]] as const) {
        const swing = (gait.armDegrees * Math.PI / 180) * (gait.calm === `arm${n}` ? 0.18 : 1), a = side * swing * Math.cos(Math.PI * 2 * u), b = swing * (0.35 + 0.35 * side * Math.cos(Math.PI * 2 * (u - 0.06)));
        set(`arm${n}`, a);
        set(`fore${n}`, b);
        set(`hand${n}`, gait.level?.includes(`hand${n}`) ? -(a + b) + 0.04 * Math.sin(Math.PI * 2 * u) : 0);
      }
      const lean = 0.012 * Math.sin(Math.PI * 4 * u);
      set('torso', lean - 0.02);
      // a long skirt is pushed ahead by each knee and swings back
      if (skirt) set('skirt', 0.045 * Math.sin(Math.PI * 4 * (u - 0.08)));
      set('head', 0.02 - lean);
    });
  }
  for (const [x, half] of [...(p.shadow ? [[0, p.shadow]] : []), ...(p.shadows ?? [])]) {
    const shadow = new Mesh(new PlaneGeometry(half * 2, half * 0.24), material(planeVertex, shadowFragment, { color: { value: roleColor(tokens, 'color.ink') }, opacity: { value: 0.4 } }));
    shadow.position.x = x;
    object.add(shadow);
    meshes.unshift(shadow);
  }
  return { object, meshes, limbs, ties, nodes: [...nodes.values()] };
}

/** Things in the rink's layer at or below this z lie flat under the figures' shadows and reflections. */
const ICE_Z = -5000;
const limbParts = (arm: 'armL' | 'armR') => [arm, `fore${arm[3]}`, `hand${arm[3]}`];
const GAIT_PARTS = ['R', 'L'].flatMap((n) => ['leg', 'shin', 'foot', 'arm', 'fore', 'hand'].map((q) => q + n)).concat('torso', 'head');

/** Anything that repeats must repeat a whole number of times per loop, and nothing may jump in view. */
function checkConfig(config: SceneConfig): void {
  const check = (value: unknown, path: string): void => {
    if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) {
      if (/^cycles|^speed$/.test(k) && !Number.isInteger(v)) fail(`${path}.${k} must be a whole number, got ${v}`);
      check(v, `${path}.${k}`);
    }
  };
  check({ camera: config.camera, fx: config.fx, motions: config.placements.map((p) => p.motions), travel: config.placements.map((p) => p.travel) }, config.name);
  const edge = config.camera.width / 2 + config.camera.drift.x * 1.5 + 100;
  for (const p of config.placements) if (p.travel && (Math.abs(p.x) < edge || Math.abs(p.x + p.travel.distance) < edge || Math.sign(p.x) === Math.sign(p.x + p.travel.distance))) fail(`${p.asset}: travel must start and end on opposite sides, at least ${Math.round(edge)} cm from the center`);
  for (const p of config.placements) for (const m of p.motions ?? []) if ('at' in m && (m.duration ?? 0) >= config.loopSeconds) fail(`${p.asset}: ${m.kind} is longer than the loop`);
}

function fail(message: string): never {
  throw new Error(message);
}
