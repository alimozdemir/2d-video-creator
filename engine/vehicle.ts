/** What a carriage does while it is pulled: wheels roll over the ground they cover, the shafts follow the horse, the coach rocks a little. */
import { Matrix4 } from 'three';
import { walkingTrunk, type Animal } from './animals.ts';
import type { Vec } from './gait.ts';
import { onTrunk } from './quadruped.ts';
import type { Placement } from './types.ts';

const named = (art: string, pattern: RegExp) => [...new Set([...art.matchAll(/data-rig="([^"]+)"/g)].map((m) => m[1]).filter((q) => pattern.test(q)))];
export const vehicleParts = (art: string): string[] => named(art, /^(wheel[A-Z]+|shaft[A-Z]?|coach|foreL|foreR|armL|armR)$/).filter((q) => art.includes('data-rig="coach"') || /^wheel/.test(q));

/** How far a wheel has turned (radians, clockwise when rolling to the right) after covering `way`. Any error here shows as a sliding wheel. */
export const wheelTurn = (way: number, radius: number) => -way / radius;

export function rollOn(animals: Animal[], p: Placement, scale: number, has: (part: string) => boolean, pivot: (part: string) => Vec, set: (part: string, matrix: Matrix4) => void): ((phase: number, loop: number) => void)[] {
  const travel = p.travel!, paws = travel.paws!, turn = (a: number) => new Matrix4().makeRotationZ(a), out: ((phase: number) => void)[] = [];
  for (const name of ['wheelF', 'wheelB', 'wheelFL', 'wheelBL']) if (has(name)) {
    const radius = pivot(name)[1] - pivot(`${name}-ground`)[1];
    out.push((phase) => { const u = phase * travel.cycles + travel.offset; set(name, turn(wheelTurn((Math.abs(travel.distance) * (u - Math.floor(u))) / scale, radius))); });
  }
  if (!has('coach')) return out;
  const [horse] = animals;
  for (const side of ['', 'L']) if (has(`shaft${side}`)) {
    const at = pivot(`shaft${side}`), tug = pivot(`${horse.name}-tug`), long = tug[0] - at[0];
    out.push((phase) => set(`shaft${side}`, turn(Math.atan2(onTrunk(tug, walkingTrunk(horse, phase * paws.cycles, paws.pace).trunk)[1] - tug[1], long))));
  }
  out.push((phase) => {
    const u = phase * paws.cycles, TAU = Math.PI * 2;
    // the springs give a little each time the horse steps into the collar, and over the stones
    set('coach', turn(0.0035 * Math.sin(2 * TAU * (u - 0.1)) + 0.0025 * Math.sin(TAU * (phase * Math.round(paws.cycles * 0.6) + 0.3))));
    // the driver's hands go along with the horse's mouth
    const nod = Math.cos(2 * TAU * (u - 0.2));
    for (const n of ['L', 'R']) if (has(`arm${n}`)) { set(`arm${n}`, turn(0.03 * nod)); set(`fore${n}`, turn(0.035 * nod)); }
  });
  return out;
}
