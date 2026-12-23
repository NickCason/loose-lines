# How it sounds

Everything you hear is made by the code in `src/audio/` and `tools/audio/`: no samples, no recordings, no libraries. The world is a drawing, so the sound is half car, half stationery: an angry engine, and graphite, paper, brushes and wooden sticks.

- **Engine.** Cylinder pulses with a little unevenness, pushed through short pipes and gentle saturation, with a turbo that spools, flutters and sighs when you lift. Load matters more than revs: on and off the throttle sound clearly different.
- **Tyres.** Part squeal, part pencil shading hard on rough paper. The strokes follow your speed and their grit follows the slide, so a great drift sounds like someone drawing very fast. The tyres groan just before they let go.
- **Smashing.** Each material has a body (wood, stone, metal, glass, a bell), then a paper rip, then the clatter of dry sticks settling: the pen lines landing.
- **Scale figures** say "wah" through a kazoo. Nobody screams.
- **UNDO** is an eraser, and the last seconds played backwards as a rising swell.
- **The gold part of a slide** is a struck glass and a singing rim.

## The music

Four pieces and one shared four-bar tune: gypsy-jazz surf for Porto Storto, taiko and shamisen over drum and bass for Sumi Pass, industrial electro for The Works, and a lazy café version for the menu. Each has three layers: rhythm, melody, and a third that comes in when your chain grows. All of it is composed as data (`tools/audio/orders.py`, `tunes.py`), played by instruments built from plucked-string and struck-bar models (`band.py`) and rendered by `tools/audio/make_music.py`.

## The module

```js
const a = new GameAudio()
await a.unlock()                        // from the first tap or key
a.update(dt, state)                     // every frame; what state holds is written at the top of src/audio/index.js
a.hit(kind, strength, pan)              // wood stone glass metal paper cloth foliage person cone car water bell fruit, and voices of their own:
                                        // flutter meow purr blot motor relay barrier steam splash nib creak thud cheer taiko chime toll stamp sharpen woof monster roar rocket lala
a.ui(name)                              // tick select back page stamp cap undo count go lap star deny whoosh draw nib sharpen flip cheer
a.music(id); a.setIntensity(0..1)
```

`src/audio/listen.html` (on the dev server) has a button for every sound, sliders for the engine, players for the music and a switch that imitates a phone's small speaker.

## Levels

It should be good company for an hour. Over a whole race at the default volumes the music leads, the car sits a few decibels under it (closer in a slide, further back on a straight), and only a big smash steps in front, for a moment. `node tools/audio/car.mjs` and `tools/audio/mixcheck.py` measure that.
