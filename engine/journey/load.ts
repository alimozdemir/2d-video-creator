/**
 * Draws a journey (see types.ts) behind the same interface as every other scene, so the preview and the export can show it.
 * The picture depends on `t` alone: any moment can be asked for in any order, and nothing is carried from one frame to the next but caches.
 */
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Mesh, NoColorSpace, OrthographicCamera, PlaneGeometry, Scene, Texture, TextureLoader, Vector2, Vector3, Vector4, WebGLRenderer, type IUniform, type ShaderMaterial } from 'three';
import { material } from '../materials.ts';
import type { LoadedScene } from '../scene.ts';
import type { SceneConfig } from '../types.ts';
import { pages, type Kit } from './kit.ts';
import { CX, F, H, HORIZON, px, py, W, WALL } from './lens.ts';
import * as code from './shaders.ts';
import { along, clamp, hash, mix, noise, smooth, timeline, type Timeline } from './timeline.ts';
import type { JourneyScene, Rgb } from './types.ts';
import { createWorld, type Item } from './world.ts';
import { doorAt } from './door.ts';
import { writeSigns } from './signs.ts';
import { createCast } from './cast.ts';
import { createBatch, drawActor, type People } from './figure.ts';

export interface JourneyOptions { pixelRatio?: number; /** Turns a file named in the scene into a URL. */ url: (file: string) => string }
export interface LoadedJourney extends LoadedScene { line: Timeline; /** What is where at a moment, for checks. */ look(t: number): Record<string, unknown> }

/** The part of the picture where one can see outside: nothing of the land is drawn elsewhere. */
const VIEW = { x0: 40, x1: 1760, y0: 110, y1: 945 };
const MANY = 4200, POOLS = 24, SWEEPS = 8;
/** The door leaf in pixels, and its hinges on the right. */
export const LEAF = { x0: 1990 * 0.7202, y0: 172 * 0.72, x1: 2418 * 0.7202, y1: 1296 * 0.72 };

const lerp3 = (a: Rgb, b: Rgb, k: number): Rgb => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

export function journeyShell(j: JourneyScene): SceneConfig {
  return { name: j.name, style: '2d', type: j.type, filter: j.filter, loopSeconds: j.seconds, size: j.size, camera: { width: W, drift: { x: 0, y: 0, cyclesX: 1, cyclesY: 1 } }, layers: [], placements: [], fx: [] };
}

/** Sky, haze and light at a moment. */
export function weather(j: JourneyScene, line: Timeline, t: number, s: number) {
  const place = line.place(s), { a, b, k } = along(j.sky, place), v = (key: 'clouds' | 'snow' | 'sight' | 'aurora' | 'dawn') => mix(a[key], b[key], k);
  const clouds = v('clouds'), snow = v('snow'), dawn = v('dawn'), aurora = v('aurora');
  let glow = 0;
  j.stops.forEach((stop, i) => { if (!stop.underground) glow = Math.max(glow, stop.town * (1 - smooth(300, 2600 + 1800 * stop.town, Math.abs(s - line.stops[i].x)))); });
  // full moon two nights around Christmas 2026: early on it climbs through the window, later it stands behind us and lights the land we look at
  const night = mix(1, 0.72, clouds * 0.9), light: Rgb = lerp3([0.86 * night, 0.92 * night, 1.03 * night], [1.12, 1.2, 1.3], dawn);
  let low: Rgb = lerp3([0.150, 0.190, 0.345], [0.165, 0.180, 0.275], clouds), high: Rgb = lerp3([0.034, 0.054, 0.145], [0.074, 0.086, 0.158], clouds);
  low = lerp3(low, [0.470, 0.545, 0.720], dawn * dawn * (3 - 2 * dawn)); high = lerp3(high, [0.120, 0.205, 0.430], dawn);
  const haze: Rgb = lerp3(low, [0.24, 0.27, 0.38], 0.35 * snow);
  return { place, clouds, snow, dawn, aurora, glow, light, low, high, haze, sight: v('sight') };
}

export async function loadJourney(canvas: HTMLCanvasElement, source: JourneyScene, { pixelRatio = 1, url }: JourneyOptions): Promise<LoadedJourney> {
  const j: JourneyScene = JSON.parse(JSON.stringify(source)), line = timeline(j);
  const kit = await (await fetch(url('art/kit.json'))).json() as Kit;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(j.size.width, j.size.height, false);
  renderer.setClearColor(new Color(0, 0, 0), 1);
  renderer.autoClear = false;
  const sharp = renderer.capabilities.getMaxAnisotropy();

  const signs = writeSigns(j, line, kit.worldPages);
  const loader = new TextureLoader(), textures: Texture[] = [];
  const flat = async (file: string) => { const x = await loader.loadAsync(url(file)); x.colorSpace = NoColorSpace; x.minFilter = LinearMipmapLinearFilter; x.magFilter = LinearFilter; x.generateMipmaps = true; x.anisotropy = 4; textures.push(x); return x; };
  const [litMap, darkMap, maskMap, map] = await Promise.all([flat('art/interior-lit.webp'), flat('art/interior-dark.webp'), flat('art/interior-mask.webp'), pages(Array.from({ length: kit.worldPages }, (_, i) => url(`art/world-${i}.webp`)), Math.min(4, sharp), [signs.page])]);
  textures.push(map);

  const world = createWorld(j, line, kit), cast = createCast(j, line), people = kit.people as People | undefined;
  const crowd = people ? await pages(Array.from({ length: kit.peoplePages! }, (_, i) => url(`art/people-${i}.webp`)), Math.min(4, sharp)) : map;
  textures.push(crowd);
  const camera = new OrthographicCamera(), look = { value: new Vector3(W / 2, H / 2, 1) };
  const meshes: Mesh[] = [];
  const mesh = (geometry: BufferGeometry, m: ShaderMaterial, depth: 'none' | 'write' | 'test' = 'none') => {
    m.depthTest = depth !== 'none'; m.depthWrite = depth === 'write';
    const x = new Mesh(geometry, m); x.frustumCulled = false; meshes.push(x); return x;
  };
  /** A rectangle of the picture, in pixels. */
  const sheet = (x0: number, y0: number, x1: number, y1: number) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([x0, y0, 0, x1, y0, 0, x0, y1, 0, x1, y1, 0]), 3)); g.setIndex([0, 2, 1, 1, 2, 3]); return g; };
  const v3 = () => ({ value: new Vector3() }), num = (value = 0) => ({ value });

  // ---- the sky
  const sky = { look, low: v3(), high: v3(), blush: v3(), starCell: { value: new Vector2() }, starShift: { value: new Vector2() }, stars: num(1), time: num(), moon: { value: new Vector4() }, clouds: num(), cloudShift: { value: new Vector2() }, cloudLit: v3(), cloudDark: v3(), aurora: num(), cityGlow: v3(), dawn: num() };
  const skyMesh = mesh(sheet(VIEW.x0, VIEW.y0, VIEW.x1, 640), material(code.skyVertex, code.skyFragment, sky));

  // ---- the ground: a net whose points keep their place in the land, so it does not swim as we pass
  const ROWS = 66, COLS = 76, NEAR = 5.05, FAR = 6200, ratio = Math.pow(FAR / NEAR, 1 / (ROWS - 1));
  const netA = new Float32Array(ROWS * COLS * 4), netB = new Float32Array(ROWS * COLS * 3), index: number[] = [];
  for (let r = ROWS - 2; r >= 0; r--) for (let c = 0; c < COLS - 1; c++) { const i = r * COLS + c; index.push(i, i + 1, i + COLS, i + 1, i + COLS + 1, i + COLS); }
  const net = new BufferGeometry(), attrA = new BufferAttribute(netA, 4), attrB = new BufferAttribute(netB, 3);
  attrA.usage = attrB.usage = DynamicDrawUsage;
  net.setAttribute('a', attrA); net.setAttribute('b', attrB); net.setAttribute('position', new BufferAttribute(new Float32Array(ROWS * COLS * 3), 3)); net.setIndex(index);
  const pools = Array.from({ length: POOLS }, () => new Vector4()), poolColor = Array.from({ length: POOLS }, () => new Vector3());
  const ground = { look, snow: v3(), shade: v3(), haze: v3(), sight: num(1000), pools: { value: pools }, poolColor: { value: poolColor }, blur: num(), skyLow: v3(), skyHigh: v3(), trail: v3(), time: num() };
  const groundMesh = mesh(net, material(code.groundVertex, code.groundFragment, ground), 'write');
  // heights already worked out, by row and by place
  const stored = new Int32Array(ROWS * COLS).fill(-(2 ** 31)), heights = new Float32Array(ROWS * COLS * 4);
  function lay(s: number, close: boolean) {
    for (let r = 0; r < ROWS; r++) {
      const z = NEAR * ratio ** r, step = (z * 1.52) / (COLS - 3), first = Math.floor((s - z * 0.76) / step);
      for (let c = 0; c < COLS; c++) {
        const i = first + c, X = i * step, slot = r * COLS + (((i % COLS) + COLS) % COLS), h = slot * 4, o = r * COLS + c;
        if (stored[slot] !== i) {
          // what lies this near is only ever seen through the open door
          if (z < 15 && !close) { heights[h] = 2.6; heights[h + 1] = 0; heights[h + 2] = 0; stored[slot] = -(2 ** 31); }
          else {
            const d = Math.max(0.7, z * 0.012), wet = world.water(X, z);
            heights[h] = world.down(X, z); heights[h + 2] = wet.deep; heights[h + 3] = wet.frozen;
            const floor = world.platform(X, z);
            if (floor.here) { heights[h + 2] = -1; heights[h + 3] = floor.snow; }
            heights[h + 1] = (-(world.down(X + d, z) - heights[h]) * 0.75 - (world.down(X, z + d) - heights[h]) * 0.55) / d * clamp(26 / Math.sqrt(z * 9), 0.4, 1.6);
            stored[slot] = i;
          }
        }
        netA[o * 4] = X - s; netA[o * 4 + 1] = heights[h]; netA[o * 4 + 2] = z; netA[o * 4 + 3] = heights[h + 1];
        // the pattern in the snow repeats nowhere we can see: its own coordinates wrap only every 65 km
        netB[o * 3] = heights[h + 2]; netB[o * 3 + 1] = heights[h + 3]; netB[o * 3 + 2] = X - Math.floor(s / 65536) * 65536;
      }
    }
    attrA.needsUpdate = attrB.needsUpdate = true;
  }

  // ---- all that stands in it
  const plane = new PlaneGeometry(1, 1), things = new InstancedBufferGeometry(), data = ['a', 'b', 'c', 'd', 'e'].map(() => new Float32Array(MANY * 4));
  things.index = plane.index; things.setAttribute('position', plane.getAttribute('position'));
  const attrs = data.map((d, i) => { const x = new InstancedBufferAttribute(d, 4); x.usage = DynamicDrawUsage; things.setAttribute('abcde'[i], x); return x; });
  const thing = { look, map: { value: map }, haze: v3(), night: v3() };
  const thingMesh = mesh(things, material(code.thingVertex, code.thingFragment, thing), 'test');
  let count = 0;
  const put = (i: number, k: number, x: number, y: number, z: number, w: number) => { const d = data[i], o = count * 4 + 0 * k; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = w; };

  // ---- the carriage
  const roomU = { look, litMap: { value: litMap }, darkMap: { value: darkMap }, maskMap: { value: maskMap }, lamps: { value: new Vector4() }, night: v3(), sweepAt: { value: Array.from({ length: SWEEPS }, () => new Vector4()) }, sweepColor: { value: Array.from({ length: SWEEPS }, () => new Vector3()) }, leaf: { value: new Vector4(LEAF.x0, LEAF.y0, LEAF.x1, LEAF.y1) } };
  const roomPart = (part: number) => mesh(sheet(0, part === 2 ? 860 : 0, W, H), material(code.roomVertex, code.room, { ...roomU, part: num(part), front: num() } as Record<string, IUniform>));
  const glassU = { look, maskMap: roomU.maskMap, lamps: roomU.lamps, door: num(1) }, glass = mesh(sheet(0, 100, W, 700), material(code.roomVertex, code.glassFragment, glassU));
  const flameMap = await flat('art/flames.webp'), CELS = 6;
  const flameU = { look, map: { value: flameMap }, box: { value: new Vector4(788 * 0.7202, 1286 * 0.72, 848 * 0.7202, 1376 * 0.72) }, cel: num(), cels: num(CELS), level: num(1) }, flame = mesh(sheet(500, 840, 700, 1060), material(code.roomVertex, code.flameFragment, flameU));
  const steamU = { look, time: num(), amount: num(), light: v3() }, steam = mesh(sheet(270, 770, 480, 932), material(code.roomVertex, code.steamFragment, steamU));
  /** Which drawing of the flame shows: each is held for a few frames, tall and leaning ones are rare, more often while the carriage rocks. */
  const drawing = (t: number, v: number) => { const k = Math.floor(t * 7.5), r = hash(k, 611), lively = 0.10 + 0.012 * v + 0.10 * noise(t / 9, 612); return hash(k, 613) < 0.3 ? 0 : r < lively ? 3 + Math.floor(hash(k, 614) * 2.999) : Math.floor(hash(k, 615) * 2.999); };
  const base = roomPart(0), chairs = roomPart(1), table = roomPart(2);
  const leafGeometry = new BufferGeometry(), LC = 10, leafAt = new Float32Array((LC + 1) * 2 * 3), leafFrom = new Float32Array((LC + 1) * 2 * 2), leafIndex: number[] = [];
  for (let c = 0; c <= LC; c++) for (let r = 0; r < 2; r++) { const o = (c * 2 + r) * 2; leafFrom[o] = mix(LEAF.x0, LEAF.x1, c / LC); leafFrom[o + 1] = r ? LEAF.y1 : LEAF.y0; if (c < LC && !r) { const i = c * 2; leafIndex.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); } }
  const leafAttr = new BufferAttribute(leafAt, 3); leafAttr.usage = DynamicDrawUsage;
  leafGeometry.setAttribute('at', leafAttr); leafGeometry.setAttribute('from', new BufferAttribute(leafFrom, 2)); leafGeometry.setAttribute('position', new BufferAttribute(new Float32Array((LC + 1) * 2 * 3), 3)); leafGeometry.setIndex(leafIndex);
  const leafU = { ...roomU, turned: num() }, leafMesh = mesh(leafGeometry, material(code.leafVertex, code.leaf, leafU as Record<string, IUniform>));
  /** Turns the leaf inwards about its right edge: what comes towards us grows. */
  function swing(angle: number) {
    const deep = (4.27 * 1), wide = ((LEAF.x1 - LEAF.x0) * deep) / F, hinge = (LEAF.x1 - CX) * deep / F;
    for (let c = 0; c <= LC; c++) {
      const u = (1 - c / LC) * wide, X = hinge - u * Math.cos(angle), z = deep - u * Math.sin(angle);
      for (let r = 0; r < 2; r++) { const o = (c * 2 + r) * 3, y = ((r ? LEAF.y1 : LEAF.y0) - HORIZON) * deep / F; leafAt[o] = CX + (X * F) / z; leafAt[o + 1] = HORIZON + (y * F) / z; leafAt[o + 2] = z / deep; }
    }
    leafAttr.needsUpdate = true;
    leafU.turned.value = Math.sin(angle);
  }

  // passengers: on the platform behind the wall, in the chairs, in the aisle
  const crowdU = { look, map: { value: crowd } }, batches = [createBatch(), createBatch(), createBatch()], groups = batches.map((b) => mesh(b.geometry, material(code.peopleVertex, code.peopleFragment, crowdU)));
  const outside = new Group(), order: Mesh[] = [skyMesh, groundMesh, thingMesh, groups[0], glass, base, leafMesh, groups[1], chairs, groups[2], table, flame, steam];
  const scene = new Scene();
  order.forEach((m, i) => { m.renderOrder = i; scene.add(m); });
  scene.add(outside);
  const set = (u: { value: Vector3 }, c: Rgb, k = 1) => u.value.set(c[0] * k, c[1] * k, c[2] * k);
  let snowing = true;

  function draw(t: number) {
    const s = line.way(t), v = line.speed(t), sees = weather(j, line, t, s), { dawn, clouds } = sees;
    const door = doorAt(line, t), inside = world.tunnel(s);
    // ---- light
    set(sky.low, sees.low); set(sky.high, sees.high);
    set(sky.blush, lerp3([0, 0, 0], [0.30, 0.135, 0.075], dawn * (1 - 0.5 * clouds)));
    const drift = [0.42 * t, -0.12 * t], cell = drift.map((d) => Math.floor(-d / 26));
    sky.starCell.value.set(cell[0] + 400, cell[1] + 900); sky.starShift.value.set(-drift[0] - cell[0] * 26, -drift[1] - cell[1] * 26);
    sky.stars.value = 1 - 0.35 * sees.glow; sky.time.value = t; sky.dawn.value = dawn;
    const moonX = 330 + 0.42 * t, moonY = 350 - 0.12 * t;
    sky.moon.value.set(moonX, moonY, 17, moonY > 80 ? 1 : 0);
    sky.clouds.value = clouds; sky.cloudShift.value.set(t * 0.0021 + s * 0.000012, t * 0.0004 + 31);
    set(sky.cloudLit, lerp3([0.30, 0.335, 0.47], [0.66, 0.66, 0.78], dawn)); set(sky.cloudDark, lerp3([0.085, 0.10, 0.175], [0.30, 0.36, 0.52], dawn));
    sky.aurora.value = sees.aurora; set(sky.cityGlow, [0.24, 0.155, 0.085], sees.glow * (0.45 + 0.55 * clouds));
    const green: Rgb = [0.0, 0.055, 0.03], a = sees.aurora;
    set(ground.snow, lerp3([0.50 * sees.light[0], 0.575 * sees.light[1], 0.80 * sees.light[2]], [0.74, 0.81, 0.94], dawn)); ground.snow.value.add(new Vector3(...green).multiplyScalar(a));
    set(ground.shade, lerp3([0.17, 0.215, 0.385], [0.40, 0.48, 0.67], dawn));
    set(ground.haze, sees.haze); ground.sight.value = sees.sight * 1.15; set(ground.skyLow, sees.low); set(ground.skyHigh, sees.high); ground.skyLow.value.y += 0.10 * a; ground.time.value = t;
    ground.blur.value = (v * F) / 30 / 30 * 0.5;
    set(thing.haze, sees.haze); set(thing.night, sees.light);

    // ---- the land
    lay(s, door > 0 || v < 0.01);
    count = 0;
    const items = world.view(s, t);
    const flakes = snowing && !inside ? snowfall(t, s, v, sees.snow) : [];
    const list = [...items, ...flakes].sort((p, q) => q.z - p.z);
    let pool = 0, sweep = 0;
    for (const w of roomU.sweepAt.value) w.w = 0;
    for (const i of list) {
      if (count >= MANY) break;
      const dx = i.X - s, x = px(dx, i.z), d = i.down ?? world.down(i.X, i.z), y = py(d, i.z) + (i.kind === 0 && i.down === undefined ? 1.5 : 0), w = (i.w * F) / i.z, h = (i.h * F) / i.z;
      const smear = Math.abs(((v - (i.own ?? 0)) * F) / i.z / 30) * 0.5;
      if (i.pool && pool < POOLS && i.kind === 1) { pools[pool].set(dx, i.z, i.pool, 0.62); poolColor[pool++].set(...i.tint); }
      if (i.sweep && sweep < SWEEPS) {
        // a lamp outside shines in: its patch of light glides over the room against our direction
        const near = 1 - smooth(560, 1500, Math.abs(x - 760));
        if (near > 0.01) { roomU.sweepAt.value[sweep].set(960 + (x - 960) * 1.15, 0, 420, i.sweep * near); roomU.sweepColor.value[sweep++].set(i.tint[0], i.tint[1], i.tint[2]); }
      }
      if (x + w / 2 + smear < VIEW.x0 || x - w / 2 - smear > VIEW.x1 || y < VIEW.y0 || y - h > VIEW.y1) continue;
      const sp = i.sprite, fog = 1 - Math.exp(-i.z / sees.sight);
      put(0, 0, x, y, w, h);
      if (sp) { const u0 = (sp.x + 0.5) / 2048, u1 = (sp.x + sp.w - 0.5) / 2048; put(1, 0, i.flip ? u1 : u0, sp.y / 2048, i.flip ? u0 : u1, (sp.y + sp.h) / 2048); } else put(1, 0, 0, 0, 1, 1);
      put(2, 0, sp?.page ?? 0, i.kind, i.z * (i.kind === 1 ? 0.97 : 0.985), i.kind === 1 ? 0 : fog);
      const dim = i.kind === 1 ? (1 - fog * 0.55) * (i.blink === undefined ? 1 : smooth(0.35, 0.65, 0.5 + 0.5 * Math.sin(6.2832 * (t * 0.8 + i.blink * 0.5)))) : 1;
      put(3, 0, i.tint[0] * dim, i.tint[1] * dim, i.tint[2] * dim, i.kind === 2 ? i.w : i.kind === 4 as number ? (i as Item & { alpha: number }).alpha : 0);
      put(4, 0, i.kind === 4 as number ? 0 : smear, i.foot ?? 0, i.side ?? 0, i.kind === 2 ? i.X % 4096 : 0);
      count++;
      // names on the signs, hands on the clocks: laid over the painted board
      const over = i.sign === undefined ? undefined : i.sign < 0 ? signs.hands(line.clock(t)) : signs.name(i.sign);
      if (over && count < MANY) {
        const [cx, cy, high] = i.sign! < 0 ? [0.515, 0.2085, 0.196] : [0.5112, 0.157, 0.108], oh = h * high, ow = (oh * over.w) / over.h;
        put(0, 0, x + (cx - 0.5) * w, y - h + cy * h + oh / 2, ow, oh);
        put(1, 0, (over.x + 0.5) / 2048, (over.y + 0.5) / 2048, (over.x + over.w - 0.5) / 2048, (over.y + over.h - 0.5) / 2048);
        put(2, 0, over.page, 0, i.z * 0.98, fog); put(3, 0, 1, 1, 1, 0); put(4, 0, smear, 0, 0, 0); count++;
      }
    }
    for (let k = pool; k < POOLS; k++) pools[k].w = 0;
    things.instanceCount = count;
    for (const x of attrs) { x.clearUpdateRanges(); x.addUpdateRange(0, count * 4); x.needsUpdate = true; }

    // ---- the carriage
    const { a: la, b: lb, k: lk } = along(j.lamps, sees.place), lamp = (key: 'table' | 'wall' | 'candle') => mix(la[key], lb[key], lk);
    // the candle breathes, the lamps do not
    const cel = drawing(t, v), flicker = 1 + 0.05 * noise(t * 1.7, 71) + 0.03 * noise(t * 4.3, 72) + [0, 0.004, -0.008, 0.03, -0.03, -0.015][cel];
    flameU.cel.value = cel; flameU.level.value = flicker;
    roomU.lamps.value.set(lamp('table'), lamp('table') * 0.96, lamp('wall'), lamp('candle') * flicker);
    const dark = inside ? 0.45 : 0.62 + 0.25 * (1 - clouds) + 0.55 * dawn;
    set(roomU.night, lerp3([0.92, 0.96, 1.08], [1.05, 1.08, 1.16], dawn), dark); roomU.night.value.y += 0.05 * a;
    // the cocoa cools as the evening goes on
    steamU.time.value = t; steamU.amount.value = 0.34 * (0.30 + 0.70 * Math.exp(-t / 2600)); set(steamU.light, [0.80, 0.70, 0.60], 0.55 + 0.45 * lamp('table'));
    glassU.door.value = door > 0 ? 0 : 1;
    swing(door);
    if (people) passengers(t, s, v, list, lamp);
  }

  /** Light on the passengers: warm where a lamp is near, blue where only the night is. */
  function passengers(t: number, s: number, v: number, items: Item[], lamp: (key: 'table' | 'wall' | 'candle') => number) {
    for (const b of batches) b.begin();
    const night = roomU.night.value, lights = items.filter((i) => i.kind === 1 && i.pool), sees = thing.night.value;
    const spots = [[370, 640, 300, lamp('table')], [1016, 640, 300, lamp('table')], [1765, 235, 420, lamp('wall')]];
    for (const a of cast.at(t)) {
      const seated = a.seat !== undefined, X = (a.stop < 0 ? s : line.stops[a.stop].x) + a.dx;
      const inside = (x: number, high: number): Rgb => {
        const y = py(1.35 - high * 1.8, a.z); let w = 0.10 * lamp('table') + 0.06;
        for (const [lx, ly, r, k] of spots) w += (0.72 * k) / (1 + ((x - lx) / r) ** 2 + ((y - ly) / (r * 0.9)) ** 2);
        for (let i = 0; i < SWEEPS; i++) { const q = roomU.sweepAt.value[i]; if (q.w <= 0) break; w += 0.25 * q.w * Math.exp(-(((x - q.x) / q.z) ** 2)); }
        return [night.x * 0.27 + w * 1.02, night.y * 0.28 + w * 0.82, night.z * 0.32 + w * 0.60];
      };
      const outside = (_: number, high: number): Rgb => {
        let r = sees.x * 0.40, g = sees.y * 0.43, b = sees.z * 0.52;
        for (const i of lights) { const d = ((i.X - X) ** 2 + ((i.z - a.z) * 0.8) ** 2) / 34, k = (0.62 * (0.75 + 0.35 * high)) / (1 + d); r += i.tint[0] * k; g += i.tint[1] * k; b += i.tint[2] * k; }
        return [r, g, b];
      };
      // through the door one light gives way to the other over the two steps it takes
      const out = smooth(3.95, 5.75, a.z), light = (x: number, high: number): Rgb => (out <= 0 ? inside(x, high) : out >= 1 ? outside(x, high) : lerp3(inside(x, high), outside(x, high), out));
      if (a.aboard || a.z < 4.6) drawActor(batches[a.z > WALL ? 0 : seated || a.z > 3.8 ? 1 : 2], people!, a, light);
      else {
        const dx = X - s;
        if (Math.abs(dx) > a.z * 0.72 + 1) continue;
        drawActor(batches[0], people!, { ...a, dx }, light, ((v * F) / a.z / 30) * 0.5);
      }
    }
    for (const b of batches) b.end();
  }

  /** Flakes hang in the air and we run through them: each has its own depth and its own way round, so no pattern comes back. */
  const FLAKES = 2600;
  function snowfall(t: number, s: number, v: number, amount: number): Item[] {
    const out: Item[] = [], n = Math.round(FLAKES * amount);
    for (let i = 0; i < n; i++) {
      const r = (k: number) => hash(i, k, 901), z = 7.5 + 60 * r(0) ** 1.2, wide = z * (1.5 + 0.5 * r(1)), high = z * 0.42 + 1.2;
      const X = 7919 * r(2) + s - (0.5 + 0.5 * r(3)) * t + 0.35 * Math.sin(t * (0.5 + r(4)) + 6.28 * r(5)), Y = 977 * r(6) + (0.75 + 0.55 * r(7)) * t;
      const kx = Math.floor(X / wide), ky = Math.floor(Y / high), dx = X - kx * wide - wide / 2, dy = Y - ky * high;
      const size = 0.011 + 0.014 * hash(i, kx, ky, 902), long = size + (v / 30) * 0.24, soft = clamp(0.10 / long, 0.12, 1);
      out.push({ X: s + -dx, z, w: long * 2, h: size * 2, down: dy - z * 0.27, kind: 4 as never, tint: [0.80, 0.85, 0.98], alpha: 0.72 * Math.pow(soft, 0.72) } as Item & { alpha: number });
    }
    return out;
  }

  const config = journeyShell(j);
  const parts: Record<string, Mesh[]> = { sky: [skyMesh], ground: [groundMesh], land: [thingMesh], carriage: [base, leafMesh, chairs, table, glass, flame, steam], passengers: groups };
  config.layers = Object.keys(parts).map((id, i) => ({ id, z: i } as SceneConfig['layers'][number]));
  return {
    config, line,
    renderFrame(t) { draw(clamp(t, 0, j.seconds)); renderer.clear(); renderer.render(scene, camera); },
    setLayerVisible(id, visible) { for (const m of parts[id] ?? []) m.visible = visible; },
    setFxVisible(type, visible) { if (type === 'snow') snowing = visible; },
    setFinishVisible() {},
    setView(x, y, zoom) { look.value.set(W / 2 + x, H - y, zoom); },
    look(t) { const s = line.way(t); return { t, s, v: line.speed(t), place: line.place(s), held: world.held(), drawn: count, aboard: cast.aboard(t), in: cast.at(t).map((a) => `${a.who} ${a.view}${a.face} ${a.dx.toFixed(2)},${a.z.toFixed(2)}${a.seat === undefined ? '' : ` ${a.pose?.name}`}`), memory: renderer.info.memory }; },
    dispose() { for (const m of meshes) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } for (const x of textures) x.dispose(); renderer.dispose(); },
  };
}
