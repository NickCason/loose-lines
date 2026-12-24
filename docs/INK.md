# A style of its own

Every sheet starts from one of four built-in styles (`theme.medium`: 0 pen and watercolour, 1 brush and ink, 2 white pencil on dark blueprint, 3 wax crayon). A sheet that wants to look like nothing before it brings a module in `src/ink/<style>.js` and sets `theme.ink` to it. The colour of its pen is then `theme.pen` (and `theme.ink` is still that colour for everybody who reads the theme: `loadMap` sorts it out). The module is loaded with the map, so it costs nobody anything who does not open that sheet.

```js
// src/maps/blackout.js
import * as GEL from '../ink/gel.js'
export default { …, theme: { medium: 2, ink: GEL, … } }
```

`src/ink/crayon.js` is the best example of how far a style can go (it was written before this mechanism, so it is wired in by hand). Read `src/ink/glsl.js` and `glsl2.js` once from top to bottom before you start: they are the drawing.

## How a picture comes about

1. Everything is drawn into the **sheet**: rgb = colour lying on the paper (white = none, or `uPaper` in medium 2), a = ink, 0 to 1. Fills first (`FILL`), then the ground, the road, the sky, then pen strokes (`LINE`), which only touch a.
2. The **page** shader lays the sheet on paper: colour strays from its lines, edges in the depth picture get an outline, the margins stay unfinished.
3. The player's car, the ring and the smoke are drawn on top at full resolution against the sheet's depth.

You may give the two channels another meaning, as long as your own `page` reads them back (the crayon packs the number of the crayon into a).

## The pieces

All are optional. What you leave out comes from the built-in style. Strings are GLSL (ES 3.00).

| Name | Goes in | In scope there |
|---|---|---|
| `uniforms(T, V3, THREE, data)` | returns `{ uName: { value } }`, added to every material | the theme, a colour helper, and what the map has built (`data.plates`: whatever its `build(w)` left in `w.plates` for this style) |
| `defines` | `{ NAME: 1 }` for every shader | |
| `head` | top level, vertex and fragment shaders of everything | declare your uniforms and shared functions here |
| `vertex` | top level, vertex shaders | after `play` (a piece comes loose and flies), `popUp` and `upright` (the page folds up): `src/ink/cast.js` |
| `hatch` | top level, fragment shaders | after `ruled` and `squiggle` |
| `drawn` | start of `drawn()`, which colours fills, ground and road; may `return vec4(rgb, ink)` | `pig uv tone soak seed mat fade`, `n1 n2` noise, `blot`, `k` how far the colour has arrived, `rim`, `a0` hatch angle |
| `fillVertex` | fills of the town, vertex, before anything has moved | `p n id o0 mat seed base`, `aCtr.w` = the bone number a map gave the piece |
| `fillVertexEnd` | the same, at the end | also `soak`, `vM vC vN vS gl_Position` |
| `fill` | **replaces** the whole main of the fill shader | declares its own ins and outs, like `FILL_FS` |
| `fillEnd` | end of the built-in fill main | `o`, `uv n pig soak tone mat vM vW` |
| `lineVertex` | strokes of the town, vertex, before they break or bend | `A B id o0 br seed base fl rank kc`; `aX.w` = the bone number, `aS` and `aX` in bytes |
| `lineWidth` | after the width is known | `px w near dist T` |
| `linePress` | when the hand has pressed: before the stroke gets its shape | `pr` pressure, `bend` wobble, `fade` how pale, `px dist T seed lp fr` |
| `line` | after the coverage `a` of a stroke pixel | `a d w n vL vK vKind` |
| `lineEnd` | last word on a stroke pixel | `o`, `c` = its coloured pencil (0 = plain ink) |
| `rival` | the paper of the other cars, after `drawn()` | `o`, `uv n pig tone vM vW vAt`: see `src/race/rivals/shader.js` |
| `rivalLine` | strokes of the other cars, vertex, when all is known | `strength`, `A B t dist` |
| `ground` `road` `sky` | **replace** the whole main; the helpers in `SHADE` (`shadeAt tick grid grass`) come with them | declare ins and outs like the originals |
| `skyVertex` | **replaces** the vertex shader of the sky, so that it can share a program with something else that shows the sky | see `src/ink/clear.js` |
| `groundEnd` `roadEnd` `skyEnd` | just before the drawing-in at the race start is applied | `o` and `uv` (`s d w k ink` on the road; `col ink d el az` in the sky) |
| `page` | **replaces** the main of the last step (its ins, uniforms and `lin()` are already declared; `FINE` is defined where there is time for more: `page.q > 1`) | `v uSheet uDepth uCam uMix uSpeed uOut uPaper uInk uFade uErase` |
| `pageWash` | in the built-in last step, just before colour, pen and paper are put together: change `w`, `ink`, `paper` | also `cc asp off tooth t t2 t3 px e`, and the distances `z a b c d` of this point and its neighbours |
| `pageEnd` | end of the built-in last step | `col ink paper w nA nB vg ed z v` |
| `shadow` | **replaces** the shadow under the player's car | like `HERO_SHADOW_FS` in `src/car/hero.js` |
| `mirror` | how the lacquer of the player's car reads your sheet when it reflects the street (`src/car/mirror.js`). Only needed if your two channels mean something else than colour and ink, or if your `page` changes them a lot: set `c` | `s` the sheet there, `c` what it was taken for; `uPaper uInk uAcc` |
| `marks(mat, page)` `puffs(mat, page)` `splinters(mat, page)` | change the material of tyre marks, smoke and flying bits | set `mat.fragmentShader = page.head + …`, blending, and so on |
| `pen` `tint` `smear` | three.js blending state for plain strokes, coloured strokes, and tyre marks and mist | see `INKONLY` and `TINTED` in `src/ink/page.js` |
| `frame(page, camera)` `wash(page, camera)` | called before the sheet is drawn, and between sheet and page | for uniforms, and for small pictures of your own |
| `begin(page)` `dispose(u, page)` | called once, when the page is made, and when it is thrown away | for materials and small pictures of your own: a material kept as `page.mat…` is translated together with the others. What is soft by nature (glow, reflections) costs a quarter at half the size: see `SOFT` in `src/ink/gel.js` |
| `lamps` | `true`: the session tells you where the car's headlights are, as it does for `medium: 2` | `uBeam` (x y z, on), `uBeamD` (which way: x z, reach, width) |
| `weather` | how your style answers for rain, snow, night and storm, if it does not want the usual ones: see below | |
| `reach` | how far one sees fine lines and shading, 1 as always; a number the style may change from frame to frame | less where the distance goes under anyway (fog, night): it saves a good part of the sheet |
| `samples` | antialiasing of the sheet: 4, or 0 if your alpha must not be averaged | |

Useful uniforms: `uTime` (game clock), `uBoil` (0 to 4, eight steps a second: the lines "boil"), `uPx` (one drawing pixel in sheet pixels: multiply every width by it), `uRes`, `uSun`, `uNoise` (256 × 256, four different noises in rgba, wraps), `uAcc[8]` (the theme's coloured pencils), `uReveal` (the drawing-in at the start: keep honouring `drawnAt`), `uEye` (`torn()` tears a hole in whatever hides the car: keep it), `uBeat` (1 on every beat of the music, falling to 0 before the next one; declare it yourself; for lights, never for anything a replay has to repeat).

## Weather

A sheet opened in a mood (`src/weather/moods.js`) gets a second style laid over its own (`src/weather/style.js`): each kind of weather brings pieces for the same marks, and they go in behind yours. What is not there cannot be changed: if your style replaces `page`, put the marks `//:pageWash` (where `w`, `ink`, `paper` and the distance `z` are known, and `off tooth t t2` as in the built-in one, or plain zeros and halves for them) and `//:pageEnd` (after `col`) on lines of their own into it, and night, wet paper and lightning work for you too; if it replaces `fill`, `ground` or `road`, the same goes for `//:fillEnd`, `//:groundEnd` and `//:roadEnd` (puddles, snow).
Or answer for yourself: `export const weather = { rain: { roadEnd: '…', loose(material, page) { … } }, snow: null }`. A kind you name replaces the usual pieces (its uniforms are still there: `uWet`, `uSnow`, `uDark` …), `loose` changes what falls, and `null` refuses it. And what should stay on top of all weather (a blot on fresh snow) you bring as `last: { roadEnd: '…', groundEnd: '…' }`: with weather it comes after the usual pieces and instead of your own of that name.

## What a style must do

- Look finished while the sheet is unpainted, half painted and fully painted. `soak` runs from 0 to about 1.3 as colour arrives. What "colour" means is yours to invent: light coming on, gold being laid, halftone dots growing.
- Hold still at 200 km/h. Patterns stick to surfaces (use `uv`) and keep their size on the page at any distance (see `ruled`). No pattern may crawl or flicker.
- Let the road be read at a glance, at speed, on a phone.
- Look right for people, rivals (always pencil drawings), smoke, tyre marks and flying bits too.
- Cost no more than the built-in ones: `node tools/bench.mjs <id>` on the weak graphics card should stay near 10 ms.
- Be quick to translate: see below.

## One program for everybody

Everything that stands on a sheet is paper and pen strokes, and there is one program for each (`src/ink/cast.js`): the town, tools and tape, people, birds and props, the other cars, and what flies about when something breaks. A uniform (`uRole`) says who it is. What a puppet does with its bones is worked out in JavaScript, once per bone and picture (`Bones` in `src/ink/actors.js`), and arrives in a small table.

Everywhere but on Windows the town has its two programs to itself (`WINDOWS` in `src/ink/quick.js`), because a question less in them counts for more there than a program less. With `?windows` in the address any computer draws the way Windows does; the pictures are the same.

So a new kind of puppet needs no shader, only a function `(bones, who, t) => …`. And three.js keeps one program for every text and set of defines, however many materials use it: what can be a uniform should not be a define, and never replace a word in the text of a shader if a number would do.

## Quick to translate

On Windows every program goes through Microsoft's compiler before the graphics card sees it, at every visit. Chrome does that beside the page; Firefox does it one after the other, while the page waits. How long it takes depends less on how much is computed than on how it is written: the compiler goes over the whole program in rounds until it finds nothing left to sort, and the longest chain anywhere in it sets the number of rounds for all of it. Two is the least there is. None of the following changes a picture; it is the same arithmetic in another order.

Most of it happens by itself: on Windows every shader is reworded on its way to the driver (`quick()` in `src/ink/quick.js`), so write what reads best. What it cannot do is choose a better way to compute something, and it does not look across two statements. For the few shaders that take longest it is worth doing by hand:

| instead of | write | because |
|---|---|---|
| `.92 + .16 * x`, `3. * a * b` | `x * .16 + .92`, `a * b * 3.` | constants go to the right, and last; no two in one chain, not across names either |
| `vec3(.1, .2, .3) * (a * b)` | `a * b * vec3(.1, .2, .3)`, or a uniform | the same; a number that comes in from outside is never sorted |
| `x * 2.`, `x * y * z * z` | `x + x`, `z * z * x * y` | |
| `mix(a, b, .45)`, `exp(-3. * x)`, `pow(x, 1.7)` | `(b - a) * .45 + a`, `exp2(x * -4.328085)`, `exp2(log2(x) * 1.7)` | |
| `smoothstep(.2, .7, x)`, `smoothstep(a, b, x)` | `${soft(0.2, 0.7, 'x')}`, `rise(a, b, x)` | see `soft()` in `src/ink/glsl.js`; with a fourth number it multiplies the lot |
| `clamp(x, 0., 1.)` | `max` or `min` alone, where the other end cannot happen, or `clamp(x, 0., .9999999)` | |
| `abs(x)`, `fwidth(x)`, `.5 - abs(fract(x) - .5)` | `mag(x)`, `slope(x)`, `f = fract(x); min(f, 1. - f)` | these keep it busy longest of all |
| `i * 6 + 2` with whole numbers | the same with floats, see `row()` | |
| `k = c ? 5.5 : 15.; … y * k * .5` | `uniform float uK[2]; … uK[c ? 0 : 1]` | a number chosen in the program is worked out for both cases |
| the same thing written out for six cases | a loop, over numbers in a uniform | it is worked through once |
| `texture(…)`, `dFdx(…)` inside a loop | look before the loop, or `textureLod(…, 0.)` | a loop with one of these in it is written out as often as it runs |

Free are `if`, `a ? b : c`, comparisons, `floor`, `fract`, `sin`, `sqrt`, `normalize`, looks at pictures, and division. Attributes must be floats or fractions of the largest number (`share()` in `src/ink/cast.js`): for whole numbers Windows translates the vertex shader a second time, in the moment in which it is first used. Whatever compares a pixel with its neighbours (`dFdx`, `slope`, `texture` without a level) belongs in front of the questions, not behind them, or the card goes through all the answers for every pixel.
