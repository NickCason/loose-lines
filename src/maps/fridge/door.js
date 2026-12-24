// What the picture hangs on. None of this is drawn: it is the kitchen.
import { LEAF } from './land.js'
import { LEAD, loop, pipe, PLASTIC, RED, star, wax, write } from './hand.js'
import { layout } from '../../kit/letters.js'
export const NOTE = 12 // real paper: mat, thin
const [X0, Z0, X1, Z1] = LEAF,
  real = { kind: 'metal', hp: Infinity, name: 'clonk', shard: 9 }

/** A plastic letter off the alphabet set, lying on the door, its foot toward -z so it reads from above. In pieces, so that each throws its own shadow. */
function letter(w, ch, x, z, size, color, turn = 0) {
  const g = w.s,
    q = layout(ch, { slant: 0 }),
    R = size * 0.115
  g.at({ x, y: -0.4, z, yaw: turn }, () => {
    for (const s of q.strokes) {
      const P = s.map(([a, b]) => [-(a - q.width / 2) * size, (b - 0.5) * size])
      for (let i = 1; i < P.length; i++) {
        const [a, b] = [P[i - 1], P[i]],
          dx = b[0] - a[0],
          dz = b[1] - a[1],
          l = Math.hypot(dx, dz)
        if (l < 0.2) continue
        const n = 1
        g.at((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, Math.atan2(dx, dz), () =>
          g.object({ ...real, detail: 0, solid: { w: R * 2, d: l, h: 5 } }, () =>
            g.material(PLASTIC, () => {
              pipe(
                g,
                Array.from({ length: n + 1 }, (_, k) => [0, R * 0.8, (k / n - 0.5) * l]),
                R,
                color,
                { seg: 8, cap: false }
              )
              for (const e of i === 1 ? [-1, 1] : [1]) g.blob(0, R * 0.8, (e * l) / 2, R, R, R, color, { seg: 8, rough: 0 })
            })
          )
        )
      }
    }
  })
}
/** A round magnet. */
const knob = (w, x, z, r, h, color, fn) =>
  w.s.at(x, w.ground(x, z) - 0.3, z, 0, () =>
    w.s.object({ ...real, solid: 'round' }, () =>
      w.s.material(PLASTIC, () => {
        w.s.lathe(
          [
            [r, 0],
            [r, h * 0.5],
            [r * 0.9, h * 0.84],
            [r * 0.6, h],
            [0, h * 1.04]
          ],
          color,
          { seg: 20, lines: false }
        )
        fn?.(w.s)
      })
    )
  )

/** Paper hanging from the top edge of the door, its foot coming away from it, toward us. fn writes on it, in metres from its lower left... middle; what is written bends as it does. */
function hung(w, x, W, L, color, turn, fn, z = Z1 + 7) {
  const g = w.s,
    A = 0.96,
    S = Math.sin(A),
    C = Math.cos(A),
    f = (u, v, up = 0) => {
      const k = (1 - v) ** 3,
        a = v * L
      return [(u - 0.5) * W, 1.5 + a * S + Math.sin(u * 3.14) * 1.2 + k * 3 + up * C, -a * C + k * 5 + up * S]
    }
  g.at({ x, y: 0, z, yaw: Math.PI + turn }, () => {
    g.object({ ...real, name: 'flap', solid: { w: W, d: 4, z: 0, h: 14 } }, () =>
      g.material(NOTE, () => g.sheet(f, 8, 12, color, { both: true, lu: [], lv: [] }))
    )
    g.object({ ...real, solid: false }, () =>
      g.wonk(
        ([X, Y, Z]) => f(X / W + 0.5, Y / L, 0.25 + Z),
        () => fn(g, W, L)
      )
    )
  })
}
const pen = (g, t, x, y, s, o = {}) =>
  write(g, t, x, y, 0, s, { crayons: LEAD, right: true, wob: 0.35, w: 3.4, rank: 0, align: 'l', space: 0.1, ...o })

export function door(w) {
  const g = w.s
  // held up by these
  knob(w, X1 - 11, Z1 - 10, 9, 6, 0xe8412f)
  knob(w, X0 + 12, Z1 - 11, 9, 6, 0xffc52e)
  knob(w, X1 - 12, Z0 + 12, 9, 6, 0x3b7fdc)
  // a gold star, for effort
  g.at(-150, w.ground(-150, -170) + 0.1, -170, 0.3, () =>
    g.object({ ...real, moving: true, solid: false }, () =>
      g.material(PLASTIC, () => {
        const P = star(17, 0.44)
        for (let i = 0; i < P.length; i++) {
          const a = P[i],
            b = P[(i + 1) % P.length]
          g.face(
            [
              [b[0], 0.1, b[1]],
              [a[0], 0.1, a[1]],
              [0, 1.6, 0]
            ].reverse(),
            0xf2b92c,
            { shard: 40 }
          )
        }
      })
    )
  )
  // a ladybird: red, seven spots, two of them eyes
  g.at(24, w.ground(24, Z0 + 4) - 0.4, Z0 + 3, 0.5, () =>
    g.object({ ...real, solid: 'round', name: 'ladybird' }, () =>
      g.material(PLASTIC, () => {
        g.blob(0, 0, 0, 13, 11, 14.5, 0xdf2f25, { rough: 0, seg: 22, flat: true })
        g.blob(0, 1.4, 13, 7, 6, 5, 0x26232c, { rough: 0, seg: 14, flat: true })
        for (const [a, b] of [
          [-0.75, 0.5],
          [0.75, 0.5],
          [-0.95, -0.35],
          [0.95, -0.35],
          [-0.35, -0.75],
          [0.35, -0.75],
          [0, 0.1]
        ]) {
          const y = Math.sqrt(Math.max(0, 1 - (a * 0.72) ** 2 - (b * 0.8) ** 2))
          g.blob(a * 9.4, y * 11 - 0.5, b * 11.6, 2.4, 1.2, 2.6, 0x26232c, { rough: 0, seg: 9 })
        }
        pipe(
          g,
          [
            [0, 11.2, 12],
            [0, 11.3, 0],
            [0, 7, -12]
          ],
          0.35,
          0x26232c,
          { seg: 5 }
        )
        for (const q of [-1, 1]) {
          g.blob(q * 3, 5, 16.4, 1.5, 1.7, 1.1, 0xffffff, { rough: 0, seg: 9 })
          pipe(
            g,
            [
              [q * 2.5, 6, 15],
              [q * 4.4, 11, 17],
              [q * 5.4, 11.8, 18.6]
            ],
            0.4,
            0x26232c,
            { seg: 6 }
          )
        }
      })
    )
  )
  for (const [ch, x, z, s, c, t] of [
    ['A', 218, 96, 27, 0x36a852, 0.1],
    ['B', 221, 30, 26, 0xf2a516, -0.14],
    ['3', 219, -60, 27, 0xe0493a, 0.2],
    ['S', 226, -140, 25, 0x7b4fc4, -0.1],
    ['R', -217, 84, 27, 0x2f7ad6, -0.12],
    ['E', -219, 10, 26, 0xe0493a, 0.1],
    ['K', -216, -70, 27, 0xf2a516, 0.22],
    ['?', -222, -146, 26, 0x36a852, -0.2],
    ['Q', -110, -222, 25, 0x7b4fc4, 0.15],
    ['5', -40, -226, 26, 0x2f7ad6, -0.1],
    ['M', 86, -223, 26, 0x36a852, 0.12],
    ['O', 150, -226, 25, 0xe0493a, 0]
  ])
    letter(w, ch, x, z, s, c, t)
  // ---- the shopping list
  hung(w, 126, 66, 104, 0xfffdf4, -0.3, (g, W, L) => {
    const T = [
      'SHOPPING',
      '- MILK',
      '- EGGS',
      '- BREAD',
      '- COFFEE',
      '- MORE COFFEE',
      '- CANDLES',
      '- CRAYONS, WASHABLE',
      '- PAINT FOR THE WALL'
    ]
    T.forEach((t, i) => {
      const y = L - 14 - i * 9,
        s = i ? 4.3 : 6.4
      pen(g, t, -W / 2 + 5, y, s, { w: i ? 3.6 : 4.6 })
      if (i && i < 4)
        g.path(
          [0, 0.25, 0.5, 0.75, 1].map((k) => [-W / 2 + 4 + k * (t.length * s * 0.66 + 4), y + s * (0.46 + k * 0.12), 0.1]),
          { kind: LEAD, w: 3.4, rank: 0 }
        )
    })
    wax(g, RED, () => write(g, 'ISE CREEM', 1, 3.5, 0.1, 8.4, { crayons: RED, w: 5, rank: 0 }))
  })
  // ---- the menu. They deliver
  hung(w, -136, 58, 92, 0xf7d64a, -0.52, (g, W, L) => {
    const q = { align: 'c' }
    g.material(NOTE, () =>
      g.quad([-W / 2 + 0.4, L - 24, 0.05], [W / 2 - 0.4, L - 24, 0.05], [W / 2 - 0.4, L - 1, 0.05], [-W / 2 + 0.4, L - 1, 0.05], 0xd8392b, {
        shard: 7
      })
    )
    write(g, 'GOLDEN SPOON', 0, L - 15.5, 0.3, 4.9, { crayons: LEAD, right: true, wob: 0, w: 6, rank: 0 })
    ;[
      ['1', 'NOODLES'],
      ['7', 'NOODLES, HOT'],
      ['14', 'NOODLES FOR FOUR'],
      ['22', 'EVERYTHING'],
      ['23', 'EVERYTHING, WITH RICE']
    ].forEach(([a, b], i) => {
      const y = L - 35 - i * 8.4
      write(g, a, -W / 2 + 5.4, y, 0.2, 3.4, { crayons: LEAD, right: true, wob: 0, w: 4, rank: 0 })
      write(g, b, -W / 2 + 10.4, y, 0.2, 2.75, { crayons: LEAD, right: true, wob: 0, w: 4, align: 'l', rank: 0 })
    })
    loop(g, -2, L - 50.2, 0.3, 25, 5, { kind: LEAD, w: 4, rank: 0 })
    pen(g, 'THIS ONE', 7, L - 60, 2.9)
    write(g, 'OPEN LATE. WE KNOW.', 0, 7, 0.2, 2.8, { crayons: LEAD, right: true, wob: 0, w: 4, rank: 0, ...q })
  })
  // ---- a photograph, with its back to us
  hung(
    w,
    -8,
    70,
    50,
    0xf4f1ea,
    0.07,
    (g, W, L) => {
      pen(g, 'KEEP THIS ONE', -W / 2 + 12, L * 0.46, 5.4, { w: 4.4 })
    },
    Z1 + 14
  )
}
export { knob, letter }
