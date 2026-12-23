/** What is written on the way: the names of the stops on their signs, and the hands of the platform clocks. Drawn once, as one more page of cut-outs. */
import type { Sprite } from './kit.ts';
import type { Timeline } from './timeline.ts';
import type { JourneyScene } from './types.ts';

const PAGE = 2048, NAME = { w: 1000, h: 130 }, FACE = 88;
export interface Signs { page: OffscreenCanvas; name(stop: number): Sprite; /** The hands at a minute of the day. */ hands(minute: number): Sprite | undefined }

export function writeSigns(j: JourneyScene, line: Timeline, layer: number): Signs {
  const page = new OffscreenCanvas(PAGE, PAGE), c = page.getContext('2d')!, faces = new Map<number, Sprite>();
  const cell = (x: number, y: number, w: number, h: number): Sprite => ({ page: layer, x, y, w, h, ppm: 1, group: 'sign', foot: 0 });
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineCap = 'round';
  const at = (i: number) => ({ x: (i % 2) * (NAME.w + 24), y: Math.floor(i / 2) * (NAME.h + 6) });
  j.stops.forEach((s, i) => {
    const { x, y } = at(i);
    c.font = '600 92px "Helvetica Neue", Helvetica, Arial, sans-serif';
    c.fillStyle = 'ivory'; c.globalAlpha = 0.93;
    c.fillText(s.name.replace(/ C$/, ''), x + NAME.w / 2, y + NAME.h / 2 + 5, NAME.w - 40);
  });
  // paint, not print: the brush left the letters a little uneven
  c.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2600; i++) { const r = (k: number) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; c.globalAlpha = 0.05 + 0.13 * r(1); c.beginPath(); c.ellipse(r(2) * PAGE, r(3) * (NAME.h + 6) * Math.ceil(j.stops.length / 2), 5 + 26 * r(4), 0.8 + 1.6 * r(5), 0, 0, 7); c.fill(); }
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.strokeStyle = 'black';
  const top = Math.ceil(j.stops.length / 2) * (NAME.h + 6) + 20, across = Math.floor(PAGE / FACE);
  let n = 0;
  // the clock is in sight a little before and after the stop
  line.stops.forEach((s) => { for (let m = Math.floor(line.clock(Math.max(0, s.arrive - 14))); m <= line.clock(Math.min(line.seconds, s.depart + 14)); m++) {
    if (faces.has(m)) continue;
    if (Math.floor(n / across + 1) * FACE + top > PAGE) throw new Error('no room left for the hands of the clocks');
    const x = (n % across) * FACE, y = top + Math.floor(n / across) * FACE; n++;
    const hand = (turn: number, long: number, wide: number) => { const a = turn * Math.PI * 2 - Math.PI / 2; c.lineWidth = wide; c.beginPath(); c.moveTo(x + FACE / 2 - Math.cos(a) * 5, y + FACE / 2 - Math.sin(a) * 5); c.lineTo(x + FACE / 2 + Math.cos(a) * long, y + FACE / 2 + Math.sin(a) * long); c.stroke(); };
    c.globalAlpha = 0.9;
    hand((m / 720) % 1, 22, 4.8); hand((m / 60) % 1, 34, 3.2);
    faces.set(m, cell(x, y, FACE, FACE));
  } });
  return { page, name: (i) => cell(at(i).x, at(i).y, NAME.w, NAME.h), hands: (m) => { const k = Math.floor(m); for (let d = 0; d < 400; d++) { const f = faces.get(k + d) ?? faces.get(k - d); if (f) return f; } return undefined; } };
}
