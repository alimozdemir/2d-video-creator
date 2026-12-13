/**
 * A mix: one scene loop under a playlist, with the name of each song shown when it starts.
 * Lives in mixes/<name>.json; `npm run music -- init <scene>` writes one with every default spelled out.
 */
import { z } from 'zod';

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'a color like #FFF4E0');

export const Track = z.object({
  /** File name inside the music folder, e.g. "1-Snow on the Rails.mp3". */
  file: z.string(),
  /** Shown in the video and the tracklist. Taken from the file name, change it freely. */
  title: z.string(),
  artist: z.string().default(''),
  /** false leaves the song out without deleting it. */
  enabled: z.boolean().default(true),
  /** Extra loudness for this song, after the mix brought every song to the same level. */
  gainDb: z.number().default(0),
  /** Length, filled in by init and sync; only shown, the render measures it again. */
  seconds: z.number().optional(),
});
export type Track = z.infer<typeof Track>;

export const Mix = z.object({
  scene: z.string(),
  theme: z.string().nullish(), filter: z.string().nullish(), people: z.string().nullish(),
  /** drawn, anime or cartoon, as in npm run export --art; painted art needs its paintings (npm run paint). */
  art: z.string().nullish(),
  /** Video title for description.txt; the scenario's or plate's title when left out. */
  title: z.string().nullish(),
  music: z.object({
    /** Folder with the songs, from the repo root. */
    folder: z.string().default('music'),
    /** sequence: in the order of their numbers, again and again. shuffle: every song once per round, in an order the seed picks. */
    order: z.enum(['sequence', 'shuffle']).default('shuffle'),
    /** The same seed always gives the same order; change it for another. */
    seed: z.number().int().default(1),
    /** Length of the video. null: every song once. */
    minutes: z.number().positive().nullable().default(60),
    /** finish: the last song plays to its end, so the video runs a little over. cut: the video ends at `minutes`, the last song fades out. */
    ending: z.enum(['finish', 'cut']).default('finish'),
    /** Ambience alone before the first song. */
    startDelaySeconds: z.number().min(0).default(4),
    /** Ambience alone between songs. */
    gapSeconds: z.number().min(0).default(3),
    /** Songs that overlap, fading into each other; 0 for none. Takes the place of the gap. */
    crossfadeSeconds: z.number().min(0).default(0),
    /** A short fade at both ends of every song, against clicks. */
    fadeSeconds: z.number().min(0).default(1),
    /** Ambience alone after the last song. */
    tailSeconds: z.number().min(0).default(6),
    /** Every song is brought to this integrated loudness (LUFS); YouTube plays at -14. null leaves songs as they are. */
    loudness: z.number().nullable().default(-14),
  }).prefault({}),
  tracks: z.array(Track).default([]),
  titles: z.object({
    enabled: z.boolean().default(true),
    /** {title}, {artist} and {n} (the number in the file name) are filled in. */
    text: z.string().default('♪  {title}'),
    /** A smaller second line; left out when it comes out empty. */
    subtext: z.string().default('{artist}'),
    /** After the song starts, when the name fades in, and how long it stays. */
    delaySeconds: z.number().min(0).default(1.5),
    showSeconds: z.number().positive().default(8),
    fadeInMs: z.number().int().min(0).default(900),
    fadeOutMs: z.number().int().min(0).default(1200),
    /** Any font installed on this computer. */
    font: z.string().default('Georgia'),
    /** Sizes and margins are in pixels of a 1080-pixel-high picture. */
    size: z.number().positive().default(42),
    subSize: z.number().positive().default(30),
    italic: z.boolean().default(true),
    bold: z.boolean().default(false),
    color: color.default('#FFF6E6'),
    subColor: color.default('#E8DCC8'),
    /** A soft dark halo, so the name reads on bright and dark parts alike. */
    shadowColor: color.default('#000000'),
    shadowOpacity: z.number().min(0).max(1).default(0.45),
    halo: z.number().min(0).default(2),
    blur: z.number().min(0).default(4),
    marginLeft: z.number().min(0).default(72),
    marginBottom: z.number().min(0).default(64),
  }).prefault({}),
  ambience: z.object({
    /** The scene's own wind and bells under the music, heard alone in the gaps. */
    enabled: z.boolean().default(true),
    volumeDb: z.number().default(0),
    /** The ambience repeats this often, so it does not repeat with every loop of the picture. */
    loopSeconds: z.number().positive().default(300),
  }).prefault({}),
  video: z.object({
    fps: z.number().positive().default(30),
    /** Pixels per scene pixel. 2 draws a 1920×1080 scene at 3840×2160 (4K); a painted scene is drawn from its full painting, no upscaling. */
    scale: z.number().positive().default(1),
    /** Quality of the final video; lower is better and bigger. */
    crf: z.number().min(0).max(51).default(18),
    /** x264 speed: ultrafast … veryslow. Slower is smaller at the same quality. */
    preset: z.string().default('veryfast'),
    fadeInSeconds: z.number().min(0).default(2),
    fadeOutSeconds: z.number().min(0).default(4),
    /** Moment of the loop for thumbnail.jpg. */
    thumbnailSecond: z.number().min(0).default(22),
  }).prefault({}),
});
export type Mix = z.infer<typeof Mix>;
