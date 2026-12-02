import { AddEquation, CustomBlending, DoubleSide, DstColorFactor, OneFactor, OneMinusSrcAlphaFactor, OneMinusSrcColorFactor, ShaderMaterial, Vector3, ZeroFactor, type IUniform } from 'three';
import type { StyleTokens } from '../styles/schema.ts';

export type Blend = 'normal' | 'screen' | 'multiply' | 'boost';
const factors = {
  normal: [OneFactor, OneMinusSrcAlphaFactor],
  screen: [OneFactor, OneMinusSrcColorFactor],
  multiply: [DstColorFactor, ZeroFactor],
  boost: [DstColorFactor, OneFactor],
} as const;

/** All shaders write premultiplied sRGB values, so the result matches what a browser draws. */
export function material(vertexShader: string, fragmentShader: string, uniforms: Record<string, IUniform>, blend: Blend = 'normal'): ShaderMaterial {
  const [blendSrc, blendDst] = factors[blend];
  return new ShaderMaterial({
    vertexShader, fragmentShader, uniforms, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide,
    blending: CustomBlending, blendEquation: AddEquation, blendSrc, blendDst, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
  });
}

export const planeVertex = `varying vec2 vUv; varying vec2 vPos; void main() { vUv = uv; vPos = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** Flat ellipse on the ground, in the same hard-edged look as the art. */
export const shadowFragment = `uniform vec3 color; uniform float opacity; varying vec2 vUv;
  void main() { float d = length(vUv * 2.0 - 1.0), k = (1.0 - smoothstep(1.0 - fwidth(d) * 1.5, 1.0, d)) * opacity; gl_FragColor = vec4(color * k, k); }`;

/** Looks up a role such as `color.rain` in the tokens. */
export function roleColor(tokens: StyleTokens, role: string): Vector3 {
  const hex = role.split('.').reduce<unknown>((at, key) => (at as Record<string, unknown> | undefined)?.[key], tokens);
  if (typeof hex !== 'string') throw new Error(`Unknown color role "${role}"`);
  const n = parseInt(hex.slice(1), 16);
  return new Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}
