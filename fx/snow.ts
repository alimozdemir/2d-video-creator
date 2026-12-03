import { between, rng } from '../assets/kit.ts';
import { material } from '../engine/materials.ts';
import type { StyleTokens } from '../styles/schema.ts';
import { at, baseUniforms, quads, type FxInstance, type FxOf } from './shared.ts';

const round = `uniform vec3 color; uniform float opacity; varying vec2 vUv; varying float vA;
  void main() { float k = (1.0 - smoothstep(0.55, 1.0, length(vUv))) * vA * opacity; gl_FragColor = vec4(color * k, k); }`;

/** Flakes that fall and swing a whole number of times per loop. Larger ones are nearer and faster. */
export function snow(fx: FxOf<'snow'>, tokens: StyleTokens): FxInstance {
  const r = rng(fx.seed), [small, large] = fx.radius;
  const uniforms = { ...baseUniforms(fx, tokens, 'material.snow.light'), area: { value: [fx.width, fx.height] }, swing: { value: fx.swing } };
  // a: x, start, falls per loop, radius — b: swings per loop, swing offset, opacity, how much the wind moves it
  const mesh = quads(fx.count, () => {
    const near = r() ** 2;
    return [[r(), r(), fx.speed + Math.floor(near * fx.speed * 0.8 + r() * 2), small + near * (large - small)], [5 + Math.floor(r() * 12), r(), between(r, 0.55, 1), 0.7 + near * 0.6]];
  }, material(`
    attribute vec4 a; attribute vec4 b; uniform float phase; uniform vec2 area; uniform float swing; varying vec2 vUv; varying float vA;
    void main() {
      // one wind for every flake, plus a small swing of its own
      float wind = 3.0 * sin(6.2832 * (2.0 * phase + 0.1)) + 1.4 * sin(6.2832 * (5.0 * phase + 0.4));
      float x = (a.x - 0.5) * area.x + swing * (wind * b.w + 0.6 * sin(6.2832 * (b.x * phase + b.y)));
      float y = (0.5 - fract(a.y + a.z * phase)) * area.y;
      vUv = uv * 2.0 - 1.0; vA = b.z;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(x + position.x * 2.0 * a.w, y + position.y * 2.0 * a.w, 0.0, 1.0);
    }`, round, uniforms));
  return { object: at(mesh, fx.x, fx.y), update: (phase) => { uniforms.phase.value = phase; } };
}

/** Fixed stars that fade in and out. */
export function stars(fx: FxOf<'stars'>, tokens: StyleTokens): FxInstance {
  const r = rng(fx.seed);
  const uniforms = { ...baseUniforms(fx, tokens, 'material.snow.light'), area: { value: [fx.width, fx.height] } };
  // a: x, y, offset, radius — b: twinkles per loop, opacity
  const mesh = quads(fx.count, () => [[r() - 0.5, r() - 0.5, r(), between(r, 1.2, 3.4)], [4 + Math.floor(r() * 16), between(r, 0.3, 0.95), 0, 0]], material(`
    attribute vec4 a; attribute vec4 b; uniform float phase; uniform vec2 area; varying vec2 vUv; varying float vA;
    void main() { vUv = uv * 2.0 - 1.0; vA = b.y * (0.7 + 0.3 * sin(6.2832 * (b.x * phase + a.z))); gl_Position = projectionMatrix * modelViewMatrix * vec4(a.xy * area + position.xy * 2.0 * a.w, 0.0, 1.0); }`, round, uniforms));
  return { object: at(mesh, fx.x, fx.y), update: (phase) => { uniforms.phase.value = phase; } };
}
