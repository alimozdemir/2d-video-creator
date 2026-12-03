/** Moves the animals of a placement: solves their legs, and everything that follows from a step or from standing about. */
import { Matrix4 } from 'three';
import type { Vec } from './gait.ts';
import { progress, riseAndFall } from './motion.ts';
import { leg4Pose, legLength, legNames, stand4Pose, trunkPose, type Carriage4, type Leg4, type LegName, type Species, type Trunk } from './quadruped.ts';
import type { Motion, Placement } from './types.ts';

export interface Animal { name: string; species: Species; legs: Record<LegName, Leg4>; pivot: Vec; span: number; leg: number }

/** Animals in a drawing are known by their legs: `dog-foreR1` belongs to the animal `dog`. The part names say what moves. */
export const animalNames = (art: string): string[] => [...art.matchAll(/data-rig="(\w+)-foreR1"/g)].map((m) => m[1]);
const legParts = (name: string) => legNames.flatMap((leg) => [1, 2, 3, 4].map((i) => `${name}-${leg}${i}`));
const soft = ['neck', 'head', 'ear', 'earL', 'tail', 'mane'] as const;
/** Every part of the animals that the engine moves by itself. */
export const animalParts = (art: string): string[] => animalNames(art).flatMap((name) => [...legParts(name), `${name}-chest`, ...soft.map((q) => `${name}-${q}`).filter((q) => art.includes(`data-rig="${q}"`))]);

export function readAnimal(name: string, pivot: (part: string) => Vec): Animal {
  const legs = Object.fromEntries(legNames.map((leg) => [leg, { hind: leg.startsWith('hind'), joints: [1, 2, 3, 4, 5].map((i) => pivot(`${name}-${leg}${i}`)) }])) as unknown as Record<LegName, Leg4>;
  return { name, species: name.startsWith('horse') ? 'horse' : 'dog', legs, pivot: pivot(`${name}-chest`), span: legs.foreR.joints[0][0] - legs.hindR.joints[0][0], leg: legLength(legs.foreR) };
}

/** Strides of one animal. A second horse keeps the pace but not the step. */
export const strideOf = (animal: Animal, u: number) => u + (/\d$/.test(animal.name) ? 0.36 : 0);
export const walkingTrunk = (animal: Animal, u: number, pace: 'walk' | 'trot'): Carriage4 => trunkPose(strideOf(animal, u), animal.species, pace, animal.leg, animal.span, animal.pivot);

type Set = (part: string, matrix: Matrix4) => void;
const turn = (a: number) => new Matrix4().makeRotationZ(a);

function pose(animal: Animal, trunk: Trunk, legs: Record<LegName, ReturnType<typeof leg4Pose>>, set: Set) {
  // the engine turns every part around its own pivot, and the trunk's pivot is the chest's
  set(`${animal.name}-chest`, new Matrix4().makeTranslation(trunk.go, trunk.rise, 0).multiply(turn(trunk.pitch)));
  for (const leg of legNames) {
    const [x, y] = animal.legs[leg].joints[0], dx = x - trunk.pivot[0], dy = y - trunk.pivot[1], c = Math.cos(trunk.pitch), s = Math.sin(trunk.pitch);
    legs[leg].turns.forEach((a, i) => set(`${animal.name}-${leg}${i + 1}`, i ? turn(a) : new Matrix4().makeTranslation(dx * c - dy * s - dx + trunk.go, dx * s + dy * c - dy + trunk.rise, 0).multiply(turn(a))));
  }
}

/** Returns what to do before each frame. `has` tells whether the drawing has a part. */
export function animateAnimals(animals: Animal[], p: Placement, scale: number, has: (part: string) => boolean, set: Set): ((phase: number, loop: number) => void)[] {
  const paws = p.travel?.paws;
  return animals.map((animal) => {
    const own = (part: string, a: number) => { if (has(`${animal.name}-${part}`)) set(`${animal.name}-${part}`, turn(a)); };
    if (p.travel && paws) {
      const stride = (Math.abs(p.travel.distance) * p.travel.cycles) / paws.cycles / scale;
      for (let i = 0; i < 200; i++) for (const leg of legNames) if (leg4Pose(i / 200, stride, leg, animal.legs[leg], animal.species, paws.pace, walkingTrunk(animal, i / 200, paws.pace).trunk).stretch > 0.999) throw new Error(`${p.asset}: a stride of ${stride.toFixed(0)} cm is too long for the ${animal.name}, raise paws.cycles`);
      return (phase: number) => {
        const u = phase * paws.cycles, c = walkingTrunk(animal, u, paws.pace), at = strideOf(animal, u);
        pose(animal, c.trunk, Object.fromEntries(legNames.map((leg) => [leg, leg4Pose(at, stride, leg, animal.legs[leg], animal.species, paws.pace, c.trunk)])) as Record<LegName, ReturnType<typeof leg4Pose>>, set);
        own('neck', c.neck); own('head', c.head); own('ear', c.ear); own('earL', c.ear * 0.8); own('tail', c.tail); own('mane', c.mane);
      };
    }
    const shifts = (p.motions ?? []).filter((m): m is Extract<Motion, { kind: 'stand' }> => m.kind === 'stand' && m.part === `${animal.name}-chest`);
    return (phase: number, loop: number) => {
      const trunk: Trunk = { go: 0, rise: 0, pitch: 0, pivot: animal.pivot }, raised = Object.fromEntries(legNames.map((leg) => [leg, 0])) as Record<LegName, number>, rests = new Set<LegName>();
      for (const m of shifts) {
        const a = Math.PI * 2 * (phase * m.cycles + (m.phase ?? 0));
        // the weight goes over to the other legs slowly and rests there
        trunk.go += m.amount * Math.tanh(1.8 * Math.sin(a)) / Math.tanh(1.8);
        trunk.rise -= m.amount * 0.3 * Math.sin(a) ** 2;
        for (const step of m.steps ?? []) { const k = riseAndFall(progress(phase, loop, step.at, step.duration), step.hold ?? 0.2); if (k > raised[step.leg]) { raised[step.leg] = k; if (step.rest) rests.add(step.leg); } }
      }
      pose(animal, trunk, Object.fromEntries(legNames.map((leg) => [leg, stand4Pose(animal.legs[leg], animal.species, trunk, raised[leg], rests.has(leg))])) as Record<LegName, ReturnType<typeof leg4Pose>>, set);
    };
  });
}
