/** Placements for dogs and carriages: the right step for each build, shadows where they stand, and quiet life. Used by scenarios and by hand-written scenes. */
import type { Motion, Placement } from '../engine/types.ts';
import { accents, coats, type Dog, type Scenario } from './schema.ts';
import { walking } from './people.ts';
import { breeds, type BreedName } from '../assets/animals/breeds.ts';
import { dogWalkerLayout } from '../assets/shared/characters/dog-walker.ts';
import { strides } from '../engine/gait.ts';

/** Half length of the shadow under a dog. */
const dogShadow = (breed: BreedName, sits = false) => Math.round(breeds[breed].withers * (breed === 'dachshund' ? 1.1 : sits ? 0.4 : 0.56));
/** Strides of a stroll, per loop. The horse takes about 115 cm with each. */
const HORSE_STRIDE = 114;

/** A dog that sits or stands: it breathes, looks around, flicks an ear, and wags its tail now and then. */
export function dogLife(breed: BreedName, seed: number, sits: boolean): Motion[] {
  const a = (seed * 7) % 14, small = breeds[breed].withers < 45, wag = small ? 10 : 8, rate = small ? 190 : 150;
  return [
    { part: 'dog-chest', kind: 'breathe', amount: 0.014, cycles: 22 + (seed % 5), phase: (seed % 7) / 7 },
    { part: 'dog-tail', kind: 'swing', degrees: wag, cycles: rate, at: [a + 3, a + 22, a + 41], duration: 4 },
    { part: 'dog-neck', kind: 'gesture', degrees: 7, at: [a + 2.4, a + 21.6], duration: 5.5, hold: 0.65 }, { part: 'dog-neck', kind: 'gesture', degrees: -8, at: [a + 33], duration: 5, hold: 0.5 },
    { part: 'dog-head', kind: 'gesture', degrees: 6, at: [a + 3, a + 40.6], duration: 4.4, hold: 0.6 }, { part: 'dog-ear', kind: 'gesture', degrees: 11, at: [a + 12, a + 30], duration: 0.8 },
    ...(sits ? [] : [{ part: 'dog-chest', kind: 'stand', amount: breeds[breed].withers * 0.02, cycles: 2, phase: (seed % 5) / 5, steps: [{ leg: 'foreR', at: [a + 16], duration: 1.4 }] } as Motion]),
  ];
}

/** A horse that waits: it shifts its weight, rests a hind leg, tosses its head now and then and swishes its tail. */
export function horseLife(seed: number, name = 'horse'): Motion[] {
  const a = (seed * 5) % 11;
  return [
    { part: `${name}-chest`, kind: 'breathe', amount: 0.008, cycles: 13 + (seed % 3), phase: (seed % 7) / 7 },
    { part: `${name}-chest`, kind: 'stand', amount: 1.6, cycles: 2, phase: (seed % 5) / 5, steps: [{ leg: 'hindL', at: [a + 8], duration: 13, hold: 0.8, rest: true }, { leg: 'foreR', at: [a + 36], duration: 2.2 }] },
    { part: `${name}-neck`, kind: 'gesture', degrees: 9, at: [a + 4, a + 30.4], duration: 2.2, hold: 0.1 }, { part: `${name}-neck`, kind: 'gesture', degrees: -7, at: [a + 14], duration: 9, hold: 0.7 },
    { part: `${name}-head`, kind: 'gesture', degrees: 8, at: [a + 4.3, a + 30.7], duration: 1.7, hold: 0.1 }, { part: `${name}-mane`, kind: 'gesture', degrees: -5, at: [a + 4.6, a + 31], duration: 1.8, hold: 0 },
    { part: `${name}-ear`, kind: 'gesture', degrees: 16, at: [a + 10, a + 25, a + 44], duration: 1.1, hold: 0.2 }, { part: `${name}-earL`, kind: 'gesture', degrees: 13, at: [a + 10.2, a + 37], duration: 1.1, hold: 0.2 },
    { part: `${name}-tail`, kind: 'swing', degrees: 7, cycles: 46, at: [a + 6, a + 27, a + 45], duration: 3.4 },
  ];
}

interface Way { layer?: string; y: number; z?: number; scale: number; right: boolean; /** 0..1, when in the loop it starts. */ offset: number; /** Ground covered in the whole loop, in view or not. */ pace: number }
const go = ({ layer = 'square', y, z = -y, scale, right, pace }: Way) => ({ layer, y, z, scale, flip: !right, x: right ? -pace / 2 : pace / 2 });

/** Someone who walks a dog across the frame. `params` are those of characters/dog-walker. */
export function walkDog(params: { breed: BreedName; height?: number } & Record<string, unknown>, way: Way): Placement {
  const k = (params.height ?? 170) / 170, at = dogWalkerLayout({ breed: params.breed, pose: 'walk', dogPose: 'stand' }), b = breeds[params.breed], cycles = Math.round(way.pace / way.scale / b.stride);
  return {
    asset: 'characters/dog-walker', params, ...go(way), shadows: [[at.person, 27 * k], [at.dog, dogShadow(params.breed)]],
    // the tail wags to every second step
    motions: [{ part: 'dog-tail', kind: 'swing', degrees: b.withers > 45 ? 6 : 8, cycles: cycles * (b.pace === 'trot' ? 1 : 2) }],
    travel: { distance: way.right ? way.pace : -way.pace, cycles: 1, offset: way.offset, gait: { cycles: strides(way.pace, way.scale, k), armDegrees: 17, calm: 'armR' }, paws: { cycles, pace: b.pace } },
  };
}

/** Someone who stands with a dog at their side. `life` are the person's own motions. */
export function standWithDog(params: { breed: BreedName; dogPose?: 'sit' | 'stand'; height?: number; seed?: number } & Record<string, unknown>, at: { layer?: string; x: number; y: number; z?: number; scale: number }, life: Motion[]): Placement {
  const k = (params.height ?? 170) / 170, dogPose = params.dogPose ?? 'sit', where = dogWalkerLayout({ breed: params.breed, pose: 'stand', dogPose });
  return { asset: 'characters/dog-walker', params: { ...params, pose: 'stand' }, layer: 'square', z: -at.y, ...at, x: Math.round(at.x - where.person * at.scale), shadows: [[where.person, 27 * k], [where.dog, dogShadow(params.breed, dogPose === 'sit')]], motions: [...life, ...dogLife(params.breed, params.seed ?? 1, dogPose === 'sit')] };
}

/** A dog without a leash, for beside someone. */
export const dogBeside = (params: { breed: BreedName; pose: 'sit' | 'stand'; seed?: number } & Record<string, unknown>, at: { layer?: string; x: number; y: number; z?: number; scale: number }): Placement =>
  ({ asset: 'animals/dog', params, layer: 'square', z: -at.y, ...at, shadow: dogShadow(params.breed, params.pose === 'sit'), motions: dogLife(params.breed, params.seed ?? 1, params.pose === 'sit') });

const carriageShadows: [number, number][] = [[126, 84], [-105, 112]];
/** The guests and the driver look about a little. */
const riders = (guests: number, seed: number): Motion[] => [
  { part: 'head', kind: 'gesture', degrees: -4, at: [(seed * 3) % 9 + 5, 33], duration: 5, hold: 0.6 }, { part: 'lights', kind: 'flicker', seed: 60 + seed, strength: 0.08 },
  ...[1, 2].slice(0, guests).flatMap((i): Motion[] => [{ part: `guest${i}-head`, kind: 'gesture', degrees: i === 1 ? 5 : -4, at: [(seed * 5 + i * 9) % 21 + 3, 30 + i * 8], duration: 5.5, hold: 0.65 }, { part: `guest${i}-torso`, kind: 'breathe', amount: 0.01, cycles: 14 + i, phase: i * 0.3 }]),
];
type CarriageLook = { horses?: 1 | 2; guests?: Record<string, unknown>[]; seed?: number } & Record<string, unknown>;

/** A carriage that drives through. The horse walks, the wheels roll. */
export function driveCarriage(params: CarriageLook, way: Way): Placement {
  return {
    asset: 'animals/horse-carriage', params: { ...params, mirrored: !way.right }, ...go(way), shadows: carriageShadows, motions: riders(params.guests?.length ?? 0, params.seed ?? 1),
    travel: { distance: way.right ? way.pace : -way.pace, cycles: 1, offset: way.offset, paws: { cycles: Math.round(way.pace / way.scale / HORSE_STRIDE), pace: 'walk' } },
  };
}
/** A carriage that waits for guests. */
export const parkCarriage = (params: CarriageLook, at: { layer?: string; x: number; y: number; z?: number; scale: number }): Placement =>
  ({ asset: 'animals/horse-carriage', params, layer: 'square', z: -at.y, ...at, shadows: carriageShadows, motions: [...riders(params.guests?.length ?? 0, params.seed ?? 1), ...horseLife(params.seed ?? 1), ...(params.horses === 2 ? horseLife((params.seed ?? 1) + 3, 'horse2') : [])] });

// ---- from the words of a scenario to the params of the drawings
export const dogLook = (dog: Dog) => ({ breed: dog.breed, dogColor: ['usual', 'second', 'third'].indexOf(dog.color), jacket: dog.jacket, dogAccent: accents.indexOf(dog.accent) });
/** A walking group's last member with the dog. `offset` is where that person would be without one. */
export function walkDogFrom(look: Parameters<typeof walking>[0], dog: Dog, seed: number, way: Way): Placement {
  const { hold: _, ...person } = walking(look, seed);
  // the drawing's middle lies between the person and the dog
  return walkDog({ ...person, ...dogLook(dog), seed }, { ...way, offset: (way.offset + (-dogWalkerLayout({ breed: dog.breed, pose: 'walk', dogPose: 'stand' }).person * way.scale) / way.pace) % 1 });
}
export const carriageLook = (c: NonNullable<Scenario['carriage']>) => {
  const sitter = (look: Parameters<typeof walking>[0], seed: number) => { const { height, coat, accent, hat, hair, hairTone, beard } = walking(look, seed); return { height, coat, accent, hat, hair, hairTone, beard }; };
  return { horses: c.horses === 'two' ? 2 as const : 1 as const, horse: c.horse, paint: coats.indexOf(c.color), driver: sitter({ ...c.driver, age: 'adult', carries: 'nothing' }, 5), guests: c.guests.slice(0, 2).map((g, i) => sitter({ ...g, carries: 'nothing' }, 8 + i * 5)), seed: 2 };
};
