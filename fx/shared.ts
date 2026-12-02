import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, type Object3D, type ShaderMaterial } from 'three';
import type { StyleTokens } from '../styles/schema.ts';
import type { Fx } from '../engine/types.ts';
import { roleColor } from '../engine/materials.ts';

export interface FxInstance {
  object: Object3D;
  /** `phase` runs 0..1 over one loop. Effects must look the same at 0 and 1. */
  update(phase: number): void;
}
export type FxOf<T extends Fx['type']> = Extract<Fx, { type: T }>;

/** Many small quads in one draw call. `data` gives each one four numbers per attribute (a, b). */
export function quads(count: number, data: (i: number) => [a: number[], b: number[]], mat: ShaderMaterial): Mesh {
  const plane = new PlaneGeometry(1, 1), geometry = new InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  geometry.setAttribute('uv', plane.getAttribute('uv'));
  const a = new Float32Array(count * 4), b = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { const [x, y] = data(i); a.set(x, i * 4); b.set(y, i * 4); }
  geometry.setAttribute('a', new InstancedBufferAttribute(a, 4));
  geometry.setAttribute('b', new InstancedBufferAttribute(b, 4));
  geometry.instanceCount = count;
  return new Mesh(geometry, mat);
}

export const baseUniforms = (fx: Fx, tokens: StyleTokens, role: string) => ({
  phase: { value: 0 },
  color: { value: roleColor(tokens, fx.color ?? role) },
  opacity: { value: fx.opacity ?? 1 },
});

export const at = <T extends Object3D>(object: T, x: number, y: number): T => { object.position.set(x, y, 0); return object; };

/** Value noise on a lattice that repeats every `period` cells in x and y, so scrolling by whole periods loops. */
export const tileNoise = `
  float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 97.0); }
  float tileNoise(vec2 p, vec2 period) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    vec2 a = mod(i, period), c = mod(i + 1.0, period);
    return mix(mix(hash(a), hash(vec2(c.x, a.y)), f.x), mix(hash(vec2(a.x, c.y)), hash(c), f.x), f.y);
  }`;

/** Breaks up the faint steps that soft gradients show in 8-bit video. Fixed per pixel, so it never moves. */
export const dither = `float dither() { return (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; }`;
