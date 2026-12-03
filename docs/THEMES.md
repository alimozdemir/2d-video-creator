# Themes

A theme decides **what things look like**: clothes, hats, hair, lamps, stalls, shop fronts, lights, furniture, city blocks, and how round their shapes are. Colors and film effects are a separate choice, see [FILTERS.md](FILTERS.md). Every theme works with every filter, in every scene.

| Theme | People | Things |
|---|---|---|
| `pastel` | Duffle coats, bobble hats, scarves | Round shapes, timber stalls, warm fairy lights. The default |
| `1900s` | Bell skirts, frock coats, bowlers, wide-brimmed hats, shawls, moustaches | Gas lamps, barrows with striped canvas, candles and paper flags on the tree, gilt shop signs, iron railings |
| `1950s` | Swing coats, trench coats, fedoras, headscarves, set hair | Straight cuts instead of curves, cone lamps, neon, checkered kiosks, big painted bulbs, modernist blocks |
| `1990s` | Puffer and shell jackets, baggy jeans, baseball caps, backpacks | Boxy shapes, folding tents with banners, sodium lamps, many-colored light chains, light boxes, satellite dishes |

The old town's gable houses, the church, the well and the straw goat are older than any theme, so they keep their form. Their shop fronts, windows and roofs change.

Dogs and horses look the same in every time. What they wear changes: the collar, leash and winter coat of a dog, the harness of a horse. The carriage has four forms: a round one with a garland and bells, black lacquer with a folded hood and brass lamps, a straight-cut two-tone one with white-wall tires, and a boxy sightseeing wagon with thick tires.

## Use one

- **Assets:** `npm run gallery` has one row of buttons for themes and one for filters. "Side by side" shows all of them.
- **Scenes:** `npm run dev` has both menus. `npm run look -- <scene> --theme 1900s --filter vintage` writes a picture.
- **For good:** `theme: '1900s'` in a scene, or `"theme": "1900s"` in a scenario.

Pairs that suit each other: `1900s` with the filter `1900s`, `1950s` with `vintage` or `1940s`, `1990s` with `1990s`.

## How it works

- `styles/themes.ts` lists the themes and their general rules: rounded corners (`corners`), straight cuts instead of curves (`cut`), head size and limb thickness. `assets/finish.ts` applies the first two to every asset, so a new asset follows the theme without extra work.
- A drawing asks `t.theme` when it needs another shape. Those shapes are in `assets/eras/`: `clothes.ts`, `hats.ts`, `street.ts`, `stalls.ts`, `buildings.ts`, `interior.ts`.
- Storybook skaters have their clothes in `engine/figure-pose.ts` and `engine/figure-draw.ts`. Painted ones wear what `assets/people/outfit.ts` says.

Rules that keep every scene working in every theme:

1. Same size, same anchor, and at least the same moving parts as `pastel`. Joints stay where they are. `npm run validate` checks this.
2. A theme may add a part, such as `skirt`, which follows the steps of a walker.
3. Scenarios ask for hats by the `pastel` name. `bobble` becomes a wide-brimmed hat or bowler in the 1900s, a pillbox or fedora in the 1950s, a baseball cap in the 1990s.
4. Women's clothes go with long hair or a braid, men's with short hair.

## Add one

1. Add it to `styles/themes.ts`.
2. Give it its branch in `assets/people/outfit.ts` (painted people) and in each file of `assets/eras/`. A drawing without one falls back to the last branch, so look at the whole gallery "Side by side".
3. Painted skaters take their clothes from `outfit.ts`. Dress the storybook ones in `engine/figure-pose.ts`.
4. Look at `gamla-stan-christmas`, `city-ice-rink` and a close-up of a walker, then run `npm run look -- <scene> --theme <name> --motion` and `npm run validate`.

## Limits

- Not redrawn per theme: shop window goods, market goods, plants, presents under the tree, the cup, table, bookshelf and kick-sled. They only follow the rules for corners and curves.
- `mat` and `mono` accept themes, but nobody has looked at the result.
