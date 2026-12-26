/** Small cards over the picture, top left: where the train is and what the clock says. The song titles of a music video stand at the bottom left, so they never meet. */
import { BufferAttribute, BufferGeometry, CustomBlending, LinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, Scene, ShaderMaterial, CanvasTexture } from 'three';
import { smooth, type Timeline } from '../journey/timeline.ts';
import type { JourneyScene } from '../journey/types.ts';

const W = 1920, H = 1080, WIDE = 900, HIGH = 110, LEFT = 72, TOP = 58, STAYS = 10;
export interface Note { from: number; to: number; name: string; more: string }

/** Every card of a ride, in order. */
export function notes(j: JourneyScene, line: Timeline): Note[] {
  const list = j.stops.map((s, i) => { const from = i ? line.stops[i].arrive - 1 : 4; return { from, to: from + STAYS, name: s.name, more: (i ? s.arrive : s.depart)! }; });
  if (j.circle) { const from = line.time(line.place(line.x(j.circle.at) - 44)) - 6; list.push({ from, to: from + 14, name: j.circle.card[0], more: j.circle.card[1] }); }
  return list.sort((a, b) => a.from - b.from);
}

export function createCards(j: JourneyScene, line: Timeline, scale: number) {
  const all = notes(j, line), canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!; canvas.width = Math.ceil(WIDE * scale); canvas.height = Math.ceil(HIGH * scale);
  const map = new CanvasTexture(canvas); map.minFilter = map.magFilter = LinearFilter; map.generateMipmaps = false;
  const x0 = (LEFT / W) * 2 - 1, x1 = ((LEFT + WIDE) / W) * 2 - 1, y1 = 1 - (TOP / H) * 2, y0 = 1 - ((TOP + HIGH) / H) * 2, g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([x0, y0, 0, x1, y0, 0, x0, y1, 0, x1, y1, 0]), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2)); g.setIndex([0, 1, 2, 2, 1, 3]);
  const show = { value: 0 }, m = new ShaderMaterial({ uniforms: { map: { value: map }, show }, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, premultipliedAlpha: true, vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 q; uniform sampler2D map; uniform float show; void main() { vec4 c = texture2D(map, q); gl_FragColor = vec4(c.rgb * c.a, c.a) * show; }' });
  const scene = new Scene(), mesh = new Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh); let written: Note | undefined;
  const write = (n: Note) => {
    pen.setTransform(scale, 0, 0, scale, 0, 0); pen.clearRect(0, 0, WIDE, HIGH); pen.textBaseline = 'alphabetic'; pen.shadowColor = 'rgba(6,9,20,0.75)'; pen.shadowBlur = 10 * scale;
    pen.fillStyle = 'rgba(246,238,222,0.95)'; pen.font = '40px Georgia, serif'; pen.fillText(n.name, 14, 60); const w = pen.measureText(n.name).width;
    pen.fillStyle = 'rgba(246,238,222,0.78)'; pen.font = '30px Georgia, serif'; pen.fillText(`·  ${n.more}`, 14 + w + 14, 60); map.needsUpdate = true; written = n;
  };
  return {
    scene, notes: all,
    /** Makes the card of a moment ready; false: there is none. */
    at(t: number) { const n = all.find((q) => t > q.from && t < q.to); if (!n) return false; if (n !== written) write(n); show.value = smooth(n.from, n.from + 1.4, t) * (1 - smooth(n.to - 1.8, n.to, t)); return show.value > 0.001; },
    dispose() { map.dispose(); g.dispose(); m.dispose(); },
  };
}
