# Painted scenes (plates)

The second way to make a scene. Code-drawn scenes (`scenes/`, `scenarios/`) build everything from SVG assets. A painted scene starts from a finished painting, made by a person or an image model, and animates it in layers on top and behind.

A plate lives in `plates/<name>/`: `plate.json` and its images. It shows up in `npm run dev` and works with `npm run look` and `npm run export` like any scene.

## Layers

Back to front. Every position is in pixels of the painting, x to the right and y down from its top-left corner, so it can be read straight off the image.

| Kind | What it does |
|---|---|
| `strip` | Fills a rectangle (the window) with a strip that scrolls `cycles` whole times per loop. Positive moves right, 0 stands still. Nearer strips get more cycles, so the view has depth. `bob` shakes it a pixel, like a carriage on rails |
| `image` | A painting, or a layer over it. `cut` makes a hole in it, `warps` bend small regions (`lift` for breathing, `sway` for curtains, `rise` for painted flames that lick upward, `wag` for a tail: still at its `pin`, bending more toward its tip), with positions in painting pixels on every layer; a warp with `moments` moves only now and then. `clip` keeps a soft-edged rectangle of it, `opacity` and `pulse` fade it, `blend: "screen"` only brightens, `sequence` cuts between drawings like hand-drawn animation |
| `fx` | Effects, from the engine (`steam`, `light`, `dust`, `snow`, `gradient`, `vignette`…) and for plates (`bulbs`, `beam`, `frost`, `drift`) |

A strip comes from an image (`{ "image": "far.webp", "blend": 120 }`) or is painted at load as a stand-in (`{ "paint": "far", "seed": 2, "width": 1700 }`: `sky`, `far`, `mid`, `near`). An image strip must be wider than its rectangle, have alpha where it is see-through, and tile; `blend` cross-fades its ends so any image tiles.

### Cutting the window out

Generated paintings come flat, with the view painted into the window. `cut.hole` is the glass as a polygon with rounded corners. A window with glazing bars takes a list of polygons, one per pane, so the bars stay painted. Inside it, `keep` rules keep what hangs in front of the glass: `warm` for fairy lights, curtains and lamp glare, `dark` for a sprig or a cup, `colorful` for a sprig when the view behind it has dark strokes that must go, `red` for a red sofa or curtain in front of a brown, lamplit town. A rule applies inside a `rect`, or inside a `poly` (any outline); `all` keeps everything inside it, for a curtain or armchair traced along its black outline when its colors are also in the frame that must go. Hide the strip layers in the preview to see the hole.

When only snow should move outside and the view itself stands still, the painting can be its own backdrop: the same image, clipped to the window, then the snow, then the painting with the panes cut out.

When the painted glazing bars are crooked, or something outside (a street lamp) is painted over them, cut the whole opening instead (one convex polygon), keep what hangs in front of it with traced `poly` outlines, and rebuild what is behind: the view repainted by Flux without the window (`gen image` on a crop, "remove the frame, bars, curtains..."), then the snow, then the bars drawn as an even grid in the painting's colors, then the painting. `plates/cat-bookshelfs-winter` does this; its bars come from `gen/window.ts`.

When figures sit in front of the glass with fine outlines (cats with ears and whiskers), let the model draw the mask instead of tracing it: one repaint with the view behind the glass painted flat green (the cut is where it is green, grown by 2 px so outlines stay whole), one with the falling snow removed (the view behind). `plates/three-cats-winter/gen/split.ts` turns them into `view.webp` and `foreground.webp`; snow falls between the two.

### Effects for plates

| Effect | |
|---|---|
| `bulbs` | Halos over painted bulbs, each breathing out of step |
| `beam` | A cone of lamplight with motes drifting in it |
| `frost` | Rime and crystal ferns growing in from the frame of a pane. Painted once, it does not move |
| `drift` | Snow seen from a moving carriage: falls, and is swept sideways `drift` times per loop |
| `vapor` | Steam over a hot drink: wisps that curl wider as they rise, puffs drifting up. Softer and fuller than the engine's `steam`; if the painting already has painted steam, patch it out with a `layer` (see below). `lean` (px, + right) blows its top sideways: chimney smoke in a wind, two overlapping for a fuller plume; `gust: { lean, moments }` blows the top `lean` px further during each moment, eased in and out: give it the lamps' gust moments and the steam bends when the curtains blow. |
| `vapor` with `look: "curl"` | The better-looking steam and smoke: strands led by noise, so they wander, thin out and never cross in a regular braid as the default `wisps` can. Give it a `width` of about half its `height`; two overlapping for chimney smoke |
| `splashes` | Rain landing on wet ground: rings that open and fade, beads thrown up. `area` is the ground's outline, `size` a splash's half-width far and near. Put it under the room layer, so furniture covers it |
| `drift` as rain | Small `radius` (1.5–4) and a high `fall` (70–100): each drop is drawn out along its way, so it reads as a streak |

Engine effects keep their meaning: `x`, `y` is the center, for `steam` the point it rises from. Colors are hex.

### Layers made from the painting

An image model can edit the painting itself, so a layer lines up with it pixel for pixel. Some uses:

- **A light that breathes from inside the painting.** A variant with the lamp, candle or window brighter, clipped to it, with `pulse` and `blend: "screen"`:
  `{ "id": "lamp-glow", "kind": "image", "image": "lamp-glow.webp", "blend": "screen", "opacity": 0.7, "clip": { "rect": { "x": 150, "y": 190, "width": 100, "height": 90 }, "feather": 30 }, "pulse": { "amount": 0.5, "cycles": 6 } }`
- **Night falling, or a lamp switched on**: a variant of the whole picture, faded in with `pulse` over the loop.
- **A figure on its own** (`--key border`), over the painting with the figure removed, so it can move more than a warp allows.
- **Fire or a candle as hand-drawn cels.** In an anime-style painting, warped flames look like jelly; drawn ones read right. Crop the fireplace, have the model redraw only the flames at another moment three times (`gen image --ref crop.jpg --aspect 1:1 --res 1K --fit crop.jpg`, about $0.015 each, and say the back wall stays as it is), and show the crop and the redraws in turn, clipped to the flames:
  `{ "id": "fire", "kind": "image", "image": "fire-0.webp", "at": [150, 1300], "clip": { "rect": { "x": 400, "y": 1530, "width": 540, "height": 720 }, "feather": 50 }, "sequence": { "images": ["fire-1.webp", "fire-2.webp", "fire-3.webp"], "cycles": 120 } }`
  `cycles` is whole runs of the sequence per loop: 120 runs of 4 drawings in 60 s is 8 drawings a second. The motion check leaves sequences out, since they cut on purpose.
- **Blinks, an ear flick: drawings that play now and then.** `moments` instead of `cycles`: the layer's own image rests, and every `gap` seconds one of the `play` runs, a list of [drawing, seconds]. Ask the model for "the in-between drawing of a blink: the eye half closed" and "the eye fully closed" on a head crop, clip tight to the eye:
  `"sequence": { "images": ["eye-1.webp", "eye-2.webp"], "moments": { "gap": [3.5, 8], "seed": 11, "play": [[[1, 0.067], [2, 0.1], [1, 0.067]]] } }`
- **A tail that flicks.** The model moves a tail far too much, or redraws the wrong thing. Cut the tail out of the painting onto its own layer instead, with what shows under it when it lifts below it, and bend it with a `wag` warp with `moments`: `plates/three-cats-winter/gen/tails.ts` traces a tail's outline and makes both pictures.
  `{ "kind": "wag", "pin": [1330, 2545], "at": [1490, 2535], "radius": [240, 170], "amount": 22, "cycles": 1, "moments": { "gap": [5, 12], "seconds": [1.2, 2], "seed": 1 } }`
  The tip moves `amount` px at most; one moment plays `cycles` lifts and settles.
- **Curtains in the wind: drawn states, bent smoothly between them.** Never bend the painted curtain. The room is painted without curtains; each curtain is its own sequence layer built in states, the calm one first:
  1. *Flat*: Flux paints the curtain hanging still into the curtain-free room, copying the painted one's look (`--ref room-crop --ref painted-crop`), so light and style match.
  2. *Small wind*: Flux draws the next moment from the flat picture ("only the lower part stirs, the top does not move"), so it is the same cloth.
  3. *Big wind*: the same, chained from the last breeze drawing laid over the room in a crop wide enough for the cloth to blow into (`gen/flat/gust.sh`). The flow cannot bridge hanging → blown, so the gust run steps through that stretch fast (≈0.07 s a drawing): the cloth whips up, flutters between the peak drawings, and settles slowly. `moments.at` entries `[seconds, run]` put the gust run at the times the lamps flicker and leave breezes between.
  When the Flux cut-out pass fails, a drawing chained to one with a good cut-out can be cut locally (`gen/flat/localcut.py`): the background barely moves between chained drawings.
  To change a length, stretch the cloth's body between the top and the stripes on every key (`gen/flat/stretch.py`): vertical folds stretch well, while Flux asked to lengthen a curtain hardly does. Whatever the hem swings behind (a bouquet on the table) goes on top as its own layer cut from the room (`gen/flat/front.py`), and the curtains sit under the light layers so lamp flicker lights them too.
  Each drawing is cut out by a second pass that paints all but the curtain green (`--key border`), keeping the drawing's own colors (`gen/flat/cut.ts`, which also lines the tops up). `gen/flat/tween.py` makes in-betweens by optical flow (each one key bent a little further), 24 drawings in all; keep them: bending six far-apart keys instead jumps at every hand-over. `gen/flat/flow.py` then writes the flow between each two neighbouring drawings (`curtain-<side>-flow.bin`) and `along`, how far the cloth has moved by each; give both to the sequence as `flow`. The engine bends both neighbours to the moment between them every frame, hands over halfway with a short blend, and paces the motion by movement, so the cloth moves continuously and the far-apart pair in the whip is not crossed in a jolt. `play` entries are then [position, seconds] (12.5 = halfway from drawing 12 to 13): give the turning points of each swing, it eases into and out of them. Never cross-fade two keys: it shows doubled stripes and a see-through hem.
- **A curtain's small drift: one drawing, bent to a drawn pose.** Where two keys hand over, their folds and shadows dissolve into different ones, which shows on a slow swing. For a drift (not a gust), keep the still drawing throughout and bend it so its outline hangs as the stirred key's does: `plates/rainy-cottage-kitchen/gen/flat/drape.py` matches the outlines, writes the six drawings and the exact flow between them. It also cuts the cloth out by color and draws one ink line round it. Never bite the shape of what stands in front (a lamp, a bouquet) out of a moving cloth; let the cloth run on under it.
- **A layer in front is cut along its ink.** A loosely traced outline carries bits of the old background, which show once what is behind moves (`gen/flat/lamp.py`). A glow clipped to a rectangle lights the wall beside the lamp too: give it the lamp's own shape.
- **Rain outside a door, never on the room.** Layer it: the painting as the view, the rain over it, then the room with its doorway see-through (Flux paints the outside flat green; `gen/room.ts` cuts there, keeping 2 px more so chair outlines stay whole). Chairs and frames in front of the doorway then cover the rain.
- **A lamp that flickers when the gust hits.** `pulse` with `moments`: full opacity at rest, dipping `cycles` times in each moment; a negative `amount` flares instead (a stove drawing harder in the draught):
  `"pulse": { "amount": 0.6, "cycles": 4, "moments": { "gap": [10, 20], "seconds": [4.5, 6.5], "seed": 7, "attack": 0.3 } }`

## Generating pictures

`npm run gen` talks to an image model through OpenRouter, by default Flux 3.1 (`black-forest-labs/flux-3-1-image`, change it with `OPENROUTER_IMAGE_MODEL`). Put the key in `.env` at the repo root as `OPENROUTER_API_KEY=...` (see `.env.example`).

| Command | |
|---|---|
| `npm run gen -- image <out> --prompt "..."` | A new picture. `--ref a.png` edits one, several `--ref`s combine them (call them "image 1", "image 2"... in the prompt, up to 10). `--aspect 16:9`, `--res 1K..4K` (default 2K), `--quality low` for a cheap draft, `--fit <file>` scales the result to a file's size, `--key top|border` makes a flat green backdrop transparent |
| `npm run gen -- strip <plate> <layer>` | Paints a strip from its `prompt`, using the painting's window as the style reference, as one picture that loops: everything level from edge to edge, then turned by half its width so its ends meet in the middle, where the model repaints them as one scene. Every strip but the backmost gets a green backdrop, keyed out. Saves `<layer>.webp`, points the layer at it, and changes its `cycles` so it moves at the same speed on screen |
| `npm run gen -- layer <plate> <id> --prompt "..."` | Edits the painting into a layer of the same size (`--key border` for a figure or object on its own) and prints the layer to add |

Each picture gets a `.json` beside it with the model, prompt, references and cost. The model's raw answers (the picture and its repainted loop) stay in `gen/`, so `--reuse` reprocesses them (another key, another height) without paying again. `--dry` prints the request and spends nothing.

Strip prompts describe only what is seen: the command adds the style reference, the side-on panorama, and the backdrop.

## Making one

1. **The painting.** 16:9 or larger, 2000 px wide or more for a sharp 1080p video. Light that can move (lamps, candles, a window) makes the best plates. Without one, generate it: `npm run gen -- image plates/<name>/painting.png --prompt "..." --res 2K`.
2. **Read the coordinates.** `npm run plate -- grid <image> --area x,y,w,h --step 10` writes a zoomed copy with a pixel grid into `looks/`.
3. **Write `plate.json`.** `frame` is the part in view; its shape must match `size`. `sound` names the background, rain or a fire (see Rain and fire in the README); without it the scene gets a quiet draught or wind. Cut the window, set the strips, place the effects on the light sources.
4. **Look.** `npm run look -- <name> --t 5,33`, close-ups with `--view x,y,zoom` (x from the middle of the frame, y from its bottom, as for every scene), and `--motion` for the seam and jumps.
5. **Replace the stand-ins.** `npm run gen -- strip <name> <layer>` for each strip (`npm run plate -- prompts <name>` lists them). Then look again: the seam, the land's height in the window, the speed.
6. **Layers for better motion.** `npm run gen -- layer` for glows, variants and figures, as above.

`/new-plate` in Claude Code does all of it with you: from an idea or a painting, through generating, measuring, writing, looking and checking.

## Rules

- Every `cycles`, `fall` and `drift` is a whole number, so the loop closes.
- Warps stay at one or two pixels: a painting that bends more looks melted.
- Each motion has a reason in the picture: steam over a hot drink, flicker on a flame, sway on a curtain in a moving carriage.
- Filters add their film finish; they do not recolor the painting.
