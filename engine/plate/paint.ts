/**
 * Stand-in strips for the view out of a window, painted on a canvas when no generated image exists yet.
 * Everything is soft brush dabs and blur in the dusk palette of a snowy evening, never hard vector edges.
 * Each strip tiles: what leaves the right edge comes back on the left, and noise repeats with the strip's width.
 * Seeded, so every load paints the same picture.
 */
import { between, rng } from '../../assets/kit.ts';

type Ctx = CanvasRenderingContext2D;
type Rnd = () => number;

/** Dusk over snow, taken from the night-train painting. */
const C = {
  skyTop: '#3a4264', skyMid: '#565e80', skyLow: '#857b97', glow: '#a88e9e', glowWarm: '#c09a98',
  ridgeFar: '#8a8199', ridgeFarSnow: '#a59fb6', ridge: '#6a6580', ridgeSnow: '#8e8aa4',
  forestFar: '#4c5270', field: '#7f84a0', fieldLight: '#a7aac4', fieldShade: '#646a88',
  fir: '#2f3953', firShade: '#252d44', firSnow: '#a5a9c4', firSnowLight: '#c9cbe0',
  wall: '#7d3a35', wallShade: '#5c2b2c', roof: '#c3c2d6', window: '#ffc56e', windowGlow: 'rgba(255,180,90,',
  pole: '#272b3a', wire: 'rgba(30,34,48,0.75)', bank: '#9a9db9', bankLight: '#cfd0e3', bankShade: '#6f7392',
};

/** A periodic 1D noise: whole numbers of waves over `period`, so it tiles. */
function waves(r: Rnd, period: number, octaves: [count: number, amplitude: number][]): (x: number) => number {
  const parts = octaves.flatMap(([n, a]) => Array.from({ length: 3 }, (_, i) => ({ k: n + i * n, a: a / (1 + i), p: r() * Math.PI * 2 })));
  return (x) => parts.reduce((s, { k, a, p }) => s + a * Math.sin((Math.PI * 2 * k * x) / period + p), 0);
}

/** Draws `f` at x and at its copies one width away, so things across the seam show on both sides. */
const wrap = (width: number, x: number, reach: number, f: (x: number) => void) => {
  f(x);
  if (x - reach < 0) f(x + width);
  if (x + reach > width) f(x - width);
};

function dab(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string, alpha: number, angle = 0) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.3, rx), Math.max(0.3, ry), angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** A snow-laden fir, painted from the top down in drooping tiers. */
function fir(ctx: Ctx, r: Rnd, x: number, base: number, h: number, shade = 0) {
  const tiers = 6 + Math.floor(r() * 4), lean = between(r, -0.02, 0.02) * h;
  const dark = shade > 0.5 ? C.firShade : C.fir;
  ctx.fillStyle = C.firShade;
  ctx.fillRect(x - h * 0.025, base - h * 0.12, h * 0.05, h * 0.12);
  for (let i = 0; i < tiers; i++) {
    const t = (i + 1) / tiers, top = base - h + (h * 0.88 * i) / tiers, depth = (h / tiers) * 1.7, half = h * 0.34 * (0.18 + 0.82 * t) * between(r, 0.88, 1.08);
    const cx = x + lean * (1 - t);
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(cx, top);
    // the lower edge droops in a few branch tips
    const tips = 3 + Math.floor(t * 4);
    for (let k = 0; k <= tips; k++) {
      const u = k / tips, bx = cx + half * (u * 2 - 1), droop = depth * (0.75 + 0.25 * Math.sin(u * Math.PI)) + between(r, -0.12, 0.12) * depth;
      ctx.lineTo(bx, top + droop * (k % 2 ? 0.82 : 1));
    }
    ctx.closePath();
    ctx.fill();
    // snow rests on the upper side of each tier, heavier toward the light on the left
    const dabs = 6 + Math.floor(half * 0.5);
    for (let k = 0; k < dabs; k++) {
      const side = r() < 0.58 ? -1 : 1, u = r() ** 0.8, sx = cx + side * half * u * 0.95, sy = top + depth * u * 0.78 + between(r, -1, 2);
      // a tree close by is mostly shadow: its snow is dimmer and broken up
      dab(ctx, sx, sy, between(r, 0.08, 0.16) * half, between(r, 0.03, 0.06) * half + 0.5, shade > 0.5 ? C.fieldShade : r() < 0.3 ? C.firSnowLight : C.firSnow, between(r, 0.55, 0.9) * (shade > 0.5 ? 0.55 : 1), side * 0.45);
    }
  }
}

function cabin(ctx: Ctx, r: Rnd, x: number, base: number, w: number) {
  const h = w * 0.55, roof = w * 0.42;
  // warm light spills onto the snow first, under everything
  ctx.globalCompositeOperation = 'lighter';
  const pool = ctx.createRadialGradient(x, base + 4, 1, x, base + 4, w * 1.1);
  pool.addColorStop(0, `${C.windowGlow}0.28)`);
  pool.addColorStop(1, `${C.windowGlow}0)`);
  ctx.fillStyle = pool;
  ctx.fillRect(x - w * 1.2, base - w, w * 2.4, w * 1.6);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = C.wall;
  ctx.fillRect(x - w / 2, base - h, w, h);
  ctx.fillStyle = C.wallShade;
  ctx.fillRect(x + w * 0.18, base - h, w * 0.32, h);
  // a snowy roof that overhangs, and a chimney
  ctx.fillStyle = C.firShade;
  ctx.fillRect(x + w * 0.18, base - h - roof * 0.95, w * 0.08, roof * 0.6);
  ctx.fillStyle = C.roof;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.62, base - h + 2);
  ctx.lineTo(x, base - h - roof);
  ctx.lineTo(x + w * 0.62, base - h + 2);
  ctx.quadraticCurveTo(x, base - h - roof * 0.15, x - w * 0.62, base - h + 2);
  ctx.fill();
  for (let k = 0; k < 10; k++) dab(ctx, x + between(r, -0.55, 0.55) * w, base - h + between(r, -2, 2), between(r, 2, 5), 1.5, C.firSnowLight, 0.7);
  for (const wx of [-0.27, 0.05, 0.33]) {
    const cx = x + wx * w, cy = base - h * 0.55, ww = w * 0.13, wh = h * 0.32;
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, ww * 3);
    g.addColorStop(0, `${C.windowGlow}0.45)`);
    g.addColorStop(1, `${C.windowGlow}0)`);
    ctx.fillStyle = g;
    ctx.fillRect(cx - ww * 3, cy - ww * 3, ww * 6, ww * 6);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = C.window;
    ctx.fillRect(cx - ww / 2, cy - wh / 2, ww, wh);
  }
  // snow banked against the walls
  for (let k = 0; k < 8; k++) dab(ctx, x + between(r, -0.6, 0.6) * w, base + between(r, -1, 2), between(r, 4, 9), between(r, 1.5, 3), C.fieldLight, 0.8);
}

/** Smears a tiling canvas sideways, as fast things blur past a window. */
function smear(canvas: HTMLCanvasElement, length: number): HTMLCanvasElement {
  if (length < 0.5) return canvas;
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = canvas.height;
  const ctx = out.getContext('2d')!, steps = Math.max(4, Math.ceil(length / 1.5));
  for (let i = 0; i < steps; i++) {
    const dx = (i / (steps - 1) - 0.5) * length;
    ctx.globalAlpha = 1 / (i + 1);
    // drawn over itself with falling weight, the copies average out
    for (const shift of [dx, dx - canvas.width, dx + canvas.width]) ctx.drawImage(canvas, shift, 0);
  }
  return out;
}

/**
 * Paints a strip `width` × `height` painting pixels, at `scale` canvas pixels per painting pixel.
 * `near` paints what passes closest and fastest; `sky` stands still behind everything.
 */
export function paintStrip(kind: 'sky' | 'far' | 'mid' | 'near', seed: number, width: number, height: number, scale: number): HTMLCanvasElement {
  // painted with a margin on both sides, so blur sees real neighbors across the seam; the margin is cut off at the end
  const M = 40, canvas = document.createElement('canvas');
  canvas.width = Math.round((width + 2 * M) * scale);
  canvas.height = Math.round(height * scale);
  // each pass is drawn sharp on its own canvas and blurred once as it is laid down: a blur filter on every dab would stall the GPU
  const base = canvas.getContext('2d')!, layer = document.createElement('canvas');
  layer.width = canvas.width;
  layer.height = canvas.height;
  const ctx = layer.getContext('2d')!, r = rng(seed), W = width, H = height;
  const reset = () => { ctx.setTransform(scale, 0, 0, scale, M * scale, 0); };
  reset();
  let blur = 0;
  const flush = () => {
    base.filter = blur > 0 ? `blur(${blur * scale}px)` : 'none';
    base.drawImage(layer, 0, 0);
    base.filter = 'none';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, layer.width, layer.height);
    reset();
  };
  const soft = (px: number) => { flush(); blur = px; };
  /** A dab anywhere along the strip, repeated across the seam. */
  const spot = (x: number, y: number, rx: number, ry: number, color: string, alpha: number, angle = 0) => wrap(W, x, rx + M, (px) => dab(ctx, px, y, rx, ry, color, alpha, angle));
  const done = (motion: number) => {
    flush();
    const out = document.createElement('canvas');
    out.width = Math.round(width * scale);
    out.height = canvas.height;
    out.getContext('2d')!.drawImage(canvas, -M * scale, 0);
    return smear(out, motion * scale);
  };

  if (kind === 'sky') {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    [[0, C.skyTop], [0.3, C.skyMid], [0.42, C.skyLow], [0.52, C.glow], [0.66, C.glowWarm], [1, C.glowWarm]].forEach(([at, c]) => g.addColorStop(at as number, c as string));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // slow, heavy snow clouds
    soft(14);
    for (let i = 0; i < 26; i++) dab(ctx, r() * W, between(r, 0, 0.45) * H, between(r, 40, 110), between(r, 10, 26), r() < 0.5 ? C.skyTop : C.skyLow, between(r, 0.15, 0.35));
  }

  if (kind === 'far') {
    for (const [line, amp, color, snowColor, n] of [[0.44, 0.075, C.ridgeFar, C.ridgeFarSnow, 2], [0.52, 0.06, C.ridge, C.ridgeSnow, 3]] as const) {
      const ridge = waves(r, W, [[n, amp * H], [n * 4, amp * H * 0.25]]);
      soft(line < 0.5 ? 1.6 : 1);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-M, H);
      for (let x = -M; x <= W + M; x += 2) ctx.lineTo(x, line * H + ridge(x));
      ctx.lineTo(W + M, H);
      ctx.fill();
      // snow on the slopes, in streaks that follow the fall line
      for (let i = 0; i < W / 3; i++) {
        const x = r() * W, y = line * H + ridge(x) + between(r, 2, 0.09 * H), slope = (ridge(x + 2) - ridge(x - 2)) / 4;
        spot(x, y, between(r, 3, 9), between(r, 0.6, 1.4), snowColor, between(r, 0.25, 0.6), Math.atan(slope));
      }
    }
    // the far forest along the valley, in clumps
    soft(0.6);
    const clumps = waves(r, W, [[5, 1], [13, 0.5]]), edge = waves(r, W, [[4, 0.02 * H]]);
    for (let x = 0; x < W; x += between(r, 1.6, 3.4)) {
      if (clumps(x) < -0.35) continue;
      const h = between(r, 5, 13) * (1 + 0.25 * clumps(x)), base = 0.62 * H + edge(x) + between(r, -2, 3);
      wrap(W, x, 6, (px) => {
        ctx.fillStyle = C.forestFar;
        ctx.beginPath();
        ctx.moveTo(px, base - h);
        ctx.lineTo(px - h * 0.28, base);
        ctx.lineTo(px + h * 0.28, base);
        ctx.fill();
        dab(ctx, px - h * 0.08, base - h * 0.55, h * 0.12, h * 0.05, C.ridgeSnow, 0.5);
      });
    }
    // and a field of snow below it
    soft(1);
    const g = ctx.createLinearGradient(0, 0.6 * H, 0, H);
    g.addColorStop(0, C.fieldShade);
    g.addColorStop(0.25, C.field);
    g.addColorStop(1, C.fieldLight);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-M, H);
    for (let x = -M; x <= W + M; x += 3) ctx.lineTo(x, 0.62 * H + edge(x) + 2);
    ctx.lineTo(W + M, H);
    ctx.fill();
    // a few lit windows far away
    for (let i = 0; i < 3; i++) {
      const x = ((i + r() * 0.6) / 3) * W, y = 0.61 * H + edge(x);
      ctx.globalCompositeOperation = 'lighter';
      spot(x, y, 7, 4, '#ffb565', 0.25);
      spot(x, y, 1.2, 1, '#ffd08a', 0.95);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  if (kind === 'mid') {
    const ground = waves(r, W, [[3, 0.015 * H], [9, 0.006 * H]]), line = 0.7 * H;
    soft(0.7);
    const g = ctx.createLinearGradient(0, line, 0, H);
    g.addColorStop(0, C.field);
    g.addColorStop(1, C.fieldLight);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-M, H);
    for (let x = -M; x <= W + M; x += 3) ctx.lineTo(x, line + ground(x));
    ctx.lineTo(W + M, H);
    ctx.fill();
    for (let i = 0; i < W / 4; i++) spot(r() * W, line + between(r, 3, 0.25 * H), between(r, 6, 18), between(r, 0.6, 1.4), r() < 0.5 ? C.fieldLight : C.fieldShade, 0.35);
    // groves of firs, with clearings, and cabins in some of the clearings
    const groves = Math.round(W / 420), cabins = new Set([0, Math.floor(groves / 2)]);
    for (let gi = 0; gi < groves; gi++) {
      const start = (gi / groves) * W, size = between(r, 0.35, 0.6) * (W / groves);
      if (cabins.has(gi)) {
        const cx = start + size + between(r, 50, 90), w = between(r, 34, 44);
        wrap(W, cx, w, (px) => cabin(ctx, rng(seed * 31 + gi), px, line + ground(cx) + 4, w));
      }
      const trees: [number, number, number][] = [];
      for (let x = start; x < start + size; x += between(r, 9, 22)) trees.push([x, line + ground(x) + between(r, 2, 14), between(r, 50, 120)]);
      // back trees first
      trees.sort((a, b) => a[1] - b[1]);
      for (const [x, base, h] of trees) wrap(W, x, h * 0.4, (px) => fir(ctx, rng(Math.round(x * 7) + seed), px, base, h, r()));
    }
    return done(2.5);
  }

  if (kind === 'near') {
    // telegraph poles and their wires, then the snowbank along the line
    const poles = Math.max(2, Math.round(W / 650)), gap = W / poles, top = -0.04 * H;
    soft(0.6);
    for (let i = 0; i < poles; i++) {
      const x = (i + 0.3) * gap;
      wrap(W, x, 10, (px) => {
        ctx.fillStyle = C.pole;
        ctx.fillRect(px - 3.5, top, 7, H);
        ctx.fillRect(px - 26, top + 0.1 * H, 52, 4);
        for (const k of [-20, -8, 8, 20]) dab(ctx, px + k, top + 0.1 * H - 2, 1.6, 2.4, '#4b4f60', 1);
        dab(ctx, px - 1, top + 0.1 * H - 2, 24, 1.4, C.firSnow, 0.6);
      });
    }
    ctx.strokeStyle = C.wire;
    ctx.lineWidth = 1.1;
    for (const k of [-20, 20]) for (let i = -1; i < poles; i++) {
      const a = (i + 0.3) * gap + k, b = a + gap, y = top + 0.1 * H - 3;
      ctx.beginPath();
      ctx.moveTo(a, y);
      ctx.quadraticCurveTo((a + b) / 2, y + 0.16 * H, b, y);
      ctx.stroke();
    }
    // a lone fir close to the track, now and then
    for (let i = 0; i < 2; i++) {
      const x = (i + 0.75) * (W / 2);
      wrap(W, x, H * 0.5, (px) => fir(ctx, rng(seed * 13 + i), px, H * 1.02, H * 1.25, 1));
    }
    const bank = waves(r, W, [[6, 0.03 * H], [17, 0.012 * H]]), line = 0.84 * H;
    const g = ctx.createLinearGradient(0, line - 0.05 * H, 0, H);
    g.addColorStop(0, C.bankLight);
    g.addColorStop(0.3, C.bank);
    g.addColorStop(1, C.bankShade);
    soft(1.2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-M, H);
    for (let x = -M; x <= W + M; x += 3) ctx.lineTo(x, line + bank(x));
    ctx.lineTo(W + M, H);
    ctx.fill();
    for (let i = 0; i < W / 3; i++) { const x = r() * W; spot(x, line + bank(x) + between(r, 0, 0.12 * H), between(r, 8, 24), between(r, 1, 2.5), r() < 0.6 ? C.bankLight : C.bankShade, 0.35); }
    return done(22);
  }
  return done(0);
}
