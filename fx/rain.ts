import { between, rng } from '../assets/kit.ts';
import { material } from '../engine/materials.ts';
import type { StyleTokens } from '../styles/schema.ts';
import { at, baseUniforms, quads, type FxInstance, type FxOf } from './shared.ts';

/** Falling streaks. Each one falls a whole number of times per loop. */
export function rain(fx: FxOf<'rain'>, tokens: StyleTokens): FxInstance {
  const r = rng(fx.seed);
  const uniforms = { ...baseUniforms(fx, tokens, 'color.rain'), area: { value: [fx.width, fx.height] }, slant: { value: fx.slant } };
  // a: x, start, falls per loop, opacity — b: length, thickness
  const mesh = quads(fx.count, () => {
    const near = r();
    return [[r() - 0.5, r(), fx.speed + Math.floor(near * fx.speed * 0.6), between(r, 0.25, 0.5) + near * 0.4], [5 + near * 9, 0.3 + near * 0.3, 0, 0]];
  }, material(`
    attribute vec4 a; attribute vec4 b; uniform float phase; uniform vec2 area; uniform float slant; varying vec2 vUv; varying float vA;
    void main() {
      float fall = fract(a.y + a.z * phase);
      float y = area.y * 0.5 + b.x - fall * (area.y + 2.0 * b.x);
      vec2 p = vec2(position.x * b.y, position.y * b.x);
      p.x += (p.y + y) * slant;
      vUv = uv; vA = a.w;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(a.x * area.x + p.x, y + p.y, 0.0, 1.0);
    }`, `
    uniform vec3 color; uniform float opacity; varying vec2 vUv; varying float vA;
    void main() { float k = vA * opacity * smoothstep(1.0, 0.1, vUv.y) * smoothstep(0.0, 0.08, vUv.y) * (1.0 - abs(vUv.x * 2.0 - 1.0)); gl_FragColor = vec4(color * k, k); }`, uniforms));
  return { object: at(mesh, fx.x, fx.y), update: (phase) => { uniforms.phase.value = phase; } };
}
