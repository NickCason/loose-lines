# How it sounds

Every noise you hear is made by the code in `src/audio/`: no samples, no recordings, no libraries. The world is a drawing, so the sound is half car, half stationery: an angry engine, and graphite, paper, brushes and wooden sticks.

- **Engine.** Cylinder pulses with a little unevenness, pushed through short pipes and gentle saturation, with a turbo that spools, flutters and sighs when you lift. Load matters more than revs: on and off the throttle sound clearly different.
- **Tyres.** Part squeal, part pencil shading hard on rough paper. The strokes follow your speed and their grit follows the slide, so a great drift sounds like someone drawing very fast. The tyres groan just before they let go.
- **Smashing.** Each material has a body (wood, stone, metal, glass, a bell), then a paper rip, then the clatter of dry sticks settling: the pen lines landing.
- **Scale figures** say "wah" through a kazoo. Nobody screams.
- **UNDO** is an eraser, and the last seconds played backwards as a rising swell.
- **The gold part of a slide** is a struck glass and a singing rim.

## The music

Five places have a song:

| | |
|---|---|
| The museum, where you sit in the car at night and take your time | “After Closing Time”: noir lounge jazz, three and a half minutes and then again |
| Porto Storto | “Crooked Harbour”: gypsy jazz meets surf rock, at 230 beats a minute |
| Sumi Pass | “One Long Brushstroke”: drum and bass with taiko, shamisen and flute, and a drop when the road begins to climb |
| The Works | “Subject to Change”: industrial electro for hammers and steel pipes |
| Blackout | “Night Shift”: darksynth. After its opening there are only drums, bass and the ghost of a tune; from ×2 on the synthesisers light up with the street |

On a sheet a song runs in two layers, drums with bass and everything else. At walking pace you hear it through a door that is not quite open; speed and a long chain open it, and the tune comes forward. It is heard from its beginning, and later goes round from the first big part to the last.

The other sheets still have pieces made of code. They share one four-bar tune:

| | |
|---|---|
| The Margins | hurdy-gurdy, shawm, frame drum, a few monks, and a drummer from the wrong century |
| The Quiet Planet | one slide guitar, a long echo, a slow deep groove, and a great deal of space |
| Issue No. 1 | a chase: walking bass, bongos, three deep in brass, organ stabs, a hand on the cymbal |
| The fridge door | a toy box, one finger at a time, in major |

Each of these is two or three files that run together. The third layer waits for a chain of ×5 or a slide in the gold, and drains away afterwards. They are composed as data (`tools/audio/pieces/`, one file each, with their facts in `form.py`), played by instruments built from models of strings, bars, pipes and throats (`band.py`) and rendered by `tools/audio/make_music.py`. The same seed gives the same sound.

**A finished song comes in** through `tools/audio/song_in.py`. It finds the beat, the first beat of the bar, the key and the chords by itself, makes the tempo even, for the lamps of the game count on (a band that only breathes is read a little faster and slower; one that gets faster all the way is stretched, so that the pitch stays), and writes down for every half bar which chord sounds. The song keeps its key and the game goes to it: gold, words, floods and the horn choose their notes from the chord of the moment, so they are at home in any song. For a sheet it takes the song apart (Demucs, an open neural network, does the separating), can leave out some bars of a long one, and makes the joint of the loop in the file. Then it listens to its own work and says how many milliseconds the beats lie beside the count.

A sheet that has no piece of its own, such as a drawn one, gets that of its style; a name nobody has heard of always gets the same one.

## The module

```js
const a = new GameAudio()
await a.unlock() // from the first tap or key
a.update(dt, state) // every frame; what state holds is written at the top of src/audio/index.js
a.hit(kind, strength, pan) // something happened: strength 0 to 1, pan -1 (left) to 1
a.loop(kind, level) // something goes on: call it every frame while it does, and it fades by itself when you stop
a.ui(name) // the desk
a.horn() // the car's horn. Press it again and again, and it plays the tune
a.music(id) // the piece of a sheet or a style, null for silence. Any name will do
a.setIntensity(level) // 0: the band next door, 1: in the room
a.beat() // { beat, bar, phase, bpm, live }: see below
a.second(dt, state, pan) // a second car, for two players on one screen; null when there is only one again
```

Two players have two engines, one to each side. `shift`, `skid`, `land`, `horn`, `backfire` and `gold` take as their last argument who it was, 0 or 1; the glass of the gold sounds while either of them holds it.

| `hit` | |
|---|---|
| The reward | flood (a chain is cashed in and its colour runs out over the town; strength is how far) |
| What the world is made of | wood stone glass metal paper cloth foliage person cone car water bell fruit |
| Living things | flutter (birds) meow purr woof person cheer lala monster roar |
| Machines and weather | motor relay barrier steam rocket thunder whistle (a firework goes up) fireworks (it bursts, at once) |
| Small events | blot splash nib creak thud chime toll taiko stamp sharpen whoosh |
| The last lap | waking (five seconds of warning) stomp roarbig wingbeat whale (eleven seconds) snail machine |
| The pencil case | rub (eraser) scratch (a ramp is drawn) slap (ruler) splat (ink bomb) tape fold (paper folds itself) unfold (and is a car again) rattle (a tool arrives) snap (tape lets go) tap (a tool waits for its moment) |
| The city | neon (a tube flickers on) power (a whole block comes back) horn toot (one note of it) fuse plug slurp (noodles) tram zap |
| The book | trumpet lute monk quill organ geese trebuchet leaf (gold leaf is laid) |
| The comic | pow cape burst (through a printed page) press type hat (a villain's) turnpage clatter coins shush peep |
| The quiet planet | tread (a city takes a step) topple (fifteen stone needles) |
| The ink dragon | inkrush gasp gasp2 sneeze croak inkup seal timber snore squeeze |
| The compasses | siren cork pierce lead (a thick line) cutout sproing squeak clank (one step) |
| The cat | miao swish chatter crack campanile spit tiles boing |
| The gallery | doze (the guard) dive (into a painting) emerge dominoes pendulum lamps |

| `loop` | |
|---|---|
| rain | on paper it goes tp, tp, tp |
| hiss | tyres on a wet road; brighter the more there is of it |
| wind | rises in pitch with its level, so send the gust as it is |
| drip | gutters, afterwards |
| crickets | a few, and a frog |
| glitter | hardly there |
| glide | air over paper wings |
| polisher | the machine that does the floors of the gallery |
| snow | makes no sound; it swallows some of everybody else's |
| hall | makes no sound; it answers the car and everything that is hit, like a large hall |

| `ui` | tick select back page flip stamp bank (a chain is cashed in) cap undo count go lap star deny whoosh draw nib sharpen cheer |
|---|---|

`src/audio/listen.html` (on the dev server) has a button for every sound, sliders for the engine, players for the music, a lamp that follows the beat, and a switch that imitates a phone's small speaker.

## The beat, and where to cut

`a.beat()` is cheap and may be called as often as you like. It returns the same object every time, so read it and do not keep it.

- `beat` and `bar` are whole numbers that count from the first bar of the piece; `beat % 4 === 0` is the first beat of a bar.
- `phase` runs from 0 to 1 within the beat. `1 - phase` is a lamp that flashes on the beat and fades; `(1 - phase) ** 3` is a sharper one.
- `bpm` is the tempo as it sounds now, slow motion included.
- `live` is false while there is no music. Then it counts on at 100 a minute, so that nothing that listens to it stands still.

It follows what is being heard: the time sound needs to leave the machine is taken off. It belongs to the music, not to the clock of the game, so use it for lights and for cutting films, never for anything a replay has to repeat.

For films, every piece in `public/audio/music.json` has `cuts`: `[[seconds, strength], ...]`, counted from the first moment of the file. Strength 3 is a door slamming, 2 a new part, 1 a good moment. After `introBars` bars of introduction the piece goes round every `loopLength` seconds, so later rounds are the same times plus that length.

## Levels

It should be good company for an hour. Over a whole race at the default volumes the music leads, the car sits a few decibels under it (closer in a slide, further back on a straight), and only a big smash steps in front, for a moment. `node tools/audio/race.mjs` tapes a whole race without a screen, and `node tools/audio/play_race.mjs` plays it through the real module and measures that.
