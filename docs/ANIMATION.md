# Animating an SVG asset

How to make a drawing move without glitches. Read it before adding a motion to a scene or a part to an asset.
Every rule here comes from a fault that was found in the Christmas market.

## 1. Decide why it moves

Write one sentence before you animate anything: *who does what, why, and what happens afterwards.*

- If you can't write it, leave the thing still. An empty kick-sled gliding over bare cobbles had no reason to move, so it is gone.
- Physics comes with the reason. A sled needs snow, a driver and hands on the bar. Smoke needs a chimney under it.
- Stillness is fine. A scene needs a few clear actions and a lot of calm, not motion on every object.
- Electric light is steady. Only flames flicker. Fairy lights may twinkle, gently.
- Keep the world consistent: when it snows, the sky is cloudy and there are no stars. One wind moves every flake.

## 2. Draw for movement

**Parts and pivots**

- Wrap each moving piece in `rig(name, pivot, body, parent)`. The pivot is the joint: hip, knee, shoulder, the top of a hanging thing, the base of a flame.
- Cut at joints only. A limb that bends needs one part per bone: `arm` > `fore` > `hand`, `leg` > `shin` > `foot`.
- Nest parts (`rig` inside `rig`) when they are painted together. Use `parent` when they must follow something that is painted at another moment: the head follows the torso but is drawn after it.

**Joints that never open**

- Both bones end in a round cap centered on the joint, or the foot carries a circle at the ankle. Then any angle is covered.
- Paint the part that should hide the joint last: trouser leg over boot, cuff over mitten.
- Hide the root of a limb behind clothing. The coat hem must cover the knee at full stride.

**Shapes that line up**

- Build pieces that touch from the same numbers. The sole is computed from the boot's own edges, so it cannot drift away from the boot.
- Leave a visible gap between the two feet. Dark soles that touch merge into one bar.
- A sleeve in the coat's color needs a thin seam in another tone, or the arm disappears.
- Held things differ in color from the hand, scarf and coat behind them, and the hand is drawn around them.
- Nothing may cover a face: no wands, halos or shadows with hard edges.

**What stays out of the moving part**

- Ground shadows. Use `shadow` on the placement; the engine keeps it on the ground while the body bobs.
- Wires and sockets of fairy lights can stay in `lights`: the engine only dims solid pixels and fades the halos.

## 3. Choose the right motion

All motions live in `engine/types.ts`. Cycles are whole numbers per loop.

| You want | Use | Notes |
|---|---|---|
| Breathing | `breathe` on `torso` | `amount` about 0.012, 13 to 17 cycles in 60 s |
| Shifting weight | `sway` on `torso` | under 1° |
| Looking aside | `gesture` on `head` with `hold` | turn, rest there for seconds, return. Constant head swinging looks mechanical |
| Waving | `reach` + `swing` on `foreR`, same `at` and `duration` | raise, wave a few times, lower. Never wave all the time |
| Lifting a cup | `reach` on `armR` | the hand stays upright by itself, `turn` tilts it at the mouth. Goals are empty parts of the figure: `sipElbow`, `sipWrist`, `waveElbow`, `waveWrist`. Never type coordinates: painted and storybook people have their mouths at different heights |
| Walking | `travel` with `gait`, asset `characters/walker` | see below |
| A walker with a dog, a carriage | `walkDog` and `driveCarriage` in `scenario/animals.ts` | see "Animals" below |
| A dog or a horse that waits | `stand` on its chest, with `dogLife` and `horseLife` in `scenario/animals.ts` | shifts its weight while every foot stays put, rests or lifts a leg now and then |
| Singing together | `swing` with one shared phase | a choir moves as one |
| Flame | `flicker` | give its `light` effect the same `seed`, so glow and flame agree |
| Fairy lights | `twinkle` | `amount` up to about 0.4, `size` near the distance between bulbs |
| Turning a page | `pageTurn` with `hinge` | |

**Timing**

- Ease in and out of everything (the built-in motions do). Let a pose rest before it returns.
- Offset neighbors with `phase`, `seed` or different `at` times. Two people never sip in the same second.
- Real durations: a wave 3 to 4 s, a sip about 4 s, a glance 4 to 6 s.

## 4. Walking

Sliding feet are the first thing people notice. Walking is solved, not drawn:

1. Use `characters/walker` (side view). A front view cannot walk sideways.
2. `travel` moves the body at constant speed. `gait.cycles` is the number of full strides per loop.
3. `engine/gait.ts` keeps each planted foot fixed on the ground: the heel lands, the sole rolls flat, the heel lifts, the toe leaves. The knees follow from that.
4. The stride length is `distance × cycles / gait.cycles / scale`. About 60 cm for an adult (170 cm) suits the legs; scale it with height. The engine refuses strides that are too long.
5. Arms swing against the legs. Someone carrying a bag swings less; a present means 0.
6. `level: ['handR']` keeps a bag or lantern hanging straight.
7. Give each direction its own lane (`y`), so nobody walks through anybody. Check that the lane passes in front of or behind every object on the way.
8. People grow evenly toward the viewer. Use one size function for everyone, vendors and walkers included.
9. Start and end outside the frame. The engine checks this.
10. `npm run validate` measures foot slip, ground contact and overstretch for every walker.

## 5. Animals, wheels and leashes

Four legs are solved like two, in `engine/quadruped.ts`: the foot is planted first, the joints follow.

1. Use `travel` with `paws: { cycles, pace }`. `cycles` are full strides per loop, so stride = `distance × cycles / paws.cycles / scale`. The natural strides are in `assets/animals/breeds.ts` (27 cm for a dachshund, 59 cm for a retriever) and about 114 cm for the horse. Small dogs therefore take more steps for the same ground.
2. `walk` lands left hind, left front, right hind, right front, a quarter of a stride apart. `trot` lands diagonal pairs. Beside a strolling person, large dogs walk and small dogs trot.
3. A front leg folds its wrist forward and its elbow back. A hind leg folds its knee forward and its hock back. Folding is given, the rest follows from where the foot must be.
4. The far legs stand a few cm higher in the picture. Each leg has its own ground: the height of its toe.
5. Small causes: the trunk rises over a straight front leg and the horse nods with it. Ears, mane and tail come a little later. The driver's hands follow the horse's mouth.
6. Wheels turn by `distance covered / radius`, never by a number of cycles. The part `wheelF-ground` marks where the wheel touches the ground.
7. Leashes, reins and traces are `tie(via, slack, ...)` in the drawing. `via` names the parts they are fastened to. Slack above 0 is extra length: the rope hangs lower when the ends come closer. Below 0 it is a fixed sag, for reins that somebody keeps tight.
8. Ground shadows: `shadows: [[x, half width], ...]`, one under the dog and one under the person.
9. A carriage needs a lane of its own, at least 15 cm of height in the frame away from the next one. Look at the whole route.
10. `npm run validate` follows every leg and wheel: slip, ground contact, toes that dig in, overstretch, joints that snap or bend the wrong way, and long things that are still in view when they start again.

**Parts of an animal.** `<name>-chest`, `<name>-neck`, `<name>-head`, `<name>-tail`, and for each leg (`foreR`, `foreL`, `hindR`, `hindL`) five joints: `<name>-foreR1` at the shoulder down to `4` at the foot joint, and an empty `5` at the tip of the toe. `name` starts with `dog` or `horse`. `legRig` in `assets/animals/coat.ts` builds a leg, and `hung` melts the top of each piece into the one above, so that no joint shows a gap or an edge.

## 6. People who turn all the way round

A flat SVG cannot turn without popping between views. Skaters on a round rink therefore use **figures** (`scene.figures`), not assets:

- `engine/figure-path.ts` says where a figure is, which way it faces and how fast it goes.
- `engine/figure-pose.ts` places the joints in 3D (forward, right, up).
- `engine/skater-body.ts` and `engine/skater-paint.ts` build and paint the body, see [PEOPLE.md](PEOPLE.md).
- `engine/figure-draw.ts` draws the storybook kind in the flat style. Face, buttons and hat pattern wrap around the body, and the light stays at the upper left whichever way the figure faces.

Rules learned on the ice rink:

1. Everyone keeps to a lane: one radius, one number of `laps`. Figures in a lane then never meet. Two people side by side need the same `laps` and a `hold` with the same `gap` and `height`.
2. A push starts under the body, goes out and back, and the foot comes home in the air. `strokes` sets how many per loop: about 330 cm per left-right pair for adults, 210 to 230 for children.
3. A `visit` is a whole story: out of a hidden place, through the entry gate, round the ice, out of the exit gate, away. Both ends must be covered by something in front, such as a hut.
4. Newcomers and people on their second round share a lane. Choose the timing so that they interleave.
5. Put spins where the viewer sees them, not behind the tree.
6. Signs, railings and bystanders must not cover the places where something happens.
7. `npm run validate` follows every figure and reports collisions, anyone who crosses the railing beside a gate, jumps and sharp turns.

## 7. Never jump

- Everything must be a function of `t` and repeat over the loop: whole cycles, seeded randomness, no clocks.
- Things enter and leave out of view, or fade. Effect areas reach past the frame on all sides, by more than the largest flake plus the camera drift.
- Constants that describe another drawing (a chimney top, a cup rim) are computed from that drawing's numbers, not guessed.
- Avoid `flip` on people who stand: it also flips the light. Use `look: -0.8`. For walkers it is needed and accepted.

## 8. Check your work

Run `npm run dev`, open the scene, and go through this list. Skipping it is how the faults got in.

1. **Zoom in** (scroll) on every moving thing, press **Sharp close-up**, and step through one full action with the arrow keys.
2. Watch it at 0.25× speed, then at 1×.
3. Look at each joint at its widest angle: no gaps, no bone poking out of the clothes.
4. Look at feet and shadows: do they touch the ground and stay there?
5. Look at hands: do they hold what they carry at every moment?
6. Look at what passes in front and behind during the whole walk.
7. **Check loop seam** and **Scan for pops**. Look at every reported moment; a fast but continuous movement is fine, a jump is not.
8. Run `npm run typecheck` and `npm run validate`.
9. Ask again: does each movement have a reason?
