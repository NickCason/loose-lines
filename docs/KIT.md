# How to draw a map

Read `docs/DESIGN.md` first. A map is one ES module, `src/maps/<id>.js` (split helpers into `src/maps/<id>/*.js` as you like). It is pure data and maths: no DOM, no three.js, no `Math.random` (use the seeded `w.r`). It is built in a worker on the player's phone,
so it must be fast (under 1.2 s in Node on a desktop) and may not download anything.

Look at `src/maps/test.js` (a rough street) and `src/maps/sampler.js` (every tool once) before you start, and at the kit itself: `src/kit/sketch.js`, `src/kit/world.js`, `src/people/figures.js`.

```js
export default {
  id: 'porto', no: 1, name: 'Porto Storto', seed: 11, tagline: '…', music: 'porto',
  pal: { ochre: 0xe2b266, … },                      // colours by name for the sketch calls
  theme: { … },                                      // overrides of DEFAULT_THEME in src/ink/page.js (see "Theme")
  road: [ [x, z, y, width, bank, 'kind'], … ],       // control points of a closed curve, driving direction = order. bank in radians, + raises the left side. kind: asphalt cobble grass wood gravel concrete plaza sand (stays until changed)
  bridges: [[s0, s1], …],                            // stretches (metres along) that float: the land underneath is left alone, you draw deck sides and piers
  start: 40,                                         // metres along: the start line. Keep it on a straight, 60 m clear behind it for the grid
  height: (x, z, q) => y,                            // natural land. q = nearest road { d, w, y, s, dist }. The land is blended to the road by itself (shoulder 2.2 m, blend 12 m: `shoulder`, `blend` override)
  surface: (x, z, q) => 'grass',                     // kind of ground beside the road; 'water' is water: keep it flat, below the road, and put a quay wall or bank at its edge
  figures: { waiter: { top: 0xffffff, apron: 0x333344, hold: 'tray' }, … },      // who lives here (options: src/people/figures.js)
  narrator: (session) => new Narrator(session, LINES, (x, z) => 'name of the place'), // optional: somebody who remarks on how you drive (src/race/narrator.js; lines: src/maps/issue/lines.js)
  burst: { r: 36, sound: 'press' },                  // optional: the first slide of every lap colours this many metres around you at once
  sunAt: (x, z) => [0.5, 0.7, -0.4],                 // optional: another hour in every corner of the map: where the light comes from there
  build(w) { … }                                     // draw everything
}
```

## Frames
Metres, +Y up. `s.at(x, y, z, yaw, g => …)` moves the frame. In a building's own frame **+Z is the front, +X is to the right for someone looking at that front.** Along the road, d is + to the left of the driving direction.

| World helper | |
|---|---|
| `w.beside(s, side, gap, (g, info) => …, { yaw, sink })` | frame beside the road, side +1 left / -1 right, `gap` metres from its edge, facing the road |
| `w.onRoad(s, d, (g, p) => …)` | frame on the road, +Z along the driving direction |
| `w.stand(x, z, yaw, g => …, { sink })` | frame on the land |
| `w.every(s0, s1, step or () => step, (s, i) => …)` | walk along the road |
| `w.ground(x, z)`, `w.slope(x, z)`, `w.offRoad(x, z)` | height, steepness, distance from the road edge (negative on it) |
| `w.claim(x, z, r, gap)` / `w.free` / `w.take` | keep things from overlapping each other and the road |
| `w.crowd({ x, z, r, n, kinds, look: [x, z] })`, `w.person({ kind, x, z, yaw, pose, path, loop, scale })` | scale figures. pose: stand sit wave work cheer. path: [[x,z],…] to stroll |
| `w.wall({ x, z, w, d, yaw, y0, y1 })` or `{ x, z, r }` | invisible, unbreakable |
| `w.spot('name', from, to, fov)` | camera position for menus and pictures. Give at least `hero` (the best view of the map), `menu`, and four more |
| `w.road.at(s, d)`, `w.road.nearest(x, z)`, `w.road.length`, `w.r` | the road; seeded random: `r()`, `r.range(a,b)`, `r.int(a,b)`, `r.pick(list)`, `r.chance(p)`, `r.sign()` |

## Sketch calls (g)
Paper plus pen lines: `box prism extrude lathe tube sheet blob quad face`. Pen only: `line path circle hatch scribble text`. State: `ink({ w, rank, over, dbl, wob, color }, fn)`, `material('window'|'foliage'|'cloth'|'lamp'|'roof'|'water', fn)`, `tone(±0.3, fn)`, `wonk({ h, lean, bulge, twist, taper, sag }, fn)`, `far(fn)`.
Their options are documented above each function in `sketch.js`.

**Everything solid goes inside `g.object({ … }, () => { … })`.** One object breaks as one. A house is many objects: one per floor and bay, each `on:` the one below, so a hit takes a slice out of the building and what stood on it comes down. Options: `kind` (wood stone metal glass paper cloth foliage fruit bell: decides sound and how pieces fly), `hp` (speed in
m/s that breaks it: 1 papery things, 3 to 6 stalls, fences, bushes, 9 to 13 walls and trees, `Infinity` never), `drag` (share of the car's speed it costs: 0.01 a chair, 0.05 a stall, 0.15 to 0.25 a wall), `solid` (true, false, 'round', or `{ w, d, x, z, h, y }`), `toss: true` for single things that tumble away whole (cones, barrels, crates,
tyres, bins, pots), `name` (for the score pop-up: "FRUIT STALL"), `score`.

## Things that move
Nothing in the world is animated by hand-kept state: every moving thing is a pure function of the game clock `t` and of `since`, the seconds since something set it off (-1 if nothing has). That is why slow motion, replays and UNDO work on them for free. No `Math.random`, no memory between calls.
```js
// in build(w): things that move are objects with moving: true (and solid: false; collisions come from `hit`)
const bell = g.object({ kind: 'bell', moving: true, solid: false, name: 'CAMPANA' }, () => …)
w.mover(bell, 'swing', { pivot: [x, y, z], trigger: { x, z, r: 18, speed: 8, again: 20, sound: 'bell', pop: 'DING', score: 50 }, hit: { r: 1.2, h: 2, hp: 12, kind: 'metal' }, p: { slow: 1.4 } })
// beside build(w) in the map: the functions. Fill o: { x y z } metres from where it was drawn, { yaw pitch roll } radians about the pivot
movers: { swing: (t, since, p, o) => { if (since >= 0) o.roll = Math.sin(since * p.slow * 3) * Math.exp(-since * .35) * .8 } }
```
Several objects can move as one (`w.mover([a, b, c], …)`). Leave `trigger` out for things that always move; `trigger.again` re-arms it after so many seconds; `any: true` lets rivals set it off too. `hit` makes a moving thing solid: with `hp` it can be smashed, without it cars bounce off. A moving thing casts no shadow. `trigger.slide: true` fires only while the car is sliding. `trigger.sound` is any of: wood stone glass metal paper cloth foliage water bell fruit flutter meow purr blot motor relay barrier steam splash creak thud cheer taiko chime toll stamp sharpen woof monster roar rocket lala (`toll` rings for six swings and keeps time with `Math.sin(since * 3)`); `trigger.after: 1.6` lets the sound come that many seconds late, when the diver reaches the water. `beat: { every: 12, at: 3, sound: 'blot', r: 75 }` on a mover makes a sound by the clock for whoever is within r metres. Up to about 100 movers per map, if most have a short `range` (at most about 60 moving at once).
`g.material('mist', () => g.quad(a, b, c, d, 0xffffff, { shard: 99, tone }))` lays a soft bank of haze over everything behind it, pen lines included (quads only, edges fade by themselves; tone -1 none, 0 half, 1 full; no `line` calls). It may drift on a mover.
**Something enormous** has many parts and many moods. Tools for that (Porto's cat uses all of them: `src/maps/porto/plan.js`, `hunt.js`, `cat.js`):
- `w.cue('name', trigger)` is a trigger with nothing to move. Every mover function gets the movers as a fifth thing, so a hundred parts can ask when it went off: `(t, since, p, o, M) => M.cues.name.at` (-1: not yet). `M.me` is where the player's car is, for eyes that follow it. Compute the whole pose once per `t` and let every part take its piece.
- `trigger.then: [{ after, x, y, z, sound, blast, ramp, stomp, punch, shout: { text, size, color }, reach }]` is a list of things that happen on time. `stomp: 0..1` is a foot coming down: cars hop, people scatter, birds leave, dust, a jolt, colour in the paper. `reach`: metres at which a noise fades.
- `trigger.keep: true` with `again` lets a trigger go off anew without ever being off. `lap: 'bell'` is one lap before the last, for whatever needs a run-up. `unless: 'name'`: not any more once that cue has gone off. `h`: how far above or below `y` a car may be.
- `hit: { at, to, r }` is a long bar from `at` to `to`, smooth all the way, so that a car slides along it and catches nowhere (a row of round ones has notches, and cars get stuck in them). `slip: 9`: its skin creeps from one end to the other, so many metres a second, and takes along whoever leans on it (the War Snail's skirts, `src/maps/margins/snail.js`).
- `hit.swat: { push, up, spin, keep }` is the pat of a paw: once, in the direction the paw is moving, and then the car is let go. `trigger.toy` plays with a rival (see `_carry` in `src/race/movers.js`).
- `trigger.toy: { after, near, x, z, as }` hands a rival over to one of your own mover functions, which says where it is until it lets go (the compasses of The Works pick up a pencil: `held` in `src/maps/works/giant.js`).
- `wait: [cue, from, to]` on a mover: it only moves between so many seconds after that cue. Before and after it costs nothing, so a hundred things may lie in wait for the last lap.
- `movers.fire(name, t)` sets off a cue from outside. Lightning does it: a map with a cue called `struck` notices when its `rod` is hit. So does a chain that is cashed in: `flood` goes off when its colour starts to run down the street.
- `w.deck({ x, z, yaw, len, w, y0, y1, on, bounce })` is a roof, a plank or an awning to drive on.
- Something that flies round the whole sheet needs one curve and one timetable, and no script of who does what when: the cues on the road only set its watch (`way`, `timetable`, `watch` in `src/maps/sumi/flight.js`). It is never early for the slow, never late for the quick, and never missing for whoever took a short cut past a cue. Its body is one mesh that its own shader bends along that curve, read from a texture (`src/maps/sumi/dragon.js`): 160 metres of dragon, and no vertex is ever moved by the processor.
- Its shadow: `page.u.uGiant` is eight circles (x, z, radius) on the ground. A radius below 0 is no circle, and without the first there is no shadow.

`w.flock({ kind: 'gull'|'pigeon'|'crow'|'swallow'|'crane'|'bat', x, z, r, n, scare: 13 })` puts birds on the ground (or on perches: `roost: [[x,y,z], …]`: roof ridges, wires, masts); they burst into the air when a car or a crash comes near, circle, and come home. `flying: true, y, wide` for birds that never land.
`w.nib(x, z, y?)` hides a gold pen nib: exactly five per map, each in a place that takes some finding or some nerve (on a roof reached by a jump, inside a building, behind a waterfall, down an alley off the track).

## Drawing well
- **You are drawing by hand.** Straight models with even lines look like CAD. Use `wonk` on every building, let corners overshoot (`over`), double the important outlines (`dbl: 0.6`), leave some details out, never repeat a thing exactly.
- `rank` decides what survives distance: 0 outlines of big things, 1 important edges, 2 details, 3 texture (only drawn within 30 m). Most lines should be 2 or 3. Curved shapes get their silhouette from the renderer; do not outline them yourself.
- Pen weight `w`: 2 to 2.6 for the few big outlines, 1.2 to 1.6 normal, 0.8 to 1 detail. Contrast of weight makes a drawing.
- Texture is suggested, not covered: a cluster of roof tiles here, some bricks there, nothing elsewhere.
- Silhouettes first: roofs, chimneys, domes, masts, washing lines against the sky. Vary heights strongly. Lean the street in over the road.
- Colours are pigments on paper: clear and light, 0xc0 and up for big surfaces; the renderer adds shade (violet by default). Dark areas only as accents. Keep to a palette of 8 to 12.
- **Not to scale:** choose three or four things and push them hard (see DESIGN.md for each map).
- Depth: something close, something in the middle, something far, in every view. Things over the road (arches, bunting, laundry, pipes, branches) at 5 m or higher give speed.
- Text in the world: signs, posters, numbers, small jokes. `text` draws capitals; lower case becomes small capitals. No real brands or names.

## The road decides whether it is fun
- 1100 to 1500 m round. Width 13 to 20 m (wider in corners). Corner radii 14 m (hairpins, 17 m wide or more) to 60 m; mix them. At least two hairpins, two long sweepers, one set of linked esses, one straight of 140 m or more, one jump, one place where a building or a row of stalls makes a tempting shortcut.
- Grades up to 14 %. Crests and dips rounder than 60 m radius except at the jump. A jump: rise to a crisp lip, then drop 1.5 to 3 m within 15 m, straight before and after, 60 m clear landing.
- Two stretches of road keep 28 m apart unless one bridges the other with 7 m of clearance.
- Inside of corners: low, breakable, tempting. Outside of corners: things that show the bend early (chevron boards, a wall, a crowd behind a fence), and nothing unbreakable within 3 m of the edge.
- Nothing solid on the road itself except deliberate `toss` things and low clutter.
- A start arch at `start`, spanning the road (legs outside it, `hp: Infinity`), in the map's own style.

## Theme
Fields of `DEFAULT_THEME` (src/ink/page.js): `medium` (0 pen and watercolour, 1 brush and ink, 2 blueprint), `sun` direction, `paper ink dry shade haze glow skyTop skyLow` colours, `hatch: [gap px, line px, amount, wobble]`, `wash: [strength, whites, granulation, dryness]`, `fog: [start, end]` metres, `line` (pen weight factor), `bleed`, `edge`, `grain`,
`vignette`, `surf` (ground colours), `road: [edges, centre line 0/1, …]`, `accents` (coloured pencils 1 to 7 for `ink({ color })`), `ridge: [[base, height, bumps, seed] …]` up to five distant ridges, back to front (values are the sine of the elevation: 0.1 is about 6 degrees), `ridgeCol`, `ridgeDir: [azimuth of the middle, width, softness]` in radians (azimuth 0 = +Z, +π/2 = +X; width 7 = all round), `disc: false` to leave out the brush sheet's own sun, `stain`: what a slide throws at the car (`wash`, `wax`, `dust`, `leaf`, `dots`, `glow`, or `{ kind, colours }`; src/car/stains.js. Left out, it is what the medium is made of).
The shaders in `src/ink` are shared by all maps. A map that wants to look like nothing before it brings a style of its own: [INK.md](INK.md).

## Moods: the same sheet at night, in the rain, under snow
```js
import { PEN } from '../weather/presets.js'          // ready-made ones: PEN, BRUSH, BLUEPRINT, CRAYON, by medium
moods: {
  rain: PEN.rain,
  night: { ...PEN.night, name: 'Festa', line: 'One dry sentence for the menu.', build: lanterns }
}
```
`game.open(id, mode, { mood: 'night' })` opens one; without it the sheet is what it always was. `today: 'rain'` beside `moods` makes it the way the map opens when nobody asks.
Weather needs nothing from you. Night needs lamps: every `material('window')` and `material('lamp')` shines by itself, in its own colour, throws light on road and walls, stands in the wet street upside down, and goes out when it breaks. `build(w)` of a mood draws more, after your own build and only in that mood; `src/weather/build.js` has lanterns on strings (`string`, or `festoon` for a whole stretch of road; `festa` finds room by itself, on any road, and is what `PEN.night` brings along) and on the water (`afloat`). Paper and cloth that hang higher than three metres sway by themselves.
`dark: { at: [azimuth, height, size], lit, shade, top, low, sea, … }` moves the moon and mixes the wash (`src/weather/night.js`), `rod: [x, y, z]` is something for lightning to strike (it may walk about; when it is hit, the cue `struck` goes off, if the map has one), `launch: [[x, z], …]` where the fireworks go up, `plan` lets the weather change while you drive (`src/weather/forecast.js`).
Something that throws no shadow, like a string across the road: `g.object({ …, shade: false }, …)`.

## Budget
At most 330 000 vertices, 130 000 strokes, 6 000 objects; under 260 000 triangles visible in the worst view. Put the detail where the car passes, not behind.

## Seeing it
- `npm run dev`, then open `http://127.0.0.1:5310/dev.html?map=<id>`: the map without the game. `window.dev.view({ s: 120 })` in the console moves the camera; `{ spot: 'hero' }`, `{ from: [x,y,z], to: [x,y,z] }` and `{ top: 400 }` work too.
- `node tools/shot.mjs <id> --sheet 2 a='{"s":120}' b='{"spot":"hero"}'` photographs a list of views into one picture, `shots/<id>_sheet.jpg`. `--wash 0` shows the unpainted sheet: check both. `--w 844 --h 390` is a phone.
- The driver's eye: `{"s":…, "up":2.1, "back":6, "look":18}` is about what the game camera sees. Judge from there first, then from the spots.
- `node tools/mapcheck.mjs <id>` checks the road, overlaps, budgets and build time. It must pass.
- `node tools/pits.mjs <id>` looks for places a car cannot get out of.
- To list a new map in the game, add it to `src/maps/list.js` and `src/maps/index.js`.
