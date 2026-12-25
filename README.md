# Loose Lines

A drifting racer inside a sketchbook. The car is finished. Everything else is still a drawing, and you are the one drawing it.

**Play: https://nickcason.github.io/loose-lines/** (phone or desktop, installs as an app, works offline)

![A red sports car cashes in a long drift. The pen-and-ink street in front of it turns to watercolour, faster than the car can drive](docs/pictures/flood.webp)

- **It begins in a museum**, at night, and you are sitting in the car. Drive into a painting and you are in it.
- **Slide**, and colour floods out of your tyres into the drawing. Keep the chain going, and it runs ahead of you down the street: every step of the multiplier sends a wave, every fifth one is a bang, and nobody has found the top step yet.
- **Hit a house**, and it comes apart into the pen strokes it was drawn with. **Press UNDO**, and it puts itself back together.
- **Hold a slide in the gold** and somebody hands you a tool: a pencil that draws a ramp, an eraser, an ink bomb, or a fold line that turns your car into a paper plane.
- **On the last lap** the biggest thing on the sheet wakes up.
- **Race five pencils:** 4H, 2H, HB, 2B and 6B. The softer the pencil, the ruder the driver.
- **Afterwards** you get your own line seen from above, stamped by the reviewer; a review by an art critic, who was there; and a film of the good bits, cut to the music by itself.

## The sheets

| | |
|---|---|
| ![A harbour town at night, lanterns over wet cobbles](docs/pictures/porto-night.jpg) **Porto Storto**, pen and watercolour | ![A mountain road painted in black ink, and a dragon that is one long brush stroke](docs/pictures/sumi-dragon.jpg) **Sumi Pass**, brush and ink |
| ![A giant pair of compasses walks through a container yard drawn in white pencil](docs/pictures/works-compasses.jpg) **The Works**, white pencil on blueprint | ![A market street under neon umbrellas on black paper](docs/pictures/blackout.jpg) **Blackout**, gel pens on black paper |
| ![A red road through an illuminated manuscript with castles and a golden sun](docs/pictures/margins.jpg) **The Margins**, tempera and gold leaf | ![A whale swims through the sky of a desert planet and is mirrored in a salt lake](docs/pictures/quiet.jpg) **The Quiet Planet**, thin lines and flat colour |
| ![A harbour printed in halftone dots with solid black shadows](docs/pictures/issue.jpg) **Issue No. 1**, a comic on newsprint | ![A line drawn by hand in the shape of a heart, and the town that grew round it](docs/pictures/your-own.jpg) **Yours.** Draw a line; it becomes a road, and a world grows round it |

Some of them have more than one sky: night, rain, snow, a storm, the evening. Every day there is one sheet that is the same for everybody. And there is one more, which is not in a frame.

## With somebody else

- **Two on one screen:** one road, one sheet, two colours. On a phone or tablet lying on a table you sit opposite each other, each the right way up.
- **"Here is my lap. Beat it."** Your best lap goes into a link, all of it, in some four hundred letters. Whoever opens it races your car on tracing paper. A track that you have drawn travels in the same way.
- **Little hands:** for somebody who is four, cannot read and cannot lose.

![Two people play on one tablet that lies between them, the upper half turned round](docs/pictures/two.jpg)

## Driving

| | Keys | Pad | Touch |
|---|---|---|---|
| Steer | arrows or A D | left stick | thumb anywhere on the left |
| Go, brake | up, down or W S | triggers | automatic, BRAKE |
| Slide | space | A | hold DRIFT |
| Ink (boost) | shift or X | B | INK |
| UNDO | Z | Y | UNDO |
| Use a tool | E | left shoulder | the button that comes with it |
| Horn | H | press the left stick | tap the free side |
| Camera, back on the road, pause | C, R, Esc | X, Back, Start | |

A drift is something you hold. As the angle grows, a ring closes round the car, and one stretch of it is gold: stay there and the points double. You can also start a slide by flicking the wheel or braking into a bend.

There are three finished cars, and they drive as differently as they look. The five pencils can be driven too, once you have beaten them. In the garage there are pens: draw on your car, and it stays drawn on.

![Three cars: a low red coupé, a blue long-tailed needle with free-standing wheels, and a boxy yellow estate with the pencil it was drawn with on its roof](docs/pictures/cars.jpg)

## How it is made

[three.js](https://threejs.org), no game engine, no downloaded art, no samples. Every line, wash, house, tree and noise is made by code in this repository, and so is some of the music; the museum and four of the sheets have songs.

- **`src/ink/` draws.** The world is two things: flat pieces of paper and pen strokes. Colour and ink are kept apart until the last step, so the colour can stray from its lines. Shading is ruled hatching that stays stuck to a wall and still keeps the same spacing on the page at any distance. A sheet may bring [a style of its own](docs/INK.md).
- **`src/kit/` is a small kit for drawing buildings by hand in code**, and `src/maps/` holds the sheets. They are drawn on your device, in a worker, in a second or two. [How to draw a map](docs/KIT.md).
- **Nothing in the world is animated by hand-kept state.** A smashed wall is one line in a table (when, where, how hard), and the graphics card works out where every piece is from the clock. That is why slow motion, UNDO, replays and the film come free.
- **`src/car/` drives:** four springs, four tyres that each know their own load, and a drift that is a balance instead of a trick. [What drifting is, and how the car does it](docs/PHYSICS.md).
- **`blender/` models the cars**, from numbers: `shop.py` is the workshop, and `car.py`, `needle.py` and `brick.py` say what is special about each.
- **`src/audio/` is synthesised:** a few hundred noises, and an engine that is a model of one. `tools/audio/` has a band made of code, and a door through which finished songs come in: the game learns their beat, their chords and their key, and the lamps, the horn and the gold go along. [How it sounds](docs/SOUND.md).

[The idea behind it all](docs/DESIGN.md).

```bash
npm install
npm run dev        # http://127.0.0.1:5310
npm test           # LONG=1 npm test for the slow ones too
npm run build
```

`dev.html?map=porto` looks at a map without the game.

MIT licence, for everything but the songs (the pieces with a `song` in `public/audio/music.json`): those belong to whoever made them.
