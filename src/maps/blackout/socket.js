// What happened: at the end of the street is a socket as high as a house, and what should be in it hangs beside it on its lead. Also the arch where the night shift begins, and a roof that can be driven on to.
import { lerp, TAU } from '../../core/math.js'
import { BLINK, BREATHE, FAIL, OWN, RUN } from '../../ink/gel.js'
import { blockAt, CYAN, MINT, ORANGE, PINK, VIOLET, WHITE, YELLOW } from './look.js'
import { BIG, box, F, firm, MID, neon, OUT, polar, roof, THIN, tower, tube } from './parts.js'
import { M, START } from './road.js'

/** The socket: middle of its face, and which way it looks (down the street). */
export const FACE = { x: -5, y: 43, z: 231 }
/** Where the plug hangs when nobody is holding it: the top of its body. */
export const PLUG = { x: 13.5, y: 34, z: 228.5 }
/** The roof beside the highway: x0 x1 z0 z1 and how high. */
export const ROOF = { x0: 23, x1: 57, z0: 222, z1: 251, y: 12.3 }

export function socket(w) {
  const g = w.s,
    { x, y, z } = FACE,
    // it looks down the whole street, but it opens its eyes for whoever throws the car into the first bend
    b = blockAt(M.bowl + 6)
  w.take(x, z + 14, 26)
  g.bone(b, () =>
    g.at(x, -0.2, z + 1.4, Math.PI, () => {
      const top = tower(g, 48, 26, 78, { look: 4, dye: MINT, kind: MINT, belts: 0, lean: [0, 0], pen: 2.6 })
      firm(w, 48, 26, 78)
      g.at(0, top(1)[1], -13, 0, () => roof(g, 46, 24, 6))
    })
  )
  // the plate and the face on it
  g.bone(b, () =>
    g.at(x, y, z, Math.PI, () => {
      const R = 16,
        plate = (k, zz) =>
          Array.from({ length: 24 }, (_, i) => {
            const a = (i / 24) * TAU + 0.13,
              q = Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) ** 0.82
            return [(Math.sin(a) / q) * k, (Math.cos(a) / q) * k, zz]
          })
      const P = plate(R, 1.5),
        Q = plate(R, 0)
      g.face([...P].reverse(), 'ice', { shard: 999, tone: 0.1 })
      for (let i = 0; i < 24; i++) g.quad(Q[(i + 1) % 24], Q[i], P[i], P[(i + 1) % 24], 'steel', { shard: 999 })
      tube(g, plate(R * 0.985, 1.6), MINT, { closed: true, w: 4 })
      tube(g, plate(R * 0.9, 1.6), MINT, { closed: true, w: 1.8 })
      const well = Array.from({ length: 28 }, (_, i) => [-Math.sin((i / 28) * TAU) * 11.6, Math.cos((i / 28) * TAU) * 11.6, 1.56])
      g.face(well, 'dark', { shard: 999, tone: 0.3 })
      tube(
        g,
        well.map(([a, c]) => [a, c, 1.66]),
        WHITE,
        { closed: true, w: 3.4 }
      )
      tube(
        g,
        well.map(([a, c]) => [a * 0.93, c * 0.93, 1.66]),
        MINT,
        { closed: true, w: 1.6, kind: BREATHE }
      )
      // two slots and a hole: the look of somebody who has just been told
      for (const s of [-1, 1]) {
        const S = [
          [s * 3.4 - 1.15, -0.4],
          [s * 3.4 + 1.15, -0.4],
          [s * 3.4 + 1.15, 5.2],
          [s * 3.4 - 1.15, 5.2]
        ].map(([a, c]) => [a, c, 1.7])
        g.face(S, 'dark', { shard: 999, tone: 0.5 })
        tube(g, S, YELLOW, { closed: true, w: 3.4 })
        // one eyebrow each
        tube(
          g,
          [
            [s * 2, 7.1, 1.72],
            [s * 3.7, 7.9, 1.72],
            [s * 5.4, 7.3, 1.72]
          ],
          WHITE,
          { w: 2.6 }
        )
      }
      tube(
        g,
        Array.from({ length: 15 }, (_, i) => [Math.sin((i / 14) * TAU) * 1.9, -5.4 + Math.cos((i / 14) * TAU) * 2.2, 1.7]),
        PINK,
        { w: 3.6 }
      )
      for (const [a, c] of [
        [0, 13.6],
        [0, -13.6]
      ]) {
        g.circle([a, c, 1.66], 0.9, { axis: 'z', seg: 9, ...OUT })
        g.line([a - 0.6, c - 0.4, 1.7], [a + 0.6, c + 0.4, 1.7], OUT)
      }
      neon(g, 'DO NOT UNPLUG', 0, R + 2.6, 1.6, 3.6, PINK, { w: 3, kind: BLINK, act: BLINK })
      neon(g, 'WHO WAS THAT', 0, -R - 4.4, 1.6, 2.2, WHITE, { act: FAIL })
    })
  )
  plug(w, b)
}
/** The plug, drawn hanging, its two pins down. Its lead, and what becomes of it, are in giant.js. */
function plug(w, b) {
  const g = w.s,
    { x, y, z } = PLUG,
    id = g.bone(OWN, () =>
      g.at(x, y, z, 0, () =>
        g.object({ kind: 'metal', hp: Infinity, moving: true, solid: false, name: 'plug', detail: 0 }, () => {
          const k = 1.4
          g.ink({ kind: WHITE }, () => {
            g.lathe(
              [
                [0.9, 2.2],
                [1.3, 0.6],
                [3, -0.6],
                [4.4, -2.4],
                [4.6, -5.6],
                [4.2, -6.2],
                [0.02, -6.3]
              ].map(([r, h]) => [r * k, h * k]),
              'white',
              { seg: 14, rings: [1, 2, 3, 4, 5], sides: 0, pen: { ...OUT, over: 0 }, tone: 0.2 }
            )
            for (let i = 0; i < 9; i++) {
              const a = (i / 9) * TAU
              g.path([polar(3.1 * k, a, -0.7 * k), polar(4.5 * k, a, -2.4 * k), polar(4.7 * k, a, -5.4 * k)], { ...MID, over: 0 })
            }
            for (const s of [-1, 1]) {
              g.box(s * 3.4, -11 * k, 0, 1.2, 4.8 * k, 3.4, 'yellow', { ...F, pen: { ...OUT, kind: YELLOW }, skip: 'none' })
              for (const q of [-1.74, 1.74])
                tube(
                  g,
                  [
                    [s * 3.4, -10.8 * k, q],
                    [s * 3.4, -6.4 * k, q]
                  ],
                  YELLOW,
                  { w: 2.6 }
                )
            }
          })
        })
      )
    )
  w.mover(id, 'plug', { pivot: [x, y, z], range: 600, always: true })
}
/** The start, for people who work nights. */
export function arch(w) {
  const g = w.s,
    p = w.road.at(START, 0, {}),
    W = p.w / 2 + 1.7
  g.bone(blockAt(START), () =>
    w.onRoad(START, 0, () =>
      g.at(0, 0, 0, Math.PI, () => {
        for (const s of [-1, 1])
          g.at(s * W, 0, 0, 0, () => {
            g.object({ kind: 'metal', hp: Infinity, name: 'gate', solid: { w: 1.4, d: 1.4, h: 9 } }, () => {
              g.box(0, -0.2, 0, 1.3, 10.4, 1.3, 'dark', { shard: 999, pen: OUT, tone: 0.2 })
              for (let y = 0.8; y < 9; y += 1.5)
                tube(
                  g,
                  [
                    [-0.45, y, 0.68],
                    [0, y + 0.7, 0.68],
                    [0.45, y, 0.68]
                  ],
                  y % 3 < 1.5 ? PINK : CYAN,
                  { kind: RUN, w: 2.2 }
                )
            })
          })
        g.box(0, 8.4, 0, W * 2 + 2.4, 3.7, 1.5, 'dark', { shard: 999, pen: BIG, tone: 0.2, skip: 'none' })
        tube(g, box(-W - 0.9, W + 0.9, 8.75, 11.75, 0.8), CYAN, { closed: true, w: 2.6 })
        neon(g, 'NIGHT SHIFT', 0, 9.45, 0.82, 1.9, PINK, { w: 2.6 })
        tube(g, box(-W - 0.4, W + 0.4, 9.05, 11.45, 0.8), PINK, { closed: true, w: 1.3, kind: RUN })
        // a clock that is not certain either
        g.at(0, 13.6, 0.3, 0, () => {
          g.face(
            Array.from({ length: 16 }, (_, i) => [-Math.sin((i / 16) * TAU) * 1.75, Math.cos((i / 16) * TAU) * 1.75, 0]),
            'dark',
            { ...F, tone: 0.2 }
          )
          tube(
            g,
            Array.from({ length: 19 }, (_, i) => [Math.sin((i / 18) * TAU) * 1.78, Math.cos((i / 18) * TAU) * 1.78, 0.06]),
            YELLOW,
            { w: 2.4 }
          )
          for (let i = 0; i < 12; i++)
            g.line(
              [Math.sin((i / 12) * TAU) * 1.3, Math.cos((i / 12) * TAU) * 1.3, 0.06],
              [Math.sin((i / 12) * TAU) * 1.55, Math.cos((i / 12) * TAU) * 1.55, 0.06],
              MID
            )
          tube(
            g,
            [
              [0, 0, 0.08],
              [0.55, 0.85, 0.08]
            ],
            WHITE,
            { w: 2.4 }
          )
          tube(
            g,
            [
              [0, 0, 0.08],
              [-0.2, 1.35, 0.08]
            ],
            WHITE,
            { w: 1.8 }
          )
        })
      })
    )
  )
  // a chequered line, in the paint of the road
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 2; j++)
      if ((i + j) % 2)
        w.onRoad(START + j * 0.9, -p.w / 2 + 1 + (i + 0.5) * ((p.w - 2) / 12), () => {
          const a = (p.w - 2) / 24
          g.quad([-a, 0.04, 0.9], [a, 0.04, 0.9], [a, 0.04, 0], [-a, 0.04, 0], 'white', { ...F, tone: -0.4 })
          g.path(
            box(-a, a, 0, 0.9).map(([q, v]) => [q, 0.06, v]),
            { ...THIN, closed: true, kind: WHITE }
          )
        })
}
/** Roof parking. Mind the edge. */
export function parking(w) {
  const g = w.s,
    { x0, x1, z0, z1, y } = ROOF,
    b = blockAt(M.north - 10),
    H = y + 0.4
  w.take((x0 + x1) / 2, (z0 + z1) / 2, 23)
  g.bone(b, () => {
    // the house under it. Its walls hide the edge of the land, which is a step there; where the highway leans on it they stop below the road
    const low = y - 2.4
    for (const [a, c, dye, top] of [
      [[x0 - 2.2, z1 + 2.2], [x1 + 2.2, z1 + 2.2], PINK, H],
      [[x1 + 2.2, z1 + 2.2], [x1 + 2.2, z0 + 2.4], CYAN, H],
      [[x1 + 2.2, z0 + 2.4], [x1 + 2.2, z0 - 2.4], CYAN, low],
      [[x0 - 2.2, z0 - 2.4], [x0 - 2.2, z1 + 2.2], VIOLET, H],
      [[x1 + 2.2, z0 - 2.4], [x0 - 2.2, z0 - 2.4], ORANGE, low]
    ]) {
      const L = Math.hypot(c[0] - a[0], c[1] - a[1]),
        n = Math.ceil(L / 16)
      for (let i = 0; i < n; i++) {
        const p = [lerp(a[0], c[0], i / n), lerp(a[1], c[1], i / n)],
          q = [lerp(a[0], c[0], (i + 1) / n), lerp(a[1], c[1], (i + 1) / n)]
        g.quad([p[0], -0.4, p[1]], [q[0], -0.4, q[1]], [q[0], top, q[1]], [p[0], top, p[1]], 'wall', { shard: 999, both: true })
        g.line([p[0], top, p[1]], [q[0], top, q[1]], { ...BIG, kind: dye, over: 0 })
        g.line([p[0], 0, p[1]], [p[0], top, p[1]], { ...OUT, kind: dye })
      }
    }
    // a low rail of tubes round three sides. It would not stop a bicycle
    const side = (ax, az, bx, bz) => {
      const L = Math.hypot(bx - ax, bz - az),
        n = Math.round(L / 4)
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n
        g.at(lerp(ax, bx, u), y, lerp(az, bz, u), Math.atan2(-(bz - az), bx - ax), () =>
          g.object({ kind: 'metal', hp: 3, name: 'railing', drag: 0.02, solid: { w: L / n - 0.1, d: 0.2, h: 1 } }, () => {
            const k = L / n / 2
            for (const h of [0.5, 1])
              tube(
                g,
                [
                  [-k, h, 0],
                  [k, h, 0]
                ],
                h > 0.6 ? PINK : CYAN,
                { w: 1.7 }
              )
            g.line([-k, 0, 0], [-k, 1, 0], MID)
          })
        )
      }
    }
    side(x0, z0 + 5, x0, z1)
    side(x0, z1, x1, z1)
    side(x1, z1, x1, z0 + 5)
    // bays, arrows, and a sign
    for (let i = 0; i < 9; i++) {
      const x = lerp(x0 + 2, x1 - 2, i / 8)
      g.line([x, y + 0.05, z1 - 1], [x, y + 0.05, z1 - 6.5], { ...OUT, kind: YELLOW })
    }
    for (const x of [30, 44])
      tube(
        g,
        [
          [x - 1.6, y + 0.06, 233],
          [x, y + 0.06, 235.4],
          [x + 1.6, y + 0.06, 233]
        ],
        YELLOW,
        { w: 2.6, kind: RUN }
      )
    g.at(x0 + 7, y, z1 + 1, Math.PI, () => {
      for (const x of [-4.5, 4.5]) g.line([x, 0, 0], [x, 3, 0], { ...OUT, w: 2.2 })
      g.box(0, 2.6, -0.2, 11, 4, 0.4, 'dark', { ...F, pen: OUT })
      tube(g, box(-5.2, 5.2, 2.9, 6.3, 0.06), CYAN, { closed: true })
      neon(g, 'ROOF PARKING', 0, 4.7, 0.08, 1, WHITE)
      neon(g, 'MIND THE EDGE', 0, 3.4, 0.08, 0.82, PINK, { act: BLINK })
    })
  })
}
