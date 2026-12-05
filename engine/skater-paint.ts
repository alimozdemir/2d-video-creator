/** Paints the bodies from skater-body.ts like the painted people in assets/people/: soft form, loose strokes, light from the upper left. */
import { DoubleSide, FrontSide, Group, LessEqualDepth, Mesh, PlaneGeometry, Vector3, type ShaderMaterial } from 'three';
import { hairdo, outfit } from '../assets/people/outfit.ts';
import type { StyleTokens, Tone } from '../styles/schema.ts';
import { sizeAt, type FigureView } from './figure-draw.ts';
import { tracker } from './figure-path.ts';
import { skeleton, type V3 } from './figure-pose.ts';
import type { Figure, Rink } from './figure-types.ts';
import { material, planeVertex, roleColor, shadowFragment } from './materials.ts';
import { createBody, type BodyLook } from './skater-body.ts';

const PARTS = 17;

const vertex = `
  attribute vec4 info; uniform float tilt; uniform float mirror; uniform float grow;
  varying vec4 vInfo; varying vec3 vN; varying vec3 vP;
  void main() {
    vInfo = info; vN = normal;
    vec3 p = position + normal * grow; vP = position;
    float up = mirror > 0.5 ? -p.y : p.y;
    vec4 at = projectionMatrix * modelViewMatrix * vec4(p.x, p.z * tilt + up, 0.0, 1.0);
    // the eye looks along (away 1, up -tilt): that is the order in which surfaces cover each other
    at.z = clamp((p.z - tilt * up) / 600.0, -0.99, 0.99) * at.w;
    gl_Position = at;
  }`;

const fragment = `
  uniform vec3 tones[${PARTS * 3}]; uniform vec3 ink; uniform vec3 glassy; uniform vec3 quiet; uniform vec3 blush; uniform vec3 lips; uniform vec3 iris; uniform vec3 white; uniform vec3 button; uniform vec3 yoke;
  uniform vec3 arms[6]; uniform float armR; uniform float scale; uniform float mirror; uniform float opacity; uniform float tall; uniform vec2 iceCenter; uniform vec2 iceRadius; uniform float tilt;
  uniform float hem; uniform float neck; uniform vec4 build; /* waist height, flare, hip height, skull size */
  uniform float closure; uniform float lapel; uniform float belt; uniform float quilt; uniform float hasYoke; uniform float weave; uniform float hair; uniform float woman; uniform float child; uniform float beard; uniform float tache; uniform float seed; uniform float bare;
  varying vec4 vInfo; varying vec3 vN; varying vec3 vP;
  float edge(float d) { return clamp(0.5 - d / max(fwidth(d), 1e-4), 0.0, 1.0); }
  float spot(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(spot(i), spot(i + vec2(1.0, 0.0)), f.x), mix(spot(i + vec2(0.0, 1.0)), spot(i + vec2(1.0, 1.0)), f.x), f.y); }
  float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
  float bow(vec2 p, float half_, float bend) { float x = clamp(p.x / half_, -1.0, 1.0); return max(abs(p.y - bend * x * x) , (abs(p.x) - half_) * 0.8); }
  float capsule(vec3 p, vec3 a, vec3 b) { vec3 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / max(dot(d, d), 0.01), 0.0, 1.0)); }
  float hairLine(float x, float y, float fw) {
    float low = hair < 0.5 ? -6.8 : hair < 1.5 ? -7.4 : -10.0, temple = hair < 0.5 ? 1.4 : hair < 1.5 ? 1.0 : 2.4;
    return max(y - 6.9 + x * x * 0.05, min(temple + clamp(y * 0.5, -0.4, 2.6) - fw, y - low));
  }
  void main() {
    int part = int(vInfo.z + 0.5); float u = vInfo.x, v = vInfo.y, e = vInfo.w;
    vec3 n = normalize(vN), eye = normalize(vec3(0.0, tilt, -1.0)); if (mirror > 0.5) eye.y = -eye.y;
    bool inside = dot(n, eye) < -0.02; if (inside) n = -n;
    bool cloth = part == 0 || part == 1 || part == 3 || part == 9 || part == 10 || part == 15;
    bool head = part == 2 && e > -20.0;
    if (part == 15 && e > 1.5 && length(vec2(u * 0.94, v + 0.6)) < 8.4 && v < 7.6) discard;
    // ---- folds bend the light
    float bump = 0.0, line = 0.0; vec2 st = vec2(u, v);
    if ((part == 0 && u < 40.0) || part == 10) {
      float low = clamp((build.z + 14.0 - v) / 44.0, 0.0, 1.0), q = u / max(build.y, 1.0) * 11.0 + (e < 0.0 ? 2.2 : 0.0);
      if (quilt < 0.5 || part == 10) bump = low * (0.34 * sin(q + 1.6 * cloud(vec2(q * 0.6, v * 0.02)) + seed) + 0.16 * sin(q * 2.3 + seed * 3.0));
      // pulled toward the armpits and the waist
      if (part == 0 && v > build.z + 6.0) bump += 0.14 * sin(v * 0.42 - abs(u) * 0.55 + 4.0 * cloud(st * 0.07));
    } else if (part == 3 || part == 1) {
      float creases = part == 3 ? exp(-pow((v - 27.0) / 7.0, 2.0)) + 0.6 * smoothstep(40.0, 50.0, v) + 0.4 * exp(-pow((v - 6.0) / 6.0, 2.0)) : exp(-pow((v - 38.0) / 9.0, 2.0)) * 0.9 + smoothstep(52.0, 66.0, v) + 0.35 * smoothstep(18.0, 4.0, v);
      if (quilt < 0.5 || part == 1) bump = (part == 1 && bare > 0.5 ? 0.0 : 0.36) * creases * sin(v * 1.02 + u * 0.35 * (e < 0.0 ? -1.0 : 1.0) + 3.4 * cloud(vec2(u * 0.2 + e * 5.0, v * 0.16)));
    } else if (part == 9) bump = 0.2 * sin(v * 1.5 + 0.5 * cloud(vec2(u * 0.2, v)));
    if (quilt > 0.5 && ((part == 0 && u < 40.0) || part == 3)) { float row = part == 0 ? 8.5 : 8.0, q = mod(v + 0.4 * sin(u * 0.5), row) / row - 0.5; bump += (part == 0 ? 0.55 : -0.55) * q * 1.3; line = edge((0.5 - abs(q)) * row - 0.32); }
    if (part == 11) bump = 0.7 * (cloud(vec2(u * 1.6, v * 0.7)) - 0.5);
    if (part == 7) bump = 0.28 * sin(u * 2.2 + 1.5 * cloud(vec2(u, v * 0.12)));
    float nl = dot(n, normalize(vec3(-0.62, 0.42, -0.66))) + bump * (part == 11 ? 1.0 : 0.8);
    // ---- arms and head keep the light off what is behind them
    float shade = 0.0;
    if (part == 0 || part == 10 || part == 1) {
      vec3 toward = vP + vec3(-3.4, 2.6, -3.4) * scale;
      for (int i = 0; i < 2; i++) { float d = min(capsule(toward, arms[i * 3], arms[i * 3 + 1]), capsule(toward, arms[i * 3 + 1], arms[i * 3 + 2])) - armR; shade = max(shade, smoothstep(3.2, -1.0, d / scale)); }
      if (part == 0) shade = max(shade, 0.8 * smoothstep(neck - 12.0, neck - 4.0, v) * step(u, 40.0) * step(0.0, e));
    }
    if (part == 1) shade = max(shade, smoothstep(build.z - hem + 13.0, build.z - hem - 2.0, v));
    if (part == 10) shade = max(shade, smoothstep(hem - 13.0, hem, v));
    nl -= shade * 0.42;

    // ---- strokes of the brush lie along the form and stay on the cloth
    float dabs = 0.62 * cloud(vec2(u * 0.5 + float(part) * 7.0 + (e < 0.0 ? 31.0 : 0.0), v * 0.12 + seed)) + 0.38 * cloud(vec2(u * 1.1 + 40.0, v * 0.26 + float(part) * 3.0)), a = nl + (dabs - 0.5) * 0.62;
    vec3 light = tones[part * 3], base = tones[part * 3 + 1], dark = tones[part * 3 + 2];
    if (part == 0 && u > 40.0) { light = tones[0]; base = tones[1]; dark = tones[2]; }
    float beardy = 0.0;
    if (head) {
      float mane = hairLine(u, v, e);
      if (beard > 0.5) beardy = min(mix(-0.6, -5.1, smoothstep(0.0, 6.4, e)) - v, e + 0.6);
      if (mane > 0.0 || (beard > 0.5 && beardy > 0.0 && !(abs(u) < 1.9 && abs(v + 7.1) < 0.6))) { light = tones[21]; base = tones[22]; dark = tones[23]; float psi = atan(u, e + 2.5) * 5.0; dabs = cloud(vec2(psi * 2.0 + 20.0, v * 0.16)); a = nl + (dabs - 0.5) * 1.5; head = false; }
    }
    if (hasYoke > 0.5 && ((part == 0 && u < 40.0 && v > neck - 20.0) || (part == 3 && v < 8.0))) { light = mix(yoke, white, 0.2); base = yoke; dark = mix(yoke, ink, 0.35); }
    vec3 col = mix(dark, base, smoothstep(-0.3, 0.34, nl)); col = mix(col, light, 0.85 * smoothstep(0.5, 0.98, nl));
    float paint = head || part == 16 ? 0.14 : part == 6 || part == 13 ? 0.0 : 0.4;
    col = mix(col, dark, paint * edge(a - 0.1)); col = mix(col, light, paint * edge(0.74 - a)); col = mix(col, dark, paint * edge(a + 0.22)); col = mix(col, ink, 0.14 * edge(a + 0.2) * step(0.2, paint));
    if (cloth) col = mix(col, quiet, 0.14);

    // ---- what is sewn on the coat
    if (part == 0 && u < 40.0) {
      if (weave > 0.5 && weave < 1.5) { vec2 k = abs(mod(st + 4.0, 8.0) - 4.0); col = mix(col, white, 0.2 * edge(k.x - 0.8)); col = mix(col, ink, 0.2 * edge(k.y - 0.8)); }
      if (e > 0.0) {
        float side = closure > 0.5 && closure < 1.5 ? 5.6 : 0.8, open = v - (neck - 18.0), x = u - side;
        col = mix(col, ink, 0.4 * edge(abs(x) - 0.4) * step(open, 0.0)); col = mix(col, ink, 0.2 * smoothstep(3.0, 0.4, x) * step(0.4, x) * step(open, 0.0));
        float row = mod(v - (neck - 24.0) + 6.5, 13.0) - 6.5; bool in_ = v < neck - 18.0 && v > max(hem + 8.0, 70.0);
        if (in_ && closure < 2.5) { float d = closure < 0.5 ? length(vec2(u + 2.4, row)) : closure < 1.5 ? min(length(vec2(u + 5.6, row)), length(vec2(u - 2.6, row))) : length(vec2(max(abs(u) - 2.0, 0.0), row)) - 0.7; if (closure > 1.5) col = mix(col, white, 0.7 * edge(max(abs(row) - 0.4, abs(u) - 5.6))); col = mix(col, ink, 0.35 * edge(d - (closure < 1.5 ? 1.5 : 0.5))); col = mix(col, button, edge(d - (closure < 1.5 ? 1.15 : 0.2))); }
        if (lapel > 0.5) { // two lapels that meet at the first button
          float q = (neck - v) / 20.0, w = 8.6 * (1.0 - q) + 0.6, inner = 2.2 * (1.0 - q), ax = abs(u - 0.6 * q);
          if (q > 0.0 && q < 1.0) { float lap = max(ax - w, inner - ax); col = mix(col, mix(light, base, u < 0.0 ? 0.2 : 0.9), 0.75 * edge(lap + 0.2)); col = mix(col, ink, 0.35 * edge(abs(lap) - 0.3)); col = mix(col, dark, 0.8 * edge(ax - inner)); }
        }
        float py = v - (build.z + 2.0), px = abs(abs(u) - build.y * 0.55) - 4.6;
        if (hem < build.z - 8.0) { col = mix(col, ink, 0.35 * edge(max(abs(py) - 0.4, px))); col = mix(col, light, 0.5 * edge(max(abs(py - 0.8) - 0.3, px))); }
      } else { col = mix(col, dark, 0.7 * edge(abs(u) - 0.3)); if (belt < 0.5 && quilt < 0.5) { float d = max(abs(v - 104.0) - 1.6, abs(u) - 10.0); col = mix(col, dark, 0.8 * edge(abs(d) - 0.35)); col = mix(col, button, edge(length(vec2(abs(u) - 7.8, v - 104.0)) - 1.0)); } }
      if (belt > 0.5) { float d = abs(v - 105.6) - 1.9; col = mix(col, light, 0.35 * edge(d)); col = mix(col, ink, 0.4 * edge(abs(d) - 0.35)); if (e > 0.0) col = mix(col, dark, edge(min(seg(st, vec2(0.0, 105.0), vec2(-2.6, 90.0)), seg(st, vec2(0.0, 105.0), vec2(2.4, 92.0))) - 1.3)); }
      col = mix(col, dark, 0.8 * edge(abs(v - hem - 2.2) - 0.3));
    }
    if (part == 10) col = mix(col, dark, 0.8 * edge(abs(v - 29.0) - 0.5));
    if (part == 3) col = mix(col, dark, 0.75 * edge(abs(v - (bare > 2.0 ? 0.0 : 46.4)) - 0.35));
    if (line > 0.0) col = mix(col, dark, 0.9 * line);
    if (part == 5) { if (e < 0.5) col = mix(col, dark, 0.55 * edge(abs(mod(v, 3.0) - 1.5) - 0.35) * step(0.0, cos(u * 0.5))); else col = mix(col, dark, 0.5 * edge(abs(v - 27.0) - 0.3)); }
    if (part == 9 && e > 1.5) { col = mix(col, white, edge(abs(mod(v, 3.0) - 1.5) - 0.45) * step(18.0, v) * step(v, 25.0)); }
    if (part == 8 && hair > -1.0) { float ribs = abs(sin(atan(u, 8.0) * 14.0)); if (quilt > -1.0 && build.x > 0.5) col = mix(col, ink, 0.2 * edge(0.28 - ribs) * (1.0 - smoothstep(0.25, 0.7, fwidth(u * 1.6)))); }
    if (part == 8 && build.x < -0.5) { col = mix(col, white, 0.8 * edge(abs(u) - 1.3)); col = mix(col, ink, 0.5 * edge(length(vec2((abs(u) - 4.2) / 0.8, (v - 10.5) / 2.2)) - 1.0)); }
    if (part == 12) col = mix(col, dark, 0.8 * edge(abs(mod(u, 1.7) - 0.85) - 0.26) * (1.0 - smoothstep(0.5, 1.2, fwidth(u))));
    if (part == 15) { vec2 k = mod(st + vec2(0.0, 2.5 * step(0.0, mod(u, 10.0) - 5.0)), 5.0) - 2.5; col = mix(col, white, 0.55 * edge(length(k) - 0.6)); }

    // ---- the face, with the features of heads() in assets/people/head.ts
    if (head && e > 0.5) {
      vec2 f = st; float q = sign(u), ax = abs(u), cx = 3.25;
      vec2 k = vec2(ax - cx, v); float c = child;
      col = mix(col, dark, 0.45 * smoothstep(1.0, 0.2, length((k - vec2(0.1, 0.8)) / vec2(2.6, 1.8))));
      col = mix(col, blush, (woman + c > 0.5 ? 0.32 : 0.2) * smoothstep(1.1, 0.1, length(vec2(ax - 4.3, v + 3.6) / vec2(2.4, 1.9))));
      col = mix(col, blush, 0.22 * smoothstep(1.1, 0.2, length(vec2(u, v + 3.6) / vec2(1.8, 1.4))));
      float lid = length((k - vec2(0.0, -0.2)) / vec2(1.4, 0.66 + 0.16 * c)) - 1.0;
      col = mix(col, white, 0.9 * edge(lid)); col = mix(col, iris, edge(max(length((k - vec2(0.0, -0.1)) / vec2(0.8, 0.74 + 0.14 * c)) - 1.0, lid * 0.9))); col = mix(col, ink, edge(max(length(k) - 0.45, lid))); col = mix(col, white, edge(length(vec2(u - q * cx + 0.28, v - 0.28)) - 0.2));
      col = mix(col, ink, 0.85 * edge(bow(k - vec2(0.1, 0.62), 1.75, -0.8) - (woman > 0.5 ? 0.27 : 0.22))); col = mix(col, dark, 0.6 * edge(bow(k - vec2(0.0, -1.35), 1.4, 0.3) - 0.16));
      col = mix(col, tones[23], (c > 0.5 ? 0.5 : 0.9) * edge(bow(k - vec2(0.3, 3.2 + 0.35 * c), 2.1, -0.8) - (woman + c > 0.5 ? 0.24 : 0.4)));
      col = mix(col, dark, 0.75 * edge(bow(f - vec2(0.0, c > 0.5 ? -4.0 : -5.1), 1.6, 0.45) - 0.3));
      float my = c > 0.5 ? -6.2 : -7.1, mw = woman + c > 0.5 ? 2.0 : 2.3;
      col = mix(col, lips, (woman > 0.5 ? 0.9 : 0.35) * edge(length(vec2(u / mw, (v - my - 0.1) / 0.95)) - 1.0)); col = mix(col, ink, 0.7 * edge(bow(f - vec2(0.0, my), mw + 0.3, 0.75) - 0.16)); col = mix(col, dark, 0.35 * edge(bow(f - vec2(0.0, my - 2.0), 1.2, 0.0) - 0.35));
      if (tache > 0.5) col = mix(col, tones[22], edge(bow(vec2(ax - 2.0, v + 5.9), 2.5, -0.7) - 0.62));
    }
    if (part == 16) col = mix(col, dark, 0.6);
    if (inside && part != 8 && part != 4) col = mix(dark, ink, 0.5);
    else col = mix(col, glassy, 0.2 * smoothstep(0.55, 0.95, n.x) * smoothstep(0.55, 0.1, dot(n, eye)));

    float alpha = opacity;
    if (mirror > 0.5) { vec2 at = vec2(vP.x, vP.z * tilt - vP.y), o = (at - iceCenter) / iceRadius; alpha *= step(dot(o, o), 1.0) * (1.0 - smoothstep(tall * 0.1, tall, vP.y)); if (alpha < 0.004) discard; }
    gl_FragColor = vec4(col * alpha, alpha);
  }`;

const inkFragment = `uniform vec3 ink; varying vec4 vInfo;
  void main() { if (vInfo.z > 14.5 && vInfo.z < 15.5 && vInfo.w > 1.5 && vInfo.y < 7.6) discard; gl_FragColor = vec4(ink, 1.0); }`;

export function createPaintedFigure(figure: Figure, rink: Rink, tokens: StyleTokens, loop: number): FigureView {
  const { look, move, seed } = figure, m = tokens.material, theme = tokens.theme;
  const vec = (hex: string) => { const n = parseInt(hex.slice(1), 16); return new Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
  const helmet = look.hat === 'helmet', w = outfit(tokens, { height: look.height, coat: look.coat, accent: look.accent, hair: look.hair, seed, hat: helmet ? 'bobble' : look.hat as 'bobble' | 'beanie' | 'none', length: look.shoes ? look.length ?? 0.5 : look.skirt ? 0.9 : 0.1 });
  // nobody skates in a coat that reaches the calves
  if (!look.shoes) w.hem = Math.max(w.hem, w.kind === 'child' ? 62 : theme === 'pastel' ? 58 : 50);
  const hat: BodyLook['hat'] = helmet && (theme === 'pastel' || theme === '1990s') ? 'helmet' : w.hat, hair = hairdo(tokens, w.kind, look.hair) as BodyLook['hair'], woman = w.kind === 'woman';
  const body = createBody({ outfit: w, hat, hair, seed, shoes: look.shoes });
  const tones = (t: Tone) => [vec(t.light), vec(t.base), vec(t.shade)], ink = roleColor(tokens, 'color.ink'), accent = vec(tokens.accents[look.accent]), plain = (c: Vector3) => [c.clone().lerp(vec(m.ceramic.light), 0.16), c, c.clone().lerp(ink, 0.3)];
  const cloth = (t: Tone) => (t.light === t.shade ? plain(vec(t.base)) : tones(t)), band = hat === 'bobble' || hat === 'beanie' ? (hat === 'bobble' ? m.ceramic : w.coat) : m.iron, wool = w.scarf === 'tucked' && theme !== 'pastel' ? m.ceramic : null;
  const all = [w.coat, w.legs.tone, m.skin, w.coat, w.glove, look.shoes ? m.woodDark : look.darkSkates ? m.iron : m.skate, m.granite, m[look.hairTone], w.hatTone, null, w.skirt?.tone ?? w.coat, m.woodDark, band, m.iron, m.ceramic, w.hatTone, m.skin].map((t) => (t ? cloth(t) : wool ? tones(wool) : plain(accent))).flat();
  const K0 = look.height / 170, kind = { single: 0, double: 1, toggle: 2, zip: 3 }[w.closure], B = { man: [106, 88, 145], woman: [106, 89, 145.5], child: [104, 80, 135.5] }[w.kind];
  const arms = Array.from({ length: 6 }, () => new Vector3());
  const shared = {
    tones: { value: all }, ink: { value: ink }, glassy: { value: vec(tokens.color.glass) }, quiet: { value: vec(m.granite.base) }, blush: { value: vec(m.fabricA.light) }, lips: { value: vec(m.fabricA.shade) }, iris: { value: vec(seed % 3 ? m.hair.base : m.clothBottom.shade) }, white: { value: vec(m.ceramic.light) }, button: { value: vec(m.woodDark.base) }, yoke: { value: vec(w.yoke ?? w.coat.base) },
    arms: { value: arms }, armR: { value: 5 * K0 }, scale: { value: K0 }, tall: { value: look.height * 0.85 }, iceCenter: { value: [0, 0] }, iceRadius: { value: [rink.radius - 4, (rink.radius - 4) * rink.tilt] }, tilt: { value: rink.tilt },
    hem: { value: w.hem }, neck: { value: B[2] }, build: { value: [hat === 'bobble' || hat === 'beanie' ? 1 : hat === 'helmet' ? -1 : 0, w.flare, B[1], 1] }, closure: { value: kind }, lapel: { value: w.collar === 'lapel' ? 1 : 0 }, belt: { value: w.belt ? 1 : 0 }, quilt: { value: w.quilt ? 1 : 0 }, hasYoke: { value: w.yoke ? 1 : 0 }, weave: { value: w.pattern === 'check' ? 1 : 0 },
    hair: { value: { short: 0, braid: 1, long: 2, updo: 3, set: 4 }[hair] }, woman: { value: woman ? 1 : 0 }, child: { value: w.kind === 'child' ? 1 : 0 }, beard: { value: w.kind === 'man' && seed % 3 === 0 ? 1 : 0 }, tache: { value: theme === '1900s' && w.kind === 'man' && seed % 3 === 1 ? 1 : 0 }, seed: { value: (seed * 1.7) % 10 }, bare: { value: w.legs.bare ? 1 : 0 },
  };
  const surface = (fragmentShader: string, own: Record<string, { value: unknown }>, more: Partial<ShaderMaterial> = {}) => Object.assign(material(vertex, fragmentShader, { ...shared, grow: { value: 0 }, mirror: { value: 0 }, opacity: { value: 1 }, ...own }), { depthTest: true, depthWrite: true, depthFunc: LessEqualDepth, side: DoubleSide }, more) as ShaderMaterial;
  /**
   * Two passes over the same body in one mesh, so that nothing can be painted between them, not even a figure at the same depth.
   * Figures cover each other in paint order; the depth buffer, emptied here, only sorts the surfaces of one body.
   */
  const passes = (...list: ShaderMaterial[]) => {
    const mesh = new Mesh(body.geometry, list);
    mesh.frustumCulled = false;
    mesh.onBeforeRender = (renderer, _scene, _camera, _geometry, current) => { if (current !== list[0]) return; renderer.state.buffers.depth.setMask(true); renderer.clearDepth(); };
    return mesh;
  };
  const paint = passes(surface(fragment, {}), ...(tokens.stroke.outline ? [surface(inkFragment, { grow: { value: tokens.stroke.outline * 0.8 } }, { side: FrontSide })] : []));
  // a reflection first finds its nearest surface, then paints only that one
  const reflected = { mirror: { value: 1 }, opacity: { value: 0.3 } }, glass = passes(surface(fragment, reflected, { colorWrite: false }), surface(fragment, reflected));
  const shadow = new Mesh(new PlaneGeometry(1, 1), material(planeVertex, shadowFragment, { color: { value: ink }, opacity: { value: 0.2 } }));
  shadow.frustumCulled = false;
  const object = new Group().add(shadow, glass, paint);
  const track = tracker(rink, move, loop), strokeLength = move.kind === 'lap' ? (Math.PI * 2 * move.radius * move.laps) / move.strokes : 330 * Math.sqrt(look.height / 170);

  return {
    object,
    update(phase) {
      const at = track(phase);
      object.visible = at !== null;
      if (!at) return null;
      const size = sizeAt(rink, at.depth), K = skeleton(figure, at, phase, strokeLength, 'painted', w.quilt ? 3 : 0.6), s = size * K.k, cy = Math.cos(at.yaw), sy = Math.sin(at.yaw);
      /** forward, right, up → right on screen, up, away from the viewer */
      const turn = ([f, r, u]: V3): V3 => [(f * cy + r * sy) * s, u * s, (f * sy - r * cy) * s];
      body.update(K, at.yaw, s, phase);
      ([1, -1] as const).forEach((side, i) => [K.arms[side].root, K.arms[side].mid, K.arms[side].end].forEach((p, j) => arms[i * 3 + j].set(...turn([p[0], p[1] - Math.max(0, p[2]) * K.tan, p[2]]))));
      shared.scale.value = s;
      // without a blade the sole is 6 cm lower
      const x = rink.x + at.x, y = rink.y + at.depth * rink.tilt + at.ground, drop = look.shoes ? 6 * s : 0;
      glass.visible = Math.hypot(at.x, at.depth) < rink.radius;
      shared.iceCenter.value = [rink.x - x, rink.y - y];
      object.position.set(x, y - drop, 0);
      shadow.scale.set(50 * s, 50 * s * rink.tilt, 1);
      return y - at.ground;
    },
    setOrder(base, ground) { paint.renderOrder = base; shadow.renderOrder = ground; glass.renderOrder = ground + 0.1; },
  };
}
