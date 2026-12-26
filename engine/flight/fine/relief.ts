/**
 * Mountains as water and ice leave them. Their heights are worked out once on the graphics card and kept in textures that roll along with the
 * camera: a fine one near it and a coarse one far out, for each side of the line. Across the line the points lie closer together where the camera
 * is closer. A dense net takes its heights from there; light, shadow and rock are worked out for every point of the picture.
 *
 * The gullies follow the idea of the "erosion filter" (Clay John, Felix Westin, Rune Skovbo Johansen): stripes that run down the slope, each finer
 * set of them turned by the coarser ones, faded out where ridges and creases are, so every place can be worked out by itself.
 */
import { BufferAttribute, BufferGeometry, DataTexture, FloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, NearestFilter, RepeatWrapping, RGBAFormat, Scene, WebGLRenderTarget, type Camera, type IUniform, type ShaderMaterial, type WebGLRenderer } from 'three';
import { dither } from '../../../fx/shared.ts';
import type { Bend, V3 } from '../path.ts';
import { air, bent, f, noise, natural } from '../shaders.ts';
import { FLOOR } from '../world.ts';

/** Points of a height map along the line and across it; how far apart they are along it, m, near and far; where the map begins and ends. */
const ALONG = 2048, ACROSS = 1536, FINE = 3, COARSE = 12, Y0 = FLOOR - 40, Y1 = 17600, SPAN = Math.log(Y1 / Y0), BLOCK = 64;
/** The land's character is kept at places this far apart along the whole line. */
const CELL = 64;

const heights = `
  uniform sampler2D about; uniform float aboutFrom;
  vec4 character(float X, int y) { float u = clamp((X - aboutFrom) / ${f(CELL)}, 0.0, float(textureSize(about, 0).x) - 1.001); int i = int(u); return mix(texelFetch(about, ivec2(i, y), 0), texelFetch(about, ivec2(i + 1, y), 0), u - float(i)); }
  vec2 way2(vec2 i) { float a = h21(i) * 6.2832; return vec2(cos(a), sin(a)); }
  float gn(vec2 p) { vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return 1.5 * mix(mix(dot(way2(i), f), dot(way2(i + vec2(1, 0)), f - vec2(1, 0)), u.x), mix(dot(way2(i + vec2(0, 1)), f - vec2(0, 1)), dot(way2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y); }
  float ridges(vec2 p, int n) { float s = 0.0, a = 0.5, w = 1.0; for (int i = 0; i < n; i++) { float g = gn(p), r = 1.0 - min(1.0, 1.25 * sqrt(g * g + 0.0045)); r *= sqrt(sqrt(r)); s += a * r * w; w = clamp(r * 1.5, 0.0, 1.0); p = mat2(1.62, 1.22, -1.22, 1.62) * p + 11.7; a *= 0.36; } return s; }
  // the great shapes, before any water has run over them. y: how far up between valley and summit
  vec2 massif(vec2 P, vec2 who) {
    float side = P.y > 0.0 ? 0.0 : 57.0, d = abs(P.y) - ${f(FLOOR)} - 420.0 * vn(vec2(P.x / 1700.0, side)); if (d <= 0.0) return vec2(2.0, 0.0);
    vec2 q = P + side * 1000.0; q += 260.0 * (vec2(vn(q / 900.0), vn(q / 900.0 + 31.0)) - 0.5);
    float env = smoothstep(0.0, 2300.0, d), sharp = ridges(q / 2500.0, 3), blunt = 0.0, a = 0.5; vec2 r = q / 1500.0; for (int i = 0; i < 4; i++) { blunt += a * vn(r); r = mat2(1.6, 1.2, -1.2, 1.6) * r + 5.1; a *= 0.42; }
    float k = mix(blunt * 0.86, sharp * 1.36 - 0.10, who.y) * (0.52 + 0.75 * vn(q / 3700.0));
    return vec2(2.0 + env * who.x * k + smoothstep(0.0, 380.0, d) * (12.0 + 60.0 * vn(q / 340.0)), clamp(k * env * 1.9, 0.0, 1.0));
  }
  // stripes that run along a slope: height and steepness of a wave, put together from pieces with a middle of their own
  vec2 stripes(vec2 p, vec2 across) {
    vec2 i = floor(p), s = vec2(0.0); float w = 0.0;
    for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) { vec2 c = i + vec2(x, y), o = p - c + 0.5 - vec2(h21(c), h21(c + 71.0)) * 0.9 - 0.05; float k = max(0.0, exp(-dot(o, o) * 2.0) - 0.0111), a = dot(o, across) * 6.2832; s += k * vec2(cos(a), sin(a)); w += k; }
    s /= max(w, 1e-4); return s / max(length(s), 0.5);
  }
  float slowly(float x) { x = 1.0 - clamp(x, 0.0, 1.0); return 1.0 - x * x; }
  // x: height, m; y: -1 at the bottom of a gully .. 1 on a ridge
  vec2 relief(vec2 P) {
    vec2 who = character(P.x, 0).xy, m = massif(P, who); if (m.y <= 0.0 && m.x <= 2.0) return vec2(2.0, 0.0);
    const float e = 60.0; vec4 r = vec4(massif(P + vec2(e, 0.0), who).x, massif(P - vec2(e, 0.0), who).x, massif(P + vec2(0.0, e), who).x, massif(P - vec2(0.0, e), who).x); vec2 g = vec2(r.x - r.y, r.z - r.w) / (2.0 * e);
    float steep = length(g), h = mix(m.x, dot(r, vec4(0.25)), 0.72), mask = slowly(steep * 1.9), aim = clamp(m.y * 2.2 - 0.9, -1.0, 1.0), much = mix(0.45, 1.0, who.y) * who.x * 0.056 * smoothstep(0.0, 0.22, m.y), wide = mix(900.0, 720.0, who.y), sharp = mix(0.55, 1.0, who.y);
    vec2 slope = g / max(steep, 1e-4) * 0.75; vec2 p = P + (P.y > 0.0 ? 0.0 : 5000.0);
    for (int i = 0; i < 6; i++) {
      vec2 dir = normalize(slope + 1e-5), across = vec2(-dir.y, dir.x), w = stripes(p / wide * 1.0, across); float here = mix(aim, w.x * 0.62, mask); h += here * much;
      slope += -sign(w.y) * across * much * 6.2832 / wide * 0.9; aim = here; float rim = slowly(abs(w.y) * 0.95); mask = (1.0 - pow(1.0 - mask, 1.6)) * mix(1.0, rim, sharp); p += 137.0; wide *= 0.5; much *= 0.46;
    }
    // loose stones and drifts
    h += (vn(P / 31.0) + 0.5 * vn(P / 13.0) - 0.75) * 3.2 * smoothstep(0.02, 0.2, m.y);
    return vec2(max(h, 2.0), clamp(aim * 1.3, -1.0, 1.0));
  }`;

const bakeFragment = `
  ${noise} ${heights} uniform vec4 place; // where the piece begins on the map; the first point's X; m between points; the side
  void main() {
    vec2 c = gl_FragCoord.xy; float v = c.y / ${f(ACROSS)}; vec2 P = vec2(place.y + (c.x - place.x) * place.z, place.w * ${f(Y0)} * exp(v * ${SPAN.toFixed(6)})), e = vec2(place.z, max(1.5, abs(P.y) * ${(SPAN / ACROSS).toFixed(8)}));
    vec2 h = relief(P); gl_FragColor = vec4(h.x, (relief(P + vec2(e.x, 0.0)).x - relief(P - vec2(e.x, 0.0)).x) / (2.0 * e.x), (relief(P + vec2(0.0, e.y)).x - relief(P - vec2(0.0, e.y)).x) / (2.0 * e.y), h.y);
  }`;

/** What changes slowly or not at all, kept beside the heights at half their fineness: x: how much of the moon a place sees, y: how much a tree there sees, z: wood, w: how open the sky is. */
const COVER = 2, STEP = 192, WAIT = 16;
const coverFragment = (read: string, woods: string) => `
  ${noise} ${heights} ${read} ${woods} uniform vec4 spot; uniform vec2 turns; uniform vec3 there; uniform float seenFrom; // spot: as place; turns: how the line lies at both ends; there: the moon; seenFrom: the camera along the line
  void main() {
    vec2 c = gl_FragCoord.xy; float v = c.y / ${f(ACROSS / COVER)}, along = (c.x - spot.x) / ${f(BLOCK / COVER)}, turn = mix(turns.x, turns.y, along); vec2 P = vec2(spot.y + (c.x - spot.x) * spot.z, spot.w * ${f(Y0)} * exp(v * ${SPAN.toFixed(6)})), at = vec2(P.x - seenFrom, P.y);
    vec4 land = landAt(at, 0.7); float h = land.x, near = landAt(at, 3.5).x, wide = landAt(at, 5.5).x, vast = landAt(at, 7.0).x; vec2 g = vec2(land.y / cos(turn) - land.z * tan(turn), land.z);
    gl_FragColor = vec4(moonSeen(at, h, there, turn, 40, 0.0), moonSeen(at, h + 8.0, there, turn, 24, 0.0), woodAt(P, h, length(g), land.w, character(P.x, 0).x), clamp(1.0 - 0.030 * (near - h) - 0.0095 * (wide - h) - 0.0024 * (vast - h), 0.22, 1.12) / 1.12);
  }`;

/** Reads the height maps: height, how it changes along and beside the line, ridge or gully. `at`: m along the line from the camera, and beside it. */
export const readRelief = `
  uniform sampler2D fineMap; uniform sampler2D coarseMap; uniform vec2 rolled; // the camera's place on the two maps
  vec2 onFine(vec2 at) { return vec2(at.x / ${f(ALONG * FINE)} + rolled.x, log(max(abs(at.y), ${f(Y0)}) / ${f(Y0)}) / ${SPAN.toFixed(6)}); }
  vec2 onCoarse(vec2 at) { return vec2(at.x / ${f(ALONG * COARSE)} + rolled.y, log(max(abs(at.y), ${f(Y0)}) / ${f(Y0)}) / ${SPAN.toFixed(6)}); }
  float farOut(float dx) { return smoothstep(${f(ALONG * FINE * 0.5 - 620)}, ${f(ALONG * FINE * 0.5 - 260)}, abs(dx)); }
  vec4 landAt(vec2 at, float lod) { float k = farOut(at.x); if (k <= 0.0) return textureLod(fineMap, onFine(at), lod); vec4 b = textureLod(coarseMap, onCoarse(at), max(lod - 2.0, 0.0)); return k >= 1.0 ? b : mix(textureLod(fineMap, onFine(at), lod), b, k); }
  uniform sampler2D fineCover; uniform sampler2D coarseCover;
  vec4 coverAt(vec2 at) { float k = farOut(at.x); if (k <= 0.0) return textureLod(fineCover, onFine(at), 0.0); vec4 b = textureLod(coarseCover, onCoarse(at), 0.0); return k >= 1.0 ? b : mix(textureLod(fineCover, onFine(at), 0.0), b, k); }
  // the moon over the ridges: how much of it is seen from here. \`turn\`: how the line lies on the map
  float moonSeen(vec2 at, float h, vec3 moon, float turn, int n, float jitter) {
    vec2 go = vec2(moon.x / cos(turn), moon.y - tan(turn) * moon.x) / length(moon.xy); float rise = moon.z / length(moon.xy), open = 1.0, s = 14.0 * (1.0 + 0.3 * jitter), grow = pow(4600.0 / 14.0, 1.0 / float(n));
    for (int i = 0; i < n; i++) { vec2 q = at + go * s; if (sign(q.y) != sign(at.y) || abs(q.y) < ${f(Y0)}) break; float over = h + 2.0 + s * rise - landAt(q, max(0.0, log2(s / 110.0))).x; open = min(open, 0.5 + over / (s * 0.055 + 3.0)); if (open <= 0.0 || h + s * rise > 1700.0) break; s *= grow; }
    return smoothstep(0.0, 1.0, open);
  }`;

const reliefVertex = `
  attribute vec2 cell; ${bent} uniform float ridgeFirst; uniform float lineX; uniform mat4 viewProjection; varying vec3 rel; varying vec3 at; varying float turn; ${readRelief}
  void main() { float dx = cell.x + ridgeFirst; vec4 a = row(dx, 0); float h = landAt(vec2(dx, cell.y), 1.1 + clamp(log2(max(abs(dx), 1400.0) / 1400.0), 0.0, 2.0)).x; at = vec3(dx, cell.y, h); turn = a.z; rel = vec3(onMap(a, cell.y), h - mine.y); gl_Position = viewProjection * vec4(rel, 1.0); }`;

/** Where trees stand on a slope: 0..1. The net shades it, and the trees ask it too. */
export const woods = `
  float treeline(float amp, float wash) { return 60.0 + amp * 0.24 + 85.0 * wash; }
  float woodAt(vec2 P, float h, float steep, float gully, float amp) {
    float wash = fbm(P / 260.0 + 7.0) - 0.47, line = treeline(amp, wash) - 34.0 * gully; float w = smoothstep(line + 34.0, line - 40.0, h) * smoothstep(1.15, 0.80, steep);
    // clearings, and the tracks of avalanches down the gullies
    w *= 1.0 - 0.92 * smoothstep(0.53, 0.64, fbm(P / vec2(330.0, 250.0) + 50.0)); return w * (1.0 - 0.9 * smoothstep(-0.35, -0.8, gully) * smoothstep(0.35, 0.6, steep));
  }`;

const reliefFragment = `
  varying vec3 rel; varying vec3 at; varying float turn; uniform float lineX; uniform vec3 snow; uniform vec3 shade; uniform float sight; uniform float moonlight; ${noise} ${heights} ${readRelief} ${woods} ${air} ${natural} ${dither}
  float crumbs(vec2 p, float px) { return (vn(p / 7.0) - 0.5) * clamp(2.0 - px / 2.2, 0.0, 1.0) * 1.0 + (vn(p / 2.9 + 40.0) - 0.5) * clamp(2.0 - px / 0.9, 0.0, 1.0) * 0.45; }
  // a pattern on a wall: along it whichever way it looks
  float onWall(vec2 p, float up, float wide, float turned) { return mix(vn(vec2(p.x / wide, up)), vn(vec2(p.y / wide + 77.0, up)), turned); }
  void main() {
    float z = length(rel), px = z / 1300.0; vec3 d = rel / z; vec2 P = vec2(lineX + at.x, at.y);
    float k = farOut(at.x); vec2 ua = onFine(at.xy), ub = onCoarse(at.xy), ax = dFdx(ua), ay = dFdy(ua), bx = dFdx(ub), by = dFdy(ub); vec4 land = k >= 1.0 ? textureGrad(coarseMap, ub, bx, by) : textureGrad(fineMap, ua, ax, ay); if (k > 0.0 && k < 1.0) land = mix(land, textureGrad(coarseMap, ub, bx, by), k); vec4 kept = coverAt(at.xy); float h = at.z, gully = land.w, tn = tan(turn);
    // from the frame of the line onto the map
    vec2 g = vec2(land.y / cos(turn) - land.z * tn, land.z); float steep = length(g);
    // how deep a place lies between its neighbours: the sky does not reach into it
    float open = kept.w * 1.12 * mix(0.80, 1.06, 0.5 + 0.5 * gully);
    // rock where snow cannot hold: on what is steep, on ribs, in ledges one above the other
    float n1 = vn(P / 46.0) - 0.5, n2 = fbm(P / 17.0) - 0.47, dab = crumbs(P, px); vec2 fall = g / max(steep, 1e-3); float turned = smoothstep(0.35, 0.65, fall.x * fall.x);
    // folds and faults: neither the beds nor the gullies run straight
    vec2 bent = vec2(0.0); if (steep > 0.55) bent = vec2(onWall(P + 33.0, h / 52.0, 70.0, turned) - 0.5 + 0.5 * (onWall(P + 811.0, h / 21.0, 31.0, turned) - 0.5), onWall(P + 1370.0, h / 64.0, 58.0, turned) - 0.5 + 0.5 * (onWall(P + 270.0, h / 25.0, 24.0, turned) - 0.5)); vec2 S = P + 52.0 * bent.x;
    float bed = h + 0.12 * P.x + 0.22 * P.y + 14.0 * n1 + 2.5 * n2 + 34.0 * bent.y, ledge = (onWall(P, bed / 27.0, 130.0, turned) - 0.5) * 0.9 + 0.8 * (onWall(P + 500.0, bed / 11.0, 52.0, turned) - 0.5) * clamp(2.0 - px / 4.5, 0.0, 1.0) + 0.6 * (onWall(P + 900.0, bed / 4.4, 21.0, turned) - 0.5) * clamp(2.0 - px / 1.8, 0.0, 1.0);
    float streak = (onWall(S, (h + 9.0 * n1) / 46.0, 9.0, turned) - 0.5) * clamp(2.0 - px / 3.6, 0.0, 1.0) + 0.8 * (onWall(S + 300.0, (h + 14.0 * n1) / 95.0, 27.0, turned) - 0.5);
    float bare = smoothstep(0.90, 1.16, steep + 0.24 * gully + 0.34 * n1 + 0.12 * n2 + 0.42 * ledge + 0.24 * streak + 0.10 * dab) * smoothstep(20.0, 90.0, h);
    // the finest shape, only in the light
    float amount = 0.55 * bare + 0.10; vec2 fine = vec2(crumbs(P + vec2(1.1, 0.0), px) - dab, crumbs(P + vec2(0.0, 1.1), px) - dab) * 1.5; fine += (-fall * ledge * 1.5 + vec2(-fall.y, fall.x) * streak * 1.6) * bare; vec3 N = normalize(vec3(-(g + fine * amount), 1.0));
    float face = dot(N, moon), seenMoon = kept.x, lit = max(face, 0.0) * seenMoon * moonlight;
    float sky = (0.42 + 0.58 * N.z) * open, back = max(dot(N, normalize(vec3(-moon.xy, 0.55))), 0.0);
    vec3 dark = shade * (0.50 + 0.62 * sky + 0.16 * back) , bright = snow * 1.22; vec3 white = dark * (0.62 + 0.40 * open) + (bright - shade * 0.55) * (lit * 1.38) + (snow - shade) * (1.0 - moonlight) * 0.42 * sky * N.z;
    // the crust of the snow shines towards the moon
    white += moonTone * 0.16 * pow(max(dot(reflect(d, N), moon), 0.0), 10.0) * seenMoon * moonlight;
    float tone = 0.55 + 0.9 * ledge + 0.4 * n2 + 0.25 * dab + 0.5 * streak; vec3 stone = mix(vec3(0.130, 0.135, 0.170), vec3(0.400, 0.385, 0.400), clamp(tone, 0.0, 1.0)), rock = stone * (shade * 1.9 * sky + snow * 1.55 * lit + snow * (1.0 - moonlight) * 0.35 * sky);
    vec3 c = mix(white, rock, bare);
    // the forest, seen from too far for single trees
    float wood = kept.z; if (wood > 0.01) {
      float crowns = vn(P / 6.5) * 0.55 + 0.45 * vn(P / 14.0 + 30.0), see = clamp(2.2 - px / 3.2, 0.0, 1.0); crowns = mix(0.5, crowns, see); float white2 = smoothstep(0.52, 0.86, crowns + 0.10 * n1 + 0.10 * N.z);
      vec3 tree = mix(vec3(0.085, 0.105, 0.120), vec3(0.42, 0.46, 0.55), white2 * 0.55 + 0.10), leaf = tree * (shade * 1.5 * open * (0.55 + 0.5 * crowns) + snow * 1.25 * seenMoon * moonlight * clamp(0.30 + face, 0.0, 1.0) + snow * (1.0 - moonlight) * 0.30); c = mix(c, natural(leaf), wood * mix(0.72, 0.94, smoothstep(900.0, 2200.0, z)));
    }
    c += auroraTone * (0.12 * N.z * open + 0.02) * (0.35 + 0.65 * (1.0 - bare));
    vec3 haze = airOf(normalize(vec3(d.xy, max(d.z, 0.0) + 0.02)));
    // the air lies thicker in the valley than on the heights
    float far = 1.0 - exp(-z / (sight * 2.1) * mix(1.25, 0.62, smoothstep(40.0, 700.0, h))); gl_FragColor = vec4(mix(c, haze, far) + dither(), 1.0);
  }`;

type Make = (vertex: string, fragment: string, more: Record<string, IUniform>, how: 'solid' | 'soft' | 'cut' | 'screen') => ShaderMaterial;

export interface ReliefOptions {
  make: Make; way: Bend;
  /** Height of the mountains, how craggy they are, how tall trees grow; and the shares of each kind of tree, added up. */
  about(X: number): [[number, number, number, number], [number, number, number, number]];
  /** The whole line, m. */
  length: number;
  screenVertex: string; alone(m: ShaderMaterial): Scene;
}

export function createRelief(o: ReliefOptions) {
  const from = -14400, count = Math.ceil((o.length + 28800) / CELL), data = new Float32Array(count * 2 * 4); for (let i = 0; i < count; i++) { const [a, b] = o.about(from + i * CELL); data.set(a, i * 4); data.set(b, (count + i) * 4); }
  const about = new DataTexture(data, count, 2, RGBAFormat, FloatType); about.magFilter = about.minFilter = NearestFilter; about.needsUpdate = true;
  const who = { about: { value: about }, aboutFrom: { value: from } }, rolled = { value: [0, 0] as number[] }, first = { value: 0 };
  const bakeU = { ...who, place: { value: [0, 0, 1, 1] as number[] } }, bakeScene = o.alone(o.make(o.screenVertex, bakeFragment, bakeU, 'screen'));
  const page = () => { const r = new WebGLRenderTarget(ALONG, ACROSS, { type: FloatType, depthBuffer: false, magFilter: LinearFilter, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, wrapS: RepeatWrapping, anisotropy: 4 }); r.scissorTest = true; return r; };
  const sheet = () => { const r = new WebGLRenderTarget(ALONG / COVER, ACROSS / COVER, { depthBuffer: false, magFilter: LinearFilter, minFilter: LinearFilter, wrapS: RepeatWrapping }); r.scissorTest = true; return r; };
  const sides = [1, -1].map((side) => ({ side, maps: [FINE, COARSE].map((step) => ({ step, target: page(), cover: sheet(), held: new Int32Array(ALONG / BLOCK).fill(-(2 ** 31)), kept: new Array<string>(ALONG / BLOCK).fill('') })) }));
  const coverU = { ...who, fineMap: { value: sides[0].maps[0].target.texture }, coarseMap: { value: sides[0].maps[1].target.texture }, fineCover: { value: null }, coarseCover: { value: null }, rolled: { value: [0, 0] as number[] }, spot: { value: [0, 0, 1, 1] as number[] }, turns: { value: [0, 0] as number[] }, there: { value: [0, 0, 1] as number[] }, seenFrom: { value: 0 } }, coverScene = o.alone(o.make(o.screenVertex, coverFragment(readRelief, woods), coverU, 'screen'));

  // ---- the net: rows ever farther apart, columns at fixed places along the line
  const rows: number[] = []; for (let y = FLOOR - 30; y < 17000; y += Math.max(3.6, y * 0.0040)) rows.push(y);
  const columns = [0]; { let x = 0; for (const [d, end] of [[8, 1536], [16, 3072], [24, 6144], [48, 11328]]) while (x < end) { x += d; columns.push(x, -x); } columns.sort((a, b) => a - b); }
  const R = rows.length, C = columns.length, WIDE = 48, index = new Uint32Array(WIDE * (R - 1) * 6); { let n = 0; for (let c = 0; c < WIDE; c++) for (let r = 0; r < R - 1; r++) { const i = c * R + r; index.set([i, i + R, i + 1, i + 1, i + R, i + R + 1], n); n += 6; } }
  const shared = new BufferAttribute(index, 1), geometries: BufferGeometry[] = [], pieces: { mesh: Mesh; x0: number; x1: number; side: number }[] = [];
  for (const { side, maps } of sides) {
    const material = o.make(reliefVertex, reliefFragment, { ...who, fineMap: { value: maps[0].target.texture }, coarseMap: { value: maps[1].target.texture }, fineCover: { value: maps[0].cover.texture }, coarseCover: { value: maps[1].cover.texture }, rolled, ridgeFirst: first }, 'solid');
    for (let c = 0; c < C - 1; c += WIDE) {
      const n = Math.min(WIDE, C - 1 - c), a = new Float32Array((n + 1) * R * 2), g = new BufferGeometry(); for (let i = 0; i <= n; i++) for (let r = 0; r < R; r++) { a[(i * R + r) * 2] = columns[c + i]; a[(i * R + r) * 2 + 1] = rows[r] * side; }
      g.setAttribute('cell', new BufferAttribute(a, 2)); g.setAttribute('position', new BufferAttribute(new Float32Array((n + 1) * R * 3), 3)); g.setIndex(shared); g.setDrawRange(0, n * (R - 1) * 6); geometries.push(g); const mesh = new Mesh(g, material); mesh.frustumCulled = false; mesh.renderOrder = 2 + Math.abs(columns[c] + columns[c + n]) * 1e-6; pieces.push({ mesh, x0: columns[c], x1: columns[c + n], side });
    }
  }
  const mod = (a: number, n: number) => ((a % n) + n) % n;
  return {
    pieces, triangles: (C - 1) * (R - 1) * 4,
    /** What a shader needs to ask for heights on a side. */
    asks: (side: number) => { const s = sides.find((q) => q.side === side)!; return { ...who, fineMap: { value: s.maps[0].target.texture }, coarseMap: { value: s.maps[1].target.texture }, fineCover: { value: s.maps[0].cover.texture }, coarseCover: { value: s.maps[1].cover.texture }, rolled }; },
    /** Works out what has come near, and moves the net. */
    follow(renderer: WebGLRenderer, camera: Camera, X: number, t: number, moonAt: (t: number) => V3) {
      first.value = Math.round(X / 48) * 48 - X; rolled.value = [mod(X, ALONG * FINE) / (ALONG * FINE), mod(X, ALONG * COARSE) / (ALONG * COARSE)];
      for (const { side, maps } of sides) for (const m of maps) {
        const wide = BLOCK * m.step, k0 = Math.floor(X / wide) - m.held.length / 2 + 1, slots = m.held.length;
        // pieces that lie next to each other are worked out together
        for (let k = k0; k < k0 + slots; k++) {
          let n = 0; const at = mod(k, slots); while (k + n < k0 + slots && at + n < slots && m.held[at + n] !== k + n) { m.held[at + n] = k + n; n++; }
          if (!n) continue; m.target.viewport.set(at * BLOCK, 0, n * BLOCK, ACROSS); m.target.scissor.copy(m.target.viewport); bakeU.place.value = [at * BLOCK, k * wide, m.step, side]; renderer.setRenderTarget(m.target); renderer.render(bakeScene, camera); k += n - 1;
        }
      }
      // light and wood: a piece is worked out anew when the camera has come nearer by a step or the moon has moved on, always as if from the same place and time, so a picture never depends on the pictures before it
      for (const { side, maps } of sides) { coverU.fineMap.value = maps[0].target.texture; coverU.coarseMap.value = maps[1].target.texture; for (const m of maps) {
        const wide = BLOCK * m.step, slots = m.kept.length, k0 = Math.floor(X / wide) - slots / 2 + 1, own = BLOCK / COVER; for (let k = k0; k < k0 + slots; k++) {
          const at = mod(k, slots), late = mod(k * 0.618 + side * 0.31, 1), from = Math.floor((X - k * wide) / STEP + late), when = Math.floor(t / WAIT + late), key = `${k} ${from} ${when}`; if (m.kept[at] === key) continue; m.kept[at] = key;
          const seenFrom = k * wide + (from - late + 0.5) * STEP; coverU.seenFrom.value = seenFrom; coverU.rolled.value = [mod(seenFrom, ALONG * FINE) / (ALONG * FINE), mod(seenFrom, ALONG * COARSE) / (ALONG * COARSE)]; coverU.there.value = moonAt((when - late + 0.5) * WAIT); coverU.turns.value = [o.way.heading(k * wide), o.way.heading((k + 1) * wide)]; coverU.spot.value = [at * own, k * wide, m.step * COVER, side];
          m.cover.viewport.set(at * own, 0, own, ACROSS / COVER); m.cover.scissor.copy(m.cover.viewport); renderer.setRenderTarget(m.cover); renderer.render(coverScene, camera);
        }
      } }
      renderer.setRenderTarget(null);
    },
    /** Leaves out what the camera cannot see. */
    show(on: boolean, X: number, seen: (from: number, to: number, y0: number, y1: number, low: number, high: number) => boolean) { for (const p of pieces) p.mesh.visible = on && seen(X + first.value + p.x0, X + first.value + p.x1, p.side * (FLOOR - 30), p.side * 17000, 0, 1900); },
    dispose() { about.dispose(); for (const g of geometries) g.dispose(); for (const s of sides) for (const m of s.maps) { m.target.dispose(); m.cover.dispose(); } },
  };
}
export type Relief = ReturnType<typeof createRelief>;
export type { V3 };
