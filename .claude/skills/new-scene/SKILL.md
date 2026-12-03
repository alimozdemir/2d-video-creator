---
name: new-scene
description: Writes ambience scenes for this repo as scenarios in scenarios/*.json. Use when the user describes a scene or mood they want, asks for a batch of scenes or scenario ideas, or wants an existing scenario changed.
---

# New scene

You are the LLM of the scenario engine: you write the scenario, the composer places everything. Work in this session; `npm run scenario -- "<wish>"` without `--prompt` would start a second Claude and is not needed.

## Steps

1. **Read the brief.** Run `npm run -s scenario -- "<the user's wish>" --prompt`. It prints how to design a scene, what fits, the JSON Schema, and the scenarios that exist. It replaces any memory of earlier runs, because the vocabulary grows. For a change, add `--change <name>`.

2. **Choose the ideas.** One sentence per scene that says what is happening tonight. For a batch, write all the sentences first and compare them: every scene differs from the others, and from the existing ones, in at least three of place, hour, weather, center, framing and mood. Done when each sentence would make a different thumbnail.

3. **Write `scenarios/<name>.json`** for each idea. Put what the idea needs but the schema lacks into `wishes`, and leave it out of the scene.

4. **Check it.** `npm run -s scenario -- --check <name>` until it says the scenario is fine. If it reports a fault in the composer, fix `scenario/`, not the scenario.

5. **Look at it.** `npm run -s look -- <name> --t 5,25,45`, and read every picture. Then one close-up of each group of people with `--view x,y,zoom` (cm, x 0 is the middle, y from the bottom; zoom 3 to 4). Compare with the idea and with this list:
   - The idea is clear at a glance, and the eye knows where to go.
   - Left, center and right balance, with calm ground left over.
   - Nobody hides someone else, a sign, or the center.
   - Neighbors look different.
   - Something walks or happens in at least two of the three moments.
   - Dogs and a carriage have a reason to be there. Look at one close-up of each, and follow a driving carriage across the frame (`--t` 5, 15, 25): nobody stands in its lane.

   Change the JSON and go back to step 4 until each point holds. A fault that the JSON cannot fix belongs to the composer or an asset: fix it there, then look again at every scenario in `scenarios/`, since they all share it.

6. **Check the motion.** `npm run -s look -- <name> --motion`. Look at the frames around each "Problem" (`--t` takes fractions of a second). A fast, continuous movement may stay; a jump is fixed.

7. **Finish.** `npm run -s validate` passes. Send the user one picture per scene (`looks/` is not in git), with its title, its idea, its `wishes`, and anything from steps 5 and 6 that you left.

## Another theme or filter

A theme changes shapes and clothes (`docs/THEMES.md`), a filter changes colors and picture quality (`docs/FILTERS.md`), and `people` is `painted` unless the user wants storybook figures (`docs/PEOPLE.md`). Any scene works with any pair. To show choices, render the same moment with `--theme <theme> --filter <filter>` and send the pictures; the JSON keeps what the user picks in `theme` and `filter`. A scene in another theme gets its own close-ups in step 5, because the people are drawn differently.

## Beyond the vocabulary

When the user asks for something the schema cannot say, tell them what is missing and write the closest scene. Add it only when they want it: "Give the LLM more to work with" in `docs/SCENARIOS.md` has the steps, `ASSET_PROMPT.md` covers drawing, and `docs/ANIMATION.md` covers anything that moves.
