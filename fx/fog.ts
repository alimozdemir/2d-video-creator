import { Mesh, PlaneGeometry } from 'three';
import { material, planeVertex } from '../engine/materials.ts';
import type { StyleTokens } from '../styles/schema.ts';
import { at, baseUniforms, tileNoise, type FxInstance, type FxOf } from './shared.ts';

/** Slow banks of mist, thicker toward the bottom. */
export function fog(fx: FxOf<'fog'>, tokens: StyleTokens): FxInstance {
  const uniforms = { ...baseUniforms(fx, tokens, 'color.fog'), cycles: { value: fx.cycles } };
  const mesh = new Mesh(new PlaneGeometry(fx.width, fx.height), material(planeVertex, `
    uniform float phase; uniform float cycles; uniform vec3 color; uniform float opacity; varying vec2 vUv;
    ${tileNoise}
    void main() {
      float s = phase * cycles;
      float n = 0.6 * tileNoise(vec2(vUv.x * 4.0 + s * 4.0, vUv.y * 3.0), vec2(4.0, 8.0)) + 0.4 * tileNoise(vec2(vUv.x * 8.0 - s * 8.0, vUv.y * 6.0 + 3.0), vec2(8.0, 16.0));
      float k = smoothstep(0.2, 0.8, n) * smoothstep(1.0, 0.2, vUv.y) * opacity;
      gl_FragColor = vec4(color * k, k);
    }`, uniforms));
  return { object: at(mesh, fx.x, fx.y), update: (phase) => { uniforms.phase.value = phase; } };
}
