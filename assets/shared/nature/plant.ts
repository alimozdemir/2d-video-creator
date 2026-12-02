import type { StyleTokens } from '../../../styles/schema.ts';
import { between, d, ellipse, g, line, path, rect, rig, rng, svg, times } from '../../kit.ts';

/** Monstera in a glazed pot on a wooden stand. */
export interface PlantParams { /** Overall height in cm. */ size: number; leaves: number; stand: boolean; seed: number }
export const defaults: PlantParams = { size: 90, leaves: 13, stand: true, seed: 1 };

export function plantArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity, q = t.proportions.chunk;

  function plant(params: Partial<PlantParams> = {}): string {
    const p = { ...defaults, ...params };
    const r = rng(p.seed), k = p.size / 90, c = m.pot, lift = p.stand ? -10 : 0;
    let s = ellipse(0, -0.6, 18, 2.2, t.color.ink, { opacity: o.shadow });
    if (p.stand) s += line('M-9 -14L-12 -1M9 -14L12 -1', m.wood.base, 2.2 * q) + line('M-3 -12V-1M4 -12V-1', m.wood.shade, 1.8 * q) + rect(-13, -15, 26, 3, m.wood.light, 1);
    s += path(d`M-12 ${lift - 25}H12L9 ${lift - 2}Q8 ${lift} 6 ${lift}H-6Q-8 ${lift} -9 ${lift - 2}Z`, c.base) + path(d`M5 ${lift - 25}H12L9 ${lift - 2}Q8 ${lift} 6 ${lift}H2Q5 ${lift - 10} 5 ${lift - 25}Z`, c.shade) + line(d`M-9 ${lift - 21}L-7.400 ${lift - 6}`, c.light, 1.4);
    s += times(7, (i) => path(d`M${-10.4 + i * 3} ${lift - 13}l1.500 -3 1.500 3 -1.500 3Z`, m.ceramic.light)) + rect(-13.4, lift - 28, 26.8, 4.6, c.light, 1.4) + rect(5, lift - 28, 8.4, 4.6, c.base, 1.4) + ellipse(0, lift - 27.6, 11.4, 1.6, m.woodDark.shade);
    const y0 = lift - 28, reach = 90 + y0 - 11;
    const order = Array.from({ length: p.leaves }, (_, i) => i / Math.max(1, p.leaves - 1));
    let leaves = '';
    // outer leaves first, upright ones last so the crown reads in front
    order.sort((a, b) => Math.abs(b - 0.5) - Math.abs(a - 0.5)).forEach((u) => {
      const a = -Math.PI * (0.08 + u * 0.84), h = reach * between(r, 0.5, 1), x = Math.cos(a) * 17 * between(r, 0.7, 1.1), y = y0 - 8 + Math.sin(a) * (h - 8);
      const size = between(r, 8, 11.5), turn = Math.cos(a) * 75 + between(r, -14, 14);
      leaves += line(d`M${x * 0.12} ${y0}Q${x * 0.2} ${y * 0.6 + y0 * 0.4} ${x} ${y}`, m.leaf.shade, 1.1) + g(leaf(size, r() < 0.45), { transform: d`translate(${x} ${y}) rotate(${turn})` });
    });
    return svg(74 * k, 96 * k, g(s + rig('foliage', [0, y0], leaves), { transform: d`scale(${k})` }));
  }

  /** Split leaf growing upward from its stem joint at the origin. */
  function leaf(n: number, bright: boolean) {
    const c = m.leaf, half = (x: 1 | -1) => d`M0 ${n * 0.2}C${x * n * 0.5} ${n * 0.55} ${x * n} ${n * 0.1} ${x * n * 0.92} ${-n * 0.3}L${x * n * 0.42} ${-n * 0.24}L${x * n * 0.88} ${-n * 0.5}Q${x * n * 0.82} ${-n * 0.72} ${x * n * 0.7} ${-n * 0.86}L${x * n * 0.34} ${-n * 0.58}L${x * n * 0.58} ${-n * 1.02}Q${x * n * 0.34} ${-n * 1.3} 0 ${-n * 1.5}Z`;
    return path(half(-1), bright ? c.light : c.base) + path(half(1), bright ? c.base : c.shade) + line(d`M0 ${n * 0.2}V${-n * 1.35}M0 ${-n * 0.1}L${-n * 0.6} ${-n * 0.1}M0 ${-n * 0.4}L${-n * 0.52} ${-n * 0.62}M0 ${-n * 0.1}L${n * 0.6} ${-n * 0.1}M0 ${-n * 0.4}L${n * 0.52} ${-n * 0.62}`, bright ? c.shade : c.light, 0.45);
  }

  return { plant };
}
