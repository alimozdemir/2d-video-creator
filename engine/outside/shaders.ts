/** Shaders of a ride seen from outside. As in engine/journey: pixels of a 1920x1080 frame, y down, premultiplied sRGB. */
import { dither } from '../../fx/shared.ts';
import { place, skyFragment as sky } from '../journey/shaders.ts';
import { APART, TRACK } from './world.ts';

/** A number of the world as the shaders read it. */
const f = (x: number) => x.toFixed(3);

const noise = `
  float h21(vec2 p) { uvec2 q = uvec2(ivec2(p) + 1048576); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n = (n ^ (n >> 15)) * 2246822519u; n ^= n >> 13; return float(n & 0xffffffu) / 16777215.0; }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= 0.5; } return s; }`;

/** The same sky as from the carriage, but its foot follows the horizon of this camera and there is more of it. */
export const skyFragment = sky.replace('varying vec2 p;', 'varying vec2 p; uniform float horizon; uniform vec4 sun; uniform vec3 sunTone;').replace('(500.0 - p.y) / 366.0', '(horizon - p.y) / 540.0')
  // the sun of other seasons than winter: its disc, the glow round it, and the band of light it leaves along the horizon
  .replace('float cover = 0.0, lit = 0.0;', `float cover = 0.0, lit = 0.0;
    #ifdef SEASONS
      vec2 sd = p - sun.xy; float sr = length(sd * vec2(0.8, 1.0));
      c += sunTone * sun.w * (0.55 * exp(-length(sd * vec2(0.42, 1.25)) / 260.0) + 0.24 * exp(-sr / 80.0)) * (1.0 - 0.55 * c);
      c = mix(c, vec3(1.0, 0.97, 0.84), sun.w * (1.0 - smoothstep(sun.z - 1.5, sun.z + 1.5, length(sd))));
    #endif`)
  .replace('vec3 cl = mix(cloudDark, cloudLit * (1.0 + 1.1 * by), lit)', `
    #ifdef SEASONS
      by += sun.w * 0.55 * exp(-length((p - sun.xy) * vec2(0.5, 1.0)) / 380.0);
    #endif
    vec3 cl = mix(cloudDark, cloudLit * (1.0 + 1.1 * by), lit)`);

export const groundVertex = `${place}
  attribute vec4 a; attribute vec3 b; varying vec3 w; varying vec4 v; varying float far; uniform vec3 view;
  void main() { // a: dx, height, beyond the rails, light on the slope; b: water, frozen, X for the pattern; view: distance, eye, horizon
    float z = max(view.x + a.z, 6.05); w = vec3(b.z, a.z, a.x); v = vec4(a.w, b.x, b.y, a.y); far = z;
    vec2 s = ndc(vec2(960.0 + a.x * 1400.0 / z, view.z + (view.y - a.y) * 1400.0 / z));
    gl_Position = vec4(s * z, z - 6.0, z);
  }`;
export const groundFragment = `
  varying vec3 w; varying vec4 v; varying float far; uniform vec3 snow; uniform vec3 shade; uniform vec3 haze; uniform float sight; uniform vec4 pools[24]; uniform vec3 poolColor[24];
  uniform float blur; uniform vec3 skyLow; uniform vec3 skyHigh; uniform float time; uniform sampler2D windows; uniform vec3 train; uniform float second; uniform vec2 other; uniform vec3 glow;
  uniform vec4 year; uniform vec4 yearNext; uniform vec3 grass; uniform vec3 sunAt; uniform vec3 sunTone;
  ${noise} ${dither}
  float shine(float u, float wide) { float lod = max(0.0, log2(wide * 1024.0 / train.y) - 1.0), s = 0.0; for (int i = 0; i < 5; i++) { float k = float(i) / 4.0 - 0.5; s += textureLod(windows, vec2((u + k * wide) / train.y, 0.5), lod).r * (1.0 - abs(k)); } return s / 3.5; }
  void main() {
    float z = far, X = w.x, Y = w.y, fine = clamp(60.0 / z, 0.0, 1.0) / (1.0 + blur * 0.12), px = z / 1400.0;
    float raised = smoothstep(-1.3, -0.6, v.w);
    float drift = fbm(vec2(X * 0.055, Y * 0.16)) - 0.47, soft = fbm(vec2(X * 0.012 + 3.0, Y * 0.035)) - 0.47, brush = (fbm(vec2(X * 0.35, Y * 1.3)) - 0.47) * fine;
    float close = smoothstep(-6.0, -16.0, Y), dune = (fbm(vec2(X * 0.030 + Y * 0.05, Y * 0.21 + 7.0)) - 0.47) * close;
    float l = clamp(0.50 + v.x * 1.5 + drift * 0.60 + soft * 0.55 + brush * 0.30 + dune * 1.5 - 0.16 * close, 0.0, 1.0);
    vec3 c = mix(shade, snow, l), snowy = c; float lies = 1.0;
    #ifdef SEASONS // year: snow on the ground, colour of the leaves, how wet, fallen leaves; yearNext: how much each grows per metre along the line
      vec4 now = clamp(year + yearNext * w.z, 0.0, 1.0); float patchy = fbm(vec2(X * 0.045, Y * 0.13) + 60.0) * 0.72 + 0.28 * fbm(vec2(X * 0.4, Y * 1.1) + 13.0);
      lies = smoothstep(-0.09, 0.09, now.x * 1.72 - 0.36 - patchy - 0.35 * v.x);
      float field = smoothstep(0.38, 0.62, fbm(vec2(X * 0.0065, Y * 0.021) + 21.0)), blade = fbm(vec2(X * 1.6, Y * 3.1) + 4.0) - 0.47;
      vec3 turf = mix(grass, grass * vec3(1.28, 1.12, 0.78) + vec3(0.03, 0.02, 0.0), field * (0.35 + 0.65 * now.y)) * (0.66 + 0.62 * l + 0.55 * blade * fine + 0.25 * brush);
      // leaves that came down lie about, most of them near the trees
      float leaf = step(0.72, h21(floor(vec2(X * 5.0, Y * 5.0)))) * smoothstep(0.42, 0.62, fbm(vec2(X * 0.09, Y * 0.13) + 80.0)) * clamp(26.0 / z - 0.15, 0.0, 1.0) / (1.0 + blur * 0.25);
      turf = mix(turf, vec3(0.86, 0.56, 0.16) * (0.55 + 0.75 * h21(floor(vec2(X * 5.0, Y * 5.0)) + 9.0)), leaf * now.w * 0.8);
      c = mix(turf * snow, c, lies);
    #endif
    if (v.y > 0.01) {
      float wave = (fbm(vec2(X * 0.045, log(z) * 13.0 + time * 0.10)) - 0.47) * clamp(260.0 / z, 0.10, 1.0);
      vec3 open = mix(skyHigh * 0.78, skyLow * 0.92, clamp(0.45 + wave * 1.6 + (z - 200.0) / 1400.0, 0.0, 1.0)) * 0.86 + glow * (0.55 + wave);
      float bare = smoothstep(0.50, 0.66, fbm(vec2(X * 0.018, Y * 0.05) + 40.0));
      vec3 ice = mix(mix(shade, snow, clamp(0.60 + soft * 0.5 + drift * 0.18, 0.0, 1.0)), mix(skyHigh, skyLow, 0.55) * 1.05 + glow * 0.6, bare * 0.42);
      float e = smoothstep(0.35, 0.65, v.y + 0.25 * (fbm(vec2(X * 0.12, Y * 0.2)) - 0.5));
      #ifdef SEASONS
        // the low sun draws a road of light over the water
        float road = exp(-abs(960.0 + w.z * 1400.0 / z - sunAt.x) / (60.0 + 26000.0 / z)) * smoothstep(0.42, 0.62, fbm(vec2(X * 0.16, log(z) * 46.0 + time * 0.5)));
        open += sunTone * sunAt.z * road * 1.1;
      #endif
      c = mix(c, mix(open, ice, v.z), e);
    }
    if (v.y < -0.5) { // the platform: trodden snow, a gritted path, the pale line at the edge
      float crumb = fbm(vec2(X * 5.5, Y * 13.0)) - 0.47, worn = fbm(vec2(X * 0.32, Y * 0.9)) - 0.47, grit = fbm(vec2(X * 2.6, Y * 5.2)) - 0.47;
      vec3 stone = mix(vec3(0.17, 0.185, 0.235), vec3(0.30, 0.32, 0.40), clamp(0.5 + grit * 1.1 * fine, 0.0, 1.0)), trod = snowy * (0.92 + crumb * 0.45 * fine);
      float tread = clamp(0.72 + worn * 2.2 + grit * 0.5 * fine, 0.0, 1.0);
      #ifdef SEASONS
        stone = mix(stone * (0.55 + 1.05 * snow), skyLow * 0.62, now.z * clamp(0.30 + worn * 2.0, 0.0, 0.7)); tread *= smoothstep(0.35, 0.8, now.x);
      #endif
      c = mix(stone, trod, tread);
      c = mix(c, vec3(0.80, 0.82, 0.88), smoothstep(-2.42, -2.36, Y) * smoothstep(-2.18, -2.24, Y) * 0.6);
      if (Y < -6.36) {
        c = mix(vec3(0.14, 0.16, 0.25), vec3(0.30, 0.34, 0.47), smoothstep(0.35, 0.6, v.w)) * (0.9 + 0.3 * grit);
        #ifdef SEASONS
          c = mix(mix(vec3(0.16, 0.155, 0.15), vec3(0.42, 0.40, 0.38), smoothstep(0.35, 0.6, v.w)) * (0.9 + 0.3 * grit) * (0.25 + 0.65 * snow), c, lies);
        #endif
      }
      c *= 1.0 - 0.45 * smoothstep(-2.1, -1.75, Y);
    } else {
      // the bed of the track: snow swept off by every train; the rails themselves stand on it. The second track ends under the snow
      float t1 = abs(Y - ${f(TRACK)}), t2 = abs(Y - ${f(APART + TRACK)}), bed = raised * max(1.0 - smoothstep(1.55, 2.15, t1), (1.0 - smoothstep(1.55, 2.15, t2)) * smoothstep(0.0, 40.0, second - w.z)), sleeper = smoothstep(0.30, 0.42, abs(fract(X / 0.65) - 0.5)) / (1.0 + blur * 2.0);
      if (bed > 0.0) {
        vec3 gravel = vec3(0.15, 0.17, 0.25), on = c;
        #ifdef SEASONS
          gravel = mix(gravel, vec3(0.25, 0.23, 0.21) * snow, 0.85 * (1.0 - lies));
          on = mix(vec3(0.34, 0.31, 0.29) * snow * (0.8 + 0.6 * brush + 0.35 * sleeper), c, lies);
        #endif
        c = mix(c, mix(gravel, on, clamp(0.42 + brush * 1.8 + 0.18 * sleeper, 0.0, 1.0)), bed * 0.75);
      }
      // under the carriages it is dark, darkest where the wheels stand, and a little of it reaches out on our side
      float under = smoothstep(0.3, -0.9, w.z - train.x) * smoothstep(-0.9, 0.3, w.z - train.x + train.y), dark = under * smoothstep(-1.0, 0.05, Y) * (1.0 - smoothstep(3.0, 4.4, Y));
      dark = max(dark, smoothstep(-0.3, 0.9, w.z - other.x) * smoothstep(0.9, -0.3, w.z - other.y) * smoothstep(3.6, 4.65, Y) * (1.0 - smoothstep(7.6, 9.0, Y)));
      c *= 1.0 - 0.78 * dark * raised;
    }
    vec3 lamp = vec3(0.0);
    for (int i = 0; i < 24; i++) { vec4 q = pools[i]; if (q.w <= 0.0) break; vec2 d = vec2(w.z - q.x, (Y - q.y) * 0.9); float f = dot(d, d) / (q.z * q.z); lamp += poolColor[i] * q.w * (1.0 / (1.0 + 7.0 * f) - 0.03) * smoothstep(4.0, 1.0, f) * (0.86 + brush * 0.8 + drift * 0.5); }
    // light from the carriage windows lies on the snow on both sides and runs along
    float e = mix(abs(Y) + 0.02, max(-Y, Y - 2.9) - 0.9, raised), u = train.x - w.z;
    if (e > 0.0 && e < 26.0 && u > -14.0 && u < train.y + 14.0) lamp += vec3(1.0, 0.66, 0.32) * shine(u, 0.5 + e * 0.75) * train.z * mix(0.55, smoothstep(0.0, 1.6, e), raised) / (1.0 + e * e * 0.030) * (1.0 - smoothstep(9.0, 24.0, e)) * (v.y < -0.5 ? 0.8 : 1.0) * (0.9 + brush * 1.1 + drift * 0.7 + v.x * 0.9) * 0.62;
    c += lamp * (0.40 + 0.75 * c);
    c = mix(haze, c, exp(-z / sight));
    gl_FragColor = vec4(c + dither(), 1.0);
  }`;

/** Everything that stands or moves: a cut-out, a light, a beam, blown snow or a flake to each instance. */
export const thingVertex = `${place}
  attribute vec4 a; attribute vec4 b; attribute vec4 c; attribute vec4 d; attribute vec4 e; attribute vec4 f;
  #ifdef SEASONS
    attribute vec4 g; varying vec4 vg;
  #endif
  varying vec2 q; varying vec2 px; varying vec4 rect; varying vec4 vc; varying vec4 vd; varying vec4 ve; varying float lit;
  void main() { // a: its fixed point, width, height; b: place on the page; c: page, kind, z, haze; d: tint; e: smear, soft foot, soft sides, extra; f: where in the drawing the fixed point is, turn, light from the train
    vec2 grow = vec2(abs(e.x) * 0.5 + (c.y > 0.5 && c.y < 6.5 ? 0.0 : 1.0), 0.0), size = vec2(a.z + 2.0 * grow.x, a.w);
    vec2 at = vec2((position.x * size.x / a.z + 0.5 - f.x) * a.z, (0.5 - position.y - f.y) * a.w); float s = sin(f.z), k = cos(f.z);
    q = vec2(position.x * size.x / a.z + 0.5, 0.5 - position.y); px = a.zw; rect = b; vc = c; vd = d; ve = e; lit = f.w;
    #ifdef SEASONS
      vg = g;
    #endif
    gl_Position = vec4(ndc(a.xy + vec2(at.x * k + at.y * s, at.y * k - at.x * s)), 1.0 - 6.0 / c.z, 1.0);
  }`;
export const thingFragment = `
  precision highp sampler2DArray;
  varying vec2 q; varying vec2 px; varying vec4 rect; varying vec4 vc; varying vec4 vd; varying vec4 ve; varying float lit;
  uniform sampler2DArray map; uniform vec3 haze; uniform vec3 night; uniform float time;
  ${noise}
  #ifdef SEASONS // vg: what it is, how much snow lies on it (or how many leaves are left), the colour of its leaves, its own number
    varying vec4 vg; uniform float day;
    vec3 heath(float hue) { return mix(vec3(0.30, 0.37, 0.17), vec3(0.50, 0.31, 0.16), smoothstep(0.1, 0.7, hue)); }
    // the moon shows shapes, but little colour
    vec3 moonlit(vec3 c, float most) { return mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))) * vec3(0.86, 0.98, 1.12), c, mix(most, 1.0, day)); }
    vec4 yearly(vec4 c) {
      int skin = int(vg.x + 0.5); vec3 k = c.rgb / max(c.a, 0.001), sum;
      if (skin == 0) { // paint that is blue by night is grey or white by day
        float g = dot(k, vec3(0.34, 0.46, 0.20)), blue = smoothstep(0.02, 0.12, k.b - k.r) * day;
        return vec4(mix(k, g * vec3(1.06, 1.02, 0.97), blue * 0.8), 1.0) * c.a;
      }
      if (skin == 5) { float w = smoothstep(0.42, 0.62, k.b) * smoothstep(-0.12, 0.12, vg.y * 1.3 - 0.13 - vn(q * px / 6.0)); return vec4(mix(mix(vec3(0.20, 0.20, 0.21), vec3(0.62, 0.60, 0.56), smoothstep(0.12, 0.80, dot(k, vec3(0.33)))), k, w), 1.0) * c.a; }
       float l = dot(k, vec3(0.30, 0.59, 0.11)), n = vn(q * px / 9.0 + vg.w * 91.0) * 0.6 + 0.4 * vn(q * px / 3.5 + vg.w * 37.0);
      if (skin == 2) { // leaves: some gone, the others in their colour
        float held = smoothstep(-0.10, 0.10, vg.y * 1.3 - 0.12 - n);
        vec3 dark = vg.z < 0.5 ? mix(vec3(0.07, 0.13, 0.05), vec3(0.34, 0.20, 0.05), vg.z * 2.0) : mix(vec3(0.34, 0.20, 0.05), vec3(0.28, 0.07, 0.05), vg.z * 2.0 - 1.0);
        vec3 bright = vg.z < 0.5 ? mix(vec3(0.60, 0.78, 0.30), vec3(1.0, 0.80, 0.26), vg.z * 2.0) : mix(vec3(1.0, 0.80, 0.26), vec3(0.88, 0.32, 0.14), vg.z * 2.0 - 1.0);
        return vec4(moonlit(mix(dark, bright, smoothstep(0.08, 0.86, l)), 0.75), 1.0) * c.a * held;
      }
      if (skin == 3) { // hills: snow above a ragged line, moor and rock below it
        float up = 1.0 - q.y, rough = vn(vec2(q.x * 26.0, up * 14.0) + vg.w * 50.0) * 0.6 + 0.4 * vn(vec2(q.x * 110.0, up * 50.0) + vg.w * 20.0), white = smoothstep(-0.10, 0.10, up - (1.0 - vg.y) * 1.25 + (rough - 0.5) * 0.42 + (n - 0.5) * 0.16 + 0.12 * vg.y);
        sum = mix(mix(vec3(0.07, 0.10, 0.10), heath(vg.z) * 1.35, smoothstep(0.16, 0.80, l)), vec3(0.30, 0.29, 0.31) * (0.4 + l), smoothstep(0.35, 0.75, up) * 0.6);
        sum = moonlit(sum, 0.45);
        return vec4(mix(sum, k, max(white, step(0.999, vg.y))), 1.0) * c.a;
      }
      float white = smoothstep(-0.12, 0.12, vg.y * 1.3 - 0.13 - n), wood = smoothstep(0.0, 0.03, k.r - k.b);
      if (skin == 1) sum = mix(vec3(0.055, 0.085, 0.080), vec3(0.30, 0.38, 0.22), smoothstep(0.08, 0.80, l));
      else { wood = max(wood, 1.0 - smoothstep(0.62, 0.72, l)); sum = mix(heath(vg.z) * 0.5, heath(vg.z) * 1.3, smoothstep(0.35, 0.80, l)); }
      sum = moonlit(sum, 0.45);
      // bark without frost is darker than with it
      return vec4(mix(mix(sum, k * (skin == 1 ? vec3(1.0) : vec3(0.70, 0.66, 0.60)), wood), k, white), 1.0) * c.a;
    }
  #endif
  vec4 take(vec2 u, float wide) { if (u.x <= 0.0 || u.x >= 1.0 || u.y <= 0.0 || u.y >= 1.0) return vec4(0.0); vec2 gx = dFdx(q) * (rect.zw - rect.xy), gy = dFdy(q) * (rect.zw - rect.xy); gx.x = sign(gx.x + 1e-12) * max(abs(gx.x), wide * abs(rect.z - rect.x)); return textureGrad(map, vec3(mix(rect.xy, rect.zw, u), vc.x), gx, gy); }
  void main() {
    int kind = int(vc.y + 0.5); vec2 u = (q - 0.5) * 2.0;
    if (kind == 4) { float f = exp(-dot(u, u) * 3.2) - 0.04; if (f <= 0.0) discard; f *= vd.a; gl_FragColor = vec4(vd.rgb * f, f); return; }
    if (kind == 3) { float f = (1.0 - smoothstep(0.1, 1.0, length(u))) * vd.a; gl_FragColor = vec4(vd.rgb * f, f); return; }
    if (kind == 1) { float r = length(u), f = exp(-r * r * 42.0) * 1.1 + 0.30 * exp(-r * 6.5) + 0.05 * (1.0 - r); f *= 1.0 - smoothstep(0.75, 1.0, r); gl_FragColor = vec4(vd.rgb * max(f, 0.0), 0.0); return; }
    if (kind == 9 && ve.w > 0.5) { // the dark under a train: what hangs between the wheels and the far side of it, seen against the ground behind
      float f = vd.a * smoothstep(0.0, 0.06, 1.0 - q.y) * smoothstep(0.0, ve.z, q.x) * smoothstep(0.0, ve.z, 1.0 - q.x); gl_FragColor = vec4(mix(vd.rgb, haze, vc.w) * f, f); return;
    }
    if (kind == 9) { // a rail from the side: the head bright from the wheels, below it the web in shadow, then its foot
      float up = 1.0 - q.y, d = fwidth(up), head = smoothstep(0.76 - d, 0.76 + d, up), foot = 1.0 - smoothstep(0.14, 0.14 + d, up); vec3 steel = vec3(0.60, 0.67, 0.84), web = vec3(0.10, 0.115, 0.18);
      #ifdef SEASONS
        steel = mix(steel, vec3(0.80, 0.77, 0.74), day); web = mix(web, vec3(0.23, 0.16, 0.12), max(day, 0.6 * (1.0 - vg.y)));
      #endif
      float f = vd.a * (ve.z > 0.0 ? smoothstep(0.0, ve.z, 1.0 - q.x) : 1.0); vec3 c = mix(mix(web, web * 1.7, foot), steel, head) * vd.rgb;
      gl_FragColor = vec4(mix(c, haze, vc.w) * f, f); return;
    }
    if (kind == 5) { // the headlight in the cold air
      float x = q.x, y = u.y / (0.05 + 0.95 * x), f = exp(-y * y * 3.6) * exp(-x * 3.4) * smoothstep(1.0, 0.7, x) * smoothstep(0.0, 0.03, x);
      f *= 0.75 + 0.5 * fbm(vec2(ve.w + x * 9.0, u.y * 3.0)); gl_FragColor = vec4(vd.rgb * f * vd.a, 0.0); return;
    }
    if (kind == 6) { // snow whirled up by the wheels
      float up = 1.0 - q.y, x = ve.w + (q.x - 0.5) * lit; float f = fbm(vec2(x * 0.42 + up * 0.8, up * 2.2 - time * 0.9)) * 0.62 + 0.38 * fbm(vec2(x * 1.35, up * 5.0 - time * 1.9));
      f = smoothstep(0.30 + 0.34 * up, 0.78 + 0.2 * up, f + 0.12) * pow(1.0 - up, 1.25) * smoothstep(0.0, 0.10, up);
      // it grows behind the first wheels, and thins out behind the last carriage
      if (ve.z > 0.0) f *= smoothstep(0.0, ve.z, q.x) * smoothstep(0.0, 0.10, 1.0 - q.x); else f *= smoothstep(0.0, 9.0, (1.0 - q.x) * lit) * (0.75 + 0.35 * (1.0 - q.x));
      f *= vd.a; gl_FragColor = vec4(mix(vd.rgb, haze, vc.w) * f, f); return;
    }
    vec4 c = vec4(0.0); float side = abs(ve.x) / px.x;
    if (abs(ve.x) < 1.2) c = take(q, 0.0);
    else { int n = int(clamp(ceil(abs(ve.x) / 2.5), 3.0, 24.0)); float w = 0.0; for (int i = 0; i < n; i++) { float k = (float(i) + 0.5) / float(n) - 0.5, g = 1.0 - 0.6 * abs(k); c += take(q + vec2(k * side, 0.0), 1.3 * side / float(n)) * g; w += g; } c /= w; }
    #ifdef SEASONS
      c = yearly(c);
    #endif
    if (c.a < 0.004) discard;
    float fade = ve.y > 0.0 ? smoothstep(0.0, ve.y, 1.0 - q.y) : 1.0; if (ve.z > 0.0) fade *= smoothstep(0.0, ve.z, q.x) * smoothstep(0.0, ve.z, 1.0 - q.x);
    c *= fade * vd.a; vec3 col = c.rgb / max(c.a, 0.001);
    if (kind == 7) { gl_FragColor = vec4(mix(col * vd.rgb, haze, vc.w * 0.6) * c.a, c.a); return; }
    float own = kind == 8 ? 0.0 : smoothstep(0.30, 0.55, col.r - col.b) * smoothstep(0.42, 0.62, col.g);
    #ifdef SEASONS
      if (vg.x > 0.5) own = 0.0;
    #endif
    vec3 shown = col * mix(night, vec3(1.0), own) * mix(vd.rgb, vec3(1.0), own) + lit * vec3(1.0, 0.72, 0.42) * (col + 0.06) * (1.0 - own);
    col = mix(shown, haze, vc.w * (1.0 - 0.55 * own));
    gl_FragColor = vec4(col * c.a, c.a);
  }`;
