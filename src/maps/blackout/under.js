// Inside the long bend by the water: the yard where the power used to come from, with a lane through it. After that, the tunnel.
import { lerp, TAU } from '../../core/math.js'
import { BREATHE, OWN, RUN, STEADY } from '../../ink/gel.js'
import { blockAt, ribAt, RIB, RIBS, CYAN, MINT, ORANGE, PINK, road, VIOLET, WHITE, YELLOW } from './look.js'
import { BIG, box, F, FINE, lamp, MID, neon, OUT, THIN, tube, wire } from './parts.js'
import { END, M, MOUTH } from './road.js'

const [CX, CZ] = M.tunnelC
/** The lane through the yard: from the quay to the mouth of the tunnel. */
export const YARD = { a: [4.6, -57.6], b: [-29.5, -17.5] }

/** A thing that hums on a pole. Drive into it and its block wakes up: it throws light over the road in four gulps (session soaks the page where a trigger says so). */
export function transformer(w, s, side, gap = 1.1, { reach = 24, name = 'BACK ON' } = {}) {
  const g = w.s,
    p = w.road.at(s, side * (w.road.at(s, 0, {}).w / 2 + gap), {}),
    then = [0, 1, 2, 3].map((i) => {
      const q = w.road.at(s - 8 + i * 13, 0, {})
      return { after: 0.05 + i * 0.32, soak: reach, x: q.x, z: q.z, ...(i === 0 ? { sound: 'power' } : {}) }
    })
  // on the highway it stands on the deck, not on the land underneath
  const y = p.y > 3 ? p.y - 0.4 : w.ground(p.x, p.z)
  g.bone(blockAt(s), () =>
    g.at(p.x, y, p.z, p.yaw - (side * Math.PI) / 2, () => {
      const id = g.object({ kind: 'metal', hp: 4, name: 'transformer', drag: 0.05, score: 120, solid: { w: 0.7, d: 0.7, h: 4 } }, () => {
        g.line([0, 0, 0], [0, 6.4, 0], { ...BIG, w: 3.4, over: 0 })
        g.line([-1.1, 5.9, 0], [1.1, 5.9, 0], { ...OUT, w: 2.4 })
        g.lathe(
          [
            [0.5, 2.5],
            [0.55, 2.6],
            [0.55, 3.9],
            [0.4, 4.05],
            [0.02, 4.1]
          ],
          'steel',
          { z: 0.62, seg: 10, rings: [1, 2, 3], sides: 7, pen: MID }
        )
        for (const x of [-0.24, 0.24]) {
          g.lathe(
            [
              [0.09, 4.05],
              [0.13, 4.2],
              [0.07, 4.32],
              [0.12, 4.44],
              [0.03, 4.6]
            ],
            'white',
            { x, z: 0.62, seg: 6, rings: [1, 3], pen: THIN }
          )
          g.path(
            [
              [x, 4.6, 0.62],
              [x * 2.4, 5.2, 0.4],
              [x * 4, 5.9, 0]
            ],
            { ...MID, over: 0 }
          )
        }
        g.material('sign', () =>
          g.face(
            [
              [-0.34, 2.8, 1.2],
              [0.34, 2.8, 1.2],
              [0, 3.42, 1.2]
            ],
            'yellow',
            F
          )
        )
        g.path(
          [
            [0.08, 3.28, 1.22],
            [-0.09, 3.04, 1.22],
            [0.06, 3.06, 1.22],
            [-0.05, 2.86, 1.22]
          ],
          { ...MID, w: 1.8, over: 0 }
        )
      })
      // the bang: lines that stand up out of the ground for half a second (moves.js: spark)
      const at = g.xf([0, 3.4, 0.6]),
        up = 40,
        z = g.at(0, 3.4, 0.6, 0, () =>
          g.object({ kind: 'glass', hp: Infinity, moving: true, solid: false, name: 'spark' }, () => {
            for (let i = 0; i < 16; i++) {
              const a = g.r() * TAU,
                b = g.r() * 1.6 - 0.6,
                k = g.r.range(1.4, 4.6),
                d = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)],
                q = g.r.range(-0.4, 0.4)
              g.bone(OWN, () =>
                g.path([d.map((v) => v * 0.4), [d[0] * k * 0.5 + q, d[1] * k * 0.5 - q, d[2] * k * 0.5 + q], d.map((v) => v * k)], {
                  color: i % 3 ? YELLOW : CYAN,
                  w: 1.8,
                  rank: 0,
                  over: 0
                })
              )
            }
          })
        )
      w.mover(z, 'spark', {
        pivot: at,
        range: 160,
        p: { up },
        trigger: { x: p.x, z: p.z, y: p.y, r: 3.4, speed: 6, sound: 'relay', pop: name, score: 150, then }
      })
      return id
    })
  )
}
/** The yard: coils, fins and insulators as high as houses, a lane between them, and a fence that was never much of a fence. */
export function yard(w) {
  const g = w.s,
    r = w.r.fork('yard'),
    { a, b } = YARD,
    L = Math.hypot(b[0] - a[0], b[1] - a[1]),
    yaw = Math.atan2(b[0] - a[0], b[1] - a[1]),
    P = (t, d) => [a[0] + Math.sin(yaw) * t + Math.cos(yaw) * d, a[1] + Math.cos(yaw) * t - Math.sin(yaw) * d]
  w.take(CX - 18, CZ - 18, 22)
  w.take(CX - 8, CZ - 24, 12)
  w.take(CX - 26, CZ - 6, 10)
  const at = (t, d, turn, fn) => {
      const [x, z] = P(t, d)
      g.bone(blockAt(M.tunnel + 6 + (t / L) * 52), () => g.at(x, w.ground(x, z), z, yaw + turn, () => fn(g)))
    },
    fence = (t, a, b) => {
      for (let i = -2; i < 3; i++)
        at(t, i * 2.5, Math.PI, (g) =>
          g.object({ kind: 'metal', hp: 3, name: 'fence', drag: 0.02, solid: { w: 2.4, d: 0.2, h: 2.4 } }, () => {
            for (const x of [-1.2, 1.2]) g.line([x, 0, 0], [x, 2.6, 0], MID)
            for (const y of [0.1, 2.3]) g.line([-1.2, y, 0], [1.2, y, 0], THIN)
            for (let k = -1.2; k < 1.2; k += 0.34) {
              g.line([k, 0.1, 0], [k + 0.8, 2.3, 0], { ...FINE, rank: 2 })
              g.line([k + 0.8, 0.1, 0], [k, 2.3, 0], { ...FINE, rank: 2 })
            }
            if (i) return
            g.box(0, 0.9, 0.05, 1.9, 1.1, 0.06, 'dark', { ...F, pen: MID })
            g.text(a, 0, 1.5, 0.1, 0.3, { color: YELLOW, w: 1.8 })
            g.text(b, 0, 1.12, 0.1, 0.16, { w: 1.2 })
          })
        )
    }
  // a little way in, so that nothing of it stands on the road
  fence(6.6, 'DANGER', '230 V, USUALLY')
  fence(L - 7.5, 'PHEW', 'WELL DONE')
  // great transformers with cooling fins, left and right
  const big = (g, dye) => {
    g.object({ kind: 'metal', hp: Infinity, name: 'big transformer', solid: { w: 6.4, d: 4.2, h: 6 } }, () => {
      g.ink({ kind: dye }, () => {
        g.box(0, 0, 0, 4.4, 5.6, 3, 'slate', { shard: 999, pen: OUT })
        for (const s of [-1, 1])
          for (let i = 0; i < 6; i++) {
            const z = -1.6 + i * 0.64,
              x = s * 2.2
            g.quad([x, 0.6, z], [x + s * 1, 0.6, z], [x + s * 1, 4.9, z], [x, 4.9, z], 'slate', { ...F, both: true })
            g.path(
              [
                [x, 0.6, z],
                [x + s, 0.6, z],
                [x + s, 4.9, z],
                [x, 4.9, z]
              ],
              { ...MID, over: 0 }
            )
          }
        for (const x of [-1.3, 0, 1.3]) {
          const prof = []
          for (let k = 0; k <= 8; k++) prof.push([k % 2 ? 0.5 - k * 0.02 : 0.26, 5.6 + k * 0.42])
          g.lathe(prof, 'white', { x, seg: 9, rings: [1, 3, 5, 7], sides: 0, pen: { ...MID, over: 0 } })
          g.material('lamp', () => g.blob(x, 9.3, 0, 0.36, 0.36, 0.36, 'ice', { seg: 6, rough: 0 }))
        }
        tube(g, box(-1.7, 1.7, 1.2, 3.4, 1.55), dye, { closed: true })
      })
    })
  }
  const coil = (g, dye, h) => {
    g.object({ kind: 'metal', hp: 13, name: 'coil', drag: 0.18, score: 90, solid: { w: 2.6, d: 2.6, h: 4 } }, () => {
      g.lathe(
        [
          [1.5, 0],
          [1.5, 0.5],
          [0.9, 0.6],
          [0.75, h],
          [0.2, h + 0.1]
        ],
        'brick',
        { seg: 10, rings: [0, 1], sides: 0, pen: OUT }
      )
      g.path(
        Array.from({ length: 61 }, (_, i) => {
          const u = i / 60,
            q = u * TAU * 10
          return [Math.sin(q) * lerp(0.98, 0.8, u), lerp(0.7, h - 0.1, u), Math.cos(q) * lerp(0.98, 0.8, u)]
        }),
        { color: dye, w: 1.8, rank: 0, over: 0, kind: BREATHE }
      )
      g.material('lamp', () => {
        g.lathe(
          [
            [0.5, h + 0.2],
            [1.5, h + 0.6],
            [1.7, h + 1.1],
            [1.3, h + 1.6],
            [0.3, h + 1.8]
          ],
          'ice',
          { seg: 12, lines: false }
        )
      })
      g.circle([0, h + 1.1, 0], 1.72, { seg: 12, ...OUT, over: 0 })
    })
  }
  at(9, 9.6, -Math.PI / 2, (g) => big(g, CYAN))
  at(20, 10, -Math.PI / 2, (g) => big(g, VIOLET))
  at(31, 9.8, -Math.PI / 2, (g) => big(g, PINK))
  at(14, -7.6, 0, (g) => coil(g, ORANGE, 5.4))
  at(24, -8.6, 0, (g) => coil(g, PINK, 6.6))
  at(34, -8, 0, (g) => coil(g, YELLOW, 5))
  at(43, 8, 0, (g) => coil(g, MINT, 5.8))
  // lightning that lives between the coils (moves.js: bolt)
  for (const [t0, d0, y0, t1, d1, y1, i] of [
    [14, -7.6, 6.6, 24, -8.6, 7.8, 0],
    [24, -8.6, 7.8, 34, -8, 6.2, 1],
    [20, 10, 9.4, 24, -8.6, 7.8, 2],
    [34, -8, 6.2, 43, 8, 7, 3]
  ]) {
    const [x0, z0] = P(t0, d0),
      [x1, z1] = P(t1, d1),
      m = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]
    const id = g.bone(blockAt(M.tunnel + 30), () =>
      g.at(m[0], m[1], m[2], 0, () =>
        g.object({ kind: 'glass', hp: Infinity, moving: true, solid: false, name: 'bolt' }, () => {
          for (let k = 0; k < 2; k++)
            g.path(
              Array.from({ length: 11 }, (_, j) => {
                const u = j / 10,
                  e = j > 0 && j < 10 ? 0.9 : 0
                return [
                  lerp(x0, x1, u) - m[0] + r.range(-e, e),
                  lerp(y0, y1, u) - m[1] + r.range(-e, e),
                  lerp(z0, z1, u) - m[2] + r.range(-e, e)
                ]
              }),
              { color: k ? CYAN : WHITE, w: 2, rank: 0, over: 0 }
            )
        })
      )
    )
    w.mover(id, 'bolt', { pivot: m, range: 130, p: { i }, beat: i % 2 ? null : { every: 3.1 + i * 0.6, at: i, sound: 'zap', r: 26 } })
  }
  for (let i = 0; i < 4; i++) {
    const t = 6 + i * 12,
      [x, z] = P(t, 11),
      [x1, z1] = P(t, -10)
    g.bone(blockAt(M.tunnel + 10 + i * 12), () => {
      for (const y of [11, 11.8]) wire(g, [x, y, z], [x1, y, z1], 1.1, { w: 1.1 })
    })
  }
  transformer(w, M.tunnel - 6, 1, 1.4, { name: 'THREE PHASES' })
}
const south = road.at(MOUTH, 0, {}),
  north = road.at(END, 0, {})
/** Is p under the roof of the tunnel? */
export const indoors = (p) => p.z > south.z && p.z < north.z && Math.abs(p.x - (south.x + north.x) / 2) < 14 && p.y < south.y + 8
/** The tunnel: ribs of light, one after the other, and jokes on the walls. */
export function tunnel(w) {
  const g = w.s,
    r = w.r.fork('tunnel'),
    R = w.road,
    H = 6.6,
    arch = (s, k = 1) => {
      // from the left foot over the top to the right foot, in world metres
      const p = R.at(s, 0, {}),
        W = p.w / 2 + 1.5,
        O = []
      for (let i = 0; i <= 10; i++) {
        const a = (i / 10) * Math.PI,
          c = Math.cos(a),
          d = Math.sign(c) * Math.abs(c) ** 0.55 * W * k,
          y = Math.sin(a) ** 0.62 * H * k
        O.push([p.x + Math.cos(p.yaw) * d, p.y + y - 0.05, p.z - Math.sin(p.yaw) * d])
      }
      return O
    }
  const step = RIB,
    DYE = [PINK, CYAN, VIOLET, MINT, ORANGE, YELLOW]
  let i = 0
  for (let s = MOUTH; i < RIBS; s += step, i++) {
    const A = arch(s),
      B = arch(Math.min(END, s + step))
    const bone = ribAt(i)
    g.bone(bone, () => {
      for (let k = 0; k < 10; k++) g.quad(A[k], A[k + 1], B[k + 1], B[k], k % 2 ? 'wall' : 'slate', { shard: 999, both: true, tone: 0.1 })
      for (const k of [1, 9]) g.line(A[k], B[k], { ...MID, over: 0 })
      for (const k of [3, 5, 7]) g.line(A[k], B[k], { ...THIN, over: 0 })
      const d = DYE[i % 6],
        q = arch(s + 1, 0.985),
        q2 = arch(s + 1.5, 0.985)
      g.path(q, { color: d, w: 3, rank: 0, over: 0, wob: 0.3 })
      g.path(q2, { color: d, w: 1.8, rank: 0, over: 0, wob: 0.3 })
      // tiles, a few
      for (let k = 0; k < 9; k++) {
        const u = r(),
          v = r.pick([0.4, 0.8, 1.2, 1.6]),
          side = r.sign()
        w.onRoad(s + u * step, side * (R.at(s, 0, {}).w / 2 + 1.36), () =>
          g.path(
            [
              [0, v, 0],
              [0, v, 0.7],
              [0, v + 0.4, 0.7]
            ],
            FINE
          )
        )
      }
    })
    for (const side of [1, -1]) {
      const p = R.at(s + step / 2, side * (R.at(s, 0, {}).w / 2 + 2.1), {})
      w.wall({ x: p.x, z: p.z, w: 1.2, d: step + 0.5, yaw: p.yaw, y0: p.y - 2, y1: p.y + 5 })
    }
  }
  /** A wall across the road with a hole in it, X wide to either side. */
  const front = (s, top, X) => {
      const p = R.at(s, 0, {}),
        O = arch(s),
        out = (q, y) => [p.x + Math.cos(p.yaw) * q, y, p.z - Math.sin(p.yaw) * q]
      for (let k = 0; k < 10; k++) {
        const a = O[k],
          b = O[k + 1],
          a1 = k === 0 ? out(X, a[1] - 0.4) : [a[0], top, a[2]],
          b1 = k === 9 ? out(-X, b[1] - 0.4) : [b[0], top, b[2]]
        g.face(
          k === 0 ? [a, b, [b[0], top, b[2]], out(X, top), a1] : k === 9 ? [a, b, b1, out(-X, top), [a[0], top, a[2]]] : [a, b, b1, a1],
          'wall',
          { shard: 999, both: true }
        )
      }
      g.path(O, { ...BIG, w: 3, over: 0 })
      g.path([out(X, O[0][1]), out(X, top), out(-X, top), out(-X, O[0][1])], { ...BIG, over: 0.2 })
    },
    rings = (s, dye, ks) => {
      for (const k of ks) g.path(arch(s, k), { color: dye, w: 2.4, rank: 0, over: 0, kind: k === ks[0] ? STEADY : RUN })
    },
    /** For whoever drives towards it. */
    words = (s, y, size, t, u, dye) =>
      w.onRoad(s, 0, () =>
        g.at(0, 0, 0, Math.PI, () => {
          neon(g, t, 0, y, 0, size, WHITE)
          neon(g, u, 0, y - size * 0.9, 0, size * 0.55, dye)
        })
      )
  // ---- the way in
  g.bone(blockAt(MOUTH - 20), () => {
    const top = R.at(MOUTH, 0, {}).y + H
    front(MOUTH, top + 5.6, R.at(MOUTH, 0, {}).w / 2 + 6.1)
    rings(MOUTH - 0.2, ORANGE, [1.03, 1.09])
    words(MOUTH - 0.25, H + 2.6, 1.75, 'TUNNEL', 'MIND YOUR HEADLIGHTS', ORANGE)
  })
  // ---- the way out: a bare vault, because the ramp of the spiral goes over it
  const BARE = MOUTH + 72
  g.bone(blockAt(END - 6), () => {
    const A = arch(END),
      B = arch(END, 1.055)
    for (let k = 0; k < 10; k++) g.quad(A[k], A[k + 1], B[k + 1], B[k], 'slate', { shard: 999, both: true })
    g.path(B, { ...BIG, over: 0 })
    rings(END + 0.1, CYAN, [1.02, 1.045])
    words(END - 1.5, 4.7, 1.1, 'GOODBYE', 'IT WAS DARK', CYAN)
  })
  // ---- a house on top of it, up to there
  g.bone(blockAt(BARE - 12), () => front(BARE, 9.2, 13))
  for (let s = MOUTH; s < END - 1; s += 12) {
    const p = R.at(s, 0, {}),
      q = R.at(s + 12, 0, {}),
      e = (p, d, y) => [p.x + Math.cos(p.yaw) * d, y, p.z - Math.sin(p.yaw) * d],
      y = 9.2,
      m = R.at(s + 6, 0, {})
    w.take(m.x, m.z, 13)
    if (s > BARE - 6) continue
    g.bone(blockAt(s), () => {
      g.quad(e(p, 13, y), e(p, -13, y), e(q, -13, y), e(q, 13, y), 'wall', { shard: 999, tone: 0.2 })
      for (const d of [13, -13]) {
        const Q = [e(p, d, -0.5), e(q, d, -0.5), e(q, d, y), e(p, d, y)]
        g.quad(...(d > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]]), 'wall', { shard: 999, both: true })
        g.line(Q[2], Q[3], OUT)
        g.line(Q[0], Q[3], MID)
      }
      g.at(...e(p, r.range(-7, 7), y), p.yaw, () => {
        g.box(0, 0, 2, 2.6, 1.6, 2.6, 'slate', { ...F, pen: MID })
        g.circle([0, 1.64, 2], 0.95, { seg: 10, ...THIN })
      })
    })
  }
  // things to read at speed
  const say = (s, side, lines, dye) => {
    w.onRoad(s, side * (R.at(s, 0, {}).w / 2 + 1.3), () =>
      g.at(0, 0, 0, side > 0 ? -Math.PI / 2 : Math.PI / 2, () =>
        lines.forEach((t, i) => neon(g, t, 0, 2.7 - i * 1.05, 0, i ? 0.7 : 0.85, i ? WHITE : dye))
      )
    )
  }
  say(MOUTH + 22, -1, ['ECHO', 'ECHO'], MINT)
  say(MOUTH + 47, 1, ['NOT A SHORTCUT', 'JUST A TUNNEL'], PINK)
  say(MOUTH + 70, -1, ['ALMOST', 'ALMOST'], YELLOW)
}
