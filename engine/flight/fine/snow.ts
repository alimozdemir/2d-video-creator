/**
 * The snow of the valley floor. The wind's drifts are a sheet of heights that is lit anew for every picture: the moon reaches a drift, or the drift before
 * it stands in the way. A fine sheet, from a picture of real snow, gives lumps and crumbs. Both are laid in patches that overlap at places of their own, so
 * that they never show a pattern. The colours follow real light: nearly white from the moon, blue only where nothing but the sky reaches.
 */
import { DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, TextureLoader, Vector2, Vector4, WebGLRenderTarget, DataUtils, type IUniform, type Scene, type Camera, type ShaderMaterial, type WebGLRenderer } from 'three';
import { f } from '../shaders.ts';

const N = 1024, FIELD = 24, WIDE = 151.2, FINE = 2.4, TURN = [-0.545 / FINE, 0.838 / FINE];
/** The colours of moonlight and of the night sky on snow, before the eye's curve; and the sky's when it is covered, and at dawn. */
const MOON = [0.157, 0.194, 0.258], CLEAR = [0.0175, 0.0300, 0.0680], COVERED = [0.052, 0.066, 0.100], DAWN = [0.40, 0.44, 0.56];

export const snowCode = `
  uniform sampler2D snowLight; uniform sampler2D snowFine; uniform vec3 moonOnSnow; uniform vec3 skyOnSnow; uniform float strewn; uniform vec4 sheetAt[3]; uniform vec2 cellAt[3];
  // three patches of a sheet, each from another part of it; what the mixing takes from the contrast is given back
  struct Patch { vec2 a, b, c, dx, dy; vec3 w; float k; };
  vec2 from(vec2 i) { return vec2(h21(i + 71.0), h21(i + 193.0)); }
  Patch patchAt(vec2 u, vec2 dx, vec2 dy, int n) { // u: from the camera's place on the line; sheetAt, cellAt: where that is, too far from the start for a float
    vec2 q = sheetAt[n].zw + vec2(u.x, 1.15470054 * u.y - 0.57735027 * u.x) * 1.9, i = floor(q); u += sheetAt[n].xy; vec3 t = vec3(q - i, 0.0); i += cellAt[n]; t.z = 1.0 - t.x - t.y; float s = step(0.0, -t.z), r = 2.0 * s - 1.0;
    vec3 w = vec3(-t.z * r, s - t.y * r, s - t.x * r); w = pow(max(w, 0.0), vec3(3.0)); w /= w.x + w.y + w.z; return Patch(u + from(i + s), u + from(i + vec2(s, 1.0 - s)), u + from(i + vec2(1.0 - s, s)), dx, dy, w, 1.0 / length(w)); }
  vec4 lay(sampler2D m, Patch p, vec4 mean) { return mean + p.k * (p.w.x * (textureGrad(m, p.a, p.dx, p.dy) - mean) + p.w.y * (textureGrad(m, p.b, p.dx, p.dy) - mean) + p.w.z * (textureGrad(m, p.c, p.dx, p.dy) - mean)); }
  // x: how much of the moon reaches it, 1 on flat ground; y: how much of the sky; zw: how steep it is along the line and across
  vec4 drifts(vec2 P, vec2 dx, vec2 dy, float rough) {
    Patch a = patchAt(P / ${f(FIELD)}, dx / ${f(FIELD)}, dy / ${f(FIELD)}, 0), b = patchAt(P / ${f(WIDE)}, dx / ${f(WIDE)}, dy / ${f(WIDE)}, 1);
    vec4 fa = lay(snowLight, a, vec4(1.0, 1.0, 0.0, 0.0)), fb = lay(snowLight, b, vec4(1.0, 1.0, 0.0, 0.0)); float la = fa.x, lb = fb.x;
    la = la > 1.0 ? 1.0 + (la - 1.0) * 0.62 : la; lb = lb > 1.0 ? 1.0 + (lb - 1.0) * 0.62 : lb;
    return vec4(max(mix(1.0, la, rough) * mix(1.0, lb, 0.50), 0.0), mix(1.0, fa.y, rough) * mix(1.0, fb.y, 0.4), fa.zw * rough + fb.zw * 0.55); }
  // the fine sheet is turned so that its light falls as the moon's does
  float crumbs(vec2 P, vec2 dx, vec2 dy) { mat2 r = mat2(${TURN[0]}, ${TURN[1]}, ${TURN[1]}, ${-TURN[0]}); return lay(snowFine, patchAt(r * P, r * dx, r * dy, 2), vec4(0.5)).x * 2.0 - 1.0; }
  vec3 eye(vec3 c) { return pow(max(c, 0.0), vec3(0.4545)); }`;

const flat = 'varying vec2 u; void main() { u = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** What stays: the height, how much of the sky each place sees, how steep it is. */
const formFragment = `
  varying vec2 u; uniform sampler2D heights;
  float h(vec2 p) { return texture(heights, p).r; }
  void main() {
    float p = 1.0 / ${f(N)}, m = ${f(N / FIELD / 2)}, c = h(u), hid = 0.0; vec2 g = vec2(h(u + vec2(p, 0.0)) - h(u - vec2(p, 0.0)), h(u + vec2(0.0, p)) - h(u - vec2(0.0, p))) * m;
    for (int i = 0; i < 12; i++) { float a = float(i) * 0.5236; vec2 d = vec2(cos(a), sin(a)); float top = 0.0; for (int k = 1; k < 9; k++) { float r = float(k * k) * 0.9; top = max(top, (h(u + d * r * p) - c) / (r * ${f(FIELD / N)})); } hid += top / sqrt(1.0 + top * top); }
    gl_FragColor = vec4(c, 1.0 - hid / 12.0, g);
  }`;
/** What the moon does with it now. */
const lightFragment = `
  varying vec2 u; uniform sampler2D snowForm; uniform vec3 moonThere; // the moon, as seen from the line
  void main() {
    vec4 s = textureLod(snowForm, u, 0.0); vec3 l = moonThere; float flatOf = length(l.xy), rise = l.z / flatOf; vec2 d = l.xy / flatOf; float see = 1.0;
    for (int i = 1; i < 34; i++) { float r = float(i) * 1.4 + 0.5, up = s.x + r * ${f(FIELD / N)} * rise - textureLod(snowForm, u + d * r / ${f(N)}, 0.0).x; see = min(see, clamp(1.0 + up / (0.010 + r * 0.0012), 0.0, 1.0)); }
    gl_FragColor = vec4(max(dot(vec3(-s.zw, 1.0), l), 0.0) / length(vec3(s.zw, 1.0)) / l.z * see, s.yzw); // what stays goes along, so the ground reads one sheet
  }`;

export async function createSnow(make: (vertex: string, fragment: string, more: Record<string, IUniform>, how: 'screen') => ShaderMaterial, alone: (m: ShaderMaterial) => Scene, url: (file: string) => string, renderer: WebGLRenderer) {
  const load = async (name: string) => { const t = await new TextureLoader().loadAsync(url(`art/${name}.webp`)); t.colorSpace = NoColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; return t; };
  const [field, fine, info] = await Promise.all([load('snow-field'), load('snow-powder'), fetch(url('art/snow.json')).then((r) => r.json() as Promise<{ field: number }>)]);
  fine.minFilter = LinearMipmapLinearFilter; fine.magFilter = LinearFilter; fine.generateMipmaps = true;
  const page = document.createElement('canvas'); page.width = page.height = N; const pen = page.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' })!; pen.drawImage(field.image as CanvasImageSource, 0, 0); field.dispose();
  const px = pen.getImageData(0, 0, N, N).data, half = new Uint16Array(N * N * 4); for (let i = 0; i < N * N; i++) { half[i * 4] = DataUtils.toHalfFloat(((px[i * 4] * 256 + px[i * 4 + 1]) / 65535 - 0.5) * info.field); half[i * 4 + 3] = DataUtils.toHalfFloat(1); }
  const heights = new DataTexture(half, N, N, RGBAFormat, HalfFloatType); heights.wrapS = heights.wrapT = RepeatWrapping; heights.magFilter = heights.minFilter = LinearFilter; heights.needsUpdate = true;
  const sheet = () => new WebGLRenderTarget(N, N, { type: HalfFloatType, depthBuffer: false, wrapS: RepeatWrapping, wrapT: RepeatWrapping, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 8 }), form = sheet(), lit = sheet();
  const moonThere = { value: [0, 0, 1] }, once = alone(make(flat, formFragment, { heights: { value: heights } }, 'screen')), each = alone(make(flat, lightFragment, { snowForm: { value: form.texture }, moonThere }, 'screen'));
  const uniforms = { snowLight: { value: lit.texture }, snowFine: { value: fine }, moonOnSnow: { value: [0, 0, 0] }, skyOnSnow: { value: [0, 0, 0] }, strewn: { value: 0 }, sheetAt: { value: [new Vector4(), new Vector4(), new Vector4()] }, cellAt: { value: [new Vector2(), new Vector2(), new Vector2()] } };
  let ready = false, held = ''; const along = [[1 / FIELD, 0], [1 / WIDE, 0], TURN], rest = (x: number) => x - Math.floor(x);
  return {
    uniforms,
    /** Lights the drifts. `X`: where the camera is along the line; `turn`: which way the line runs at the camera; `moonlight` 0 behind clouds .. 1; `tint`: the colour of the night. */
    light(eye: Camera, X: number, moon: { x: number; y: number; z: number }, turn: number, moonlight: number, dawn: number, aurora: number, city: number, strewn: number) {
      const c = Math.cos(turn), s = Math.sin(turn), mixed = (a: number, b: number, k: number) => a + (b - a) * k; const fineStep = 384, round = (x: number) => Math.round(x * fineStep) / fineStep, about = round(Math.atan2(moon.y * c - moon.x * s, moon.x * c + moon.y * s)), rise = round(Math.asin(moon.z)), key = `${about} ${rise}`; moonThere.value = [Math.cos(rise) * Math.cos(about), Math.cos(rise) * Math.sin(about), Math.sin(rise)];
      uniforms.moonOnSnow.value = MOON.map((x) => x * moonlight); uniforms.skyOnSnow.value = CLEAR.map((x, i) => mixed(mixed(COVERED[i], x, Math.min(1, moonlight * 1.15)), DAWN[i], dawn * dawn) + [0.000, 0.006, 0.005][i] * aurora + [0.017, 0.013, 0.010][i] * city); uniforms.strewn.value = strewn;
      along.forEach(([a, b], i) => { const u = a * X, v = b * X, p = u * 1.9, q = (1.15470054 * v - 0.57735027 * u) * 1.9; uniforms.sheetAt.value[i].set(rest(u), rest(v), rest(p), rest(q)); uniforms.cellAt.value[i].set(Math.floor(p), Math.floor(q)); });
      const was = renderer.getRenderTarget(); if (!ready) { renderer.setRenderTarget(form); renderer.render(once, eye); ready = true; } if (key !== held) { held = key; renderer.setRenderTarget(lit); renderer.render(each, eye); } renderer.setRenderTarget(was);
    },
    dispose() { fine.dispose(); heights.dispose(); form.dispose(); lit.dispose(); },
  };
}
export type Snow = Awaited<ReturnType<typeof createSnow>>;
