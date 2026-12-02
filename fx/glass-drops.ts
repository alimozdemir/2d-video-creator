import { Group } from 'three';
import { between, rng } from '../assets/kit.ts';
import { material } from '../engine/materials.ts';
import type { StyleTokens } from '../styles/schema.ts';
import { at, baseUniforms, quads, type FxInstance, type FxOf } from './shared.ts';

/** Water on a window: beads that gather and fade, and drops that run down leaving a trail. */
export function glassDrops(fx: FxOf<'glassDrops'>, tokens: StyleTokens): FxInstance {
  const r = rng(fx.seed);
  const uniforms = { ...baseUniforms(fx, tokens, 'color.rain'), area: { value: [fx.width, fx.height] } };
  // a: x, y, start, lives per loop — b: radius, stretch, opacity
  const beads = quads(fx.beads, () => [[r() - 0.5, r() - 0.5, r(), 1 + Math.floor(r() * 4)], [0.25 + r() ** 3 * 1.05, between(r, 1, 1.35), between(r, 0.35, 0.8), 0]], material(`
    attribute vec4 a; attribute vec4 b; uniform float phase; uniform vec2 area; varying vec2 vUv; varying float vA;
    void main() {
      float life = fract(a.z + a.w * phase);
      float size = b.x * (0.35 + 0.65 * smoothstep(0.0, 0.35, life));
      vUv = uv * 2.0 - 1.0; vA = b.z * smoothstep(0.0, 0.06, life) * (1.0 - smoothstep(0.9, 1.0, life));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(a.xy * area + position.xy * 2.0 * vec2(size, size * b.y), 0.0, 1.0);
    }`, `
    uniform vec3 color; uniform float opacity; varying vec2 vUv; varying float vA;
    void main() {
      float d = length(vUv), body = 1.0 - smoothstep(0.82, 1.0, d);
      float rim = smoothstep(0.35, 0.95, d + vUv.y * -0.25);
      float shine = 1.0 - smoothstep(0.12, 0.3, length(vUv - vec2(-0.32, 0.38)));
      float k = body * vA * opacity * (0.22 + 0.5 * rim + 0.8 * shine);
      gl_FragColor = vec4(mix(color, vec3(1.0), shine * 0.6) * k, k);
    }`, uniforms));
  // a: x, start, runs per loop, wobble — b: width, trail length, opacity, bottom offset
  const runners = quads(fx.runners, () => [[r() - 0.5, r(), 3 + Math.floor(r() * 6), r() * 6.28], [between(r, 0.7, 1.2), between(r, 16, 42), between(r, 0.5, 0.9), 0]], material(`
    attribute vec4 a; attribute vec4 b; uniform float phase; uniform vec2 area; varying vec2 vUv; varying float vA; varying float vLen;
    void main() {
      float u = fract(a.y + a.z * phase);
      // sticks and slips on the way down, but never moves up
      float run = u + 0.045 * sin(u * 18.85 + a.w) - 0.045 * sin(a.w);
      float headY = area.y * 0.5 + 2.0 - run * (area.y + b.y + 4.0);
      float y = headY + (position.y + 0.5) * b.y;
      float x = a.x * area.x + sin(y * 0.16 + a.w) * 0.9 + position.x * b.x * 2.0;
      vUv = uv; vA = b.z; vLen = b.y / (b.x * 2.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(x, y, 0.0, 1.0);
    }`, `
    uniform vec3 color; uniform float opacity; varying vec2 vUv; varying float vA; varying float vLen;
    void main() {
      vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y * vLen * 2.0 - 1.3);
      float d = length(p * vec2(1.0, 0.8));
      float head = (1.0 - smoothstep(0.75, 0.95, d)) * (0.35 + 0.5 * smoothstep(0.3, 0.9, d) + (1.0 - smoothstep(0.1, 0.35, length(p - vec2(-0.25, 0.3)))));
      float trail = (1.0 - smoothstep(0.2, 0.5, abs(p.x))) * (1.0 - vUv.y) * 0.32 * step(0.0, p.y);
      float k = min(1.0, max(head, trail)) * vA * opacity;
      gl_FragColor = vec4(color * k, k);
    }`, uniforms));
  return { object: at(new Group().add(beads, runners), fx.x, fx.y), update: (phase) => { uniforms.phase.value = phase; } };
}
