/** Everything that can be checked about a scene without drawing it. Used for hand-written scenes and for scenarios. */
import { existsSync } from 'node:fs';
import type { Vec } from '../../engine/gait.ts';
import type { SceneConfig } from '../../engine/types.ts';
import { filterNames } from '../../styles/filters/index.ts';
import { checkCrowd } from './crowd.ts';
import { animalNames, readAnimal, strideOf, walkingTrunk } from '../../engine/animals.ts';
import { legNames } from '../../engine/quadruped.ts';
import { checkFourLegs, checkWalk, checkWheel } from './motion.ts';

const root = new URL('../../', import.meta.url);

export async function checkScene(scene: SceneConfig): Promise<{ problems: string[]; walkers: number; animals: number }> {
  const problems = new Set<string>(checkCrowd(scene)), layers = new Set(scene.layers.map((l) => l.id)), drawn = new Map<string, string>();
  let walkers = 0, animals = 0;
  const note = (text: string) => problems.add(`${scene.name}: ${text}`);
  if (scene.filter && !filterNames.includes(scene.filter)) note(`unknown filter "${scene.filter}"`);
  if (JSON.stringify(scene) !== JSON.stringify(JSON.parse(JSON.stringify(scene)))) note('is not plain data');
  for (const fx of scene.fx) if (!layers.has(fx.layer)) note(`effect ${fx.type} is on unknown layer "${fx.layer}"`);
  for (const p of scene.placements) {
    if (!layers.has(p.layer)) note(`${p.asset} is on unknown layer "${p.layer}"`);
    if ([p.x, p.y, p.scale ?? 1, p.z ?? 0].some((v) => !Number.isFinite(v))) note(`${p.asset} has a position that is not a number`);
    const file = new URL(`assets/${scene.style}/${p.asset}.ts`, root), key = p.asset + JSON.stringify(p.params);
    if (!existsSync(file)) { note(`asset "${p.asset}" does not exist`); continue; }
    if (!drawn.has(key)) drawn.set(key, Object.values(await import(file.href) as Record<string, (q?: object) => string>)[0](p.params));
    const art = drawn.get(key)!;
    if (/NaN|undefined/.test(art)) note(`${p.asset} draws an undefined value with ${JSON.stringify(p.params)}`);
    const parts = new Map([...art.matchAll(/data-rig="([^"]+)" data-pivot="([^"]+)"/g)].map((m) => [m[1], m[2]]));
    for (const part of [...(p.motions ?? []).map((m) => m.part), ...(p.show ?? []), ...(p.hide ?? [])]) if (!parts.has(part)) note(`${p.asset} has no part "${part}"`);
    for (const [, via] of art.matchAll(/ data-tie="([^"]+)"/g)) for (const part of via.split(',')) if (!parts.has(part)) note(`${p.asset} has a rope that is fastened to "${part}", which it does not have`);
    // long things must be out of sight with their whole length when they start again
    if (p.travel) {
      const half = (Number(art.match(/viewBox="\S+ \S+ (\S+)/)![1]) / 2) * (p.scale ?? 1), edge = scene.camera.width / 2 + scene.camera.drift.x * 1.5;
      if (Math.min(Math.abs(p.x), Math.abs(p.x + p.travel.distance)) < edge + half) note(`${p.asset} at y ${p.y} is still in view when it starts or ends its way: it needs ${Math.ceil(edge + half)} cm from the center`);
    }
    if (p.travel?.paws) {
      const { cycles, pace } = p.travel.paws, at = (name: string): Vec => { const [x, y] = parts.get(name)!.split(',').map(Number); return [x, -y]; }, stride = Math.abs(p.travel.distance) * p.travel.cycles / cycles / (p.scale ?? 1);
      for (const animal of animalNames(art).map((name) => readAnimal(name, at))) {
        animals++;
        for (const leg of legNames) for (const text of checkFourLegs(`${animal.name} at y ${p.y}, ${leg}`, leg, animal.legs[leg], stride, animal.species, pace, (u) => walkingTrunk(animal, u - strideOf(animal, 0), pace).trunk)) note(text);
      }
      for (const name of parts.keys()) if (/^wheel[A-Z]+$/.test(name)) for (const text of checkWheel(`${name} at y ${p.y}`, at(name), at(`${name}-ground`), Math.abs(p.travel.distance) / (p.scale ?? 1))) note(text);
    }
    if (!p.travel?.gait) continue;
    walkers++;
    const k = Number(art.match(/<g transform="scale\(([^)]+)\)"/)?.[1] ?? 1);
    const joint = (name: string): Vec => { const [x, y] = parts.get(name)!.split(',').map(Number); return [x * k, -y * k]; };
    const stride = Math.abs(p.travel.distance) * p.travel.cycles / p.travel.gait.cycles / (p.scale ?? 1);
    for (const n of ['L', 'R']) for (const text of checkWalk(`walker at y ${p.y}, leg ${n}`, { hip: joint(`leg${n}`), knee: joint(`shin${n}`), ankle: joint(`foot${n}`) }, stride)) note(text);
  }
  return { problems: [...problems], walkers, animals };
}
