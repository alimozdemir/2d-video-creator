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
| `npm run gallery` | All assets and their variations |
| `npm run validate` | Checks colors, sizes, rig parts, determinism, the feet of every walker, and collisions between skaters |
| `npm run typecheck` | Strict TypeScript check |
| `npm run showcase` | Renders the asset stills (Chrome on macOS) |

## Where things are

| Folder | Content |
|---|---|
| `styles/` | Tokens and `STYLE.md` per style. `active.ts` lists the styles in use: only `2d`. `mat` and `mono` are kept and still work for assets that have them |
| `assets/shared/` | The drawings. `assets/<style>/` binds them to a style |
| `engine/` | Loading, layers, rig, motion, walking (`gait.ts`), arms (`arm.ts`), skaters and other turning people (`figure-*.ts`) |
| `fx/` | Snow, rain, steam, light, fog and more |
| `scenes/` | Scene configs, plain data |
| `tools/` | Preview, gallery, validator, stills |

## Guides

- [Making a new asset](ASSET_PROMPT.md)
- [Animating an SVG asset](docs/ANIMATION.md)

## How scenes work

`window.renderFrame(t)` draws the scene as a pure function of `t` seconds, and `window.ready` turns true when everything is loaded.
There are no clocks or unseeded random numbers in scene logic, and t = loop length looks exactly like t = 0.
`?render=1` shows the bare frame, `?t=12.5` picks a moment, `?view=x,y,zoom&detail=3` gives a sharp close-up.

## Status and later phases

Phases 1 (assets) and 2 (scenes and engine) exist. **Phases 3 and 4 are on hold and not built.** This is the plan for them:

**Phase 3, checking and capture**
- Automated loop-seam pixel test and scene validation
- Capture: Puppeteer calls `renderFrame(i / fps)` and pipes the PNGs to ffmpeg (`libx264 -preset veryfast -crf 18`)

**Phase 4, scenarios**
- A JSON schema for scenes, so an AI can write one from a one-line prompt
- `ffmpeg -stream_loop` to stretch a loop to hours
- Audio layers and occasional events
