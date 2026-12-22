/**
 * Effects made for paintings. Positions arrive in painting pixels and are turned into world units by `to`,
 * which flips y (the engine counts y up from the bottom of the frame).
 */
import { CanvasTexture, Group, LinearFilter, Mesh, PlaneGeometry, Vector3 } from 'three';
import { between, rng } from '../../assets/kit.ts';
import { material, planeVertex } from '../materials.ts';
import { dither, quads, tileNoise, type FxInstance } from '../../fx/shared.ts';
import { roundedPolygon } from './cut.ts';
import type { Hex, PlateFx, Point } from './types.ts';

type Of<T extends PlateFx['type']> = Extract<PlateFx, { type: T }>;
type To = (p: Point) => [number, number];

export const hexColor = (hex: Hex) => { const n = parseInt(hex.slice(1), 16); return new Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

/** Halos over painted bulbs, each breathing on its own: a warm string of lights, never a blinking one. */
export function bulbs(fx: Of<'bulbs'>, to: To): FxInstance {
  const r = rng(fx.seed);
  const uniforms = { phase: { value: 0 }, color: { value: hexColor(fx.color ?? '#ffcf7a') }, opacity: { value: fx.opacity ?? 0.5 }, amount: { value: fx.amount } };
  // a: x, y, radius, offset — b: cycles, size jitter
  const mesh = quads(fx.points.length, (i) => { const [x, y] = to(fx.points[i]); return [[x, y, fx.radius * between(r, 0.85, 1.15), r()], [fx.cycles + Math.floor(r() * fx.cycles), 0, 0, 0]]; }, material(`
    attribute vec4 a; attribute vec4 b; uniform float phase; uniform float amount; varying vec2 vUv; varying float vA;
    void main() {
      vUv = uv * 2.0 - 1.0;
      vA = 1.0 - amount + amount * (0.5 + 0.5 * sin(6.2832 * (b.x * phase + a.w)));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(a.xy + position.xy * 2.0 * a.z * 3.0, 0.0, 1.0);
    }`, `
    uniform vec3 color; uniform float opacity; varying vec2 vUv; varying float vA; ${dither}
    void main() {
      float d = length(vUv) * 3.0;
      float k = (exp(-d * d * 1.6) * 0.8 + exp(-d * 1.4) * 0.35) * smoothstep(1.0, 0.8, length(vUv)) * vA * opacity;
      gl_FragColor = vec4(max(vec3(0.0), color * k + dither()), 1.0);
    }`, uniforms, 'screen'));
  return { object: mesh, update: (phase) => { uniforms.phase.value = phase; } };
}

/** A cone of lamplight in slightly dusty air, with motes drifting through it on closed paths. */
export function beam(fx: Of<'beam'>, to: To): FxInstance {
  const [ax, ay] = to(fx.from), [bx, by] = to(fx.to), len = Math.hypot(bx - ax, by - ay), angle = Math.atan2(by - ay, bx - ax);
  const [w0, w1] = fx.width, wide = Math.max(w0, w1);
  const uniforms = { phase: { value: 0 }, color: { value: hexColor(fx.color ?? '#ffd9a0') }, opacity: { value: fx.opacity ?? 0.2 }, widths: { value: [w0 / wide, w1 / wide] }, size: { value: [len, wide] } };
  const haze = new Mesh(new PlaneGeometry(len, wide), material(planeVertex, `
    uniform float phase; uniform vec3 color; uniform float opacity; uniform vec2 widths; uniform vec2 size; varying vec2 vUv; ${tileNoise} ${dither}
    void main() {
      float s = vUv.x, half_ = mix(widths.x, widths.y, s) * 0.5, lat = abs(vUv.y - 0.5) / half_;
      float k = smoothstep(1.0, 0.15, lat) * smoothstep(0.0, 0.1, s) * pow(1.0 - s, 1.4);
      // the air is not even: faint streaks along the beam drift slowly down it
      float n = tileNoise(vec2((vUv.y - 0.5) / half_ * 3.0 + 8.0, s * 3.0 - phase * 2.0), vec2(16.0, 3.0));
      k *= (0.75 + 0.25 * n) * opacity;
      gl_FragColor = vec4(max(vec3(0.0), color * k + dither()), 1.0);
    }`, uniforms, 'screen'));
  haze.position.set((ax + bx) / 2, (ay + by) / 2, 0);
  haze.rotation.z = angle;

  const r = rng(fx.seed);
  const moteUniforms = { ...uniforms, opacity: { value: Math.min(1, (fx.opacity ?? 0.2) * 3.5) } };
  // a: along 0..1, across -1..1, offset, radius — b: path size, cycles x, cycles y, twinkles
  const motes = quads(fx.motes, () => [[between(r, 0.08, 0.85), between(r, -0.9, 0.9), r() * 6.28, between(r, 0.5, 1.1)], [between(r, 4, 14), 1 + Math.floor(r() * 2), 1 + Math.floor(r() * 3), 2 + Math.floor(r() * 6)]], material(`
    attribute vec4 a; attribute vec4 b; uniform float phase; uniform vec2 widths; uniform vec2 size; varying vec2 vUv; varying float vA;
    void main() {
      float t = phase * 6.2832;
      float half_ = mix(widths.x, widths.y, a.x) * 0.5 * size.y;
      vec2 c = vec2((a.x - 0.5) * size.x, a.y * half_) + b.x * vec2(sin(t * b.y + a.z), 0.7 * cos(t * b.z + a.z * 1.7));
      float s = c.x / size.x + 0.5, lat = abs(c.y) / (mix(widths.x, widths.y, s) * 0.5 * size.y);
      vUv = uv * 2.0 - 1.0;
      vA = (0.3 + 0.7 * pow(0.5 + 0.5 * sin(t * b.w + a.z * 3.0), 2.0)) * smoothstep(1.0, 0.5, lat) * smoothstep(0.0, 0.1, s) * (1.0 - s);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(c + position.xy * 2.0 * a.w, 0.0, 1.0);
    }`, `
    uniform vec3 color; uniform float opacity; varying vec2 vUv; varying float vA;
    void main() { float k = (1.0 - smoothstep(0.2, 1.0, length(vUv))) * vA * opacity; gl_FragColor = vec4(color * k, k); }`, moteUniforms));
  motes.position.copy(haze.position);
  motes.rotation.z = angle;
  const object = new Group();
  object.add(haze, motes);
  return { object, update: (phase) => { uniforms.phase.value = phase; moteUniforms.phase.value = phase; } };
}

/**
 * Frost on a pane, painted once: a soft rime that thickens toward the frame and the corners, and feathery crystals growing in from it.
 * It does not move; frost grows over hours, not seconds.
 */
export function frost(fx: Of<'frost'>, to: To, scale: number): FxInstance {
  const xs = fx.hole.map((p) => p[0]), ys = fx.hole.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const ctx = canvas.getContext('2d')!, sdf = roundedPolygon(fx.hole, fx.radius ?? 0), r = rng(fx.seed), depth = fx.depth;
  const color = fx.color ?? '#e6eaf8';

  // the rime: per pixel, from the distance to the frame, broken up by noise
  const img = ctx.createImageData(canvas.width, canvas.height), c = hexColor(color);
  const lump = (x: number, y: number) => Math.sin(x * 0.11 + Math.sin(y * 0.07) * 2) * Math.sin(y * 0.13 + Math.sin(x * 0.05) * 2);
  for (let j = 0; j < canvas.height; j++) for (let i = 0; i < canvas.width; i++) {
    const x = x0 + i / scale, y = y0 + j / scale, d = -sdf(x, y);
    const corner = Math.min(1, Math.max(0, 1 - Math.min(x - x0, x0 + w - x) / (w * 0.25)) * Math.max(0, 1 - Math.min(y - y0, y0 + h - y) / (h * 0.3)) * 2.2);
    const reach = depth * (0.55 + 0.45 * lump(x, y) + corner);
    const k = d < 0 ? 0 : Math.max(0, 1 - d / reach) ** 1.8 * 0.55;
    const p = (j * canvas.width + i) * 4;
    img.data[p] = c.x * 255; img.data[p + 1] = c.y * 255; img.data[p + 2] = c.z * 255; img.data[p + 3] = k * 255;
  }
  ctx.putImageData(img, 0, 0);

  // crystals: ferns that grow inward from the frame, branching as they go
  ctx.scale(scale, scale);
  ctx.translate(-x0, -y0);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  const inward = (x: number, y: number): [number, number] => { const e = 0.5, gx = sdf(x + e, y) - sdf(x - e, y), gy = sdf(x, y + e) - sdf(x, y - e), l = Math.hypot(gx, gy) || 1; return [-gx / l, -gy / l]; };
  const fern = (x: number, y: number, dir: number, len: number, width: number, level: number) => {
    let px = x, py = y, a = dir;
    const steps = Math.ceil(len / 2);
    for (let s = 0; s < steps; s++) {
      a += between(r, -0.18, 0.18);
      const nx = px + Math.cos(a) * 2, ny = py + Math.sin(a) * 2;
      if (sdf(nx, ny) > 0) return;
      ctx.globalAlpha = 0.65 * (1 - s / steps) + 0.15;
      ctx.lineWidth = width * (1 - (0.6 * s) / steps);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      if (level < 2 && s % 2 === 1) for (const side of [-1, 1]) if (r() < 0.8) fern(nx, ny, a + side * between(r, 0.8, 1.2), len * between(r, 0.2, 0.38) * (1 - s / steps), width * 0.7, level + 1);
      px = nx; py = ny;
    }
  };
  const perimeter = fx.hole.reduce((s, p, i) => s + Math.hypot(fx.hole[(i + 1) % fx.hole.length][0] - p[0], fx.hole[(i + 1) % fx.hole.length][1] - p[1]), 0);
  // seeds sit on the frame, walked along its edges; more of them low down and in the corners, where cold air settles
  const n = fx.hole.length;
  for (let i = 0; i < perimeter / 4; i++) {
    const k = Math.floor(r() * n), [ax, ay] = fx.hole[k], [bx, by] = fx.hole[(k + 1) % n], u = r();
    let x = ax + (bx - ax) * u, y = ay + (by - ay) * u;
    const [ix, iy] = inward(x, y);
    // step in until just inside the rounded edge
    for (let step = 0; step < 60 && sdf(x, y) > -1; step++) { x += ix; y += iy; }
    const low = (y - y0) / h, corner = Math.max(Math.abs(x - x0 - w / 2) / (w / 2), Math.abs(y - y0 - h / 2) / (h / 2)) ** 4;
    if (r() > 0.3 + 0.4 * low + 0.5 * corner) continue;
    fern(x, y, Math.atan2(iy, ix) + between(r, -0.7, 0.7), depth * between(r, 0.35, 0.9) * (0.6 + 0.7 * corner), between(r, 0.5, 0.9), 0);
  }
  ctx.globalAlpha = 1;
  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  const uniforms = { map: { value: texture }, opacity: { value: fx.opacity ?? 0.85 } };
  const mesh = new Mesh(new PlaneGeometry(w, h), material(planeVertex, `
    uniform sampler2D map; uniform float opacity; varying vec2 vUv;
    void main() { vec4 c = texture2D(map, vUv); gl_FragColor = vec4(c.rgb * c.a, c.a) * opacity; }`, uniforms));
  const [cx, cy] = to([x0 + w / 2, y0 + h / 2]);
  mesh.position.set(cx, cy, 0);
  return { object: mesh, update: () => {} };
}

/** Snow outside a moving carriage: falling, swept sideways, nearer flakes bigger, faster and drawn out along their way. */
export function drift(fx: Of<'drift'>, to: To, loopSeconds: number): FxInstance {
  const r = rng(fx.seed), [small, large] = fx.radius, { rect } = fx;
  const [left, top] = to([rect.x, rect.y]);
  const uniforms = { phase: { value: 0 }, color: { value: hexColor(fx.color ?? '#f2f2fb') }, opacity: { value: fx.opacity ?? 0.9 }, area: { value: [rect.width, rect.height] }, origin: { value: [left, top] }, loop: { value: loopSeconds } };
  // a: x, y, radius, opacity — b: falls per loop, crossings per loop, swings per loop, swing offset
  const mesh = quads(fx.count, () => {
    const near = r() ** 2.2;
    return [[r(), r(), small + near * (large - small), between(r, 0.45, 1)], [fx.fall + Math.floor(near * fx.fall * 1.2 + r() * 2), Math.sign(fx.drift) * (Math.abs(fx.drift) + Math.floor(near * Math.abs(fx.drift) * 1.6)), 2 + Math.floor(r() * 5), r()]];
  }, material(`
    attribute vec4 a; attribute vec4 b; uniform float phase; uniform vec2 area; uniform vec2 origin; uniform float loop; varying vec2 vUv; varying float vA;
    void main() {
      float x = fract(a.x + b.y * phase) * area.x, y = -fract(a.y + b.x * phase) * area.y + 3.0 * sin(6.2832 * (b.z * phase + b.w));
      // the flake is stretched along its way, about as far as it moves in a 60th of a second
      vec2 v = vec2(b.y * area.x, -b.x * area.y) / loop, d = normalize(v);
      float stretch = max(1.0, length(v) / 60.0 / a.z);
      vec2 p = position.xy * 2.0 * a.z;
      p = d * p.x * stretch + vec2(-d.y, d.x) * p.y;
      vUv = uv * 2.0 - 1.0; vA = a.w;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(origin + vec2(x, y) + p, 0.0, 1.0);
    }`, `
    uniform vec3 color; uniform float opacity; varying vec2 vUv; varying float vA;
    void main() { float k = (1.0 - smoothstep(0.4, 1.0, length(vUv))) * vA * opacity; gl_FragColor = vec4(color * k, k); }`, uniforms));
  return { object: mesh, update: (phase) => { uniforms.phase.value = phase; } };
}

/**
 * The `curl` look of vapor: noise carried upward, bent by slower noise, so filaments form, curl and thin out as real steam does.
 * Every noise rises a whole number of its own periods per loop, and the periods are as long as the loop, so nothing repeats inside it.
 */
const curlFragment = `
    uniform float phase; uniform float cycles; uniform float seed; uniform vec3 color; uniform float opacity; uniform vec3 bend; varying vec2 vUv;
    ${tileNoise}
    float rising(vec2 p, float speed) { return tileNoise(vec2(p.x + 32.0, p.y - phase * cycles * speed), vec2(64.0, cycles * speed)); }
    void main() {
      float y = vUv.y, x = (vUv.x - bend.z - bend.x * y * y) / bend.y - 0.5, s = floor(seed * 29.0);
      // the whole column leans this way and that, more toward its top
      x += (rising(vec2(s + 3.5, y * 1.1), 1.0) - 0.5) * 0.55 * smoothstep(0.0, 0.8, y);
      float w = 0.07 + 0.2 * pow(y, 0.8), u = x / w;
      // two strands, each led by its own noise: they wander, near and apart, wider as they rise, but have no beat
      float grow = smoothstep(0.0, 0.5, y);
      float lead = (rising(vec2(s + 21.5, y * 2.3), 2.0) - 0.5) * 3.6 + (rising(vec2(s + 25.5, y * 5.2), 4.0) - 0.5) * 1.9;
      float other = (rising(vec2(s + 27.5, y * 2.1 + 0.4), 2.0) - 0.5) * 4.2 + (rising(vec2(s + 30.5, y * 4.7), 4.0) - 0.5) * 2.0;
      float thick = mix(0.55, 0.42, grow), d1 = (u - lead * grow) / thick, d2 = (u - other * grow - 0.15) / (thick * 0.8);
      // one side of a strand is crisp, the other trails off, as a sheet of steam seen on edge
      float strand = exp(-d1 * d1 * (d1 > 0.0 ? 2.6 : 0.7)), second = exp(-d2 * d2 * (d2 < 0.0 ? 2.6 : 0.8));
      // thin filaments between them, where noise crosses its middle, bent by slower noise
      vec2 turn = vec2(rising(vec2(u * 0.7 + s, y * 2.6), 2.0), rising(vec2(u * 0.7 + s + 9.0, y * 2.6 + 0.5), 2.0)) - 0.5;
      float a = rising(vec2(u * 0.8 + s * 0.5, y * 2.6) + turn * vec2(2.0, 1.4) * grow, 2.0), line = pow(1.0 - abs(2.0 * a - 1.0), 4.0);
      float body = exp(-u * u * 0.8), puff = 0.6 + 0.4 * smoothstep(0.25, 0.7, rising(vec2(s + 14.5, y * 1.6), 2.0));
      float gap = smoothstep(0.2, 0.65, rising(vec2(s + 17.5, y * 2.4), 2.0));
      float k = puff * (0.62 * strand + 0.42 * second * gap) + body * (0.1 + 0.3 * line * grow);
      k *= smoothstep(0.0, 0.08, y) * pow(1.0 - y, 1.25) * smoothstep(0.5, 0.36, abs(x));
      k = clamp(k * opacity, 0.0, 1.0);
      gl_FragColor = vec4(color * k, k);
    }`;

/** Rain landing on wet ground. Each spot is hit a whole number of times per loop, for a third of a second, out of step with the rest. */
export function splashes(fx: Of<'splashes'>, to: To, loopSeconds: number): FxInstance {
  const r = rng(fx.seed), xs = fx.area.map((p) => p[0]), ys = fx.area.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), ground = roundedPolygon(fx.area, 0);
  const uniforms = { phase: { value: 0 }, color: { value: hexColor(fx.color ?? '#cfdcf2') }, opacity: { value: fx.opacity ?? 0.6 }, loop: { value: loopSeconds } };
  // a: x, y, half-width, offset — b: hits per loop, brightness, which way the beads fly, seconds it lasts
  const mesh = quads(fx.count, () => {
    let px = x0, py = y0;
    // evenly over the ground as the eye sees it: farther rows are packed closer
    for (let i = 0; i < 200; i++) { px = between(r, x0, x1); py = y0 + (y1 - y0) * r() ** 1.3; if (ground(px, py) < 0) break; }
    const near = (py - y0) / (y1 - y0), [x, y] = to([px, py]);
    return [[x, y, (fx.size[0] + (fx.size[1] - fx.size[0]) * near) * between(r, 0.7, 1.2), r()], [Math.max(1, Math.round(fx.cycles * between(r, 0.7, 1.3))), between(r, 0.45, 1), between(r, -1, 1), between(r, 0.28, 0.42)]];
  }, material(`
    attribute vec4 a; attribute vec4 b; uniform float phase; uniform float loop; varying vec2 vUv; varying float vLife; varying vec2 vB;
    void main() {
      vUv = uv * 2.0 - 1.0; vB = b.yz;
      vLife = fract(b.x * phase + a.w) * loop / b.x / b.w;
      // a spot at rest has no size
      vec2 p = position.xy * 2.0 * a.z * (vLife < 1.0 ? 1.0 : 0.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(a.xy + p, 0.0, 1.0);
    }`, `
    uniform vec3 color; uniform float opacity; varying vec2 vUv; varying float vLife; varying vec2 vB;
    void main() {
      float t = clamp(vLife, 0.0, 1.0);
      // the ring lies on the ground, seen at a slant
      float d = length(vUv * vec2(1.0, 2.9)), radius = 0.12 + 0.8 * sqrt(t);
      float k = (1.0 - smoothstep(0.0, 0.13, abs(d - radius))) * (1.0 - t) * 0.75;
      // three beads thrown up, falling back
      for (int i = 0; i < 3; i++) {
        float side = (float(i) - 1.0) * 0.5 + vB.y * 0.22, high = 1.0 - 0.3 * abs(float(i) - 1.0 - vB.y);
        vec2 bead = vec2(side * t * 1.1, high * (3.4 * t - 3.6 * t * t));
        k = max(k, (1.0 - smoothstep(0.03, 0.12, length(vUv - bead))) * step(0.0, bead.y) * smoothstep(1.0, 0.75, t));
      }
      k *= vB.x * opacity;
      gl_FragColor = vec4(color * k, k);
    }`, uniforms));
  return { object: mesh, update: (phase) => { uniforms.phase.value = phase; } };
}

/**
 * Steam over a hot drink: a few soft wisps that leave the surface narrow and straight and curl wider as they rise,
 * with puffs of denser vapor drifting up them. `at` is the middle of the surface it rises from.
 * Wisps sway and puffs rise whole periods per loop, so the loop closes.
 */
export function vapor(fx: Of<'vapor'>, to: To, gust?: (phase: number) => number): FxInstance {
  const [x, y] = to(fx.at);
  // a lean widens the plane toward where the top is blown, as far as a gust ever blows it; the column bends along y²,
  // so it leaves the surface straight
  const lean = fx.lean ?? 0, blown = lean + (fx.gust?.lean ?? 0);
  const lo = Math.min(0, lean, blown), hi = Math.max(0, lean, blown), wide = fx.width + hi - lo;
  const bendAt = (l: number) => [l / wide, fx.width / wide, -lo / wide];
  const uniforms = { phase: { value: 0 }, cycles: { value: fx.cycles }, seed: { value: (fx.seed * 0.618) % 1 }, color: { value: hexColor(fx.color ?? '#fff4e8') }, opacity: { value: fx.opacity ?? 0.6 }, bend: { value: bendAt(lean) } };
  const mesh = new Mesh(new PlaneGeometry(wide, fx.height), material(planeVertex, fx.look === 'curl' ? curlFragment : `
    uniform float phase; uniform float cycles; uniform float seed; uniform vec3 color; uniform float opacity; uniform vec3 bend; varying vec2 vUv;
    ${tileNoise}
    void main() {
      // back to the column's own x (0..1 across its width), unbent
      vec2 c0 = vec2((vUv.x - bend.z - bend.x * vUv.y * vUv.y) / bend.y, vUv.y);
      float y = c0.y, t = phase * cycles, k = 0.0;
      for (int i = 0; i < 3; i++) {
        float off = float(i) * 0.37 + seed, amp = 0.05 + 0.3 * y;
        // each wisp sways along its height, the sway travelling up it
        float c = 0.5 + (float(i) - 1.0) * 0.03 + amp * sin(6.2832 * (y * 1.6 - t + off)) + 0.45 * amp * sin(6.2832 * (y * 3.1 - 2.0 * t + off * 2.0));
        float w = 0.05 + 0.12 * y;
        k += exp(-pow((c0.x - c) / w, 2.0)) * (0.55 + 0.45 * sin(6.2832 * (t + off)));
      }
      // puffs: noise that rises two whole periods per sway
      float n = tileNoise(vec2(c0.x * 3.0, y * 2.0 - t * 2.0 + seed), vec2(6.0, 2.0));
      k *= mix(0.2, 1.0, smoothstep(0.3, 0.75, n));
      k *= smoothstep(0.0, 0.06, y) * pow(1.0 - y, 1.1) * smoothstep(0.0, 0.15, c0.x) * smoothstep(1.0, 0.85, c0.x);
      k = clamp(k * opacity, 0.0, 1.0);
      gl_FragColor = vec4(color * k, k);
    }`, uniforms, 'screen'));
  mesh.position.set(x + (lo + hi) / 2, y + fx.height / 2, 0);
  return {
    object: mesh,
    update: (phase) => {
      uniforms.phase.value = phase;
      if (gust && fx.gust) uniforms.bend.value = bendAt(lean + fx.gust.lean * gust(phase));
    },
  };
}
