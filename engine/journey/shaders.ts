/** Every shader works in pixels of a 1920x1080 frame, y down, and writes premultiplied sRGB, so the picture is the painter's, not a renderer's. */
import { dither } from '../../fx/shared.ts';

/** `look`: the point looked at and the magnification, for close-ups in the preview. */
export const place = `uniform vec3 look; vec2 ndc(vec2 p) { p = (p - look.xy) * look.z; return vec2(p.x / 960.0, -p.y / 540.0); }`;

const noise = `
  float h21(vec2 p) { uvec2 q = uvec2(ivec2(p) + 1048576); uint n = q.x * 1597334677u ^ q.y * 3812015801u; n = (n ^ (n >> 15)) * 2246822519u; n ^= n >> 13; return float(n & 0xffffffu) / 16777215.0; }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  // broken stone: where the nearest and the next piece are, and which piece it is
  vec3 stones(vec2 p) { vec2 i = floor(p), f = fract(p), id = vec2(0.0); float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(h21(i + g), h21(i + g + 57.0)); float d = length((g + o - f) * vec2(1.0, 1.15)); if (d < a) { b = a; a = d; id = i + g; } else b = min(b, d); } return vec3(a, b - a, h21(id + 91.0)); }
  float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= 0.5; } return s; }`;

export const skyVertex = `${place} varying vec2 p; void main() { p = position.xy; gl_Position = vec4(ndc(position.xy), 0.999, 1.0); }`;
export const skyFragment = `
  varying vec2 p; uniform vec3 low; uniform vec3 high; uniform vec3 blush; uniform vec2 starCell; uniform vec2 starShift; uniform float stars; uniform float time;
  uniform vec4 moon; uniform float clouds; uniform vec2 cloudShift; uniform vec3 cloudLit; uniform vec3 cloudDark; uniform float aurora; uniform vec3 cityGlow; uniform float dawn;
  ${noise} ${dither}
  void main() {
    float up = clamp((500.0 - p.y) / 366.0, -0.2, 1.3), k = 1.0 - exp(-max(up, 0.0) * 2.1);
    vec3 c = mix(low, high, k);
    // brush strokes: the sky is painted too
    vec2 stroke = vec2(p.x * 0.006 + p.y * 0.004, p.y * 0.03); c *= 0.965 + 0.07 * fbm(stroke + 5.0);
    c += blush * exp(-max(up, 0.0) * 4.2) * smoothstep(-300.0, 1500.0, p.x);
    c += cityGlow * exp(-max(up, 0.0) * 3.4) * (0.75 + 0.25 * vn(vec2(p.x * 0.004, 3.0)));
    float cover = 0.0, lit = 0.0;
    // clouds lie on a ceiling: flat and close together at the horizon
    float dist = 1.0 / (max(up, 0.0) + 0.16); vec2 q = vec2((p.x - 960.0) * 0.0011 * dist, dist * 1.35) + cloudShift;
    if (up > -0.05) {
      float f = fbm(q * 1.25 + 0.5 * vec2(fbm(q * 0.7 + 9.0), 0.0)), g = fbm(q * 1.25 + vec2(0.13, -0.10) + 0.5 * vec2(fbm(q * 0.7 + 9.0), 0.0));
      float edge = mix(0.74, 0.26, clouds); cover = smoothstep(edge, edge + 0.22, f) * smoothstep(0.0, 0.12, clouds); lit = clamp((f - g) * 3.4 + 0.42, 0.0, 1.0);
    }
    float night = (1.0 - cover) * (1.0 - 0.9 * dawn);
    // stars, each with its own place in a sky that turns slowly
    vec2 s = p + starShift; vec2 cell = floor(s / 26.0), at = s - cell * 26.0; vec2 id = cell + starCell;
    float r = h21(id); vec2 o = vec2(h21(id + 311.0), h21(id + 733.0)) * 18.0 + 4.0; float d = length(at - o), big = h21(id + 97.0);
    float tw = 0.82 + 0.18 * sin(time * (1.1 + 2.3 * big) + r * 40.0);
    float star = step(0.60, r) * (exp(-d * d / 0.75) * (0.16 + 0.55 * big * big) + step(0.965, big) * (exp(-d * d / 2.2) * 0.75 + 0.10 * exp(-d / 3.2)));
    c += star * tw * stars * night * smoothstep(-0.02, 0.35, up) * mix(vec3(1.0, 0.86, 0.7), vec3(0.8, 0.88, 1.0), h21(id + 51.0));
    // northern lights: folded curtains whose lower edge is sharp and green, with rays that wander along them
    if (aurora > 0.001) {
      vec3 au = vec3(0.0);
      for (int i = 0; i < 3; i++) {
        float n = float(i), x = p.x * 0.00105 + n * 7.7, drift = time * (0.0085 + 0.003 * n);
        float fold = vn(vec2(x * 1.3 + drift, time * 0.011 + n * 5.0)) + 0.45 * vn(vec2(x * 3.7 - drift * 1.7, time * 0.017 + n * 9.0));
        float base = 0.20 + 0.20 * n + 0.62 * (fold - 0.62), h = up - base, along = x * 9.0 + fold * 5.0;
        float rays = 0.45 + 0.55 * vn(vec2(along * 2.6 + drift * 6.0, time * 0.05 + n)) * (0.55 + 0.9 * vn(vec2(along * 9.0 - drift * 9.0, time * 0.10 + 3.0 * n)));
        float tall = 0.20 + 0.30 * vn(vec2(along * 0.8, time * 0.03 + n * 2.0));
        float hem = 0.05 + 0.07 * vn(vec2(along * 1.7 - drift, time * 0.04 + n * 4.0)), body = smoothstep(-hem, 0.055, h) * exp(-max(h, 0.0) / tall);
        float where = smoothstep(0.34, 0.80, vn(vec2(p.x * 0.0017 + n * 3.1 + time * 0.004, time * 0.013 + n * 11.0)) * 0.75 + 0.25 * vn(vec2(p.x * 0.006 - time * 0.006, time * 0.02 + n * 6.0)));
        vec3 tone = mix(vec3(0.16, 0.86, 0.46), vec3(0.30, 0.42, 0.78), smoothstep(0.05, 0.55, h)) + vec3(0.30, 0.05, 0.26) * smoothstep(0.24, 0.7, h);
        au += tone * body * rays * where * (0.85 - 0.18 * n);
      }
      au += vec3(0.05, 0.26, 0.15) * exp(-abs(up - 0.30) * 2.6) * (0.55 + 0.45 * vn(vec2(p.x * 0.0013 + time * 0.003, time * 0.01)));
      c += au * aurora * 0.66 * (1.0 - 0.85 * cover) * (1.0 - c);
    }
    // the moon
    vec2 m = p - moon.xy; float md = length(m);
    if (moon.w > 0.0) {
      float disc = 1.0 - smoothstep(moon.z - 1.0, moon.z + 0.6, md); vec2 u = m / moon.z;
      float sea = smoothstep(0.42, 0.68, fbm(u * 1.7 + 4.2)) * 0.26 + 0.10 * fbm(u * 6.0);
      vec3 face = vec3(1.0, 0.965, 0.87) * (1.02 - sea) * (1.0 - 0.10 * dot(u, u));
      c = mix(c, face, disc * moon.w * (1.0 - 0.75 * cover));
      c += vec3(0.62, 0.68, 0.82) * moon.w * (0.20 * exp(-md / 46.0) + 0.10 * exp(-md / 190.0)) * (1.0 - disc);
    }
    float by = moon.w * exp(-md / 330.0);
    vec3 cl = mix(cloudDark, cloudLit * (1.0 + 1.1 * by), lit) + cityGlow * 0.7 * exp(-max(up, 0.0) * 2.0);
    c = mix(c, cl, cover * (0.62 + 0.3 * clouds) * smoothstep(-0.04, 0.10, up));
    gl_FragColor = vec4(c + dither(), 1.0);
  }`;

/** The snow: a net of points that follows the land, finer near the train. */
export const groundVertex = `${place}
  attribute vec4 a; attribute vec3 b; varying vec3 w; varying vec4 v;
  void main() { // a: dx, down, z, light on the slope; b: water, frozen, X for the pattern
    w = vec3(b.z, a.z, a.x); v = vec4(a.w, b.x, b.y, a.y);
    vec2 s = ndc(vec2(960.0 - a.x * 1400.0 / a.z, 500.0 + a.y * 1400.0 / a.z));
    gl_Position = vec4(s * a.z, a.z - 6.0, a.z);
  }`;
export const groundFragment = `
  varying vec3 w; varying vec4 v; uniform vec3 snow; uniform vec3 shade; uniform vec3 haze; uniform float sight; uniform vec4 pools[24]; uniform vec3 poolColor[24]; uniform float blur; uniform vec3 skyLow; uniform vec3 skyHigh; uniform vec3 trail; uniform float time;
  ${noise} ${dither}
  void main() {
    float z = w.y, X = w.x, fine = clamp(60.0 / z, 0.0, 1.0) / (1.0 + blur * 0.12);
    // the wind has drawn the snow into long low waves; brush marks lie along them
    float drift = fbm(vec2(X * 0.055, z * 0.16)) - 0.47, soft = fbm(vec2(X * 0.012 + 3.0, z * 0.035)) - 0.47, brush = (fbm(vec2(X * 0.35, z * 1.3)) - 0.47) * fine;
    float l = clamp(0.50 + v.x * 1.5 + drift * 0.55 + soft * 0.55 + brush * 0.30, 0.0, 1.0);
    vec3 c = mix(shade, snow, l);
    if (v.y > 0.01) {
      // open water keeps the sky and draws the lights out; ice is flat, swept bare here and there
      float wave = fbm(vec2(X * 0.10, z * 0.55 + time * 0.12)) - 0.47;
      vec3 open = mix(skyHigh * 0.78, skyLow * 0.92, clamp(0.55 + wave * 1.6 + (z - 200.0) / 1400.0, 0.0, 1.0)) * 0.86;
      float bare = smoothstep(0.50, 0.66, fbm(vec2(X * 0.018, z * 0.05) + 40.0));
      vec3 ice = mix(mix(shade, snow, clamp(0.60 + soft * 0.5 + drift * 0.18, 0.0, 1.0)), mix(skyHigh, skyLow, 0.55) * 1.05, bare * 0.42);
      float e = smoothstep(0.35, 0.65, v.y + 0.25 * (fbm(vec2(X * 0.12, z * 0.2)) - 0.5));
      c = mix(c, mix(open, ice, v.z), e);
    }
    if (v.y < -0.5) { // a platform: swept and trodden, gritted, with the pale line along its edge
      float grit = fbm(vec2(X * 2.6, z * 5.2)) - 0.47, worn = fbm(vec2(X * 0.32, z * 0.9)) - 0.47; float lie = v.z;
      vec3 stone = mix(vec3(0.17, 0.185, 0.235), vec3(0.30, 0.32, 0.40), clamp(0.5 + grit * 1.1 * fine, 0.0, 1.0));
      if (lie < 0.5) { // under the ground: worn slabs
        vec2 g = vec2(X / 0.8, z / 0.8), id = floor(g), q = abs(fract(g) - 0.5); float joint = smoothstep(0.482, 0.496, max(q.x, q.y)) * clamp(1.5 - z * 0.06, 0.0, 1.0);
        stone = vec3(0.235, 0.24, 0.265) * (0.90 + 0.14 * h21(id) + (fbm(vec2(X * 9.0, z * 22.0)) - 0.47) * 0.30 * fine + worn * 0.35) * (1.0 - 0.38 * joint / (1.0 + blur * 0.2));
      }
      // trodden snow: crumbly, with the dents of many boots, some fresh and some filled again
      float crumb = fbm(vec2(X * 6.5, z * 17.0)) - 0.47, lump = fbm(vec2(X * 1.5, z * 4.4) + 9.0) - 0.47, near = clamp(1.6 - z * 0.05, 0.0, 1.0) / (1.0 + blur * 0.3), dent = 0.0;
      if (lie > 0.5) for (int k = 0; k < 2; k++) {
        vec2 g = vec2(X * (k == 0 ? 2.1 : 1.7), z * (k == 0 ? 2.6 : 2.1)) + float(k) * 7.3, id = floor(g); float r = h21(id + 31.0 * float(k)), a = (h21(id + 5.0) - 0.5) * 2.4 + (r < 0.5 ? 1.57 : 0.0);
        vec2 q = (fract(g) - 0.5 - 0.28 * (vec2(h21(id + 11.0), h21(id + 17.0)) - 0.5)) / vec2(k == 0 ? 2.1 : 1.7, k == 0 ? 2.6 : 2.1); q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
        q.x += 0.25 * q.y * q.y; float e = length(q / vec2(0.062, 0.155)) + crumb * 0.5, deep = 0.35 + 0.65 * h21(id + 23.0);
        dent += r < 0.72 ? deep * ((1.0 - smoothstep(0.72, 1.0, e)) - 0.6 * smoothstep(0.85, 1.05, e) * (1.0 - smoothstep(1.05, 1.5, e)) * step(0.0, q.x)) : 0.0;
      }
      vec3 trod = c * (0.90 + (crumb * 0.42 + lump * 0.34) * near) * (1.0 - 0.30 * dent * near);
      c = mix(stone, trod, lie * clamp(0.80 + worn * 1.9 + lump * 1.2 + grit * 0.5 * fine, 0.0, 1.0));
      c = mix(c, vec3(0.62, 0.64, 0.70), smoothstep(5.55, 5.60, z) * smoothstep(5.76, 5.71, z) * (0.55 + grit) * 0.8);
      c *= smoothstep(5.02, 5.2, z) * 0.9 + 0.1;
    }
    vec3 lamp = vec3(0.0);
    for (int i = 0; i < 24; i++) { vec4 q = pools[i]; if (q.w <= 0.0) break; vec2 d = vec2(w.z - q.x, (z - q.y) * 0.9); float f = dot(d, d) / (q.z * q.z); lamp += poolColor[i] * q.w * (1.0 / (1.0 + 7.0 * f) - 0.03) * smoothstep(4.0, 1.0, f) * (0.86 + brush * 0.8 + drift * 0.5); }
    c += lamp * (0.45 + 0.6 * c);
    c = mix(haze, c, exp(-z / sight));
    gl_FragColor = vec4(c + dither(), 1.0);
  }`;

/** Everything that stands in the land, far to near: a cut-out, a glow, a rock wall, a shadow or a snowflake to each instance. */
export const thingVertex = `${place}
  attribute vec4 a; attribute vec4 b; attribute vec4 c; attribute vec4 d; attribute vec4 e;
  varying vec2 q; varying vec2 px; varying vec4 rect; varying vec4 vc; varying vec4 vd; varying vec4 ve;
  void main() { // a: middle, foot, width, height; b: place on the page; c: page, kind, z, haze; d: tint; e: smear, soft foot, soft sides, extra
    vec2 grow = vec2(abs(e.x) * 0.5 + (c.y > 0.5 ? 0.0 : 1.0), 0.0), size = vec2(a.z + 2.0 * grow.x, a.w);
    vec2 at = vec2(a.x + position.x * size.x, a.y - (position.y + 0.5) * a.w);
    q = vec2(position.x * size.x / a.z + 0.5, 0.5 - position.y); px = a.zw; rect = b; vc = c; vd = d; ve = e;
    gl_Position = vec4(ndc(at), 1.0 - 6.0 / c.z, 1.0);
  }`;
export const thingFragment = `
  precision highp sampler2DArray;
  varying vec2 q; varying vec2 px; varying vec4 rect; varying vec4 vc; varying vec4 vd; varying vec4 ve;
  uniform sampler2DArray map; uniform vec3 haze; uniform vec3 night;
  ${noise}
  // blasted rock: tilted faces, broken into smaller ones, lit from above
  float lump(vec2 u) { u += 0.55 * vec2(fbm(u * 0.9) - 0.47, fbm(u * 0.8 + 31.0) - 0.47); float h = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { float r = 1.0 - abs(2.0 * vn(u) - 1.0); h += a * r * r; u = mat2(1.5, 1.1, -1.1, 1.5) * u + 7.3; a *= 0.5; } return h; }
  float crag(vec2 u) { vec2 v = u * vec2(0.42, 0.60); float h = lump(v), e = 0.035, side = lump(v + vec2(e, 0.0)) - h, down = lump(v - vec2(0.0, e)) - h; return clamp(0.40 + down * 3.4 + side * 1.6 + (h - 0.45) * 0.55 + (vn(u * 23.0) - 0.5) * 0.10, 0.02, 1.2); }
  // wide: how much of the drawing one sample covers across, so a blur made of samples has no gaps between them
  vec4 take(vec2 u, float wide) { if (u.x <= 0.0 || u.x >= 1.0 || u.y <= 0.0 || u.y >= 1.0) return vec4(0.0); vec2 n = abs(rect.zw - rect.xy) * 2048.0, m = vec2(min(u.x, 1.0 - u.x), u.y) * n / 9.0; vec2 gx = dFdx(q) * (rect.zw - rect.xy), gy = dFdy(q) * (rect.zw - rect.xy); gx.x = sign(gx.x + 1e-12) * max(abs(gx.x), wide * abs(rect.z - rect.x)); return textureGrad(map, vec3(mix(rect.xy, rect.zw, u), vc.x), gx, gy) * clamp(min(m.x, m.y), 0.0, 1.0); }
  void main() {
    if (vc.y > 3.5) { // a snowflake, drawn out by our speed
      vec2 u = (q - 0.5) * 2.0; float f = exp(-dot(u, u) * 3.2) - 0.04; if (f <= 0.0) discard; f *= vd.a; gl_FragColor = vec4(vd.rgb * f, f); return;
    }
    if (vc.y > 2.5) { vec2 u = (q - 0.5) * 2.0; float f = (1.0 - smoothstep(0.1, 1.0, length(u))) * vd.a; gl_FragColor = vec4(vd.rgb * f, f); return; }
    if (vc.y > 1.5) { // rock, blasted and lit from below
      float x = (q.x - 0.5) * vd.a, y = q.y * 14.0, run = abs(ve.x) / px.x * vd.a, sum = 0.0;
      // the wall runs past: what the eye sees is an average along the way
      int n = int(clamp(ceil(run * 14.0), 1.0, 12.0));
      for (int i = 0; i < n; i++) { vec2 u = vec2(ve.w + x + ((float(i) + 0.5) / float(n) - 0.5) * run, y); sum += crag(u); }
      float f = sum / float(n);
      // a lamp every 26 m, dark between them
      float l = mod(vd.r - x + 13.0, 26.0) - 13.0, up = 14.0 - y - vd.g, pool = exp(-(l * l) / 34.0 - up * up / 14.0) + 0.13;
      vec3 c = mix(vec3(0.016, 0.018, 0.028), vec3(0.34, 0.285, 0.225), clamp(f * pool, 0.0, 1.0)); gl_FragColor = vec4(c, 1.0); return;
    }
    if (vc.y > 0.5) { // light in the air
      vec2 u = (q - 0.5) * 2.0; float r = length(u), f = exp(-r * r * 42.0) * 1.1 + 0.30 * exp(-r * 6.5) + 0.05 * (1.0 - r); f *= 1.0 - smoothstep(0.75, 1.0, r); gl_FragColor = vec4(vd.rgb * max(f, 0.0), 0.0); return;
    }
    vec4 c = vec4(0.0); float side = max(abs(ve.x) / px.x, 0.0);
    if (abs(ve.x) < 1.2) c = take(q, 0.0);
    else { int n = int(clamp(ceil(abs(ve.x) / 2.5), 3.0, 24.0)); float w = 0.0; for (int i = 0; i < n; i++) { float k = (float(i) + 0.5) / float(n) - 0.5, g = 1.0 - 0.6 * abs(k); c += take(q + vec2(k * side, 0.0), 1.3 * side / float(n)) * g; w += g; } c /= w; }
    if (c.a < 0.004) discard;
    float fade = ve.y > 0.0 ? smoothstep(0.0, ve.y, 1.0 - q.y) : 1.0; if (ve.z > 0.0) fade *= smoothstep(0.0, ve.z, q.x) * smoothstep(0.0, ve.z, 1.0 - q.x);
    c *= fade; vec3 col = c.rgb / max(c.a, 0.001);
    // lit windows and lamps shine by themselves, the rest has only the light of the night
    float own = smoothstep(0.30, 0.55, col.r - col.b) * smoothstep(0.42, 0.62, col.g);
    vec3 lit = col * mix(night, vec3(1.0), own) * mix(vd.rgb, vec3(1.0), own) + vd.a * vec3(1.0, 0.72, 0.42) * col * (1.0 - own);
    col = mix(lit, haze, vc.w * (1.0 - 0.55 * own));
    gl_FragColor = vec4(col * c.a, c.a);
  }`;

/** Passengers: painted cut-outs whose corners were moved by hand and foot (figure.ts). */
export const peopleVertex = `${place} attribute vec4 b; attribute vec4 d; varying vec4 q; varying vec4 vd; void main() { q = b; vd = d; gl_Position = vec4(ndc(position.xy), 0.0, 1.0); }`;
export const peopleFragment = `
  precision highp sampler2DArray; varying vec4 q; varying vec4 vd; uniform sampler2DArray map; uniform float glowing;
  void main() {
    vec4 c; if (abs(q.w) < 1.2) c = texture(map, q.xyz); else { vec2 across = dFdx(q.xy) * q.w; c = vec4(0.0); for (int i = 0; i < 7; i++) c += texture(map, vec3(q.xy + across * ((float(i) + 0.5) / 7.0 - 0.5), q.z)); c /= 7.0; }
    if (c.a < 0.004) discard; vec3 col = c.rgb * vd.rgb; gl_FragColor = vec4(col, c.a) * vd.a;
  }`;

/** The carriage, painted twice: with its lamps lit and with only the night in it. */
export const roomFragment = `
  varying vec2 p; uniform sampler2D litMap; uniform sampler2D darkMap; uniform sampler2D maskMap; uniform vec4 lamps; uniform vec3 night; uniform vec4 sweepAt[8]; uniform vec3 sweepColor[8]; uniform vec4 leaf; uniform float part; uniform float front;
  // lamps: left table, right table, wall, candle
  float near(vec2 at, vec2 r) { vec2 d = (p - at) / r; return 1.0 / (1.0 + dot(d, d)); }
  vec3 room(vec2 uv, vec2 at) {
    vec3 L = texture2D(litMap, uv).rgb, D = texture2D(darkMap, uv).rgb;
    vec4 w = vec4(near(vec2(370.0, 640.0), vec2(300.0, 250.0)), near(vec2(1016.0, 640.0), vec2(300.0, 250.0)), near(vec2(1765.0, 235.0), vec2(330.0, 330.0)), near(vec2(566.0, 950.0), vec2(210.0, 150.0)));
    w += 0.035; float k = dot(w, lamps) / dot(w, vec4(1.0));
    vec3 c = D * night;
    for (int i = 0; i < 8; i++) { vec4 s = sweepAt[i]; if (s.w <= 0.0) break; float x = (at.x - s.x) / s.z; c += D * sweepColor[i] * s.w * exp(-x * x) * (0.35 + 0.65 * smoothstep(420.0, 1000.0, at.y)); }
    vec3 warm = max(L - D * 0.55, 0.0);
    return c + warm * k;
  }`;
export const roomVertex = `${place} varying vec2 p; void main() { p = position.xy; gl_Position = vec4(ndc(position.xy), 0.0, 1.0); }`;
export const room = `${roomFragment}
  ${dither}
  void main() {
    vec2 uv = vec2(p.x / 1920.0, 1.0 - p.y / 1080.0); vec4 m = texture2D(maskMap, uv); float a = 1.0 - m.r;
    vec2 e = smoothstep(leaf.xy - 0.5, leaf.xy + 0.5, p) * (1.0 - smoothstep(leaf.zw - 0.5, leaf.zw + 0.5, p)); float door = e.x * e.y;
    if (part < 0.5) a = mix(a, 0.0, door); else if (part < 1.5) a = m.g; else a = m.b;
    if (a < 0.002) discard;
    vec3 c = room(uv, p); gl_FragColor = vec4((c + dither()) * a, a);
  }`;

/** The door leaf: the same painting on a board that turns about its hinges. */
export const leafVertex = `${place} attribute vec3 at; attribute vec2 from; varying vec2 p; varying vec2 seen; varying float deep; void main() { p = from; seen = at.xy; deep = at.z; gl_Position = vec4(ndc(at.xy) * at.z, 0.0, at.z); }`;
export const leaf = `${roomFragment}
  varying vec2 seen; varying float deep; uniform float turned;
  void main() {
    vec2 uv = vec2(p.x / 1920.0, 1.0 - p.y / 1080.0); float a = 1.0 - texture2D(maskMap, uv).r; if (a < 0.002) discard;
    vec3 c = room(uv, p) * (1.0 - 0.42 * turned); gl_FragColor = vec4(c * a, a);
  }`;

/** The candle: one of the drawn flames, and its light on the lantern. */
export const flameFragment = `
  varying vec2 p; uniform sampler2D map; uniform vec4 box; uniform float cel; uniform float cels; uniform float level;
  void main() {
    vec2 u = (p - box.xy) / (box.zw - box.xy); vec4 c = vec4(0.0);
    if (u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0) { c = texture2D(map, vec2((u.x + cel) / cels, 1.0 - u.y)); c.rgb *= c.a; }
    float d = length((p - vec2(588.5, 958.0)) / vec2(1.0, 1.25)); vec3 halo = vec3(1.0, 0.62, 0.26) * (0.16 * exp(-d * d / 420.0) + 0.05 * exp(-d / 42.0)) * level;
    gl_FragColor = vec4(c.rgb + halo * (1.0 - 0.6 * c.a), c.a);
  }`;
/** Steam over the mug: thin veils that rise, curl and thin out. */
export const steamFragment = `
  varying vec2 p; uniform float time; uniform float amount; uniform vec3 light;
  ${noise}
  void main() {
    vec2 u = vec2((p.x - 370.0) / 60.0, (930.0 - p.y) / 150.0); if (u.y < 0.0 || u.y > 1.0) discard;
    float bend = (vn(vec2(u.y * 2.1 - time * 0.22, time * 0.07)) - 0.5) * 1.5 * u.y + (vn(vec2(u.y * 5.0 - time * 0.5, 7.0 + time * 0.05)) - 0.5) * 0.5 * u.y;
    float x = u.x + bend, wide = 0.42 + 0.35 * u.y;
    float veil = vn(vec2(x * 3.2 + 3.0 * vn(vec2(x * 1.3, u.y * 1.7 - time * 0.30)), u.y * 1.9 - time * 0.34)); veil = smoothstep(0.42, 0.86, veil);
    float a = veil * exp(-x * x / (wide * wide)) * smoothstep(0.0, 0.10, u.y) * pow(1.0 - u.y, 1.4) * amount;
    gl_FragColor = vec4(light * a, a * 0.55);
  }`;

/** What the glass gives back of the room: a breath of lamp light. */
export const glassFragment = `
  varying vec2 p; uniform sampler2D maskMap; uniform vec4 lamps; uniform float door;
  float spot(vec2 at, vec2 r) { vec2 d = (p - at) / r; return exp(-dot(d, d)); }
  void main() {
    vec2 uv = vec2(p.x / 1920.0, 1.0 - p.y / 1080.0); float g = texture2D(maskMap, uv).r; if (g < 0.01) discard;
    if (p.x > 1400.0) g *= door;
    vec3 c = vec3(1.0, 0.70, 0.36) * (lamps.x * (0.10 * spot(vec2(432.0, 596.0), vec2(34.0, 30.0)) + 0.045 * spot(vec2(432.0, 610.0), vec2(150.0, 110.0))) + lamps.y * (0.10 * spot(vec2(968.0, 598.0), vec2(34.0, 30.0)) + 0.045 * spot(vec2(968.0, 610.0), vec2(150.0, 110.0))) + lamps.z * 0.10 * spot(vec2(1690.0, 292.0), vec2(26.0, 24.0)));
    gl_FragColor = vec4(c * g, 0.0);
  }`;
