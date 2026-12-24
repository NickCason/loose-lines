// The two hands of the book. Textura, the upright script of the text: every stroke is the path of a broad quill held at forty degrees, so thick and thin come by themselves.
// Letters live on a grid whose unit is the width of the nib: baseline 0, x-height 4, ascenders 6.4, descenders -2.
const NIB = 0.7, // radians, about forty degrees
  HALF = 0.52
export const nib = [Math.cos(NIB) * HALF, Math.sin(NIB) * HALF]

/** One upright stroke: a diamond for a head, a shaft, a diamond for a foot. The whole script is built of these, which is why "minimum" is so hard to read. */
const minim = (x, from = 0) => [
  ...(from
    ? [
        [x - from, 3.1],
        [x - 0.5, 3.9]
      ]
    : [[x - 0.45, 3.85]]),
  [x, 3.4],
  [x, 0.6],
  [x + 0.45, 0.15]
]
const read = (s) =>
  s.split('/').map((l) =>
    l
      .trim()
      .split(' ')
      .map((p) => p.split(',').map(Number))
  )
const rise = '0,6.3 .45,5.9 .45,.6 .95,.1',
  back = '1.3,3.85 .5,3.1 .5,.8 1.15,.15',
  bowl = '.55,3.1 1.4,3.85 2.05,3.2 2.05,.8 1.25,.1'
/** letter: [width, strokes] */
const G = {
  a: [2.5, read('.2,3.3 .75,3.85 1.9,3.1 1.9,.6 2.35,.15/1.7,2.35 .5,1.8 .5,.85 1.05,.25 1.75,.8')],
  b: [2.6, read(`${rise}/${bowl}`)],
  c: [2, read('1.95,3.3 1.4,3.85 .5,3.1 .5,.7 1.1,.15 1.9,.8')],
  d: [2.6, read('.1,6 1.2,5.1 2.05,3.1 2.05,.8 1.25,.1/1.45,3.8 .5,3.1 .5,.7 1.1,.15')],
  e: [2.1, read('.6,1.95 1.95,2.7 1.35,3.85 .5,3.1 .5,.7 1.1,.15 1.95,.85')],
  f: [2, read('2.1,5.7 1.5,6.2 .5,5.4 .5,.3 .9,-.1/-.2,3.6 1.7,3.6')],
  g: [2.6, read(`${back} 1.95,.8/1.1,3.9 2.05,3.3 2.05,-1.1 1.2,-1.9 .1,-1.2`)],
  h: [2.6, read(`${rise}/.55,3.1 1.4,3.85 2.05,3.2 2.05,.2 1.4,-.9`)],
  i: [1.2, [minim(0.5), ...read('.55,4.9 1.15,5.5')]],
  j: [1.2, read('.05,3.85 .5,3.4 .5,-1 -.2,-1.8/.55,4.9 1.15,5.5')],
  k: [2.5, read(`${rise}/.5,2.4 1.5,3.8 1.95,3.1 .7,2.2 1.6,.6 2.1,.1`)],
  l: [1.2, read(rise)],
  m: [5, [minim(0.5), minim(2.4, 1.6), minim(4.3, 1.6)]],
  n: [3.1, [minim(0.5), minim(2.4, 1.6)]],
  o: [2.6, read(`${back}/1.15,3.9 2.05,3.2 2.05,.9 1.35,.1`)],
  p: [2.6, read(`0,3.85 .45,3.4 .45,-1.7 .95,-2.1/${bowl}`)],
  q: [2.6, read(`${back} 1.95,.8/1.15,3.9 2.05,3.2 2.05,-2`)],
  r: [2, [minim(0.5), ...read('.55,3.1 1.35,3.85 1.85,3.35')]],
  s: [2.2, read('2,3.3 1.4,3.85 .5,3.2 .5,2.6 1.95,1.5 1.95,.8 1.15,.1 .3,.8')],
  t: [1.8, read('.2,4.1 .5,4.8 .5,.7 1.1,.15 1.75,.75/-.2,3.6 1.6,3.6')],
  u: [3.1, [...read('.05,3.85 .5,3.4 .5,.8 1.1,.15 2.3,1.1'), minim(2.4)]],
  v: [2.6, read('-.05,4.4 .5,3.7 .5,.8 1.2,.1/1.1,3.9 2.05,3.2 2.05,1.1 1.2,.1')],
  x: [2.3, read('.1,3.85 .65,3.4 1.4,.6 1.95,.15/1.95,3.7 .1,.15/.3,2 1.8,2')],
  y: [2.6, read('-.05,4.4 .5,3.7 .5,.8 1.2,.1/1.1,3.9 2.05,3.2 2.05,1.1 1,-.8 .2,-1.5/1,4.9 1.6,5.5')],
  z: [2.3, read('.15,3.4 .9,3.8 1.95,3.6 .3,.35 1.1,.5 2.05,.1')],
  '.': [1.1, read('.2,.6 .75,.05')],
  ',': [1.1, read('.2,.6 .75,.05 .3,-.8')],
  ':': [1.1, read('.2,.6 .75,.05/.2,3.2 .75,2.65')],
  '-': [1.8, read('.1,1.6 1.3,2.4')],
  ' ': [1.5, []]
}
/** A line of text as strokes of the nib: { strokes: [[[x, y], ...], ...], letters: [{ x, w, strokes }], width }, in nib widths. */
export function textura(text, track = 0.75) {
  const letters = []
  let x = 0
  for (const ch of text.toLowerCase()) {
    const [w, S] = G[ch] || G[' ']
    letters.push({ ch, x, w, strokes: S.map((s) => s.map(([a, b]) => [a + x, b])) })
    x += w + (ch === ' ' ? 0 : track)
  }
  return { letters, strokes: letters.flatMap((l) => l.strokes), width: Math.max(0, x - track) }
}
/** What the nib covers on its way from a to b: a parallelogram, counter-clockwise. */
export function swept(a, b, k = 1) {
  const u = nib[0] * k,
    v = nib[1] * k,
    P = [
      [a[0] - u, a[1] - v],
      [a[0] + u, a[1] + v],
      [b[0] + u, b[1] + v],
      [b[0] - u, b[1] - v]
    ],
    turn = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[2][0] - P[0][0])
  return turn < 0 ? P.reverse() : P
}
