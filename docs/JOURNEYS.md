# Journeys: long rides that never repeat

A journey is one long film, played once: no loop, nothing comes back. `journeys/night-train-north/` is the first, a night train from Stockholm C to Kiruna in 3 hours.
It is chosen like any other scene in `npm run dev` ("night-train-north"); the **Stops** menu goes straight to an arrival, a departure or a landmark.

```bash
npm run journey -- plan night-train-north        # times in the video, who gets on and off
npm run journey -- look night-train-north --t stop:3+20,at:13.05,1:20:05 --sheet 3     # stills in looks/
npm run journey -- check night-train-north       # timetable, speed, feet, who is on board, does any view return
npm run journey -- samples night-train-north     # the short clips
npm run journey -- overview night-train-north    # the ride in 90 seconds
npm run journey -- render night-train-north      # the whole film in videos/night-train-north/
```

`render` draws the film in pieces of a minute (`videos/.loops/<name>-journey-30fps/`). Stopped, the same command goes on where it was. When the scene was changed since, it says so; `--again` draws everything anew.
`--no-sound` leaves the sound out. `--scale 2` gives 4K: about four times the time and space. `--thumbnail stop:9+20` takes another moment for the thumbnail.

## The same ride from outside: `night-train-north-outside`

The train seen from the snow beside the line, under mountains and northern lights. It has the same stops, times and length, and every command above works with its name.
All its pictures are SVG drawings in `journeys/night-train-north-outside/svg/`; it made no paid pictures.

```bash
cd journeys/night-train-north-outside
python3 build-journey.py                # writes journey.json from the inside ride's timetable
cd draw && python3 main.py              # draws svg/*.svg and svg/kit.json again (no packages needed)
```

**From drawings to realistic pictures:** put a picture with transparent background at `art/<name>.webp`, named after the drawing (`art/peak-0.webp` for `svg/peak-0.svg`), with the same proportions. It takes the drawing's place by itself; the rest stays drawn, so it can be done one at a time. Carriages (`coach-*`) need their windows and doors cut out in the same places, because people and rooms lie behind them. People consist of several parts each. The mountains, trees, houses and stations are single pictures and the easiest to begin with.

| Field only here | What it says |
| --- | --- |
| `view: "outside"` | Uses `engine/outside/` instead of the carriage |
| `consist` | The carriages behind the engine, front to back: `seats`, `bistro`, `sleep`, `luggage` |
| `camera` | At places along the way: `far` (m from the rails), `eye` (height, m), `horizon` (line on the picture, lower = more sky), `lead` (m it looks ahead of or behind the train's front part) |
| `stops[].camera` | The same for a stop, with `from` and `to`: how it drifts along the platform |
| `trips[].coach`, `window` | Where somebody sits |

## A year in one ride: `night-train-north-seasons`

The outside ride again, but it lasts a year: an autumn evening in Stockholm, rain and the last leaves, first snow, a long winter night with northern lights, the thaw, and midsummer with the midnight sun in Kiruna. The season depends on the place along the line (`seasons` in `journey.json`), so there is never a cut: the snow begins and ends while the train goes by.
`engine/outside/seasons.ts` holds the look of each season. The drawings are the outside ride's (`"base": "night-train-north-outside"`) plus its own in `svg/`: green and autumn trees, grass, flowers. The outside ride itself has no seasons and is drawn as before.

## From the air, in 2.5D: `night-train-north-flight`

The same drawings and the same people, standing in a real space with ground, mountains, lakes and curves. The camera follows the train from behind, flies beside it, looks along the roof, waits ahead of it, or rises until the train is a string of lights in the valley.

```bash
cd journeys/night-train-north-flight
python3 build-journey.py                # writes journey.json, prints every camera position and its shot
cd draw && python3 main.py              # draws svg/ and svg/kit.json again
```

| Field only here | What it says |
| --- | --- |
| `view: "flight"` | Uses `engine/flight/` |
| `flight` | The camera at places along the way: where it is and where it looks, in metres. `X` along the line from the train's front (negative: behind it), `Y` to the left of the train (negative: the platform side), `up` from the rails, `toX`, `toY`, `toUp` the point it looks at, `f` the lens. In between it glides |
| `stops[].flight` | The same for a stop, `from` and `to` |
| `~solids` in `svg/kit.json` | Which drawings are put together to a house, a station or a church, and how large they are |

`SHOTS` in `build-journey.py` names the camera positions (`chase`, `roof`, `high`, `wide`, `front`, `side`, `near`, `over`). Trees keep out of the camera's way by themselves.

### Its solid bodies: `detail: "fine"`

Big things (mountains, houses, stations, bridges, the train) are shapes made in code; people, trees and other small things are drawings. No pictures or 3D models are loaded. Without the field `detail`, everything is drawn on flat cards again, as the flight first looked.

| File in `engine/flight/fine/` | What it makes |
| --- | --- |
| `relief.ts` | Mountains: height maps with gullies and ridges worked out on the graphics card, a dense net, rock, snow and forest by steepness and height. Moon shadow, wood and open sky change slowly, so they are kept in sheets beside the heights and worked out again piece by piece |
| `forest.ts` | Trees on the slopes |
| `clay.ts` | The tool the bodies are built with: walls, boxes, round shapes, sheets, windows, snow |
| `houses.ts`, `bridges.ts`, `coach.ts` | Houses, stations, churches, lighthouse and mine; bridges; coaches and engine. Each in up to three degrees of detail by distance |
| `solid.ts`, `town.ts` | Draws the bodies, their lamps and rooms, and the moon shadows |
| `snow.ts`, `ground.ts` | The valley floor: snow lit by the moon and, in shadow, only by the sky; wind drifts, crumbs, swept ice, the track and the platform |

Single trees reach 2.6 km along the line (`NEAR_FINE` in `world.ts`) and dissolve into groups there; nothing grows or shrinks. What is near is drawn first and the sky last, so hidden ground costs nothing.

The snow uses two sheets in `art/`: `snow-field.webp` (drifts, worked out) and `snow-powder.webp` (the fine surface, from the generated picture `art/gen/crust.png`). `node journeys/night-train-north-flight/draw/snow.ts` makes both again. The colours of moonlight and sky on snow stand at the top of `snow.ts`; `natural` in `engine/flight/shaders.ts` takes the violet out of the drawings so they match.

Measures and colours of the bodies are in `~bodies` of `svg/kit.json`, written by `draw/bodies.py`, which `draw/main.py` runs.

## From outside, realistic: `night-train-north-outside-real`

The outside ride with its own stops, camera, weather and passengers, in the solid land of the flight. The drawn ride stays as it is.

`python3 journeys/night-train-north-outside-real/build-journey.py` writes `journey.json` again from the drawn ride's.

- `view: "flight"` with `camera` (and no `flight`): the camera runs along beside the train and looks straight across the line (`beside` in `engine/flight/path.ts`), with the numbers of the drawn ride. Its lens is shifted (`row`), so posts stay upright. The line is straight, so the train stays level.
- No houses stand on the camera's side, and nothing grows in the half of the ground next to it (`built`, `before` in `world.ts`).
- The moon is in the picture for about the first 25 minutes, then moves to the right and lights the faces of the mountains (`moonAt` in `load.ts`).
- `base` may point at a ride that has a `base` itself: drawings and `art/` are looked for in all of them.

The track of every fine ride is solid (`makeTrack` in `fine/bridges.ts`): sleepers and rails the wheels stand on, up to 480 m from the camera; farther away it is painted on the ground.

### What only this ride has

Everything here is optional data in `journey.json`, written by `build-journey.py`; the other rides do not have it and look as before.

- `sky`: thick snow over Stockholm (`flakes` sets how many hang in the air), clear by about 0:11 with the first northern lights.
- `life`: lone houses with candles in every window and smoke, some with somebody who holds a lantern up to the train (`greets`), and herds of reindeer. In `build-journey.py` each has a `when` (stop + share of the time to the next one); the driver slows down there. Negative `Y` is the camera's side. Drawn by `engine/flight/life.ts`.
- `stories`: a child in the sleeping car, somebody who reads all night, two in the bistro (`engine/flight/stories.ts`); the conductor's rounds and the crowd at the windows are walks (`engine/outside/people.ts`).
- `circle`: the Arctic Circle at 2:32, with a sign, a row of snow lanterns, dimmed lamps, and open water that mirrors the lights.
- `cards`: name and time at each stop, top left (`engine/flight/cards.ts`). `false` turns them off.
- `upload`: title, text, chapters and tags. `npm run journey -- words night-train-north-outside-real` prints them; a render writes them to `description.txt`.

`draw/main.py` draws its own pictures (`svg/`) again.

## The data: `journey.json`

| Field | What it says |
| --- | --- |
| `seconds` | Length of the video. The timetable is squeezed to fit: the stops keep their order and share, the train keeps its speed, and the line gets longer or shorter |
| `stops` | In order: `name`, `arrive`/`depart` as in the real timetable, `stand` (seconds in the video), `station` (the painted building), `town` (0 none .. 1 city), `others` (people who only walk the platform), `underground`, `train` (one that passes meanwhile) |
| `speed` | Cruising speed in m/s at places along the way; `start` and `brake` are the seconds to get up to speed and to stop |
| `land` | What grows and stands along the line: forest, its distance, kinds of trees, houses, hills |
| `sky` and light | Clouds, snow, moon, northern lights, dawn, and how far the lamps are turned down |
| `landmarks` | Things that exist once: a church, the lighthouse, the High Coast bridge, the mine |
| `trips` | Who gets on at which stop, where they sit, and where they get off |
| `samples`, `thumbnail` | The short clips and the picture |

Places are written in stops: `13.05` is just after stop 13 (Jörn; Stockholm is 0), `13.5` halfway to the next one.
`journey.json` is what the engine reads. `build-journey.py` wrote it and overwrites it when run, so change the one you mean to keep.

**Another length:** change `seconds`. **Fewer stops:** take the stop out of `stops`; places after it (`land`, `landmarks`, `trips`, …) count stops, so they move by one. Run `plan` and `check` afterwards, then `render … --again`.

## Pictures

`shots.py` holds the prompts, `gen/` the paintings, `prep.py` cuts them out into `art/`. `ledger.json` lists every paid call; `npm run gen` refuses one that would pass the limit written there.

Four passengers have paintings of their own (`people-01`, `people-02`). The other 24 are these four with other clothes, hair and height (`STANDIN` in `people.py`). To give them their own (12 pictures, about $0.14), the OpenRouter key needs a little more room under its own limit:

```bash
cd journeys/night-train-north
for i in 03 04 05 06 07 08 09 10 11 12 13 14; do RES=1K python3 shots.py paint people-$i; done
python3 prep.py people      # needs numpy, scipy, pillow
```

A painted sheet takes the place of the stand-in by itself. Look at the cut-outs, then `render … --again`.

## Music later

```bash
npm run music -- init night-train-north --music music/<folder>
npm run music -- render night-train-north-music
```

The mix is set to the length of the ride. The film is taken from its pieces and played once, never looped; pieces that exist are not drawn again. A shorter mix ends the video earlier, a longer one is cut at Kiruna. The train's own sound (a muffled draught and a low hum of the rails that stops at the stations) is `ambience.enabled` and `ambience.volumeDb` in the mix. See [MUSIC.md](MUSIC.md).
