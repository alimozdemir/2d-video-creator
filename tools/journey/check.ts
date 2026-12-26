/** Looks a journey over: does the clock keep the timetable, does the train run smoothly, is everybody where they should be, do feet hold, does any view come back. */
import { existsSync, readFileSync } from 'node:fs';
import { createCast } from '../../engine/journey/cast.ts';
import type { Timeline } from '../../engine/journey/timeline.ts';
import type { JourneyScene } from '../../engine/journey/types.ts';
import type { Atlas } from '../../engine/outside/atlas.ts';
import { createPeople } from '../../engine/outside/people.ts';
import { drawMoments } from './draw.ts';
import { lenders, readJourney } from './film.ts';

const two = (x: number) => String(Math.floor(x)).padStart(2, '0'), clock = (t: number) => `${Math.floor(t / 3600)}:${two((t / 60) % 60)}:${two(t % 60)}`;

export async function check(name: string, views = true): Promise<void> {
  const { j, line } = readJourney(name);
  let bad = 0;
  const say = (ok: boolean, text: string) => { if (!ok) bad++; console.log(`${ok ? 'OK' : 'Problem'}: ${text}`); };

  // the timetable
  const day = (m: number) => `${two((m / 60) % 24)}:${two(m % 60)}`, late = j.stops.filter((s, i) => (s.depart && day(line.clock(line.stops[i].depart) + 1e-4) !== s.depart) || (!s.depart && day(line.clock(line.stops[i].arrive) + 1e-4) !== s.arrive));
  say(!late.length, `the clocks show the timetable at all ${j.stops.length} stops${late.length ? `, but not at ${late.map((s) => s.name).join(', ')}` : ''}`);
  // the ride
  let push = 0, jump = 0, fast = 0, back = 0, x = 0;
  for (let t = 0; t < j.seconds; t += 1 / 30) { const v = line.speed(t), w = line.speed(t + 1 / 30), y = line.way(t + 1 / 30); push = Math.max(push, Math.abs(w - v) * 30); jump = Math.max(jump, Math.abs(y - x - (v + w) / 60)); if (y < x - 1e-6) back++; x = y; fast = Math.max(fast, v); }
  say(push < 1.1 && jump < 1e-3 && !back, `speed up to ${fast.toFixed(1)} m/s, never changing faster than ${push.toFixed(2)} m/s²; the way follows it to ${(jump * 1000).toFixed(3)} mm a frame`);
  // the passengers
  const on = new Map<number, number>(), off = new Map<number, number>();
  for (const p of j.trips) { on.set(p.on, (on.get(p.on) ?? 0) + 1); off.set(p.off, (off.get(p.off) ?? 0) + 1); }
  const quiet = j.stops.map((_, i) => i).filter((i) => (i < j.stops.length - 1 && !on.get(i)) || (i && !off.get(i)));
  say(!quiet.length, `people get on and off at every stop${quiet.length ? `, but not at ${quiet.map((i) => j.stops[i].name).join(', ')}` : ''}`);
  if (j.view) platforms(name, j, line, say); else carriage(j, line, say);

  if (!views) return;
  // the views: a small grey picture of the window every few seconds, and how alike any two are
  const GAP = 6, W = 72, Hh = 30, times: number[] = [], small: Float32Array[] = [], held: number[] = [];
  for (let t = 0; t < j.seconds; t += GAP) if (line.speed(t) > 3) times.push(t);
  // the window of the carriage; from outside, the land above the train
  const area = j.view ? [0, 330, 1910, 470] : [75, 140, 1190, 330];
  let w = 0, h = 0;
  await drawMoments({
    scene: name, shots: times.map((t) => ({ t })), look: true, size: (a, b) => { w = a; h = b; },
    frame(i, px, note) {
      held.push(Number(note?.held ?? 0));
      const s = new Float32Array(W * Hh); let sum = 0;
      for (let y = 0; y < Hh; y++) for (let x2 = 0; x2 < W; x2++) { let v = 0; for (let b = 0; b < 6; b++) for (let a = 0; a < 8; a++) { const X = Math.round(area[0] + (x2 + a / 8) * (area[2] / W)), Y = Math.round(area[1] + (y + b / 6) * (area[3] / Hh)), o = ((h - 1 - Y) * w + X) * 4; v += px[o] * 0.3 + px[o + 1] * 0.59 + px[o + 2] * 0.11; } s[y * W + x2] = v; sum += v; }
      const mean = sum / s.length; let sq = 0; for (let k = 0; k < s.length; k++) { s[k] -= mean; sq += s[k] ** 2; } const q = Math.sqrt(sq) || 1; for (let k = 0; k < s.length; k++) s[k] /= q;
      small.push(s);
      if (process.stdout.isTTY && i % 100 === 99) process.stdout.write(`\r  views ${i + 1}/${times.length}   `);
    },
  });
  const pairs: { a: number; b: number; r: number }[] = [];
  for (let a = 0; a < small.length; a++) for (let b = a + 1; b < small.length; b++) { if (times[b] - times[a] < 30) continue; let r = 0; const p = small[a], q = small[b]; for (let k = 0; k < p.length; k++) r += p[k] * q[k]; if (r > 0.9) pairs.push({ a: times[a], b: times[b], r }); }
  pairs.sort((p, q) => q.r - p.r);
  // open land under a clear sky looks alike without being the same place; the same picture would give 0.995 and more
  say(!pairs.length || pairs[0].r < 0.995, `${times.length} views compared, two by two: the most alike ${pairs.length ? `are ${pairs.slice(0, 6).map((p) => `${p.a} and ${p.b} s (${p.r.toFixed(4)})`).join(', ')}` : 'are below 0.9'}`);
  if (held.some(Boolean)) say(Math.max(...held.slice(held.length >> 1)) < Math.max(...held) * 1.05 + 1, `pieces of land kept in memory: ${Math.min(...held)} to ${Math.max(...held)}, at the end ${held.at(-1)}`);
  console.log(bad ? `${bad} problems` : 'Everything holds');
  if (bad) process.exitCode = 1;
}

type Say = (ok: boolean, text: string) => void;

/** Passengers in the carriage. */
function carriage(j: JourneyScene, line: Timeline, say: Say) {
  const cast = createCast(j, line);
  say(!cast.aboard(1).length && !cast.aboard(j.seconds - 1).length, 'the carriage is empty at the very beginning and at the very end');
  const outside = cast.trips.filter((p) => { const a = line.stops[p.trip.on], b = line.stops[p.trip.off]; return p.on < a.arrive + 4 || p.on > a.depart - 9 || p.off < b.arrive + 4 || p.off > b.depart - 9; });
  say(!outside.length, `everybody uses the door while it stands open${outside.length ? `, but not ${outside.map((p) => p.trip.who).join(', ')}` : ''}`);
  // feet that carry weight, doubles, and people inside each other
  let slip = 0, slipAt = '', close = 9, closeAt = '', twice = '', leap = 0, leapAt = '';
  const last = new Map<string, { f: { dx: number; z: number; lift: number }[]; dx: number; z: number; aboard: boolean; how: string }>(), dt = 1 / 30;
  const spans = line.stops.map((s) => [Math.max(0, s.arrive - 5), Math.min(j.seconds, s.depart + 45)]);
  for (const [a, b] of spans) {
    last.clear();
    for (let t = a; t < b; t += dt) {
      const all = cast.at(t), seen = new Set<string>();
      for (const p of all) {
        const key = p.who, how = `${p.walking ? 'walks' : 'stands'} ${p.view}${p.face} ${p.seat !== undefined}`; if (seen.has(key)) twice = `${key} at ${clock(t)}`; seen.add(key);
        const along = Math.abs(p.view === 'side' ? 1 : 0), f = p.feet.map((q) => ({ dx: p.dx - (along ? p.face * q.ahead : 0), z: p.z + (along ? q.off : (p.view === 'front' ? -1 : 1) * q.ahead), lift: q.lift })), was = last.get(key);
        if (was && p.walking && was.how === how) f.forEach((q, i) => { if (q.lift === 0 && was.f[i].lift === 0) { const d = Math.hypot(q.dx - was.f[i].dx, q.z - was.f[i].z); if (d > slip) { slip = d; slipAt = `${key} at ${clock(t)}`; } } });
        // sitting down is measured from the feet, sitting from the hips
        if (was && was.how.split(' ')[2] === how.split(' ')[2]) { const d = Math.hypot(p.dx - was.dx, p.z - was.z); if (d > leap) { leap = d; leapAt = `${key} at ${clock(t)}`; } }
        last.set(key, { f, dx: p.dx, z: p.z, aboard: p.aboard, how });
      }
      for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) { const p = all[i], q = all[k]; if (p.seat !== undefined && q.seat !== undefined) continue; const d = Math.hypot(p.dx - q.dx, (p.z - q.z) * 1.6); if (d < close) { close = d; closeAt = `${p.who} and ${q.who} at ${clock(t)}`; } }
    }
  }
  say(slip < 0.012, `a foot on the ground moves ${(slip * 1000).toFixed(1)} mm a frame at most (${slipAt})`);
  say(leap < 0.09, `nobody jumps: ${(leap * 100).toFixed(1)} cm a frame at most (${leapAt})`);
  say(!twice, `nobody is in two places${twice ? `: ${twice}` : ''}`);
  say(close > 0.35, `the two who come closest keep ${close.toFixed(2)} m (${closeAt})`);
}

/** People on the platforms, seen from outside. */
function platforms(name: string, j: JourneyScene, line: Timeline, say: Say) {
  const kits = lenders(name).reverse().filter((n) => existsSync(new URL(`../../journeys/${n}/svg/kit.json`, import.meta.url))).map((n) => JSON.parse(readFileSync(new URL(`../../journeys/${n}/svg/kit.json`, import.meta.url), 'utf8')) as Atlas);
  const people = createPeople(j, line, Object.assign({}, ...kits) as Atlas), dt = 1 / 30;
  const seats = new Map<string, number[]>(); let twice = '';
  for (const p of j.trips.filter((q) => j.consist![q.coach!] !== 'sleep')) { const k = `${p.coach}/${p.window}`, had = seats.get(k) ?? []; if (had.some((q) => p.on <= j.trips[q].off && j.trips[q].on <= p.off)) twice = `window ${k}`; had.push(j.trips.indexOf(p)); seats.set(k, had); }
  say(!twice, `nobody sits on somebody else${twice ? `, but at ${twice}` : ''}`);
  let shut = '', slip = 0, slipAt = '', leap = 0, leapAt = '', close = 9, closeAt = '';
  const last = new Map<number, ReturnType<typeof people.about>[number]>();
  for (const s of line.stops) {
    last.clear();
    for (let t = Math.max(0, s.arrive - 30); t < Math.min(j.seconds, s.depart + 60); t += dt) {
      const all = people.about(t), door = people.door(t);
      for (const p of all) {
        if (p.door && door < 0.98 && p.Y > -2.2) shut = `at ${clock(t)}`;
        const was = last.get(p.id); last.set(p.id, p);
        if (!was) continue;
        const d = Math.hypot(p.X - was.X, p.Y - was.Y); if (d > leap) { leap = d; leapAt = clock(t); }
        if (was.leg === p.leg) p.feet.forEach(([at, lift], i) => { if (!lift && !was.feet[i][1] && Math.abs(at - was.feet[i][0]) > slip) { slip = Math.abs(at - was.feet[i][0]); slipAt = clock(t); } });
      }
      const out = all.filter((p) => p.Y < -1.75);
      for (let i = 0; i < out.length; i++) for (let k = i + 1; k < out.length; k++) { const d = Math.hypot(out[i].X - out[k].X, out[i].Y - out[k].Y); if (d < close) { close = d; closeAt = clock(t); } }
    }
  }
  say(!shut, `everybody uses the doors while they stand open${shut ? `, but not ${shut}` : ''}`);
  say(slip < 0.012, `a foot on the ground moves ${(slip * 1000).toFixed(1)} mm a frame at most ${slipAt}`);
  say(leap < 0.09, `nobody jumps: ${(leap * 100).toFixed(1)} cm a frame at most (${leapAt})`);
  say(close > 0.3, `the two on a platform who come closest keep ${close.toFixed(2)} m (${closeAt})`);
}
