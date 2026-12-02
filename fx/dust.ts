import { between, rng } from '../assets/kit.ts';
import { material } from '../engine/materials.ts';
import type { StyleTokens } from '../styles/schema.ts';
import { at, baseUniforms, quads, type FxInstance, type FxOf } from './shared.ts';

/** Motes drifting on closed paths through the light. */
export function dust(fx: FxOf<'dust'>, tokens: StyleTokens): FxInstance {
  const r = rng(fx.seed);
  const uniforms = { ...baseUniforms(fx, tokens, 'color.dust'), area: { value: [fx.width, fx.height] } };
  // a: x, y, offset, radius — b: path size, cycles x, cycles y, twinkles
  const mesh = quads(fx.count, () => [[r() - 0.5, r() - 0.5, r() * 6.28, between(r, 0.22, 0.6)], [between(r, 5, 20), 1 + Math.floor(r() * 2), 1 + Math.floor(r() * 3), 3 + Math.floor(r() * 9)]], material(`
    attribute vec4 a; attribute vec4 b; uniform float phase; uniform vec2 area; varying vec2 vUv; varying float vA;
    void main() {
      float t = phase * 6.2832;
      vec2 c = a.xy * area + b.x * vec2(sin(t * b.y + a.z), 0.7 * cos(t * b.z + a.z * 1.7));
      vUv = uv * 2.0 - 1.0;
      vA = (0.35 + 0.65 * pow(0.5 + 0.5 * sin(t * b.w + a.z * 3.0), 2.0)) * (1.0 - smoothstep(0.3, 0.5, length(a.xy)));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(c + position.xy * 2.0 * a.w, 0.0, 1.0);
    }`, `
    uniform vec3 color; uniform float opacity; varying vec2 vUv; varying float vA;
    void main() { float k = (1.0 - smoothstep(0.2, 1.0, length(vUv))) * vA * opacity; gl_FragColor = vec4(color * k, k); }`, uniforms));
  return { object: at(mesh, fx.x, fx.y), update: (phase) => { uniforms.phase.value = phase; } };
}
