# Ambience scenes

Cozy 2D/2.5D looping scenes for long ambience videos, made from code-drawn SVG assets and rendered with Three.js.

| Scene | File |
|---|---|
| Christmas market on Stortorget, Gamla Stan | `scenes/2d/exterior/gamla-stan-christmas.ts` |
| Round ice rink in the city center | `scenes/2d/exterior/city-ice-rink.ts` |
| Small ice rink in Gamla Stan, with a lane that bends away behind the square | `scenes/2d/exterior/gamla-stan-rink.ts` |
| Night train through the snow (painted) | `plates/night-train/plate.json` |
| Night train, second painting (painted) | `plates/night-train-2/plate.json` |
| Night train, asleep over a book (painted) | `plates/night-train-3/plate.json` |
| Night Train North, seen from outside: Stockholm to Kiruna, 3 hours, no loop | `journeys/night-train-north-outside/journey.json` |
| Night Train North through the four seasons: one ride, one year | `journeys/night-train-north-seasons/journey.json` |
| Night Train North from the air (2.5D): the camera flies around the train | `journeys/night-train-north-flight/journey.json` |
| Foggy park with a bench (scenario) | `scenarios/foggy-park-bench.json` |

Scenes are made in two ways: drawn in code from SVG assets, or **painted**: a finished painting animated in layers, see [docs/PLATES.md](docs/PLATES.md).

## Commands

| Command | What it does |
|---|---|
| `npm install` | Set up |
| `npm run dev` | Scene preview: scrubber, layers, zoom, slow motion, frame steps, loop-seam check, pop scan |
| `/new-scene …` in Claude Code | Writes a new scene from your description, see [docs/SCENARIOS.md](docs/SCENARIOS.md) |
| `/new-plate …` in Claude Code | Builds a painted scene with Claude: from a painting you give it, or from an idea (it generates the painting), see [docs/PLATES.md](docs/PLATES.md) |
| `npm run gen -- image` / `strip` / `layer` | Generates pictures with an image model through OpenRouter (Flux 3.1): new paintings, edits and combinations, window strips, layers. Needs `OPENROUTER_API_KEY` in `.env` (see `.env.example`) |
| `npm run paint -- <scene>` | Paints the buildings of a scene with Flux for `--art anime` or `--art cartoon` (1940s cartoon), as cheap drafts first, see [docs/ART.md](docs/ART.md) |
| `npm run plate -- grid <image>` / `prompts <name>` | Pixel grid to read coordinates off a painting; the image prompts of a plate |
| `npm run scenario` | The scenario tool behind it: brief, checks, unattended batches |
| `npm run look -- <scene>` | Pictures, close-ups and motion checks of a scene |
| `npm run export -- <scene>` | A one-hour video of the scene with quiet sound, see [Export](#export) |
| `npm run journey -- plan` / `check` / `samples` / `render night-train-north` | A long ride that never repeats: Stockholm to Kiruna in 3 hours (`-outside`: the train seen from outside, `-seasons`: a year in one ride, `-flight`: 2.5D from the air), see [docs/JOURNEYS.md](docs/JOURNEYS.md) |
| `npm run music -- init <scene>` / `plan` / `render <mix>` | A music video: the scene's loop under songs from `music/`, each song's name shown as it starts, set up in `mixes/<mix>.json`, see [docs/MUSIC.md](docs/MUSIC.md) |
| `npm run gallery` | All assets and their variations, in any theme and filter, with painted or storybook people, or side by side |
| `npm run validate` | Checks colors, sizes, rig parts, determinism, the feet of every walker, dog and horse, rolling wheels, and collisions between skaters |
| `npm run typecheck` | Strict TypeScript check |
| `npm run showcase` | Renders the asset stills (Chrome on macOS) |

## Where things are

| Folder | Content |
|---|---|
| `styles/` | Tokens and `STYLE.md` per style. `active.ts` lists the styles in use: only `2d`. `mat` and `mono` are kept and still work for assets that have them |
| `styles/people.ts`, `assets/people/` | Painted people: brush, anatomy, outfits, heads and hats |
| `assets/animals/` | Horse, carriage and six kinds of dogs (two of them poodles), painted like the people |
| `styles/themes.ts`, `assets/eras/` | Four themes that change shapes and clothes: pastel, 1900s, 1950s, 1990s |
| `styles/filters/` | Ten filters that change colors and picture quality |
| `styles/art.ts`, `engine/paint.ts`, `assets/painted/` | Painted art: which assets Flux repaints, how the paintings are laid over the drawings, the paintings and their quality list (`QUALITY.md`) |
| `assets/shared/` | The drawings. `assets/<style>/` binds them to a style |
| `engine/` | Loading, layers, rig, motion, walking (`gait.ts`), animals (`quadruped.ts`, `animals.ts`), wheels (`vehicle.ts`), leashes and reins (`rope.ts`, `ties.ts`), arms (`arm.ts`), skaters and other turning people (`figure-*.ts`) |
| `fx/` | Snow, rain, steam, light, fog and more |
| `scenes/` | Hand-written scenes, plain data |
| `audio/` | The sound: wind and bells synthesized from the scene, or the rain and fire a scene asks for |
| `music/`, `mixes/` | Songs for music videos (not in git), and one mix file per music video |
| `scenario/` | Scenario format, prompt, LLM connection and composer |
| `scenarios/` | Scenarios as JSON. Each one is also a scene |
| `plates/`, `engine/plate/` | Painted scenes and their engine: strips, cut, warps, plate effects |
| `tools/gen/` | Image generation through OpenRouter, keying, stitching strips |
| `tools/` | Preview, gallery, validator, stills, scenario and look commands |
| `.claude/skills/` | `new-scene`: how Claude writes, looks at and fixes a scene |

## Guides

- [Making a new asset](ASSET_PROMPT.md)
- [Animating an SVG asset](docs/ANIMATION.md)
- [People: how they are painted](docs/PEOPLE.md)
- [Themes: what things look like](docs/THEMES.md)
- [Filters: colors and film effects](docs/FILTERS.md)
- [Art: drawn or painted by Flux](docs/ART.md)
- [Journeys: long rides that never repeat](docs/JOURNEYS.md)
- [Writing scenes with an LLM](docs/SCENARIOS.md)
- [Painted scenes](docs/PLATES.md)
- [Music videos](docs/MUSIC.md)

## How scenes work

`window.renderFrame(t)` draws the scene as a pure function of `t` seconds, and `window.ready` turns true when everything is loaded.
There are no clocks or unseeded random numbers in scene logic, and t = loop length looks exactly like t = 0.
`?render=1` shows the bare frame, `?t=12.5` picks a moment, `?theme=1900s` a theme, `?filter=vintage` a filter, `?people=storybook` the other kind of people, `?art=anime` or `?art=cartoon` painted buildings, `?view=x,y,zoom&detail=3` gives a sharp close-up.

## Phases

| Phase | Content | Status |
|---|---|---|
| 1. Assets | Styles, drawings, gallery, validator | done, grows as needed |
| 2. Scenes and engine | Layers, motion, walking, skating, effects, themes, filters, painted people, preview | done |
| 3. Scenario engine | Scenes written with an LLM: one sentence in, a checked scene out, as many as you like | built, see [docs/SCENARIOS.md](docs/SCENARIOS.md) |
| 4. Capture and video | Turn finished scenes into videos with quiet sound | built, see [Export](#export) |
| 5. Music videos | The 60 s loop under a playlist, song names in ASS subtitles, one JSON per video | built, see [docs/MUSIC.md](docs/MUSIC.md) |

**Phase 3, scenario engine** merges what used to be spread over two phases: the JSON format an LLM writes, and the checks that keep scenes correct.

- A compact scenario format without coordinates, and a composer that turns it into a scene
- The MVP runs in your Claude Code session with the `new-scene` skill, on your subscription
- Optional: `npm run scenario` for unattended batches through the `claude` command, and the Anthropic API for later (`--via api`)
- Automatic checks and repair, for scenarios and for hand-written scenes
- Later: more places and seasons, guided by the `wishes` in the scenarios

**Phase 4, capture and video**

- Capture: headless Chrome opens `?render=1&capture=1`, calls `renderFrame(i / fps)` for one loop and sends the raw pixels to ffmpeg (`libx264 -preset veryfast -crf 18`), about 50 frames per second
- The loop seam is checked before every capture
- The loop is encoded once and repeated with `-stream_loop` to any length, without encoding it again
- Audio layers (wind, bells, or the rain and fire a scene asks for); `--no-audio` leaves them out
- Title, description and thumbnail from the scenario's title and idea

## Export

```
npm run export -- <scene> [--minutes 60] [--no-audio] [--volume -3] [--fps 30] [--crf 18] [--audio-loop 300] [--thumbnail 22] [--theme 1900s] [--filter 1970s] [--people storybook]
```

It writes `videos/<scene>/` (not in git): `<scene>.mp4`, `thumbnail.jpg` (the frame at `--thumbnail` seconds) and `description.txt`. A one-hour video takes about a minute: the capture of one 60 s loop, then a copy.

**Sound.** `audio/ambience.ts` synthesizes it from what is in the scene, the same on every run, and every sound has a reason in the picture.

| Layer | When | How |
|---|---|---|
| Wind | Always; a muffled draught indoors | Noise opened by slow gusts. Stronger the more snow falls, calmer in fog |
| Church bells | Outdoors, near houses | A short peal from the church tower when one is in the scene, else far off behind the roofs; once per sound loop |
| Harness bells | With a carriage | Jingle with the steps of a driving horse, louder while it is in view; a waiting horse jingles when it tosses its head |

The wind and bells are low on purpose: about -33 to -35 LUFS, with no voices, and bell strikes are softened above -6 dBFS. `--volume` adds or takes away dB. The sound loops every `--audio-loop` seconds (5 minutes, in whole loops of the scene), so it does not repeat every minute while the picture does, and the harness bells stay in step with the horse. `--no-audio` exports the picture alone.

**Rain and fire.** A scene can name its background instead, and then hears only that, without wind or bells. In a `plate.json` (or a scene config):

```json
"sound": [{ "type": "rain", "level": 0.5, "pan": 0.2 }, { "type": "fire", "level": 0.3, "pan": -0.35 }]
```

`level` is the volume of each sound: 1 is -18 LUFS, 0.5 is 6 dB lower, 0.3 is 10.5 dB lower. `pan` leans it to the left (-1) or right (1). The rain is synthesized (`audio/rain.ts`). The fire is `audio/recordings/fire-crackling.flac`, 17 s long, cut and laid in a new order so it does not audibly repeat (`audio/fire.ts`). `audio/background.ts` mixes them.

In `npm run dev`, **Sound off/on** plays one loop of the same sound along with the picture; its tooltip lists the layers.
