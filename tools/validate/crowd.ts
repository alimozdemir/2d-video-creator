/** Follows every figure of a rink through the loop and reports anyone who bumps into somebody or cuts a corner. */
import { sizeAt, tracker, type Track } from '../../engine/figure-path.ts';
import type { SceneConfig } from '../../engine/types.ts';

/** Two bodies closer than this overlap. Children count as smaller, and so does everyone far away, where the picture shrinks. */
const BODY = 44;

export function checkCrowd(scene: SceneConfig): string[] {
  const { rink, figures = [], loopSeconds: loop } = scene, problems: string[] = [], n = 2400;
  if (!rink) return problems;
  const tracks = figures.map((f) => tracker(rink, f.move, loop));
  // people who stand around the rink: their depth follows from where they are drawn
  const still = scene.placements.filter((p) => p.layer === rink.layer && /^(characters|animals)\//.test(p.asset)).map((p) => ({ x: p.x - rink.x, depth: (p.y + rink.riser - rink.y) / rink.tilt }));
  const worst = new Map<string, { gap: number; t: number }>();
  const note = (key: string, gap: number, t: number) => { if (gap < (worst.get(key)?.gap ?? Infinity)) worst.set(key, { gap, t }); };
  let before: (Track | null)[] = tracks.map((track) => track(1 - 1 / n));
  for (let i = 0; i < n; i++) {
    const now = tracks.map((track) => track(i / n)), t = (i / n) * loop;
    now.forEach((a, p) => {
      if (!a) return;
      const size = (figures[p].look.height < 135 ? 0.8 : 1) * Math.min(1, sizeAt(rink, a.depth)), r = Math.hypot(a.x, a.depth);
      for (let q = p + 1; q < now.length; q++) {
        const b = now[q];
        if (b) note(`figures ${p} and ${q}`, Math.hypot(a.x - b.x, a.depth - b.depth) / (BODY * size * (figures[q].look.height < 135 ? 0.8 : 1)), t);
      }
      still.forEach((s, q) => note(`figure ${p} and bystander ${q}`, Math.hypot(a.x - s.x, a.depth - s.depth) / (BODY * size), t));
      // through the gates only, never through the railing
      if (r > rink.radius && r < rink.edge) {
        const deg = (Math.atan2(a.depth, a.x) * 180) / Math.PI, off = Math.min(Math.abs(deg - rink.entry), Math.abs(deg - rink.exit));
        if (off > 11) problems.push(`${scene.name}: figure ${p} crosses the railing ${off.toFixed(0)}° from its gate at ${t.toFixed(1)} s`);
      }
      const last = before[p];
      if (last) {
        const step = Math.hypot(a.x - last.x, a.depth - last.depth) * (n / loop), turn = Math.abs(Math.atan2(Math.sin(a.yaw - last.yaw), Math.cos(a.yaw - last.yaw))) * (n / loop);
        if (step > 420) problems.push(`${scene.name}: figure ${p} jumps at ${t.toFixed(1)} s`);
        if (turn > 4 && !a.spin) problems.push(`${scene.name}: figure ${p} turns too sharply at ${t.toFixed(1)} s`);
      }
    });
    before = now;
  }
  for (const [who, { gap, t }] of worst) if (gap < 1) problems.push(`${scene.name}: ${who} overlap at ${t.toFixed(1)} s (${Math.round(gap * 100)}% of the room they need)`);
  return problems;
}
