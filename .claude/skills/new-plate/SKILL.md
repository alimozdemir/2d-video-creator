---
name: new-plate
description: Builds an animated painted scene (plates/<name>/plate.json) with the user, generating pictures through OpenRouter (Flux 3.1) where needed. Use when the user gives an image to animate, describes a painted scene they want, or asks to improve an existing plate (new window strips, glows, layers, better motion).
---

# New plate

Read [docs/PLATES.md](../../../docs/PLATES.md) first: it has the format, the effects and the `npm run gen` commands.

Generation costs money. Use `--dry` to check a request, `--quality low` for drafts, `--reuse` to reprocess an answer you already have. Tell the user what each run cost (the command prints it). If `OPENROUTER_API_KEY` is missing, ask the user to put it in `.env`; never ask for the key in chat.

## Steps

1. **The painting.**
   - Given an image: copy it to `plates/<name>/painting.<ext>`.
   - Given an idea: write a prompt for a painting that can move (a window with a view, lamps, candles, steam, curtains, a figure at rest), in the user's era and palette, painterly and realistic, not toy-like. Generate a `--quality low` draft, show it, and when the user likes it, the real one: `npm run -s gen -- image plates/<name>/painting.png --prompt "..." --aspect 16:9 --res 2K`. To combine the user's pictures, pass them as `--ref`s and name them "image 1", "image 2" in the prompt.
   - Look at it whole and list what could move and why. Skip UI overlays (buttons, watermarks): keep them out of `frame`.

2. **Measure.** `npm run -s plate -- grid plates/<name>/painting.<ext> --step 50`, then close-ups with `--area x,y,w,h --step 10` of each window corner and each light source. Read the coordinates off the grid; do not guess them from the small picture.

3. **Write `plates/<name>/plate.json`**, starting from `plates/night-train/plate.json`:
   - `frame` in the shape of `size` (height = width × 9 / 16).
   - The glass as `cut.hole`, with `keep` rectangles over what hangs in front of it.
   - Behind the window: `sky` (cycles 0), `far`, `mid`, `near` strips with rising cycles, `drift` snow or rain, `frost` on cold glass. Every strip gets a `prompt` saying only what is seen and where it sits in the picture (how high the land rises); the command adds style, panorama and backdrop.
   - In the room: `light` with `flicker` on flames, `beam` under lamps, `vapor` on hot drinks, `bulbs` on fairy lights, small `warps`. Painted steam, smoke or flames that would sit still under the animated ones: patch them out with a `layer` ("remove the steam above the mug") clipped to that spot.

4. **Generate the strips.** `npm run -s gen -- strip <name> <layer>` for each, back to front. Read `gen/<layer>-1.png` and `gen/<layer>-loop.png` the model returned: is the backdrop flat green, is the land at the right height, does the style match, are the ground line and rails level and do they run on through the middle of the loop picture with no break? Then look at the joined strip itself (`ffmpeg` overlay of `<layer>.webp` on a flat color): one picture, no ghosted doubles. If the key left green fringes or ate the subject, rerun with `--reuse`; if the picture is wrong, change the prompt and run again.

5. **Layers for better motion**, where the painting asks for them: `npm run -s gen -- layer <name> <id> --prompt "..."` for a lamp or window glowing brighter (clip + pulse + screen), a variant to fade to, or a figure on its own (`--key border`). Add the printed layer to `plate.json` and tune `clip`, `opacity`, `pulse`.

6. **Look.** `npm run -s look -- <name> --t 5,33` and read the pictures. Then close-ups with `--view x,y,zoom` of every effect and every strip edge (x from the middle of the frame, y from its bottom, in painting pixels). Check: the hole has no seam or leftover painted view, things in front of the glass survived the cut, every effect sits on its source, the strips' seams do not show and their land sits right in the window.

7. **Check the motion.** `npm run -s look -- <name> --motion` must report no problem.

8. **Tell the user** what was generated and what it cost, which strips are still painted stand-ins, and what could move better with another layer.
