/**
 * The forest on the slopes, tree by tree. Nothing is stored: every tree is a card whose place, size and kind come from the number of its square on
 * the map, worked out on the graphics card, and whose foot stands on the height map. Far away the trees sink into the shading of the slope.
 */
import { BufferGeometry, InstancedBufferGeometry, Mesh, type IUniform, type ShaderMaterial } from 'three';
import type { Atlas, Drawing } from '../../outside/atlas.ts';
import { PAGE } from '../../outside/atlas.ts';
import { air, bent, f, noise } from '../shaders.ts';
import { FLOOR } from '../world.ts';
import { readRelief, woods, type Relief } from './relief.ts';

/** One tree at most in a square this wide, m; squares along the line in a block, across it, and how far out blocks reach along it. */
const CELL = 7.5, LONG = 32, DEEP = 264, REACH = 2640;
const START = FLOOR - 26;

const vertex = `
  ${bent} uniform float blockX; uniform float side; uniform float lineX; uniform mat4 viewProjection; uniform vec3 moon; uniform vec4 pages[16]; uniform vec4 sizes[16]; uniform sampler2D about; uniform float aboutFrom;
  varying vec2 q; varying vec4 rect; varying float page; varying vec3 rel; varying vec3 lit; varying float up; ${noise} ${readRelief} ${woods}
  vec4 character(float X, int y) { float u = (X - aboutFrom) / 64.0; int i = int(u); return mix(texelFetch(about, ivec2(i, y), 0), texelFetch(about, ivec2(i + 1, y), 0), u - float(i)); }
  void main() {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0); ivec2 cell = ivec2(gl_InstanceID % ${LONG}, gl_InstanceID / ${LONG}); vec2 id = vec2(floor((lineX + blockX) / ${f(CELL)} + 0.5) + float(cell.x), float(cell.y) + (side > 0.0 ? 0.0 : 5000.0)); float dx = blockX + (float(cell.x) + 0.12 + 0.76 * h21(id)) * ${f(CELL)}, Y = side * (${f(START)} + (float(cell.y) + 0.12 + 0.76 * h21(id + 0.5e4)) * ${f(CELL)});
    vec4 a = row(dx, 0); vec2 at = onMap(a, Y); float z = length(at), r = h21(id + 1.1e4); float fade = 1.0 - smoothstep(${f(REACH - 900)} + 500.0 * r, ${f(REACH - 480)} + 500.0 * r, z); if (fade <= 0.0) return;
    vec4 land = landAt(vec2(dx, Y), 0.0); vec2 P = vec2(lineX + dx, Y); vec4 who = character(P.x, 0), kinds = character(P.x, 1); float steep = length(land.yz), wood = woodAt(P, land.x, steep, land.w, who.x); if (h21(id + 1.7e4) > wood * 1.02 - 0.03) return;
    float k = h21(id + 2.3e4); k *= mix(1.0, kinds.z, 0.75); float pick = k < kinds.x ? 0.0 : k < kinds.y ? 4.0 : k < kinds.z ? 8.0 : 12.0; int n = int(pick + floor(h21(id + 2.9e4) * 3.999));
    // near the edge of life they stay small
    float high = who.z * (0.66 + 0.50 * h21(id + 3.7e4)) * mix(0.42, 1.0, smoothstep(0.1, 0.8, wood)) * fade, wide = high * sizes[n].x * 0.92; vec2 flatTo = at / max(z, 1.0); vec2 p = position.xy + 0.5;
    rel = vec3(at, land.x - 0.4 - mine.y) + vec3(flatTo.y, -flatTo.x, 0.0) * (p.x - 0.5) * wide + vec3(0.0, 0.0, p.y * high); up = p.y; q = vec2(h21(id + 4.3e4) < 0.5 ? p.x : 1.0 - p.x, 1.0 - p.y); rect = pages[n]; page = sizes[n].y;
    float seen = moonSeen(vec2(dx, Y), land.x + high * 0.6, moon, a.z, 12, r), round = dot(normalize(vec3(flatTo.y, -flatTo.x, 0.0) * (p.x - 0.5) * 2.0 - vec3(flatTo, 0.0) * 0.8 + vec3(0.0, 0.0, 0.5)), moon); lit = vec3(seen, round, 0.86 + 0.22 * r); gl_Position = viewProjection * vec4(rel, 1.0);
  }`;
const fragment = `
  precision highp sampler2DArray; uniform sampler2DArray map; uniform vec3 night; uniform float sight; uniform float moonlight; varying vec2 q; varying vec4 rect; varying float page; varying vec3 rel; varying vec3 lit; varying float up; ${air}
  void main() {
    vec4 c = texture(map, vec3(mix(rect.xy, rect.zw, q), page)); float a = clamp((c.a - 0.30) / max(fwidth(c.a), 0.08) + 0.5, 0.0, 1.0); a = mix(c.a * 1.5, a, 0.5); if (a < 0.05) discard; vec3 col = c.rgb / max(c.a, 0.001);
    float z = length(rel); vec3 d = rel / z, light = night * vec3(0.70, 0.735, 0.80) * lit.z * (0.50 + 0.34 * up + 0.30 * (1.0 - moonlight) + 1.05 * moonlight * lit.x * clamp(0.25 + 0.75 * lit.y, 0.0, 1.0)), shown = col * light + auroraTone * 0.05 * up;
    vec3 haze = airOf(normalize(vec3(d.xy, max(d.z, 0.0) + 0.02))); gl_FragColor = vec4(mix(shown, haze, 1.0 - exp(-z / (sight * 2.1) * 1.15)), clamp(a, 0.0, 1.0));
  }`;

type Make = (vertex: string, fragment: string, more: Record<string, IUniform>, how: 'cut') => ShaderMaterial;
export function createForest(make: Make, atlas: Atlas, relief: Relief, plane: BufferGeometry) {
  const kinds = ['spruce', 'taiga', 'pine', 'birch'].map((g) => Object.values(atlas).filter((s) => s.group === g)), sixteen = kinds.flatMap((l) => [0, 1, 2, 3].map((i): Drawing => l[i % l.length]));
  const pages = sixteen.flatMap((s) => [(s.x + 0.5) / PAGE, (s.y + 0.5) / PAGE, (s.x + s.w - 0.5) / PAGE, (s.y + s.h - 0.5) / PAGE]), sizes = sixteen.flatMap((s) => [s.wide / s.high, s.page, 0, 0]);
  const g = new InstancedBufferGeometry(); g.index = plane.index; g.setAttribute('position', plane.getAttribute('position')); g.instanceCount = LONG * DEEP;
  const wide = CELL * LONG, count = Math.ceil((2 * REACH) / wide) + 1;
  const blocks = [1, -1].flatMap((side) => Array.from({ length: count }, (_, i) => { const at = { value: 0 }, mesh = new Mesh(g, make(vertex, fragment, { ...relief.asks(side), pages: { value: pages }, sizes: { value: sizes }, side: { value: side }, blockX: at }, 'cut')); mesh.frustumCulled = false; mesh.renderOrder = 3; return { mesh, at, i, side }; }));
  return {
    meshes: blocks.map((b) => b.mesh), many: count * 2 * LONG * DEEP,
    follow(on: boolean, X: number, seen: (from: number, to: number, y0: number, y1: number, low: number, high: number) => boolean) {
      const k0 = Math.floor((X - REACH) / wide); for (const b of blocks) { const from = (k0 + b.i) * wide; b.at.value = from - X; b.mesh.visible = on && seen(from, from + wide, b.side * START, b.side * (START + DEEP * CELL), 0, 620); }
    },
    dispose() { g.dispose(); },
  };
}
