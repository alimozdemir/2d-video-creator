/**
 * Quiet ambience for a scene: wind, the murmur of the people in it, and bells, made from the scene config alone.
 * Nothing is recorded and nothing is random from run to run. The sound is meant to sit under the picture, so it is low:
 * about -36 dBFS RMS for wind alone and up to -33 for a busy square (near -30 LUFS), and peaks are softened above -6 dBFS.
 *
 * Every sound has a reason in the picture:
 * - wind blows outdoors; it is stronger the more snow falls, calmer in fog, and only a muffled draught indoors
 * - the crowd has one voice for about every second person in view, panned to where people stand
 * - church bells ring a short peal once per sound loop: from the tower when one stands in the scene, else far off behind the roofs
 * - harness bells jingle with the steps of a driving carriage horse, louder while it is in view, and when a waiting horse tosses its head
 */
import type { Placement, SceneConfig } from '../engine/types.ts';
import { addAt, around, lowpass, noise, pan, random, room, Svf, upsample } from './dsp.ts';

export interface Ambience { rate: number; left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer>; /** What can be heard, in words. */ layers: string[] }
export interface AmbienceOptions {
  /** Length of the sound loop. Rounded to whole loops of the scene, so events tied to the picture stay in step. */
  seconds: number;
  rate?: number;
  /** dB added to the usual level. */
  volume?: number;
}

/** What in a scene makes a sound. */
export interface Sources {
  outdoors: boolean;
  /** 0 calm .. 1 stormy. */
  wind: number;
  /** x of each person, world cm. */
  people: number[];
  /** The bell tower: in the picture, or somewhere beyond the roofs. */
  church: { x: number; near: boolean } | null;
  carriages: Placement[];
  /** Half the visible width, cm. */
  half: number;
}

export function sourcesOf(config: SceneConfig): Sources {
  const outdoors = config.type === 'exterior', half = config.camera.width / 2;
  const people = config.placements.filter((p) => p.asset.startsWith('characters/')).map((p) => p.x + (p.travel ? p.travel.distance / 2 : 0));
  for (const p of config.placements) if (p.asset === 'animals/horse-carriage') {
    const riders = 1 + ((p.params?.guests as unknown[] | undefined)?.length ?? 0);
    for (let i = 0; i < riders; i++) people.push(p.travel ? 0 : p.x);
  }
  if (config.rink) for (const _ of config.figures ?? []) people.push(config.rink.x);
  // snow per area against a light snowfall; fog means still air
  const snow = config.fx.filter((f) => f.type === 'snow').reduce((sum, f) => sum + f.count / (f.width * f.height), 0) / 1.8e-4;
  const fog = Math.max(0, ...config.fx.filter((f) => f.type === 'fog' && f.layer !== 'sky').map((f) => f.opacity ?? 1));
  const rain = config.fx.some((f) => f.type === 'rain');
  const wind = Math.max(0.15, Math.min(1, (snow > 0 ? 0.42 + 0.22 * Math.log2(Math.max(1, snow)) : rain ? 0.45 : 0.3) - 0.3 * fog));
  const tower = config.placements.find((p) => p.asset === 'architecture/church-tower'), town = config.placements.some((p) => /^architecture\/(gable-house|city-facade|rooftops|skyline)/.test(p.asset));
  const church = tower ? { x: tower.x, near: true } : outdoors && town ? { x: half * 0.6, near: false } : null;
  return { outdoors, wind, people, church, carriages: config.placements.filter((p) => p.asset === 'animals/horse-carriage'), half };
}

export function ambience(config: SceneConfig, { seconds, rate = 48000, volume = 0 }: AmbienceOptions): Ambience {
  const loop = config.loopSeconds, loops = Math.max(1, Math.round(seconds / loop)), length = loops * loop, n = Math.round(length * rate);
  const src = sourcesOf(config), layers: string[] = [];
  const left = new Float32Array(n), right = new Float32Array(n);
  const sendL = new Float32Array(n), sendR = new Float32Array(n);
  const mix = (l: Float32Array, r: Float32Array, gain: number, send: number) => {
    for (let i = 0; i < n; i++) { left[i] += l[i] * gain; right[i] += r[i] * gain; sendL[i] += l[i] * send; sendR[i] += r[i] * send; }
  };
  const words = src.wind < 0.3 ? 'a calm breeze' : src.wind < 0.6 ? 'a light wind' : 'gusty wind';
  const db = (x: number) => Math.pow(10, x / 20);

  // Each layer is measured on its own and set in dB against the crowd: the wind under it, bells above it only at their strikes.
  const busy = Math.min(1, src.people.length / 30), talk = src.outdoors && src.people.length > 0;
  const [wl, wr] = wind(n, rate, src.wind, src.outdoors, length);
  mix(wl, wr, (talk ? db(-9 + 10 * src.wind) : 1) / rms(wl, wr), 0);
  layers.push(src.outdoors ? words : 'a muffled draught behind the windows');
  if (talk) {
    const [cl, cr] = crowd(n, rate, src, length);
    mix(cl, cr, db(-3 + 3 * busy) / rms(cl, cr), db(-5));
    layers.push(`murmur of ${src.people.length} people`);
  }
  // the bed sets the level; bells and jingles are measured against it, not the other way round
  const bed = rms(left, right);
  if (src.church !== null && src.outdoors) {
    const [bl, br] = bells(n, rate, src, length), top = peak(bl, br);
    mix(bl, br, (bed * (src.church.near ? db(15) : db(8))) / top, (bed * (src.church.near ? db(13) : db(11))) / top);
    layers.push(`${src.church.near ? 'the church bells' : 'distant church bells'} once every ${length >= 120 ? `${Math.round(length / 60)} minutes` : `${length} seconds`}`);
  }
  if (src.carriages.length && src.outdoors) {
    const [hl, hr] = harness(n, rate, src, loop, loops), top = peak(hl, hr);
    mix(hl, hr, (bed * db(3)) / top, (bed * db(-2)) / top);
    layers.push(src.carriages.some((c) => c.travel) ? 'harness bells on the carriage horse, in step' : 'harness bells when the waiting horse tosses its head');
  }

  const [rl, rr] = room(sendL, sendR, rate, { size: 0.55, damp: 0.45 });
  for (let i = 0; i < n; i++) { left[i] += rl[i] * 0.55; right[i] += rr[i] * 0.55; }

  // nothing under 50 Hz: on headphones it is pressure, not wind
  for (const ch of [left, right]) { const f = new Svf(rate).tune(50, 0.707), copy = ch.slice(); around(n, rate * 0.5, (i, write) => { f.run(copy[i]); if (write) ch[i] = copy[i] - f.low; }); }
  // level: quiet on purpose, then a soft knee keeps bell strikes from jumping out
  const gain = db(-36 + 3 * busy + volume) / bed;
  const knee = 0.5;
  for (const ch of [left, right]) for (let i = 0; i < n; i++) {
    const x = ch[i] * gain, a = Math.abs(x);
    ch[i] = a <= knee ? x : Math.sign(x) * (knee + (1 - knee) * Math.tanh((a - knee) / (1 - knee)));
  }
  return { rate, left, right, layers };
}

function rms(l: Float32Array, r: Float32Array): number {
  let sum = 0, count = 0;
  for (let i = 0; i < l.length; i += 5, count += 2) sum += l[i] * l[i] + r[i] * r[i];
  return Math.sqrt(sum / count) || 1;
}

function peak(l: Float32Array, r: Float32Array): number {
  let top = 0;
  for (let i = 0; i < l.length; i++) top = Math.max(top, Math.abs(l[i]), Math.abs(r[i]));
  return top || 1;
}

/** Noise through a low body and a whistling band, both opened by slow gusts. Left and right get their own noise and gusts that lag a little. */
function wind(n: number, rate: number, strength: number, outdoors: boolean, length: number): [Float32Array, Float32Array] {
  const rand = random(11), step = 64, m = Math.ceil(n / step), env = new Float32Array(m);
  // gusts: smooth bumps of 3 to 11 s, with lulls between, placed around the loop
  for (let t = rand() * 4; t < length; t += 3 + rand() * 9) {
    const dur = 3 + rand() * 8, height = (0.3 + 0.7 * rand()) * strength, from = (t / length) * m, span = (dur / length) * m;
    for (let j = 0; j < span; j++) {
      const u = j / span, shape = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.7)), 2); // rises faster than it falls
      env[Math.floor(from + j) % m] += height * shape;
    }
  }
  const slow = Math.max(1, Math.round(length / 40));
  for (let j = 0; j < m; j++) env[j] = Math.min(1.3, 0.25 + 0.35 * strength + 0.12 * Math.sin((2 * Math.PI * slow * j) / m) + 0.6 * env[j]);
  const channel = (seed: number, lag: number) => {
    const white = noise(n, random(seed)), out = new Float32Array(n), body = new Svf(rate), whistle = new Svf(rate), shift = Math.round((lag * rate) / step);
    let e = 0;
    around(n, rate, (i, write) => {
      if (i % 16 === 0) {
        const p = i / step, j = Math.floor(p), f = p - j;
        e = env[(j + m - shift) % m] * (1 - f) + env[(j + 1 + m - shift) % m] * f;
        body.tune(outdoors ? 190 + 480 * e : 90 + 140 * e, 0.6);
        whistle.tune(420 + 950 * e, 3.2);
      }
      body.run(white[i]);
      whistle.run(white[i]);
      if (write) out[i] = body.low * (0.3 + 0.7 * e) * 1.6 + (outdoors ? whistle.band * e * e * 0.22 : 0);
    });
    return out;
  };
  return [channel(101, 0), channel(202, 0.45)];
}

/** Vowels as the first two formants of an adult voice, Hz. */
const VOWELS: [number, number][] = [[730, 1090], [270, 2290], [300, 870], [530, 1840], [660, 1720], [570, 840], [440, 1020], [490, 1350], [390, 1990], [640, 1190]];

/**
 * Talk too far away to understand: voices with their own pitch, speaking in phrases of syllables with pauses for the others.
 * Made at a third of the rate, since distance leaves nothing above 2.5 kHz, then smoothed with a soft bed of walla below it.
 */
function crowd(n: number, rate: number, src: Sources, length: number): [Float32Array, Float32Array] {
  const low = 3, r = rate / low, m = Math.ceil(n / low), rand = random(7);
  const left = new Float32Array(m), right = new Float32Array(m);
  const voices = Math.round(Math.max(2, Math.min(16, src.people.length * 0.5)));
  for (let v = 0; v < voices; v++) {
    const kind = rand(), base = kind < 0.12 ? 240 + rand() * 50 : kind < 0.55 ? 175 + rand() * 55 : 95 + rand() * 40, scale = base > 230 ? 1.3 : base > 160 ? 1.15 : 1;
    const x = src.people[Math.floor(rand() * src.people.length)] ?? 0, [gl, gr] = pan((x / src.half) * 0.75), gain = 0.45 + 0.55 * rand();
    for (let t = rand() * 6; t < length; ) {
      const dur = 0.6 + rand() * 2.6, phrase = speak(dur, base, scale, r, rand);
      addAt(left, t * r, phrase, gl * gain);
      addAt(right, t * r, phrase, gr * gain);
      t += dur + 0.3 + Math.pow(rand(), 2) * 5.5;
    }
  }
  // walla: the blur of many more voices than are drawn
  const walla = (seed: number) => {
    const white = noise(m, random(seed)), out = new Float32Array(m), f = new Svf(r).tune(480, 0.9), cycles = Math.max(1, Math.round(length / 23));
    around(m, r * 0.5, (i, write) => { f.run(white[i]); if (write) out[i] = f.band * (0.75 + 0.25 * Math.sin((2 * Math.PI * cycles * i) / m)); });
    return out;
  };
  let speech = 0;
  for (let i = 0; i < m; i += 5) speech += left[i] * left[i];
  speech = Math.sqrt(speech / Math.ceil(m / 5)) || 1;
  const wl = walla(303), wr = walla(404);
  let w = 0;
  for (let i = 0; i < m; i += 5) w += wl[i] * wl[i];
  w = Math.sqrt(w / Math.ceil(m / 5)) || 1;
  for (let i = 0; i < m; i++) { left[i] = left[i] / speech + (wl[i] / w) * 0.35; right[i] = right[i] / speech + (wr[i] / w) * 0.35; }
  const outL = upsample(left, low, n), outR = upsample(right, low, n);
  lowpass(outL, rate, 2300);
  lowpass(outR, rate, 2300);
  return [outL, outR];
}

/** One phrase of one voice: a buzzing source with a falling pitch, shaped into syllables by two moving formants. */
function speak(dur: number, base: number, scale: number, r: number, rand: () => number): Float32Array {
  const len = Math.round(dur * r), out = new Float32Array(len);
  const f1 = new Svf(r), f2 = new Svf(r), f3 = new Svf(r).tune(2600 * scale, 7), hiss = new Svf(r).tune(3600, 1.5), tilt = new Svf(r).tune(1500, 0.6);
  let phase = 0, a = VOWELS[0][0] * scale, b = VOWELS[0][1] * scale, pitch = base, syllable = 0, sylEnd = 0, target: [number, number] = VOWELS[0], accent = 1, loud = 1, burst = 0;
  const glide = 1 - Math.exp(-1 / (0.035 * r)), follow = 1 - Math.exp(-1 / (0.06 * r));
  for (let i = 0; i < len; i++) {
    if (i >= sylEnd) {
      syllable = i;
      sylEnd = i + Math.round((0.11 + rand() * 0.17) * r);
      target = VOWELS[Math.floor(rand() * VOWELS.length)];
      accent = 1 + (rand() - 0.5) * 0.14;
      loud = 0.55 + 0.45 * rand();
      burst = rand() < 0.55 ? Math.round((0.015 + rand() * 0.03) * r) : 0;
    }
    const u = i / len, s = (i - syllable) / (sylEnd - syllable);
    // the pitch falls over the phrase and rises a little at the end of some
    pitch += (base * accent * (1.08 - 0.16 * u) - pitch) * follow;
    a += (target[0] * scale - a) * glide;
    b += (target[1] * scale - b) * glide;
    if (i % 8 === 0) { f1.tune(a, 6); f2.tune(b, 9); }
    const dt = pitch / r;
    phase += dt;
    if (phase >= 1) phase -= 1;
    // a sawtooth without the harshest aliasing (polyBLEP)
    let saw = 2 * phase - 1;
    if (phase < dt) { const t = phase / dt; saw -= t + t - t * t - 1; } else if (phase > 1 - dt) { const t = (phase - 1) / dt; saw -= t * t + t + t + 1; }
    tilt.run(saw + (rand() * 2 - 1) * 0.06);
    const voiced = f1.run(tilt.low).band + f2.run(tilt.low).band * 0.8 + f3.run(tilt.low).band * 0.3;
    const shape = Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.08)), 0.7) * loud;
    const edge = Math.min(1, i / (0.05 * r), (len - i) / (0.08 * r));
    const consonant = i - syllable < burst ? hiss.run(rand() * 2 - 1).band * 0.35 : 0;
    out[i] = (voiced * shape + consonant) * edge;
  }
  return out;
}

/** Partials of a church bell against its nominal: hum, prime, tierce, quint, nominal and above; [ratio, level, seconds to fade]. */
const BELL: [number, number, number][] = [[0.5, 0.45, 9], [1, 0.4, 6], [1.183, 0.32, 4.5], [1.506, 0.16, 3], [2, 0.6, 3.6], [2.66, 0.16, 1.8], [3.01, 0.1, 1.4], [4.07, 0.06, 0.9]];

/** A short peal of three bells from the tower, once per loop of the sound, far away. */
function bells(n: number, rate: number, src: Sources, length: number): [Float32Array, Float32Array] {
  const left = new Float32Array(n), right = new Float32Array(n), rand = random(23), { x, near } = src.church!, [gl, gr] = pan((x / src.half) * 0.8);
  const nominals = [587, 494, 392]; // D, B, G: a falling minor-major round
  const start = length * 0.37, rounds = 4;
  for (let k = 0; k < rounds * nominals.length; k++) {
    const nominal = nominals[k % nominals.length], t = start + k * 0.95 + (rand() - 0.5) * 0.06 + (k % 3 === 0 && k ? 0.5 : 0);
    const strike = toll(nominal, rate, rand, k < 3 ? 0.7 + 0.1 * k : k >= rounds * 3 - 3 ? 0.85 : 1);
    addAt(left, t * rate, strike, gl);
    addAt(right, t * rate, strike, gr);
  }
  lowpass(left, rate, near ? 3200 : 1700);
  lowpass(right, rate, near ? 3200 : 1700);
  return [left, right];
}

function toll(nominal: number, rate: number, rand: () => number, level: number): Float32Array {
  const len = Math.round(9 * rate), out = new Float32Array(len);
  for (const [ratio, amp, fade] of BELL) {
    const f = nominal * ratio, beat = 0.4 + rand() * 1.2, start = rand() * Math.PI * 2;
    for (let i = 0; i < len; i++) {
      const t = i / rate, decay = Math.exp((-t * 4.6) / fade);
      out[i] += amp * level * decay * (Math.sin(2 * Math.PI * f * t + start) + 0.6 * Math.sin(2 * Math.PI * (f + beat) * t));
    }
  }
  // the clapper: a short knock at the start
  const knock = new Svf(rate).tune(1900, 1.2);
  for (let i = 0; i < rate * 0.012; i++) out[i] += knock.run((rand() * 2 - 1) * (1 - i / (rate * 0.012))).band * 0.6 * level;
  for (let i = 0; i < 64; i++) out[i] *= i / 64;
  return out;
}

/** The little bells on a harness: a fixed set of pitches per horse, a few struck at each step. */
function harness(n: number, rate: number, src: Sources, loop: number, loops: number): [Float32Array, Float32Array] {
  const left = new Float32Array(n), right = new Float32Array(n), rand = random(31);
  for (const c of src.carriages) {
    const pitches = Array.from({ length: 5 }, () => 2600 + rand() * 3600), horses = Number(c.params?.horses ?? 1), scale = c.scale ?? 1;
    const shake = (t: number, x: number, strength: number, count: number, spread: number) => {
      // louder in view, fading over about a third of a frame outside it
      const out = Math.max(0, Math.abs(x) - src.half), near = Math.exp(-out / (src.half * 0.7)) * strength * scale;
      if (near < 0.01) return;
      const [gl, gr] = pan(x / (src.half * 1.2));
      for (let k = 0; k < count; k++) {
        const ring = tinkle(pitches[Math.floor(rand() * pitches.length)], rate, rand), at = (t + rand() * spread) * rate, v = near * (0.5 + 0.5 * rand());
        addAt(left, at, ring, gl * v);
        addAt(right, at, ring, gr * v);
      }
    };
    if (c.travel?.paws) {
      // a walk has four footfalls per stride, a trot two; each shakes the harness
      const { travel } = c, paws = travel.paws!, beats = paws.cycles * (paws.pace === 'walk' ? 4 : 2) * horses;
      for (let r = 0; r < loops; r++) for (let b = 0; b < beats; b++) {
        const t = ((b + (horses > 1 && b % 2 ? 0.35 : 0) + (rand() - 0.5) * 0.08) / beats) * loop, u = (t / loop) * travel.cycles + travel.offset;
        shake(r * loop + t, c.x + travel.distance * (u - Math.floor(u)), b % 2 ? 0.6 : 1, 1 + Math.floor(rand() * 3), 0.03);
      }
    } else for (const motion of c.motions ?? []) {
      // a tossed head shakes the bells; a slow look around does not
      if (motion.kind !== 'gesture' || !motion.part.endsWith('-neck') || (motion.hold ?? 0) > 0.3) continue;
      for (let r = 0; r < loops; r++) for (const at of motion.at) shake(r * loop + at + motion.duration * 0.15, c.x, 1, 6 + Math.floor(rand() * 4), 0.35);
    }
  }
  return [left, right];
}

function tinkle(freq: number, rate: number, rand: () => number): Float32Array {
  const fade = 0.09 + rand() * 0.16, len = Math.round(fade * 4 * rate), out = new Float32Array(len);
  for (const [ratio, amp] of [[1, 1], [2.76, 0.35], [5.4, 0.15]] as const) {
    const f = freq * ratio;
    if (f > rate * 0.45) continue;
    const start = rand() * Math.PI * 2;
    for (let i = 0; i < len; i++) out[i] += amp * Math.exp(-i / (fade * rate * (ratio > 1 ? 0.5 : 1))) * Math.sin((2 * Math.PI * f * i) / rate + start);
  }
  // the loose ball inside rattles: a short bright noise
  const rattle = new Svf(rate).tune(6500, 1.4), shake = Math.round(0.03 * rate);
  for (let i = 0; i < shake && i < len; i++) out[i] += rattle.run(rand() * 2 - 1).band * 0.5 * (1 - i / shake);
  for (let i = 0; i < 24; i++) out[i] *= i / 24;
  return out;
}
