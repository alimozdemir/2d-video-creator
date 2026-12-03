/** The last step of a filter: film, print or tape, drawn over the finished picture. Depends on the picture and the grain frame alone. */
import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, type Texture, type WebGLRenderer } from 'three';
import type { Finish } from '../styles/filters/types.ts';
import { dither, tileNoise } from '../fx/shared.ts';

const fragment = `
  uniform sampler2D map; uniform vec2 size; uniform float unit; uniform float frame;
  uniform vec3 grain; uniform float paper; uniform vec2 halftone; uniform vec2 scanlines; uniform float bleed; uniform float misprint;
  uniform vec2 bloom; uniform float soft; uniform float vignette; uniform float saturation; uniform float contrast; uniform vec3 black; uniform vec3 white;
  varying vec2 vUv;
  ${tileNoise} ${dither}
  const vec3 LUMA = vec3(0.299, 0.587, 0.114);
  vec3 at(vec2 px) { return texture2D(map, vUv + px * unit / size).rgb; }
  vec3 lod(vec2 px, float level) { return textureLod(map, vUv + px * unit / size, level + log2(max(unit, 0.25))).rgb; }
  vec3 softly(vec2 px) {
    if (soft <= 0.0) return at(px);
    vec3 c = at(px) * 2.0;
    for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472; c += at(px + vec2(cos(a), sin(a)) * soft * 1.4); }
    return c / 8.0;
  }
  /** Only what is brighter than its surroundings on a night picture may glow. */
  vec3 lit(vec3 c) { return c * smoothstep(0.5, 0.95, dot(c, LUMA)); }
  void main() {
    vec2 px = vUv * size / unit; // pixels of a 1080p frame
    vec3 c = softly(vec2(0.0));
    if (misprint > 0.0) { c.r = at(vec2(misprint, misprint * 0.4)).r; c.b = at(vec2(-misprint * 0.6, -misprint * 0.7)).b; }
    if (bleed > 0.0) {
      // tape keeps brightness sharp and smears color to the right
      vec3 wide = vec3(0.0);
      for (int i = -3; i <= 3; i++) wide += at(vec2((float(i) - 0.8) * bleed, 0.0));
      wide /= 7.0;
      c = max(vec3(0.0), wide + dot(c - wide, LUMA));
    }
    if (bloom.x > 0.0) {
      vec3 halo = vec3(0.0);
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7854 + 0.3; vec2 d = vec2(cos(a), sin(a));
        halo += lit(lod(d * 7.0, 2.5)) + lit(lod(d * 22.0, 4.0)) * 0.9 + lit(lod(d * 52.0, 5.0)) * 0.7;
      }
      halo *= bloom.x * 0.11 * mix(vec3(1.0), vec3(1.25, 0.8, 0.5), bloom.y);
      c = 1.0 - (1.0 - c) * (1.0 - min(halo, 1.0));
    }
    c = mix(vec3(dot(c, LUMA)), c, saturation);
    c = clamp((c - 0.42) * contrast + 0.42, 0.0, 1.0);
    vec2 q = (vUv - 0.5) * vec2(1.0, 0.82);
    c *= 1.0 - vignette * smoothstep(0.3, 0.72, length(q));
    if (halftone.x > 0.0) {
      vec2 g = mat2(0.866, 0.5, -0.5, 0.866) * px / halftone.y; float l = dot(c, LUMA), r = 0.62 * sqrt(1.0 - l);
      float dotted = smoothstep(r + 0.18, r - 0.18, length(fract(g) - 0.5));
      c = mix(c, c * mix(1.12, 0.72, dotted), halftone.x * 2.0 * smoothstep(0.0, 0.2, l));
    }
    c = black + (white - black) * c;
    if (scanlines.x > 0.0) c *= 1.0 - scanlines.x * (0.5 + 0.5 * cos(6.2832 * px.y / scanlines.y));
    if (paper > 0.0) {
      vec2 p = px + 4096.0;
      float fiber = tileNoise(p * vec2(0.9, 0.14), vec2(8192.0)) + tileNoise(p.yx * vec2(0.8, 0.12) + 77.0, vec2(8192.0)) - 1.0;
      float tooth = tileNoise(p * 0.55, vec2(8192.0)) - 0.5, stain = tileNoise(p * 0.004, vec2(8192.0)) * 0.6 + tileNoise(p * 0.013, vec2(8192.0)) * 0.4 - 0.5;
      c *= 1.0 + paper * (0.07 * fiber + 0.07 * tooth + stain * vec3(0.12, 0.15, 0.2));
      c += paper * 0.025 * max(0.0, fiber) * white;
    }
    if (grain.x > 0.0) {
      vec2 cell = px / grain.y; float l = dot(c, LUMA);
      float n = tileNoise(cell + vec2(frame * 37.0, frame * 91.0) + 64.0, vec2(65536.0)) - 0.5;
      c += n * grain.x * 2.0 * (0.35 + 1.3 * l * (1.0 - l) * 2.0) * 0.7;
    }
    gl_FragColor = vec4(clamp(c + dither(), 0.0, 1.0), 1.0);
  }`;

const channels = (hex: string) => { const n = parseInt(hex.slice(1), 16); return new Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

export interface FinishPass {
  /** Draws `picture` (with mipmaps) into the current target. `unit` is how many pixels stand for one pixel of a 1080p frame. */
  draw(renderer: WebGLRenderer, picture: Texture, width: number, height: number, unit: number, frame: number): void;
  dispose(): void;
}

export function createFinish(f: Finish): FinishPass {
  const uniforms = {
    map: { value: null as Texture | null }, size: { value: new Vector2() }, unit: { value: 1 }, frame: { value: 0 },
    grain: { value: new Vector3(f.grain?.amount ?? 0, f.grain?.size ?? 1, 0) }, paper: { value: f.paper ?? 0 },
    halftone: { value: new Vector2(f.halftone?.amount ?? 0, f.halftone?.size ?? 1) }, scanlines: { value: new Vector2(f.scanlines?.amount ?? 0, f.scanlines?.size ?? 1) },
    bleed: { value: f.bleed ?? 0 }, misprint: { value: f.misprint ?? 0 }, bloom: { value: new Vector2(f.bloom?.amount ?? 0, f.bloom?.warmth ?? 0) }, soft: { value: f.soft ?? 0 },
    vignette: { value: f.vignette ?? 0 }, saturation: { value: f.saturation ?? 1 }, contrast: { value: f.contrast ?? 1 },
    black: { value: f.black ? channels(f.black) : new Vector3(0, 0, 0) }, white: { value: f.white ? channels(f.white) : new Vector3(1, 1, 1) },
  };
  const mat = new ShaderMaterial({ uniforms, fragmentShader: fragment, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }', depthTest: false, depthWrite: false });
  const mesh = new Mesh(new PlaneGeometry(1, 1), mat), scene = new Scene().add(mesh), camera = new OrthographicCamera();
  mesh.frustumCulled = false;
  return {
    draw(renderer, picture, width, height, unit, frame) {
      uniforms.map.value = picture;
      uniforms.size.value.set(width, height);
      uniforms.unit.value = unit;
      uniforms.frame.value = frame;
      renderer.render(scene, camera);
    },
    dispose() { mesh.geometry.dispose(); mat.dispose(); },
  };
}

/** Number of the grain picture at a point of the loop. Whole pictures per loop, so the grain loops too. */
export function grainFrame(f: Finish, phase: number, loop: number): number {
  const count = Math.max(1, Math.round((f.grain?.fps ?? 0) * loop));
  return Math.floor(phase * count + 1e-4) % count;
}
