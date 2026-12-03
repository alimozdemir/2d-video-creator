/** Joints of the three builds, and the parts of clothing that every view needs. */
import type { StyleTokens, Tone } from '../../styles/schema.ts';
import { times } from '../kit.ts';
import type { Brush, Pt } from './brush.ts';
import type { Kind, Outfit } from './outfit.ts';

/** In cm above the ground, for someone 170 cm tall. Children are drawn at the same height and scaled. */
export interface Build { shoulder: number; shoulderX: number; chest: number; waist: number; hips: number; hipY: number; knee: number; ankle: number; eye: number; head: number; neck: number; neckW: number; elbow: number; wrist: number; arm: number }
export const builds: Record<Kind, Build> = {
  man: { shoulder: 139, shoulderX: 16.4, chest: 17.4, waist: 15, hips: 15.6, hipY: 88, knee: 47, ankle: 10, eye: 158.5, head: 1.07, neck: 145, neckW: 5.8, elbow: 106.5, wrist: 83.5, arm: 5.7 },
  woman: { shoulder: 138, shoulderX: 14, chest: 15, waist: 12.2, hips: 16, hipY: 89, knee: 47, ankle: 10, eye: 158.5, head: 1.05, neck: 145.5, neckW: 4.7, elbow: 107.5, wrist: 85, arm: 4.8 },
  child: { shoulder: 130, shoulderX: 14.4, chest: 16.4, waist: 16, hips: 17, hipY: 80, knee: 43, ankle: 11, eye: 152, head: 1.4, neck: 135.5, neckW: 5.8, elbow: 102, wrist: 82, arm: 5.8 },
};

export type At = [number, number];
export const lieOf = (a: readonly number[], z: readonly number[]) => (Math.atan2(z[0] - a[0], a[1] - z[1]) * 180) / Math.PI;

export function wardrobe(t: StyleTokens, b: Brush) {
  const m = t.material, o = t.shading.opacity;

  /** Marks woven into the cloth, between two heights. */
  function weave(w: Outfit, half: number, from: number, to: number): string {
    if (w.pattern === 'check') return times(Math.ceil((half * 2) / 8), (i) => b.sweep([[-half + i * 8, from], [-half + i * 8, to]], 1.6, m.ceramic.base, o.glass)) + times(Math.ceil((from - to) / 8), (i) => b.sweep([[-half, from - i * 8], [half, from - i * 8]], 1.6, t.color.ink, o.glass));
    if (w.pattern === 'herringbone') { let a = ''; for (let y = from, j = 0; y > to; y -= 2.6, j++) for (let x = -half; x < half; x += 3) a += b.dab(x, y, 1.6 * (Math.round((x + half) / 3) % 2 ? 1 : -1), -1.8, 0.4); return b.layer(a, w.coat.light, o.glow); }
    return '';
  }

  /** Rows of filling between seams. */
  const quilting = (half: number, from: number, to: number, tone: Tone, gap = 8.5) => times(Math.floor((from - to) / gap), (i) => { const y = from - (i + 1) * gap, line: Pt[] = [[-half, y + 1.4], [-half * 0.4, y - 0.3], [half * 0.4, y - 0.4], [half, y + 1.2]]; return b.soft(b.trace(line.map(([x, q]) => [x, q + 2.6] as Pt), 3.4), tone.light, 1, o.glow) + b.soft(b.trace(line.map(([x, q]) => [x, q - 0.6] as Pt), 3), t.color.ink, 1, o.glow) + b.sweep(line, 0.7, tone.shade); });

  /** One sleeve with its glove. `q` is the side it bends to, `dark` how far it is from the light. */
  function sleeve(w: Outfit, B: Build, sh: At, elbow: At, wrist: At, { q, dark, side = false, grip = false }: { q: 1 | -1; dark: number; side?: boolean; /** Fingers closed around something. */ grip?: boolean }) {
    const c = w.coat, r = B.arm + w.sleeve, ux = wrist[0] - elbow[0], uy = wrist[1] - elbow[1], l = Math.hypot(ux, uy) || 1, dir: At = [ux / l, uy / l], nr: At = [-dir[1], dir[0]], at = (a: number, z: number): Pt => [wrist[0] + dir[0] * a + nr[0] * z, wrist[1] + dir[1] * a + nr[1] * z];
    const lieU = lieOf(sh, elbow), lieF = lieOf(elbow, wrist), dl = Math.hypot(elbow[0] - sh[0], elbow[1] - sh[1]) || 1, u: At = [(elbow[0] - sh[0]) / dl, (elbow[1] - sh[1]) / dl], n: At = [-u[1] * q, u[0] * q], up = (a: number, z: number): Pt => [sh[0] + u[0] * a + n[0] * z, sh[1] + u[1] * a + n[1] * z];
    // the sleeve head runs into the shoulder: narrow at the seam, full over the arm. n points outward
    const head: Pt[] = side ? [up(-r * 0.95, 0), up(-r * 0.6, r * 0.75), up(r * 0.4, r * 1.02), up(dl * 0.6, r * 0.96), up(dl, r - 0.5), up(dl + r * 0.7, r * 0.5), up(dl + r * 0.85, 0), up(dl + r * 0.7, -r * 0.6), up(dl, -r + 0.5), up(dl * 0.6, -r * 0.96), up(r * 0.4, -r * 1.02), up(-r * 0.6, -r * 0.75)]
      : [up(-r * 1.06, -r * 0.5), up(-r * 0.72, r * 0.42), up(r * 0.1, r * 0.98), up(dl * 0.5, r * 1.02), up(dl, r - 0.5), up(dl + r * 0.7, r * 0.5), up(dl + r * 0.85, 0), up(dl + r * 0.7, -r * 0.6), up(dl, -r + 0.5), up(dl * 0.55, -r * 0.9), up(r * 0.9, -r * 0.94), up(-r * 0.1, -r * 0.9)];
    const puffed = (a: At, z: At, len: number) => !w.quilt ? '' : times(Math.floor(len / 8), (i) => { const k = (i + 0.8) * 8 / len, x = a[0] + (z[0] - a[0]) * k, y = a[1] + (z[1] - a[1]) * k, e = r * 1.1, nn: At = [-(z[1] - a[1]) / len, (z[0] - a[0]) / len], line: Pt[] = [[x - nn[0] * e, y - nn[1] * e], [x + (z[0] - a[0]) / len * 1.2, y + (z[1] - a[1]) / len * 1.2], [x + nn[0] * e, y + nn[1] * e]]; return b.soft(b.trace(line, 3), t.color.ink, 1, o.glow) + b.sweep(line, 0.7, c.shade); });
    const bend = b.crease([up(dl - 4, r * 0.9), up(dl - 1.2, r * 0.1), up(dl - 2.4, -r * 0.5)], 0.9, c) + b.crease([up(dl * 0.5, -r * 0.9), up(dl * 0.62, -r * 0.2), up(dl * 0.6, r * 0.3)], 0.8, c);
    const upper = b.form(head, { tone: c, size: 2.2, folds: 0.22, lie: lieU, lift: -dark, glaze: true, over: (w.quilt ? puffed(sh, elbow, dl) : bend) + (w.yoke ? b.layer(b.poly([up(-r * 2, -r * 2), up(-r * 2, r * 2), up(dl * 0.34, r * 2), up(dl * 0.34, -r * 2)]), w.yoke) + b.soft(b.trace([up(-r, -r * 0.8), up(dl * 0.34, -r * 0.8)], r), t.color.ink, 1, o.shadow) + b.soft(b.trace([up(-r, r * 0.5 * q), up(dl * 0.34, r * 0.5 * q)], r * 0.5), m.ceramic.light, 1, o.glass) + b.sweep([up(dl * 0.34, -r * 1.2), up(dl * 0.36, 0), up(dl * 0.34, r * 1.2)], 1, c.shade) : '') });
    const fp: Pt[] = (() => { const rr = r - 0.4, e = r - 1.3, E = (a: number, z: number): Pt => [elbow[0] + dir[0] * a + nr[0] * z, elbow[1] + dir[1] * a + nr[1] * z]; return [E(-rr * 0.9, 0), E(-rr * 0.6, rr * 0.7), E(0, rr), E(l * 0.5, rr * 0.95), E(l - 1, e), E(l - 1, -e), E(l * 0.5, -rr * 0.95), E(0, -rr), E(-rr * 0.6, -rr * 0.7)]; })();
    const fore = b.form(fp, { tone: c, size: 2.2, folds: 0.22, lie: lieF, lift: -dark, glaze: true, over: w.quilt ? puffed(elbow, wrist, l) : b.crease([at(-l + 1, r * 0.9), at(-l + 3.4, 0), at(-l + 2, -r * 0.6)], 0.9, c) + b.crease([at(-7, -r * 0.8), at(-6, 0), at(-7.6, r * 0.5)], 0.7, c) });
    const cw = r - 0.9, cuff = b.form([at(-4.4, -cw), at(1, -cw), at(1.8, 0), at(1, cw), at(-4.4, cw)], { tone: w.collar === 'fur' && w.kind === 'woman' ? m.woodDark : c, size: 1.4, lie: lieF, folds: 0.05, lift: -dark - 0.08, glaze: true, over: b.sweep([at(-4, -cw), at(-3.4, 0), at(-4, cw)], 0.8, c.shade) });
    const k = w.kind === 'woman' ? 0.86 : w.kind === 'child' ? 0.98 : 1, G = (a: number, z: number): Pt => at(a * k, z * k);
    const hand = grip ? b.form([G(-1, -2.8), G(3, -4), G(7, -3.8), G(9, -1.6), G(8.8, 1.8), G(6.4, 3.6), G(2.6, 3.4), G(-1, 2.8)], { tone: w.glove, size: 1, folds: 0.15, lie: lieF, lift: -dark, over: [-1.8, 0.2, 2].map((z) => b.sweep([G(4.6, z), G(9, z * 0.9)], 0.5, t.color.ink, o.glow)).join('') })
      : b.form([G(-1, -2.7), G(4, -3.7), G(9.5, -3.5), G(14, -2), G(15, 0.2), G(13.6, 2.2), G(8, 3), G(3, 3), G(-1, 2.7)], { tone: w.glove, size: 1, folds: 0.15, lie: lieF, lift: -dark, over: b.sweep([G(8.6, -1.5), G(14, -0.9)], 0.5, t.color.ink, o.glow) + b.sweep([G(8.6, 0.6), G(14.4, 0.7)], 0.5, t.color.ink, o.glow) }) + b.form([G(1.2, q * 2), G(5, q * 4.1), G(9, q * 4.2), G(9.8, q * 2.6), G(6, q * 1.4)], { tone: w.glove, size: 0.9, folds: 0.1, lie: lieF, lift: -dark });
    return { upper, fore, cuff, hand };
  }

  return { weave, quilting, sleeve };
}
