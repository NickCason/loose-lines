// What is not part of the story: the white between the panels, two staples, the marks the printer needs, and the panels nobody has driven a road through. The short cuts run here.
import { TAU } from '../../core/math.js'
import { STUFF } from '../../ink/dots.js'
import { balloon, black, flat, letters, ONE, outline, rect, shape, star, write } from './brush.js'
import { paint, TORN } from './frames.js'
import { mix, CYAN, RED, STEEL, YEL } from './looks.js'
import { at, EDGE } from './page.js'
const MAGENTA = mix(0, 3, 0)

// Ways through the white, and one to a page with nothing on it but letters: [panel, side, metres from its middle, half width]
TORN.push(
  // 1: past the lair without going round it. Through the fishmonger's, and out among the armour
  ['harbour', 'bottom', -38, 5.5],
  ['museum', 'top', -15, 5.5],
  // 2: under the volcano's garden wall, through an advertisement, and up on to the roofs. Whoever goes this way never sees space
  ['volcano', 'left', -38, 6],
  ['advert', 'right', 0, 6],
  ['advert', 'left', 0, 6],
  ['roofs', 'right', 86, 6],
  // 3 is on the roofs, where the gutter is a real one (roofs.js). 4: off the last roof, over the white at an angle, and through the changing rooms
  ['bank', 'bottom', 49, 7],
  // and straight on where the gallery bends: the readers' letters
  ['museum', 'left', 4, 6],
  ['letters', 'right', -4, 6]
)
/** Lies on the ground, to be read from below (v grows upward on the page). fn draws in x to the right, y up the page */
const lying = (w, u, v, fn, turn = 0, y = 0) => {
  const [x, z] = at(u, v)
  w.s.at({ x, y: w.ground(x, z) + 0.06 + y, z, yaw: Math.PI + turn, pitch: -Math.PI / 2 }, () => fn(w.s))
}
/** A staple, seen from close by. It goes along the fold, and the road goes under it. */
function staple(w, v, top) {
  const g = w.s,
    [x, z] = at(0, v),
    y = w.ground(x, z)
  g.at(x, 0, z, 0, () =>
    g.object({ kind: 'metal', hp: Infinity, solid: false, name: 'STAPLE', detail: 0 }, () =>
      g.material(STUFF.chrome, () => {
        g.box(0, top, 0, 1.5, 1.2, 33, STEEL, { shard: 4, pen: { w: 3.4, rank: 0 }, skip: '' })
        for (const q of [-1, 1]) g.box(0, y - 5, q * 15.9, 1.5, top - y + 5, 1.2, STEEL, { shard: 4, pen: { w: 3.4, rank: 0 }, skip: '' })
      })
    )
  )
  for (const q of [-1, 1]) w.wall({ x, z: z + q * 15.9, w: 1.5, d: 1.2, yaw: 0, y0: y - 5, y1: y + 9 })
}
export function gutter(w) {
  const g = w.s,
    r = w.r.fork('gutter')
  staple(w, 100, 14.6)
  // ---- the end of the paper
  const [u0, v0, u1, v1] = EDGE
  for (const [x, z, a, b] of [
    [0, v0 + 1, 510, 2],
    [0, v1 - 1, 510, 2],
    [-u0 - 5, 0, 2, 380],
    [-u1 + 5, 0, 2, 380]
  ])
    w.wall({ x, z, w: a, d: b, yaw: 0 })
  // ---- for the printer
  for (const [u, v] of [
    [-247, 161],
    [247, 161],
    [-247, -177],
    [247, -177]
  ])
    lying(w, u, v, () => {
      black(g, () => {
        for (const a of [0, Math.PI / 2]) g.at({ roll: a }, () => rect(g, -5, -0.18, 5, 0.18, 0, 0))
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * TAU,
            b = ((i + 1) / 20) * TAU
          g.quad(
            [Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0],
            [Math.cos(a) * 3, Math.sin(a) * 3, 0],
            [Math.cos(b) * 3, Math.sin(b) * 3, 0],
            [Math.cos(b) * 2.6, Math.sin(b) * 2.6, 0],
            0,
            ONE
          )
        }
      })
    })
  ;[CYAN, MAGENTA, YEL, null, mix(3, 3, 0), RED, mix(3, 0, 3)].forEach((c, i) =>
    lying(w, -30 + i * 9, -177, () => (c === null ? black : flat)(g, () => rect(g, -4, -4, 4, 4, 0, c ?? 0)))
  )
  const say = (u, v, lines, h, o) => lying(w, u, v, () => write(g, lines, 0, 0, 0, h, { w: 2 + h, ...o }))
  say(-190, -172, ['PAGE 1'], 5)
  say(190, -172, ['PAGE 2'], 5)
  say(60, 167, ['SIDEWAYS! IS PRINTED IN A HURRY BY PEOPLE WHO SHOULD KNOW BETTER.'], 2.6)
  say(-120, 167, ['ALL PERSONS FICTITIOUS. SOME CAPES REAL.'], 2.6)
  say(0, 8, ['F', 'O', 'L', 'D', '', 'H', 'E', 'R', 'E'], 4)
  // ---- an advertisement, across the way from the volcano to the roofs
  for (const side of ['top', 'bottom'])
    paint(w, 'advert', side, (g, L) => {
      flat(g, () => rect(g, -L + 3, 4, L - 3, 34, 0.05, side === 'top' ? RED : CYAN))
      g.path(outline(-L + 3, 4, L - 3, 34, 0.1), { closed: true, w: 5, rank: 0 })
      const T =
        side === 'top'
          ? ['100 TOY HENCHMEN', 'ONLY 1 DOLLAR!', 'WILL NOT UNIONISE']
          : ['BE A MAN OF MYSTERY!', 'LEARN TO LURK BY POST', 'RESULTS NOT VISIBLE']
      T.forEach((t, i) => letters(g, t, 0, 23 - i * 8.2, 0.14, i ? 4.2 : 5.6, { w: i ? 7 : 10, rank: 0, kind: 3, slant: 0.08 }))
    })
  lying(
    w,
    -53,
    -155,
    () => {
      flat(g, () => shape(g, star(18, 8.4, 0.78, 0, r), 0, YEL, { w: 5 }))
      write(g, ['ACT', 'NOW!'], 0, 4.6, 0.06, 3, { w: 6 })
    },
    Math.PI / 2
  )
  for (let i = 0; i < 26; i++) {
    const [x, z] = at(-20 - r() * 66, -155 + (r() < 0.5 ? -1 : 1) * r.range(5.6, 8.6))
    w.stand(x, z, r() * 6, () =>
      g.object({ kind: 'wood', toss: true, name: 'TOY HENCHMAN' }, () => {
        flat(g, () => {
          g.lathe(
            [
              [0.5, 0],
              [0.5, 0.14],
              [0, 0.16]
            ],
            CYAN,
            { seg: 9, rings: [0], pen: { w: 1.6 } }
          )
          g.lathe(
            [
              [0.24, 0.16],
              [0.3, 0.8],
              [0.26, 1.25],
              [0.1, 1.36],
              [0.2, 1.5],
              [0.19, 1.8],
              [0, 1.95]
            ],
            CYAN,
            { seg: 9, rings: [], pen: { w: 1.6 } }
          )
        })
      })
    )
  }
  // ---- readers' letters: columns of somebody else's opinions
  for (const [u, head] of [
    [31, 'DEAR EDITOR,'],
    [78, 'SIR,']
  ])
    lying(w, u, 22, () => {
      letters(g, head, 0, -4, 0, 2.6, { w: 5, rank: 0, kind: 3 })
      for (let i = 0; i < 24; i++) {
        const y = -9 - i * 2.75,
          b = i % 7 === 6 ? r.range(-6, 6) : 14.5
        let x = -14.5
        while (x < b - 1) {
          const l = Math.min(b - x, r.range(1.4, 5))
          g.line([x, y, 0], [x + l, y, 0], { w: 5, rank: 1, over: 0, kind: 3 })
          x += l + 0.9
        }
      }
    })
  for (const [u, v, lines] of [
    [74, 2, ['WHY SIDEWAYS?', '(MRS. P., AGE 81)']],
    [22, -30, ['PLEASE MORE', 'SNAILS.']]
  ]) {
    const [x, z] = at(u, v)
    w.stand(
      x,
      z,
      -Math.PI / 2,
      () => g.object({ kind: 'paper', hp: 1, name: 'OPINION' }, () => balloon(g, lines, 1.05, { tail: [2, -1.4] })),
      { sink: -1.6 }
    )
  }
  // ---- how to fold a cape, in four easy steps
  ;[
    [195.5, -92],
    [222, -92],
    [195.5, -140],
    [222, -140]
  ].forEach(([u, v], i) =>
    lying(w, u, v, () => {
      g.path(outline(-12, -21, 12, 21, 0), { closed: true, w: 5, rank: 0 })
      letters(g, String(i + 1), -8.4, 13, 0, 5, { w: 8, rank: 0, kind: 3 })
      const P = [
        [
          [-3, 9],
          [3, 9],
          [9, -14],
          [-9, -14]
        ],
        [
          [-3, 5],
          [3, 5],
          [6, -10],
          [-6, -10]
        ],
        [
          [-7, 2],
          [7, 0],
          [6, -7],
          [-7, -6]
        ],
        star(9, 8, 0.6, 0.3, r)
      ][i]
      flat(g, () => shape(g, P, 0, RED, { w: 5 }))
      letters(g, ['TAKE CAPE', 'FOLD', 'FOLD MORE', 'IRON IT'][i], 0, -19.4, 0.04, 2.4, { w: 4, rank: 0, kind: 3 })
    })
  )
  // ---- the last panel: who is watching all this
  lying(w, -53, -2, () => {
    letters(g, 'NEXT ISSUE:', 0, 14, 0, 6, { w: 9, rank: 0, kind: 3 })
    letters(g, 'PARALLEL PARKING', 0, 0, 0, 6.7, { w: 11, rank: 0, kind: 3 })
    letters(g, 'A 40-PAGE EPIC', 0, -14, 0, 5, { w: 8, rank: 0, kind: 3 })
  })
}
