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
| `things.ts` | Cup, present, lantern, shopping |
| `standing.ts`, `walking.ts`, `singer.ts`, `seated.ts`, `seller.ts` | The figures |

A form is painted in this order: base tone, a gradient that turns it away from the light, strokes that get lighter or darker with the surface, folds, then a little cool light on the far edge. All strokes of one tone share one path, so a figure stays about 200 KB of SVG.

Coordinates in these files are `[x, height above the ground]` for a person of 170 cm. A third value `1` marks a sharp corner.

Skaters turn in 3D, so they are painted by the shader in `engine/figure-draw.ts` with the bones in `engine/figure-pose.ts`.

## Rules

1. Same asset size, anchor and moving parts as the storybook figure. `npm run validate` checks both kinds in every theme.
2. Colors are token names, so tones are mixed by laying one over another with a token opacity, never by computing a color.
3. `seed` decides the weight-bearing leg, the cut of the coat, and whether a hand is in a pocket. Change it when two neighbors look alike.
4. Children are drawn at 170 cm with a child's proportions (head 1/5.5 of the height) and then scaled.
5. Judge a figure at scene size first, then in a close-up.

## Add clothes

Add or change an entry in `outfit.ts`. `standing.ts` and `walking.ts` both draw from it. A new kind of collar, closure or hat needs its branch in both views.

## Limits

- Skaters are simpler than the others in close-ups: no lapels, plain faces.
- There is one skin tone, because the tokens have one.
- `mat` and `mono` still use storybook people. Nobody has looked at painted ones there.
