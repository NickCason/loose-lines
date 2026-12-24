// The outer margin of the right-hand page: knights who joust with snails and lose, hares who hunt, and the wheel on which kings go round.
import { TAU } from '../../core/math.js'
import { cloth, GOLD, pipe, ribbon, turnery } from './parts.js'
import { posed, rider, runner, snail, steed, SIT } from './beasts.js'
import { at, axes, troupe } from './place.js'

const pen = { w: 2, rank: 0, over: 0 }
/** A joust seen from the side, every T seconds: he comes from the left, it has all the time in the world. */
export function joust(w, u, v, tu, tv, { k = 1.35, T = 9, ph = 0, shell = 'red', coat = ['blue', 'white'], L = 13 } = {}) {
  const g = w.s
  at(w, u, v, tu, tv, () => {
    const A = axes(g),
      d = A.x,
      n = [A.z[0], 0, A.z[1]],
      p = { d, n, T, ph, L, k }
    // the barrier they ride along
    g.object({ kind: 'wood', hp: 4, drag: 0.03, name: 'SAEPES', solid: { w: 2 * L - 6, d: 0.6, h: 1.4 } }, () => {
      const m = 11
      for (let i = 0; i < m; i++)
        g.quad(
          [-L + 3 + ((2 * L - 6) * i) / m, 0, 1.5],
          [-L + 3 + ((2 * L - 6) * (i + 1)) / m, 0, 1.5],
          [-L + 3 + ((2 * L - 6) * (i + 1)) / m, 1.35, 1.5],
          [-L + 3 + ((2 * L - 6) * i) / m, 1.35, 1.5],
          i % 2 ? coat[0] : 'white',
          { shard: 99, both: true }
        )
      g.path(
        [
          [-L + 3, 1.35, 1.5],
          [L - 3, 1.35, 1.5]
        ],
        pen
      )
      for (let i = 0; i <= m; i += 2)
        g.line([-L + 3 + ((2 * L - 6) * i) / m, 0, 1.52], [-L + 3 + ((2 * L - 6) * i) / m, 1.75, 1.52], { w: 2.4, rank: 0, over: 0 })
    })
    g.at(-L + 1, 0, 0, 0, () => {
      const H = troupe(w, 'EQUUS')
      steed(g, H.part, k, { a: coat[0], b: coat[1] })
      H.move('charger', { p, range: 190, hit: { r: 1.5 * k, h: 2.6 * k, hp: 5, kind: 'cloth' } })
    })
    g.at(-L + 1, 0, 0, 0, () => {
      const R = troupe(w, 'MILES', { hp: 1e9 })
      rider(g, R.part, k, { lance: coat[0] === 'red' ? 'blue' : 'red' })
      const c = g.xf([0, 2.2 * k, 0])
      R.move('unhorsed', { p, range: 190, pivot: c })
    })
    g.at(L - 2.5, 0, 0, Math.PI, () => {
      const S = troupe(w, 'COCHLEA')
      snail(g, S.part, k * 0.95, { shell, mood: 'cross' })
      S.move('victor', { p, range: 190, hit: { r: 1.6 * k, h: 2.6 * k, hp: 5, kind: 'cloth' } })
    })
  })
}
/** He has thought about it, and would like to give up. */
export function surrender(w, u, v, tu, tv, { k = 1.5 } = {}) {
  const g = w.s
  at(w, u, v, tu, tv, () => {
    const S = troupe(w, 'COCHLEA')
    g.at(3.6, 0, 0, Math.PI, () => {
      snail(g, S.part, k, { shell: 'blue', band2: 'white' })
    })
    S.move('ponder', { p: { d: axes(g).x }, range: 150, pivot: g.xf([3.6, 0, 0]), hit: { r: 1.7 * k, h: 2.6 * k, hp: 5, kind: 'cloth' } })
    g.at({ x: -3.4, y: -0.5, z: 0, yaw: Math.PI / 2, scale: 2.3 }, () =>
      g.object({ kind: 'paper', hp: 2, name: 'MILES VICTUS', solid: { w: 0.7, d: 0.7 }, detail: 0 }, () =>
        posed(g, 'miles', {
          6: [0.15, 0],
          7: [1.55, 0],
          8: [-1.5, 0],
          9: [1.5, 0],
          2: [-1.3, -0.3],
          3: [-0.4, 0],
          4: [-1.3, 0.3],
          5: [-0.4, 0]
        })
      )
    )
    g.at(-1.6, 6.6, 0, 0, () => ribbon(g, 'dedo me', { size: 1.15 }))
  })
}
/** The chase goes the wrong way round: hares with horns after a hound and his master, over the road and away, high enough to drive under. */
export function hunt(w, s, dir = 1) {
  const g = w.s,
    p = w.road.at(s, 0, {}),
    W = p.w / 2 + 13,
    fire = { x: w.road.at(s - 42, 0, {}).x, z: w.road.at(s - 42, 0, {}).z, r: 12, speed: 8, again: 11, sound: 'trumpet', pop: 'LEPORES' }
  w.onRoad(
    s,
    -dir * W,
    () => {
      const A = axes(g),
        d = [A.x[0], A.x[1]],
        n = [A.z[0], 0, A.z[1]]
      const go = (i, z, fn) =>
        g.at(-2.5 - i * 3.6, w.ground(p.x, p.z) - p.y, z, 0, () => {
          const T = troupe(w, 'LEPUS VENATOR')
          fn(T.part)
          T.move('leap', {
            p: { d, n, W: 2 * W + 6 + i * 3.6, i, up: 8.5 },
            trigger: { ...fire, ...(i ? { sound: null, pop: null } : {}) },
            range: 170
          })
        })
      go(0, 0, (q) => runner(g, q, 1.9, { kind: 'hound', fur: 'grey' }))
      go(1, 1.5, (q) =>
        q(() =>
          g.at({ x: 0, y: 0, z: 0, yaw: Math.PI / 2, scale: 2 }, () =>
            posed(g, 'rusticus', { 6: [-0.9, 0], 7: [0.6, 0], 8: [0.8, 0], 9: [0.9, 0], 2: [-2.5, 0.3], 4: [-2.5, -0.3] })
          )
        )
      )
      for (const i of [2.1, 3, 3.9]) go(i, i * 1.2 - 4, (q) => runner(g, q, 1.7, { fur: i === 3 ? 'white' : 'fur' }))
    },
    { yaw: Math.PI + (dir > 0 ? 0 : 0) }
  )
}

/** Regnabo, regno, regnavi, sum sine regno: I shall reign, I reign, I have reigned, I am without a kingdom. It turns. */
export function fortune(w, u, v, tu, tv) {
  const g = w.s
  at(w, u, v, tu, tv, () => {
    const R = 11,
      cy = 16.2,
      A = axes(g),
      n = [A.z[0], 0, A.z[1]],
      pivot = g.xf([0, cy, 0]),
      M0 = { moving: true, solid: false, hp: 1e9, detail: 0, name: 'ROTA' },
      ids = []
    // the stand
    g.object({ kind: 'wood', hp: Infinity, name: 'ROTA FORTUNAE', solid: { w: 15, d: 3.4, h: 3 }, detail: 0 }, () => {
      for (const z of [-1.7, 1.7])
        for (const q of [-1, 1]) {
          pipe(
            g,
            [
              [q * 7.4, 0, z],
              [0, cy, z * 0.8]
            ],
            [0.55, 0.4],
            'murrey',
            { seg: 6 }
          )
          g.path(
            [
              [q * 7.4, 0, z],
              [0, cy, z * 0.8]
            ],
            { w: 1.8, rank: 0, over: 0 }
          )
        }
      g.box(0, 0, 0, 16.6, 1.3, 4.4, 'stone', { shard: 99, pen })
      g.material(GOLD, () => g.quad([-8, 0.4, 2.25], [8, 0.4, 2.25], [8, 0.95, 2.25], [-8, 0.95, 2.25], 'white', { shard: 99 }))
    })
    // rim, spokes, hub
    ids.push(
      g.object({ kind: 'metal', ...M0 }, () => {
        const m = 40,
          circle = (r) => Array.from({ length: m + 1 }, (_, i) => [Math.cos((i / m) * TAU) * r, cy + Math.sin((i / m) * TAU) * r, 0])
        g.material(GOLD, () => {
          pipe(g, circle(R), 0.55, 'white', { seg: 6, parts: 4 })
          pipe(g, circle(R - 2.3), 0.28, 'white', { seg: 5, parts: 4 })
        })
        for (let i = 0; i < m; i++) {
          const a = (i / m) * TAU,
            b = ((i + 1) / m) * TAU,
            q = (r, t) => [Math.cos(t) * r, cy + Math.sin(t) * r, 0]
          g.quad(q(R - 2.3, a), q(R, a), q(R, b), q(R - 2.3, b), i % 2 ? 'blue' : 'red', { shard: 99, both: true })
        }
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU + 0.39
          pipe(
            g,
            [
              [Math.cos(a) * 1.2, cy + Math.sin(a) * 1.2, 0],
              [Math.cos(a) * (R - 2.4), cy + Math.sin(a) * (R - 2.4), 0]
            ],
            [0.36, 0.24],
            i % 2 ? 'white' : 'rose',
            { seg: 6 }
          )
          g.line([Math.cos(a) * 1.2, cy + Math.sin(a) * 1.2, 0], [Math.cos(a) * (R - 2.4), cy + Math.sin(a) * (R - 2.4), 0], {
            w: 1.8,
            rank: 0,
            over: 0
          })
        }
        g.material(GOLD, () =>
          g.at({ x: 0, y: cy, z: 0, pitch: Math.PI / 2 }, () =>
            turnery(
              g,
              [
                [0, -1.3],
                [1.6, -1],
                [1.7, 0],
                [1.6, 1],
                [0, 1.3]
              ],
              'white',
              { seg: 12 }
            )
          )
        )
        for (const r of [R + 0.5, R - 2.6])
          for (const z of [0.3, -0.3])
            g.path(
              circle(r).map(([x, y]) => [x, y, z]),
              { w: 1.8, rank: 0, over: 0 }
            )
      })
    )
    // four kings, sitting on the rim, feet toward the hub
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU
      ids.push(
        g.object({ kind: 'paper', ...M0, name: 'REX' }, () =>
          g.at({ x: Math.cos(a) * (R + 0.5), y: cy + Math.sin(a) * (R + 0.5), z: 0.5, roll: a - Math.PI / 2 }, () =>
            g.at({ y: -2.7, scale: 3.1 }, () =>
              posed(g, i === 3 ? 'rusticus' : 'rex', { ...SIT, 2: [-2.6, i % 2 ? 0.4 : 0.9], 4: [-2.6, i % 2 ? -0.9 : -0.4] })
            )
          )
        )
      )
    }
    w.mover(ids, 'wheel', {
      pivot,
      p: { n, v: -0.42 },
      trigger: {
        x: g.xf([0, 0, 24])[0],
        z: g.xf([0, 0, 24])[2],
        r: 26,
        slide: true,
        speed: 8,
        again: 8,
        sound: 'creak',
        pop: 'FORTUNA ROTAT'
      },
      range: 260
    })
    // what each of them says when he gets there
    for (const [t, x, y] of [
      ['regnabo', -R - 6.6, cy + 1],
      ['regno', 0, cy + R + 6.4],
      ['regnavi', R + 6.6, cy + 1]
    ])
      g.at(x, y, 1.2, 0, () => ribbon(g, t, { size: 1.35, hp: 1e9 }))
    g.at(0, 3.0, 3.4, 0, () => ribbon(g, 'sum sine regno', { size: 1.25, wave: 0.2, hp: 1e9 }))
    // Fortune herself turns the crank, and does not look
    g.at({ x: -11.4, y: 0, z: 1.5, yaw: 1.0, scale: 5.2 }, () =>
      g.object({ kind: 'paper', hp: Infinity, name: 'FORTUNA', solid: { w: 0.8, d: 0.8 }, detail: 0 }, () => {
        posed(g, 'domina', { 2: [-1.5, 0.2], 3: [-0.3, 0], 4: [-1.2, -0.2], 5: [-0.6, 0] })
        cloth(g, (a, b) => [Math.sin(-1.4 + a * 2.8) * 0.137, 1.63 + b * 0.07, 0.01 + Math.cos(-1.4 + a * 2.8) * 0.134], 6, 1, 'white', {
          both: true,
          pen: { w: 1.4, rank: 1 },
          lv: [0, 1]
        })
      })
    )
  })
}
