/** Shaders of the flight: everything is measured in m from the camera, x and y on the map, z up; premultiplied sRGB as everywhere here. */
import { dither } from '../../fx/shared.ts';
import { FOLLOW, NODE } from './path.ts';
import { FLOOR, NEAR, NEAR_FINE, SINGLE, TILE } from './world.ts';

export const f = (x: number) => (Number.isInteger(x) ? `${x}.0` : String(x));
export const noise = `
  float h21(vec2 p) { uvec2 q = uvec2(ivec2(p) + 1048576); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n = (n ^ (n >> 15)) * 2246822519u; n ^= n >> 13; return float(n & 0xffffffu) / 16777215.0; }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= 0.5; } return s; }`;

/** The drawings were painted in blue moonlight. In fine detail (FINE) what is blue in them loses most of it, as real things do at night; red, yellow and green stay. */
export const natural = `
  vec3 natural(vec3 c) {
    #ifdef FINE
      float l = dot(c, vec3(0.30, 0.52, 0.18)), blue = smoothstep(0.02, 0.30, (c.b - max(c.r, c.g * 0.92)) / (c.b + 0.02)); blue *= 1.0 - smoothstep(0.70, 0.80, 1.0 - c.r / (c.b + 0.001)); // what is painted blue stays blue
      c = mix(c, l * vec3(0.92, 1.0, 1.17), 0.84 * blue);
    #endif
    return c; }`;

/** How the line bends (first row), and what the land is like along it (second row), around the camera. */
export const bent = `
  uniform sampler2D curve; uniform vec3 mine; // the camera: how far it is past its node of the curve, its tile of the line, and how far it is into that
  vec4 row(float dx, int y) { float u = (dx + mine.x) / ${f(NODE)} + 1536.0; int i = int(clamp(floor(u), 0.0, 3070.0)); return mix(texelFetch(curve, ivec2(i, y), 0), texelFetch(curve, ivec2(i + 1, y), 0), clamp(u - float(i), 0.0, 1.0)); }
  vec2 onMap(vec4 c, float Y) { float near = clamp(Y, -${f(FOLLOW)}, ${f(FOLLOW)}); return c.xy + vec2(-sin(c.z), cos(c.z)) * near + vec2(0.0, Y - near); }`;

/** The mountains on both sides of the valley: how high the land is at a place, m. `craggy` 0 round fells .. 1 peaks. */
const mountains = `
  vec2 way2(vec2 i) { float a = h21(i) * 6.2832; return vec2(cos(a), sin(a)); }
  float gn(vec2 p) { vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return 1.5 * mix(mix(dot(way2(i), f), dot(way2(i + vec2(1, 0)), f - vec2(1, 0)), u.x), mix(dot(way2(i + vec2(0, 1)), f - vec2(0, 1)), dot(way2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y); }
  float ridges(vec2 p, int n) { float s = 0.0, a = 0.5, w = 1.0; for (int i = 0; i < n; i++) { float r = 1.0 - min(1.0, 1.25 * abs(gn(p))); r *= sqrt(r); s += a * r * w; w = clamp(r * 1.5, 0.0, 1.0); p = mat2(1.62, 1.22, -1.22, 1.62) * p + 11.7; a *= 0.46; } return s; }
  float mount(vec2 P, float amp, float craggy, int n) {
    float side = P.y > 0.0 ? 0.0 : 57.0, d = abs(P.y) - ${f(FLOOR)} - 420.0 * vn(vec2(P.x / 1700.0, side)); if (d <= 0.0) return 2.0;
    vec2 q = P + side * 1000.0; q += 260.0 * (vec2(vn(q / 900.0), vn(q / 900.0 + 31.0)) - 0.5);
    float env = smoothstep(0.0, 2300.0, d), sharp = ridges(q / 2300.0, n), blunt = 0.0, a = 0.5; vec2 r = q / 1500.0; for (int i = 0; i < n - 1; i++) { blunt += a * vn(r); r = mat2(1.6, 1.2, -1.2, 1.6) * r + 5.1; a *= 0.42; }
    return 2.0 + env * amp * mix(blunt * 0.86, sharp * 1.36 - 0.05, craggy) * (0.52 + 0.75 * vn(q / 3700.0)) + smoothstep(0.0, 380.0, d) * (12.0 + 60.0 * vn(q / 340.0));
  }`;

/** The colour of the air in a direction: the sky without what hangs in it. Far land fades into it. */
export const air = `
  uniform vec3 low; uniform vec3 high; uniform vec3 moon; uniform vec3 moonTone; uniform vec3 cityGlow; uniform vec4 blush; uniform vec3 auroraTone;
  vec3 airOf(vec3 d) { float e = max(d.z, 0.0), m = max(dot(d, moon), 0.0); vec3 c = mix(low, high, pow(clamp(e / 0.70, 0.0, 1.0), 0.58)); c += moonTone * (0.16 * pow(m, 7.0) + 0.20 * pow(m, 60.0)) * (0.5 + 0.5 * exp(-e * 3.0)); c += cityGlow * exp(-e * 7.0) + auroraTone * 0.10 * exp(-e * 2.5);
    c += blush.rgb * exp(-e * 6.5) * (0.35 + 0.65 * smoothstep(-0.4, 1.0, dot(normalize(d.xy + 1e-5), vec2(cos(blush.w), sin(blush.w))))); return c; }`;

export const screenVertex = 'varying vec2 u; void main() { u = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }';
const ray = 'varying vec2 u; uniform vec3 rayAhead; uniform vec3 rayRight; uniform vec3 rayUp; vec3 look() { vec2 p = u * 2.0 - 1.0; return normalize(rayAhead + rayRight * p.x + rayUp * p.y); }';

/** Northern lights: thin curtains high above, looked through from below. Drawn small, they are soft anyway. */
export const auroraFragment = `${ray}
  uniform float time; uniform float power; ${noise}
  float sheet(vec2 p) {
    vec2 q = p * 0.52 + vec2(time * 0.0035, 3.0); vec2 w = vec2(vn(q * 1.5 + time * 0.016), vn(q * 1.5 + 9.0 - time * 0.013)) - 0.5; q += w * 0.95; q += 0.22 * (vec2(vn(q * 4.3 + 40.0 + time * 0.03), vn(q * 4.3 + 57.0)) - 0.5);
    float a = abs(vn(vec2(q.x * 0.55, q.y * 1.25)) * 2.0 - 1.0), line = exp(-a * a * 150.0) + 0.16 * exp(-a * a * 14.0), fold = 0.34 + 0.66 * smoothstep(0.2, 0.85, vn(q * 21.0 + vec2(time * 0.11, 0.0))) , much = smoothstep(0.34, 0.68, vn(q * 0.42 + 30.0));
    return line * fold * much;
  }
  void main() {
    vec3 d = look(); if (d.z < 0.015 || power < 0.01) { gl_FragColor = vec4(0.0); return; }
    vec3 c = vec3(0.0); float z = d.z + 0.10;
    for (int i = 0; i < 80; i++) {
      float k = float(i) / 79.0, h = 0.86 + 1.15 * k * k + 0.35 * k; float s = sheet(d.xy / z * h) * (0.35 + 0.65 * smoothstep(0.0, 0.05, k)) * exp(-k * 3.1);
      c += s * mix(mix(vec3(0.10, 1.0, 0.52), vec3(0.12, 0.72, 0.62), smoothstep(0.05, 0.4, k)), vec3(0.52, 0.22, 0.75), smoothstep(0.30, 0.85, k));
    }
    c *= power * 0.070 * smoothstep(0.015, 0.16, d.z);
    gl_FragColor = vec4(1.0 - exp(-c * 1.25), 1.0);
  }`;

export const skyFragment = `${ray}
  uniform float time; uniform float stars; uniform float clouds; uniform vec3 cloudLit; uniform vec3 cloudDark; uniform sampler2D aurora; uniform vec4 at; uniform float moonUp; ${noise} ${air}
  float star(vec3 d) { vec3 a = abs(d); vec2 p; float face; if (a.z > a.x && a.z > a.y) { p = d.xy / a.z; face = 0.0; } else if (a.x > a.y) { p = d.yz / a.x; face = d.x > 0.0 ? 1.0 : 2.0; } else { p = d.xz / a.y; face = d.y > 0.0 ? 3.0 : 4.0; }
    float s = 0.0; for (int n = 0; n < 2; n++) { float g = n == 0 ? 46.0 : 105.0; vec2 q = p * g + face * 131.0, i = floor(q), f = fract(q); float r = h21(i + float(n) * 57.0); if (r < (n == 0 ? 0.30 : 0.42)) { vec2 c = 0.2 + 0.6 * vec2(h21(i + 7.0), h21(i + 13.0)); float w = max(fwidth(q.x), fwidth(q.y)), z = length(f - c), big = n == 0 ? 0.030 : 0.034, e = max(big, 0.85 * w); s += (1.0 - smoothstep(e * 0.3, e * 1.5, z)) * min(1.0, big * big / (e * e) * 2.2) * (n == 0 ? 0.35 + 0.9 * h21(i + 3.0) : 0.20 + 0.35 * h21(i + 3.0)) * (0.86 + 0.14 * sin(time * (0.5 + 1.4 * h21(i + 21.0)) + 6.3 * h21(i + 33.0))); } }
    return s; }
  void main() {
    vec3 d = look(), c = airOf(d); float e = max(d.z, 0.0);
    vec2 p = d.xy / (e + 0.12); float big = fbm(p * 0.62 + at.xy), fine = fbm(p * vec2(2.1, 2.1) + at.zw + big * 1.4), cover = 0.0;
    float edge = mix(0.78, 0.30, clouds); cover = smoothstep(edge, edge + 0.26, big * 0.72 + fine * 0.40) * smoothstep(0.02, 0.16, e);
    float m = dot(d, moon), disc = 0.0;
    vec3 glow = texture(aurora, u).rgb; c += stars * star(d) * smoothstep(0.02, 0.30, e) * (1.0 - cover) * vec3(0.92, 0.95, 1.0) * (1.0 - 0.6 * max(glow.g, 0.0));
    c = c + glow * (1.0 - 0.45 * c) * (1.0 - 0.85 * cover);
    { // measured on the picture, so it stays round towards the corners
      vec3 r = normalize(rayRight), o = normalize(rayUp), n = cross(o, r); float far = dot(moon, n); vec2 q = (vec2(dot(d, r), dot(d, o)) / dot(d, n) - vec2(dot(moon, r), dot(moon, o)) / max(far, 0.05)) / 0.0175; float l = length(q), w = fwidth(l); if (far > 0.05 && l < 1.4) { disc = 1.0 - smoothstep(1.0 - w, 1.0 + w, l); vec3 face = vec3(1.0, 0.965, 0.87) * (0.84 + 0.16 * sqrt(max(0.0, 1.0 - l * l))) - 0.20 * smoothstep(0.40, 0.66, fbm(q * 1.35 + 4.2)) * vec3(0.9, 0.85, 0.75); c = mix(c, face, disc * moonUp * (1.0 - 0.75 * cover)); } }
    float near = pow(max(m, 0.0), 22.0), rim = near * (1.0 - smoothstep(0.35, 1.0, cover)), lit = clamp(0.32 + 0.55 * (fine - 0.35) + 0.7 * near + 0.6 * rim, 0.0, 1.0);
    vec3 cl = mix(cloudDark, cloudLit, lit) + moonTone * 0.30 * rim + cityGlow * (1.0 - e) * 0.8 + glow * 0.18; c = mix(c, mix(cl, c, 0.35 * exp(-e * 7.0)), cover * 0.90);
    gl_FragColor = vec4(c, 1.0);
  }`;

/** What falls on the land from lamps and train: `d` along the line ahead of the camera, `Y` beside it. */
export const fromTrain = `
  uniform vec4 train; // the nose, m along the line from the camera; the train's length; how bright its windows are; its headlight
  uniform sampler2D windows;
  float shine(float u, float wide) { float lod = max(0.0, log2(wide * 1024.0 / train.y) - 1.0), s = 0.0; for (int i = 0; i < 5; i++) { float k = float(i) / 4.0 - 0.5; s += textureLod(windows, vec2((u + k * wide) / train.y, 0.5), lod).r * (1.0 - abs(k)); } return s / 3.5; }
  vec3 trainLight(float dx, float Y) {
    float e = abs(Y) - 1.45, u = train.x - dx; vec3 c = vec3(0.0);
    if (e > 0.0 && e < 30.0 && u > -14.0 && u < train.y + 14.0) c += vec3(1.0, 0.66, 0.32) * shine(u, 0.5 + e * 0.75) * train.z * smoothstep(0.0, 1.6, e) / (1.0 + e * e * 0.026) * (1.0 - smoothstep(10.0, 29.0, e)) * 0.66;
    float a = -u, wide = 1.8 + a * 0.115; if (a > 0.0 && a < 190.0) c += vec3(1.0, 0.92, 0.76) * train.w * exp(-Y * Y / (wide * wide)) * smoothstep(1.0, 12.0, a) * exp(-a / 62.0) * 0.95;
    return c;
  }`;

/** The valley floor: a net of points at fixed places beside the line. */
export const groundVertex = `
  attribute vec4 cell; attribute vec4 gap; ${bent} uniform sampler2D ups; uniform float first; uniform float lineX; uniform mat4 viewProjection;
  varying vec3 w; varying vec4 v; varying vec3 rel; varying vec3 slope; varying vec2 about;
  void main() { // cell: column, row, m from the middle of the net, beside the line; gap: how far the neighbours are apart
    ivec2 i = ivec2(cell.xy); vec4 h = texelFetch(ups, ivec2(i.y, i.x), 0); float dx = cell.z + first; vec4 c = row(dx, 0), q = row(dx, 1);
    float a = texelFetch(ups, ivec2(i.y, max(i.x - 1, 0)), 0).x, b = texelFetch(ups, ivec2(i.y, i.x + 1), 0).x, m = texelFetch(ups, ivec2(max(i.y - 1, 0), i.x), 0).x, n = texelFetch(ups, ivec2(i.y + 1, i.x), 0).x;
    vec2 g = vec2(gap.x > 0.0 ? (b - a) / gap.x : 0.0, gap.y > 0.0 ? (n - m) / gap.y : 0.0); float s = sin(c.z), k = cos(c.z); slope = normalize(vec3(-(g.x * k - g.y * s), -(g.x * s + g.y * k), 1.0));
    vec2 p = onMap(c, cell.w); w = vec3(lineX + dx, cell.w, dx); v = vec4(h.yzw, h.x); rel = vec3(p, h.x - mine.y); about = q.zw;
    gl_Position = viewProjection * vec4(rel, 1.0);
  }`;
export const groundFragment = `
  varying vec3 w; varying vec4 v; varying vec3 rel; varying vec3 slope; varying vec2 about;
  uniform vec3 snow; uniform vec3 shade; uniform float sight; uniform float time; uniform float second; uniform float road; uniform float moonlight; uniform sampler2D aurora; uniform vec3 eyeRight; uniform vec3 eyeUp; uniform vec3 rayAhead; uniform vec3 rayRight; uniform vec3 rayUp; ${noise} ${air} ${fromTrain} ${dither}
  // the northern lights in the water: where the mirrored look meets the picture they are taken from it, beyond it only their glow is left
  vec3 lightsIn(vec3 m, vec3 glow) {
    float a = dot(m, cross(eyeUp, eyeRight)); if (a < 0.05) return glow; vec2 p = vec2((dot(m, eyeRight) / a - dot(rayAhead, eyeRight)) / dot(rayRight, eyeRight), (dot(m, eyeUp) / a - dot(rayAhead, eyeUp)) / dot(rayUp, eyeUp));
    float inside = smoothstep(1.0, 0.72, abs(p.x)) * smoothstep(1.0, 0.62, p.y); return mix(glow, textureLod(aurora, clamp(p * 0.5 + 0.5, 0.0, 1.0), 0.0).rgb * 0.95, inside);
  }
  float rail(float y, float px) { float d = abs(abs(y) - 0.72); return 1.0 - smoothstep(0.045, 0.045 + px, d); }
  void main() {
    float z = length(rel), X = w.x, Y = w.y, away = abs(Y), px = z / 1300.0 * clamp(z / max(-rel.z, 0.5), 1.0, 9.0), fine = clamp(70.0 / z, 0.0, 1.0); vec3 d = rel / z; vec2 P = vec2(X, Y);
    float drift = fbm(P * vec2(0.060, 0.085)) - 0.47, soft = fbm(P * 0.013 + 3.0) - 0.47, brush = (fbm(P * vec2(0.55, 0.80) + 9.0) - 0.47) * fine;
    // the moon from the side draws every hollow
    float sun = dot(slope, moon) - moon.z; float l = clamp(0.56 + sun * 2.6 * moonlight + drift * 0.62 + soft * 0.42 + brush * 0.34, 0.0, 1.0);
    vec3 c = mix(shade, snow, l); c += moonTone * moonlight * 0.10 * pow(max(dot(reflect(d, normalize(slope + 0.10 * vec3(drift, brush, 0.0))), moon), 0.0), 9.0);
    // trodden paths and streets between the houses, and the road over the line
    float street = about.x > 0.06 ? (1.0 - smoothstep(2.4, 3.6, abs(away - about.y))) * smoothstep(0.06, 0.2, about.x) : 0.0; street = max(street, (1.0 - smoothstep(2.0, 3.0, abs(w.z - road))) * smoothstep(690.0, 560.0, away) * step(1.6, away));
    float yard = smoothstep(0.1, 0.5, about.x) * smoothstep(9.0, 20.0, away) * smoothstep(420.0, 260.0, away);
    c = mix(c, c * (0.78 + 0.5 * brush), yard * 0.5); float r = abs(w.z - road) < 3.0 ? w.z - road : away - about.y, wheel = exp(-pow((abs(r) - 0.85) / 0.28, 2.0)); c = mix(c, mix(shade * 1.12, shade * 0.72, clamp(wheel + brush, 0.0, 1.0)), street * 0.72);
    if (v.x > 0.01) {
      vec2 q = P * vec2(0.10, 0.10); float calm = clamp(140.0 / z, 0.05, 1.0); vec3 n = normalize(vec3((vec2(fbm(q + time * 0.11), fbm(q + 31.0 - time * 0.09)) - 0.47) * 0.13 * calm, 1.0)), m = reflect(d, n); m.z = abs(m.z);
      float fresnel = 0.34 + 0.62 * pow(1.0 - clamp(-d.z, 0.0, 1.0), 3.0), hill = smoothstep(0.20, 0.03, m.z);
      vec3 open = mix(vec3(0.022, 0.036, 0.075), airOf(m) * (1.0 - 0.45 * hill) + lightsIn(m, auroraTone * (0.55 + 1.5 * (n.x + n.y)) * 0.55) * (1.0 - hill), fresnel);
      open += moonTone * moonlight * (0.9 * pow(max(dot(reflect(d, normalize(vec3(n.xy * 2.2, 1.0))), moon), 0.0), 220.0) + 0.30 * pow(max(dot(m, moon), 0.0), 26.0));
      float bare = smoothstep(0.50, 0.66, fbm(P * 0.021 + 40.0));
      vec3 ice = mix(mix(shade, snow, clamp(0.66 + soft * 0.6 + drift * 0.3, 0.0, 1.0)) * 1.04, open * 1.05 + vec3(0.05, 0.07, 0.11), bare * 0.60);
      float e = smoothstep(0.35, 0.65, v.x + 0.25 * (fbm(P * 0.13) - 0.5)); c = mix(c, mix(open, ice, v.y), e);
      c = mix(c, snow * 1.05, (1.0 - v.y) * smoothstep(0.12, 0.40, v.x) * smoothstep(0.75, 0.45, v.x) * 0.5);
    }
    bool wall = Y > -6.4205 && Y < -6.3995 && v.x < -0.001;
    if (v.x < -0.5 || wall) { // the platform: trodden snow, a gritted path, the pale line at the edge
      float crumb = fbm(P * vec2(5.5, 7.0)) - 0.47, worn = fbm(P * vec2(0.32, 0.7)) - 0.47, grit = fbm(P * vec2(2.6, 3.6)) - 0.47;
      vec3 stone = mix(vec3(0.17, 0.185, 0.235), vec3(0.30, 0.32, 0.40), clamp(0.5 + grit * 1.1 * fine, 0.0, 1.0)), trod = c * (0.92 + crumb * 0.45 * fine);
      c = mix(stone, trod, clamp(0.70 + worn * 2.2 + grit * 0.5 * fine, 0.0, 1.0)); c = mix(c, vec3(0.80, 0.82, 0.88), smoothstep(-2.42, -2.36, Y) * smoothstep(-2.18, -2.24, Y) * 0.6);
      if (Y < -6.37) c = vec3(0.20, 0.23, 0.33) * (0.80 + 0.5 * fbm(vec2(X * 1.8, v.w * 3.0)));
    } else if (away < 9.0 && v.x < 0.3) {
      float raised = smoothstep(-1.3, -0.6, v.w), t = second > 0.5 ? min(away, abs(Y - 4.6)) : away, bed = raised * (1.0 - smoothstep(1.25, 1.75, t)), sleeper = smoothstep(0.30, 0.42, abs(fract(X / 0.65) - 0.5)) * clamp(24.0 / z, 0.0, 1.0);
      c = mix(c, mix(vec3(0.15, 0.17, 0.25), c, clamp(0.52 + (fbm(P * vec2(1.7, 2.6)) - 0.47) * fine * 1.7 + 0.16 * sleeper, 0.0, 1.0)), bed * 0.72);
      float rails = raised * max(rail(Y, px * 0.7), second > 0.5 ? rail(Y - 4.6, px * 0.7) : 0.0) * clamp(0.09 / px, 0.0, 1.0); c = mix(c, vec3(0.50, 0.56, 0.72) + moonTone * 0.5 * moonlight * pow(max(dot(reflect(d, vec3(0.0, 0.0, 1.0)), moon), 0.0), 14.0), rails * 0.82);
      float under = step(w.z, train.x) * smoothstep(train.x - train.y - 1.0, train.x - train.y, w.z); c *= 1.0 - 0.66 * under * raised * (1.0 - smoothstep(1.1, 2.4, away));
    }
    vec3 lamp = trainLight(w.z, Y) * (0.88 + brush * 1.1 + drift * 0.7); c += lamp * (0.32 + 0.85 * c);
    c = mix(airOf(normalize(vec3(d.xy, max(d.z, 0.0) + 0.015))), c, exp(-z / sight)); gl_FragColor = vec4(c, 1.0);
  }`;

export const mountVertex = `
  attribute vec2 cell; ${bent} uniform float first; uniform float lineX; uniform mat4 viewProjection; varying vec3 w; varying vec3 rel; varying vec3 q; ${noise} ${mountains}
  void main() { float dx = cell.x + first; vec4 a = row(dx, 1); w = vec3(lineX + dx, cell.y, dx); float h = mount(w.xy, a.x, a.y, 7); rel = vec3(onMap(row(dx, 0), cell.y), h - mine.y); q = vec3(a.xy, h); gl_Position = viewProjection * vec4(rel, 1.0); }`;
export const mountFragment = `
  varying vec3 w; varying vec3 rel; varying vec3 q; uniform vec3 snow; uniform vec3 shade; uniform float sight; uniform float moonlight; ${noise} ${mountains} ${air} ${dither}
  void main() {
    float z = length(rel), e = max(20.0, z * 0.0080); vec3 d = rel / z; int n = 5;
    float h = mount(w.xy, q.x, q.y, n), hx = mount(w.xy + vec2(e, 0.0), q.x, q.y, n), hy = mount(w.xy + vec2(0.0, e), q.x, q.y, n); vec3 N = normalize(vec3(h - hx, h - hy, e));
    vec2 fall = normalize(N.xy + 1e-4); mat2 down = mat2(fall.y, fall.x, -fall.x, fall.y); float dab = (vn(w.xy / 40.0) * 0.6 + vn(w.xy / 17.0) * 0.4 - 0.5) * 0.6 + 0.7 * (vn((down * w.xy) / vec2(16.0, 90.0)) - 0.5) * smoothstep(0.05, 0.3, 1.0 - N.z), wash = fbm(w.xy / 260.0 + 7.0) - 0.47, steep = 1.0 - N.z;
    // two tones with a brushed edge between them, as in the drawings
    float lit = dot(N, moon) * (0.55 + 0.45 * moonlight) + 0.10 * dab, l = 0.42 * smoothstep(-0.10, 0.34, lit) + 0.58 * smoothstep(0.24, 0.62, lit + 0.14 * wash); vec3 c = mix(shade * vec3(0.80, 0.82, 0.90), snow * vec3(0.95, 0.97, 1.0), clamp(l + 0.16 * dab, 0.0, 1.0));
    float bare = smoothstep(0.30, 0.52, steep + 0.32 * dab + 0.10 * wash); vec3 rock = mix(vec3(0.075, 0.090, 0.155), vec3(0.235, 0.265, 0.385), clamp(l * 0.8 + dab * 0.9 + 0.15, 0.0, 1.0)); c = mix(c, rock, bare * 0.82);
    // forest up to where trees can live
    float line = 60.0 + q.x * 0.24 + 70.0 * wash, wood = smoothstep(line + 26.0, line - 26.0, h + 55.0 * dab) * smoothstep(0.62, 0.40, steep) * (1.0 - 0.85 * smoothstep(0.50, 0.62, fbm(w.xy / vec2(210.0, 330.0) + 50.0) + 0.10 * dab)); float tips = vn(w.xy / vec2(5.2, 5.2)) * 0.6 + 0.4 * vn(w.xy / 11.0); c = mix(c, mix(vec3(0.055, 0.075, 0.130), mix(shade, snow, 0.35), smoothstep(0.52, 0.86, tips + 0.22 * dab) * 0.62) * (0.80 + 0.35 * l), wood * 0.90);
    c += auroraTone * 0.10 * N.z; vec3 a = airOf(normalize(vec3(d.xy, max(d.z, 0.0) + 0.02)));
    // the air lies thicker in the valley than on the heights
    float far = 1.0 - exp(-z / (sight * 2.1) * mix(1.25, 0.72, smoothstep(40.0, 700.0, h))); gl_FragColor = vec4(mix(c, a, far) + dither(), 1.0);
  }`;

/** Every drawing. STILL: packed in tiles along the line; otherwise worked out anew for every picture. */
export const thingVertex = `
  attribute vec4 a; attribute vec4 b; attribute vec4 c; attribute vec4 d; attribute vec4 e; attribute vec4 g;
  ${bent} uniform mat4 viewProjection; uniform vec3 moon; uniform vec3 eyeRight; uniform vec3 eyeUp; uniform float time; uniform vec4 train;
  varying vec2 q; varying vec4 rect; varying vec4 tint; varying vec4 more; varying vec3 rel; varying vec3 place; varying float facing; ${noise} ${mountains}
  void main() { // a: place; b: from left to right, and which point of the drawing is there; c: from foot to top; d: where on the page; e: tint; g: page, kind, how it stands, its own number
    vec2 p = position.xy + 0.5; vec3 o, U = b.xyz, V = c.xyz; float fade = 1.0, hold = mod(g.z, 4.0), reach = floor(g.z / 4.0 + 0.01), dx = 0.0, Y = 0.0, up = 0.0; int kind = int(g.y + 0.5);
    #ifdef STILL
      dx = (a.w - mine.z) * ${f(TILE)} + a.x - mine.x2; 
      Y = a.y; up = a.z; vec4 line = row(dx, 0); o = vec3(onMap(line, Y), up - mine.y); float s = sin(line.z), k = cos(line.z);
      if (abs(Y) > ${f(FLOOR)}) { vec4 l = row(dx, 1); float h = mount(vec2(lineX + dx, Y), l.x, l.y, 5); o.z += h - 2.5; fade *= smoothstep(1.0, 0.75, h / (60.0 + l.x * 0.24)); }
      float z = length(o), r = g.w * 0.7 + 0.3 * h21(vec2(a.x * 7.0, Y));
      // near things end where groups of trees begin: one comes while the other goes
      #ifdef FINE
        const float END = ${f(NEAR_FINE)}, SOFT = 220.0;
      #else
        const float END = ${f(NEAR)}, SOFT = 60.0;
      #endif
      float gone = smoothstep(END - 200.0 - SOFT + 200.0 * r, END - 200.0 + 200.0 * r, abs(dx)); if (reach == 1.0) fade *= 1.0 - gone;
      // lamps that keep their light come up softly; what is large does so in the haze
      if (reach == 0.0) fade *= kind == 0 ? 1.0 - smoothstep(5000.0, 5900.0, abs(dx)) : 1.0 - smoothstep(740.0, 890.0, abs(dx));
      if (reach == 2.0 && abs(Y) < ${f(SINGLE)}) fade *= gone;
      if (hold == 0.0) { U = vec3(U.x * k - U.y * s, U.x * s + U.y * k, U.z); V = vec3(V.x * k - V.y * s, V.x * s + V.y * k, V.z); }
      if (fade <= 0.001) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    #else
      o = a.xyz; dx = a.w; Y = 0.0; float z = length(o);
    #endif
    vec2 flatTo = normalize(o.xy + vec2(1e-4, 0.0));
    if (hold == 1.0) { U = vec3(flatTo.y, -flatTo.x, 0.0) * b.x; float down = clamp(-o.z / max(z, 1.0), 0.0, 0.8); V = normalize(vec3(flatTo * down * 0.55, 1.0)) * c.z; 
      #ifndef FINE
        if (reach > 0.0) { U *= mix(0.4, 1.0, fade); V *= fade; }
      #endif
    }
    if (hold == 2.0) { U = eyeRight * b.x; V = eyeUp * c.z; if (kind == 1) { float s = clamp(z / 260.0, 0.75, 2.6); U *= s; V *= s; } }
    if (hold == 3.0) { vec2 m = -normalize(moon.xy); U = vec3(m.y, -m.x, 0.0) * b.x * fade; V = vec3(m, 0.0) * c.z * fade * min(length(moon.xy) / moon.z, 2.1); }
    if (kind == 5) { vec3 t = normalize(b.xyz), side = normalize(cross(t, normalize(o + t * c.x * 0.3))); U = t * c.x; V = side * c.x * 0.24; facing = abs(dot(normalize(o), t)); }
    rel = o + U * (p.x - b.w) + V * (p.y - c.w); q = vec2(p.x, 1.0 - p.y); rect = d; tint = e; more = vec4(g.x, g.y, g.w, fade); place = vec3(dx, Y, up);
    if (kind != 5) facing = kind == 0 && hold == 0.0 ? normalize(cross(U, V)).x * moon.x + normalize(cross(U, V)).y * moon.y + normalize(cross(U, V)).z * moon.z : 0.35;
    gl_Position = viewProjection * vec4(rel, 1.0);
    if (kind == 1 || kind == 9 || kind == 10 || kind == 3) gl_Position.z -= (kind == 1 ? 0.0006 : 0.00035) * gl_Position.w;
  }`.replaceAll('mine.x2', 'into').replace('uniform vec4 train;', 'uniform vec4 train; uniform float into; uniform float lineX;');
export const thingFragment = `
  precision highp sampler2DArray;
  varying vec2 q; varying vec4 rect; varying vec4 tint; varying vec4 more; varying vec3 rel; varying vec3 place; varying float facing;
  uniform sampler2DArray map; uniform vec3 night; uniform vec3 snow; uniform float sight; uniform float time; uniform float moonlight; uniform vec3 board; ${noise} ${air} ${fromTrain} ${natural} // board: the page and the corner of the one drawing that is really blue, the stations' name boards
  void main() {
    int kind = int(more.y + 0.5); vec2 u = (q - 0.5) * 2.0; float z = length(rel); vec3 d = rel / z, haze = airOf(normalize(vec3(d.xy, max(d.z, 0.0) + 0.015))); float fog = 1.0 - exp(-z / sight), fade = more.w;
    if (kind == 1) { float r = length(u), f = exp(-r * r * 42.0) * 1.1 + 0.30 * exp(-r * 6.5) + 0.05 * (1.0 - r); f *= 1.0 - smoothstep(0.75, 1.0, r); if (more.z > 9.5) f *= smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(6.2832 * (time * 0.8 + (more.z - 10.0) * 0.5))); gl_FragColor = vec4(tint.rgb * max(f, 0.0) * fade * tint.a * (1.0 - 0.6 * fog) * smoothstep(0.5, 6.0, z), 0.0); return; }
    if (kind == 9) { float g = dot(u, u) * 4.8, f = (1.0 / (1.0 + 7.0 * g) - 0.03) * smoothstep(4.6, 1.0, g) * fade; float speck = 0.80 + 0.5 * vn(q * 23.0); gl_FragColor = vec4(tint.rgb * f * speck * (1.0 - 1.4 * blush.r) * (0.32 + 0.85 * snow) * (1.0 - fog), 0.0); return; }
    if (kind == 3) { float f = (1.0 - smoothstep(0.1, 1.0, length(u))) * tint.a; gl_FragColor = vec4(tint.rgb * f, f); return; }
    if (kind == 5) { float x = q.x, y = u.y / (0.05 + 0.95 * x), f = exp(-y * y * 3.6) * exp(-x * 3.4) * smoothstep(1.0, 0.7, x) * smoothstep(0.0, 0.03, x); f *= 0.75 + 0.5 * fbm(vec2(more.z + x * 9.0, u.y * 3.0)); gl_FragColor = vec4(tint.rgb * f * tint.a * (1.0 - smoothstep(0.80, 0.99, facing)) * (1.0 - fog), 0.0); return; }
    if (kind == 6) { float r = length(u), f = fbm(q * 2.6 + more.z * 71.0 + vec2(0.0, time * 0.10)); f = smoothstep(0.22 + 0.42 * r, 0.75 + 0.30 * r, f + 0.16) * (1.0 - smoothstep(0.45, 1.0, r)) * tint.a * smoothstep(1.5, 9.0, z); gl_FragColor = vec4(mix(natural(tint.rgb), haze, fog) * f, f); return; }
    vec4 c = texture(map, vec3(mix(rect.xy, rect.zw, q), more.x));
    if (kind == 10) { float a = c.a * 0.34 * moonlight * fade * (1.0 - fog) * (1.0 - 0.55 * (1.0 - q.y)); gl_FragColor = vec4(natural(vec3(0.045, 0.065, 0.16)) * a, a); return; }
    float a = c.a * tint.a * smoothstep(2.2, 7.0, z + (kind == 0 ? 0.0 : 9.0)); if (a < 0.02) discard; vec3 col = c.rgb / max(c.a, 0.001);
    #ifdef STILL
      a *= fade > 0.999 ? 1.0 : smoothstep(0.0, 0.7, fade);
    #endif
    // a wood seen from afar has no straight foot
    if (kind == 11) a *= smoothstep(0.02, 0.34, 1.0 - q.y - 0.16 * vn(vec2(q.x * 9.0 + more.z * 50.0, 1.0)));
    #if defined(FINE) && defined(STILL)
      // trees and bushes stand in the snow, not on it
      if (kind == 0 && more.z > 0.0) { float foot = 1.0 - q.y; a *= smoothstep(0.0, 0.035, foot - 0.045 * vn(vec2(q.x * 7.0 + more.z * 50.0, 1.0)) - 0.10 * abs(q.x - 0.5)); }
    #endif
    if (kind == 7) { col *= 1.0 + 0.7 * smoothstep(50.0, 220.0, z); gl_FragColor = vec4(mix(col * tint.rgb, haze, fog * 0.6), a); return; }
    float own = kind == 8 ? 0.0 : smoothstep(0.30, 0.55, col.r - col.b) * smoothstep(0.42, 0.62, col.g);
    vec3 light = night * (0.80 + 0.42 * moonlight * clamp(facing, -0.35, 1.0));
    vec3 shown = col * mix(light, vec3(1.0), own) * mix(tint.rgb, vec3(1.0), own);
    #ifdef FINE
      if (kind == 11) { float crown = vn(vec2(q.x * 34.0 + more.z * 90.0, q.y * 13.0)); shown = shown * 1.25 + snow * (0.10 + 0.30 * smoothstep(0.35, 0.8, crown)) * smoothstep(0.05, 0.45, 1.0 - q.y); } // as much snow on the groups as on single trees
    #endif
    #ifdef STILL
      shown += trainLight(place.x, place.y) * 0.75 * (col + 0.05) * (1.0 - own) * (1.0 - 0.55 * (1.0 - q.y));
    #endif
    gl_FragColor = vec4(mix(mix(natural(shown), shown, max(own, abs(more.x - board.x) < 0.5 && distance(vec2(min(rect.x, rect.z), min(rect.y, rect.w)), board.yz) < 0.002 ? 1.0 : 0.0)), haze, fog * (1.0 - 0.55 * own)), a);
  }`;

/** Falling snow: a box of air round the camera, the same flakes again wherever it goes, each drawn as the way it goes while the shutter is open. */
export const flakeVertex = `
  attribute vec4 seed; uniform vec3 shift; uniform vec3 was; uniform float time; uniform mat4 viewProjection; uniform float amount; uniform float big; uniform vec2 pixels; varying vec2 q; varying float strong; varying vec3 rel;
  const float BOX = 46.0;
  vec3 place(vec3 cam, float t) { vec3 drift = vec3(0.7 * t + 0.5 * sin(t * (0.5 + seed.w) + seed.x * 9.0), 0.4 * sin(t * (0.4 + seed.y) + seed.z * 9.0), -(0.8 + 0.5 * seed.w) * t); return seed.xyz * BOX + drift - cam; }
  void main() {
    if (seed.w > amount) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec3 p = place(shift, time), cell = floor(p / BOX + 0.5) * BOX; p -= cell; vec3 o = place(was, time - 0.016) - cell; rel = p;
    vec4 a = viewProjection * vec4(p, 1.0), b = viewProjection * vec4(o, 1.0); float z = length(p); q = position.xy * 2.0; if (a.w < 0.6 || b.w < 0.6) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec2 A = a.xy / a.w * pixels * 0.5, B = b.xy / b.w * pixels * 0.5, m = A - B; float far = length(m), wide = max(1.1, (0.012 + 0.012 * fract(seed.w * 57.0)) * big * 1300.0 / z); vec2 t = far > 0.01 ? m / far : vec2(1.0, 0.0), n = vec2(-t.y, t.x);
    strong = clamp(pow(wide / (wide + far * 0.5), 0.72), 0.10, 1.0) * smoothstep(23.0, 14.0, z) * smoothstep(1.0, 3.5, z) * min(1.0, (0.018 * 1300.0 / z) / wide + 0.35);
    vec2 s = mix(A, B, 0.5) + t * q.x * (far * 0.5 + wide * 1.6) + n * q.y * wide * 1.6; gl_Position = vec4(s / pixels * 2.0 * a.w, a.z, a.w);
  }`;
export const flakeFragment = 'varying vec2 q; varying float strong; uniform vec3 snow; void main() { float f = (exp(-dot(q, q) * 3.2) - 0.04) * strong * 0.8; if (f <= 0.0) discard; gl_FragColor = vec4((snow * 0.55 + 0.42) * f, f); }';

/** How far each point of the picture moves while the shutter is open: the land with the camera, the train with itself. */
export const moveFragment = `
  varying vec2 u; uniform sampler2D depth; uniform mat4 back; uniform mat4 before; uniform mat4 after; uniform vec4 carC[14]; uniform vec4 carT[14]; uniform float eyeUp; uniform vec2 pixels;
  void main() {
    float z = texture(depth, u).r; vec4 p = back * vec4(vec3(u, z) * 2.0 - 1.0, 1.0); vec3 rel = p.xyz / p.w; if (z >= 0.99999) rel *= 40.0; vec3 go = vec3(0.0); float mark = 0.0; float up = rel.z + eyeUp;
    if (up > 0.12 && up < 6.6) for (int i = 0; i < 14; i++) { if (carC[i].w <= 0.0) break; vec2 d = rel.xy - carC[i].xy; float x = dot(d, carT[i].xy), y = dot(d, vec2(-carT[i].y, carT[i].x)); if (abs(x) < carC[i].w && abs(y) < 1.62) { go = vec3(carT[i].xy * carT[i].w, 0.0); mark = 1.0; break; } }
    vec4 a = before * vec4(rel - go, 1.0), b = after * vec4(rel + go, 1.0); vec2 m = a.w > 0.2 && b.w > 0.2 ? (b.xy / b.w - a.xy / a.w) * 0.5 : vec2(0.0); float l = length(m * pixels); if (l > 90.0) m *= 90.0 / l; gl_FragColor = vec4(m, mark, min(length(rel), 6e4));
  }`;
/** What shines, drawn small and spread: a little of it hangs round lamps and windows. */
export const brightFragment = 'varying vec2 u; uniform sampler2D picture; void main() { vec2 e = 1.0 / vec2(textureSize(picture, 0)); vec3 s = vec3(0.0); for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) { vec3 c = texture(picture, u + (vec2(x, y) - 1.5) * e).rgb; float l = max(c.r, c.g); s += c * smoothstep(0.42, 0.95, l) * mix(0.35, 1.0, smoothstep(-0.05, 0.25, c.r - c.b)); } gl_FragColor = vec4(min(s / 16.0, 1.5), 1.0); }';
export const spreadFragment = 'varying vec2 u; uniform sampler2D picture; uniform vec2 way; void main() { vec3 s = vec3(0.0); float w = 0.0; for (int i = -14; i <= 14; i++) { float x = float(i), k = exp(-x * x / 18.0) + 0.22 * exp(-x * x / 90.0); s += texture(picture, u + way * x).rgb * k; w += k; } gl_FragColor = vec4(s / w, 1.0); }';
export const finishFragment = `
  varying vec2 u; uniform sampler2D picture; uniform sampler2D moves; uniform sampler2D glow; uniform vec2 pixels; ${dither}
  void main() {
    vec4 m = texture(moves, u); vec2 way = m.xy; float l = length(way * pixels); vec3 c = texture(picture, u).rgb;
    if (l > 0.7) { int n = int(clamp(l / 2.2, 4.0, 22.0)); vec3 s = c; float w = 1.0; for (int i = 0; i < n; i++) { float k = (float(i) + 0.5) / float(n) - 0.5; vec2 q = u + way * k; vec4 o = texture(moves, q); float g = o.z == m.z ? 1.0 : 0.0; g *= o.w < m.w * 0.55 && length(o.xy * pixels) < l * 0.4 ? 0.0 : 1.0; s += texture(picture, q).rgb * g; w += g; } c = s / w; }
    vec3 g = texture(glow, u).rgb; c += g * 0.55 * (1.0 - 0.5 * c);
    vec2 v = u - 0.5; c *= 1.0 - 0.34 * smoothstep(0.35, 0.95, length(v * vec2(1.0, 0.86)) * 1.25);
    gl_FragColor = vec4(c + dither(), 1.0);
  }`;
