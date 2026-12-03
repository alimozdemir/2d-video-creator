/** Draws posed figures in the flat style: hard-edged tones, light from the upper left whichever way the figure faces. */
import { Group, InstancedBufferAttribute, InstancedBufferGeometry, KeepStencilOp, Mesh, NotEqualStencilFunc, PlaneGeometry, ReplaceStencilOp, Vector3, type ShaderMaterial } from 'three';
import type { StyleTokens, Tone } from '../styles/schema.ts';
import { tracker } from './figure-path.ts';
import { pose, type Shape, type V3 } from './figure-pose.ts';
import type { Figure, Rink } from './figure-types.ts';
import { material, planeVertex, roleColor, shadowFragment } from './materials.ts';

const MAX = 52;

const vertex = `
  attribute vec4 ends; attribute vec4 form; attribute vec4 face; uniform float unit;
  varying vec2 vP; varying vec4 vEnds; varying vec4 vForm; varying vec4 vFace;
  void main() {
    float pad = max(form.x, form.y) * (form.z > 1.5 && form.z < 2.5 ? 1.5 : 1.05) + 2.0 * unit;
    vec2 lo = min(ends.xy, ends.zw) - pad, hi = max(ends.xy, ends.zw) + pad;
    vP = mix(lo, hi, position.xy + 0.5); vEnds = ends; vForm = form; vFace = face;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0.0, 1.0);
  }`;

const fragment = `
  uniform vec3 pal[27]; uniform vec3 ink; uniform vec3 glassy; uniform float outline; uniform vec3 pattern; uniform vec3 cheek; uniform vec3 mouth; uniform vec3 button;
  uniform float opacity; uniform float mirror; uniform vec2 iceCenter; uniform vec2 iceRadius; uniform float tall; uniform float tilt; uniform vec3 hatColor; uniform float painted; uniform float slim; uniform float uScale;
  varying vec2 vP; varying vec4 vEnds; varying vec4 vForm; varying vec4 vFace;
  float edge(float d) { return clamp(0.5 - d / max(fwidth(d), 1e-4), 0.0, 1.0); }
  float cone(vec2 p, vec2 a, vec2 b, float ra, float rb) {
    p -= a; b -= a; float h = dot(b, b), k = ra - rb;
    if (h < k * k + 0.01) return min(length(p) - ra, length(p - b) - rb);
    vec2 q = vec2(dot(p, vec2(b.y, -b.x)), dot(p, b)) / h; q.x = abs(q.x);
    vec2 c = vec2(sqrt(h - k * k), k); float s = c.x * q.y - c.y * q.x, m = dot(c, q), n = dot(q, q);
    if (s < 0.0) return sqrt(h * n) - ra;
    if (s > c.x) return sqrt(h * (n + 1.0 - 2.0 * q.y)) - rb;
    return m - ra;
  }
  float spot(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(spot(i), spot(i + vec2(1.0, 0.0)), f.x), mix(spot(i + vec2(0.0, 1.0)), spot(i + vec2(1.0, 1.0)), f.x), f.y); }
  /** Where the brush went: long dabs that stay on the cloth while the figure moves. x runs across the form, y along it, in cm. */
  vec2 cloth = vec2(0.0);
  float dabs(float slot) { return 0.62 * cloud(vec2(cloth.x * 0.55 + slot * 7.0, cloth.y * 0.13 + slot)) + 0.38 * cloud(vec2(cloth.x * 1.1 + 40.0, cloth.y * 0.24 + slot * 3.0)); }
  vec3 brushed(int slot, float away) {
    float a = away + (dabs(float(slot)) - 0.5) * 1.1;
    vec3 c = mix(pal[slot + 1], pal[slot + 2], 0.65 * smoothstep(-0.1, 0.85, away) + 0.35 * edge(0.42 - a));
    c = mix(c, pal[slot], 0.5 * smoothstep(0.25, -0.75, away) + 0.5 * edge(a + 0.62));
    c = mix(c, ink, 0.14 * edge(0.95 - a));
    return mix(c, glassy, 0.16 * edge(0.86 - away));
  }
  vec3 tone(int slot, float away) { if (painted > 0.5) return brushed(slot, away); vec3 c = mix(pal[slot + 1], pal[slot + 2], edge(0.38 - away)); return mix(c, pal[slot], edge(away + 0.66)); }
  const vec2 AWAY = vec2(0.86, -0.51);
  void main() {
    int slot = int(vForm.w + 0.5); float type = vForm.z, d; vec3 col;
    vec2 a = vEnds.xy, b = vEnds.zw; float ra = vForm.x, rb = vForm.y, cy = cos(vFace.x), sy = sin(vFace.x);
    if (type < 0.5 || (type > 2.5 && type < 3.5)) {
      d = cone(vP, a, b, ra, rb);
      vec2 ba = b - a; float t = clamp(dot(vP - a, ba) / max(dot(ba, ba), 0.01), 0.0, 1.0);
      float away = dot((vP - a - ba * t) / mix(ra, rb, t), AWAY);
      // cloth is fuller between the joints
      if (painted > 0.5 && type < 0.5 && slot < 6) d -= 0.1 * ra * sin(3.1416 * t);
      cloth = vec2(away * mix(ra, rb, t), dot(vP - a, ba) / max(length(ba), 0.1) / max(uScale, 0.01));
      col = type > 2.5 ? pal[slot] : tone(slot, away);
      // a band of trim at one end: cuffs and boot tops
      float along = dot(vP - a, ba) / max(length(ba), 0.1);
      if (painted > 0.5 && type < 0.5 && slot < 6) { // creases gather at elbow, wrist, knee and ankle
        float fold = sin(cloth.y * 1.15 + away * 2.2 + 3.0 * cloud(cloth * 0.22)), near = smoothstep(0.55, 1.0, t) + smoothstep(0.35, 0.0, t) * 0.7;
        col = mix(col, pal[slot + 2], 0.55 * near * edge((0.72 - fold) * 1.2)); col = mix(col, pal[slot], 0.35 * near * edge((0.8 + fold) * 1.2) * step(away, 0.2));
      }
      if (type < 0.5 && vFace.y > 0.0) col = mix(col, painted > 0.5 ? mix(pal[slot + 1], pal[slot + 2], 0.8) : pal[18], edge(length(ba) - vFace.y - along));
      if (type < 0.5 && vFace.y < 0.0) { col = mix(col, pal[18], edge(along + vFace.y)); d = max(d, -along - 1.2); }
    } else if (type > 3.5) { // a brim: flat, seen from slightly above
      vec2 e = (vP - a) / vec2(ra, rb); d = (length(e) - 1.0) * rb; col = mix(pal[slot], pal[slot - 1], edge((length(e + vec2(0.2, -0.5)) - 0.8) * rb));
    } else if (type < 1.5) {
      // coat: a turned shape, so seams and buttons go round with the body
      vec2 ba = b - a; float L = max(length(ba), 1.0); vec2 dir = ba / L; vec2 q = vP - a;
      float along = dot(q, dir), across = dot(q, vec2(dir.y, -dir.x)), R = mix(ra, rb, clamp(along / L, 0.0, 1.0)), w = clamp(across / R, -1.0, 1.0);
      float bulge = sqrt(max(0.0, 1.0 - w * w)), up = mirror > 0.5 ? -1.0 : 1.0;
      d = max(max(abs(across) - R, -(along + up * tilt * ra * bulge)), along - L);
      d = min(d, length(vP - b) - rb);
      float depth = -bulge, nf = w * cy + depth * sy, nr = w * sy - depth * cy;
      cloth = vec2((nf > 0.0 ? nr : 3.0 - nr) * R, along) / max(uScale, 0.01);
      col = tone(slot, w * 0.95 + (painted > 0.5 ? 0.3 * (cloud(vec2(cloth.x * 0.5, along * 0.04 + 9.0)) - 0.5) * (1.5 - along / L) : 0.0));
      float low = along + up * tilt * ra * bulge;
      if (nf > 0.0) {
        col = mix(col, pal[slot + 2], edge(abs(nr) * R - 0.7));
        float row = mod(along - 6.0, 12.0) - 6.0;
        if (vFace.y < 0.5 && along > 6.0 && along < L - 4.0 && bulge > 0.3) col = mix(col, button, edge(length(vec2((nr - 0.26) * R, row)) - 1.6));
      } else col = mix(col, pal[slot + 2], edge(max(abs(nr) - 0.5, (abs(along - L * 0.45) - 2.0) * 0.05)));
      if (vFace.y > 1.5) { // quilted jacket with a yoke in the second color
        col = mix(col, mix(pal[15], pal[15] * 0.78, edge(0.4 - w)), edge(L * 0.66 - along));
        col = mix(col, pal[slot + 2], 0.8 * edge(abs(mod(along, 10.5) - 5.2 + 0.8 * w * w) - 0.7));
        col = mix(col, pal[slot + 2], edge(low - 4.0));
      } else if (painted > 0.5 && vFace.y < 0.5) {
        float fold = sin(nr * 9.0 + 2.0 * cloud(vec2(nr * 3.0, 4.0)) + (nf > 0.0 ? 0.0 : 2.0)), hang = smoothstep(L * 0.62, 0.0, along);
        col = mix(col, pal[slot + 2], 0.6 * hang * edge((0.8 - fold) * R * 0.1)); col = mix(col, pal[slot], 0.3 * hang * edge((0.82 + fold) * R * 0.1) * step(w, 0.3));
        col = mix(col, pal[slot + 2], edge(abs(low - 2.2) - 0.35));
      } else col = mix(col, vFace.y > 0.5 ? pal[15] : pal[18], edge(low - 3.6));
    } else {
      // head: a ball with face, hair and hat wrapped around it, seen slightly from above
      vec2 q = (vP - a) / ra; float up = mirror > 0.5 ? -1.0 : 1.0; q.y *= up; q.x /= slim; cloth = q * 9.0;
      float small = painted > 0.5 ? 0.62 : 1.0;
      float hat = vFace.y; const float TC = 0.985, TS = 0.17;
      vec2 s = q / max(1.0, length(q)); float front = sqrt(max(0.0, 1.0 - dot(s, s)));
      float high = s.y * TC + front * TS, depth = s.y * TS - front * TC;
      float nf = s.x * cy + depth * sy, nr = s.x * sy - depth * cy, away = dot(s, AWAY), az = atan(nr, nf);
      // hair leaves the face free: low at the temples, a soft parting on the forehead
      float face = max((abs(az) - (painted > 0.5 ? 1.5 : 1.64)) * 0.7, high - 0.4 - 0.16 * cos(az * 1.6 + 0.7));
      float ball = length(q) - (hat > 1.5 ? 1.0 + 0.05 * clamp(face * 4.0, 0.0, 1.0) * smoothstep(0.0, 0.4, q.y) : 1.0);
      float cap = hat > 1.5 ? 9.0 : max(length(q - vec2(0.0, hat > 0.5 ? 0.1 : 0.2)) - (hat > 0.5 ? 1.1 : 1.07), 0.3 - q.y);
      float band = hat < 0.5 ? cone(q, vec2(-0.9, 0.36), vec2(0.9, 0.36), 0.23, 0.23) : 9.0;
      // the nose turns with the face and sticks out in profile; from behind the head hides it
      vec2 nose = vec2(cy, -0.16 * TC + sy * TS);
      float beak = sy < 0.0 || ball > -0.06 ? length(q - nose) - 0.145 * (painted > 0.5 ? 0.8 : 1.0) : 9.0;
      if (sy > 0.5) beak = 9.0;
      d = min(min(min(ball, cap), band), beak) * ra * slim;
      vec3 skin = painted > 0.5 ? mix(mix(pal[6], pal[7], smoothstep(-0.6, 0.2, away)), pal[8], smoothstep(0.1, 0.8, away + 0.3 * (dabs(1.0) - 0.5))) : mix(pal[7], pal[8], edge(0.5 - away));
      col = mix(tone(9, away), skin, edge(face));
      if (nf > 0.1) {
        float blush = length(vec2((abs(az) - 0.72) * 0.8, high + 0.3));
        col = mix(col, cheek, (painted > 0.5 ? 0.3 * smoothstep(0.34, 0.05, blush) : 0.4 * edge(blush - 0.17)) * step(face, 0.0));
        if (painted > 0.5) { // eye sockets, brows and the shadow under the nose
          col = mix(col, pal[8], 0.5 * smoothstep(0.3, 0.08, length(vec2((abs(az) - 0.38) * 0.8, high - 0.08))) * step(face, 0.0));
          col = mix(col, pal[11], 0.8 * edge(max(abs(high - 0.22 + 0.25 * (abs(az) - 0.4) * (abs(az) - 0.4)) - 0.035, abs(abs(az) - 0.42) - 0.2)) * step(0.2, front));
          col = mix(col, pal[8], 0.7 * edge(max(abs(high + 0.34) - 0.04, abs(az) - 0.16)) * step(0.2, front));
        }
        col = mix(col, ink, edge(length(vec2((abs(az) - 0.36) * 0.95, (high + 0.02) * (painted > 0.5 ? 1.35 : 0.95))) - 0.1 * (painted > 0.5 ? 0.85 : 1.0)) * step(0.42, front));
        col = mix(col, mouth, edge(max(abs(high + 0.5 - 0.9 * az * az) - 0.034, abs(az) - 0.22 * small * 1.2)) * step(0.15, front));
      }
      if (beak < 0.1) col = mix(col, mix(skin, cheek, 0.55), edge(beak));
      if (cap < 0.02) {
        float dim = 0.25 * edge(0.38 - away), zig = abs(fract(az * 2.2281 + 0.5) - 0.5) * 2.0;
        vec3 h = mix(hatColor, ink, dim);
        float rib = q.x * 9.0 / max(0.35, 1.5 - q.y);
        if (painted > 0.5 && hat < 1.5) h = mix(mix(h, ink, mix(0.17, 0.22 * edge(0.3 - abs(sin(rib))), 1.0 - smoothstep(0.25, 0.7, fwidth(rib)))), pal[18], 0.16 * smoothstep(-0.2, -0.8, away));
        else if (hat < 0.5) h = mix(h, mix(pattern, ink, dim), edge(max(q.y - 0.66 - (1.0 - zig) * 0.26, 0.66 - q.y)));
        else h = mix(h, mix(pattern, ink, dim), edge(abs(nr) - 0.1) * step(0.5, q.y));
        col = mix(col, h, edge(cap));
      }
      if (band < 0.1) { vec3 knit = mix(pal[18], pal[19], edge(0.45 - q.x)); col = mix(col, mix(knit, pal[20], edge(abs(fract(q.x * 4.0) - 0.5) * 0.25 - 0.025) * step(abs(q.y - 0.36), 0.12)), edge(band)); }
    }
    if (outline > 0.0 && mirror < 0.5 && ra > 1.5) col = mix(ink, col, edge(d + outline));
    float k = edge(d) * opacity;
    if (mirror > 0.5) { vec2 e = (vP - iceCenter) / iceRadius; k *= step(dot(e, e), 1.0) * (1.0 - smoothstep(tall * 0.1, tall, -vP.y)); if (k < 0.004) discard; }
    else if (k < 0.004) discard;
    gl_FragColor = vec4(col * k, k);
  }`;

export interface FigureView { object: Group; /** Draws the figure; returns its depth key (the y it stands on) or null when hidden. */ update(phase: number): number | null; setOrder(base: number, ground: number): void }

function shapeMesh(uniforms: ShaderMaterial['uniforms']) {
  const plane = new PlaneGeometry(1, 1), geometry = new InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  const attributes = ['ends', 'form', 'face'].map((name) => { const a = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4); geometry.setAttribute(name, a); return a; });
  const mesh = new Mesh(geometry, material(vertex, fragment, uniforms));
  mesh.frustumCulled = false;
  return { mesh, geometry, attributes };
}

export function createFigure(figure: Figure, rink: Rink, tokens: StyleTokens, loop: number, index: number): FigureView {
  const { look, move } = figure, m = tokens.material, vec = (hex: string) => { const n = parseInt(hex.slice(1), 16); return new Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
  const tones = (t: Tone) => [vec(t.light), vec(t.base), vec(t.shade)], accent = vec(tokens.accents[look.accent]), real = tokens.people === 'painted', ink = roleColor(tokens, 'color.ink');
  const dark = accent.clone().lerp(ink, tokens.shading.opacity.shadow);
  const pal = [...tones(tokens.coats[look.coat]), ...tones(m.clothBottom), ...tones(m.skin), ...tones(m[look.hairTone]), ...tones(look.darkSkates ? m.iron : m.skate), accent, accent, dark, vec(m.ceramic.base), vec(m.paper.shade), vec(m.ceramic.shade), vec(m.granite.light), vec(m.granite.light), vec(m.granite.base), ...(tokens.theme === '1990s' ? [accent, accent, dark] : tones(index % 2 ? m.woodDark : tokens.theme === '1950s' ? m.granite : m.iron))];
  const trousers = tokens.theme === '1900s' || tokens.theme === '1950s' ? (look.hair === 'short' ? m.granite : m.iron) : null;
  if (trousers) pal.splice(3, 3, ...tones(trousers));
  // the same quiet glaze as on painted coats
  if (real) for (const c of pal.slice(0, 3)) c.lerp(vec(m.granite.base), tokens.shading.opacity.faint);
  const shared = { pal: { value: pal }, painted: { value: real ? 1 : 0 }, slim: { value: real ? (look.height < 135 ? 0.86 : 0.8) : 1 }, uScale: { value: look.height / 170 }, glassy: { value: vec(tokens.color.glass) }, ink: { value: ink }, outline: { value: tokens.stroke.outline }, pattern: { value: tokens.theme === '1990s' ? accent : vec(m.ceramic.light) }, cheek: { value: vec(m.fabricA.light) }, mouth: { value: vec(m.fabricA.shade) }, button: { value: vec(m.metal.light) }, hatColor: { value: accent }, tilt: { value: rink.tilt }, unit: { value: 1 }, tall: { value: look.height * 0.85 }, iceCenter: { value: [0, 0] }, iceRadius: { value: [rink.radius - 4, (rink.radius - 4) * rink.tilt] } };
  const body = shapeMesh({ ...shared, opacity: { value: 1 }, mirror: { value: 0 } });
  const glass = shapeMesh({ ...shared, opacity: { value: 0.3 }, mirror: { value: 1 } });
  // each pixel of a reflection is drawn once, so overlapping parts do not add up
  Object.assign(glass.mesh.material, { stencilWrite: true, stencilRef: 1 + (index % 254), stencilFunc: NotEqualStencilFunc, stencilZPass: ReplaceStencilOp, stencilFail: KeepStencilOp });
  const shadow = new Mesh(new PlaneGeometry(1, 1), material(planeVertex, shadowFragment, { color: { value: ink }, opacity: { value: 0.2 } }));
  shadow.frustumCulled = false;
  const object = new Group().add(shadow, glass.mesh, body.mesh);
  const track = tracker(rink, move, loop);
  const strokeLength = move.kind === 'lap' ? (Math.PI * 2 * move.radius * move.laps) / move.strokes : 330 * Math.sqrt(look.height / 170);

  return {
    object,
    update(phase) {
      const at = track(phase);
      object.visible = at !== null;
      if (!at) return null;
      const size = sizeAt(rink, at.depth), c = Math.cos(at.yaw), s = Math.sin(at.yaw), shapes = pose(figure, at, phase, strokeLength, tokens.theme, tokens.people);
      /** forward, right, up → right on screen, away from the viewer, up */
      const turn = ([f, r, u]: V3): V3 => [f * c + r * s, f * s - r * c, u];
      const placed = shapes.map((q: Shape) => { const a = turn(q.a), b = turn(q.b), [, depth, up] = q.anchor ? turn(q.anchor) : [0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; return { q, a, b, key: depth - 0.39 * up - q.bias }; }).sort((p, q) => q.key - p.key);
      const write = (target: typeof body, list: typeof placed, up: 1 | -1) => {
        list.forEach(({ q, a, b }, i) => {
          target.attributes[0].setXYZW(i, a[0] * size, (a[1] * rink.tilt + up * a[2]) * size, b[0] * size, (b[1] * rink.tilt + up * b[2]) * size);
          target.attributes[1].setXYZW(i, q.ra * size, q.rb * size, q.type, q.color);
          target.attributes[2].setXYZW(i, at.yaw - q.yaw, q.extra, 0, 0);
        });
        for (const attribute of target.attributes) attribute.needsUpdate = true;
        target.geometry.instanceCount = list.length;
      };
      if (shapes.length > MAX) throw new Error('A figure has too many shapes');
      write(body, placed, 1);
      const x = rink.x + at.x, y = rink.y + at.depth * rink.tilt + at.ground;
      glass.mesh.visible = Math.hypot(at.x, at.depth) < rink.radius;
      if (glass.mesh.visible) { write(glass, [...placed].reverse(), -1); glass.mesh.material.uniforms.iceCenter.value = [rink.x - x, rink.y - y]; }
      object.position.set(x, y, 0);
      shadow.scale.set(50 * size * (look.height / 170), 50 * size * rink.tilt * (look.height / 170), 1);
      return y - at.ground;
    },
    setOrder(base, ground) { body.mesh.renderOrder = base; shadow.renderOrder = ground; glass.mesh.renderOrder = ground + 0.1; },
  };
}

/** A little perspective: people at the front of the rink are larger than at the back. */
export const sizeAt = (rink: Rink, depth: number) => 1 - (depth / rink.radius) * 0.1;
