import { Mesh, PlaneGeometry, Vector2 } from 'three';
import { material, planeVertex } from '../engine/materials.ts';
import type { StyleTokens } from '../styles/schema.ts';
import { at, baseUniforms, dither, type FxInstance, type FxOf } from './shared.ts';

/** A still wash of one color from top to bottom: sky, haze, dusk, light rising from the ground. */
export function gradient(fx: FxOf<'gradient'>, tokens: StyleTokens): FxInstance {
  const blend = fx.blend ?? 'normal';
  const stops = Array.from({ length: 4 }, (_, i) => new Vector2(...(fx.stops[i] ?? [2 + i, fx.stops[fx.stops.length - 1][1]])));
  const write = { normal: 'vec4(color * k, k)', screen: 'vec4(color * k, 1.0)', multiply: 'vec4(mix(vec3(1.0), color, k), 1.0)' }[blend];
  const mesh = new Mesh(new PlaneGeometry(fx.width, fx.height), material(planeVertex, `
    uniform vec3 color; uniform float opacity; uniform vec2 stops[4]; varying vec2 vUv; ${dither}
    void main() {
      float y = 1.0 - vUv.y, k = stops[0].y;
      for (int i = 0; i < 3; i++) k = mix(k, stops[i + 1].y, clamp((y - stops[i].x) / (stops[i + 1].x - stops[i].x), 0.0, 1.0));
      k = clamp(k * opacity + dither(), 0.0, 1.0);
      gl_FragColor = ${write};
    }`, { ...baseUniforms(fx, tokens, 'color.fog'), stops: { value: stops } }, blend));
  return { object: at(mesh, fx.x, fx.y), update: () => {} };
}
