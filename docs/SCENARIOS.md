# Scenario engine

Writes scenes from a sentence. An LLM decides **what** is there and **why**; a composer decides **where** everything goes.

```
your wish  →  LLM  →  scenario (JSON)  →  composer  →  scene  →  preview
                ↑            │
                └─ problems ─┘   checked and repaired automatically
```

## Use it

Open this repo in Claude Code and describe what you want:

> Make three scenes for Advent, one of them in a park

Or type `/new-scene` and your wish. The skill in `.claude/skills/new-scene/SKILL.md` makes Claude read the brief, write the JSON, check it, look at the rendered pictures, fix what is wrong and check the motion. It runs in your session, on your subscription, and needs no other login.

The skill uses these commands; you can run them too:

| Command | What it does |
|---|---|
| `npm run scenario -- "<wish>" --prompt` | Prints the brief: instructions, schema and existing scenarios. Also works with any other LLM |
| `npm run scenario -- --check <name>` | Checks `scenarios/<name>.json` |
| `npm run look -- <name> --t 5,25,45` | Writes pictures to `looks/` (not in git) |
| `npm run look -- <name> --t 25 --view -650,250,3` | Close-up: x, y in cm and zoom |
| `npm run look -- <name> --theme 1900s --filter vintage` | The same scene in another theme, with a filter |
| `npm run look -- <name> --motion` | Loop seam, and sudden jumps over all frames |

`look` needs Google Chrome; set `CHROME` if it is not in the usual place on macOS.

The result is `scenarios/<name>.json`. It appears in `npm run dev` like any other scene. The JSON is short and readable, so you can also edit it by hand; the preview picks up changes at once.

## Without a session

For unattended batches, `npm run scenario` can ask Claude itself, through the `claude` command and the same subscription. Nobody looks at the pictures in this mode, so check them afterwards. Log in once:

```bash
claude auth login --claudeai
```

```bash
npm run scenario -- "quiet evenings in the old town" --count 5
```

| Option | What it does |
|---|---|
| `--count 5` | Writes several. Each one knows the others and must be clearly different |
| `--change <name>` | Changes `scenarios/<name>.json` as you describe |
| `--from <file.json>` | Checks and saves a scenario that was written elsewhere |
| `--model sonnet` | Another model. Default `claude-opus-5-5` |
| `--effort`, `--tries` | Default `medium` and 4 tries |
| `--via api` | For later: the Anthropic API instead of the subscription |

- **Not tried live yet:** this mode has only been tested with a stand-in for the `claude` command.
- **Limits:** each scenario is one request, plus one for every repair. When a usage limit is reached the command stops, and what is finished stays saved.
- **No surprise bills:** API keys in your environment are not passed to the `claude` command. Log in with `--claudeai`; `--console` would bill API usage.
- **The API:** `--via api` uses the official SDK (`scenario/llm-api.ts`) and needs `ANTHROPIC_API_KEY`. It is never used unless you ask for it, and has only been type-checked.

## What a scenario says

Defined in `scenario/schema.ts`; the descriptions there are part of the prompt.

- **Framing:** wide, medium or close.
- **People:** `painted` (default) or `storybook`, see [PEOPLE.md](PEOPLE.md).
- **Theme:** what people and things look like, see [THEMES.md](THEMES.md). `pastel` unless you name an era.
- **Filter:** colors and film effects, see [FILTERS.md](FILTERS.md). `none` unless you name a kind of film or print, or a mood.
- **Setting:** street or park, cobbles or snow, dusk, evening or late night, clear, light or heavy snow, fog, string lights.
- **Buildings:** form, wall color and how many windows are lit, from left to right.
- **Center:** a tree, a tree of lights, a giant straw goat, a well, an ice rink, or open space.
- **Stalls, props, groups, walkers:** who sells, shops, drinks, chats, plays, sings, watches or walks by, and what they wear.
- **Dogs:** on a leash with a walking group, sitting beside a group, or with someone who takes a rest (`with-dog`). Five breeds in three colors.
- **Carriage:** one or two horses, driving across or waiting, with a driver and up to two guests.
- **Skaters and visitors:** for an ice rink.
- **Wishes:** what the idea needs but the library does not have yet.

## How it stays correct

1. The answer must match the schema.
2. `scenario/compose.ts` looks for contradictions (two choirs, a scarf in the coat's color) and for things that do not fit.
3. Problems go back to the LLM in plain words: in your session through `--check`, without one up to `--tries` times.
4. `tools/validate/scene.ts` checks the finished scene: assets, parts, feet that slide, skaters who collide. A fault here is the composer's, so it stops instead of asking the LLM.
5. `npm run validate` repeats all of this for every file in `scenarios/`.

The composer is deterministic: the same JSON always gives the same scene.

## Give the LLM more to work with

A scenario can only use what the composer knows. To add something:

1. Collect `wishes` from your scenarios; they show what is missing most.
2. Draw the asset with [ASSET_PROMPT.md](../ASSET_PROMPT.md). If it moves, read [ANIMATION.md](ANIMATION.md).
3. Add the choice to `scenario/schema.ts`, with a description for the LLM.
4. Place it in `scenario/compose.ts` (or `rink.ts`): which row, how wide, which motions. Dogs and the carriage are in `scenario/animals.ts`. A new part of the schema gets a `.default(...)`, so that older scenarios stay valid.

## Limits

- Winter evenings outdoors only: every house, stall and coat in the library is drawn for snow.
- Groups and stalls stand in rows. A layout that breaks the rows needs a hand-written scene in `scenes/`.
- Checks find faults, not taste. The skill looks at the pictures; have a look yourself before you use a scene.
