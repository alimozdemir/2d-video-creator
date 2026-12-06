import type { StyleTokens } from '../../../styles/schema.ts';
import { between, circle, clipped, d, ellipse, g, hang, hangLine, icicles, line, move, path, pick, rect, rig, rng, snowCap, star, svg, times, type Rnd } from '../../kit.ts';
import { shopSign, signLight, trappings, windowLife } from '../../eras/buildings.ts';
import { bulbColor } from '../../eras/street.ts';

/** A narrow plastered town house in the manner of Stortorget, Gamla Stan. */
export interface GableHouseParams {
  width: number;
  floors: number;
  /** Storey height in cm. Varying it keeps a row of houses from lining up. */
  floorHeight: number;
  bays: number;
  /** Index into tokens.facades. */
  facade: number;
  gable: 'stepped' | 'bell' | 'triangle' | 'mansard';
  /** Pale stone blocks around windows and along the corners. */
  quoins: boolean;
  /** Share of windows with lights on, 0..1. */
  lit: number;
  seed: number;
  /**
   * A side wall seen in perspective, for houses along a street or stepping back from a square. `none` shows the front only.
   * The wall and its roof run from the front corner toward `vanish`, `recede` of the way there.
   */
  side: 'none' | 'left' | 'right';
  /** Vanishing point in cm from the anchor: x to the right, y up from the ground. */
  vanish: [number, number];
  /** Share of the way to the vanishing point that the side wall reaches, 0..1. */
  recede: number;
  /** Window columns along the side wall. */
  sideBays: number;
  /** A lit shop window and a door on the ground floor of the side wall. */
  sideShop: boolean;
  /** The name over the shop window in the 1900s, 1950s and 1990s; empty for the theme's own name. */
  shop: string;
}
export const defaults: GableHouseParams = { width: 340, floors: 3, floorHeight: 205, bays: 3, facade: 0, gable: 'stepped', quoins: true, lit: 0.7, seed: 1, side: 'none', vanish: [0, 1500], recede: 0.1, sideBays: 1, sideShop: false, shop: '' };
type Outline = { data: string; open: string; ledges: [number, number, number][]; slopes: string[]; balls: [number, number][] };

export function gableHouseArt(t: StyleTokens) {
  const m = t.material;
  const o = t.shading.opacity;
  const GROUND = 290;

  function gableHouse(params: Partial<GableHouseParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed);
    const tone = t.facades[p.facade];
    const W = p.width;
    const eaves = -(GROUND + p.floors * p.floorHeight);
    const gableH = p.gable === 'mansard' ? 190 : W * 0.86;
    const H = -eaves + gableH + 80;
    const L = -W / 2;
    let lights = '';

    // ---- side wall and roof in perspective, behind the facade
    const side = p.side === 'none' ? null : sideWall(p, W, eaves, gableH, tone, r);
    let back = '';
    const chimney = (x: number, top: number, w: number) => {
      let s = rect(x, top, w, -top + eaves + 40, m.falu.shade) + rect(x, top, w * 0.55, -top + eaves + 40, m.falu.base);
      s += times(8, (i) => rect(x + between(r, 0, w - 12), top + 12 + i * 13, 11, 5, i % 2 ? m.falu.light : m.falu.shade));
      return s + rect(x - 5, top - 2, w + 10, 9, m.stone.shade) + snowCap(x - 6, top - 2, w + 12, 9, m.snow, r);
    };
    back += chimney(L + W * 0.16, eaves - gableH * 0.72, 38) + chimney(L + W * 0.74, eaves - gableH * 0.62, 32);

    // ---- facade outline
    const outline = gableOutline(p.gable, L, W, eaves, gableH);
    const facadeShape = path(d`M${L} 0V${eaves}` + outline.data + d`L${-L} 0Z`, tone.base);
    let wall = facadeShape;
    let skin = rect(L, -H, 16, H, tone.light) + rect(-L - 26, -H, 26, H, tone.shade);
    // weathered plaster, runs under sills, exposed brick
    skin += times(26, () => {
      const x = between(r, L, -L), y = between(r, eaves - gableH * 0.6, -60), w = between(r, 14, 60), h = between(r, 8, 34);
      return path(d`M${x} ${y}q${w * 0.3} ${-h * 0.6} ${w * 0.6} ${-h * 0.2}t${w * 0.4} ${h * 0.5}q${-w * 0.2} ${h * 0.6} ${-w * 0.55} ${h * 0.4}T${x} ${y}Z`, r() < 0.5 ? tone.light : tone.shade, { opacity: o.glow });
    });
    skin += times(3, () => {
      const x = between(r, L + 20, -L - 70), y = between(r, eaves, -GROUND);
      return times(7, (i) => rect(x + (i % 3) * 13 + (i > 2 && i < 6 ? 6 : 0), y + Math.floor(i / 3) * 7, 11, 5, i % 2 ? m.falu.base : m.falu.light));
    });
    wall += clipped('f', facadeShape, skin);

    // ---- corner stones
    if (p.quoins) {
      const n = Math.floor((-eaves - GROUND) / 34);
      wall += times(n, (i) => {
        const y = eaves + i * 34 + 6, w = i % 2 ? 26 : 16;
        return rect(L, y, w, 24, m.stone.light, 1) + rect(L, y + 19, w, 5, m.stone.base)
          + rect(-L - w, y, w, 24, m.stone.base, 1) + rect(-L - w, y + 19, w, 5, m.stone.shade);
      });
    }

    // ---- windows
    const spacing = (W - 46) / p.bays;
    const ww = Math.min(72, spacing * 0.66);
    for (let f = 0; f < p.floors; f++) {
      const top = eaves + f * p.floorHeight + 42;
      if (f > 0) {
        const y = eaves + f * p.floorHeight + 4;
        wall += rect(L, y + 10, W, 7, tone.shade) + rect(L, y, W, 10, p.quoins ? m.stone.base : tone.light) + rect(L, y - 3, W, 3, p.quoins ? m.stone.light : tone.light)
          + snowCap(L, y - 2, W, 5, m.snow, r);
      }
      for (let b = 0; b < p.bays; b++) {
        const cx = L + 23 + spacing * (b + 0.5);
        const win = townWindow(cx, top, ww, p.floorHeight - 77, r() < p.lit, p.quoins, tone, r);
        wall += win.body;
        lights += win.light;
      }
      // iron wall anchors between bays
      for (let b = 1; b < p.bays; b++) {
        const ax = L + 23 + spacing * b, ay = top + p.floorHeight - 55;
        if (r() < 0.6) wall += line(d`M${ax - 5} ${ay - 9}l10 18M${ax + 5} ${ay - 9}l-10 18`, m.iron.base, 2.4);
      }
    }
    // downpipe
    wall += rect(-L - 13, eaves + 6, 7, -eaves - 10, m.iron.base) + rect(-L - 13, eaves + 6, 2.5, -eaves - 10, m.iron.light)
      + times(5, (i) => rect(-L - 15, eaves + 60 + i * 170, 11, 5, m.iron.shade));

    // ---- gable ornament
    let top = '';
    if (p.gable === 'mansard') {
      top += mansard(L, W, eaves, gableH, p.lit, r);
    } else {
      const gw = townWindow(0, eaves - gableH * 0.42, ww * 0.95, 104, true, p.quoins, tone, r);
      top += gw.body;
      lights += gw.light;
      for (const s of [-1, 1]) {
        const x = s * W * 0.25, y = eaves - gableH * 0.17;
        top += circle(x, y, 19, m.stone.light) + circle(x, y + 1.5, 15, m.stone.shade) + circle(x, y, 13.5, r() < 0.6 ? t.color.windowLit : t.color.skyBottom)
          + line(d`M${x - 13} ${y}h26M${x} ${y - 13}v26`, m.paper.base, 2.4);
      }
      top += circle(0, eaves - gableH * 0.62, 13, m.stone.light) + circle(0, eaves - gableH * 0.62, 9, m.stone.shade);
      top += line(outline.open, m.stone.shade, 13) + line(outline.open, m.stone.light, 8);
      top += outline.ledges.map(([x, y, w]) => snowCap(x, y - 3, w, 10, m.snow, r)).join('');
      top += outline.slopes.map((s) => line(s, m.snow.shade, 9) + move(0, -3.5, line(s, m.snow.light, 7))).join('');
      top += outline.balls.map(([x, y]) => rect(x - 5, y - 12, 10, 12, m.stone.base) + circle(x, y - 19, 8.5, m.stone.light) + path(d`M${x + 2} ${y - 27}a8.5 8.5 0 0 1 0 16Z`, m.stone.shade) + path(d`M${x - 9} ${y - 21}q9 -13 18 0q-9 -5 -18 0Z`, m.snow.light)).join('');
      const ty = eaves - gableH;
      top += line(d`M0 ${ty - 22}v-42`, m.iron.base, 3) + path(d`M0 ${ty - 62}h24l-7 6 7 6h-24Z`, m.metal.base) + circle(0, ty - 66, 4, m.metal.light);
      top += rect(L - 4, eaves - 3, 34, 10, m.stone.light) + rect(-L - 30, eaves - 3, 34, 10, m.stone.base);
    }

    const street = trappings(t, L, W, eaves, GROUND, p.seed) + groundFloor(L, W, tone, p, r);
    // The side wall and its window light are parts of their own: a scene sorts them by the wall's far end,
    // so that someone who walks along the wall passes in front of it.
    const sides = side ? rig('side', [(p.side === 'left' ? -W : W) / 2, 0], side.body) : '', sideLights = side ? rig('sideLights', [(p.side === 'left' ? -W : W) / 2, 0], side.light) : '';
    return svg(Math.max(W / 2 + 30, side?.reach ?? 0) * 2, Math.max(H, side?.height ?? 0), sides + back + wall + top + street + rig('lights', [0, -GROUND], lights + signLight(t, p.seed % 2 ? -W * 0.26 : W * 0.26, L, W, GROUND, p.seed)) + sideLights);
  }

  /** The side wall of `p.side` and the roof above it, drawn toward the vanishing point. */
  function sideWall(p: GableHouseParams, W: number, eaves: number, gableH: number, tone: typeof m.wall, r: Rnd) {
    const dir = p.side === 'left' ? -1 : 1, x0 = (dir * W) / 2, V: [number, number] = [p.vanish[0], -p.vanish[1]];
    /** A point of the front corner line at height y, `u` of the way along the wall. */
    const at = (u: number, y: number, x = x0): [number, number] => [x + u * p.recede * (V[0] - x), y + u * p.recede * (V[1] - y)];
    const quad = (u1: number, u2: number, y1: number, y2: number, fill: string, a = {}) => {
      const pts = [at(u1, y1), at(u2, y1), at(u2, y2), at(u1, y2)];
      return path('M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z', fill, a);
    };
    const band = (y: number, h: number, fill: string) => quad(0, 1, y, y + h, fill);
    let s = quad(0, 1, eaves, 0, tone.shade), light = '';
    // weathered plaster, a plinth and the cornices of each floor
    s += times(6, () => { const u = between(r, 0.05, 0.8), y = between(r, eaves + 40, -80); return quad(u, u + between(r, 0.08, 0.18), y, y + between(r, 14, 40), tone.base, { opacity: o.glow }); });
    s += band(-46, 46, m.stone.shade) + band(-GROUND - 7, 13, m.stone.base);
    for (let f = 1; f < p.floors; f++) s += band(eaves + f * p.floorHeight, 10, tone.base);
    // windows, darker and narrower than on the front because they are seen at a slant
    const nb = Math.max(1, Math.round(p.sideBays));
    for (let f = 0; f < p.floors; f++) {
      const y1 = eaves + f * p.floorHeight + 42, y2 = y1 + p.floorHeight - 77;
      for (let b = 0; b < nb; b++) {
        const c = (b + 0.5) / nb, hw = 0.24 / nb, lit = r() < p.lit;
        s += quad(c - hw - 0.05 / nb, c + hw + 0.05 / nb, y1 - 10, y2 + 6, m.stone.base);
        s += quad(c - hw, c + hw, y1, y2, lit ? t.color.windowLit : t.color.skyTop);
        if (lit) { s += quad(c - hw, c + hw, y1, y1 + (y2 - y1) * 0.3, t.color.glow); light += quad(c - hw - 0.04 / nb, c + hw + 0.04 / nb, y1 - 8, y2 + 8, t.color.glow, { opacity: o.glass }); }
        else s += quad(c - hw, c + hw, y1 + (y2 - y1) * 0.5, y2, t.color.skyBottom, { opacity: o.glow });
        s += line(`M${at(c, y1).map((v) => v.toFixed(1)).join(' ')}L${at(c, y2).map((v) => v.toFixed(1)).join(' ')}`, m.paper.base, 3);
        s += quad(c - hw - 0.06 / nb, c + hw + 0.06 / nb, y2 + 4, y2 + 12, m.snow.light);
      }
    }
    if (p.sideShop) {
      const door = t.coats[(p.facade + 3) % 4];
      s += quad(0.12, 0.56, -210, -52, door.shade) + quad(0.14, 0.54, -200, -60, t.color.windowLit) + quad(0.14, 0.54, -200, -150, t.color.glow);
      s += quad(0.33, 0.35, -200, -60, door.base) + quad(0.68, 0.86, -176, 0, door.shade) + quad(0.7, 0.84, -168, 0, door.base);
      light += quad(0.08, 0.6, -230, -30, t.color.glow, { opacity: o.glass }) + quad(0.6, 0.94, -200, -120, t.color.glow, { opacity: o.glass });
      s += quad(0.1, 0.58, -224, -212, m.snow.light);
    }
    // the corner, lit a little from the square
    s += quad(0, 0.02, eaves, 0, tone.base);
    // roof: from the eave up to the ridge, both running toward the vanishing point
    const ridge: [number, number] = p.gable === 'mansard' ? [dir * (W / 2 - 78), eaves - gableH] : [0, eaves - gableH + 14];
    const e0 = at(0, eaves), e1 = at(1, eaves), r0 = ridge, r1 = at(1, ridge[1], ridge[0]);
    const roof = `M${e0.join(' ')}L${r0.join(' ')}L${r1.map((v) => v.toFixed(1)).join(' ')}L${e1.map((v) => v.toFixed(1)).join(' ')}Z`;
    // snow lies on the roof; the tiles only show in a few streaks running up the slope
    s += path(roof, m.snow.shade) + clipped('side', path(roof, m.snow.shade), times(6, (i) => {
      const u = (i + 0.3 + r() * 0.4) / 6, a = at(u, eaves), b = at(u, ridge[1], ridge[0]);
      return line(`M${a.map((v) => v.toFixed(1)).join(' ')}L${b.map((v) => v.toFixed(1)).join(' ')}`, m.roof.shade, 6 * (1 - u * p.recede), { opacity: o.glow });
    }) + path(`M${r0.join(' ')}L${r1.map((v) => v.toFixed(1)).join(' ')}L${at(1, (ridge[1] * 2 + eaves) / 3, ridge[0] * 0.67 + x0 * 0.33).map((v) => v.toFixed(1)).join(' ')}L${[ridge[0] * 0.67 + x0 * 0.33, (ridge[1] * 2 + eaves) / 3].join(' ')}Z`, m.snow.light));
    s += line(`M${e0.join(' ')}L${e1.map((v) => v.toFixed(1)).join(' ')}`, m.roof.shade, 12) + line(`M${(e0[0]).toFixed(1)} ${(e0[1] - 5).toFixed(1)}L${e1[0].toFixed(1)} ${(e1[1] - 5).toFixed(1)}`, m.snow.light, 8);
    s += icicles(Math.min(e0[0], e1[0]), Math.max(e0[1], e1[1]) + 4, Math.abs(e1[0] - e0[0]), 12, m.snow.base, r);
    const xs = [e1[0], r1[0], at(1, 0)[0]], ys = [e1[1], r1[1], ridge[1]];
    return { body: s, light, reach: Math.max(...xs.map(Math.abs)) + 20, height: -Math.min(...ys) + 40 };
  }


  function gableOutline(kind: GableHouseParams['gable'], L: number, W: number, y0: number, h: number): Outline {
    const out: Outline = { data: '', open: '', ledges: [], slopes: [], balls: [] };
    if (kind === 'mansard') return { ...out, data: d`L${-L} ${y0}` };
    if (kind === 'stepped') {
      const n = 5, dx = (W * 0.4) / n, dy = h / (n + 0.4);
      let up = d`M${L} ${y0}`, down = '';
      for (let i = 0; i < n; i++) {
        const x = L + i * dx, y = y0 - (i + 1) * dy;
        // each step swings up in a small scroll before the next riser
        up += d`V${y + 12}Q${x + dx * 0.15} ${y} ${x + dx} ${y}`;
        out.ledges.push([x + dx * 0.15, y + 2, dx * 0.85], [-x - dx, y + 2, dx * 0.85]);
        down = d`H${-x - dx}Q${-x - dx * 0.15} ${y} ${-x} ${y + 12}V${i ? y + dy : y0}` + down;
        if (i === 1 || i === 3) out.balls.push([x + 9, y + 4], [-x - 9, y + 4]);
      }
      const tx = L + n * dx;
      up += d`V${y0 - h + 8}Q0 ${y0 - h - 18} ${-tx} ${y0 - h + 8}V${y0 - n * dy}`;
      out.open = up + down;
      out.ledges.push([tx + 8, y0 - h - 1, -2 * tx - 16]);
      out.balls.push([0, y0 - h - 2]);
    } else if (kind === 'bell') {
      const a = L, y1 = y0 - h * 0.34, y2 = y0 - h * 0.74;
      out.open = d`M${a} ${y0}V${y0 - 22}C${a + W * 0.14} ${y0 - 26} ${a + W * 0.04} ${y1} ${a + W * 0.17} ${y1}`
        + d`C${a + W * 0.3} ${y1 - 8} ${a + W * 0.2} ${y2} ${a + W * 0.33} ${y2}V${y2 - 14}Q0 ${y0 - h - 34} ${-a - W * 0.33} ${y2 - 14}V${y2}`
        + d`C${-a - W * 0.2} ${y2} ${-a - W * 0.3} ${y1 - 8} ${-a - W * 0.17} ${y1}C${-a - W * 0.04} ${y1} ${-a - W * 0.14} ${y0 - 26} ${-a} ${y0 - 22}V${y0}`;
      out.slopes.push(d`M${a + W * 0.35} ${y2 - 20}Q0 ${y0 - h - 36} ${-a - W * 0.35} ${y2 - 20}`);
      out.ledges.push([a + W * 0.07, y1 + 2, W * 0.13], [-a - W * 0.2, y1 + 2, W * 0.13], [a - 2, y0 - 22, 26], [-a - 24, y0 - 22, 26]);
      out.balls.push([a + 9, y0 - 22], [-a - 9, y0 - 22], [a + W * 0.13, y1], [-a - W * 0.13, y1], [0, y0 - h + 3]);
    } else {
      out.open = d`M${L} ${y0}L${-24} ${y0 - h + 16}V${y0 - h}H24V${y0 - h + 16}L${-L} ${y0}`;
      out.slopes.push(d`M${L} ${y0 - 4}L-27 ${y0 - h + 14}`, d`M27 ${y0 - h + 14}L${-L} ${y0 - 4}`);
      out.ledges.push([-26, y0 - h, 52]);
      out.balls.push([0, y0 - h]);
    }
    out.data = 'L' + out.open.slice(1);
    return out;
  }

  function townWindow(cx: number, top: number, w: number, h: number, lit: boolean, quoins: boolean, tone: typeof m.wall, r: Rnd) {
    const x = cx - w / 2;
    let s = rect(x - 8, top - 6, w + 22, h + 20, tone.shade); // cast shadow
    if (quoins) s += times(4, (i) => rect(x - (i % 2 ? 19 : 13), top + i * (h / 4), w + (i % 2 ? 38 : 26), h / 4 - 4, i % 2 ? m.stone.base : m.stone.light, 1));
    s += rect(x - 10, top - 10, w + 20, h + 16, m.stone.base) + rect(x - 10, top - 10, 5, h + 16, m.stone.light) + rect(x - 10, top - 10, w + 20, 5, m.stone.light);
    s += path(d`M${cx - 9} ${top - 15}h18l-4 17h-10Z`, m.stone.light);
    s += rect(x, top, w, h, lit ? t.color.windowLit : t.color.skyTop);
    if (lit) {
      s += rect(x, top, w, h * 0.3, t.color.glow) + rect(x, top + h * 0.3, w, h * 0.16, t.color.glow, 0, { opacity: o.glow });
      const c = pick(r, [m.paper, t.facades[4], t.coats[0], m.ceramic]);
      if (r() < 0.75) {
        s += path(d`M${x} ${top}h${w * 0.46}q${-w * 0.06} ${h * 0.45} ${-w * 0.42} ${h * 0.62}l-2 ${h * 0.38}h${-w * 0.02}Z`, c.base) + path(d`M${x + w} ${top}h${-w * 0.46}q${w * 0.06} ${h * 0.45} ${w * 0.42} ${h * 0.62}l2 ${h * 0.38}h${w * 0.02}Z`, c.shade);
        s += line(d`M${x + w * 0.16} ${top + 4}q-1 ${h * 0.36} -${w * 0.12} ${h * 0.5}M${x + w * 0.3} ${top + 4}q-3 ${h * 0.3} -${w * 0.17} ${h * 0.46}`, c.shade, 1.6);
      }
      const kind = r(), other = windowLife(t, kind, cx, top, w, h, Math.round(cx));
      if (other !== null) s += other;
      else if (kind < 0.36) { // advent star
        s += line(d`M${cx} ${top}v${h * 0.3}`, m.iron.base, 1.2) + path(star(cx, top + h * 0.42, 21, 9, 7), m.falu.base) + path(star(cx, top + h * 0.42, 16, 7, 7), t.accents[0]) + circle(cx, top + h * 0.42, 6, t.color.bulb);
      } else if (kind < 0.78) { // electric advent candles
        const by = top + h - 5;
        s += path(d`M${cx - 26} ${by}L${cx} ${by - 22}L${cx + 26} ${by}h-7L${cx} ${by - 15}L${cx - 19} ${by}Z`, m.falu.base);
        s += times(7, (i) => { const k = i - 3, y = by - 22 + Math.abs(k) * 7; return rect(cx + k * 8 - 1.6, y - 15, 3.2, 16, m.paper.light) + ellipse(cx + k * 8, y - 19, 2.2, 4, t.color.bulb) + circle(cx + k * 8, y - 18, 6, t.color.bulb, { opacity: o.glow }); });
      } else if (kind < 0.9) { // someone looking out
        const by = top + h;
        if (t.people === 'storybook') s += path(d`M${cx - 20} ${by}q0 -38 20 -38t20 38Z`, m.woodDark.base) + circle(cx, by - 48, 12, m.woodDark.base);
        else { // against the light: head, neck and sloping shoulders, with a lit edge toward the room
          const q = Math.round(cx) % 2 ? 1 : -1, bust = d`M${cx - 21} ${by}C${cx - 21} ${by - 20} ${cx - 17} ${by - 27} ${cx - 5} ${by - 31}V${by - 38}C${cx - 10} ${by - 43} ${cx - 10} ${by - 60} ${cx + q} ${by - 61}C${cx + 10} ${by - 60} ${cx + 10} ${by - 43} ${cx + 5} ${by - 38}V${by - 31}C${cx + 17} ${by - 27} ${cx + 21} ${by - 20} ${cx + 21} ${by}Z`;
          s += (q > 0 ? path(d`M${cx - 10} ${by - 49}C${cx - 12} ${by - 64} ${cx + 12} ${by - 66} ${cx + 10} ${by - 48}C${cx + 14} ${by - 38} ${cx + 12} ${by - 30} ${cx + 9} ${by - 27}H${cx - 10}C${cx - 13} ${by - 33} ${cx - 12} ${by - 40} ${cx - 10} ${by - 49}Z`, m.woodDark.shade) : '') + path(bust, m.woodDark.base) + path(d`M${cx + 3} ${by - 30}C${cx + 14} ${by - 27} ${cx + 21} ${by - 20} ${cx + 21} ${by}H${cx + 8}C${cx + 10} ${by - 14} ${cx + 8} ${by - 24} ${cx + 3} ${by - 30}Z`, m.woodDark.shade) + line(d`M${cx - 20} ${by - 4}C${cx - 19} ${by - 20} ${cx - 15} ${by - 26} ${cx - 6} ${by - 30}M${cx - 7.6} ${by - 45}C${cx - 8.6} ${by - 54} ${cx - 5} ${by - 59} ${cx} ${by - 60}`, m.woodDark.light, 1.4);
        }
      } else s += path(d`M${cx - 9} ${top + h}v-15h18v15Z`, m.pot.base) + times(7, (i) => ellipse(cx + (i - 3) * 5, top + h - 24 - (i % 3) * 7, 5, 9, i % 2 ? m.leaf.shade : m.leaf.base));
    } else {
      s += rect(x, top + h * 0.5, w, h * 0.5, t.color.skyBottom, 0, { opacity: o.glow });
      s += path(d`M${x} ${top + h * 0.7}L${x + w * 0.8} ${top}h${w * 0.2}v${h * 0.1}L${x} ${top + h}Z`, t.color.glass, { opacity: o.glass });
    }
    s += rect(x, top, w, 5, t.color.ink, 0, { opacity: o.shadow });
    // casement
    s += rect(cx - 3, top, 6, h, m.paper.base) + rect(cx + 1, top, 2, h, m.paper.shade);
    for (const k of [0.34, 0.67]) s += rect(x, top + h * k, w, 3, m.paper.base);
    s += line(d`M${x + 1.5} ${top + 1.5}h${w - 3}v${h - 3}h${3 - w}Z`, m.paper.base, 3);
    for (const k of [0.34, 0.67]) for (const c of [0, 1]) if (r() < 0.6) s += path(d`M${x + 3 + c * (w / 2)} ${top + h * k}v-7q4 6 13 7Z`, m.snow.light); // frost corners
    s += rect(x - 15, top + h + 4, w + 30, 8, m.stone.light) + rect(x - 15, top + h + 9, w + 30, 4, m.stone.shade) + snowCap(x - 14, top + h + 5, w + 28, 8, m.snow, r);
    const light = lit ? rect(x - 12, top - 8, w + 24, h + 18, t.color.glow, 6, { opacity: o.glass }) : '';
    return { body: s, light };
  }

  function mansard(L: number, W: number, y0: number, h: number, lit: number, r: Rnd) {
    const shape = path(d`M${L - 8} ${y0}L${L + 34} ${y0 - h * 0.68}L${L + 78} ${y0 - h}H${-L - 78}L${-L - 34} ${y0 - h * 0.68}L${-L + 8} ${y0}Z`, m.roof.base);
    let tiles = rect(-L - 60, y0 - h, 80, h, m.roof.shade);
    tiles += times(13, (row) => times(W / 15 + 2, (i) => line(d`M${L + i * 15 + (row % 2) * 7.5 - 10} ${y0 - row * 15 - 4}q7.5 8 15 0`, (i + row) % 4 ? m.roof.shade : m.roof.light, 1.8)));
    tiles += path(d`M${L} ${y0 - h}H${-L}V${y0 - h * 0.74}q-30 16 -56 2t-60 8t-62 -6t-58 9t-66 -8T${L} ${y0 - h * 0.7}Z`, m.snow.shade) + path(d`M${L} ${y0 - h}H${-L}V${y0 - h * 0.79}q-30 14 -56 2t-60 8t-62 -6t-58 9t-66 -8T${L} ${y0 - h * 0.76}Z`, m.snow.base);
    let s = shape + clipped('m', shape, tiles);
    s += rect(L + 72, y0 - h - 4, W - 144, 8, m.snow.light, 4);
    for (const k of [-1, 1]) {
      const x = k * W * 0.2, y = y0 - 14;
      s += rect(x - 30, y - 84, 60, 84, m.stone.base) + rect(x + 22, y - 84, 8, 84, m.stone.shade) + rect(x - 21, y - 74, 42, 66, r() < lit ? t.color.windowLit : t.color.skyBottom)
        + line(d`M${x} ${y - 74}v66M${x - 21} ${y - 42}h42`, m.paper.base, 3) + path(d`M${x - 40} ${y - 82}L${x} ${y - 116}L${x + 40} ${y - 82}Z`, m.roof.shade)
        + line(d`M${x - 40} ${y - 85}L${x} ${y - 119}L${x + 40} ${y - 85}`, m.snow.light, 9) + snowCap(x - 26, y - 7, 52, 6, m.snow, r);
    }
    return s + rect(L - 12, y0 - 6, W + 24, 14, m.stone.light) + rect(L - 12, y0 + 3, W + 24, 6, m.stone.shade) + snowCap(L - 12, y0 - 5, W + 24, 12, m.snow, r) + icicles(L, y0 + 8, W, 20, m.snow.base, r);
  }

  function groundFloor(L: number, W: number, tone: typeof m.wall, p: GableHouseParams, r: Rnd) {
    const G = -GROUND;
    let s = rect(L, G, W, GROUND, tone.shade, 0, { opacity: o.shadow });
    s += rect(L, -46, W, 46, m.stone.shade) + times(W / 42, (i) => rect(L + i * 42 + 1, -45, 39, 21, i % 3 ? m.stone.shade : m.stone.base) + rect(L + i * 42 - 18, -23, 39, 22, i % 2 ? m.stone.base : m.stone.shade, 0, { opacity: o.glow }));
    // sandstone portal
    const px = p.seed % 2 ? -W * 0.26 : W * 0.26;
    s += path(d`M${px - 58} 0V-176Q${px} -252 ${px + 58} -176V0Z`, m.stone.base) + path(d`M${px - 58} 0V-176Q${px - 34} -216 ${px} -214v14Q${px - 46} -196 ${px - 46} -164V0Z`, m.stone.light);
    s += times(7, (i) => { const a = Math.PI * (0.12 + (i * 0.76) / 6); return line(d`M${px - 42 * Math.cos(a)} ${-150 - 46 * Math.sin(a)}L${px - 56 * Math.cos(a)} ${-158 - 56 * Math.sin(a)}`, m.stone.shade, 2); });
    const door = t.coats[(p.facade + 3) % 4];
    s += path(d`M${px - 42} 0V-160Q${px} -214 ${px + 42} -160V0Z`, door.shade) + rect(px - 40, -154, 38, 154, door.base) + rect(px + 2, -154, 38, 154, door.base);
    s += path(d`M${px - 37} -160Q${px} -205 ${px + 37} -160Z`, t.color.windowLit) + line(d`M${px} -160v-21M${px} -160l-22 -14M${px} -160l22 -14`, m.paper.shade, 2.4);
    for (const k of [-21, 21]) s += times(3, (i) => rect(px + k - 13, -146 + i * 48, 26, 38, door.shade, 2) + rect(px + k - 10, -143 + i * 48, 22, 33, door.light, 2));
    s += circle(px - 5, -74, 2.6, m.metal.light) + circle(px + 5, -74, 2.6, m.metal.base);
    s += wreath(px, -116, 20, r) + rect(px - 54, -8, 108, 8, m.stone.light) + snowCap(px - 54, -8, 24, 5, m.snow, r);
    // lanterns beside the portal
    for (const k of [-74, 74]) if (Math.abs(px + k) < W / 2 - 12) s += circle(px + k, -170, 26, t.color.glow, { opacity: o.glass }) + path(d`M${px + k - 8} -182h16l-3 24h-10Z`, t.color.bulb) + line(d`M${px + k - 8} -182h16l-3 24h-10ZM${px + k} -190v8`, m.iron.base, 2.4);

    // shop window
    const sx = -px * 0.94, sw = W * 0.46, st = -202;
    s += rect(sx - sw / 2 - 9, st - 9, sw + 18, 166, door.shade) + rect(sx - sw / 2 - 9, st - 9, sw + 18, 6, door.light) + rect(sx - sw / 2, st, sw, 146, t.color.windowLit) + rect(sx - sw / 2, st, sw, 50, t.color.glow);
    for (const y of [-112, -60]) {
      s += rect(sx - sw / 2, y, sw, 4, m.wood.shade);
      let x = sx - sw / 2 + 7;
      while (x < sx + sw / 2 - 16) {
        const c = pick(r, t.accents), w = between(r, 8, 17), h = between(r, 14, 36), k = r();
        s += k < 0.4 ? rect(x, y - h, w, h, c, 1.5) + line(d`M${x + w / 2} ${y - h}v${h}M${x} ${y - h * 0.55}h${w}`, m.ceramic.light, 1.8)
          : k < 0.7 ? path(d`M${x} ${y}v${-h * 0.6}q0 -5 ${w * 0.32} -7v${-h * 0.25}h${w * 0.36}v${h * 0.25}q${w * 0.32} 2 ${w * 0.32} 7v${h * 0.6}Z`, c)
          : circle(x + w / 2, y - w / 2, w / 2, c) + circle(x + w * 0.36, y - w * 0.64, w * 0.12, m.ceramic.light);
        x += w + between(r, 3, 8);
      }
    }
    s += times(4, (i) => { const x = sx - sw / 2 + (sw * (i + 0.5)) / 4; return line(d`M${x} ${st}v${12 + (i % 2) * 12}`, m.iron.base, 1) + path(star(x, st + 20 + (i % 2) * 12, 10, 4.4, 5), m.ceramic.light); });
    s += rect(sx - 2.5, st, 5, 146, door.base) + path(d`M${sx - sw / 2} ${st + 118}L${sx + sw * 0.2} ${st}h22L${sx - sw / 2} ${st + 140}Z`, t.color.glass, { opacity: o.glass });
    // striped awning
    const aw = sw + 32, ax = sx - aw / 2, n = Math.round(aw / 22), q = aw / n;
    if (t.theme !== 'pastel') s += shopSign(t, sx, sw, st, p.seed, door, r, p.shop || undefined);
    else s += times(n, (i) => path(d`M${ax + 10 + (i * (aw - 20)) / n} ${st - 34}h${(aw - 20) / n}L${ax + (i + 1) * q} ${st + 14}q${-q / 2} 15 ${-q} 0Z`, i % 2 ? m.ceramic.base : t.coats[p.facade % 4].base));
    if (t.theme === 'pastel') s += snowCap(ax + 10, st - 33, aw - 20, 10, m.snow, r);

    // fir garland with bulbs along the whole cornice
    const y = G + 6;
    s += rect(L - 5, G - 7, W + 10, 13, m.stone.light) + rect(L - 5, G + 2, W + 10, 6, m.stone.shade) + snowCap(L - 5, G - 6, W + 10, 9, m.snow, r);
    const swags = Math.max(2, Math.round(W / 88)), sl = W / swags;
    s += times(swags, (i) => {
      const x = L + i * sl, pts = hang(x, y, x + sl, y, 13, 18);
      return line(hangLine(x, y, x + sl, y, 13), m.fir.shade, 9) + pts.map(([a, b], j) => line(d`M${a - 4} ${b + between(r, 2, 8)}L${a} ${b}L${a + 4} ${b + between(r, 2, 8)}`, j % 2 ? m.fir.base : m.fir.light, 2.6)).join('')
        + (t.theme === '1900s' ? [] : pts.filter((_, j) => j % 3 === 1)).map(([a, b], j) => { const c = t.theme === 'pastel' ? t.color.bulb : bulbColor(t, j + i); return circle(a, b + 3, 7, t.theme === 'pastel' ? t.color.glow : c, { opacity: o.glow }) + circle(a, b + 3, t.theme === '1950s' ? 3.4 : 2.5, c); }).join('');
    });
    s += times(swags - 1, (i) => bow(L + (i + 1) * sl, y + 2));
    return s;
  }

  const bow = (x: number, y: number) => g(
    path(d`M${x} ${y}l-13 -8q-5 8 0 15ZM${x} ${y}l13 -8q5 8 0 15Z`, t.accents[0]) + path(d`M${x - 1} ${y}l-9 24 6 -3 4 5 2 -26ZM${x + 1} ${y}l9 24 -6 -3 -4 5Z`, m.falu.base) + circle(x, y, 4, m.falu.light));

  function wreath(x: number, y: number, size: number, r: Rnd) {
    return circle(x, y, size, 'none', { stroke: m.fir.shade, 'stroke-width': 9 })
      + times(28, (i) => { const a = (i / 28) * Math.PI * 2; const q = size + between(r, -5, 7); return line(d`M${x + size * Math.cos(a)} ${y + size * Math.sin(a)}L${x + q * Math.cos(a + 0.35)} ${y + q * Math.sin(a + 0.35)}`, i % 2 ? m.fir.light : m.fir.base, 3); })
      + times(6, (i) => circle(x + size * Math.cos(i * 1.05 + 0.4), y + size * Math.sin(i * 1.05 + 0.4), 2.8, i % 2 ? t.accents[0] : t.color.bulb)) + bow(x, y + size);
  }

  return { gableHouse };
}
