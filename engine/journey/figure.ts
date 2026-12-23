/**
 * Draws a passenger from painted cut-outs. Seen from the side, the painted body rides on two painted legs that bend at hip, knee and ankle
 * and reach for the planned footprints; seen from the front or the back, the painted legs themselves lift and are set down.
 * All corners are worked out here, so one draw call holds everybody.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage } from 'three';
import type { Sprite } from './kit.ts';
import { F, FLOOR, PLATFORM, px, py } from './lens.ts';
import { clamp, hash, mix, noise, smooth } from './timeline.ts';
import type { Actor, Foot, View } from './cast.ts';
import type { Rgb } from './types.ts';

interface Marks { top: number; sole: number; hem: number; mid: number; part: number; trunk: number; stand: number }
interface Seated { hipX: number; hipY: number; ppm: number; neckX: number; neckY: number; page?: { x: number; y: number; w: number; h: number } }
export interface Who { height: number; views: Record<View, Marks>; leg: number; trousers: Rgb; boot: Rgb; bag?: string; /** The near arm as a piece of its own, in pixels of the side view: its corner there, the shoulder and the elbow. */ arm?: { x: number; y: number; px: number; py: number; elbow: number }; seated?: Partial<Record<string, Seated>> }
export interface People { sprites: Record<string, Sprite>; who: Record<string, Who>; legs: { id: string; hip: [number, number]; knee: [number, number]; ankle: [number, number] }[] }

const MAX = 9000, PAGE = 2048;
export interface Batch { geometry: BufferGeometry; begin(): void; end(): void; grid(cols: number, rows: number, at: (c: number, r: number) => [x: number, y: number, u: number, v: number], sprite: Sprite, tint: (c: number, r: number) => [number, number, number, number], smear?: number): void }

export function createBatch(): Batch {
  const at = new Float32Array(MAX * 3), uv = new Float32Array(MAX * 4), tint = new Float32Array(MAX * 4), index = new Uint32Array(MAX * 6);
  const geometry = new BufferGeometry(), A = new BufferAttribute(at, 3), B = new BufferAttribute(uv, 4), C = new BufferAttribute(tint, 4), I = new BufferAttribute(index, 1);
  for (const x of [A, B, C, I]) x.usage = DynamicDrawUsage;
  geometry.setAttribute('position', A); geometry.setAttribute('b', B); geometry.setAttribute('d', C); geometry.setIndex(I);
  let n = 0, k = 0;
  return {
    geometry,
    begin() { n = 0; k = 0; },
    end() {
      geometry.setDrawRange(0, k);
      for (const [x, size] of [[A, 3], [B, 4], [C, 4]] as const) { x.clearUpdateRanges(); x.addUpdateRange(0, n * size); x.needsUpdate = true; }
      I.clearUpdateRanges(); I.addUpdateRange(0, k); I.needsUpdate = true;
    },
    grid(cols, rows, place, s, color, smear = 0) {
      if (n + (cols + 1) * (rows + 1) > MAX) return;
      const first = n;
      for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
        const [x, y, u, v] = place(c / cols, r / rows), [cr, cg, cb, ca] = color(c / cols, r / rows);
        at[n * 3] = x; at[n * 3 + 1] = y;
        uv[n * 4] = (s.x + u * s.w) / PAGE; uv[n * 4 + 1] = (s.y + v * s.h) / PAGE; uv[n * 4 + 2] = s.page; uv[n * 4 + 3] = smear;
        tint[n * 4] = cr; tint[n * 4 + 1] = cg; tint[n * 4 + 2] = cb; tint[n * 4 + 3] = ca;
        n++;
      }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const i = first + r * (cols + 1) + c; index[k++] = i; index[k++] = i + cols + 1; index[k++] = i + 1; index[k++] = i + 1; index[k++] = i + cols + 1; index[k++] = i + cols + 2; }
    },
  };
}

/** The light on someone: what the lamps and the night give at a height, 0 the floor .. 1 the head. */
export type Light = (x: number, high: number) => Rgb;

type Point = [number, number];
const turn = ([x, y]: Point, a: number): Point => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

export function drawActor(batch: Batch, people: People, a: Actor, light: Light, smear = 0): void {
  const who = people.who[a.who];
  if (!who) return;
  const floor = a.aboard ? FLOOR : PLATFORM, scale = F / a.z, X = px(a.dx, a.z), Y = py(floor, a.z), H = who.height;
  const tint = (x: number, high: number, k = 1): [number, number, number, number] => { const l = light(x, high); return [l[0] * k, l[1] * k, l[2] * k, 1]; };
  const pose = a.pose;
  if (a.seat !== undefined && who.seated && drawSeated(batch, people, a, who, light)) return;

  if (a.view === 'side') side(); else if (a.view === 'q') standing('q'); else facing(a.view);

  /** Someone who only stands: the whole painting, breathing and shifting their weight. */
  function standing(view: View) {
    const m = who.views[view], s = people.sprites[`${a.who}-${view}`], ppm = ((m.sole - m.top) * s.h) / H, f = view === 'front' || view === 'back' ? 1 : a.face;
    const sway = 0.008 * noise(a.own / 5.3, 3), breath = 0.0032 * Math.sin(a.own * 1.45);
    batch.grid(4, 10, (u, v) => {
      const h = ((m.sole - v) * s.h) / ppm, lateral = ((u - m.mid) * s.w) / ppm, up = clamp(h / H);
      return [X + f * (lateral * (1 + breath * smooth(0.45, 0.7, up)) + sway * up * up) * scale, Y - h * (1 + breath * 0.5 * smooth(0.4, 0.8, up)) * scale, u, v];
    }, s, (_, v) => tint(X, 1 - v), smear);
  }

  function side() {
    // asleep, or just a blink: the drawing with closed eyes
    const asleep = pose ? (pose.name === 'asleep' ? smooth(0, 5, pose.since) : pose.before === 'asleep' ? 1 - smooth(0, 2.2, pose.since) : 0) : 0;
    const beat = Math.floor(a.own / 4.3), blink = a.own - (beat + 0.15 + 0.7 * hash(beat, 77)) * 4.3, shut = asleep > 0.45 || (blink > 0 && blink < 0.14);
    const m = who.views.side, s = (shut ? people.sprites[`${a.who}-shut`] : undefined) ?? people.sprites[`${a.who}-side`], ppm = ((m.sole - m.top) * s.h) / H;
    const leg = people.legs[who.leg], ls = people.sprites[leg.id], f = a.face;
    const hipRest = H * 0.512, ankle = H * 0.05, T = H * 0.234, S = H * 0.234, hang = hipRest - ankle;
    // the hip sinks as the legs spread, as it must with legs of one length
    const spread = Math.max(...a.feet.map((x) => Math.abs(x.ahead))) , bob = a.walking ? hang - Math.sqrt(Math.max(0.01, hang * hang - Math.min(spread, 0.36) ** 2 * 0.8)) : 0;
    const k = a.sit, seatHip = 0.545, back = 0.42;
    const hip: Point = [a.seat === undefined ? -back * smooth(0.12, 1, k) : 0, mix(hipRest - bob - 0.004 * H, seatHip, smooth(0, 0.96, k))];
    const lean = a.walking ? 0.028 : 0.50 * Math.sin(Math.PI * Math.min(1, k * 1.08)) * (k < 1 ? 1 : 0) - 0.05 * k;
    // sitting: a head that looks down at something in the lap, or sinks on the chest and is lifted again half awake
    const busy = pose ? (pose.name === 'busy' ? smooth(0, 2.5, pose.since) : pose.before === 'busy' ? 1 - smooth(0, 1.8, pose.since) : 0) : 0, breath = pose ? Math.sin(a.own * mix(1.45, 1.02, asleep)) : 0;
    const nod = pose ? asleep * (0.30 + 0.10 * noise(a.own / 31, 5) - 0.22 * smooth(0.55, 0.95, noise(a.own / 13, 15)) + 0.012 * breath) + busy * (0.17 + 0.03 * noise(a.own / 5, 6)) + (1 - asleep) * 0.022 * noise(a.own / 4.6, 7) : 0;
    const slump = pose ? 0.035 * asleep - 0.012 * noise(a.own / 27, 8) : 0, neckX = 0.005, neckY = 0.335 * H;
    const place = ([x, y]: Point): Point => [X + f * x * scale, Y - y * scale];
    const swing = a.walking ? (a.feet[1].ahead - a.feet[0].ahead) : 0;
    legs(1, 0.70); legs(0, 1);
    const hem = Math.min(m.sole, m.hem + 0.006), stand = m.stand;
    const hipV = m.sole - (hipRest * ppm) / s.h, hand = a.bag === 'hand' && who.bag ? 0.35 : 1;
    batch.grid(8, 18, (u, r) => {
      const v = r * hem, x0 = ((u - stand) * s.w) / ppm, y0 = ((hipV - v) * s.h) / ppm; // from the hip, up is positive
      let x = x0, y = y0;
      // the skirt of the coat is pushed by the thighs, and lies over them when they sit
      if (y < 0) {
        if (k > 0) { const q = turn([x, y], 1.22 * k * smooth(0, -0.10, y)); x = q[0]; y = q[1]; }
        else x += -y * 0.10 * Math.abs(swing) * (x0 > 0 ? 1 : -1);
      }
      if (pose) {
        const chest = smooth(0.10, 0.36, y0) * (1 - smooth(0.50, 0.62, y0)), w = smooth(neckY - 0.05, neckY + 0.06, y0);
        x += x0 * 0.012 * breath * chest * (1 + 0.6 * asleep); y += 0.0035 * breath * smooth(0.05, 0.4, y0);
        if (w > 0) { const q = turn([x - neckX, y - neckY], -nod * w); x = neckX + q[0] + 0.05 * nod * w; y = neckY + q[1] - 0.03 * nod * w; }
      }
      const p = turn([x, y], -(lean + slump) * smooth(-0.12, 0.16, y0));
      const [sx, sy] = place([hip[0] + p[0], hip[1] + p[1]]);
      return [sx, sy, u, v];
    }, s, (_, r) => tint(X, 1 - r * hem), smear);
    const arm = who.arm, as = people.sprites[`${a.who}-arm`];
    if (arm && as) {
      // the near arm turns at the shoulder against the near leg, the elbow gives a little when it comes forward; sitting, the hand lies on the thigh
      const at = (X0: number, Y0: number): Point => [((X0 / s.w - stand) * s.w) / ppm, ((hipV - Y0 / s.h) * s.h) / ppm], shoulder = at(arm.px, arm.py), fore = (arm.elbow - arm.py) / ppm;
      const angle = hand * 0.42 * swing + 0.10 * k, bend = 0.05 * (a.walking ? 1 : 0) + hand * 0.30 * Math.max(0, swing) + 0.62 * k;
      batch.grid(3, 16, (u, r) => {
        const q = at(arm.x + u * as.w, arm.y + r * as.h); let x = q[0] - shoulder[0], y = q[1] - shoulder[1];
        const w = smooth(-fore + 0.075, -fore - 0.075, y);
        if (w > 0) { const e = turn([x, y + fore], bend * w); x = e[0]; y = e[1] - fore; }
        const z = turn([x, y], angle), p = turn([shoulder[0] + z[0], shoulder[1] + z[1] + 0.003 * breath], -(lean + slump));
        return place([hip[0] + p[0], hip[1] + p[1]]).concat(u, r) as [number, number, number, number];
      }, as, (_, r) => tint(X, 1 - (arm.y + r * as.h) / s.h), smear);
    }

    function legs(which: 0 | 1, dim: number) {
      const g: Foot = a.feet[which], heel = g.pitch, planted = a.seat === undefined ? 0 : 0.42;
      // the ankle turns about the toe when the heel comes up, about the heel when the toe does
      const ax = planted + g.ahead - 0.03 + (heel > 0 ? 0.13 * (1 - Math.cos(heel)) : 0), ay = ankle + g.lift + (Y - py(floor, a.z + g.off)) / scale + (heel > 0 ? 0.14 * Math.sin(heel) : 0.04 * Math.sin(-heel));
      const hx = hip[0] + 0.0, hy = hip[1], dx = ax - hx, dy = ay - hy, d = Math.min(Math.hypot(dx, dy), (T + S) * 0.9995), base = Math.atan2(dx, -dy);
      const bend = Math.acos(clamp((T * T + d * d - S * S) / (2 * T * d), -1, 1)), knee = Math.acos(clamp((T * T + S * S - d * d) / (2 * T * S), -1, 1));
      const thigh = base + bend, shin = thigh - (Math.PI - knee);
      const K: Point = [hx + T * Math.sin(thigh), hy - T * Math.cos(thigh)], A: Point = [K[0] + S * Math.sin(shin), K[1] - S * Math.cos(shin)];
      const { hip: lh, knee: lk, ankle: la } = leg, unit = (T + S) / ((la[1] - lh[1]) * ls.h) * 0.98;
      batch.grid(4, 26, (u, r) => {
        const v = mix(0.02, 1, r), axis = v < lk[1] ? mix(lh[0], lk[0], (v - lh[1]) / (lk[1] - lh[1])) : mix(lk[0], la[0], (v - lk[1]) / (la[1] - lk[1]));
        const wide = (u - axis) * ls.w * unit;
        const onThigh = (): Point => { const q = ((v - lh[1]) / (lk[1] - lh[1])) * T; return [hx + q * Math.sin(thigh) + wide * Math.cos(thigh), hy - q * Math.cos(thigh) + wide * Math.sin(thigh)]; };
        const onShin = (): Point => { const q = ((v - lk[1]) / (la[1] - lk[1])) * S; return [K[0] + q * Math.sin(shin) + wide * Math.cos(shin), K[1] - q * Math.cos(shin) + wide * Math.sin(shin)]; };
        const onFoot = (): Point => { const q = turn([(u - la[0]) * ls.w * unit, (-(v - la[1]) / (1 - la[1])) * ankle], -heel); return [A[0] + q[0], A[1] + q[1]]; };
        const knees = smooth(lk[1] - 0.075, lk[1] + 0.075, v), ankles = smooth(la[1] - 0.10, la[1] - 0.005, v);
        let p: Point = knees <= 0 ? onThigh() : knees >= 1 ? onShin() : [mix(onThigh()[0], onShin()[0], knees), mix(onThigh()[1], onShin()[1], knees)];
        if (ankles > 0) { const q = onFoot(); p = [mix(p[0], q[0], ankles), mix(p[1], q[1], ankles)]; }
        const [sx, sy] = place(p);
        return [sx, sy, u, v];
      }, ls, (_, r) => {
        const v = mix(0.02, 1, r), l = tint(X, 0.5 * (1 - v), dim), b = smooth(la[1] - 0.05, la[1] - 0.01, v);
        return [l[0] * mix(who.trousers[0], who.boot[0], b), l[1] * mix(who.trousers[1], who.boot[1], b), l[2] * mix(who.trousers[2], who.boot[2], b), 1];
      }, smear);
    }
  }

  /** Towards us or away: the feet come nearer and go farther, so they sink, rise and grow. */
  function facing(view: 'front' | 'back') {
    if (!a.walking) return standing(view);
    const m = who.views[view], s = people.sprites[`${a.who}-${view}`], ppm = ((m.sole - m.top) * s.h) / H, dir = view === 'front' ? -1 : 1;
    const lead = a.feet[0].ahead - a.feet[1].ahead, bob = 0.022 * Math.abs(lead) + 0.004, weight = 0.022 * Math.sin(Math.PI * a.gait);
    const cut = m.hem - 0.012;
    for (const which of [0, 1] as const) {
      const g = a.feet[which], left = which === 0, zf = a.z + dir * g.ahead, fs = F / zf, Yf = py(floor, zf) - g.lift * fs * 1.1;
      const u0 = left ? 0 : m.part, u1 = left ? m.part : 1, topY = Y - (((m.sole - cut) * s.h) / ppm - bob) * scale;
      batch.grid(3, 10, (c, r) => {
        const u = mix(u0, u1, c), v = mix(cut, 1, r), lateral = ((u - m.mid) * s.w) / ppm, w = smooth(0, 1, r) * 0.6 + r * 0.4;
        const x = lateral + weight * (1 - w);
        // a lifted foot shows its toe and shortens
        const y = mix(topY, Yf + (((v - m.sole) * s.h) / ppm) * fs * (r > 0.8 ? 1 : 1), r);
        return [mix(X + x * scale, px(a.dx, zf) + x * fs, w), y, u, v];
      }, s, (_, r) => tint(X, 0.3 * (1 - r), g.ahead * (view === 'front' ? 1 : -1) < -0.05 ? 0.84 : 1), smear);
    }
    batch.grid(8, 12, (u, r) => {
      const v = r * (m.hem + 0.004), lateral = ((u - m.mid) * s.w) / ppm, h = ((m.sole - v) * s.h) / ppm, high = h / H;
      const arm = smooth(0.13, 0.19, Math.abs(lateral)) * smooth(0.80, 0.50, high) * smooth(0.36, 0.44, high), side = lateral < 0 ? 1 : -1;
      const x = lateral + weight * mix(0.6, 1, clamp(high)) , y = h - bob + arm * side * lead * 0.045 * dir;
      return [X + x * scale * (1 + arm * side * lead * -0.02), Y - y * scale, u, v];
    }, s, (_, r) => tint(X, 1 - r * m.hem), smear);
  }
}

/** Painted sitting: hips fixed on the seat, the chest breathes, a sleeper's head sinks now and then. */
function drawSeated(batch: Batch, people: People, a: Actor, who: Who, light: Light): boolean {
  const pose = a.pose!, show = (name: string, alpha: number) => {
    const m = who.seated?.[name] ?? who.seated?.awake, s = people.sprites[`${a.who}-${who.seated?.[name] ? name : 'awake'}`];
    if (!m || !s) return false;
    const scale = F / a.z, X = px(a.dx, a.z), Y = py(FLOOR - 0.50, a.z), slow = name === 'asleep' ? 0.92 : 1.35;
    const breath = Math.sin(a.own * slow), nod = name === 'asleep' ? 0.055 * smooth(0.25, 0.8, noise(a.own / 23, 5)) + 0.012 * breath : 0.022 * noise(a.own / 6.5, 6) + 0.03 * smooth(0.35, 0.7, noise(a.own / 19, 7));
    batch.grid(10, 16, (u, v) => {
      let x = ((u - m.hipX) * s.w) / m.ppm, y = ((m.hipY - v) * s.h) / m.ppm;
      const chest = smooth(0.08, 0.32, y) * (1 - smooth(0.62, 0.8, y)); x += x * 0.010 * breath * chest; y += 0.0035 * breath * smooth(0.05, 0.4, y);
      const nx = ((m.neckX - m.hipX) * s.w) / m.ppm, ny = ((m.hipY - m.neckY) * s.h) / m.ppm, w = smooth(ny - 0.05, ny + 0.08, y);
      if (w > 0) { const q = turn([x - nx, y - ny], -nod * w); x = nx + q[0]; y = ny + q[1]; }
      return [X + a.face * x * scale, Y - y * scale, u, v];
    }, s, (_, v) => { const l = light(X, 1 - v * 0.7); return [l[0], l[1], l[2], alpha]; });
    return true;
  };
  if (pose.fade < 1 && pose.before !== pose.name) { if (!show(pose.before, 1)) return false; return show(pose.name, pose.fade); }
  return show(pose.name, 1);
}
