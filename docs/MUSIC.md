# Music videos

A scene's 60 s loop under a playlist, for long ambience videos on YouTube. When a song starts, its name fades in at the bottom left, burned into the picture from an ASS (Advanced SubStation Alpha) subtitle file. Everything is driven by one JSON file per video, the **mix**.

## Steps

1. Put the songs in `music/`, numbered: `1-Snow on the Rails.mp3`, `2-Lanterns at Dusk.mp3`, … (mp3, m4a, aac, wav, flac, ogg, opus). They stay out of git.
2. `npm run music -- init night-train-2` writes `mixes/night-train-2-music.json` with every song and every setting spelled out.
3. Change what you like in it: order, length, titles, font, gaps.
4. `npm run music -- plan night-train-2-music` prints the order and start times, without rendering.
5. `npm run music -- render night-train-2-music` writes `videos/night-train-2-music/`.

| Command | What it does |
|---|---|
| `init <scene> [--name <mix>] [--folder music] [--force]` | A new mix for a scene, with the songs now in the folder and a random seed. `--name` for several mixes of one scene |
| `sync <mix>` | Adds songs that are new in the folder to the mix file, drops gone ones, keeps your edits |
| `plan <mix> [--minutes 2]` | The timeline |
| `render <mix> [--minutes 2] [--recapture]` | The video. `--minutes` makes a short test that is cut at that length. `--recapture` draws the loop again after the scene changed |

Songs added to the folder without `sync` still play, under their file names, and the render says so.

## What it writes

| File | |
|---|---|
| `<mix>.mp4` | H.264 and AAC 256k, 1080p (4K with `video.scale` 2) |
| `description.txt` | Title, the scene's idea, and a tracklist with times; YouTube makes chapters of it (the first song is stamped 0:00) |
| `thumbnail.jpg` | The loop at `video.thumbnailSecond`, without a song name |
| `titles.ass` | The song names; open it in Aegisub to look at the timing |
| `playlist.json` | Every song with its start and length |

## The mix file

```jsonc
{
  "scene": "night-train-2",
  "theme": null, "filter": null, "people": null, "art": null,   // as in npm run export
  "title": null,                                   // for description.txt; else the scene's title
  "music": {
    "folder": "music",
    "order": "shuffle",          // "sequence": by number, over and over. "shuffle": every song once per round, order from the seed
    "seed": 93137,               // same seed, same order; change it for another
    "minutes": 60,               // null: every song once
    "ending": "finish",          // "finish": the last song plays out, a little over. "cut": exactly `minutes`, last song fades out
    "startDelaySeconds": 4,      // ambience alone before the first song
    "gapSeconds": 3,             // and between songs
    "crossfadeSeconds": 0,       // > 0: songs overlap and fade into each other instead
    "fadeSeconds": 1,            // short fades at both ends of every song
    "tailSeconds": 6,            // ambience after the last song
    "loudness": -14              // every song brought to -14 LUFS (YouTube's level); null leaves them as they are
  },
  "tracks": [
    { "file": "1-Snow on the Rails.mp3", "title": "Snow on the Rails", "artist": "", "enabled": true, "gainDb": 0, "seconds": 183.2 }
  ],
  "titles": {
    "enabled": true,
    "text": "♪  {title}",         // {title}, {artist}, {n}
    "subtext": "{artist}",       // smaller second line, left out when empty
    "delaySeconds": 1.5,         // after the song starts
    "showSeconds": 8,
    "fadeInMs": 900, "fadeOutMs": 1200,
    "font": "Georgia", "size": 42, "subSize": 30, "italic": true, "bold": false,
    "color": "#FFF6E6", "subColor": "#E8DCC8",
    "shadowColor": "#000000", "shadowOpacity": 0.45, "halo": 2, "blur": 4,
    "marginLeft": 72, "marginBottom": 64   // pixels of a 1080-high picture
  },
  "ambience": { "enabled": true, "volumeDb": 0, "loopSeconds": 300 },
  "video": { "fps": 30, "scale": 1,   // 2: a 1920×1080 scene drawn at 3840×2160 (4K)
              "crf": 18, "preset": "veryfast", "fadeInSeconds": 2, "fadeOutSeconds": 4, "thumbnailSecond": 22 }
}
```

Only `scene` is required; anything left out takes the default above. In shuffle, a new round never opens with the song that closed the last one.

## How it works

- **Picture.** The loop is captured once, like `npm run export`, and kept in `videos/.loops/` (scene, variant, fps and ambience length in the name), so the next render of any mix of that scene skips Chrome. The loop is repeated with `-stream_loop` and encoded once more, because the names are burned in, with a fade from and to black. An hour takes about six minutes.
- **Sound.** Each song is measured (EBU R128), brought to `loudness` plus its own `gainDb` (raised 12 dB at most), faded at its ends, and placed at its start time. The scene's wind and bells loop underneath, at their quiet level, so they carry the gaps. A limiter keeps the peaks below -1 dBFS.
- **Names.** `titles.ass` has one event per song, bottom left (alignment 1), `\fad` in and out, a soft blurred halo. A name never outlasts its song. Braces and backslashes in song names become brackets and slashes, since ASS reads them as tags.
