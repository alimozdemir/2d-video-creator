/**
 * Songs in a folder and when each one plays. Everything here is pure: the same mix and seed give the same timeline.
 */
import type { Mix, Track } from './config.ts';

export const audioFiles = /\.(mp3|m4a|aac|wav|flac|ogg|opus)$/i;

/** "12 - Snow on the Rails.mp3" → 12, "Snow on the Rails". Files without a number come last. */
export function parseName(file: string): { n: number | null; title: string } {
  const base = file.replace(audioFiles, '').trim();
  const m = /^(\d+)\s*[-_.)]\s*(.+)$/.exec(base);
  return m ? { n: Number(m[1]), title: m[2].trim() } : { n: null, title: base };
}

/** Numbered order, then by name. */
export function byNumber(a: string, b: string): number {
  const x = parseName(a).n ?? Infinity, y = parseName(b).n ?? Infinity;
  return x - y || a.localeCompare(b, undefined, { numeric: true });
}

/** Seeded random numbers in [0, 1). */
export function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Song extends Track { seconds: number; n: number | null }

export interface Slot {
  song: Song;
  /** Seconds into the video. */
  start: number;
  /** How much of the song plays; shorter than the song only when the video is cut. */
  play: number;
  fadeIn: number;
  fadeOut: number;
}

export interface Timeline { slots: Slot[]; total: number }

/** An endless stream of songs: in order, or shuffled per round without the same song twice in a row. */
function* stream(songs: Song[], order: Mix['music']['order'], seed: number): Generator<Song> {
  const random = mulberry32(seed);
  let last: Song | null = null;
  for (;;) {
    const round = [...songs];
    if (order === 'shuffle') {
      for (let i = round.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [round[i], round[j]] = [round[j], round[i]];
      }
      // a new round may not open with the song that closed the last one
      if (round.length > 1 && round[0] === last) {
        const j = 1 + Math.floor(random() * (round.length - 1));
        [round[0], round[j]] = [round[j], round[0]];
      }
    }
    for (const song of round) yield song;
    last = round[round.length - 1];
  }
}

export function plan(mix: Mix, songs: Song[], minutesOverride?: number): Timeline {
  const m = mix.music;
  if (!songs.length) return { slots: [], total: 0 };
  const minutes = minutesOverride ?? m.minutes;
  const cut = minutesOverride !== undefined || m.ending === 'cut';
  const limit = minutes === null ? Infinity : minutes * 60;
  const overlap = m.crossfadeSeconds, fade = Math.max(m.fadeSeconds, overlap);
  const slots: Slot[] = [];
  let t = m.startDelaySeconds;
  const next = stream(songs, m.order, m.seed);
  for (let i = 0; ; i++) {
    if (minutes === null && i === songs.length) break;
    // a song that would start in the last 20 s of a cut video is left out
    if (t >= limit || (cut && t > limit - 20)) break;
    const song = next.next().value as Song;
    const room = cut ? limit - t : Infinity;
    const play = Math.min(song.seconds, room);
    slots.push({ song, start: t, play, fadeIn: i === 0 ? m.fadeSeconds : fade, fadeOut: play < song.seconds ? Math.min(8, play / 2) : fade });
    t += play;
    if (!cut && t >= limit) break;
    t += m.gapSeconds - overlap;
  }
  const last = slots[slots.length - 1];
  const end = last.start + last.play;
  // a cut video is exactly as long as asked, with ambience alone after the last song
  return { slots, total: cut ? limit : end + m.tailSeconds };
}

/** 0:04, 12:30, 1:02:03. */
export function clock(seconds: number, long = seconds >= 3600): string {
  const s = Math.floor(seconds), h = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  const two = (x: number) => String(x).padStart(2, '0');
  return long ? `${h}:${two(mm)}:${two(ss)}` : `${mm}:${two(ss)}`;
}

/** Fills {title}, {artist} and {n}. */
export function fill(template: string, song: Song): string {
  return template.replace(/\{(title|artist|n)\}/g, (_, key: string) => (key === 'n' ? (song.n === null ? '' : String(song.n)) : song[key as 'title' | 'artist'] ?? '')).trim();
}

/**
 * A tracklist YouTube turns into chapters: the first line at 0:00, one line per song as it starts.
 * The first song is stamped 0:00 even when a few seconds of ambience come before it.
 */
export function tracklist(timeline: Timeline): string[] {
  const long = timeline.total >= 3600;
  return timeline.slots.map((slot, i) => `${clock(i === 0 ? 0 : slot.start, long)} ${slot.song.artist ? `${slot.song.artist} – ` : ''}${slot.song.title}`);
}
