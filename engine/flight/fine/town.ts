/** Everything solid in one picture: which bodies stand near, how finely each is drawn, where the lamps and the moon's shadows are. */
import type { Camera as ThreeCamera, Scene, WebGLRenderer } from 'three';
import { Matrix4 } from 'three';
import { clamp, smooth } from '../../journey/timeline.ts';
import type { Atlas } from '../../outside/atlas.ts';
import type { Bend, Camera, V3 } from '../path.ts';
import type { Terrain } from '../world.ts';
import { Clay } from './clay.ts';
import { BAY, makeSpan } from './bridges.ts';
import { makeBogie, makeDoor, makeEngineMiddle, makeEngineSide, makeMiddle, makeSide, makeWheels, type Kind } from './coach.ts';
import { makeBody, REACHES, type Bodies } from './houses.ts';
import { createSolids, LAMPS, type Make, type Shape } from './solid.ts';

/** Where a body is drawn coarser, m, and where it ends in the haze. */
const NEARBY = 95, MIDDLE = 420, END = 3200;
type InSight = (p: V3, reach: number) => boolean;

export function createTown(make: Make, atlas: Atlas, bodies: Bodies, way: Bend, land: Terrain) {
  const solids = createSolids(make, atlas), kept = new Map<string, Shape>(), fresh: Shape[] = [];
  const keep = (key: string, build: () => Shape) => { let s = kept.get(key); if (!s) { s = build(); kept.set(key, s); fresh.push(s); } return s; };
  const body = (name: string, lod: number) => keep(`${name}/${lod}`, () => solids.shape(makeBody(name, bodies, lod).geometry(), lod === 0 ? 24 : lod === 1 ? 80 : 400));
  const span = (double: boolean, lod: number) => keep(`span/${double}/${lod}`, () => solids.shape(makeSpan(double, bodies.paints, lod).geometry(), 40, 'bent'));
  const pair = (key: string, build: () => { body: Clay; glass?: Clay }, room: number) => { let made: ReturnType<typeof build> | undefined; const get = () => (made ??= build()), body = keep(key, () => solids.shape(get().body.geometry(), room)), glass = keep(`${key}/panes`, () => solids.shape((get().glass ?? new Clay()).geometry(), room, 'glass')); return [body, glass]; };
  const count = { drawn: 0 };
  /** The cars of a train: `o` its middle at the rails, seen from the camera, `turn` how it lies on the map. */
  function rolling() {
    const set = (s: Shape, o: V3, turn: number, x: number, y: number, z: number, about: number, size: number, own: number, ofTrain: number) => solids.put(s, [o[0] + Math.cos(turn) * x - Math.sin(turn) * y, o[1] + Math.sin(turn) * x + Math.cos(turn) * y, o[2] + z], turn + about, size, own, 1, 0, 0, 1, ofTrain);
    return {
      car(kind: Kind | 'engine', o: V3, turn: number, dir: number, last: boolean, wheels: { x: number; turn: number }[], doors: { x: number; side: number }[]) {
        const lod = Math.hypot(...o) < 260 ? 0 : 1, isEngine = kind === 'engine', own = isEngine ? 0.3 : { seats: 0.12, sleep: 0.47, bistro: 0.71, luggage: 0.88 }[kind];
        const sides = isEngine ? pair(`engine/${lod}`, () => ({ body: makeEngineSide(atlas, bodies.paints, lod) }), 12) : pair(`side/${kind}/${lod}`, () => makeSide(kind, atlas, bodies.paints, lod), 40);
        for (const s of sides) for (const about of [0, Math.PI]) set(s, o, turn, 0, 0, 0, about, 1, own + about * 0.1, 1);
        set(keep(`middle/${isEngine ? 'engine' : last}/${lod}`, () => solids.shape((isEngine ? makeEngineMiddle(atlas, bodies.paints, lod) : makeMiddle(last, bodies.paints, lod)).geometry(), 24)), o, turn, 0, 0, 0, dir < 0 ? Math.PI : 0, 1, own, 1);
        const size = isEngine ? 0.52 / 0.46 : 1; for (const x of isEngine ? [-4.4, 4.4] : [-8.8, 8.8]) set(keep(`bogie/${lod}`, () => solids.shape(makeBogie(bodies.paints, lod).geometry(), 60)), o, turn, x, 0, 0, 0, size, own, 1);
        for (const w of wheels) set(keep(`wheels/${lod}`, () => solids.shape(makeWheels(bodies.paints, lod).geometry(), 120)), o, turn, w.x, 0, 0.46 * size, 0, size, w.turn, 2);
        const leaf = pair('door', () => makeDoor(bodies.paints), 120); for (const d of doors) for (const s of leaf) set(s, o, turn, d.x * -d.side, 0, 1.12, d.side > 0 ? Math.PI : 0, 1, own, 1);
      },
    };
  }
  return {
    solids, count,
    /** Meshes made since the last picture. */
    fresh: () => fresh.splice(0),
    begin() { solids.clear(); count.drawn = 0; },
    ...rolling(),
    put(c: Camera, sees: InSight) {
      for (const s of land.stands(c.X - END, c.X + END)) {
        const p = way.at(s.X, s.Y), o: V3 = [p[0] - c.eye[0], p[1] - c.eye[1], s.up - c.eye[2]], far = Math.hypot(...o), kind = bodies[s.name].make, reach = REACHES[kind] * s.size, big = reach > 60;
        const size = s.size * (big ? 1 : smooth(END, END - 500, far)); if (size <= 0.01) continue;
        // what is out of the picture may still throw its shadow into it
        if (!sees(o, reach + (far < 260 ? 60 : 0))) continue;
        const gap = Math.max(0, far - reach * 0.6), lod = big ? (gap < 900 ? (kind === 'mine' ? 0 : 1) : 2) : gap < NEARBY ? 0 : gap < MIDDLE ? 1 : 2;
        solids.put(body(s.name, kind === 'cathedral' && gap < 250 ? 0 : lod), o, way.heading(s.X) + (s.side < 0 ? Math.PI : 0), size, s.own, s.shade, s.X - c.X, s.Y, s.side, 0); count.drawn++;
      }
      for (const b of land.spans) if (Math.abs(b.X - c.X) < END + b.half) for (let X = b.X - b.half; X <= b.X + b.half + 1; X += BAY) {
        const m = X + BAY / 2, p = way.at(m, 0), o: V3 = [p[0] - c.eye[0], p[1] - c.eye[1], -c.eye[2]], far = Math.hypot(...o); if (far > END || X > b.X + b.half - 1 || !sees(o, 34)) continue;
        solids.put(span(land.second(m), far < 130 ? 0 : far < 500 ? 1 : 2), [m - c.X, 0, -c.eye[2]], 0, 1, 0.37, 1, m - c.X, 0, 1, 0);
      }
    },
    /** The lamps nearest to what the camera looks at. */
    light(c: Camera, middle: V3, on: number) {
      const X = c.X + 30 * c.ahead[0], all = land.lights(X, 130).map((l) => { const p = way.at(l.X, l.Y), o: V3 = [p[0] - c.eye[0], p[1] - c.eye[1], l.up - 0.1 - c.eye[2]]; return { o, d: Math.hypot(o[0] - middle[0] * 0.5, o[1] - middle[1] * 0.5) }; }).sort((a, b) => a.d - b.d), rim = all[LAMPS]?.d ?? 1e9;
      solids.lamps.forEach((v, i) => { const l = all[i]; if (l) v.set(...l.o, 0.95 * clamp((rim - l.d) / 8)); else v.set(0, 0, 0, 0); }); solids.uniforms.lampOn.value = on;
    },
    /** Draws what the moon sees. */
    shade(renderer: WebGLRenderer, scene: Scene, camera: ThreeCamera, viewProjection: { value: Matrix4 }, moon: V3, middle: V3, eye: V3) {
      const { shadow, uniforms, target } = solids; solids.aim(moon, middle, eye);
      const own = viewProjection.value, map = shadow.shadowMap.value; viewProjection.value = shadow.shadowMatrix.value; (shadow.shadowMap as { value: unknown }).value = null; uniforms.only.value = 1; camera.layers.set(1);
      renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null);
      camera.layers.set(0); uniforms.only.value = 0; shadow.shadowMap.value = map; viewProjection.value = own;
    },
    dispose() { solids.dispose(); },
  };
}
export type Town = ReturnType<typeof createTown>;

/** What the wind leaves in the snow: long low ridges across it, finer ones on them, and dents; how steep they are. `px`: m in one point of the picture. */
const windblown = `
  vec3 vd(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f); float a = h21(i), b = h21(i + vec2(1, 0)), c = h21(i + vec2(0, 1)), d = h21(i + vec2(1, 1)); return vec3(a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y, du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx)); }
  vec2 drifts(vec2 P, float px) {
    vec2 g = vec2(0.0); mat2 m = mat2(0.94, 0.34, -0.34, 0.94); vec2 w = m * P + 3.0 * (vec2(vn(P / 17.0), vn(P / 17.0 + 40.0)) - 0.5), way = vec2(1.0, 3.4);
    float size = 9.0, high = 0.35, some = 0.45 + 0.9 * smoothstep(0.35, 0.65, vn(P / 47.0 + 9.0)); for (int i = 0; i < 5; i++) { float see = clamp(size / (px * 5.0) - 0.4, 0.0, 1.0); if (see <= 0.0) break; vec3 n = vd(w * way / size + float(i) * 19.0); g += see * some * high / size * 2.0 * n.x * n.yz * way; size *= 0.43; high *= 0.46; w = mat2(0.97, 0.24, -0.24, 0.97) * w; void_; }
    return transpose(m) * g;
  }`.replace(' void_;', '');
/** The valley floor with the shadows of what stands on it, and the shape the wind gave it. */
export const shadedGround = (code: string, moonOn: string) => {
  const put = (a: string, b: string) => { if (!code.includes(a)) throw new Error(`the ground has no "${a}"`); code = code.replace(a, b); };
  put('void main() {', `${moonOn} ${windblown}\n  void main() {`);
  put('float sun = dot(slope, moon) - moon.z;', 'float loose = (1.0 - smoothstep(0.0, 0.05, v.x)) * step(-0.5, v.x) * smoothstep(1.6, 4.5, away); vec2 waves = loose > 0.0 ? drifts(P, px) * loose : vec2(0.0); vec3 form = normalize(vec3(slope.xy - waves * slope.z, slope.z)); float sun = (dot(form, moon) - moon.z) * 0.62 + 0.10 * (form.z - slope.z);');
  put('vec3 lamp = trainLight(w.z, Y) *', `if (moonlight > 0.02) { float dark = (1.0 - moonOn(rel + slope * 0.12)) * moonlight * (1.0 - clamp(v.x, 0.0, 1.0) * (1.0 - v.y)) * smoothstep(-0.02, 0.8, dot(slope, moon) / max(moon.z, 0.1)); c *= mix(vec3(1.0), vec3(0.47, 0.52, 0.64), dark);
      // single crystals that throw the moon back
      vec2 q = P * 21.0, i = floor(q); float r = h21(i + 0.5), near = clamp(26.0 / z - 0.3, 0.0, 1.0); if (near > 0.0 && r > 0.988 && loose > 0.5) { vec3 n = normalize(vec3(h21(i + 3.0) - 0.5, h21(i + 7.0) - 0.5, 0.9)); c += moonTone * (1.0 - dark) * near * smoothstep(0.42, 0.1, length(fract(q) - 0.5)) * (0.5 + 1.1 * h21(i + 11.0)) * pow(max(dot(reflect(d, n), moon), 0.0), 18.0); } }
    vec3 lamp = trainLight(w.z, Y) * (1.0 + 0.9 * dot(waves, vec2(0.0, -sign(Y)))) *`);
  return code;
};
