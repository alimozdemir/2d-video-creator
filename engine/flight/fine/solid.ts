/**
 * How solid bodies are drawn: many of the same shape at once, each with its own place, lit by the moon (which their shadows know), the sky, the lamps
 * near them and the windows of the train. Behind a window the shader looks into a room.
 */
import { BufferAttribute, BufferGeometry, DepthTexture, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Matrix4, Mesh, NearestFilter, UnsignedIntType, Vector4, WebGLRenderTarget, type IUniform, type ShaderMaterial } from 'three';
import { PAGE, type Atlas } from '../../outside/atlas.ts';
import type { V3 } from '../path.ts';
import { air, bent, f, fromTrain, noise, natural } from '../shaders.ts';

/** Half the width of the ground that knows shadows, m, and the points of the picture that keeps them. */
const HALF = 190, SHADOW = 4096, DEEP = 900;
export const LAMPS = 12, PLACE = 12;

/** The moon as a second eye: 1 where it reaches, 0 in the shadow of a house, a bridge or the train. */
export const moonOn = `
  uniform highp sampler2D shadowMap; uniform mat4 shadowMatrix;
  float moonOn(vec3 p) {
    vec3 q = (shadowMatrix * vec4(p, 1.0)).xyz; float rim = smoothstep(1.0, 0.86, max(abs(q.x), abs(q.y))); if (rim <= 0.0 || abs(q.z) > 1.0) return 1.0; q = q * 0.5 + 0.5; float s = 0.0;
    vec2 at = q.xy * ${f(SHADOW)} - 0.5, i = floor(at), k = at - i; for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) { float w = (x < 0 ? 1.0 - k.x : x > 1 ? k.x : 1.0) * (y < 0 ? 1.0 - k.y : y > 1 ? k.y : 1.0); s += w * step(q.z - 0.00012, texelFetch(shadowMap, clamp(ivec2(i) + ivec2(x, y), ivec2(0), ivec2(${SHADOW - 1})), 0).r); }
    return mix(1.0, s / 9.0, rim);
  }`;

const vertex = `
  attribute vec4 paint; attribute vec4 more; attribute vec4 i0; attribute vec4 i1; attribute vec4 i2; ${bent} uniform mat4 viewProjection; uniform float only;
  varying vec3 rel; varying vec3 N; varying vec4 color; varying vec4 what; varying vec3 place; varying vec2 own;
  void main() { // i0: where it stands, seen from the camera, and the cosine of its turn; i1: the sine, its size, its number, how bright; i2: m along and beside the line, which way it looks, whether it is of the train
    vec3 p = position, m = normal; if (i2.w > 1.5) { float a = i1.z, s = sin(a), k = cos(a); p = vec3(p.x * k - p.z * s, p.y, p.x * s + p.z * k); m = vec3(m.x * k - m.z * s, m.y, m.x * s + m.z * k); } p *= i1.y; // wheels turn
    #ifdef BENT
      if (only > 0.5) p.z = max(p.z, -4.4); // the piers throw no shadow: only that of the deck lies on the banks
    #endif
    #ifdef BENT
      float dx = i0.x + p.x; vec4 c = row(dx, 0); float s = sin(c.z), k = cos(c.z); rel = vec3(onMap(c, i0.y + p.y), i0.z + p.z); N = vec3(m.x * k - m.y * s, m.x * s + m.y * k, m.z); place = vec3(dx, i0.y + p.y, 0.0);
    #else
      rel = i0.xyz + vec3(p.x * i0.w - p.y * i1.x, p.x * i1.x + p.y * i0.w, p.z); N = vec3(m.x * i0.w - m.y * i1.x, m.x * i1.x + m.y * i0.w, m.z); place = vec3(i2.xy + p.xy * i2.z, i2.w);
    #endif
    color = paint; what = more; own = i1.zw; gl_Position = viewProjection * vec4(rel, 1.0);
  }`;

const fragment = `
  precision highp sampler2DArray; uniform sampler2DArray map; uniform float only; uniform vec3 night; uniform vec3 snow; uniform vec3 shade; uniform float sight; uniform float moonlight; uniform vec4 panes[8]; uniform float panePage; uniform vec4 lamps[${LAMPS}]; uniform vec3 lampTone; uniform float lampOn;
  varying vec3 rel; varying vec3 N; varying vec4 color; varying vec4 what; varying vec3 place; varying vec2 own; ${noise} ${air} ${natural} ${fromTrain} ${moonOn}
  float line(float x, float wide) { float w = fwidth(x) + 1e-4, d = abs(fract(x) - 0.5); return (1.0 - smoothstep(wide, wide + w, 0.5 - d)) * clamp(0.35 / w, 0.0, 1.0); }
  // the room behind a window, w by h m: walls, a ceiling lamp, a picture, and what stands at the glass
  vec3 room(vec2 p, vec2 size, vec3 go, float r, float cosy, out float shine) {
    vec3 b = mix(vec3(1.0, 0.72, 0.38), mix(vec3(1.0, 0.80, 0.50), vec3(0.98, 0.62, 0.30), fract(r * 7.3)), 0.8); float deep = 2.4 + 1.6 * fract(r * 3.7); vec3 q = max(abs(go), 1e-3) * sign(go + 1e-6), low = vec3(-0.55 - 0.8 * fract(r * 5.1), -0.95, 0.0), top = vec3(size.x + 0.55 + 0.8 * fract(r * 9.7), size.y + 0.55, deep);
    vec3 far = (mix(low, top, step(0.0, q)) - vec3(p, 0.0)) / q; float s = min(min(far.x, far.y), max(far.z, 0.0)); vec3 at = vec3(p, 0.0) + go * s; float back = step(far.z, min(far.x, far.y));
    vec3 lamp = vec3(size.x * (0.35 + 0.3 * fract(r * 13.1)), size.y + 0.10, deep * 0.5); float near = 1.0 / (1.0 + 0.9 * dot(at - lamp, at - lamp)); vec3 c = b * (0.42 + 0.95 * near) * (back > 0.5 ? 1.0 : go.y < 0.0 && at.y < -0.9 ? 0.42 : 0.86);
    if (back > 0.5 && cosy > 0.5) { vec2 w = at.xy - vec2(size.x * (0.2 + 0.6 * fract(r * 17.0)), size.y * 0.62); if (abs(w.x) < 0.28 && abs(w.y) < 0.22) c *= 0.55 + 0.25 * step(abs(w.x), 0.24) * step(abs(w.y), 0.18); if (at.y < 0.15 && abs(at.x - size.x * fract(r * 23.0)) < 0.62) c *= 0.50; }
    float t = max(dot(lamp - vec3(p, 0.0), go), 0.0), d = length(vec3(p, 0.0) + go * t - lamp); c += vec3(1.0, 0.90, 0.66) * (0.10 / (0.05 + d * d * 2.4)) * 0.55; shine = 1.0; c *= mix(0.78, 1.0, fract(r * 31.0));
    if (cosy > 0.5) { vec2 v = clamp((p + go.xy / max(go.z, 0.25) * 0.07) / size, 0.0, 1.0); int k = int(fract(r * 41.0) * 7.999); if (cosy > 1.5) { int a = int(fract(r * 41.0) * 5.999); k = (a / 2) * 3 + a % 2; } vec4 e = panes[k], o = texture(map, vec3(mix(e.xy, e.zw, vec2(v.x, 1.0 - v.y)), panePage)); c = c * (1.0 - o.a) + o.rgb * (0.80 + 0.35 * near); }
    return min(c, 1.25);
  }
  void main() {
    if (only > 0.5) { if (color.w > 6.5 && color.w < 7.5 && texture(map, vec3(what.xy, what.w)).a < 0.5) discard; gl_FragColor = vec4(1.0); return; }
    #ifdef GLASS
    { float z = length(rel); vec3 d = rel / z, n = normalize(N); n *= -sign(dot(n, d)); vec3 r = reflect(d, n), env = airOf(vec3(r.xy, abs(r.z) + 0.02)) * (r.z > 0.0 ? 1.0 : 0.6); env = r.z > 0.0 ? env : mix(env, shade, 0.7); float fr = 0.05 + 0.75 * pow(1.0 - max(dot(n, -d), 0.0), 3.5), point = 0.0;
      for (int i = 0; i < ${LAMPS}; i++) { if (lamps[i].w <= 0.0) continue; vec3 v = lamps[i].xyz - rel; point += lamps[i].w * pow(max(dot(r, normalize(v)), 0.0), 400.0); }
      // frost grows from the lower corners
      vec2 p = what.xy, e = vec2(min(p.x, color.x - p.x), p.y); float cold = smoothstep(0.30, 0.0, e.y + 0.55 * e.x + 0.22 * (fbm(p * 9.0 + color.z) - 0.5)) * (0.55 + 0.6 * vn(p * 40.0 + color.z)) * clamp(1.4 - z / 90.0, 0.0, 1.0) * 0.55;
      vec4 c = vec4(env * fr + lampTone * point * lampOn * 0.5, fr * 0.85); c = c * (1.0 - cold) + vec4(vec3(0.80, 0.68, 0.56) * cold, cold); gl_FragColor = c * exp(-z / sight); return; }
    #endif
    int kind = int(color.w + 0.5); float z = length(rel); vec3 d = rel / z, n = normalize(N), col = color.rgb; if (dot(n, d) > 0.0 && kind != 5) n = -n; float open = kind == 5 || kind == 7 ? 1.0 : what.z, gloss = 0.0, alpha = 1.0, own2 = 0.0, seed = own.x; vec2 m = what.xy; vec3 bump = vec3(0.0), T = normalize(vec3(-n.y, n.x, 0.0) + vec3(1e-5, 0.0, 0.0));
    float stain = fbm(m * vec2(0.9, 0.35) + seed * 9.0) - 0.47;
    if (kind == 1) { float x = m.x / 0.19, l = line(x, 0.055); col *= (1.0 - 0.42 * l) * (0.94 + 0.16 * (h21(vec2(floor(x), seed * 50.0)) - 0.5)) * (1.0 + 0.30 * stain) * (1.0 + 0.10 * clamp(2.0 - z / 40.0, 0.0, 1.0) * (vn(vec2(m.x * 60.0, m.y * 2.2)) - 0.5)); bump = T * (fract(x) - 0.5) * 0.10 * clamp(0.25 / (fwidth(x) + 1e-4), 0.0, 1.0); }
    if (kind == 2) { vec2 b = vec2(m.x / 1.5 + 0.5 * floor(m.y / 0.6), m.y / 0.6); col *= (1.0 + 0.40 * stain) * (1.0 + 0.16 * (h21(floor(b) + seed * 30.0) - 0.5) * clamp(0.4 / (fwidth(b.y) + 1e-4), 0.0, 1.0)); col *= 1.0 - 0.17 * max(line(b.y, 0.022), line(b.x, 0.010)); }
    if (kind == 12) { float run = vn(vec2(m.x * 2.3, m.y * 0.16 + seed * 40.0)) - 0.5; col *= (1.0 + 0.42 * stain + 0.16 * run) * (1.0 + 0.06 * (vn(m * 14.0) - 0.5)) * (1.0 - 0.13 * line((m.y - 1.0) / 2.9 + 0.5, 0.008)); }
    if (kind == 10) { vec2 b = vec2(m.x / 0.25, m.y / 0.085); b.x += 0.5 * floor(b.y); float k = max(line(b.y, 0.09), line(b.x, 0.04)); col = col * (0.86 + 0.34 * (h21(floor(b) + seed * 40.0) - 0.5) * clamp(0.5 / (fwidth(b.y) + 1e-4), 0.0, 1.0)) * (1.0 + 0.3 * stain); col = mix(col, vec3(0.30, 0.30, 0.36), 0.42 * k); }
    if (kind == 11) { col *= 1.0 - 0.3 * line(m.x / 0.45, 0.05); gloss = 0.35; }
    float dust = 0.0; if (kind == 6) { col *= (1.0 - 0.45 * line(m.x / 2.0, 0.0035)) * (1.0 + 0.22 * stain); dust = smoothstep(1.12, 0.60, m.y - 0.42 * (fbm(vec2(m.x * 1.3, m.y * 2.6) + seed * 7.0) - 0.47)) * (0.72 + 0.9 * (fbm(m * 11.0 + seed * 3.0) - 0.47)); dust = clamp(dust, 0.0, 0.85); col = mix(col, vec3(0.60, 0.66, 0.80), dust); } if (kind == 13) gloss = 1.3;
    if (kind == 4) { gloss = 0.55; col *= 1.0 + 0.3 * stain; } if (kind == 6) gloss = 1.0 - dust; if (kind == 8) gloss = 1.6;
    if (kind == 7) { vec4 c = texture(map, vec3(m, what.w)); alpha = c.a; if (alpha < 0.03) discard; col = c.rgb / max(c.a, 0.001); gloss = 0.3; }
    n = normalize(n + bump); float face = max(dot(n, moon), 0.0), seen = face > 0.0 && moonlight > 0.02 ? moonOn(rel + normalize(N) * sign(dot(N, -d)) * 0.10) : 0.0, sky = mix(0.46, 0.92, 0.5 + 0.5 * n.z) * open;
    // what the lamps give, and the windows of the train
    vec3 warm = vec3(0.0); float point = 0.0; for (int i = 0; i < ${LAMPS}; i++) { if (lamps[i].w <= 0.0) continue; vec3 v = lamps[i].xyz - rel; float q = dot(v, v); if (q > 1600.0) continue; float a = lamps[i].w * (0.25 + 0.75 * max(dot(n, v / sqrt(q)), 0.0)) / (1.0 + q * 0.055) * (1.0 - q / 1600.0); warm += lampTone * a; point += a * pow(max(dot(reflect(d, n), v / sqrt(q)), 0.0), 30.0); } warm *= lampOn; point *= lampOn;
    if (place.z < 0.5) warm += trainLight(place.x, place.y) * max(0.25, dot(n.xy, vec2(0.0, -sign(place.y)))) * 0.9;
    vec3 shown;
    if (kind == 3) { // snow: the colours of the land around it
      float l = clamp(0.64 + (dot(n, moon) - moon.z) * 0.95 * moonlight + (n.z - 1.0) * 0.12 + (fbm(m * vec2(4.0, 3.0) + seed * 5.0) - 0.47) * 0.42 + (fbm(m * 13.0 + seed * 9.0) - 0.47) * 0.16 * clamp(40.0 / z, 0.0, 1.0), 0.0, 1.0); l *= mix(1.0, 0.44 + 0.56 * seen, moonlight); shown = mix(shade * 0.92, snow * 1.04, l) * mix(0.62, 1.0, clamp(open, 0.0, 1.0)); if (what.w > 0.5) { float step1 = floor(m.y / 30.0), bent = m.x + 26.0 * (vn(vec2(m.x / 44.0, m.y / 19.0)) - 0.5), a = vn(vec2(bent / 11.0 + step1 * 37.0, m.y / 26.0)), b = fbm(vec2(m.x / 210.0 + step1 * 0.23, m.y / 120.0)), e = vn(vec2(m.x / 3.4, m.y / 5.0 + step1)), bare = smoothstep(0.88, 0.55, n.z) * smoothstep(0.36, 0.58, a * 0.26 + b * 0.62 + e * 0.20) * 0.90; vec3 stone = mix(vec3(0.20, 0.205, 0.25), vec3(0.42, 0.41, 0.44), clamp(0.6 * a + 0.5 * e, 0.0, 1.0)); shown = mix(shown, stone * (shade * 1.7 * open + snow * 1.5 * face * moonlight + snow * 0.40 * (1.0 - moonlight)), bare); } shown += warm * (0.35 + 0.6 * snow);
    } else {
      vec3 light = night * (sky + 0.74 * moonlight * face * seen + 0.10 * (0.5 - 0.5 * n.z) * open + 0.10 * (1.0 - moonlight)) * own.y; shown = col * light + warm * (col * 1.15 + 0.03) * open + auroraTone * 0.05 * col * (0.5 + 0.5 * n.z);
      if (gloss > 0.0) { float fr = pow(1.0 - max(dot(n, -d), 0.0), 4.0); vec3 r = reflect(d, n), env = airOf(vec3(r.xy, abs(r.z) + 0.02)) * (r.z > 0.0 ? 1.0 : 0.55) * mix(1.0, 0.5, step(r.z, 0.0)); if (r.z <= 0.0) env = mix(env, shade * 0.8, 0.7); shown += env * gloss * (0.045 + 0.60 * fr) * open + moonTone * moonlight * seen * gloss * 0.9 * pow(max(dot(r, moon), 0.0), 60.0) + lampTone * point * gloss * 0.8; }
      if (kind == 9) { shown = col * 1.02; own2 = 1.0; }
      if (kind == 5) {
        vec2 size = color.xy; float r = h21(vec2(color.z * 3.0 + 1.0, floor(seed * 977.0))), lit = step(h21(vec2(color.z * 5.0 + 2.0, floor(seed * 613.0) + 9.0)), what.z); vec3 In = -normalize(N), Tx = vec3(In.y, -In.x, 0.0) * -1.0; Tx = vec3(-N.y, N.x, 0.0); vec3 go = vec3(dot(d, normalize(Tx)), d.z, max(dot(d, In), 0.05)); float g;
        vec3 inside = room(m, size, go, r, what.w, g); float fr = pow(1.0 - go.z, 4.0); vec3 rr = reflect(d, normalize(N)), mirror = airOf(vec3(rr.xy, abs(rr.z) + 0.02)); float rim = smoothstep(0.0, 0.10, min(min(m.x, size.x - m.x), size.y - m.y));
        shown = lit > 0.5 ? inside * mix(0.70, 1.0, rim) * 0.98 : mix(vec3(0.026, 0.036, 0.066) + inside * night * 0.06, mirror, 0.36 + 0.55 * fr); if (what.w < 0.5 && size.y > 3.0) shown *= 1.0 - 0.45 * max(line(m.x / 0.30, 0.05), line(m.y / 0.42, 0.04)); shown += lampTone * point * 0.3; own2 = lit * 0.55;
      }
      // snow blown against the foot of a wall
      if (place.z < 0.5 && (kind == 1 || kind == 2 || kind == 10) && abs(n.z) < 0.5) { float k = smoothstep(0.10, -0.12, m.y - 0.34 - 0.30 * vn(vec2(m.x * 1.1, seed * 30.0)) + 0.10 * vn(m * 9.0)); shown = mix(shown, mix(shade * 0.9, snow, 0.35 + 0.4 * face * seen * moonlight) * 0.9 + warm * 0.5, k * 0.85); }
    }
    vec3 haze = airOf(normalize(vec3(d.xy, max(d.z, 0.0) + 0.015))); float fog = 1.0 - exp(-z / sight); gl_FragColor = vec4(mix(mix(natural(shown), shown, own2), haze, fog * (1.0 - own2)), alpha);
  }`;

export type Make = (vertex: string, fragment: string, more: Record<string, IUniform>, how: 'cut' | 'soft', defines?: Record<string, number>) => ShaderMaterial;
/** One shape and everywhere it stands in this picture. */
export interface Shape { mesh: Mesh; data: Float32Array; buffer: InstancedInterleavedBuffer; count: number; geometry: InstancedBufferGeometry }

export function createSolids(make: Make, atlas: Atlas) {
  const panes = Object.values(atlas).filter((s) => s.group === 'pane'), target = new WebGLRenderTarget(SHADOW, SHADOW, { magFilter: NearestFilter, minFilter: NearestFilter }); target.depthTexture = new DepthTexture(SHADOW, SHADOW, UnsignedIntType); target.depthTexture.magFilter = target.depthTexture.minFilter = NearestFilter;
  if (panes.some((p) => p.page !== panes[0].page)) throw new Error('the window drawings must lie on one page');
  const shadow = { shadowMap: { value: target.depthTexture }, shadowMatrix: { value: new Matrix4() } }, lamps = Array.from({ length: LAMPS }, () => new Vector4());
  const uniforms = { ...shadow, only: { value: 0 }, panes: { value: panes.flatMap((s) => [(s.x + 1) / PAGE, (s.y + 1) / PAGE, (s.x + s.w - 1) / PAGE, (s.y + s.h - 1) / PAGE]) }, panePage: { value: panes[0].page }, lamps: { value: lamps }, lampTone: { value: [1, 0.70, 0.38] }, lampOn: { value: 1 } };
  const panesOf = make(vertex, fragment, uniforms, 'soft', { GLASS: 1 }), stiff = make(vertex, fragment, uniforms, 'cut'), bends = make(vertex, fragment, uniforms, 'cut', { BENT: 1 }), shapes: Shape[] = [];
  return {
    /** The moon does not shine through a carriage or a house: in its picture their windows are shut. */
    shut(yes: boolean) { panesOf.depthWrite = yes; },
    shadow, uniforms, target, shapes, lamps,
    shape(g: BufferGeometry, room: number, how: 'stiff' | 'bent' | 'glass' = 'stiff'): Shape {
      const geometry = new InstancedBufferGeometry(), data = new Float32Array(room * PLACE), buffer = new InstancedInterleavedBuffer(data, PLACE, 1); buffer.setUsage(DynamicDrawUsage); geometry.index = g.index; for (const n of ['position', 'normal', 'paint', 'more']) geometry.setAttribute(n, g.getAttribute(n) as BufferAttribute); ['i0', 'i1', 'i2'].forEach((n, i) => geometry.setAttribute(n, new InterleavedBufferAttribute(buffer, 4, i * 4))); geometry.instanceCount = 0;
      const mesh = new Mesh(geometry, how === 'bent' ? bends : how === 'glass' ? panesOf : stiff); mesh.frustumCulled = false; mesh.renderOrder = how === 'glass' ? 8 : 0.5; mesh.layers.enable(1); const s = { mesh, data, buffer, count: 0, geometry }; shapes.push(s); return s;
    },
    clear() { for (const s of shapes) s.count = 0; },
    put(s: Shape, o: V3, turn: number, size: number, own: number, bright: number, along: number, beside: number, way: number, ofTrain: number) { const n = s.count * PLACE; if (n >= s.data.length) return; s.data.set([o[0], o[1], o[2], Math.cos(turn), Math.sin(turn), size, own, bright, along, beside, way, ofTrain], n); s.count++; },
    send(on: boolean) { for (const s of shapes) { s.geometry.instanceCount = s.count; s.mesh.visible = on && s.count > 0; if (s.count) { s.buffer.clearUpdateRanges(); s.buffer.addUpdateRange(0, s.count * PLACE); s.buffer.needsUpdate = true; } } },
    /** Turns the moon's eye to a place, given from the camera's; \`eye\`: where the camera is on the map. It moves in whole points, so edges do not crawl. */
    aim(moon: V3, middle: V3, eye: V3) {
      const flat = Math.hypot(moon[0], moon[1]), r: V3 = [-moon[1] / flat, moon[0] / flat, 0], u: V3 = [-moon[2] * r[1], moon[2] * r[0], moon[0] * r[1] - moon[1] * r[0]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], step = (2 * HALF) / SHADOW, hold = (a: V3) => { const e = dot(eye, a); return Math.round((e + dot(middle, a)) / step) * step - e; }, x = hold(r), y = hold(u), z = dot(middle, moon);
      shadow.shadowMatrix.value.set(r[0] / HALF, r[1] / HALF, r[2] / HALF, -x / HALF, u[0] / HALF, u[1] / HALF, u[2] / HALF, -y / HALF, -moon[0] / DEEP, -moon[1] / DEEP, -moon[2] / DEEP, z / DEEP, 0, 0, 0, 1);
    },
    dispose() { target.dispose(); for (const s of shapes) s.geometry.dispose(); },
  };
}
export type Solids = ReturnType<typeof createSolids>;
