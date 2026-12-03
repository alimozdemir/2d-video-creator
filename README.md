# Ambience scenes

Cozy 2D/2.5D looping scenes for long ambience videos, made from code-drawn SVG assets and rendered with Three.js.

| Scene | File |
|---|---|
| Christmas market on Stortorget, Gamla Stan | `scenes/2d/exterior/gamla-stan-christmas.ts` |
| Round ice rink in the city center | `scenes/2d/exterior/city-ice-rink.ts` |
| Rainy bookshop (early test) | `scenes/2d/interior/rainy-bookshop.ts` |

## Commands

| Command | What it does |
|---|---|
| `npm install` | Set up |
| `npm run dev` | Scene preview: scrubber, layers, zoom, slow motion, frame steps, loop-seam check, pop scan |
| `/new-scene …` in Claude Code | Writes a new scene from your description, see [docs/SCENARIOS.md](docs/SCENARIOS.md) |
| `npm run scenario` | The scenario tool behind it: brief, checks, unattended batches |
| `npm run look -- <scene>` | Pictures, close-ups and motion checks of a scene |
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
| `styles/filters/` | Nine filters that change colors and picture quality |
| `assets/shared/` | The drawings. `assets/<style>/` binds them to a style |
| `engine/` | Loading, layers, rig, motion, walking (`gait.ts`), animals (`quadruped.ts`, `animals.ts`), wheels (`vehicle.ts`), leashes and reins (`rope.ts`, `ties.ts`), arms (`arm.ts`), skaters and other turning people (`figure-*.ts`) |
| `fx/` | Snow, rain, steam, light, fog and more |
| `scenes/` | Hand-written scenes, plain data |
| `scenario/` | Scenario format, prompt, LLM connection and composer |
| `scenarios/` | Scenarios as JSON. Each one is also a scene |
| `tools/` | Preview, gallery, validator, stills, scenario and look commands |
| `.claude/skills/` | `new-scene`: how Claude writes, looks at and fixes a scene |

## Guides

- [Making a new asset](ASSET_PROMPT.md)
- [Animating an SVG asset](docs/ANIMATION.md)
- [People: how they are painted](docs/PEOPLE.md)
- [Themes: what things look like](docs/THEMES.md)
- [Filters: colors and film effects](docs/FILTERS.md)
- [Writing scenes with an LLM](docs/SCENARIOS.md)

## How scenes work

`window.renderFrame(t)` draws the scene as a pure function of `t` seconds, and `window.ready` turns true when everything is loaded.
There are no clocks or unseeded random numbers in scene logic, and t = loop length looks exactly like t = 0.
`?render=1` shows the bare frame, `?t=12.5` picks a moment, `?theme=1900s` a theme, `?filter=vintage` a filter, `?people=storybook` the other kind of people, `?view=x,y,zoom&detail=3` gives a sharp close-up.

## Phases

| Phase | Content | Status |
|---|---|---|
| 1. Assets | Styles, drawings, gallery, validator | done, grows as needed |
| 2. Scenes and engine | Layers, motion, walking, skating, effects, themes, filters, painted people, preview | done |
| 3. Scenario engine | Scenes written with an LLM: one sentence in, a checked scene out, as many as you like | built, see [docs/SCENARIOS.md](docs/SCENARIOS.md) |
| 4. Capture and video | Turn finished scenes into videos | next, not built |

**Phase 3, scenario engine** merges what used to be spread over two phases: the JSON format an LLM writes, and the checks that keep scenes correct.

- A compact scenario format without coordinates, and a composer that turns it into a scene
- The MVP runs in your Claude Code session with the `new-scene` skill, on your subscription
- Optional: `npm run scenario` for unattended batches through the `claude` command, and the Anthropic API for later (`--via api`)
- Automatic checks and repair, for scenarios and for hand-written scenes
- Later: more places and seasons, guided by the `wishes` in the scenarios

**Phase 4, capture and video**

- Capture: Puppeteer opens `?render=1` and calls `renderFrame(i / fps)`; the frames go to ffmpeg (`libx264 -preset veryfast -crf 18`)
- Loop-seam check as part of every capture
- `ffmpeg -stream_loop` to stretch a loop to 1 to 3 hours
- Audio layers (crowd, wind, bells) and occasional events
- Title, description and thumbnail from the scenario's title and idea
