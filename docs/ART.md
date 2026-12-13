# Art: drawn or painted

`art` picks how assets look, next to theme, filter and people. Every scene works with every value, and the drawings stay as they are.

| Art | Look |
|---|---|
| `drawn` | The SVG drawings. The default |
| `anime` | Repainted by Flux as hand-painted anime film backgrounds. Painted so far: buildings |
| `cartoon` | Redrawn by Flux as a frame of a 1940s hand-drawn cartoon series: even black ink outlines, flat cel colors, hard-edged shadows, a faded vintage palette. Not a painting, not realistic. Painted so far: buildings, ground, stalls, trees and props |

People and animals always stay drawn. Everything without a painting stays drawn too.

## Use it

- **Scenes:** `npm run dev` has an Art menu. `npm run look -- <scene> --art anime` writes a picture, `npm run export -- <scene> --art anime` a video.
- **For good:** `art: 'anime'` in a scene in `scenes/`.
- **Another art:** an entry in `artNames` and `artStyles` in `styles/art.ts` with its prompt, then `npm run paint -- <scene> --art <name>`. Prompts describe the look; no studio or artist names (see docs/CHANNEL.md).

A placement whose painting does not exist yet is drawn, with a warning in the console.

## How it works

The model repaints the asset's own drawing, so the painting lines up with it. The engine then keeps the drawing's outline and takes the painting's colors inside it (`engine/paint.ts`): every slice keeps its alpha, so parts still move, hide and sort as before.

- **What gets painted:** `paintable` in `styles/art.ts`: buildings, ground, stalls, trees and props, never people or animals. `vector` parts stay drawn and are left out of the picture the model sees: what moves (clock hands, a seller's head), light (window glow, lamp glass, fairy lights, the tree's star) and steam. They are always cut into slices of their own when painting, even when they do not move, or the painting would cover them. `apart` parts (a house's side wall) never lie over the rest, so hiding one needs no painting of its own.
- **No names:** lettering (`lettering()` in `assets/kit.ts`, marked `data-lettering`) is left out of the picture the model sees, so sign boards and shop names come back blank: the model garbles letters. Lettering inside a `vector` part (neon signs in `lights`) stays drawn.
- **Free details:** an asset with `free` in `paintable` (the market stalls) lets the model redraw what sits on it (goods, jars, hearts) as simple cartoon shapes; only the outline and the big parts must stay. The others keep every detail of the drawing.
- **One painting per look:** the file name is a hash of asset, params, theme and the hidden parts. Two placements that look the same share one. A painting is made from the plain colors, so it serves every filter; the filter adds only its film finish, as on plates.
- **Files:** `assets/painted/<art>/<asset>-<hash>.webp` (lossy WebP, alpha kept) and a `.json` with params, prompt, model, quality, cost and the scenes that use it. `gen/` beside them holds the drawing sent, the model's raw answer and every replaced painting. It is not in git.

## Making paintings

```
npm run paint -- <scene> [--art anime] [--theme 1900s] [--quality low|high] [--res 1K] [--only <file part>] [--redo] [--dry]
```

It opens the scene in headless Chrome, collects every placement that wants a painting and asks the model for those that are missing. It needs `OPENROUTER_API_KEY` in `.env`, like `npm run gen`.

| Option | |
|---|---|
| `--dry` | Lists what would be painted, spends nothing |
| `--only gable-house,street` | Only files whose name contains one of these |
| `--redo` | Paints again what exists. The old painting moves to `gen/` |
| `--quality`, `--res` | Default `low` and `1K`: drafts, $0.0075 each |

The drawing is padded to the nearest shape Flux paints and sent on a flat blue backdrop (some facades are green). The answer is cropped back, keyed, and its colors are grown 24 px past the outline, so a small drift between painting and drawing never shows the backdrop. When Flux repaints the backdrop too, keying is skipped ("kept as painted"); that is harmless, since the drawing decides the outline.

Drawings wider than 3:1 (the ground, a row of roofs) are sent at 800 px or more on the short side and painted in overlapping tiles of about 2:1, blended over the overlap. In one picture they would fill a thin band of the frame, and the model would invent stones three times too big.

## Drafts first

Paintings start as drafts, low quality at 1K. `assets/painted/QUALITY.md` lists every painting and its quality, and `npm run paint` rewrites it. When the look is settled, make them final:

```
npm run paint -- <scene> --redo --quality high --res 2K
```

## Limits

- A painting belongs to one set of params: change a house's width or seed, and it needs a new one. A changed drawing (a new window in `gable-house.ts`) is not noticed; `--redo` the scenes that use it.
- Painted parts cannot change shape. The model may only restyle what the drawing has.
- Cobbles in tiled ground are still a little bigger than drawn, and the tiles may differ slightly in tone.
- People and animals are not painted: those that walk, skate or turn need more than a repaint.
