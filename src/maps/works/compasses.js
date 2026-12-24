// The great pair of compasses: how each piece is drawn, and how the pieces hang together. What they do is in walk.js.
// Their own frame: x from the needle to the lead, y up, z toward whoever is looking at their face. Metres and radians.
import { lerp, TAU } from '../../core/math.js'
import { clamp, framed, GONE, mul, set, turned } from '../porto/turn.js'
import { YELLOW } from './marks.js'
import { beam, BIG, F, hoop, MID, OUT, polar, THIN, txt } from './parts.js'
import { LEG, REST, SHIN, THIGH } from './walk.js'

/** Every piece that moves by itself. */
export const PIECES = ['head', 'eye', 'lid', 'thighN', 'thighL', 'shinN', 'shinL', 'ink']

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  /** a + b * k + c * l */
  sum = (a, b, k, c = b, l = 0) => [a[0] + b[0] * k + c[0] * l, a[1] + b[1] * k + c[1] * l, a[2] + b[2] * k + c[2] * l],
  unit = (v) => {
    const l = Math.hypot(v[0], v[1], v[2]) || 1
    return [v[0] / l, v[1] / l, v[2] / l]
  },
  /** What is left of v when everything along the unit vector e has been taken away, one metre long. */
  beside = (v, e) => unit(sum(v, e, -dot(v, e)))

/** A foot that is lifted moves the body only so much. The rest of it the knee does. */
const CALM = 0.3
/** Pose P (walk.js) as three axes and the place of the hinge. */
export function stance(P) {
  const n = [P.nx, P.ny, P.nz],
    l = [P.lx, P.ly, P.lz],
    a = [P.nx, P.ny * CALM, P.nz],
    b = [P.lx, P.ly * CALM, P.lz],
    apart = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
    x = apart > 1e-4 ? unit(sum(b, a, -1)) : [-1, 0, 0],
    y = beside([0, 1, 0], x),
    z = cross(x, y),
    up = sum([0, 0, 0], y, Math.cos(P.bow), z, Math.sin(P.bow)),
    high = Math.sqrt(Math.max(1, LEG * LEG - (apart * apart) / 4)) * (1 - P.low),
    h = [(a[0] + b[0]) / 2 + up[0] * high, (a[1] + b[1]) / 2 + up[1] * high, (a[2] + b[2]) / 2 + up[2] * high]
  if (!P.own) return { n, l, h, x, y: up, z: cross(x, up) }
  // the hinge is somewhere of its own, and the face looks where it is told to
  const k = P.own,
    s = Math.sin(P.face),
    c = Math.cos(P.face),
    Y = unit([up[0] * (1 - k), up[1] * (1 - k) + k, up[2] * (1 - k)]),
    X = beside([lerp(x[0], c, k), lerp(x[1], 0, k), lerp(x[2], -s, k)], Y)
  return { n, l, h: [lerp(h[0], P.hx, k), lerp(h[1], P.hy, k), lerp(h[2], P.hz, k)], x: X, y: Y, z: cross(X, Y) }
}
/** The turn of a bone that hangs from a to b with its front toward f. */
const hang = (a, b, f) => {
  const y = unit(sum(a, b, -1)),
    z = beside(f, y)
  return framed(cross(y, z), y, z)
}
/** Where every piece is in pose P: { name: [place, turn] }. The lid is left out when the eye is open. */
export function bones(P) {
  const S = stance(P),
    B = {},
    leg = (thigh, shin, foot, side) => {
      const way = sum(foot, S.h, -1),
        far = Math.min(LEG - 0.02, Math.hypot(way[0], way[1], way[2])),
        e = unit(way),
        // the knee goes outward, or up for whoever has to step over a wall
        k = beside(sum([0, 0.12, 0], S.x, side * (1 - P.knees), [0, 1, 0], P.knees), e),
        c = clamp((THIGH * THIGH + far * far - SHIN * SHIN) / (2 * THIGH * far), -1, 1),
        knee = sum(S.h, e, THIGH * c, k, THIGH * Math.sqrt(1 - c * c)),
        end = sum(S.h, e, far)
      B[thigh] = [S.h, hang(S.h, knee, S.z)]
      B[shin] = [knee, hang(knee, end, S.z)]
    }
  leg('thighN', 'shinN', S.n, -1)
  leg('thighL', 'shinL', S.l, 1)
  B.ink = B.shinL
  const head = mul(framed(S.x, S.y, S.z), turned(P.turn, P.nod, P.tilt))
  B.head = [S.h, head]
  B.eye = [S.h, mul(head, turned(0, 0, P.eye))]
  if (P.lid > 0.5) B.lid = [S.h, mul(head, turned(0, 0, P.brow))]
  return B
}
/** For src/race/movers.js: move a piece that was drawn at place p, turned by q, to where it is now. */
export function put(o, bone, p, q) {
  if (!bone) {
    o.y = GONE
    return
  }
  const [at, turn] = bone
  o.x = at[0] - p[0]
  o.y = at[1] - p[1]
  o.z = at[2] - p[2]
  set(o, mul(turn, [-q[0], -q[1], -q[2], q[3]]))
}

// ---- drawing
/** They are drawn with a heavier hand than everything else on the sheet, and on whiter paper. */
const EDGE = { ...BIG, w: 3.6, over: 0.3 },
  LINE = { ...OUT, w: 2.7 },
  PALE = -0.3,
  /** A round plate whose axis points at the reader, from z0 to z1. */
  plate = (g, r, z0, z1, col, { pen = LINE, seg = 22, tone = PALE } = {}) =>
    g.at({ pitch: Math.PI / 2 }, () =>
      g.lathe(
        [
          [0.02, z0],
          [r, z0],
          [r, z1],
          [0.02, z1]
        ],
        col,
        { seg, rings: [1, 2], pen, tone }
      )
    )
const DRAW = {
  /** A round joint with the scale of an instrument on it, and the milled end that somebody once held. */
  head(g) {
    plate(g, 4.7, -1.5, 1.5, 'white', { pen: { ...LINE, w: 3.4 }, seg: 26 })
    for (const z of [1.55, -1.55]) {
      g.circle([0, 0, z], 3.5, { axis: 'z', seg: 24, ...MID, over: 0.05 })
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * TAU,
          r = i % 3 ? 4 : 3.7
        g.line([Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(a) * 4.5, Math.sin(a) * 4.5, z], { ...THIN, rank: 1, over: 0 })
      }
    }
    g.lathe(
      [
        [1.5, 4.2],
        [1.05, 6.4],
        [1.75, 7.2],
        [1.95, 15.4],
        [1.35, 16.6],
        [0.02, 17]
      ],
      'white',
      { seg: 12, rings: [1, 2, 3, 4], pen: LINE, tone: PALE }
    )
    for (let i = 0; i < 12; i++)
      for (const s of [-1, 1]) {
        const P = []
        for (let k = 0; k <= 3; k++) P.push(polar(1.98, (i / 12) * TAU + ((s * k) / 3) * 1.0, 7.4 + (k / 3) * 7.8))
        g.path(P, { ...THIN, rank: 1, over: 0 })
      }
    g.material('lamp', () => g.box(0, 17, 0, 1, 1.2, 1, 'red', { ...F, pen: { ...MID, color: 3 } }))
  },
  /** The screw that holds them together. Its slot is all the face they have. */
  eye(g) {
    for (const s of [0, Math.PI])
      g.at(0, 0, 0, s, () => {
        g.material('lamp', () => plate(g, 2.55, 1.4, 2.35, 'amber', { seg: 18, tone: 0 }))
        g.quad([-2.3, -0.42, 2.4], [2.3, -0.42, 2.4], [2.3, 0.42, 2.4], [-2.3, 0.42, 2.4], 'deep', { ...F, tone: 0.9 })
        g.path(
          [
            [-2.3, -0.42, 2.42],
            [2.3, -0.42, 2.42],
            [2.3, 0.42, 2.42],
            [-2.3, 0.42, 2.42],
            [-2.3, -0.42, 2.42]
          ],
          { ...LINE, w: 3, over: 0 }
        )
      })
  },
  /** A cover that has slipped half over the screw, which makes them look the way they feel. */
  lid(g) {
    for (const s of [0, Math.PI])
      g.at(0, 0, 0, s, () => {
        const P = [...Array(11).keys()].map((i) => [Math.cos((i / 10) * Math.PI) * 3, Math.sin((i / 10) * Math.PI) * 3 + 0.35, 2.62])
        g.face(P, 'steel', { ...F, tone: 0.05 })
        g.path([...P, P[0]], { ...LINE, over: 0.05 })
        for (const y of [1.1, 1.8]) {
          const x = Math.sqrt(9 - (y - 0.35) ** 2) - 0.3
          g.line([-x, y, 2.66], [x, y, 2.66], THIN)
        }
      })
  },
  thigh(g, side) {
    beam(g, [0, -2.6, 0], [0, -THIGH, 0], 2.5, 'white', { h: 3.4, t1: 2, h1: 2.4, up: [1, 0, 0], pen: EDGE, shard: 9, tone: PALE })
    // two grooves down the front, two screws, and what it says on the leg
    for (const z of [1, -1])
      g.at(0, 0, 0, z > 0 ? 0 : Math.PI, () => {
        for (const x of [-0.45, 0.45]) g.line([x, -8, 1.42], [x * 0.8, -26, 1.2], { ...THIN, rank: 1 })
        for (const y of [-6, -28.4]) {
          g.circle([0, y, 1.45], 0.62, { axis: 'z', seg: 9, ...MID, over: 0 })
          g.line([-0.44, y - 0.3, 1.5], [0.44, y + 0.3, 1.5], MID)
        }
        g.at({ x: 0.3, y: -15, z: 1.42, roll: -Math.PI / 2 }, () =>
          txt(g, side > 0 ? 'KEEP AWAY FROM PAPER' : 'OPEN END', 0, -0.32, 0, 0.8, { rank: 1, w: 1.7 })
        )
      })
    // the block that the spindle goes through, and the knee
    g.at({ y: (-SPINDLE * LEG) / stance(REST).h[1], pitch: Math.PI / 2 }, () =>
      g.lathe(
        [
          [1.15, -2],
          [1.15, 2]
        ],
        'steel',
        { seg: 9, rings: [0, 1], pen: MID }
      )
    )
    plate(g, 2.15, -1.9, 1.9, 'steel', { seg: 16 })
  },
  knee(g) {
    plate(g, 2.05, -1.75, 1.75, 'white', { seg: 16 })
    for (const z of [1.8, -1.8]) {
      g.circle([0, 0, z], 0.8, { axis: 'z', seg: 8, ...MID, over: 0 })
      g.line([-0.6, 0.35, z * 1.02], [0.6, -0.35, z * 1.02], MID)
    }
    beam(g, [0, -1.4, 0], [0, -4.6, 0], 2.5, 'steel', { h: 2.5, up: [1, 0, 0], pen: MID, cap: true, tone: 0.1 })
  },
  /** Half a tube, a chuck, and the needle. */
  shinN(g) {
    DRAW.knee(g)
    g.tube(
      [
        [0, -4.6, 0],
        [0, -21.6, 0]
      ],
      [1, 0.74],
      'white',
      { seg: 9, lines: 2, pen: LINE, tone: PALE }
    )
    for (const y of [-7, -20]) hoop(g, [0, y, 0], [0, 1, 0], 1.02, { ...MID, over: 0 }, 9)
    g.tube(
      [
        [0, -21.6, 0],
        [0, -23.6, 0]
      ],
      [1.12, 0.9],
      'steel',
      { seg: 9, lines: 0 }
    )
    for (const y of [-21.7, -23.5]) hoop(g, [0, y, 0], [0, 1, 0], 1.08, { ...MID, over: 0 }, 9)
    g.tube(
      [
        [0, -23.6, 0],
        [0, -28.4, 0],
        [0, -SHIN, 0]
      ],
      [0.36, 0.32, 0.03],
      'white',
      { seg: 7, lines: 1, pen: LINE, tone: PALE }
    )
  },
  /** The same with a stick of graphite in it as thick as a tree. */
  shinL(g) {
    DRAW.knee(g)
    g.tube(
      [
        [0, -4.6, 0],
        [0, -20.6, 0]
      ],
      [1, 0.8],
      'white',
      { seg: 9, lines: 2, pen: LINE, tone: PALE }
    )
    for (const y of [-7, -19]) hoop(g, [0, y, 0], [0, 1, 0], 1.02, { ...MID, over: 0 }, 9)
    g.tube(
      [
        [0, -20.6, 0],
        [0, -24, 0]
      ],
      [1.2, 0.95],
      'amber',
      { seg: 9, lines: 0 }
    )
    for (const y of [-20.7, -21.8, -23.9]) hoop(g, [0, y, 0], [0, 1, 0], 1.16, { ...MID, over: 0 }, 9)
    g.tube(
      [
        [0, -24, 0],
        [0, -27.6, 0],
        [0, -SHIN, 0]
      ],
      [0.66, 0.66, 0.06],
      'deep',
      { seg: 8, lines: 2, pen: { ...MID, rank: 0 }, tone: 0.55 }
    )
    // the thumb screw that opens the chuck
    g.tube(
      [
        [0.8, -22.4, 0],
        [2.6, -22.4, 0]
      ],
      0.42,
      'steel',
      { seg: 7, lines: 1 }
    )
    g.tube(
      [
        [2.6, -22.4, 0],
        [3.3, -22.4, 0]
      ],
      1.05,
      'steel',
      { seg: 10, lines: 0 }
    )
    for (const x of [2.6, 3.3]) hoop(g, [x, -22.4, 0], [1, 0, 0], 1.07, MID, 10)
  },
  /** The end of the graphite, once it has been in colour (inked() in trail.js). */
  ink(g) {
    g.tube(
      [
        [0, -26.4, 0],
        [0, -27.7, 0],
        [0, -SHIN - 0.1, 0]
      ],
      [0.74, 0.74, 0.1],
      'amber',
      { seg: 8, lines: 5, pen: { ...LINE, ...YELLOW, rank: 0 }, tone: -0.2 }
    )
    for (const y of [-26.5, -27.6]) hoop(g, [0, y, 0], [0, 1, 0], 0.8, { ...LINE, ...YELLOW, over: 0 }, 8)
  }
}
/** The spindle that sets how far they are open, and its thumb wheel: this far below the hinge, along the legs. */
export const SPINDLE = 25.5
const REACH = 13.6
const spindle = {
  bar(g) {
    g.tube(
      [
        [-REACH, 0, 0],
        [REACH, 0, 0]
      ],
      0.46,
      'white',
      { seg: 7, lines: 2, pen: LINE, tone: PALE }
    )
    for (let i = 0; i < 24; i++) {
      const x = lerp(-REACH, REACH, (i + 0.5) / 24)
      if (Math.abs(x) > 1.2) g.line([x, 0.47, 0.1], [x + 0.2, -0.47, 0.3], { ...THIN, rank: 1, over: 0 })
    }
  },
  wheel(g) {
    g.at({ roll: Math.PI / 2 }, () => {
      g.lathe(
        [
          [0.5, -1],
          [2.9, -1],
          [3.35, -0.7],
          [3.35, 0.7],
          [2.9, 1],
          [0.5, 1]
        ],
        'amber',
        { seg: 20, rings: [1, 2, 3, 4], pen: LINE }
      )
    })
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU,
        y = Math.sin(a) * 3.37,
        z = Math.cos(a) * 3.37
      g.line([-0.66, y, z], [0.66, y, z], { ...MID, over: 0 })
    }
  }
}
/** Draw all of them in pose P and hand every piece to the mover `key`. hits: what cars run into, for the two shins. */
export function compasses(w, P, key, hits) {
  const g = w.s,
    B = bones(P),
    rest = bones({ ...P, lid: 1 }) // the lid is always drawn, and put away when nobody is bored
  for (const n of PIECES) {
    const [at, turn] = B[n] || rest[n],
      draw = DRAW[n] || DRAW.thigh,
      id = g.at({ x: at[0], y: at[1], z: at[2], ...set({}, turn) }, () =>
        g.object({ kind: 'metal', moving: true, solid: false, hp: Infinity, name: 'compasses', detail: 0 }, () =>
          draw(g, n === 'thighN' ? -1 : 1)
        )
      )
    w.mover(id, key, {
      pivot: at,
      always: true,
      hit: hits?.[n],
      beat: n === 'head' ? { every: 7.7, at: 2, sound: 'squeak', r: 90, here: true } : null, // it could do with some oil
      p: { n, at, turn, ink: n === 'ink' }
    })
  }
  const S = stance(P),
    at = sum(S.h, S.y, -SPINDLE),
    turn = framed(S.x, S.y, S.z)
  for (const n in spindle) {
    const id = g.at({ x: at[0], y: at[1], z: at[2], ...set({}, turn) }, () =>
      g.object({ kind: 'metal', moving: true, solid: false, hp: Infinity, name: 'compasses', detail: 0 }, () => spindle[n](g))
    )
    w.mover(id, 'spindle', { pivot: at, always: true, p: { n, at, turn } })
  }
}
