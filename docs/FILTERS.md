# Filters

A filter gives any scene and any asset other colors and another picture quality: an old print, film, tape or a mood. It never changes shapes; that is what a theme does, see [THEMES.md](THEMES.md).

| Filter | Look |
|---|---|
| `none` | The drawing as it is: natural earth colors. The default |
| `vintage` | 1950s postcard: faded teal, brick and mustard, printing dots on cream paper |
| `1900s` | Hand-tinted engraving: ink outlines, hatched shadows, gaslight, aged paper |
| `1940s` | Film noir: black and white, glowing lamps, light grain |
| `1970s` | Warm film: burnt orange, harvest gold, avocado, brown |
| `1980s` | Neon: violet sky, magenta and cyan, television lines |
| `1990s` | Anime on video tape: thin ink lines, indigo night, amber lights, soft color |
| `2000s` | Gloss: gradients, icy blue, candy colors, digital glow |
| `candlelight` | For falling asleep: dim, warm, low in blue light |
| `vivid` | The first colors of `2d`: saturated storybook tones against a deep blue night |

## Use one

- **Assets:** `npm run gallery`, then pick a filter, or "Side by side" for all of them. The checkbox turns paper, grain and glow off to show the plain drawing.
- **Scenes:** `npm run dev` has a filter menu next to the theme menu. `npm run look -- <scene> --filter 1970s` writes a picture.
- **For good:** `filter: '1970s'` in a scene in `scenes/`, or `"filter": "1970s"` in a scenario. One scene can become several videos this way.

## How it works

Two layers, both plain data in `styles/filters/<name>.ts`:

1. **Tokens.** In `2d`, every filter starts from the `vivid` colors it was tuned on, not from the natural default. `shift` moves every color of the style by the same rule, so new assets are covered without extra work. `colors` sets the important ones by hand. `stroke` and `shading` can turn on outlines, hatching or gradients. `bind` in `assets/finish.ts` draws every asset with these tokens.
2. **Finish.** A last pass over the whole picture: paper, printing dots, grain, scanlines, color bleed, glow, vignette. `engine/finish.ts` draws it, for scenes and for the gallery.

The finish follows the same rules as the scenes: it depends on the time alone, and the grain repeats with the loop.

## Add one

1. Copy the closest file in `styles/filters/`, change it, and list it in `styles/filters/index.ts`.
2. Keep the order of `facades`, `coats` and `accents` readable (red stays the reddest), because scenarios ask for them by name.
3. `color.skyBottom` tints the ground, the snow and the far houses. `color.glow` is added on top of the houses: gray or white light needs a darker value than orange light, or the stalls burn out.
4. Keep grain at 0.05 or less. People watch for hours, and strong grain makes the video files large.
5. Look at `gamla-stan-christmas` (lights), `city-ice-rink` (snow and skaters) and the whole gallery. Then `npm run look -- city-ice-rink --filter <name> --motion` and `npm run validate`, which draws every asset in every filter.

## Limits

- In the two filters with ink lines (`1900s`, `1990s`), figures show a fine line at elbows and ankles in close-ups.
- The colors are tuned for `2d`. `mat` and `mono` accept filters too, but nobody has looked at the result.
- All scenes are night scenes so far, so no filter has been tried in daylight.
