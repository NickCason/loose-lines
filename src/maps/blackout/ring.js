// The highway on stilts: up the spiral, once round the whole city at the height of the fourth floor, and down again.
import { GLINT, RUN, STEADY } from '../../ink/gel.js'
import { blockAt, CYAN, MINT, ORANGE, PINK, VIOLET, WHITE, YELLOW } from './look.js'
import { BIG, box, F, FINE, MID, neon, OUT, ring as circle, THIN, tube, wall } from './parts.js'
import { M } from './road.js'

export const UP = M.spiral + 11,
  DOWN = M.dive + 9
/** Is there a lower road under (or beside) this place? */
export function below(w, x, z, y, gap = 2) {
  const R = w.road
  for (let i = 0; i < R.n; i += 3) if (R.y[i] < y - 4 && Math.hypot(R.x[i] - x, R.z[i] - z) < R.w[i] / 2 + gap) return true
  return false
}
/** Where the rail is missing: [from, to, side]. One is for the roof next door. */
export const GAPS = [[M.north - 8, M.north + 9, -1]]
const open = (s, side) => GAPS.some(([a, b, k]) => k === side && s > a && s < b)

export function highway(w) {
  const g = w.s,
    r = w.r,
    R = w.road,
    seg = (s) => (s < M.rise ? 4 : 6)
  let n = 0
  for (let s = UP; s < DOWN; ) {
    const L = seg(s),
      a = R.at(s, 0, {}),
      b = R.at(Math.min(s + L, DOWN), 0, {}),
      P = (p, d, h) => {
        const e = d * (p.w / 2 + 0.55),
          dy = Math.tan(p.bank) * e
        return [p.x + Math.cos(p.yaw) * e, p.y + dy + h, p.z - Math.sin(p.yaw) * e]
      }
    g.bone(blockAt(s), () => {
      // the box the road lies on
      const foot = Math.min(1.5, Math.max(0.2, a.y + 0.05))
      for (const q of [1, -1]) {
        const F4 = [P(a, q, -foot), P(b, q, -foot), P(b, q, 0.32), P(a, q, 0.32)]
        g.quad(...(q > 0 ? F4 : [F4[1], F4[0], F4[3], F4[2]]), 'slate', { shard: 999, tone: 0.1 })
        g.line(F4[3], F4[2], { ...OUT, over: 0 })
        g.line(F4[0], F4[1], { ...MID, over: 0 })
        const U = [P(a, q * 0.55, -foot - 0.7), P(b, q * 0.55, -foot - 0.7)]
        if (a.y > 3) {
          g.quad(...(q > 0 ? [U[0], U[1], F4[1], F4[0]] : [F4[0], F4[1], U[1], U[0]]), 'slate', { shard: 999, tone: 0.3 })
          g.line(U[0], U[1], { ...MID, over: 0 })
        }
      }
      if (a.y > 3) {
        const U = (q, p) => P(p, q * 0.55, -foot - 0.7)
        g.quad(U(1, a), U(-1, a), U(-1, b), U(1, b), 'slate', { shard: 999, tone: 0.4 })
        if (n % 2 === 0) {
          const m = R.at(s + L / 2, 0, {})
          tube(g, [P(m, 0.5, -foot - 0.75), P(m, -0.5, -foot - 0.75)], n % 4 ? CYAN : PINK, { w: 2.2 })
        }
      }
    })
    // the rail: two bars, a tube of light, and it takes a lot to go through it
    for (const q of [1, -1]) {
      if (open(s + L / 2, q)) continue
      const m = R.at(s + L / 2, 0, {}),
        l = (Math.hypot(P(b, q, 0)[0] - P(a, q, 0)[0], P(b, q, 0)[2] - P(a, q, 0)[2]) + 0.1) / 2,
        dye = q > 0 ? CYAN : PINK
      g.bone(blockAt(s), () =>
        w.onRoad(s + L / 2, q * (m.w / 2 + 0.55), () =>
          g.at({ x: 0, y: 0, z: 0, pitch: -Math.atan2(P(b, q, 0)[1] - P(a, q, 0)[1], l * 2) }, () =>
            g.object({ kind: 'metal', hp: 25, name: 'crash barrier', drag: 0.12, solid: { w: 0.5, d: l * 2, h: 1.5, y: -0.4 } }, () => {
              g.quad([-q * 0.02, 0.35, q * l], [-q * 0.02, 0.35, -q * l], [-q * 0.02, 0.8, -q * l], [-q * 0.02, 0.8, q * l], 'steel', {
                shard: 3,
                both: true
              })
              for (const y of [0.35, 0.8]) g.line([0, y, -l], [0, y, l], { ...MID, over: 0 })
              tube(
                g,
                [
                  [-q * 0.05, 1.08, -l],
                  [-q * 0.05, 1.08, l]
                ],
                dye,
                { w: 1.9, kind: GLINT }
              )
              for (const z of [-l * 0.5, l * 0.5]) g.line([0, 0, z], [0, 1.08, z], THIN)
            })
          )
        )
      )
    }
    s += L
    n++
  }
  // ---- legs
  for (let s = M.spiral + 26; s < DOWN - 14; s += s < M.rise ? 13 : 25) {
    const p = R.at(s, 0, {})
    if (p.y < 2.6) continue
    const wide = p.w / 2,
      legs = s < M.rise + 8 ? [wide + 0.2, -wide - 0.2] : [0]
    g.bone(blockAt(s), () => {
      for (const d of legs) {
        const q = R.at(s, d, {}),
          top = q.y - 2.1
        if (below(w, q.x, q.z, q.y, 2.4)) continue
        g.at(q.x, 0, q.z, q.yaw, () => {
          g.object({ kind: 'stone', hp: Infinity, solid: { w: 2.2, d: 2.2, h: top }, name: 'pillar' }, () => {
            const k = d ? 0.75 : 1.1
            g.box(0, -0.3, 0, k * 2, top + 0.4, k * 2, 'slate', { shard: 999, pen: OUT })
            for (const y of [0.9, 1.3, 1.7])
              g.path(
                box(-k - 0.02, k + 0.02, y, y, 0).map(([x, h], i) => [x, h, i < 2 ? k + 0.03 : -k - 0.03]),
                { ...THIN, closed: true }
              )
            if (!d) {
              g.extrude(
                [
                  [-k, top - 2.4],
                  [k, top - 2.4],
                  [wide * 0.62, top],
                  [wide * 0.62, top + 0.5],
                  [-wide * 0.62, top + 0.5],
                  [-wide * 0.62, top]
                ],
                -k,
                k,
                'slate',
                { shard: 999, pen: OUT, tone: 0.1 }
              )
              tube(
                g,
                [
                  [0, 2.2, -k - 0.06],
                  [0, top - 2.6, -k - 0.06]
                ],
                s % 2 < 1 ? VIOLET : ORANGE,
                { w: 2 }
              )
            }
          })
        })
      }
    })
  }
  gantries(w)
  spiral(w)
}
/** Signs across the road, for people with time to read. */
function gantries(w) {
  const g = w.s,
    R = w.road,
    sign = (s, lines, dye, act = STEADY) => {
      const p = R.at(s, 0, {}),
        W = p.w / 2 + 1.7
      g.bone(blockAt(s - 18), () =>
        w.onRoad(s, 0, () =>
          g.at(0, 0, 0, Math.PI, () => {
            for (const x of [-W, W]) {
              for (const z of [-0.5, 0.5]) g.line([x, -1, z], [x, 7.6, z], { ...OUT, over: 0 })
              for (let y = 0; y < 7; y += 1.4) g.line([x, y, -0.5], [x, y + 1.4, 0.5], FINE)
            }
            for (const [y, z] of [
              [6.2, -0.5],
              [6.2, 0.5],
              [7.6, -0.5],
              [7.6, 0.5]
            ])
              g.line([-W, y, z], [W, y, z], MID)
            for (let x = -W; x < W; x += 2.2)
              g.line([x, 6.2, 0.5], [x + 1.1, 7.6, 0.5], FINE), g.line([x + 1.1, 7.6, 0.5], [x + 2.2, 6.2, 0.5], FINE)
            const n = lines.length,
              bw = (W * 1.75) / n
            lines.forEach((t, i) => {
              const x = (i - (n - 1) / 2) * (bw + 0.3)
              g.box(x, 5.2, 0.9, bw, 3, 0.25, 'dark', { ...F, pen: OUT, tone: 0.3 })
              tube(g, box(x - bw / 2 + 0.16, x + bw / 2 - 0.16, 5.36, 8.04, 1.06), dye, { closed: true, w: 1.7 })
              const L = [].concat(t),
                size = Math.min(L.length > 1 ? 0.85 : 1.25, (bw * 0.86) / Math.max(...L.map((q) => q.length * 0.76)))
              L.forEach((q, j) =>
                neon(g, q, x, 6.7 - size / 2 + (L.length > 1 ? (j ? -0.68 : 0.68) : 0), 1.08, size, j ? WHITE : dye, { act })
              )
            })
          })
        )
      )
    }
  sign(
    M.rise + 30,
    [
      ['NEXT EXIT', 'ALSO THIS WAY'],
      ['SLIPPERY', '(GOOD)']
    ],
    MINT
  )
  sign(M.ring + 78, [['CITY CENTRE', 'ALL AROUND YOU']], CYAN)
  sign(
    M.west + 26,
    [
      ['SOUP', 'STILL HOT'],
      ['MIND', 'THE FISH']
    ],
    ORANGE
  )
  sign(M.west + 118, [['KEEP LEFT', 'OR SIDEWAYS']], PINK)
  sign(M.over + 14, [['PRIZES', 'STRAIGHT DOWN']], YELLOW, RUN)
}
/** The tower the ramp winds round. Every floor of it hangs on the piece of ramp that passes it, so it fills as you climb. */
function spiral(w) {
  const g = w.s,
    [x, z] = M.spiralC,
    n = 12,
    R0 = 12.4,
    H = 7.4,
    floors = 9
  w.wall({ x, z, r: R0 + 0.5 })
  w.take(x, z, 38)
  for (let f = 0; f < floors; f++) {
    const s = M.spiral + 4 + (f / floors) * (M.rise - M.spiral - 6),
      y0 = f * H - 0.3,
      y1 = y0 + H - 0.7,
      R1 = R0 * (1 + 0.05 * Math.sin(f * 1.7)),
      P = circle(n, R1, 0.26)
    g.bone(blockAt(s), () =>
      g.at(x, 0, z, 0, () => {
        for (let i = 0; i < n; i++) {
          const a = P[i],
            b = P[(i + 1) % n]
          wall(
            g,
            [a[0], y0, a[1]],
            [b[0], y0, b[1]],
            [b[0], y1, b[1]],
            [a[0], y1, a[1]],
            f % 2 ? 5 : 3,
            [PINK, CYAN, VIOLET, MINT, ORANGE][f % 5],
            0,
            i + f * 3
          )
          g.line([a[0], y0, a[1]], [a[0], y1, a[1]], { ...MID, kind: WHITE, over: 0 })
        }
        for (const [y, k, c, q] of [
          [y1 + 0.1, 1.03, [PINK, CYAN, YELLOW][f % 3], RUN],
          [y1 + 0.55, 1.05, [PINK, CYAN, YELLOW][f % 3], STEADY]
        ])
          g.path(
            P.map(([u, v]) => [u * k, y, v * k]),
            { closed: true, color: c, kind: q, w: 2.2, rank: 0, over: 0, wob: 0.3 }
          )
      })
    )
  }
  // on top: a P as high as a house, going round, because you were
  const top = floors * H
  g.bone(blockAt(M.rise - 12), () => {
    g.at(x, top, z, 0, () => {
      g.lathe(
        [
          [R0 * 1.02, -0.8],
          [R0 * 1.02, 0],
          [3, 2.4],
          [1.2, 4]
        ],
        'wall',
        { seg: 12, rings: [1, 2], pen: OUT }
      )
    })
    const id = g.at(x, top + 4, z, 0, () =>
      g.object({ kind: 'metal', hp: Infinity, moving: true, solid: false, name: 'P', detail: 0 }, () => {
        g.line([0, 0, 0], [0, 15, 0], { ...BIG, w: 3 })
        for (const q of [0, 1])
          g.at(0, 2.4, 0, q * Math.PI, () => {
            g.box(0, 0, 0.35, 11, 11.6, 0.3, 'dark', { ...F, lines: false, tone: 0.3 })
            tube(g, box(-5.3, 5.3, 0.2, 11.4, 0.56), CYAN, { closed: true, w: 3 })
            neon(g, 'P', -0.2, 2, 0.6, 7.6, WHITE, { w: 4 })
          })
      })
    )
    w.mover(id, 'spin', { pivot: [x, top + 4, z], range: 420, always: true, p: { w: 0.42 } })
  })
}
