# Asset prompt

Give an AI everything below the line, with the three blanks filled in. It produces one asset for the active styles in `styles/active.ts` (currently only `2d`).

---

You are adding one asset to a library of 2D vector assets for cozy, looping ambience scenes.

- **Asset:** `<name in kebab-case, e.g. record-player>`
- **Category:** `<characters | animals | furniture | props | architecture | nature>`
- **Description:** `<what it is, real-world size in cm, which options it needs, which parts move>`

## Read first

1. `styles/schema.ts`: the roles you may use for color, stroke, opacity and proportions.
2. `styles/active.ts`, then the `STYLE.md` of each active style: how it looks.
3. `assets/kit.ts`: the drawing helpers.
4. One finished asset of similar size, for the expected level of detail: `assets/shared/props/kick-sled.ts` (small), `assets/shared/furniture/park-bench.ts` (medium), `assets/shared/furniture/market-stall.ts` (dense), `assets/shared/characters/townsperson.ts` (rigged).

## Files to create or change

1. `assets/shared/<category>/<name>.ts`: the drawing, once, for all styles.
2. `assets/<style>/<category>/<name>.ts` for each active style: bind the drawing to that style. Skip inactive styles unless asked.
3. `assets/catalog.ts`: one entry. The first variant is the default look (`{}`); add one variant for each option that changes the drawing.

Shared drawing:

```ts
import type { StyleTokens } from '../../../styles/schema.ts';
import { d, path, rect, rig, svg } from '../../kit.ts';

/** One line: what it is. */
export interface RecordPlayerParams { width: number; seed: number }
export const defaults: RecordPlayerParams = { width: 45, seed: 1 };

export function recordPlayerArt(t: StyleTokens) {
  const m = t.material, o = t.shading.opacity;

  function recordPlayer(params: Partial<RecordPlayerParams> = {}): string {
    const p = { ...defaults, ...params };
    let s = rect(-p.width / 2, -16, p.width, 16, m.wood.base, t.proportions.radius.s);
    // ...
    return svg(p.width + 4, 30, s + rig('record', [0, -18], '...'));
  }

  return { recordPlayer };
}
```

Style file (the only change per style is the tokens path):

```ts
import { tokens } from '../../../styles/2d/tokens.ts';
import { recordPlayerArt } from '../../shared/props/record-player.ts';
import { bind } from '../../finish.ts';

export const { recordPlayer } = bind(tokens, recordPlayerArt);
```

The export name is the file name in camelCase.

## Hard rules

- **Units:** 1 unit = 1 cm, at real-world size.
- **Anchor:** (0, 0) is the bottom center, where the asset touches the ground. Up is negative y. `svg(w, h, body)` sets the viewBox; everything you draw must fit inside it, including glows.
- **Color:** only token roles (`m.wood.base`, `t.accents[0]`, `t.color.glow`). No hex, `rgb()` or named colors. Inside the drawing a token is a name, not a hex value, so never parse or mix it.
- **Opacity:** only the values in `t.shading.opacity`.
- **Tones:** use `light` on the upper left, `base` for the form and `shade` on the lower right. `assets/finish.ts` turns these into gradients (`mat`) or hatching and ink outlines (`mono`). Do not draw gradients, hatching or outlines yourself.
- **Overlapping pieces that form one shape** (snow, clouds) go in `merged(...)`, so `mono` outlines the whole and not each piece. No groups inside it.
- **Proportions:** use `t.proportions` for corner radii, limb thickness and thin parts (`chunk`). The outer size must not depend on the style.
- **Themes:** corners and curves follow the theme by themselves. If the object looked different in another time (a lamp, a coat, a sign), give it a branch on `t.theme` in `assets/eras/`, with the same size, anchor and moving parts. `docs/THEMES.md` has the rules.
- **Deterministic:** the same params always give the same string. All variation comes from `rng(p.seed)`. No `Math.random`, dates or module-level state.
- **Loops that fill a space** must always advance. Check that the smallest piece fits the smallest gap your exit condition allows.
- **Ids:** only through `clipped(id, ...)`, which makes them unique.
- **Text:** only `lettering(...)`, never a `<text>` element.

## Moving parts

Read `docs/ANIMATION.md` first if any part will move.

Wrap anything that should animate in `rig(name, [pivotX, pivotY], body, parent?)`. Keep rig groups as siblings in draw order. Nest one only when it must be drawn between pieces of its parent, as `page` is inside the reader's `book`, and `lights` and `steam` are inside the market stall's `front`.

- Characters must have `head`, `torso`, `armL` and `armR`, with pivots at the joints.
- Animals are painted with `assets/animals/coat.ts`. Their legs are named so that the engine can walk them, see "Animals" in `docs/ANIMATION.md`.
- A leash, rein or strap between moving parts: `tie(...)`. The engine keeps both ends fastened.
- Light sources: a `bulb` core with a `glow` disc, in a part named `lights`, `bulb` or `flame`.
- Places where an effect starts: an empty part, such as `rig('steam', [x, y], '')`.
- Furniture that a character sits in or stands behind takes a `part: 'all' | 'back' | 'front'` option, so the character can be placed between the halves.

## Level of detail

- Three scales: a clear silhouette, structural parts (frames, planks, seams), then small marks (wear, stitching, objects).
- Thinnest marks: about 0.25 cm on props, 0.4 cm on furniture and interiors, 1 cm on buildings.
- Signs of use: something leaning, worn, stacked or left behind.
- No scene light. Pools of light, dusk and weather belong to the scene.

## Check your work

1. `npm run validate` and `npm run typecheck` must both pass. Never loosen a check to pass it.
2. Run `npm run gallery` and look at the asset in every variant. Look for cut-off edges, floating parts, shadows on a face that read as objects, and neighbors that blend together.
3. If one style needs a different drawing, replace only that style's file with its own `...Art` function, with the same params, size and rig parts.
