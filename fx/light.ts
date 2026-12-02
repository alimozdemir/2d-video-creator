import { Mesh, PlaneGeometry } from 'three';
import { material, planeVertex } from '../engine/materials.ts';
import type { StyleTokens } from '../styles/schema.ts';
import { flicker } from './flicker.ts';
import { at, baseUniforms, dither, type FxInstance, type FxOf } from './shared.ts';

export function light(fx: FxOf<'light'>, tokens: StyleTokens): FxInstance {
  const uniforms = baseUniforms(fx, tokens, 'color.glow'), full = fx.opacity ?? 1;
  const mesh = new Mesh(new PlaneGeometry(fx.width, fx.height), material(planeVertex, `
    uniform vec3 color; uniform float opacity; varying vec2 vUv; ${dither}
    void main() {
      float d = length(vUv * 2.0 - 1.0);
      float k = (d < 0.5 ? mix(0.7, 0.25, d / 0.5) : mix(0.25, 0.0, smoothstep(0.5, 1.0, d))) * opacity;
      gl_FragColor = vec4(max(vec3(0.0), color * k + (k > 0.0 ? dither() : 0.0)), 1.0);
    }`, uniforms, 'screen'));
  return { object: at(mesh, fx.x, fx.y), update: (phase) => { uniforms.opacity.value = full * (fx.flicker ? flicker(phase, fx.flicker.seed, fx.flicker.strength) : 1); } };
}

export function grade(fx: FxOf<'grade'>, tokens: StyleTokens): FxInstance {
  const mesh = new Mesh(new PlaneGeometry(fx.width, fx.height), material(planeVertex, `
    uniform vec3 color; uniform float opacity; uniform float radius; uniform vec2 area; varying vec2 vUv; ${dither}
    void main() { float k = smoothstep(0.1, 1.0, length((vUv - 0.5) * area) / radius) * opacity; gl_FragColor = vec4(mix(vec3(1.0), color, k) + dither(), 1.0); }`,
  { ...baseUniforms(fx, tokens, 'color.skyBottom'), radius: { value: fx.radius }, area: { value: [fx.width, fx.height] } }, 'multiply'));
  return { object: at(mesh, fx.x, fx.y), update: () => {} };
}

export function vignette(fx: FxOf<'vignette'>, tokens: StyleTokens): FxInstance {
  const mesh = new Mesh(new PlaneGeometry(fx.width, fx.height), material(planeVertex, `
    uniform vec3 color; uniform float opacity; uniform float radius; varying vec2 vUv; ${dither}
    void main() { float k = clamp(smoothstep(radius, radius * 1.7, length(vUv - 0.5)) * opacity + dither(), 0.0, 1.0); gl_FragColor = vec4(color * k, k); }`,
  { ...baseUniforms(fx, tokens, 'color.skyTop'), radius: { value: fx.radius } }));
  return { object: at(mesh, fx.x, fx.y), update: () => {} };
}
