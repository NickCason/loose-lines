# Loose Lines

A drifting racer inside a sketchbook. The car is finished. Everything else is still a drawing, and you are the one drawing it.

**Play: https://nickcason.github.io/loose-lines/** (phone or desktop, installs as an app, works offline)

![A red sports car slides across a harbour square drawn in pen and ink. The square is turning to watercolour behind it](docs/pictures/porto.jpg)

- **Slide**, and colour floods out of your tyres into the drawing.
- **Hit a house**, and it comes apart into the pen strokes it was drawn with.
- **Press UNDO**, and it puts itself back together.
- **Race five pencils:** 4H, 2H, HB, 2B and 6B. The softer the pencil, the ruder the driver.
- **Keep the page.** At the end you get your own line seen from above, stamped by the reviewer.

| Brush and ink | White pencil on blueprint |
|---|---|
| ![The same car on a mountain road painted in black ink, under a red sun](docs/pictures/sumi.jpg) | ![The same car at night in a container yard drawn in white pencil on blue paper](docs/pictures/works.jpg) |

![Three finished pages: a pen drawing, an ink painting and a blueprint, each with the player's line in red and a title block](docs/pictures/pages.jpg)

## Driving

| | Keys | Pad | Touch |
|---|---|---|---|
| Steer | arrows or A D | left stick | thumb anywhere on the left |
| Go, brake | up, down or W S | triggers | automatic, BRAKE |
| Slide | space | A | hold DRIFT |
| Ink (boost) | shift | B | INK |
| UNDO | Z | Y | UNDO |
| Camera, back on the road, pause | C, R, Esc | X, Back, Start | |

A drift is something you hold. As the angle grows, a ring closes round the car, and one stretch of it is gold: stay there and the points double. You can also start a slide by flicking the wheel or braking into a bend.

There are four ways to play (race, drift, free sketch, and tracing your own best lap), a flip-book that replays the run from six cameras and saves the good bits as films, and five gold pen nibs hidden on every sheet.

## How it is made

[three.js](https://threejs.org), no game engine, no downloaded art, no samples. Every line, wash, house, tree, sound and tune is made by code in this repository.

- **`src/ink/` draws.** The world is two things: flat pieces of paper and pen strokes. Colour and ink are kept apart until the last step, so the colour can stray from its lines. Shading is ruled hatching that stays stuck to a wall and still keeps the same spacing on the page at any distance.
- **`src/kit/` is a small kit for drawing buildings by hand in code**, and `src/maps/` holds the sheets. They are drawn on your device, in a worker, in a second or two. [How to draw a map](docs/KIT.md).
- **Nothing in the world is animated by hand-kept state.** A smashed wall is one line in a table (when, where, how hard), and the graphics card works out where every piece is from the clock. That is why slow motion, UNDO and replays come free.
- **`src/car/` drives:** four springs, four tyres that each know their own load, and a drift that is a balance instead of a trick. [What drifting is, and how the car does it](docs/PHYSICS.md).
- **`blender/car.py` models the car**, from numbers.
- **`src/audio/` is synthesised**, band included. The tyres are part squeal, part pencil on rough paper. [How it sounds](docs/SOUND.md).

[The idea behind it all](docs/DESIGN.md).

![Portrait of the car on a sheet of drawing paper, with construction lines and dimensions round it](docs/car/hero.jpg)

```bash
npm install
npm run dev        # http://127.0.0.1:5310
npm test
npm run build
```

`dev.html?map=porto` looks at a map without the game.

MIT licence.
