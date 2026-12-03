# People

People are drawn in one of two ways. The choice is separate from the theme (what they wear) and the filter (colors and film), and every combination works.

| Kind | Look |
|---|---|
| `painted` | Real proportions and faces, soft light, loose brush strokes. The default in `2d` |
| `storybook` | The older toy-like figures with round heads and flat tones |

## Use one

- **Assets:** `npm run gallery`, row "People". "Side by side" shows both.
- **Scenes:** `npm run dev` has a menu. `npm run look -- <scene> --people storybook` writes a picture.
- **For good:** `people: 'storybook'` in a scene, or `"people": "storybook"` in a scenario.

## How painted people are made

| File in `assets/people/` | Holds |
|---|---|
| `brush.ts` | `form` paints a shape, `crease` a fold, `sweep` one stroke, `soft` a soft-edged shadow |
| `body.ts` | Joints of man, woman and child, sleeves, gloves, quilting, woven patterns |
| `outfit.ts` | What each person wears in each theme, as data |
| `head.ts` | Face, hair and hats from the front, from behind and in profile |
| `things.ts` | Cup, present, lantern, shopping, pipe, walking stick |
| `standing.ts`, `walking.ts`, `singer.ts`, `seated.ts`, `seller.ts` | The figures |

A form is painted in this order: base tone, a gradient that turns it away from the light, strokes that get lighter or darker with the surface, folds, then a little cool light on the far edge. All strokes of one tone share one path, so a figure stays about 200 KB of SVG.

Coordinates in these files are `[x, height above the ground]` for a person of 170 cm. A third value `1` marks a sharp corner.

Skaters turn all the way round, so they are real 3D bodies. They wear the same outfits from `outfit.ts` and have the same measurements from `body.ts`:

| File in `engine/` | Holds |
|---|---|
| `figure-pose.ts` | `skeleton`: the joints of every skater. `pose`: the storybook body |
| `skater-body.ts` | Surfaces around the joints: coat, skirt, sleeves, trousers, skates, head, hair, hats |
| `skater-paint.ts` | Paints them: light, brush strokes, folds, buttons, lapels, faces, ink outline, reflection |
| `figure-draw.ts` | The storybook skaters |

- Cloth below the hips is a ring around both legs at each height (`ringAt`), so a long skirt follows a kicked-back leg and lies over the knees on a bench.
- `(u, v)` on a coat is (distance from the front middle, height above the ground) as in `standing.ts`, so buttons and pockets use the same numbers.
- A body and its ink outline are two passes of one mesh. Keep it that way: as two objects, figures at the same depth paint over each other.

## Animals

Dogs, horses and the carriage (`assets/animals/`) are painted with the same brush, by `coatBrush` in `coat.ts`. People in and beside them are the walker and the townsperson, so their clothes follow the theme: a driver is a walker who holds `reins`, drawn from the waist up with `seat`.

With `storybook`, animals and carriage keep their anatomy, size and parts. Only the paint changes: flat tones with one hard shade instead of brush strokes, next to the storybook people. A separate toy-like dog would have needed its own joints.

## Rules

1. Same asset size, anchor and moving parts as the storybook figure. `npm run validate` checks both kinds in every theme.
2. Colors are token names, so tones are mixed by laying one over another with a token opacity, never by computing a color.
3. `seed` decides the weight-bearing leg, the cut of the coat, and whether a hand is in a pocket. Change it when two neighbors look alike.
4. Children are drawn at 170 cm with a child's proportions (head 1/5.5 of the height) and then scaled.
5. Judge a figure at scene size first, then in a close-up.

## Add clothes

Add or change an entry in `outfit.ts`. `standing.ts` and `walking.ts` both draw from it. A new kind of collar, closure or hat needs its branch in both views, and in `skater-body.ts` and `skater-paint.ts` for skaters.

## Limits

- Skaters have softer strokes than the others in close-ups, and no herringbone cloth.
- There is one skin tone, because the tokens have one.
- `mat` and `mono` still use storybook people. Nobody has looked at painted ones there.
