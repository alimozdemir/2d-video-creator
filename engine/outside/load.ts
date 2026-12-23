/** A ride seen from outside, behind the same interface as every other scene. The picture depends on `t` alone. */
import { BufferAttribute, BufferGeometry, Color, DataTexture, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Mesh, OrthographicCamera, PlaneGeometry, RGBAFormat, Scene, UnsignedByteType, Vector2, Vector3, Vector4, WebGLRenderer, type ShaderMaterial } from 'three';
import { doorAt } from '../journey/door.ts';
import { journeyShell, weather, type LoadedJourney } from '../journey/load.ts';
import { skyVertex } from '../journey/shaders.ts';
import { writeSigns } from '../journey/signs.ts';
import { clamp, hash, mix, noise, smooth, timeline } from '../journey/timeline.ts';
import type { JourneyScene, Rgb, Season } from '../journey/types.ts';
import { material } from '../materials.ts';
import type { SceneConfig } from '../types.ts';
import { drawAtlas, PAGE, type Drawing } from './atlas.ts';
import { cameraAt, F, FRONT, H, px, py, W } from './lens.ts';
import { coachAt, createPeople } from './people.ts';
import { yearOf } from './seasons.ts';
import * as code from './shaders.ts';
import { createTrain } from './train.ts';
import { APART, BACK, createWorld, DECK, EDGE, GAUGE, RAIL, type Item } from './world.ts';

export interface OutsideOptions { pixelRatio?: number; url: (file: string) => string; /** The lists of drawings; a later one adds to those before it. */ kits: string[]; /** A painting that takes the place of a drawing, by its name. */ painted?: (name: string) => string | undefined }

/** The rail lies just in front of the wheels, whose place is 0.04 (engine/outside/train.ts), so that they stand behind its head. */
const WHEEL = 0.035, TRACK_NEAR = 0;
const MANY = 7000, POOLS = 24, SHINE = 1024;
const lerp3 = (a: Rgb, b: Rgb, k: number): Rgb => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

export async function loadOutside(canvas: HTMLCanvasElement, source: JourneyScene, { pixelRatio = 1, url, kits, painted = () => undefined }: OutsideOptions): Promise<LoadedJourney> {
  const j: JourneyScene = JSON.parse(JSON.stringify(source)), line = timeline(j), year = yearOf(j, line);
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = LinearSRGBColorSpace; renderer.setPixelRatio(pixelRatio); renderer.setSize(j.size.width, j.size.height, false); renderer.setClearColor(new Color(0, 0, 0), 1); renderer.autoClear = false;
  let signs!: ReturnType<typeof writeSigns>;
  const { atlas, map } = await drawAtlas(kits, url, painted, 1, Math.min(4, renderer.capabilities.getMaxAnisotropy()), (layer) => { signs = writeSigns(j, line, layer); return [signs.page]; });
  const world = createWorld(j, line, atlas, year), people = createPeople(j, line, atlas), train = createTrain(j, line, atlas, year);
  const camera = new OrthographicCamera(), look = { value: new Vector3(W / 2, H / 2, 1) }, meshes: Mesh[] = [];
  const mesh = (geometry: BufferGeometry, m: ShaderMaterial, depth: 'none' | 'write' | 'test' = 'none') => { m.depthTest = depth !== 'none'; m.depthWrite = depth === 'write'; const x = new Mesh(geometry, m); x.frustumCulled = false; x.renderOrder = meshes.length; meshes.push(x); return x; };
  const seasonal = (m: ShaderMaterial) => { if (year) m.defines = { ...m.defines, SEASONS: 1 }; return m; };
  const v3 = () => ({ value: new Vector3() }), num = (value = 0) => ({ value });

  const sheet = new BufferGeometry(); sheet.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, W, 0, 0, 0, H, 0, W, H, 0]), 3)); sheet.setIndex([0, 2, 1, 1, 2, 3]);
  const sky = { look, horizon: num(), low: v3(), high: v3(), blush: v3(), starCell: { value: new Vector2() }, starShift: { value: new Vector2() }, stars: num(1), time: num(), moon: { value: new Vector4() }, clouds: num(), cloudShift: { value: new Vector2() }, cloudLit: v3(), cloudDark: v3(), aurora: num(), cityGlow: v3(), dawn: num(), sun: { value: new Vector4() }, sunTone: v3() };
  const skyMesh = mesh(sheet, seasonal(material(skyVertex, code.skyFragment, sky)));

  // ---- the ground: rows at fixed distances from the rails, finest beside them
  const lines: number[] = [];
  for (let y = -104; y < -24; y += 4) lines.push(y);
  for (let y = -24; y < -8; y += 1.6) lines.push(y);
  for (let y = -8; y < 9; y += 0.55) if (Math.abs(y - EDGE) > 0.2 && Math.abs(y - BACK) > 0.2) lines.push(y);
  lines.push(BACK - 0.02, BACK, EDGE, EDGE + 0.02); lines.sort((a, b) => a - b);
  for (let y = 9; y < 9000; y = Math.max(y + 1.5, y * 1.115)) lines.push(y);
  const ROWS = lines.length, COLS = 116, DEEP = 125;
  const netA = new Float32Array(ROWS * COLS * 4), netB = new Float32Array(ROWS * COLS * 3), index: number[] = [];
  for (let r = ROWS - 2; r >= 0; r--) for (let c = 0; c < COLS - 1; c++) { const i = r * COLS + c; index.push(i, i + 1, i + COLS, i + 1, i + COLS + 1, i + COLS); }
  const net = new BufferGeometry(), attrA = new BufferAttribute(netA, 4), attrB = new BufferAttribute(netB, 3); attrA.usage = attrB.usage = DynamicDrawUsage;
  net.setAttribute('a', attrA); net.setAttribute('b', attrB); net.setAttribute('position', new BufferAttribute(new Float32Array(ROWS * COLS * 3), 3)); net.setIndex(index);
  const shine = new Uint8Array(SHINE * 4), shineMap = new DataTexture(shine, SHINE, 1, RGBAFormat, UnsignedByteType); shineMap.magFilter = LinearFilter; shineMap.minFilter = LinearMipmapLinearFilter; shineMap.generateMipmaps = true;
  const pools = Array.from({ length: POOLS }, () => new Vector4()), poolColor = Array.from({ length: POOLS }, () => new Vector3());
  const ground = { look, view: v3(), snow: v3(), shade: v3(), haze: v3(), sight: num(1000), pools: { value: pools }, poolColor: { value: poolColor }, blur: num(), skyLow: v3(), skyHigh: v3(), time: num(), windows: { value: shineMap }, train: v3(), second: num(), other: { value: new Vector2() }, glow: v3(), year: { value: new Vector4() }, yearNext: { value: new Vector4() }, grass: v3(), sunAt: v3(), sunTone: sky.sunTone };
  const groundMesh = mesh(net, seasonal(material(code.groundVertex, code.groundFragment, ground)), 'write');
  const stored = new Int32Array(ROWS * COLS).fill(-(2 ** 31)), kept = new Float32Array(ROWS * COLS * 4);
  function lay(X0: number) {
    for (let r = 0; r < ROWS; r++) {
      const Y = lines[r], step = ((DEEP + Y) * 1.50) / (COLS - 3), first = Math.floor(X0 / step - COLS / 2) + 1;
      for (let c = 0; c < COLS; c++) {
        const i = first + c, X = i * step, slot = r * COLS + (((i % COLS) + COLS) % COLS), h = slot * 4, o = r * COLS + c;
        if (stored[slot] !== i) {
          const d = Math.max(0.7, (DEEP + Y) * 0.010), wet = world.water(X, Y), up = world.height(X, Y);
          kept[h] = up; kept[h + 2] = wet.deep; kept[h + 3] = wet.frozen;
          if (world.platform(X, Y)) kept[h + 2] = -1;
          kept[h + 1] = Math.abs(Y) < 7.5 ? 0.02 : (((world.height(X + d, Y) - up) * 0.75 + (world.height(X, Y + d) - up) * 0.55) / d) * clamp(9 / Math.sqrt(40 + Math.abs(Y)), 0.4, 1.4);
          stored[slot] = i;
        }
        netA[o * 4] = X - X0; netA[o * 4 + 1] = kept[h]; netA[o * 4 + 2] = Y; netA[o * 4 + 3] = kept[h + 1];
        netB[o * 3] = kept[h + 2]; netB[o * 3 + 1] = kept[h + 3]; netB[o * 3 + 2] = X;
      }
    }
    attrA.needsUpdate = attrB.needsUpdate = true;
  }

  // ---- the decks of the bridges carry the bed on over the water: a strip of the same ground for each bridge
  const across = (X: number): [number, number][] => { const last = DECK[1] + (X < world.doubled ? APART : 0); return [[last + 0.02, -0.75], [last, -RAIL], [2.2, -RAIL], [TRACK_NEAR, -RAIL], [DECK[0], -RAIL], [DECK[0] - 0.02, -0.75]]; };
  const DECKS = world.spans.length, LONG = 81, WIDE = 6, deckA = new Float32Array(Math.max(1, DECKS) * LONG * WIDE * 4), deckB = new Float32Array(Math.max(1, DECKS) * LONG * WIDE * 3), deckIndex: number[] = [];
  for (let n = 0; n < DECKS; n++) for (let r = 0; r < WIDE - 1; r++) for (let c = 0; c < LONG - 1; c++) { const i = (n * WIDE + r) * LONG + c; deckIndex.push(i, i + LONG, i + 1, i + 1, i + LONG, i + LONG + 1); }
  const deck = new BufferGeometry(), deckAttr = new BufferAttribute(deckA, 4); deckAttr.usage = DynamicDrawUsage;
  deck.setAttribute('a', deckAttr); deck.setAttribute('b', new BufferAttribute(deckB, 3)); deck.setAttribute('position', new BufferAttribute(new Float32Array(Math.max(1, DECKS) * LONG * WIDE * 3), 3)); deck.setIndex(deckIndex);
  const deckAt = (n: number, c: number) => { const b = world.spans[n]; return b.X - b.half + (2 * b.half * c) / (LONG - 1); };
  for (let n = 0; n < DECKS; n++) across(world.spans[n].X).forEach(([Y, up], r) => { for (let c = 0; c < LONG; c++) { const i = (n * WIDE + r) * LONG + c; deckA.set([0, up, Y, 0.02], i * 4); deckB.set([0, 0, deckAt(n, c)], i * 3); } });
  const deckMesh = mesh(deck, groundMesh.material as ShaderMaterial, 'write');
  function bridge(X0: number) {
    let any = false;
    for (let n = 0; n < DECKS; n++) { const near = Math.abs(world.spans[n].X - X0) < world.spans[n].half + 400; any ||= near; for (let c = 0; c < LONG; c++) { const dx = near ? deckAt(n, c) - X0 : 9999; for (let r = 0; r < WIDE; r++) deckA[((n * WIDE + r) * LONG + c) * 4] = dx; } }
    deckMesh.visible = any && groundMesh.visible; deckAttr.needsUpdate = any;
  }

  const plane = new PlaneGeometry(1, 1), things = new InstancedBufferGeometry(), names = ['a', 'b', 'c', 'd', 'e', 'f', ...(year ? ['g'] : [])], data = names.map(() => new Float32Array(MANY * 4));
  things.index = plane.index; things.setAttribute('position', plane.getAttribute('position'));
  const attrs = data.map((d, i) => { const x = new InstancedBufferAttribute(d, 4); x.usage = DynamicDrawUsage; things.setAttribute(names[i], x); return x; });
  const thing = { look, map: { value: map }, haze: v3(), night: v3(), time: num(), day: num() }, thingMesh = mesh(things, seasonal(material(code.thingVertex, code.thingFragment, thing)), 'test');
  let count = 0;
  const put = (i: number, x: number, y: number, z: number, w: number) => { const d = data[i], o = count * 4; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = w; };
  const scene = new Scene(); for (const m of meshes) scene.add(m);
  const set = (u: { value: Vector3 }, c: Rgb, k = 1) => u.value.set(c[0] * k, c[1] * k, c[2] * k);
  let snowing = true;

  function draw(t: number) {
    const s = line.way(t), v = line.speed(t), view = cameraAt(j, line, t), sees = weather(j, line, t, s), { dawn, clouds, aurora } = sees;
    const go = (cameraAt(j, line, t + 0.05).X - cameraAt(j, line, t - 0.05).X) / 0.1;
    // ---- light
    set(sky.low, sees.low); set(sky.high, sees.high); sky.horizon.value = view.horizon;
    set(sky.blush, lerp3([0, 0, 0], [0.30, 0.135, 0.075], dawn * (1 - 0.5 * clouds)));
    const drift = [-0.16 * t, -0.05 * t], cell = drift.map((d) => Math.floor(-d / 26));
    sky.starCell.value.set(cell[0] + 1400, cell[1] + 900); sky.starShift.value.set(-drift[0] - cell[0] * 26, -drift[1] - cell[1] * 26);
    sky.stars.value = 1 - 0.35 * sees.glow; sky.time.value = t; sky.dawn.value = dawn;
    const moonY = view.horizon - 390 + 0.045 * t - 0.0000025 * t * t; sky.moon.value.set(1560 - 0.16 * t, moonY, 21, 1);
    sky.clouds.value = clouds; sky.cloudShift.value.set(-t * 0.0021 + s * 0.000012, t * 0.0004 + 31);
    set(sky.cloudLit, lerp3([0.30, 0.335, 0.47], [0.66, 0.66, 0.78], dawn)); set(sky.cloudDark, lerp3([0.085, 0.10, 0.175], [0.30, 0.36, 0.52], dawn));
    sky.aurora.value = aurora * 1.35; set(sky.cityGlow, [0.24, 0.155, 0.085], sees.glow * (0.45 + 0.55 * clouds));
    const light: Rgb = [sees.light[0], sees.light[1] + 0.07 * aurora, sees.light[2]];
    set(ground.snow, lerp3([0.50 * light[0], 0.575 * light[1] + 0.05 * aurora, 0.80 * light[2]], [0.74, 0.81, 0.94], dawn)); set(ground.shade, lerp3([0.17, 0.215 + 0.03 * aurora, 0.385], [0.40, 0.48, 0.67], dawn));
    set(ground.haze, sees.haze); ground.sight.value = sees.sight * 1.7; set(ground.skyLow, sees.low); set(ground.skyHigh, sees.high); set(ground.glow, [0.02, 0.26, 0.14], aurora); ground.time.value = t;
    ground.blur.value = (Math.abs(go) * F) / view.far / 60; ground.view.value.set(view.far, view.eye, view.horizon);
    ground.train.value.set(s + FRONT - view.X, train.long, 1 - 0.6 * dawn); ground.second.value = world.doubled - view.X;
    const passing = j.trains.map((m) => line.x(m.at) + FRONT + m.speed * (t - line.time(m.at))).find((x) => Math.abs(x + 60 - view.X) < 0.72 * view.far + 160); ground.other.value.set(passing === undefined ? 9e5 : passing - view.X, passing === undefined ? 9e5 : passing - view.X + coachAt(3) + 13);
    const now = year?.(view.X), lampsOn = now ? 1 - 0.8 * smooth(0.55, 1, now.day) : 1; if (now) sunlight(now, view.X, view.horizon, sees);
    train.shine(t, sees.place, shine); shineMap.needsUpdate = true;
    set(thing.haze, sees.haze); set(thing.night, now ? lerp3(light, now.light, now.day) : light); thing.time.value = t;

    // ---- the land, the train, the people
    lay(view.X); bridge(view.X);
    const items = world.view(view.X, view.far, t), lamps = items.filter((i) => i.kind === 1 && i.pool), air = clamp(sees.snow * 0.8 + 0.12);
    train.put(items, view.X, view.far, t, s, v, sees.place, light, people.door(t), air);
    people.put(items, t, view.X, 0.72 * view.far + 2, s, v, (X, Y) => {
      if (Y > 0.1) return [0.86, 0.70, 0.54];
      let r = light[0] * 0.50, g = light[1] * 0.53, b = light[2] * 0.62;
      for (const i of lamps) { if (Math.abs(i.X - X) > 26 || i.Y > 0) continue; const k = 0.80 / (1 + ((i.X - X) ** 2 + (i.Y - Y) ** 2) / 30); r += i.tint[0] * k; g += i.tint[1] * k; b += i.tint[2] * k; }
      return [r + 0.12, g + 0.08, b + 0.04];
    });
    // the rails, along the whole picture; those under a train lie in its shadow
    const steel: Rgb = [0.30 + 0.62 * thing.night.value.x, 0.30 + 0.62 * thing.night.value.y, 0.30 + 0.62 * thing.night.value.z], left = view.X - 0.8 * view.far - 20, right = view.X + 0.8 * view.far + 20, nose = s + FRONT - 0.6, cover = now?.cover ?? 1;
    const rail = (a: number, b: number, Y: number, k: number, end = 0) => { if (b > a) items.push({ X: (a + b) / 2, Y, up: -RAIL, w: b - a, h: RAIL + 0.01, kind: 9, tint: [steel[0] * k, steel[1] * k, steel[2] * k], snow: cover, side: end }); };
    rail(left, right, WHEEL, 1);
    const [a, b] = [clamp(nose - train.long, left, right), clamp(nose, left, right)]; rail(left, a, WHEEL + GAUGE, 0.85); rail(a, b, WHEEL + GAUGE, 0.34); rail(b, right, WHEEL + GAUGE, 0.85);
    // between the wheels one does not see through to the bright ground behind
    const under = (from: number, to: number, Y: number) => { if (to > left && from < right) items.push({ X: (from + to) / 2, Y: Y + 2.6, up: -0.25, w: to - from, h: 1.15, kind: 9, tint: [0.10 * steel[0], 0.10 * steel[1], 0.13 * steel[2]], alpha: 0.86, phase: 1, side: 0.6 / (to - from) }); };
    under(nose - train.long + 1.2, nose, 0); if (passing !== undefined) under(passing + 0.6, passing + coachAt(3) + 13, APART);
    if (left < world.doubled) for (const Y of [0, GAUGE]) { const to = Math.min(right, world.doubled); rail(left, to, APART + WHEEL + Y, 0.85, to < right ? Math.min(0.9, 40 / (to - left)) : 0); }
    if (snowing) snowfall(items, t, view.X, view.far, view.eye, go, sees.snow);
    if (now && snowing) air4(items, t, view.X, view.far, view.eye, go, now, s, v);
    // light thrown ahead of the engine
    const beam = s + FRONT;
    for (const [d, r, k] of [[7, 6, 0.55], [17, 9, 0.42], [33, 14, 0.28]]) lamps.unshift({ X: beam + d, Y: 0, w: 0, h: 0, kind: 1, tint: [k, k * 0.92, k * 0.76], pool: r });
    let pool = 0;
    for (const i of lamps.filter((l) => Math.abs(l.X - view.X) < 0.72 * (view.far + l.Y) + 30).sort((p, q) => Math.abs(p.X - view.X) - Math.abs(q.X - view.X)).slice(0, POOLS)) { pools[pool].set(i.X - view.X, i.Y, i.pool!, 0.62 * (1 - 0.72 * dawn) * lampsOn); poolColor[pool++].set(...i.tint); }
    for (let k = pool; k < POOLS; k++) pools[k].w = 0;
    count = 0;
    items.sort((p, q) => q.Y - p.Y);
    for (const i of items) {
      if (count >= MANY) break;
      const z = view.far + i.Y; if (z < 6.6) continue;
      const x = px(view, i.X, z), up = i.up ?? world.height(i.X, i.Y), y = py(view, up, z) + (i.kind === 0 && i.up === undefined ? 1.5 : 0), w = (i.w * F) / z, h = (i.h * F) / z, [u, o] = i.at ?? [0.5, 1];
      const smear = i.turn ? 0 : Math.abs(((go - (i.own ?? 0)) * F) / z / 30) * 0.5, big = Math.max(w, i.turn ? h : 0);
      if (x + big + smear < 0 || x - big - smear > W || y + h * (1 - o) + (i.turn ? h : 0) < 0 || y - h > H) continue;
      const sp = i.s as Drawing | undefined, fog = 1 - Math.exp(-z / (sees.sight * (i.hill ? 3.6 : 1.7)));
      // what comes too near to the camera thins out before it would be in the lens
      const alpha = (i.alpha ?? 1) * (i.kind === 0 && i.Y < -8 ? smooth(9, 15, z) : 1);
      put(0, x, y, w, h);
      if (sp) { const u0 = (sp.x + 0.5) / PAGE, u1 = (sp.x + sp.w - 0.5) / PAGE; put(1, i.flip ? u1 : u0, (sp.y + 0.5) / PAGE, i.flip ? u0 : u1, (sp.y + sp.h - 0.5) / PAGE); } else put(1, i.flip ? 1 : 0, 0, i.flip ? 0 : 1, 1);
      put(2, sp?.page ?? 0, i.kind, Math.max(6.01, z * (i.kind === 1 || i.kind === 5 || i.kind === 6 ? 0.96 : 0.985)), fog);
      const dim = i.kind === 1 ? (now ? mix(1, lampsOn, i.pool ? 0.7 : 0.9) : 1) * (1 - fog * 0.55) * (i.blink === undefined ? 1 : smooth(0.35, 0.65, 0.5 + 0.5 * Math.sin(6.2832 * (t * 0.8 + i.blink * 0.5)))) : 1;
      put(3, i.tint[0] * dim, i.tint[1] * dim, i.tint[2] * dim, alpha);
      // trees and people beside the train get some of its light
      const beside = i.s && i.kind === 0 && i.lit === undefined && Math.abs(i.Y) > 3 && Math.abs(i.Y) < 30 && i.X < beam && i.X > beam - train.long ? 0.42 / (1 + (Math.abs(i.Y) / 11) ** 2) : 0;
      put(4, i.kind === 4 || i.kind === 6 || i.kind === 1 || i.kind === 5 ? 0 : smear, i.foot ?? 0, i.side ?? 0, i.phase ?? 0);
      put(5, i.flip && i.kind === 5 ? 1 - u : u, o, i.turn ?? 0, i.kind === 6 ? i.w : i.lit ?? beside);
      if (year) put(6, i.skin ?? 0, i.snow ?? 1, i.hue ?? 0, i.own4 ?? 0);
      count++;
      const over = i.sign === undefined ? undefined : i.sign < 0 ? signs.hands(line.clock(t)) : signs.name(i.sign);
      if (over && count < MANY) {
        // where the board is in the drawing of the sign, and the face in that of the clock
        const [cx, cy, high] = i.sign! < 0 ? [0.5, 1 - 3.25 / 3.9, 0.88 / 3.9] : [0.5, 1 - 2.27 / 3.1, 0.62 / 3.1], oh = h * high, ow = (oh * over.w) / over.h;
        put(0, x + (cx - 0.5) * w, y - h + cy * h, ow, oh); put(1, (over.x + 0.5) / PAGE, (over.y + 0.5) / PAGE, (over.x + over.w - 0.5) / PAGE, (over.y + over.h - 0.5) / PAGE);
        put(2, over.page, 7, z * 0.98, fog); put(3, 1, 1, 1, 1); put(4, smear, 0, 0, 0); put(5, 0.5, 0.5, 0, 0); if (year) put(6, 0, 1, 0, 0); count++;
      }
    }
    things.instanceCount = count;
    for (const x of attrs) { x.clearUpdateRanges(); x.addUpdateRange(0, count * 4); x.needsUpdate = true; }
  }

  /** The light of another season than winter over that of the night. */
  function sunlight(now: Season, X: number, horizon: number, sees: ReturnType<typeof weather>) {
    const k = now.day, to = (u: { value: Vector3 }, c: Rgb, share = k) => u.value.lerp(new Vector3(...c), share), scale = (c: Rgb, by: number): Rgb => [c[0] * by, c[1] * by, c[2] * by], half = lerp3(now.low, now.high, 0.5);
    // clouds take most of the colour away
    const dull = 0.45 * smooth(0.5, 0.95, sees.clouds), grey = (c: Rgb): Rgb => { const l = 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2]; return lerp3(c, [l * 0.86, l * 0.90, l], dull); }, low = grey(now.low), high = grey(now.high);
    to(sky.low, low); to(sky.high, high); to(ground.skyLow, low); to(ground.skyHigh, high);
    sees.haze = lerp3(sees.haze, lerp3(low, high, 0.30), k); set(ground.haze, sees.haze);
    to(sky.cloudLit, scale(lerp3(low, [1, 0.96, 0.92], 0.35), 1.02)); to(sky.cloudDark, scale(grey(half), 0.72));
    to(ground.snow, scale(now.light, 0.93)); to(ground.shade, scale(lerp3(now.light, now.high, 0.6), 0.74));
    sky.dawn.value = Math.max(sky.dawn.value, k); sky.moon.value.w = 1 - smooth(0.05, 0.5, k); sky.stars.value *= 1 - smooth(0.1, 0.7, k);
    const clear = 1 - smooth(0.45, 0.9, sees.clouds), power = k * clear * smooth(-90, 30, now.sun + 40);
    sky.sun.value.set(now.sunX, horizon - now.sun, 24, power); sky.sunTone.value.set(1.0, 0.60, 0.26);
    thing.day.value = k; ground.sunAt.value.set(now.sunX, 0, power); ground.train.value.z = 1 - 0.75 * k;
    const p = year!(X - 300), q = year!(X + 300), of = (s: Season) => [s.cover, s.hue, s.rain, clamp(s.falling * 1.2 + 0.7 * smooth(0.35, 0.6, s.hue) * (1 - s.leaf))], a = of(now), n0 = of(p), n1 = of(q);
    ground.year.value.fromArray(a); ground.yearNext.value.fromArray(n1.map((x, i) => (x - n0[i]) / 600)); set(ground.grass, now.grass);
  }
  /** Rain, leaves in the wind and behind the train, mist over the meadows. */
  function air4(out: Item[], t: number, X0: number, far: number, eye: number, go: number, now: Season, s: number, v: number) {
    const light = lerp3([0.40, 0.46, 0.62], now.light, now.day);
    const rain = Math.round(2600 * now.rain);
    for (let i = 0; i < rain; i++) {
      const r = (k: number) => hash(i, k, 911), z = 8 + 70 * r(0) ** 1.2, wide = z * (1.5 + 0.5 * r(1)), high = z * 0.9 + 2, fall = 8.4 + 1.6 * r(7), wind = 1.6;
      const X = 7919 * r(2) - X0 - wind * t, Y = 977 * r(6) + fall * t, kx = Math.floor(X / wide), ky = Math.floor(Y / high), dx = X - kx * wide - wide / 2, dy = Y - ky * high;
      // a drop draws the way it goes while the shutter is open
      const side = -(go + wind) / 45, down = fall / 45, long = Math.hypot(side, down), size = 0.006 + 0.0006 * z;
      out.push({ X: X0 + dx, Y: z - far, w: long * 1.6, h: size * 2, up: eye + z * 0.42 - dy, at: [0.5, 0.5], turn: Math.atan2(down, -side) * -1, kind: 4, tint: [0.62 * light[0] + 0.12, 0.68 * light[1] + 0.12, 0.80 * light[2] + 0.12], alpha: 0.34 * now.rain ** 0.3 });
    }
    // each leaf falls its own way: it swings, turns and glints
    const gold = (k: number): Rgb => { const c = lerp3([1.0, 0.76, 0.24], [0.92, 0.38, 0.14], k); return [c[0] * light[0], c[1] * light[1], c[2] * light[2]]; };
    for (let i = 0; i < Math.round(420 * now.falling); i++) {
      const r = (k: number) => hash(i, k, 921), z = 11 + 60 * r(0), wide = z * (1.5 + 0.5 * r(1)), high = z * 0.9 + 2, sway = Math.sin(t * (1.4 + r(4)) + 6.28 * r(5));
      const X = 7919 * r(2) - X0 - (1.1 + 0.8 * r(3)) * t + 0.5 * sway, Y = 977 * r(6) + (0.9 + 0.5 * r(7)) * t + 0.12 * Math.cos(2 * (t * (1.4 + r(4)) + 6.28 * r(5))), kx = Math.floor(X / wide), ky = Math.floor(Y / high);
      const long = 0.10 + Math.abs(go) / 60, flat = 0.35 + 0.65 * Math.abs(Math.sin(t * (2.3 + 2 * r(8)) + 6.28 * r(9)));
      out.push({ X: X0 + X - kx * wide - wide / 2, Y: z - far, w: long, h: 0.12 * flat + 0.03, up: eye + z * 0.42 - (Y - ky * high), at: [0.5, 0.5], kind: 4, tint: gold(r(10)), alpha: clamp(0.95 * Math.sqrt(0.13 / long), 0.3, 1) * (1 - smooth(7, 17, eye + z * 0.42 - (Y - ky * high))) });
    }
    // the train takes up what lies on the track: each leaf rises where the engine passed it, and settles again
    const stir = smooth(6, 18, v) * smooth(0.25, 0.6, now.falling + 0.5 * now.hue) * (1 - smooth(0.05, 0.3, now.cover)), front = s + FRONT, step = 0.62;
    if (stir > 0.02) for (let k = Math.floor((front - 330) / step); k <= front / step; k++) {
      const x = k * step; if (Math.abs(x - X0) > 0.72 * far + 4) continue;
      const r = (n: number) => hash(k, n, 931), age = (front - x) / Math.max(v, 1) - 0.4 * r(0), life = 2.2 + 4 * r(1); if (r(2) > stir * 0.75 || age <= 0 || age > life) continue;
      const u = age / life, up = -0.4 + (0.5 + 2.1 * r(3) ** 2) * Math.sin(Math.PI * Math.min(1, u ** 0.6)), y = -1.6 - 2.4 * r(4) * u ** 0.5;
      out.push({ X: x + v * 0.35 * (1 - Math.exp(-age * 1.4)) * r(5) + 0.4 * Math.sin(age * 5 + 6 * r(6)), Y: y, w: 0.13 + 0.10 * r(7), h: 0.07 + 0.08 * Math.abs(Math.sin(age * 7 + 9 * r(8))), up, at: [0.5, 0.5], kind: 4, tint: gold(r(9)), alpha: 0.95 * smooth(0, 0.08, u) * (1 - smooth(0.8, 1, u)) });
    }
    if (now.mist > 0.02) {
      const tint = lerp3(lerp3([0.20, 0.25, 0.38], now.low, 0.75 * now.day), now.light, 0.18 * now.day);
      for (let row = 0; row < 7; row++) {
        const Y = [34, 52, 78, 115, 170, 250, 380][row], cell = 46 + Y * 0.5, reach = 0.72 * (far + Y) + cell;
        for (let k = Math.floor((X0 - reach) / cell); k <= (X0 + reach) / cell; k++) {
          const r = (n: number) => hash(k, row, n, 941), dense = smooth(0.30, 0.75, 0.5 + 0.5 * noise(k * cell / 260, 942 + row) + 0.25 * (r(0) - 0.5)); if (dense < 0.02) continue;
          const X = (k + r(1)) * cell + 3 * Math.sin(t / 19 + 6 * r(2)), w = cell * (1.6 + 1.1 * r(3)), h = (3.4 + 3.4 * r(4)) * (1 + Y / 300);
          out.push({ X, Y, w, h, up: world.height(X, Y) + 0.9 + 0.8 * r(5), at: [0.5, 0.5], kind: 3, tint, alpha: 0.6 * now.mist * dense });
        }
      }
    }
  }

  /** Flakes hang in the air and the camera runs through them. */
  function snowfall(out: Item[], t: number, X0: number, far: number, eye: number, go: number, amount: number) {
    const n = Math.round(3000 * amount);
    for (let i = 0; i < n; i++) {
      const r = (k: number) => hash(i, k, 901), z = 9 + 78 * r(0) ** 1.15, wide = z * (1.5 + 0.5 * r(1)), high = z * 0.9 + 1.2;
      const X = 7919 * r(2) - X0 - (0.5 + 0.5 * r(3)) * t + 0.35 * Math.sin(t * (0.5 + r(4)) + 6.28 * r(5)), Y = 977 * r(6) + (0.75 + 0.55 * r(7)) * t;
      const kx = Math.floor(X / wide), ky = Math.floor(Y / high), dx = X - kx * wide - wide / 2, dy = Y - ky * high, size = 0.012 + 0.014 * hash(i, kx, ky, 902), long = size + (Math.abs(go) / 30) * 0.22, soft = clamp(0.10 / long, 0.12, 1);
      out.push({ X: X0 + dx, Y: z - far, w: long * 2, h: size * 2, up: eye + z * 0.42 - dy, at: [0.5, 0.5], kind: 4, tint: [0.80, 0.85, 0.98], alpha: 0.75 * Math.pow(soft, 0.72) });
    }
  }

  const config = journeyShell(j), parts: Record<string, Mesh[]> = { sky: [skyMesh], ground: [groundMesh, deckMesh], 'land and train': [thingMesh] };
  config.layers = Object.keys(parts).map((id, i) => ({ id, z: i } as SceneConfig['layers'][number]));
  return {
    config, line,
    renderFrame(t) { draw(clamp(t, 0, j.seconds)); renderer.clear(); renderer.render(scene, camera); },
    setLayerVisible(id, visible) { for (const m of parts[id] ?? []) m.visible = visible; },
    setFxVisible(type, visible) { if (type === 'snow') snowing = visible; },
    setFinishVisible() {},
    setView(x, y, zoom) { look.value.set(W / 2 + x, H - y, zoom); },
    look(t) { const s = line.way(t); return { t, s, v: line.speed(t), place: line.place(s), held: world.held(), drawn: count, view: cameraAt(j, line, t), pages: (map.image as { depth: number }).depth, door: doorAt(line, t) }; },
    dispose() { for (const m of meshes) { m.geometry.dispose(); (m.material as ShaderMaterial).dispose(); } map.dispose(); shineMap.dispose(); renderer.dispose(); },
  };
}
