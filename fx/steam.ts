import { Mesh, PlaneGeometry } from 'three';
import { material, planeVertex } from '../engine/materials.ts';
import type { StyleTokens } from '../styles/schema.ts';
import { at, baseUniforms, tileNoise, type FxInstance, type FxOf } from './shared.ts';

/** Two curling wisps. The noise scrolls by whole periods, so the loop closes. */
export function steam(fx: FxOf<'steam'>, tokens: StyleTokens): FxInstance {
  const uniforms = { ...baseUniforms(fx, tokens, 'color.steam'), cycles: { value: fx.cycles } };
  const mesh = new Mesh(new PlaneGeometry(fx.width, fx.height), material(planeVertex, `
    uniform float phase; uniform float cycles; uniform vec3 color; uniform float opacity; varying vec2 vUv;
    ${tileNoise}
    float wisp(vec2 uv, float off) {
      float t = phase * cycles;
      float c = 0.5 + (off - 0.5) * 0.22 + uv.y * (0.17 * sin(6.2832 * (uv.y * 1.1 - t + off)) + 0.08 * sin(6.2832 * (uv.y * 2.3 - 2.0 * t + off * 3.0)));
      float w = 0.03 + 0.1 * uv.y;
      return exp(-pow((uv.x - c) / w, 2.0));
    }
    void main() {
      float n = tileNoise(vec2(vUv.x * 4.0, vUv.y * 3.0 - phase * cycles * 4.0), vec2(8.0, 4.0));
      float k = (wisp(vUv, 0.1) + 0.8 * wisp(vUv, 0.85)) * (0.35 + 0.65 * smoothstep(0.25, 0.75, n));
      k *= smoothstep(0.0, 0.1, vUv.y) * pow(1.0 - vUv.y, 1.3) * smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x) * opacity;
      k = clamp(k, 0.0, 1.0);
      gl_FragColor = vec4(color * k, k);
    }`, uniforms));
  return { object: at(mesh, fx.x, fx.y + fx.height / 2), update: (phase) => { uniforms.phase.value = phase; } };
}
