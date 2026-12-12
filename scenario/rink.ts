/** The ice rink version of a square. Same layout as scenes/2d/exterior/city-ice-rink.ts, with people and setting from the scenario. */
import type { Figure, FigureLook, FigureMove, Rink } from '../engine/figure-types.ts';
import type { Fx, Motion, Placement } from '../engine/types.ts';
import { atmosphere, Row, street, type Composed } from './compose.ts';
import { carriageLook, dogBeside, dogLook, driveCarriage, standWithDog, walkDogFrom } from './animals.ts';
import { heightOf, idle, skating, standing, walking, wave } from './people.ts';
import type { Look, Scenario } from './schema.ts';
import { strides } from '../engine/gait.ts';

const rink: Rink = {
  layer: 'square', x: 0, y: 430, radius: 850, edge: 900, riser: 22, tilt: 0.36, entry: -153, exit: -27,
  arrive: [[-1105, 34], [-1050, 24], [-975, -40], [-932, -170], [-915, -290]], leave: [[915, -290], [932, -170], [975, -40], [1050, 24], [1105, 34]],
};
const planeY = (depth: number) => rink.y + rink.tilt * depth;
const FOOT = rink.y - rink.tilt * rink.edge - rink.riser, W = 2700, H = 1519;

/** Lanes of the ice: radius, rounds per loop and how many single skaters fit. Couples take the middle of a lane too. */
const lanes = [{ radius: 430, laps: 5, room: 4 }, { radius: 570, laps: 4, room: 5 }, { radius: 706, laps: 3, room: 6 }];

export function composeRink(s: Scenario, problems: string[]): Composed {
  const placements: Placement[] = [], fx: Fx[] = [], figures: Figure[] = [];
  const put = (asset: string, x: number, depth: number, extra: Partial<Placement> = {}) => placements.push({ asset, layer: 'square', x, y: planeY(depth) - rink.riser, z: -planeY(depth), ...extra });

  // ---- around the square
  const layers = { sky: 'sky', far: 'sky', houses: 'city', square: 'square', air: 'air' };
  if (s.setting.background === 'street' && s.buildings.length) { const row = street(s, W, 842, 'city', 0.62); placements.push(...row.placements); fx.push(...row.fx); }
  else placements.push({ asset: 'architecture/rooftops', params: { seed: 8 }, layer: 'city', x: 0, y: 800, scale: 0.95 });
  [-1330, -1010, -690, 690, 1010, 1330].forEach((x, i) => placements.push({ asset: 'nature/light-tree', params: { seed: 2 + i, height: 400 }, layer: 'back', x, y: 826, z: -826, scale: 0.92, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.3, cycles: 15 + i, size: 44 }] }));
  for (const x of [-1170, -520, 520, 1170]) placements.push({ asset: 'props/globe-lamp', layer: 'back', x, y: 812, z: -812, scale: 0.86 });

  // ---- rink, podium, tree, huts
  const rail = (from: number, to: number) => placements.push({ asset: 'architecture/rink-rail', params: { from, to }, layer: 'square', x: 0, y: FOOT, z: -planeY(880 * Math.sin(((from + 8) * Math.PI) / 180)) });
  placements.push({ asset: 'architecture/ice-rink', params: { gates: [rink.entry, rink.exit] }, layer: 'square', x: 0, y: FOOT, z: -6000 });
  for (let a = -15; a < 195; a += 15) rail(a, a + 15);
  for (let a = -141; a < -39; a += 17) rail(a, a + 17);
  placements.push({ asset: 'architecture/round-podium', layer: 'square', x: 0, y: rink.y - rink.tilt * 160, z: -rink.y, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.25, cycles: 18, size: 30 }] });
  placements.push({ asset: 'nature/christmas-tree', params: { height: 590, width: 320, foot: false, seed: 9 }, layer: 'square', x: 0, y: rink.y + 44, z: -rink.y + 0.1, motions: [{ part: 'lights', kind: 'twinkle', amount: 0.4, cycles: 24, size: 34 }] });
  put('architecture/rink-hut', -1180, -190, { params: { goods: 'skates', sign: 'SKRIDSKOR' }, motions: [{ part: 'head', kind: 'gesture', degrees: 6, at: [6, 33], duration: 5, hold: 0.6 }] });
  put('architecture/rink-hut', 1180, -190, { params: { goods: 'cocoa', sign: 'CHOKLAD', seed: 2 }, motions: [{ part: 'head', kind: 'gesture', degrees: -6, at: [17, 46], duration: 5, hold: 0.6 }] });
  put('props/gate-sign', -852, -262, { params: { text: 'IN', arrow: 'right' }, y: planeY(-262) });
  put('props/gate-sign', 852, -262, { params: { text: 'UT', arrow: 'right', tone: 0 }, y: planeY(-262) });
  put('furniture/park-bench', -1120, -650);
  put('furniture/park-bench', 1120, -650);

  // ---- people who watch: front groups stand before the rink, others behind it
  let seed = 3;
  const far = new Row(1500), near = new Row(1250);
  s.groups.filter((g) => g.doing === 'watching' || g.doing === 'with-dog').forEach((g, i) => {
    const front = g.row === 'front', leash = g.doing === 'with-dog', pet = g.dog && !leash ? 80 : 0, at = (front ? near : far).place(leash ? 190 : 74 * g.members.length + 20 + pet, g.side);
    if (at === null) { problems.push(`There is no room for watching group ${i + 1}. Use fewer.`); return; }
    const x = at + pet / 2, spot = { y: planeY(front ? -985 : 925) - rink.riser, scale: 1 - (front ? -985 : 925) * 0.000118 };
    if (leash) { if (g.dog && g.members[0]) { const { seed: own, ...look } = standing(g.members[0], (seed += 4)); placements.push(standWithDog({ ...look, beard: g.members[0].beard, look: 0.6, ...dogLook(g.dog), seed: own % 50 }, { ...spot, x: x - 50 }, idle(own))); } return; }
    if (g.dog) { const { dogColor, dogAccent, ...dog } = dogLook(g.dog); placements.push(dogBeside({ ...dog, color: dogColor, accent: dogAccent, pose: 'sit', seed: i + 2 }, { ...spot, x: x - 37 * g.members.length - 34 })); }
    g.members.slice(0, 3).forEach((m, j, all) => {
      const n = (seed += 4), k = heightOf(m, n) / 170, depth = (front ? -985 : 925) - (j % 2) * 6, at = [6 + i * 7, 35 + i * 4];
      const motions: Motion[] = [...idle(n), ...(j === 0 ? wave(at) : [])];
      put('characters/townsperson', x + (j - (all.length - 1) / 2) * 62, depth, { params: standing(m, n, front ? { view: 'back' } : { look: x > 0 ? -0.4 : 0.4 }), scale: 1 - depth * 0.000118, shadow: 27 * k, motions });
    });
  });
  // the carriage has its own lane between the pavement and the people who watch
  if (s.carriage) placements.push(driveCarriage(carriageLook(s.carriage), { layer: 'back', y: 766, scale: 0.86, right: s.carriage.direction === 'right', offset: 0.3, pace: 5400 }));
  s.walkers.slice(0, 4).forEach((q, i) => q.members.slice(0, 3).forEach((m, j) => {
    const n = (seed += 4), k = heightOf(m, n) / 170, right = q.direction === 'right', pace = 3700, y = (right ? 806 : 796) - (j % 2) * 4, offset = (0.12 + i * 0.24 + j * 0.013) % 1;
    if (q.dog && j === Math.min(3, q.members.length) - 1) { placements.push(walkDogFrom(m, q.dog, n, { layer: 'back', y, scale: 0.84, right, offset, pace })); return; }
    placements.push({ asset: 'characters/walker', params: walking(m, n), layer: 'back', x: right ? -pace / 2 : pace / 2, y, z: -y, scale: 0.84, flip: !right, shadow: 27 * k, travel: { distance: right ? pace : -pace, cycles: 1, offset, gait: { cycles: strides(pace, 0.84, k), armDegrees: m.carries === 'present' ? 0 : m.carries === 'nothing' ? 19 : 9, level: ['handR'] } } });
  }));

  // ---- skaters
  const add = (look: FigureLook, move: FigureMove) => figures.push({ look, move, seed: figures.length * 5 + 3 });
  const strokes = (radius: number, laps: number, child: boolean) => Math.round((2 * Math.PI * radius * laps) / (child ? 215 : 330));
  const units: { people: { look: Look; n: number; style: string }[] }[] = [];
  for (let i = 0; i < s.skaters.length; i++) {
    const one = (q: number) => ({ look: s.skaters[q].look, n: 7 + q * 4, style: s.skaters[q].style });
    if (s.skaters[i].style === 'pirouettes') add({ ...skating(s.skaters[i].look, 7 + i * 4), skirt: true }, { kind: 'lap', radius: 285, laps: 4, start: 355, strokes: 22, arms: 'out', spins: { at: [10, 40], duration: 4.5, turns: 7 } });
    else if (s.skaters[i].style === 'with-partner' && s.skaters[i + 1]) { units.push({ people: [one(i), one(i + 1)] }); i++; } else units.push({ people: [one(i)] });
  }
  // couples go outside, where the curve is gentle; then fill the lanes evenly
  units.sort((a, b) => b.people.length - a.people.length);
  const lane: (typeof units)[] = [[], [], []];
  units.forEach((u, i) => { const order = u.people.length > 1 ? [2, 1] : [i % 3, (i + 1) % 3, (i + 2) % 3], free = order.find((q) => lane[q].length < lanes[q].room); if (free === undefined) problems.push('There are too many skaters for the ice.'); else lane[free].push(u); });
  lane.forEach((list, q) => list.forEach((u, i) => {
    const { radius, laps } = lanes[q], start = 20 + q * 33 + (i * 360) / list.length, kids = u.people.map((p) => p.look.age === 'child');
    const height = Math.round(Math.min(...u.people.map((p) => heightOf(p.look, p.n))) * 0.5) + (kids.includes(true) ? 12 : 0);
    u.people.forEach((p, j) => {
      const pair = u.people.length > 1, r = pair ? radius + (j ? 26 : -26) : radius;
      add(skating(p.look, p.n), { kind: 'lap', radius: r, laps, start, strokes: strokes(radius, laps, kids[j]), arms: p.style === 'hands-behind-back' ? 'back' : p.style === 'arms-out' ? 'out' : 'swing', ...(pair ? { hold: { side: j ? 'left' : 'right', gap: 52, height } as const } : {}) });
    });
  }));
  s.visitors.slice(0, 6).forEach((v, i) => add(skating(v, 11 + i * 4), { kind: 'visit', offset: i * 10, laps: 1, radius: 806, arms: 'swing' }));
  // someone laces skates on the left bench, someone rests on the right one
  if (s.visitors[0]) add({ ...skating(s.visitors[s.visitors.length - 1], 31) }, { kind: 'sit', x: -1120, depth: -662, yaw: -82, act: 'lace' });
  if (s.visitors[1]) add({ ...skating(s.visitors[1], 35) }, { kind: 'sit', x: 1120, depth: -662, yaw: -96, act: 'rest' });

  // ---- light
  const hutLight = (x: number): Fx[] => [{ type: 'light', layer: 'square', z: -5800, x, y: 318, width: 620, height: 210, opacity: 0.75 }, { type: 'light', layer: 'square', z: -planeY(-190) + 0.2, x, y: 470, width: 520, height: 380, opacity: 0.28 }];
  const night = { dusk: 0.6, evening: 0.75, 'late-night': 0.88 }[s.setting.hour];
  fx.push(
    ...atmosphere(s, W, H, 842, layers),
    { type: 'gradient', layer: 'square', z: -9000, x: 0, y: 420, width: W + 700, height: 900, color: 'color.skyBottom', blend: 'multiply', stops: [[0, 0], [0.22, night * 0.45], [1, night]] },
    { type: 'gradient', layer: 'square', z: -5900, x: 0, y: 420, width: W + 700, height: 900, color: 'color.skyBottom', blend: 'multiply', stops: [[0, 0], [0.2, 0.14], [1, 0.3]] },
    { type: 'light', layer: 'square', z: -5800, x: 0, y: 400, width: 1180, height: 460, opacity: 0.62 }, { type: 'light', layer: 'square', z: -rink.y + 0.2, x: 0, y: 740, width: 640, height: 760, opacity: 0.2 },
    ...hutLight(-1180), ...hutLight(1180), { type: 'steam', layer: 'square', z: -planeY(-190) + 0.3, x: 1285, y: 470, width: 60, height: 120, cycles: 9, opacity: 0.6 },
  );
  return {
    problems,
    scene: {
      name: s.name, style: '2d', theme: s.theme, filter: s.filter, people: s.people, type: 'exterior', loopSeconds: 60, size: { width: 1920, height: 1080 },
      camera: { width: W, depth: 3000, drift: { x: 40, y: 6, cyclesX: 1, cyclesY: 2 } },
      layers: [{ id: 'sky', z: -9000 }, { id: 'city', z: -1100 }, { id: 'back', z: 0 }, { id: 'square', z: 0 }, { id: 'air', z: 0 }],
      placements: [{ asset: 'architecture/plaza', params: { width: W + 600, depth: 880 }, layer: 'back', x: 0, y: -24, z: -10000 }, ...placements], fx, rink, figures,
    },
  };
}
