// What the compasses leave on the sheet: every arc they swing, the holes the needle makes, and the centre lines of their legs wherever they have stood, as one draws the positions of anything that moves.
import { TAU } from '../../core/math.js'
import { about, ease, GONE, spun } from '../porto/turn.js'
import { bones, stance } from './compasses.js'
import { quayX } from './land.js'
import { dim, note, onFloor, YELLOW } from './marks.js'
import { step2 } from './moves.js'
import { add, dash, F, hoop, MID, OUT, polar, txt } from './parts.js'
import { CLOSED, HOLES, LINE, ORDER, play, PUT, REST, SCENES, swing, THIGH, TOWER } from './walk.js'

/** Seconds since moment `after` of cue k, or -1. */
export const since = (t, M, k, after) => {
  const c = M.cues[k]
  return c?.at >= 0 && t - c.at >= after ? t - c.at - after : -1
}
/** Has a chain been cashed in since they woke? Then the lead has been in the colour, and everything they draw with it is yellow instead of white. */
export const inked = (M) => M.cues.wake?.at >= 0 && M.cues.flood?.at >= M.cues.wake.at
/** What the lead draws is there twice, once in each colour (p.ink: 0 white, 1 yellow). Not this one now? */
const other = (p, M) => p.ink !== undefined && !!p.ink !== inked(M)
export const TRAIL = {
  /** Something that is not there until then. */
  drawn: (t, _, p, o, M) => {
    if (since(t, M, p.cue, p.after) < 0 || other(p, M)) o.y = GONE
  },
  /** A piece of a circle that follows the lead: until the lead has got to its end it lies on the piece before it. */
  cut: (t, _, p, o, M) => {
    const s = since(t, M, 'fall', p.from)
    if (s < 0 || other(p, M)) o.y = GONE
    else o.yaw = -TAU * (p.end - Math.min(p.end, ease(0, 1, s / (CLOSED - p.from))))
  },
  /** The same for a straight line. */
  under: (t, _, p, o, M) => {
    const s = since(t, M, 'line', 0)
    if (s < 0 || other(p, M)) o.y = GONE
    else o.x = (LINE.x0 - LINE.x1) * (p.end - Math.min(p.end, ease(0, 1, s / LINE.take)))
  },
  /** A note that stands up when its time has come, and stays. */
  says: (t, _, p, o, M) => {
    const s = since(t, M, p.cue, p.after)
    if (s < 0) o.y = GONE
    else about(o, p.u, (step2(s, 9, 0.4) - 1) * (Math.PI / 2))
  }
}

/** Height of the drawing at x z: the road where there is road, the yard everywhere else. */
const floorOf = (w) => (x, z) => {
  const q = w.road.nearest(x, z, -1, {})
  return Math.abs(q.d) < q.w / 2 && q.dist < q.w / 2 ? w.road.at(q.s, q.d, {}).y : Math.max(-0.1, w.ground(x, z))
}
/** A thing that is not there until `after` seconds after cue k. busy: so many seconds from then on it moves. */
function later(w, k, after, [x, y, z], draw, { key = 'drawn', kind = 'paper', p, range = 170, name = 'line', busy = 0 } = {}) {
  const g = w.s,
    id = g.object({ kind, hp: Infinity, solid: false, shade: false, name }, () => draw(g))
  // what the lead draws may still change its colour when it has long been there, so it stays on call from the moment they wake
  const wait = p?.ink === undefined ? [k, after, after + busy] : ['wake', 0, 1e9]
  w.mover(id, key, { pivot: [x, y, z], range, wait, p: { cue: k, after, ...p } })
  return id
}
/** The same for a line that the lead draws: once in white, and once in yellow. draw(g, pen) */
const lead = (w, k, after, at, draw, { p, ...o } = {}) =>
  [{}, YELLOW].forEach((pen, ink) => later(w, k, after, at, (g) => draw(g, pen), { ...o, p: { ...p, ink } }))

/** All arcs, and the places where they stood. */
function steps(w) {
  const g = w.s,
    floor = floorOf(w),
    at = { land: (x, z) => Math.max(-0.1, w.ground(x, z)), thing: () => PUT, back: () => PUT }
  let P = { ...REST },
    stood = 0
  for (const k of ORDER) {
    const S = SCENES[k]
    S.forEach((m, i) => {
      if (!m.foot || m.pick || m.y !== undefined || m.round || k === 'line') return
      const before = play(S.slice(0, i), m.at, { ...P }, at),
        path = [...Array(33).keys()].map((n) => {
          const Q = { ...before }
          swing(Q, m, n / 32, at.land)
          const x = Q[m.foot + 'x'],
            z = Q[m.foot + 'z']
          return [x, floor(x, z) + 0.07, z]
        }),
        dry = (a) => a[0] > quayX(a[2]) + 1,
        draws = m.foot === 'l' && !m.lift
      // what the lead draws grows behind it bit by bit; where a point only flies over the paper, two halves will do
      const bit = draws ? 3 : 16
      for (let n = 0; n < 32; n += bit) {
        const piece = path.slice(n, n + bit + 1).filter(dry)
        if (piece.length < 2) continue
        const then = m.at + m.take * Math.min(1, (n + bit) / 32),
          mid = piece[piece.length >> 1]
        if (draws)
          lead(w, k, then, mid, (g, pen) => {
            for (const o of [0, 0.22])
              g.path(
                piece.map((a) => [a[0] + o, a[1], a[2] + o]),
                { ...pen, w: 4.6, rank: 0, over: 0, wob: 0.5 }
              )
          })
        else
          later(w, k, then, mid, () => {
            for (let q = 1; q < piece.length; q += 2) g.line(piece[q - 1], piece[q], { w: 1.8, rank: 1, over: 0 })
          })
      }
    })
    // where they stand between two steps
    S.filter((m) => m.foot && !m.soft).forEach((m) => {
      const next = S.find((q) => q.foot && q.at >= m.at + m.take - 1e-6)
      if (!next || k === 'rival' || k === 'last') return
      const Q = play(S, m.at + m.take, { ...P }, at)
      position(w, k, next.at + 0.12, Q, ++stood)
    })
    P = play(S, 99, { ...P }, at)
  }
}
/** Where they stood: the centre lines of their legs, long and short, the way a draughtsman marks the positions of anything that moves. */
function position(w, k, after, P, no) {
  const g = w.s,
    B = bones(P),
    S = stance(P),
    pen = { w: 1.5, rank: 1, over: 0 },
    bone = ([p, q], from, to) => dash(g, add(p, spun(q, [0, from, 0])), add(p, spun(q, [0, to, 0])), pen, [7, 1.1, 1.3, 1.1])
  later(
    w,
    k,
    after,
    S.h,
    () => {
      for (const n of ['thighN', 'thighL']) bone(B[n], -4.7, -THIGH)
      for (const n of ['shinN', 'shinL']) bone(B[n], 0, -30)
      hoop(g, S.h, S.z, 4.7, pen, 10)
      bone(B.head, 4.7, 20)
      const at = add(B.thighL[0], spun(B.thighL[1], [1.4, -18, 0]))
      g.at(at[0], at[1], at[2], Math.atan2(S.z[0], S.z[2]), () => txt(g, 'POS. ' + no, 0, 0, 0, 2.2, { align: 'l', w: 1.8, rank: 1 }))
    },
    { range: 330, name: 'position' }
  )
}

/** The needle has been here. words: what the drawing says about it, if anything, for somebody who drives along `yaw`. */
function scar(w, k, after, [x, z], yaw, words, size) {
  const g = w.s,
    r = w.r,
    y = 0.05
  g.at(x, y, z, yaw + Math.PI, () => {
    later(w, k, after, g.xf([0, 0, 0]), () => {
      const n = 11,
        rim = [...Array(n).keys()].map((i) => polar(1.15 * r.range(0.86, 1.14), (i / n) * TAU, 0.02))
      g.face(rim, 'deep', { shard: 99, tone: 1 })
      g.path([...rim, rim[0]], { ...OUT, w: 2.6, over: 0 })
      // the paper stands up round it
      rim.forEach((a, i) => {
        const b = rim[(i + 1) % n],
          m = [(a[0] + b[0]) * r.range(0.78, 0.98), r.range(0.45, 0.95), (a[2] + b[2]) * r.range(0.78, 0.98)]
        g.face([a, b, m], 'white', { ...F, both: true, tone: r.range(-0.1, 0.12) })
        g.path([a, m, b], { ...MID, over: 0 })
      })
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + r.range(-0.2, 0.2),
          l = r.range(3, 6.5)
        g.path(
          [0, 0.3, 0.6, 1].map((u) => polar(1.3 + l * u, a + (u && u < 1 ? r.range(-0.13, 0.13) : 0), 0.02)),
          { ...(i % 3 ? MID : OUT), over: 0, wob: 1 }
        )
      }
      onFloor(g, 0, 0.03, -2.1, 0, () => dim(g, -1.15, 1.15, 0, 'Ø 2 300', { size: 0.95, foot: 1.5 }))
    })
    if (words)
      g.at(0, 0.02, -0.4, 0, () =>
        later(w, k, after + 0.35, g.xf([0, 0, 0]), () => note(g, -0.6, 0.5, -2, 2.1, words, { size }), {
          key: 'says',
          name: 'note',
          busy: 2.5,
          p: { u: [-Math.cos(yaw), 0, Math.sin(yaw)] }
        })
      )
  })
}
/** The cut round the cooling tower, in pieces that get longer, so that nobody sees where the first ones wait. */
function circle(w) {
  const g = w.s,
    cuts = [0, 0.03, 0.08, 0.17, 0.33, 0.5, 0.67, 0.84, 1]
  g.at(TOWER.x, 0.1, TOWER.z, 0, () => {
    for (let i = 1; i < cuts.length; i++) {
      const arc = (q) =>
        [...Array(Math.ceil((cuts[i] - cuts[i - 1]) * 48) + 1).keys()].map((n, _, l) =>
          polar(TOWER.r + q, 0.24 + TAU * (cuts[i - 1] + ((cuts[i] - cuts[i - 1]) * n) / (l.length - 1)))
        )
      lead(
        w,
        'fall',
        0,
        g.xf([0, 0, 0]),
        (g, pen) => {
          for (const q of [0, 0.25, 0.5]) g.path(arc(q), { ...pen, w: 5, rank: 0, over: 0, wob: 0.3 })
        },
        { key: 'cut', range: 300, p: { from: 1.05, end: cuts[i] } }
      )
    }
  })
}
/** And the line at the finish, which they were asked for by nobody. */
function underline(w) {
  const g = w.s,
    cuts = [0, 0.04, 0.12, 0.28, 0.6, 1],
    long = LINE.x0 - LINE.x1
  g.at(LINE.x0, 0.07, LINE.z, 0, () => {
    for (let i = 1; i < cuts.length; i++)
      lead(
        w,
        'line',
        0,
        g.xf([0, 0, 0]),
        (g, pen) => {
          for (const q of [0, 0.15, 0.3, 0.45, 0.6])
            g.line([-long * cuts[i - 1], 0, q], [-long * cuts[i], 0, q], { ...pen, w: 5.4, rank: 0, over: 0, wob: 0.4 })
        },
        { key: 'under', p: { end: cuts[i] } }
      )
  })
}
export function trail(w) {
  steps(w)
  circle(w)
  underline(w)
  scar(w, 'wake', 0.38, [REST.nx, REST.nz], Math.PI - 0.7)
  scar(w, 'jab', 0.62, HOLES[0], 0, ['NOT AS DRAWN'], 1.5)
  scar(w, 'hall', 0.55, HOLES[1], -Math.PI / 2, ['DITTO'], 1.6)
}
