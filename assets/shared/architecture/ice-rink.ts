import type { StyleTokens } from '../../../styles/schema.ts';
import { between, clipped, d, ellipse, line, path, rng, svg, times } from '../../kit.ts';

/**
 * Round ice rink on a raised podium, seen at a slant. The origin is the foot of the podium's front edge,
 * so `rinkCenter` gives the height of the ice center above it. Angles: 0 is right, -90 is toward the viewer.
 */
export interface IceRinkParams { /** Ice radius. */ radius: number; /** Width of the wooden deck around the ice. */ deck: number; /** How flat the circle looks: 0.36 means a depth of 100 cm is drawn 36 cm high. */ tilt: number; /** Openings with ramps, in degrees. */ gates: number[]; seed: number }
export const defaults: IceRinkParams = { radius: 850, deck: 50, tilt: 0.36, gates: [-153, -27], seed: 1 };
export const RISER = 22;

export function iceRinkArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;

  function iceRink(params: Partial<IceRinkParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed), R = p.radius, O = R + p.deck, k = p.tilt, cy = -(RISER + k * O);
    const at = (radius: number, deg: number): [number, number] => [radius * Math.cos((deg * Math.PI) / 180), cy - k * radius * Math.sin((deg * Math.PI) / 180)];
    /** Curve along a circle of the rink, from one angle to another. */
    const arc = (radius: number, a: number, b: number) => { const [x0, y0] = at(radius, a), [x1, y1] = at(radius, b); return d`M${x0} ${y0}A${radius} ${radius * k} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 0 : 1} ${x1} ${y1}`; };

    let s = ellipse(0, cy + RISER, O + 24, k * O, t.color.ink, { opacity: o.shadow });
    // ramps with rubber mats
    s += p.gates.map((g) => {
      const q = (radius: number, deg: number, drop: number) => { const [x, y] = at(radius, deg); return d`${x} ${y + drop}`; };
      return path(`M${q(O - 2, g - 11.5, 0)}L${q(O + 120, g - 10.5, RISER)}L${q(O + 120, g + 10.5, RISER)}L${q(O - 2, g + 11.5, 0)}Z`, m.granite.shade) + times(9, (i) => line(`M${q(O + 6 + i * 13, g - 11, (RISER * i) / 9)}L${q(O + 6 + i * 13, g + 11, (RISER * i) / 9)}`, m.granite.base, 2.2)) + [-11.4, 11.4].map((e) => line(`M${q(O + 2, g + e, 2)}L${q(O + 120, g + e * 0.92, RISER)}`, m.snow.base, 7)).join('');
    }).join('');
    // podium: riser, deck planks, ice
    s += path(d`M${-O} ${cy}A${O} ${k * O} 0 0 0 ${O} ${cy}V${cy + RISER}A${O} ${k * O} 0 0 1 ${-O} ${cy + RISER}Z`, m.woodDark.base) + times(120, (i) => { const a = -180 + i * 1.5, [x, y] = at(O, a); return line(d`M${x} ${y + 2}v${RISER - 3}`, i % 5 ? m.woodDark.shade : m.woodDark.light, 1.2); });
    s += line(d`M${-O} ${cy + RISER}A${O} ${k * O} 0 0 0 ${O} ${cy + RISER}`, m.snow.base, 5) + line(d`M${-O} ${cy + RISER - 1.5}A${O} ${k * O} 0 0 0 ${O} ${cy + RISER - 1.5}`, m.snow.light, 2.4);
    s += ellipse(0, cy, O, k * O, m.wood.base) + times(240, (i) => { const a = i * 1.5, [x0, y0] = at(R, a), [x1, y1] = at(O, a); return line(d`M${x0} ${y0}L${x1} ${y1}`, i % 7 ? m.wood.shade : m.wood.light, 1.4); });
    s += line(d`M${-O + 2} ${cy}A${O - 2} ${k * (O - 2)} 0 0 0 ${O - 2} ${cy}`, m.wood.light, 2.4);
    s += times(70, () => { const a = between(r, 0, 360); if (p.gates.some((g) => Math.abs(((a - g + 540) % 360) - 180) < 14)) return ''; const b = a + between(r, 3, 9); return line(arc(between(r, R + 14, O - 8), a, b), m.snow.base, between(r, 3, 8)) ; });
    s += ellipse(0, cy + 2, R + 5, k * (R + 5), m.ice.shade) + ellipse(0, cy + 1, R + 2, k * (R + 2), m.snow.light);
    const ice = ellipse(0, cy, R - 2, k * (R - 2), m.ice.base);
    let marks = '';
    // long worn lanes, crossing edges, small turns and scraped snow
    marks += times(230, () => { const radius = between(r, 210, R - 22), a = between(r, 0, 360); return line(arc(radius, a, a + between(r, 8, 46)), r() < 0.6 ? m.snow.light : m.ice.shade, between(r, 0.7, 1.5), r() < 0.6 ? { opacity: o.glow } : { opacity: o.shadow }); });
    marks += times(150, () => { const radius = between(r, 230, R - 60), a = between(r, 0, 360), [x0, y0] = at(radius, a), [x1, y1] = at(radius + between(r, -70, 70), a + between(r, 5, 13)), [xm, ym] = at(radius + between(r, -14, 14), a + 5); return line(d`M${x0} ${y0}Q${xm} ${ym} ${x1} ${y1}`, m.snow.light, between(r, 0.8, 1.6), { opacity: o.glow }); });
    marks += times(26, () => { const [x, y] = at(between(r, 230, R - 60), between(r, 0, 360)), q = between(r, 12, 30); return line(d`M${x - q} ${y}A${q} ${q * k} 0 1 1 ${x} ${y + q * k}`, m.snow.light, 1.1, { opacity: o.glow }); });
    marks += times(90, () => { const a = between(r, 0, 360); return line(arc(between(r, R - 16, R - 5), a, a + between(r, 2, 8)), m.snow.light, between(r, 3, 8)); });
    return svg(O * 2 + 420, -cy + k * O + 12, s + ice + clipped('ice', ellipse(0, cy, R - 2, k * (R - 2), 'none'), marks));
  }

  return { iceRink };
}
