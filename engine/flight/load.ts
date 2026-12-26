/** A flight round a train through a land with depth, behind the same interface as every other scene. The picture depends on `t` alone. */
import { BufferAttribute, BufferGeometry, Color, CustomBlending, DataTexture, DepthTexture, DoubleSide, DynamicDrawUsage, FloatType, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Matrix4, Mesh, NearestFilter, NoBlending, OneFactor, OneMinusSrcAlphaFactor, Camera as ThreeCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, UnsignedIntType, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget, type IUniform, type Object3D } from 'three';
import { doorAt } from '../journey/door.ts';
import { journeyShell, weather, type LoadedJourney } from '../journey/load.ts';
import { writeSigns } from '../journey/signs.ts';
import { clamp, hash, mix, smooth, timeline } from '../journey/timeline.ts';
import type { JourneyScene, Rgb } from '../journey/types.ts';
import { drawAtlas, PAGE } from '../outside/atlas.ts';
import type { OutsideOptions } from '../outside/load.ts';
import { createPeople } from '../outside/people.ts';
import { createTrain } from '../outside/train.ts';
import { BACK, EDGE, HIGH, type Item } from '../outside/world.ts';
import type { SceneConfig } from '../types.ts';
import { bend, cameraOf, NODE, NOSE, type Camera, type V3 } from './path.ts';
import { createForest } from './fine/forest.ts';
import type { Bodies } from './fine/houses.ts';
import { createRelief } from './fine/relief.ts';
import { fineGround } from './fine/ground.ts';
import { createSnow } from './fine/snow.ts';
import type { Make } from './fine/solid.ts';
import { createTown } from './fine/town.ts';
import * as code from './shaders.ts';
import { createCards } from './cards.ts';
import { createLife } from './life.ts';
import { createStories } from './stories.ts';
import { card, createBody, type Card } from './train.ts';
import { createLand, FAR, FLOOR, KIND, NEAR, NEAR_FINE, PER, TILE, WIDE } from './world.ts';

const W = 1920, H = 1080, NEAREST = 0.7, FARTHEST = 40000, NODES = 3072, SHINE = 1024, STRIDE = 128;
/** Half the time the shutter is open, s. */
const OPEN = 1 / 120;
const lerp3 = (a: Rgb, b: Rgb, k: number): Rgb => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

export async function loadFlight(canvas: HTMLCanvasElement, source: JourneyScene, { pixelRatio = 1, url, kits, painted = () => undefined }: OutsideOptions): Promise<LoadedJourney> {
  const j: JourneyScene = JSON.parse(JSON.stringify(source)), line = timeline(j), way = bend(j, line), flight = cameraOf(j, line, way);
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = LinearSRGBColorSpace; renderer.setPixelRatio(pixelRatio); renderer.setSize(j.size.width, j.size.height, false); renderer.setClearColor(new Color(0, 0, 0), 1); renderer.autoClear = false;
  let signs!: ReturnType<typeof writeSigns>;
  const { atlas, map } = await drawAtlas(kits, url, painted, 1, renderer.capabilities.getMaxAnisotropy(), (layer) => { signs = writeSigns(j, line, layer); return [signs.page]; });
  const lists = await Promise.all(kits.map(async (k) => (await fetch(k)).json())), solids = Object.assign({}, ...lists.map((k) => k['~solids'] ?? {})), bodies: Bodies = Object.assign({}, ...lists.map((k) => k['~bodies'] ?? {}));
  const land = createLand(j, line, atlas, solids, flight.track, new Set(Object.keys(bodies)), bodies), people = createPeople(j, line, atlas), train = createTrain(j, line, atlas);

  // ---- what the shaders share
  const v3 = () => ({ value: new Vector3() }), num = (value = 0) => ({ value }), wide = W * pixelRatio, high = H * pixelRatio, pixels = { value: new Vector2(wide, high) };
  const curveData = new Float32Array(NODES * 2 * 4), curve = new DataTexture(curveData, NODES, 2, RGBAFormat, FloatType), shine = new Uint8Array(SHINE * 4), shineMap = new DataTexture(shine, SHINE, 1, RGBAFormat, UnsignedByteType);
  shineMap.magFilter = LinearFilter; shineMap.minFilter = LinearMipmapLinearFilter; shineMap.generateMipmaps = true;
  const share = {
    curve: { value: curve }, mine: v3(), into: num(), lineX: num(), viewProjection: { value: new Matrix4() }, low: v3(), high: v3(), moon: v3(), moonTone: v3(), cityGlow: v3(), blush: { value: new Vector4() }, auroraTone: v3(), snow: v3(), shade: v3(), sight: num(1000), time: num(), moonlight: num(),
    train: { value: new Vector4() }, windows: { value: shineMap }, map: { value: map }, night: v3(), board: v3(), eyeRight: v3(), eyeUp: v3(), rayAhead: v3(), rayRight: v3(), rayUp: v3(), pixels,
  };
  if (atlas.sign) share.board.value.set(atlas.sign.page, atlas.sign.x / PAGE, atlas.sign.y / PAGE);
  const all: { dispose(): void }[] = [curve, shineMap, map];
  const shader = (vertexShader: string, fragmentShader: string, more: Record<string, IUniform>, how: 'solid' | 'soft' | 'cut' | 'screen', defines?: Record<string, number>) => {
    const m = new ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...share, ...more }, defines: { ...defines, ...(j.detail === 'fine' && { FINE: 1 }) }, side: DoubleSide, depthTest: how !== 'screen' || vertexShader === code.screenVertex, depthWrite: how === 'solid' || how === 'cut', transparent: how === 'soft', alphaToCoverage: how === 'cut', blending: how === 'soft' ? CustomBlending : NoBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    all.push(m); return m;
  };
  const scene = new Scene(), camera = new ThreeCamera(), add = <T extends Object3D>(m: T, order: number): T => { m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
  const screen = new BufferGeometry(); screen.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); all.push(screen);

  // ---- where it is drawn: the picture with its depth, how everything moves, the northern lights
  const target = new WebGLRenderTarget(wide, high, { type: HalfFloatType, samples: 4, magFilter: LinearFilter, minFilter: LinearFilter, generateMipmaps: false }); target.depthTexture = new DepthTexture(wide, high, UnsignedIntType); target.depthTexture.magFilter = target.depthTexture.minFilter = NearestFilter;
  const moves = new WebGLRenderTarget(wide, high, { type: HalfFloatType, depthBuffer: false, magFilter: NearestFilter, minFilter: NearestFilter }), lights = new WebGLRenderTarget(640, 360, { type: HalfFloatType, depthBuffer: false, magFilter: LinearFilter, minFilter: LinearFilter }); all.push(target, moves, lights);
  const alone = (m: ShaderMaterial) => { const s = new Scene(), q = new Mesh(screen, m); q.frustumCulled = false; s.add(q); return s; };
  const auroraU = { power: num() }, auroraScene = alone(shader(code.screenVertex, code.auroraFragment, auroraU, 'screen'));
  const moveU = { depth: { value: target.depthTexture }, back: { value: new Matrix4() }, before: { value: new Matrix4() }, after: { value: new Matrix4() }, carC: { value: Array.from({ length: 14 }, () => new Vector4()) }, carT: { value: Array.from({ length: 14 }, () => new Vector4()) }, eyeUp: num() }, moveScene = alone(shader(code.screenVertex, code.moveFragment, moveU, 'screen'));
  const small = () => { const r = new WebGLRenderTarget(480, 270, { type: HalfFloatType, depthBuffer: false, magFilter: LinearFilter, minFilter: LinearFilter }); all.push(r); return r; }, smallA = small(), smallB = small(), spreadU = { picture: { value: smallA.texture }, way: { value: new Vector2() } };
  const brightScene = alone(shader(code.screenVertex, code.brightFragment, { picture: { value: target.texture } }, 'screen')), spreadScene = alone(shader(code.screenVertex, code.spreadFragment, spreadU, 'screen'));
  const finishScene = alone(shader(code.screenVertex, code.finishFragment, { picture: { value: target.texture }, moves: { value: moves.texture }, glow: { value: smallA.texture } }, 'screen'));

  const skyU = { stars: num(1), clouds: num(), cloudLit: v3(), cloudDark: v3(), aurora: { value: lights.texture }, at: { value: new Vector4() }, moonUp: num(1) };
  const skyMesh = add(new Mesh(screen, shader(code.screenVertex, code.skyFragment, skyU, 'screen')), 4); // what is near is drawn first, so what it hides costs nothing

  const fine = j.detail === 'fine', town = fine ? createTown(shader as Make, atlas, bodies, way, land, j.camera ? 240 : 95) : undefined; const body = createBody(train, atlas, way, town); if (town) all.push(town);

  const life = j.life && createLife(j, line, atlas, way, land, people, train.long), stories = j.stories && createStories(j, line, atlas, way, train), notes = j.cards ? createCards(j, line, pixelRatio) : undefined; if (notes) all.push(notes);

  const white = fine ? await createSnow(shader, alone, url, renderer) : undefined; if (white) all.push(white);

  // ---- the valley floor: rows at fixed distances from the rails, columns at fixed places along them, finest near the camera
  const rows: number[] = [];
  for (let y = -8; y < 9; y += 0.55) if (Math.abs(y - EDGE) > 0.2 && Math.abs(y - BACK) > 0.2) rows.push(y);
  rows.push(BACK - 0.02, BACK, EDGE, EDGE + 0.02); for (let y = 9; y < FLOOR; y = Math.max(y + 1.5, y * 1.062)) rows.push(y, -y); rows.push(FLOOR + 24, -FLOOR - 24); rows.sort((a, b) => a - b);
  const steps = (list: [number, number][]) => { const out = [0]; let x = 0; for (const [d, end] of list) while (x < end) { x += d; out.push(x, -x); } return out.sort((a, b) => a - b); };
  const cols = steps([[2, 192], [4, 384], [8, 768], [16, 1536], [32, 3072], [64, 6144], [128, 12032]]), R = rows.length, C = cols.length;
  const net = (cells: Float32Array, size: number, columns: number, lines: number, name = 'cell') => { const g = new BufferGeometry(), index = new Uint32Array((columns - 1) * (lines - 1) * 6); let o = 0; for (let c = 0; c < columns - 1; c++) for (let r = 0; r < lines - 1; r++) { const i = c * lines + r; index.set([i, i + lines, i + 1, i + 1, i + lines, i + lines + 1], o); o += 6; } g.setAttribute(name, new BufferAttribute(cells, size)); g.setAttribute('position', new BufferAttribute(new Float32Array(columns * lines * 3), 3)); g.setIndex(new BufferAttribute(index, 1)); all.push(g); return g; };
  const cells = new Float32Array(C * R * 4), gaps = new Float32Array(C * R * 4);
  cols.forEach((x, c) => rows.forEach((y, r) => { cells.set([c, r, x, y], (c * R + r) * 4); gaps.set([(cols[c + 1] ?? x) - (cols[c - 1] ?? x), (rows[r + 1] ?? y) - (rows[r - 1] ?? y), 0, 0], (c * R + r) * 4); }));
  const floor = net(cells, 4, C, R); floor.setAttribute('gap', new BufferAttribute(gaps, 4));
  const ups = new Float32Array(R * C * 4), upMap = new DataTexture(ups, R, C, RGBAFormat, FloatType); all.push(upMap);
  const floorU = { ups: { value: upMap }, first: num(), second: num(), road: num(), aurora: { value: lights.texture }, ruffled: num(j.circle ? 4.6 : 0), ...town?.solids.shadow, ...white?.uniforms }, floorMesh = add(new Mesh(floor, shader(code.groundVertex, town ? fineGround : code.groundFragment, floorU, 'solid')), 1);
  const strips = new Map<number, Float32Array>();
  const strip = (X: number) => {
    let s = strips.get(X); if (s) return s; s = new Float32Array(R * 4);
    rows.forEach((Y, r) => { const w = land.water(X, Y), out = Math.abs(Y) > FLOOR + 10; s!.set([out ? -14 : land.height(X, Y, w), land.platform(X, Y) ? -1 : w.deep, w.frozen, 0], r * 4); });
    for (let r = 0; r < R; r++) s[r * 4 + 3] = s[r * 4];
    strips.set(X, s); if (strips.size > C * 3) strips.delete(strips.keys().next().value!); return s;
  };
  let centre = NaN;

  // ---- the mountains, worked out on the graphics card
  const relief = fine ? createRelief({ make: shader, way, about: (X) => land.nature(X), length: line.length, screenVertex: code.screenVertex, alone }) : undefined; if (relief) { all.push(relief); for (const p of relief.pieces) scene.add(p.mesh); }
  const far: number[] = [FLOOR - 30]; for (let y = FLOOR; y < 17000; y = y * 1.034 + 6) far.push(y);
  const farCols = steps([[32, 3072], [64, 6144], [128, 12032]]), mounts = (fine ? [] : [1, -1]).map((side) => { const a = new Float32Array(farCols.length * far.length * 2); farCols.forEach((x, c) => far.forEach((y, r) => a.set([x, y * side], (c * far.length + r) * 2))); return net(a, 2, farCols.length, far.length); });
  const mountU = { first: num() }, mountMaterial = shader(code.mountVertex, code.mountFragment, mountU, 'solid'), mountMeshes = mounts.map((g) => add(new Mesh(g, mountMaterial), 2));

  // ---- things: in tiles that stand still, and anew for every picture
  const plane = new PlaneGeometry(1, 1), stillCut = shader(code.thingVertex, code.thingFragment, {}, 'cut', { STILL: 1 }), stillSoft = shader(code.thingVertex, code.thingFragment, {}, 'soft', { STILL: 1 }), cut = shader(code.thingVertex, code.thingFragment, {}, 'cut'), soft = shader(code.thingVertex, code.thingFragment, {}, 'soft');
  const forest = relief && createForest(shader, atlas, relief, plane); if (forest) { all.push(forest); for (const m of forest.meshes) scene.add(m); }
  const batch = (data: Float32Array, dynamic = false) => { const g = new InstancedBufferGeometry(), b = new InstancedInterleavedBuffer(data, PER, 1); if (dynamic) b.setUsage(DynamicDrawUsage); g.index = plane.index; g.setAttribute('position', plane.getAttribute('position')); ['a', 'b', 'c', 'd', 'e', 'g'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(b, 4, i * 4))); g.instanceCount = data.length / PER; return { g, b }; };
  interface Tile { solid: Mesh; soft: Mesh; from: number; to: number; side: number; high: number }
  const tiles = [new Map<number, Tile>(), new Map<number, Tile>()];
  const tile = (kind: 0 | 1, k: number) => {
    const m = tiles[kind]; let v = m.get(k); if (v) return v; const { solid, soft: s } = kind ? land.far(k) : land.near(k), long = kind ? WIDE : TILE, over = kind ? land.over(k) : 0;
    v = { solid: add(new Mesh(batch(solid).g, stillCut), 0.7 + kind * 0.1), soft: add(new Mesh(batch(s).g, stillSoft), 6 + kind), from: k * long - over, to: (k + 1) * long + over, side: kind ? 2800 : 700, high: kind ? 700 : 70 }; m.set(k, v); return v;
  };
  const drop = (m: Map<number, Tile>, k: number) => { const v = m.get(k)!; for (const x of [v.solid, v.soft]) { scene.remove(x); x.geometry.dispose(); } m.delete(k); };
  const MANY = 6000, FEW = 3000, moving = batch(new Float32Array(MANY * PER), true), glowing = batch(new Float32Array(FEW * PER), true), movingMesh = add(new Mesh(moving.g, cut), 0.6), glowMesh = add(new Mesh(glowing.g, soft), 9);
  const write = (b: { g: InstancedBufferGeometry; b: InstancedInterleavedBuffer }, cards: Card[], room: number) => {
    const a = b.b.array as Float32Array, n = Math.min(cards.length, room);
    for (let i = 0; i < n; i++) { const c = cards[i], s = c.s, o = i * PER, u0 = s ? (s.x + 0.5) / PAGE : 0, u1 = s ? (s.x + s.w - 0.5) / PAGE : 1; a.set([...c.o, 0, ...c.U, c.at[0], ...c.V, c.at[1], c.flip ? u1 : u0, s ? (s.y + 0.5) / PAGE : 0, c.flip ? u0 : u1, s ? (s.y + s.h - 0.5) / PAGE : 1, ...c.tint, c.alpha ?? 1, s?.page ?? 0, c.kind, c.hold ?? (c.kind === KIND.glow || c.kind === KIND.puff ? 2 : 0), c.own ?? 0], o); }
    b.g.instanceCount = n; b.b.clearUpdateRanges(); b.b.addUpdateRange(0, n * PER); b.b.needsUpdate = true;
  };
  const FLAKES = j.flakes ?? 9000, flakes = new InstancedBufferGeometry(); { const a = new Float32Array(FLAKES * 4); for (let i = 0; i < FLAKES; i++) a.set([hash(i, 1, 971), hash(i, 2, 971), hash(i, 3, 971), (i + 0.5) / FLAKES], i * 4); flakes.index = plane.index; flakes.setAttribute('position', plane.getAttribute('position')); flakes.setAttribute('seed', new InstancedBufferAttribute(a, 4)); flakes.instanceCount = FLAKES; all.push(flakes); }
  const flakeU = { shift: v3(), was: v3(), amount: num(), big: num(j.flakes ? 1.5 : 1) }, flakeMesh = add(new Mesh(flakes, shader(code.flakeVertex, code.flakeFragment, flakeU, 'soft')), 10);

  // ---- the camera as matrices
  const look = new Vector3(W / 2, H / 2, 1), set = (u: { value: Vector3 }, c: ArrayLike<number>, k = 1) => u.value.set(c[0] * k, c[1] * k, c[2] * k);
  const matrix = (m: Matrix4, c: Camera, from: V3) => {
    const z = look.z, ox = (look.x / W) * 2 - 1, oy = 1 - (look.y / H) * 2, sx = (c.F / (W / 2)) * z, sy = (c.F / (H / 2)) * z, { right: r, above: u, ahead: a } = c, p = [from[0] - c.eye[0], from[1] - c.eye[1], from[2] - c.eye[2]], A = (FARTHEST + NEAREST) / (FARTHEST - NEAREST), B = (-2 * FARTHEST * NEAREST) / (FARTHEST - NEAREST), shift = 1 - c.row / (H / 2);
    const X = [0, 1, 2].map((i) => sx * r[i] - ox * z * a[i]), Y = [0, 1, 2].map((i) => sy * u[i] + (shift - oy) * z * a[i]), dot = (v: number[]) => v[0] * p[0] + v[1] * p[1] + v[2] * p[2], Z = a.map((v) => v * A);
    return m.set(X[0], X[1], X[2], dot(X), Y[0], Y[1], Y[2], dot(Y), Z[0], Z[1], Z[2], dot(Z) + B, a[0], a[1], a[2], dot(a));
  };
  const seen = (m: Matrix4, eye: V3, t: Tile) => {
    const out = [0, 0, 0, 0, 0], e = m.elements; let n = 0;
    for (const X of [t.from, t.to]) for (const Y of [-t.side, t.side]) { const p = way.at(X, Y); for (const up of [-16, t.high]) { const x = p[0] - eye[0], y = p[1] - eye[1], z = up - eye[2], a = e[0] * x + e[4] * y + e[8] * z + e[12], b = e[1] * x + e[5] * y + e[9] * z + e[13], w = e[3] * x + e[7] * y + e[11] * z + e[15]; if (a < -w) out[0]++; if (a > w) out[1]++; if (b < -w) out[2]++; if (b > w) out[3]++; if (w < 0) out[4]++; n++; } }
    return !out.some((k) => k === n);
  };
  /** Whether any of a stretch of land, from low to high, can be in the picture. */
  const inSight = (m: Matrix4, eye: V3) => (from: number, to: number, y0: number, y1: number, low: number, high: number) => {
    const out = [0, 0, 0, 0, 0], e = m.elements; for (const X of [from, to]) for (const Y of [y0, y1]) { const p = way.at(X, Y); for (const up of [low, high]) { const x = p[0] - eye[0], y = p[1] - eye[1], z = up - eye[2], a = e[0] * x + e[4] * y + e[8] * z + e[12], b = e[1] * x + e[5] * y + e[9] * z + e[13], w = e[3] * x + e[7] * y + e[11] * z + e[15]; if (a < -w) out[0]++; if (a > w) out[1]++; if (b < -w) out[2]++; if (b > w) out[3]++; if (w < 0) out[4]++; } }
    return !out.some((k) => k === 8);
  };
  const near = fine ? NEAR_FINE : NEAR;
  const moonAt = (t: number): V3 => {
    // seen from beside the train it stands over the towns at first; before the mountains come it has gone round to the right, and its light falls on their faces
    if (j.camera) { const h = t / 3600, a = 1.19 - 0.21 * smooth(0, 0.42, h) - 0.84 * smooth(0.36, 0.95, h) - 0.62 * smooth(0.9, 3, h), up = 0.29 + 0.10 * smooth(0.4, 1.4, h); return [Math.cos(a) * Math.cos(up), Math.sin(a) * Math.cos(up), Math.sin(up)]; }
    const a = 0.86 - 0.62 * (t / j.seconds), rise = 0.37 + 0.10 * Math.sin((Math.PI * t) / j.seconds); return [Math.cos(a) * Math.cos(rise), Math.sin(a) * Math.cos(rise), Math.sin(rise)]; };
  const known = new Int32Array(NODES).fill(-(2 ** 31)), knew = new Float32Array(NODES * 4);
  let snowing = true, drawn = 0;

  function draw(t: number) {
    const s = line.way(t), v = line.speed(t), c = flight.at(t), sees = weather(j, line, t, s), { dawn, clouds, aurora, place } = sees, front = s + NOSE;
    // ---- light
    const light: Rgb = [sees.light[0], sees.light[1] + 0.06 * aurora, sees.light[2]], open = 1 - 0.82 * smooth(0.3, 0.95, clouds);
    set(share.moon, moonAt(t)); share.moonlight.value = open * (1 - 0.75 * dawn); set(share.moonTone, j.detail === 'fine' ? [0.53, 0.60, 0.72] : [0.50, 0.58, 0.78], open * (1 - 0.8 * dawn));
    set(share.low, sees.low); set(share.high, sees.high); set(share.cityGlow, [0.24, 0.155, 0.085], sees.glow * (0.45 + 0.55 * clouds)); set(share.auroraTone, [0.03, 0.34, 0.19], aurora * open); share.blush.value.set(0.42 * dawn, 0.185 * dawn, 0.10 * dawn, -0.75);
    set(share.snow, lerp3([0.49 * light[0], 0.565 * light[1] + 0.05 * aurora, 0.79 * light[2]], [0.74, 0.80, 0.93], dawn)); set(share.shade, lerp3([0.150, 0.195 + 0.03 * aurora, 0.365], [0.38, 0.46, 0.66], dawn)); if (white) { // all snow in the picture takes its colours from the same light
      white.light(camera, c.X, share.moon.value, way.heading(c.X), share.moonlight.value, dawn, aurora * open, sees.glow * (0.45 + 0.55 * clouds), clamp(sees.snow)); const { moonOnSnow: m, skyOnSnow: q } = white.uniforms, up = (x: number) => Math.max(0, x) ** 0.4545;
      set(share.snow, m.value.map((x, i) => up(x * 0.95 + q.value[i] * 1.15)) as Rgb); set(share.shade, q.value.map((x) => up(x * (0.62 + 0.38 * share.moonlight.value))) as Rgb);
    }
    set(share.night, light); share.sight.value = sees.sight * 1.8; share.time.value = t;
    skyU.stars.value = (1 - 0.35 * sees.glow) * (1 - smooth(0.2, 0.75, dawn)); skyU.clouds.value = clouds; skyU.moonUp.value = 1 - 0.55 * dawn; set(skyU.cloudLit, lerp3([0.27, 0.305, 0.44], [0.66, 0.62, 0.72], dawn)); set(skyU.cloudDark, lerp3([0.080, 0.095, 0.170], [0.29, 0.33, 0.48], dawn));
    skyU.at.value.set(t * 0.0011, t * 0.0005 + 31, t * 0.0017 + 7, 12); auroraU.power.value = aurora * (1 - 0.8 * dawn) * 1.25;
    // ---- where the camera is, and where the land is from there
    const M = matrix(share.viewProjection.value, c, c.eye), z = look.z, ox = (look.x / W) * 2 - 1, oy = 1 - (look.y / H) * 2, kx = W / 2 / c.F, ky = H / 2 / c.F;
    set(share.eyeRight, c.right); set(share.eyeUp, c.above); set(share.rayRight, c.right, kx / z); set(share.rayUp, c.above, ky / z); share.rayAhead.value.set(...([0, 1, 2].map((i) => c.ahead[i] + c.right[i] * ox * kx + c.above[i] * (oy - (1 - c.row / (H / 2))) * ky) as V3));
    const node = Math.floor(c.X / NODE), K = Math.floor(c.X / TILE); share.mine.value.set(c.X - node * NODE, c.eye[2], K); share.into.value = c.X - K * TILE; share.lineX.value = c.X;
    for (let i = 0; i < NODES; i++) {
      const n = node + i - NODES / 2, [x, y, turn] = way.node(n), slot = ((n % NODES) + NODES) % NODES; curveData[i * 4] = x - c.eye[0]; curveData[i * 4 + 1] = y - c.eye[1]; curveData[i * 4 + 2] = turn;
      if (known[slot] !== n) { knew.set(land.about(n * NODE), slot * 4); known[slot] = n; }
      for (let q = 0; q < 4; q++) curveData[(NODES + i) * 4 + q] = knew[slot * 4 + q];
    }
    curve.needsUpdate = true;
    const middle = Math.round(c.X / STRIDE) * STRIDE; if (middle !== centre) { cols.forEach((x, i) => ups.set(strip(middle + x), i * R * 4)); upMap.needsUpdate = true; centre = middle; }
    // a little of what comes next is worked out beforehand, so playing it does not halt
    else { let n = 0; for (const x of cols) { if (n >= 7) break; if (!strips.has(middle + STRIDE + x)) { strip(middle + STRIDE + x); n++; } } }
    floorU.first.value = mountU.first.value = middle - c.X; floorU.second.value = land.second(c.X) ? 1 : 0; if (relief) { relief.follow(renderer, camera, c.X, t, moonAt); const sees = inSight(M, c.eye); relief.show(parts.mountains, c.X, sees); forest!.follow(parts.things, c.X, sees); } floorU.road.value = land.crossing(c.X) - c.X;
    const want: [number, number, 0 | 1][] = [[Math.floor((c.X - near) / TILE), Math.floor((c.X + near) / TILE), 0], [Math.floor((c.X - FAR) / WIDE), Math.floor((c.X + FAR) / WIDE), 1]];
    for (const [a, b, kind] of want) { for (let k = a; k <= b; k++) { const q = tile(kind, k), on = seen(M, c.eye, q); q.solid.visible = on && parts.things; q.soft.visible = on && parts.things; } for (const k of [...tiles[kind].keys()]) if (k < a - 1 || k > b + 2) drop(tiles[kind], k); }

    // ---- the train and the people
    train.shine(t, place, shine); shineMap.needsUpdate = true; share.train.value.set(front - c.X, train.long, 1 - 0.6 * dawn, (1 - 0.6 * dawn) * (0.35 + 0.65 * smooth(0, 6, v)));
    town?.begin(); const cards: Card[] = [], glows: Card[] = [], puffs: Card[] = [], below: Card[] = [], boxes = body.put(cards, glows, c.eye, t, s, v, place, people.door(t), light);
    const bodies: Item[] = [], lamps = land.lamps(c.X);
    people.put(bodies, t, c.X, 130, s, v, (X, Y) => {
      if (Y > 0.1) { const k = j.stories ? 0.30 + 0.70 * smooth(0.1, 0.75, train.seats(place)) : 1; return [0.86 * k, 0.70 * k, 0.54 * k]; } let r = light[0] * 0.50, g = light[1] * 0.53, b = light[2] * 0.62;
      for (const i of lamps) { if (Math.abs(i.X - X) > 26) continue; const k = 0.80 / (1 + ((i.X - X) ** 2 + (i.Y - Y) ** 2) / 30); r += i.tint[0] * k; g += i.tint[1] * k; b += i.tint[2] * k; } return [r + 0.12, g + 0.08, b + 0.04];
    });
    // the drawings know a train that is flat: what is inside it moves in between its walls
    const frame = (X: number) => { const p = way.at(X, 0), h = way.heading(X); return { c: [p[0] - c.eye[0], p[1] - c.eye[1], -c.eye[2]] as V3, T: [Math.cos(h), Math.sin(h), 0] as V3, N: [-Math.sin(h), Math.cos(h), 0] as V3 }; };
    for (const i of bodies) {
      const f = frame(i.X), Y = i.Y < EDGE ? i.Y : EDGE + (i.Y - EDGE) * 0.50; if (i.kind === 3) { const p = way.at(i.X, Y); glows.push({ o: [p[0] - c.eye[0], p[1] - c.eye[1], HIGH + 0.02 - c.eye[2]], U: [f.T[0] * i.w, f.T[1] * i.w, 0], V: [f.N[0] * i.w * 0.6, f.N[1] * i.w * 0.6, 0], at: [0.5, 0.5], kind: KIND.soft, tint: i.tint, alpha: i.alpha }); continue; }
      cards.push(card(i, f, 0, Y, i.up ?? 0, false));
    }
    const write2 = (over: ReturnType<typeof signs.name> | undefined, X: number, Y: number, up: number, tall: number) => { if (!over || Math.abs(X - c.X) > 260) return; const f = frame(X), w = (tall * over.w) / over.h; cards.push({ o: [f.c[0] + f.N[0] * Y, f.c[1] + f.N[1] * Y, f.c[2] + up], U: [f.T[0] * w, f.T[1] * w, 0], V: [0, 0, tall], at: [0.5, 0.5], s: { ...over, wide: w, high: tall }, kind: KIND.lit, tint: [1, 1, 1] }); };
    for (const b of land.boards) write2(signs.name(b.stop), b.X, b.Y - 0.02, b.up + 2.27, 0.62);
    for (const k of land.clocks) if (Math.abs(k.X - c.X) < 260) write2(signs.hands(line.clock(t)), k.X, k.Y, k.up, k.tall);
    body.whirl(puffs, c.eye, front, v, smooth(5, 20, v), [mix(0.56, 0.80, dawn) * light[0], mix(0.64, 0.86, dawn) * light[1], mix(0.86, 0.95, dawn) * light[2]].map((x) => Math.min(1, x)) as Rgb);
    life?.put(cards, below, puffs, glows, c.eye, c.X, t, light, share.snow.value.toArray() as Rgb); stories?.put(cards, glows, c.eye, c.X, t, s, place, aurora * open, land.life.filter((l) => l.greets).map((l) => l.X - 5.4));
    const away = (q: Card) => q.o[0] * c.ahead[0] + q.o[1] * c.ahead[1] + q.o[2] * c.ahead[2]; puffs.sort((p, q) => away(q) - away(p)); glows.sort((p, q) => q.kind - p.kind);
    write(moving, cards, MANY); write(glowing, [...below, ...glows.filter((g) => g.kind === KIND.soft), ...puffs, ...glows.filter((g) => g.kind !== KIND.soft)], FEW); movingMesh.visible = parts.train; glowMesh.visible = parts.train; drawn = cards.length + puffs.length;
    // ---- what is solid, and the shadows it throws
    if (town) {
      const e = M.elements, sees = (p: V3, reach: number) => { const w = e[3] * p[0] + e[7] * p[1] + e[11] * p[2] + e[15]; if (w < -reach) return false; const room = Math.max(w, 0) + reach * 3.2 * look.z; return Math.abs(e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12]) < room && Math.abs(e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13]) < room + reach * look.z * 2; };
      town.put(c, sees); town.solids.send(parts.things); for (const f of town.fresh()) scene.add(f.mesh);
      const down = Math.min(130, c.ahead[2] < -0.02 ? -c.eye[2] / c.ahead[2] : 130), middle: V3 = [c.ahead[0] * down, c.ahead[1] * down, -c.eye[2]]; town.light(c, middle, 1 - 0.6 * dawn);
      if (share.moonlight.value > 0.02) town.shade(renderer, scene, camera, share.viewProjection, share.moon.value.toArray() as V3, middle, c.eye);
    }
    // ---- snow in the air
    const BOX = 46, p0 = flight.at(Math.max(0, t - 0.016)), wrap = (e: V3, base: number[]) => e.map((x, i) => x - base[i]) as V3, base = c.eye.map((x) => Math.floor(x / BOX) * BOX), air = snowing ? clamp(sees.snow * 1.15) : 0; flakeMesh.visible = air > 0.01; flakeU.amount.value = air; set(flakeU.shift, wrap(c.eye, base)); set(flakeU.was, wrap(p0.eye, base));
    // ---- how everything moves
    const a = Math.max(0, t - OPEN), b = Math.min(j.seconds, t + OPEN); matrix(moveU.before.value, flight.at(a), c.eye); matrix(moveU.after.value, flight.at(b), c.eye); moveU.back.value.copy(M).invert(); moveU.eyeUp.value = c.eye[2];
    moveU.carC.value.forEach((q, i) => { const x = boxes[i]; if (!x) { q.set(0, 0, 0, 0); return; } q.set(x.c[0], x.c[1], 0, x.half); moveU.carT.value[i].set(x.T[0], x.T[1], 0, x.speed * OPEN); });
  }

  const parts = { sky: true, land: true, mountains: true, things: true, train: true, ...(notes && { cards: true }) } as Record<'sky' | 'land' | 'mountains' | 'things' | 'train', boolean> & { cards?: boolean }, config = journeyShell(j);
  config.layers = Object.keys(parts).map((id, i) => ({ id, z: i } as SceneConfig['layers'][number]));
  return {
    config, line,
    renderFrame(t) {
      renderer.info.autoReset = false; renderer.info.reset(); draw(clamp(t, 0, j.seconds));
      if (auroraU.power.value > 0.01) { renderer.setRenderTarget(lights); renderer.render(auroraScene, camera); } else { renderer.setRenderTarget(lights); renderer.clear(); }
      renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(moves); renderer.render(moveScene, camera);
      renderer.setRenderTarget(smallA); renderer.render(brightScene, camera); spreadU.picture.value = smallA.texture; spreadU.way.value.set(1 / 480, 0); renderer.setRenderTarget(smallB); renderer.render(spreadScene, camera); spreadU.picture.value = smallB.texture; spreadU.way.value.set(0, 1 / 270); renderer.setRenderTarget(smallA); renderer.render(spreadScene, camera);
      renderer.setRenderTarget(null); renderer.render(finishScene, camera);
      if (parts.cards && notes!.at(clamp(t, 0, j.seconds))) renderer.render(notes!.scene, camera);
    },
    setLayerVisible(id, visible) { parts[id as keyof typeof parts] = visible; skyMesh.visible = parts.sky; floorMesh.visible = parts.land; for (const m of mountMeshes) m.visible = parts.mountains; },
    setFxVisible(type, visible) { if (type === 'snow') snowing = visible; },
    setFinishVisible() {},
    setView(x, y, zoom) { look.set(W / 2 + x, H - y, zoom); },
    look(t) { const s = line.way(t), c = flight.at(t); return { t, s, v: line.speed(t), place: line.place(s), held: land.held() + strips.size + tiles[0].size + tiles[1].size, drawn, view: { X: c.X - s - NOSE, Y: c.Y, up: c.up }, pages: (map.image as { depth: number }).depth, door: doorAt(line, t), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; },
    dispose() { for (const m of tiles) for (const k of [...m.keys()]) drop(m, k); moving.g.dispose(); glowing.g.dispose(); plane.dispose(); for (const x of all) x.dispose(); renderer.dispose(); },
  };
}
