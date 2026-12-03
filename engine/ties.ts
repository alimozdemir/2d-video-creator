/** Leashes, reins and traces: ribbons that the engine stretches between moving parts, so both ends stay fastened at every moment. */
import { BufferAttribute, BufferGeometry, Mesh, Vector3, type Object3D } from 'three';
import type { Vec } from './gait.ts';
import { material, planeVertex } from './materials.ts';
import { ropeThrough } from './rope.ts';

/** Read from a drawing's `data-tie` group. */
export interface TieInfo { /** Parts at whose pivots it is fastened, in order. */ via: string[]; slack: number[]; width: number; color: string; ground: number }

/** The mesh is wider than the rope by this much on each side, for a soft edge at any size. */
const PAD = 1.5;
const ribbon = `uniform vec3 color; uniform vec3 ink; uniform float outline; uniform vec3 tint; uniform float tintAmount; uniform float halfWidth; varying vec2 vUv;
  void main() {
    float y = (vUv.y * 2.0 - 1.0) * (halfWidth + ${PAD.toFixed(1)}), px = fwidth(y), k = clamp((halfWidth - abs(y)) / px + 0.5, 0.0, 1.0), q = y / halfWidth;
    vec3 c = mix(color * 0.74, mix(color, vec3(1.0), 0.14), smoothstep(-0.5, 0.4, q));
    c = mix(c, ink, outline * smoothstep(0.45, 0.65, abs(q)));
    gl_FragColor = vec4(mix(c, tint, tintAmount) * k, k);
  }`;
const channels = (hex: string) => { const n = parseInt(hex.slice(1), 16); return new Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

/** `ends` are objects that sit at the fastening points, `rest` where those are in the drawing. */
export function createTie(info: TieInfo, object: Object3D, ends: Object3D[], rest: Vec[], { ink, outlined, tint, tintAmount }: { ink: Vector3; outlined: boolean; tint: Vector3; tintAmount: number }): { mesh: Mesh; update: () => void } {
  const width = (info.width * (outlined ? 1.4 : 1.15)) / 2, half = width + PAD, count = ropeThrough(rest, rest, info.slack).length, positions = new Float32Array(count * 6), uvs = new Float32Array(count * 4), index: number[] = [];
  for (let i = 0; i < count; i++) { uvs.set([i / (count - 1), 1, i / (count - 1), 0], i * 4); if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  const mesh = new Mesh(geometry, material(planeVertex, ribbon, { halfWidth: { value: width }, color: { value: channels(info.color) }, ink: { value: ink }, outline: { value: outlined ? 1 : 0 }, tint: { value: tint }, tintAmount: { value: tintAmount } }));
  mesh.frustumCulled = false;
  object.add(mesh);
  const at = new Vector3();
  return {
    mesh,
    update() {
      // from the fastening point up to the placement, so that it does not matter where in the scene that is
      const now = ends.map((end): Vec => { at.set(0, 0, 0); for (let o: Object3D | null = end; o && o !== object; o = o.parent) { if (o.matrixAutoUpdate) o.updateMatrix(); at.applyMatrix4(o.matrix); } return [at.x, at.y]; });
      const line = ropeThrough(now, rest, info.slack, info.ground);
      line.forEach(([x, y], i) => {
        const a = line[Math.max(0, i - 1)], b = line[Math.min(count - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = b[0] < a[0] ? -1 : 1, nx = (-(b[1] - a[1]) / l) * half * s, ny = ((b[0] - a[0]) / l) * half * s;
        positions.set([x + nx, y + ny, 0, x - nx, y - ny, 0], i * 6);
      });
      geometry.attributes.position.needsUpdate = true;
    },
  };
}
