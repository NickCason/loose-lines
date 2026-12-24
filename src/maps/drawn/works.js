// White pencil on blueprint: a plant at night that is laid out round any line. Because it is a drawing of a real thing, the thing being your line, its dimensions are your dimensions: every radius, every headroom and the title block are measured. Machines and people are those of The Works.
import { clamp, lerp } from '../../core/math.js'
import works from '../works.js'
import { pop, slipGauge, watchdog } from '../works/controls.js'
import { basket, caliper, compasses, frenchCurve, sharpener } from '../works/desk.js'
import { planCar } from '../works/floor.js'
import { ship, sts } from '../works/harbour.js'
import { board } from '../works/life.js'
import { limitSwitch, puffs } from '../works/machines.js'
import { centre, cloud, dim, lining, north, onFloor, onRoad, ORANGE, PALE, RED, scaleBar, tip, vdim, YELLOW } from '../works/marks.js'
import {
  beam,
  BIG,
  chimney,
  conveyor,
  coolingTower,
  dash,
  F,
  lattice,
  MID,
  OUT,
  pipe,
  pylon,
  scaffold,
  silo,
  sphere,
  tank,
  THIN,
  txt,
  wire
} from '../works/parts.js'
import { flood } from '../works/power.js'
import {
  barrel,
  barrier,
  bollard,
  bricks,
  chevron,
  cone,
  crate,
  cylinderRack,
  drum,
  fence,
  forklift,
  lamp,
  pallet,
  pillar,
  spool,
  toilet
} from '../works/props.js'
import { bund, rtg, sawtooth, stacks } from '../works/yard.js'

const CREW = ['fitter', 'clerk', 'engineer', 'boss', 'welder', 'surveyor', 'inspector'],
  LOW = -2.6, // the water in the dock
  q90 = Math.PI / 2

export const lie = { hill: () => 0, dig: 0, floor: 0, kind: (town) => (town > 0.5 ? 'plaza' : 'asphalt') }
export function land(T) {
  const { half } = T,
    dock = (T.dock = -half[1] - 24) // the quay wall runs along the foot of the page
  return {
    sea: LOW,
    margin: 84,
    verge: [2, 15],
    water: (x, z) => dock - z,
    height: () => -0.1,
    surface: (x, z, out) => (out < 9 || z < dock + 14 ? 'concrete' : 'gravel')
  }
}
export const sheet = { pal: works.pal, theme: works.theme, figures: works.figures, movers: works.movers, music: works.music }

export function grow(k) {
  k.g.ink({ wob: 0.22, over: 0.2, dbl: 0 }, () => {
    road(k)
    gateway(k)
    trestles(k)
    middle(k)
    corners(k)
    leap(k)
    canyon(k)
    plant(k)
    dock(k)
    horizon(k)
    small(k)
    plots(k)
  })
  views(k)
}
const mm = (m) => {
  const n = String(Math.round(m * 1000)) // metres, the way a draughtsman writes them
  return n.length > 3 ? n.slice(0, -3) + ' ' + n.slice(-3) : n
}
const gang = (k, s, side, gap, n, o = {}) => {
  const p = k.point(s, side, gap + 2),
    q = k.point(s - 4)
  k.w.crowd({ x: p.x, z: p.z, r: 2.4 + n * 0.2, n, kinds: CREW, look: [q.x, q.z], gap: Math.max(0.8, gap - 1), ...o })
}
const junk = (g, r) => {
  const q = r.int(0, 8)
  q < 2
    ? barrel(g, r.pick(['rust', 'amber', 'teal']))
    : q < 4
      ? crate(g, r.range(0.7, 1.1), r.chance(0.25) ? 'SPARE' : '')
      : q === 4
        ? pallet(g, r.int(2, 6))
        : q === 5
          ? drum(g, r.range(0.8, 1.1))
          : q === 6
            ? cylinderRack(g)
            : q === 7
              ? spool(g, 2.6, 0.45)
              : cone(g)
}

// ---- on the road itself: joints between the slabs, chainage, buried services, somebody's rubber
function road(k) {
  const { w, g, R, L, start } = k,
    r = k.dice('road'),
    pt = (s, d, y = 0.03) => {
      const p = R.at(s, d, {})
      return [p.x, p.y + y, p.z]
    }
  for (let s = 3; s < L; s += 6) {
    const h = R.at(s, 0, {}).w / 2 - 0.35
    g.line(pt(s, h), pt(s, -h), { w: 0.9, rank: s % 12 > 6 ? 2 : 1, over: 0 })
  }
  for (const f of [-0.25, 0.25])
    for (let s = 0; s < L - 10; s += 12)
      g.path(
        [0, 1, 2].map((i) => pt(s + i * 6, R.at(s + i * 6, 0, {}).w * f)),
        { w: 0.8, rank: 2, over: 0 }
      )
  onRoad(w, start, 0, () => {
    const h = R.at(start, 0, {}).w / 2 - 0.2
    for (const y of [0, 1.6]) g.line([-h, y, 0], [h, y, 0], { ...OUT, w: 2.6 })
    for (let i = 0; i < 11; i++) if (i % 2) lining(g, -h + (i * 2 * h) / 11, 0, -h + ((i + 1) * 2 * h) / 11, 1.6, 0.36, { rank: 1, w: 1.5 })
  })
  const big = (s, d, t, size, o = {}, sy = 2.3) =>
    onRoad(w, s, d, () => g.at({ sy }, () => g.text(t, 0, 0, 0, size, { w: 3, rank: 0, ...o })))
  big(start + 6, 0, 'START HERE', 1.4, { w: 2.8 })
  big(start - 10, 0, 'FINISH HERE. OR NOT', 0.95, { w: 2, ...PALE })
  // distance from the start, up the right-hand edge: 0+050, as surveyors write it
  for (let m = 50; m < L - 20; m += 50) {
    const s = start + m,
      h = R.at(s, 0, {}).w / 2
    g.line(pt(s, -h + 0.4), pt(s, -h + 2.6), { ...OUT, w: 2.2, over: 0 })
    onRoad(w, s + 0.4, -h + 3.4, () =>
      g.at({ sy: 1.8 }, () => txt(g, `${(m / 1000) | 0}+${String(m % 1000).padStart(3, '0')}`, 0, 0, 0, 0.72, { w: 1.6, rank: 1 }))
    )
  }
  const T = [
    'Ø600 DRAIN (HIDDEN)',
    'CABLES, LIVE',
    'OLD TUNNEL, IGNORE',
    'GAS. MAYBE WATER',
    'SOMETHING, EXISTING',
    'DUCT, THIS WAY ISH',
    'STEAM',
    'DRAIN BY OTHERS'
  ]
  T.forEach((t, i) => {
    const s = start + 46 + (i + r.range(-0.3, 0.3)) * ((L - 80) / T.length),
      a = r.range(-6, 6),
      h = R.at(s, 0, {}).w / 2 + (k.floats(s, 8) ? -0.4 : 3)
    if (k.floats(s, 6)) return
    for (const q of [0, 0.7]) dash(g, pt(s - a + q, h, 0.04), pt(s + a + q, -h, 0.04), { ...(q ? {} : PALE), w: 1.5, rank: 1 }, [1.5, 0.9])
    onRoad(w, s + 1.7, -1.5, () => g.at({ sy: 1.9 }, () => txt(g, t, 0, 0, 0, 0.62, { w: 1.5, rank: 2 })))
  })
  for (let i = 0; i < 18; i++)
    onRoad(w, start + 30 + i * (L / 18) + r.range(-12, 12), r.range(-5, 5), () => {
      g.circle([0, 0, 0], 0.62, { axis: 'z', seg: 11, ...OUT, rank: 1, w: 2.2, over: 0.05 })
      for (const q of [-0.24, 0, 0.24]) {
        g.line([-0.42, q, 0], [0.42, q, 0], THIN)
        g.line([q, -0.42, 0], [q, 0.42, 0], THIN)
      }
    })
  // marker lights along both edges: they come on as the colour reaches them
  for (let s = 6; s < L - 4; s += 13) {
    if (k.floats(s, 3)) continue
    const h = R.at(s, 0, {}).w / 2 + 0.95
    for (const q of [-1, 1])
      w.onRoad(s, q * h, () =>
        g.object({ kind: 'glass', toss: true, hp: 1, name: 'marker light', drag: 0.004, solid: 'round' }, () =>
          g.material('lamp', () =>
            g.lathe(
              [
                [0.2, 0.02],
                [0.19, 0.4],
                [0.02, 0.5]
              ],
              'glow',
              { seg: 5, lines: false }
            )
          )
        )
      )
  }
}

// ---- the start: calipers that measure the road; what they read is the title
function gateway(k) {
  const { w, g, R, start } = k,
    p = R.at(start, 0, {}),
    half = p.w / 2 + 2.3,
    title = k.recipe.sign
  g.at(p.x, p.y, p.z, p.yaw + Math.PI, () => {
    caliper(g, w, half, '')
    g.text(title, 0, 5.95, 1.08, Math.min(1.35, (half * 2 - 1.4) / (title.length * 0.78)), { w: 3, rank: 0 })
    txt(g, mm(half * 2) + ' (CHECK)', 0, 4.75, 1.08, 0.62, { ...ORANGE, w: 1.5, rank: 1 })
  })
  for (const q of [-1, 1]) w.take(k.point(start, q, 3.6).x, k.point(start, q, 3.6).z, 3)
  for (const q of [-1, 1]) {
    gang(k, start - 12, q, 1.4, 5, { pose: 'cheer' })
    gang(k, start + 13, q, 1.6, 4, { pose: q > 0 ? 'wave' : 'cheer' })
    for (let i = 0; i < 5; i++) k.put(start - 20 - i * 3.2, q, 0.9, 0.3, () => cone(g))
    k.put(start - 38, q, 1.2, 0.5, () => lamp(g, 8, 2.4))
    k.put(start + 24, q, 1.2, 0.5, () => lamp(g, 8, 2.4))
  }
  k.put(start - 30, 1, 2.2, 3, () => forklift(g), { yaw: 0.7 })
}

// ---- where the line crosses itself: a steel bridge on trestles, with its headroom written on it
function trestles(k) {
  const { w, g, R } = k
  for (const b of k.bridges) {
    const span = [b[0] - 2, b[1] + 2]
    k.sides(span, 4, 0.3, (_, { long, Y }) => {
      const a = -long / 2,
        c = long / 2,
        at = (u, h, z = 0) => [u, Y(u, h), z]
      g.object({ kind: 'metal', hp: 9, drag: 0.08, name: 'handrail', solid: { w: long, d: 0.3, h: 1.1 } }, () => {
        for (const h of [1.1, 0.6]) g.line(at(a, h), at(c, h), { ...OUT, w: h > 1 ? 2.6 : 1.6 })
        for (const u of [a, 0]) g.line(at(u, 0), at(u, 1.1), { ...MID, w: 2 })
        g.quad(at(a, 0.02), at(c, 0.02), at(c, 0.24), at(a, 0.24), 'amber', { ...F, both: true })
      })
      g.object({ kind: 'metal', hp: Infinity, solid: false, name: 'bridge', detail: 0 }, () => {
        g.quad(at(a, -1.5, 0.12), at(c, -1.5, 0.12), at(c, 0, 0.12), at(a, 0, 0.12), 'steel', { ...F, tone: 0.15 })
        g.line(at(a, 0, 0.14), at(c, 0, 0.14), BIG)
        g.line(at(a, -1.5, 0.14), at(c, -1.5, 0.14), BIG)
        lattice(g, at(a, -1.4, 0.15), at(c, -1.4, 0.15), [0, 1.3, 0], 3, { web: MID })
      })
    })
    k.soffit(span, 4, 1.45, (_, ...q) => {
      g.object({ kind: 'metal', hp: Infinity, solid: false, detail: 0 }, () => g.quad(...q, 'deep', { ...F, tone: 0.3 }))
      g.line(q[2], q[3], { ...MID, w: 2 })
    })
    for (const s of k.legs(span, 9))
      w.onRoad(s, 0, (_, p) => {
        const h = Math.min(-2, w.ground(p.x, p.z) - p.y),
          X = p.w / 2 - 0.4
        g.object({ kind: 'metal', hp: Infinity, solid: false, name: 'trestle', detail: 0 }, () => {
          for (const q of [-1, 1])
            for (const z of [-0.8, 0.8]) beam(g, [q * X * 1.12, h - 0.2, z * 1.4], [q * X, -1.4, z], 0.34, 'steel', { edges: 2 })
          for (const z of [-1, 1]) {
            g.line([-X * 1.1, h, z], [X, -1.5, z], MID)
            g.line([X * 1.1, h, z], [-X, -1.5, z], MID)
          }
          g.box(0, -1.9, 0, 2 * X + 0.6, 0.5, 2.2, 'steel', { ...F, pen: MID })
        })
      })
  }
  k.crossings.forEach((c, i) => {
    // the clear height, measured, in front of the opening
    const s = c.under - R.at(c.s, 0, {}).w / 2 - 3.5,
      p = R.at(s, 0, {}),
      top = c.rise - 1.5
    g.at(p.x, p.y, p.z, p.yaw + Math.PI, () => {
      vdim(g, 0.1, top, p.w / 2 - 0.6, mm(top) + ' HEADROOM', { size: 0.8 })
    })
    onRoad(w, c.under - 26, 0, () =>
      g.at({ sy: 2.4 }, () => g.text(i % 2 ? 'DUCK' : 'SECTION B-B', 0, 0, 0, 1.3, { ...YELLOW, w: 2.6, rank: 0 }))
    )
    for (const q of [-1, 1]) k.put(c.s - 40, q, 1.2, 0.9, () => chevron(g, q > 0 ? 1 : -1), { yaw: q * -0.8 })
  })
}

// ---- the middle of the drawing: the compasses that drew it, or a sphere, or a tank; and the title block, filled in
function middle(k) {
  const { w, g, T } = k,
    r = k.dice('middle'),
    m = T.middle
  k.mark = null
  if (m.r > 50) {
    const S = Math.min(20, m.r * 0.2),
      H = S * 2.55,
      X = m.x + S,
      Z = m.z
    let id
    g.at(X - S, 0, Z, Math.PI, () => (id = compasses(w, S, H)))
    w.mover(id, 'compass', { pivot: [X, 0, Z], range: 500, always: true, hit: { at: [X - 2 * S, 1, Z], r: 1.1, h: 3, kind: 'wood' } })
    w.wall({ x: X, z: Z, r: 0.9, y0: -1, y1: 6 })
    onFloor(g, X, 0.05, Z, 0, () => {
      centre(g, 0, 0, 6, { ...ORANGE, rank: 0 })
      g.circle([0, 0, 0], S * 2, { axis: 'z', seg: 40, w: 2.4, rank: 0 })
      g.circle([0, 0, 0], S * 2 + 1.2, { axis: 'z', seg: 40, w: 1.1, rank: 1 })
    })
    w.take(X, Z, 5)
    k.mark = { x: X - S, z: Z, h: H }
    // the title block lies on the floor beside it, big as a car park
    const W = Math.min(46, m.r * 0.8)
    onFloor(g, m.x + W / 2, 0.05, m.z - m.r * 0.34, 0, () => g.at({ sy: 1.5 }, () => block(k, W, W * 0.4)))
  }
  const spare = [...k.isles.filter((q) => q.r > 12 && Math.hypot(q.x - m.x, q.z - m.z) > (m.r > 50 ? m.r * 0.8 : -1)), ...k.vistas]
  let n = 0
  for (const q of spare) {
    if (n > 4 || !w.free(q.x, q.z, 9, 3)) continue
    const a = k.toRoad(q.x, q.z)
    if (n === 0 && q.r > 15) {
      g.at(q.x, 0, q.z, a, () => sphere(g, 8.6, 11.6, {}))
      w.wall({ x: q.x, z: q.z, r: 8.4, y0: -1, y1: 8 })
      const e = Math.sin(a) * 9.2,
        f = Math.cos(a) * 9.2
      g.at({ x: q.x + e, y: 20.6, z: q.z + f, yaw: a, pitch: 0 }, () =>
        dim(g, -8.6, 8.6, 1.4, mm(17.2) + ' ACROSS', { size: 1.1, foot: -0.4 })
      )
    } else if (n % 3 === 1) {
      const R0 = Math.min(7.6, q.r - 5),
        h = r.range(11, 15)
      g.at(q.x, 0, q.z, 0, () => tank(g, R0, h, { tag: 'TK-' + (n + 1), face: a, a0: a + 0.9, stair: 2 }))
      w.wall({ x: q.x, z: q.z, r: R0 + 0.4, y0: -1, y1: 9 })
      puffs(w, q.x, h + 1.2, q.z, { n: 4, r0: 0.5, r1: 1.8, d: [0.5, 1.6, 0.2] })
    } else if (n % 3 === 2) basket(w, q.x, q.z)
    else
      g.at(q.x, 0, q.z, a, () => {
        for (const x of [-5.4, 0, 5.4]) g.at(x, 0, 0, 0, () => silo(g, 2.6, 14 + ((x + 9) % 5), { tag: 'S' + (4 + x / 5.4) }))
        w.wall({ x: q.x, z: q.z, w: 16, d: 5.4, yaw: a, y0: -1, y1: 9 })
      })
    w.take(q.x, q.z, 9)
    k.mark ||= { x: q.x, z: q.z, h: 14 }
    n++
  }
  k.mark ||= { x: T.heart.x, z: T.heart.z, h: 10 }
  if (m.r <= 50) {
    const v = k.isles[0]
    if (v && v.r > 11) onFloor(g, v.x + v.r * 0.62, 0.05, v.z - v.r * 0.3, 0, () => block(k, v.r * 1.24, v.r * 0.5))
  }
}
/** The title block, with what was measured. */
function block(k, W, H) {
  const { g, L } = k,
    P = { rank: 0, over: 0.4, w: 2.8 },
    q = { rank: 1, over: 0.3, w: 1.9 },
    box = (x, y, X, Y, o) => {
      g.line([x, y, 0], [X, y, 0], o)
      g.line([X, y, 0], [X, Y, 0], o)
      g.line([X, Y, 0], [x, Y, 0], o)
      g.line([x, Y, 0], [x, y, 0], o)
    },
    put = (t, x, y, s, o = {}) => g.text(t, x * W, y * H, 0, s * W, { align: 'l', rank: 1, w: 2, ...o }),
    title = k.recipe.sign
  box(0, 0, W, H, P)
  box(-0.5, -0.5, W + 0.5, H + 0.5, q)
  g.line([W * 0.6, 0, 0], [W * 0.6, H, 0], q)
  g.line([0, H * 0.4, 0], [W, H * 0.4, 0], q)
  g.line([W * 0.6, H * 0.7, 0], [W, H * 0.7, 0], q)
  put(title, 0.03, 0.6, Math.min(0.075, 0.52 / (title.length * 0.78)), { w: 4, rank: 0 })
  put('GENERAL ARRANGEMENT, BY HAND', 0.03, 0.46, 0.02)
  put('LENGTH ' + mm(L), 0.03, 0.22, 0.032, ORANGE)
  put(`BENDS ${k.corners.length}  BRIDGES ${k.crossings.length}`, 0.03, 0.07, 0.026)
  put('NOT TO SCALE', 0.63, 0.78, 0.034, { ...ORANGE, w: 3 })
  put('DRAWN', 0.63, 0.61, 0.015)
  put('IN ONE LINE', 0.63, 0.46, 0.03)
  put('CHECKED', 0.63, 0.31, 0.015)
  put('NOBODY', 0.63, 0.1, 0.05, { ...RED, w: 3.2 })
}

// ---- every bend, measured: its centre, its radius, the swept path of the design vehicle; chevrons outside, clutter inside
function corners(k) {
  const { w, g, R } = k,
    r = k.dice('corners')
  k.corners.forEach((c, i) => {
    if (c.turn < 0.7) return
    const out = -c.side,
      long = k.wrap(c.s1 - c.s0),
      p = R.at(c.s, 0, {}),
      X = p.x + Math.cos(p.yaw) * c.side * c.r,
      Z = p.z - Math.sin(p.yaw) * c.side * c.r
    if (!k.busy(c.s, 10)) {
      if (c.r < 60) {
        const a = k.face(X, Z, p.x, p.z)
        if (w.offRoad(X, Z) > 1) {
          onFloor(g, X, 0.05, Z, a, () => {
            centre(g, 0, 0, 2.4, ORANGE)
            g.line([0, 0, 0], [0, c.r + p.w / 2 - 0.5, 0], { ...ORANGE, w: 1.5, rank: 1 })
            tip(g, 0, c.r + p.w / 2 - 0.4, 0, 1, 1.6, { ...ORANGE, w: 1.8 })
          })
        }
      }
      onRoad(w, c.s - Math.min(12, long * 0.3), 0, () =>
        g.at({ sy: 2 }, () => txt(g, 'R ' + mm(c.r), 0, 0, 0, 1.4, { ...ORANGE, w: 2.2, rank: 1 }))
      )
    }
    // how the design vehicle is meant to go round
    if (i % 2 === 0) {
      const n = Math.min(8, Math.round(long / 6.4))
      for (let q = 0; q <= n; q++) {
        const s = c.s0 + (long * q) / n
        onRoad(
          w,
          s,
          -c.side * 2.4,
          () => g.at({ roll: c.side * 0.75 * Math.sin((q / n) * Math.PI) }, () => planCar(g, { ...YELLOW, w: 1.5 }, q % 2 === 0)),
          0.05
        )
      }
    }
    for (let q = 0; q < (c.tight ? 5 : 4); q++) k.put(c.s - 14 + q * 8.5, out, 1.6, 0.9, () => chevron(g, out > 0 ? 1 : -1))
    if (!k.busy(c.s, 12) && k.room(c.s, out, 20) > 9)
      for (let q = 0; q < 3; q++)
        k.put(c.s - 10 + q * 10, out, 4.6, 4, () => fence(g, 3, { sign: ['KEEP CLEAR', 'NO ENTRY', 'WET LINE'][i % 3] }))
    if (i % 2) gang(k, c.s + 6, out, 7, 5)
    // the inside, hatched off, and full of temptation
    for (let q = -3; q <= 3; q++) {
      const s = c.s + q * Math.min(3.4, long * 0.12),
        e = R.at(s, c.side * (R.at(s, 0, {}).w / 2 - 0.3), {}),
        f = R.at(s + 1.6, c.side * (R.at(s, 0, {}).w / 2 - 2), {})
      g.line([e.x, e.y + 0.05, e.z], [f.x, f.y + 0.05, f.z], { ...YELLOW, w: 1.8, rank: 1, over: 0 })
    }
    if (c.tight && i % 3 === 0 && k.room(c.s, c.side, 16) > 10)
      k.put(c.s, c.side, 1.5, 2.6, () => bricks(g, 6.4, 2.6, { sign: ['DEMOLISH', '(BY OTHERS)'], hp: 9, drag: 0.03 }))
    for (let q = -2; q < 3; q++) k.put(c.s + q * 3.1, c.side, r.range(1, 3), 0.8, () => junk(g, r))
  })
  const best = k.corners.filter((c) => c.turn > 1.2 && !k.busy(c.s, 14))[1]
  if (best) {
    const s = best.s1,
      d = -best.side * (R.at(s, 0, {}).w / 2 + 7.5),
      p = R.at(s, d, {})
    if (w.free(p.x, p.z, 5, 1)) {
      w.take(p.x, p.z, 6)
      slipGauge(w, s, d)
    }
  }
}

// ---- the jump: the road is a ruler until it stops
function leap(k) {
  const { w, g, R } = k
  k.jumps.forEach(({ s, size }, i) => {
    const at = (m, d, y = 0.05) => {
        const p = R.at(s + m, d, {})
        return [p.x, p.y + y, p.z]
      },
      h = R.at(s, 0, {}).w / 2 - 0.3
    for (let m = -34; m <= 0; m++) {
      const n = m % 10 === 0 ? 2.6 : m % 5 === 0 ? 1.8 : 1.05
      for (const q of [-1, 1]) g.line(at(m, q * h), at(m, q * (h - n)), { w: m % 5 ? 1.2 : 2, rank: m % 10 === 0 ? 0 : 1, over: 0 })
      if (m % 10 === 0) onRoad(w, s + m - 0.7, h - 3.6, () => g.text(String(34 + m), 0, 0, 0, 1.3, { w: 2, rank: 1 }))
    }
    g.line(at(0, h), at(0, -h), { ...BIG, w: 3.4 })
    onRoad(w, s - 13, 0, () => g.at({ sy: 2.6 }, () => g.text('LANDING BY OTHERS', 0, 0, 0, 1, { ...RED, w: 2.8, rank: 0 })), 0.08)
    onRoad(w, s + 34, 0, () => {
      g.circle([0, 0, 0], 2.6, { axis: 'z', seg: 22, w: 2.4, rank: 0 })
      centre(g, 0, 0, 3.6, ORANGE)
    })
    // the height, for the record
    const p = R.at(s, 0, {}),
      low = R.at(s + 14, 0, {}).y
    g.at(p.x, low, p.z, p.yaw + Math.PI, () => vdim(g, 0, p.y - low, -p.w / 2 - 2.4, mm(p.y - low), { size: 0.8 }))
    for (const q of [-1, 1]) {
      k.put(s - 26, q, 2, 1.4, () => flood(g, 14))
      gang(k, s + 12, q, 3.4, size < 1 ? 3 : 5, { pose: 'cheer' })
      gang(k, s - 10, q, 3.2, 3)
      for (let m = 6; m < 30; m += 3.4) k.put(s + m, q, 0.9, 0.7, () => barrier(g, 2.4), { yaw: q90 })
    }
    if (!i) {
      const f = R.at(s - 6, 0, {})
      pop(w, f.x, f.z, f.yaw, [p.w / 2 + 2, 0.6], [p.w / 2 + 4, 5.4], ['TAKE-OFF', `${Math.round(size * 28)} M/S OR MORE`], {
        size: 0.9,
        y: f.y + 0.1
      })
    }
  })
}

// ---- the busy half: containers stacked along the road, gantries over it, scaffolding, things in the air
function canyon(k) {
  const { w, g, R } = k,
    r = k.dice('canyon')
  let n = 0,
    over = 0
  for (const p of k.parts) {
    if (!p.town) continue
    for (const side of [1, -1])
      for (let s = p.s0 + 4, i = 0; s < p.s1 - 14; i++) {
        const long = r.pick([14, 20, 26]),
          e = Math.min(p.s1 - 2, s + long),
          a = k.point(s, side, 4.4),
          b = k.point(e, side, 4.4),
          m = (s + e) / 2,
          gap = k.point(m, side, 4.4)
        s = e + r.range(2, 7)
        if (
          n > 33 ||
          Math.abs(k.to(k.start, m)) < 24 ||
          k.busy(s, 9) ||
          k.busy(e, 9) ||
          k.busy(m, 9) ||
          k.jumps.some((j) => Math.abs(k.to(j.s, m)) < 44)
        )
          continue
        // a straight row beside a bent road: it must neither reach into it nor stand a mile off
        const mid = w.offRoad((a.x + b.x) / 2, (a.z + b.z) / 2)
        if (mid < 2.7 || mid > 9 || k.room(m, side, 18) < 10) continue
        const pts = [0.1, 0.36, 0.64, 0.9].map((t) => [lerp(a.x, b.x, t), lerp(a.z, b.z, t)])
        if (!pts.every(([x, z]) => w.free(x, z, 1.9, 0.9))) continue
        pts.forEach(([x, z]) => w.take(x, z, 2.6))
        const nx = k.point(m).x - (a.x + b.x) / 2,
          nz = k.point(m).z - (a.z + b.z) / 2
        if (i % 5 === 4)
          w.stand(gap.x, gap.z, Math.atan2(nx, nz), () => scaffold(g, 5, r.int(3, 5), { hp: 5, sheet: 0.35, sign: 'WET PAINT' }))
        else {
          const t = Math.atan2(nx, nz),
            A = [a.x, a.z],
            B = [b.x, b.z],
            // square to the row, not to the road
            f0 = Math.atan2(b.z - a.z, -(b.x - a.x)),
            face = Math.cos(f0 - t) > 0 ? f0 : f0 + Math.PI
          stacks(w, A, B, face, { lo: 1, hi: r.int(2, 4) })
        }
        n++
      }
    // over the road
    k.each(
      p.s0 + 26,
      p.s1 - 20,
      () => r.range(44, 62),
      (s) => {
        if (
          k.busy(s, 12) ||
          Math.abs(k.to(k.start, s)) < 34 ||
          k.jumps.some((j) => Math.abs(k.to(j.s, s)) < 56) ||
          Math.abs(R.at(s, 0, {}).k) > 0.02
        )
          return
        const q = R.at(s, 0, {}),
          clear = [1, -1].every((e) => k.room(s, e, 20) > 13 && w.free(k.point(s, e, 8.4).x, k.point(s, e, 8.4).z, 2, 1))
        over++
        if (clear && over % 2 && (k.gantries = (k.gantries || 0) + 1) < 3) {
          rtg(g, w, q.x, q.z, q.yaw, q.w / 2 + 8.4, 17, r.range(-3, 3))
          for (const e of [1, -1]) w.take(k.point(s, e, 8.4).x, k.point(s, e, 8.4).z, 4.4)
        } else rack(k, s, over)
      }
    )
  }
}
/** A pipe bridge across the road, with a dimension under it. */
function rack(k, s, i) {
  const { w, g } = k,
    r = k.dice('rack' + i)
  w.onRoad(s, 0, (_, p) => {
    const a = p.w / 2 + 2.6,
      y = 6.6
    g.object({ kind: 'metal', hp: Infinity, solid: false, name: 'pipe rack', detail: 0 }, () => {
      for (const q of [-1, 1]) for (const z of [-0.9, 0.9]) beam(g, [q * a, -0.2, z], [q * a, y + 1.6, z], 0.34, 'steel', { edges: 2 })
      for (const z of [-0.9, 0.9]) lattice(g, [-a, y, z], [a, y, z], [0, 1.4, 0], 8, { web: THIN })
      for (const [z, h, q, c] of [
        [-0.5, y + 1.9, 0.34, 'steel'],
        [0.4, y + 1.8, 0.24, 'amber'],
        [0, y + 0.3, 0.2, 'teal']
      ])
        pipe(
          g,
          [
            [-a - 2, h - 3, z],
            [-a - 2, h, z],
            [a + 2, h, z],
            [a + 2, h - 3, z]
          ],
          q,
          c,
          { flanges: 2 }
        )
    })
    for (const q of [-1, 1])
      w.wall({ x: p.x + Math.cos(p.yaw) * q * a, z: p.z - Math.sin(p.yaw) * q * a, w: 0.8, d: 2.4, yaw: p.yaw, y0: -1, y1: 7 })
    g.at(0, 0, 0, Math.PI, () =>
      dim(g, -p.w / 2, p.w / 2, 5.7, mm(p.w) + r.pick([' TYP.', ' (TIGHT)', ' OR SO', '']), { size: 0.95, foot: 0.4 })
    )
  })
}

// ---- the quiet half: tanks, silos, pylons, sheds, lamps, pipes on sleepers beside the road
function plant(k) {
  const { w, g, R } = k,
    r = k.dice('plant'),
    poles = []
  for (const p of k.parts) {
    if (p.town) continue
    for (const side of [1, -1])
      for (let s = p.s0 + 6, m = r.int(0, 4); s < p.s1 - 8; m++) {
        const e = Math.min(p.s1 - 4, s + r.range(34, 58)),
          mid = (s + e) / 2,
          far = k.room(mid, side, 34)
        if (m % 5 === 0 && far > 22 && !k.busy(mid, 12)) {
          const R0 = Math.min(8, far / 2 - 5)
          k.put(mid, side, 5.4, R0 + 1.4, () => tank(g, R0, r.range(9, 14), { tag: 'TK-' + r.int(5, 19), face: 0, a0: 0.9, stair: 2 })) &&
            w.wall({ x: k.point(mid, side, 6.8 + R0).x, z: k.point(mid, side, 6.8 + R0).z, r: R0 + 0.4, y0: -1, y1: 8 })
        } else if (m % 5 === 1)
          k.each(s, e, 8, (q) =>
            k.put(q, side, 2.4, 3.6, () => fence(g, 3, { sign: r.pick(['HUMS', 'NO SMOKING', 'KEEP CLEAR', 'PRIVATE-ISH']) }))
          )
        else if (m % 5 === 2) {
          k.each(s, e, 5, (q) => k.put(q, side, r.range(1.8, 4), 1, () => junk(g, r)))
          k.put(mid, side, 3.4, 1, () => pillar(g, 'LCP-' + r.int(1, 9), r()))
        } else if (m % 5 === 3 && far > 16)
          k.put(mid, side, 4.4, 5, () => {
            for (const x of [-3.2, 3.2]) g.at(x, 0, 0, 0, () => silo(g, 2.6, r.range(12, 17), { tag: 'S' + r.int(1, 9) }))
          }) &&
            w.wall({
              x: k.point(mid, side, 9.4).x,
              z: k.point(mid, side, 9.4).z,
              w: 12,
              d: 5,
              yaw: R.at(mid, 0, {}).yaw + q90,
              y0: -1,
              y1: 9
            })
        else {
          // pipes on sleepers, with a valve that does nothing
          const A = k.point(s, side, 3.2),
            B = k.point(e, side, 3.2)
          if (w.offRoad((A.x + B.x) / 2, (A.z + B.z) / 2) > 2.4 && !k.busy(s, 6) && !k.busy(e, 6) && !k.busy(mid, 6))
            g.object({ kind: 'metal', hp: Infinity, solid: false, name: 'pipes', detail: 0 }, () => {
              for (const [h, q] of [
                [0.55, 0],
                [0.55, 0.9]
              ])
                pipe(
                  g,
                  [
                    [A.x + q, h, A.z],
                    [B.x + q, h, B.z]
                  ],
                  0.28,
                  q ? 'teal' : 'steel',
                  { flanges: 1 }
                )
            })
        }
        k.each(s, e, 27, (q) => k.put(q + 3, side, 1.3, 0.4, () => (r.chance(0.8) ? lamp(g, 8, 2.4) : flood(g, 13))))
        s = e + 3
      }
    if (p.s1 - p.s0 > 90) poles.push(p)
  }
  // pylons march past, wires over the road
  if (poles.length) {
    const p = poles[0],
      s = (p.s0 + p.s1) / 2,
      c = k.point(s),
      a = c.yaw + 1.15,
      P = []
    for (const m of [-150, -78, -26, 34, 88, 160]) {
      const x = c.x + Math.sin(a) * m,
        z = c.z + Math.cos(a) * m
      if (x < w.x0 + 8 || z < w.z0 + 8 || x > w.x1 - 8 || z > w.z1 - 8 || !w.free(x, z, 3, 3) || z < k.T.dock + 5) continue
      w.take(x, z, 4)
      let pts
      g.at(x, 0, z, a, () => (pts = pylon(g, 25).map((q) => g.xf(q))))
      w.wall({ x, z, w: 5.4, d: 5.4, yaw: a, y0: -1, y1: 9 })
      P.push(pts)
    }
    for (let i = 1; i < P.length; i++) P[i].forEach((q, j) => wire(g, P[i - 1][j], q, 4, { w: 1.2 }))
  }
  for (let i = 0, n = 0; i < 260 && n < 46; i++) {
    const q = r() * k.L,
      side = r.sign()
    if (k.put(q, side, r.range(1, 5), 0.8, () => junk(g, r))) n++
  }
}

// ---- the dock along the foot of the page
function dock(k) {
  const { w, g, T } = k,
    z = T.dock,
    r = k.dice('dock'),
    X = T.half[0] + 60
  for (let x = -X; x < X; x += 12) {
    g.box(x + 6, LOW - 0.6, z - 0.2, 12, -LOW + 0.55, 0.9, 'white', { shard: 6, pen: MID, skip: 'z+ y-' })
    g.box(x + 6, -0.1, z + 0.4, 12, 0.75, 0.9, 'white', { ...F, pen: { ...OUT, over: 0.1 } })
    if (r.chance(0.5)) k.stand(x + 6, z + 2.6, 0, 0.6, () => bollard(g))
  }
  w.wall({ x: 0, z: z + 0.35, w: 2 * X, d: 0.9, y0: -3, y1: 0.8 })
  if (T.half[0] > 92) g.at(clamp(k.heart.x, -T.half[0] + 80, T.half[0] - 80), 0, z - 3.6, 0, () => ship(g))
  // cranes reach over the water wherever the road leaves them room to stand
  for (let i = 0, n = 0; i < 40 && n < 2; i++) {
    const x = r.range(-T.half[0] - 10, T.half[0] + 10),
      feet = [z + 3.2, z + 27.4].flatMap((f) => [-7.6, 7.6].map((e) => [x + e, f]))
    if (!feet.every(([a, b]) => k.open(a, b) > 5 && w.free(a, b, 2, 2))) continue
    for (const [a, b] of feet) {
      w.take(a, b, 3)
      w.wall({ x: a, z: b, w: 4, d: 1.4, y0: 0, y1: 5 })
    }
    w.take(x, z + 15, 9)
    // it was built for a quay on the left-hand side: here the water is at the foot of the page
    g.at(x, 0, z + 15, -q90, () => sts(g, { wall() {} }, 0, { no: 3 + n, tx: -22 - 9 * n, low: 9 + 5 * n }))
    n++
  }
  onFloor(g, -T.half[0] * 0.7, 0.04, z + 12, 0, () => scaleBar(g, 0, 0, 6, 4, 1.3, { rank: 0 }))
}

// ---- what stands at the edge of the page: cooling towers, chimneys, sheds, a French curve, a pencil sharpener
function horizon(k) {
  const { w, g, T } = k,
    { half } = T,
    spot = (x, z, rad, fn) => {
      if (x < w.x0 + 6 || z < w.z0 + 6 || x > w.x1 - 6 || z > w.z1 - 6 || !w.free(x, z, rad, 7)) return false
      w.take(x, z, rad)
      g.at(x, 0, z, k.toRoad(x, z), fn)
      w.wall({ x, z, r: rad * 0.95, y0: -1, y1: 9 })
      return true
    }
  let n = 0
  for (let i = 0; i < 18 && n < 7; i++) {
    const a = i * 2.4 + 0.6,
      m = [1.34, 1.22, 1.46][i % 3],
      x = Math.sin(a) * (half[0] + 18) * m,
      z = Math.cos(a) * (half[1] + 18) * m
    if (z < T.dock + 26) continue
    const ok =
      n === 0
        ? spot(x, z, 23, () => coolingTower(g, 21, 58, { rule: 20, seg: 20, legs: 16 }))
        : n === 1
          ? spot(x, z, 5, () => chimney(g, 58, 3.2, 2.1))
          : n === 2
            ? spot(x, z, 11, () => sharpener(g))
            : n === 3
              ? spot(x, z, 26, () => coolingTower(g, 24, 66, { rule: 16, seg: 16, legs: 12 }))
              : n === 4
                ? spot(x, z, 8, () => {
                    frenchCurve(g, 32)
                    g.text('FAIRED BY EYE', 10, 26, 0, 1.4, { ...ORANGE, w: 2, rank: 0, align: 'l' })
                  })
                : n === 5
                  ? spot(x, z, 5, () => chimney(g, 48, 3, 2))
                  : spot(x, z, 9, () => sphere(g, 8, 11, { stair: false }))
    if (ok) n++
  }
  for (let i = 0; i < 2; i++) {
    const x = -half[0] * 0.4 + i * half[0],
      z = half[1] + 62
    if (w.free(x, z, 22, 6)) {
      w.take(x, z + 6, 26)
      sawtooth(g, x - 20, z, 5, 10)
    }
  }
  const v = k.vistas.find((q) => w.free(q.x, q.z, 6, 6))
  if (v)
    conveyor(g, [v.x - Math.cos(v.yaw) * 16, 3, v.z + Math.sin(v.yaw) * 16], [v.x + Math.cos(v.yaw) * 18, 22, v.z - Math.sin(v.yaw) * 18])
  onFloor(g, half[0] * 0.5, 0.05, half[1] + 34, 0, () => north(g, 8, { rank: 0 }))
}

// ---- notes that stand up as you come, a dog that has timed out, a switch for people who go wide, bats
function small(k) {
  const { w, g, R, T } = k,
    r = k.dice('small'),
    find = (gap, rad, tries = 60) => {
      for (let i = 0; i < tries; i++) {
        const s = r() * k.L,
          side = r.sign(),
          p = k.point(s, side, gap + rad)
        if (
          !k.busy(s, 10) &&
          Math.abs(k.to(k.start, s)) > 40 &&
          !k.jumps.some((j) => Math.abs(k.to(j.s, s)) < 60) &&
          w.free(p.x, p.z, rad, gap)
        ) {
          w.take(p.x, p.z, rad)
          return { s, side, ...p }
        }
      }
      return null
    }
  ;[
    ['EDGE OF ROAD', '(APPROX.)'],
    ['THIS NOTE', 'IS LATE'],
    ['SEE NOTE 7'],
    ['NOTE 7:', 'SEE NOTE 3'],
    ['EXISTING', '(PROBABLY)'],
    ['DO NOT READ', 'WHILE DRIVING']
  ].forEach((t) => {
    const q = find(1.5, 0.8)
    if (!q) return
    const p = R.at(q.s, 0, {}),
      lead = R.at(q.s - 36, 0, {})
    pop(w, q.x, q.z, p.yaw, [0, 0.7], [q.side > 0 ? -2 : 2, 4.4], t, { size: 0.85, at: [lead.x, lead.z], r: 13 })
  })
  let q = find(2.4, 2.6)
  if (q) watchdog(w, q.x, q.z, k.toRoad(q.x, q.z))
  q = find(1.8, 1.4)
  if (q) limitSwitch(w, q.x, q.z, k.toRoad(q.x, q.z), 'LS-1')
  q = find(2.4, 1)
  if (q) k.stand(q.x, q.z, k.toRoad(q.x, q.z), 0, () => toilet(g))
  q = find(3, 3.4)
  if (q)
    k.stand(q.x, q.z, k.toRoad(q.x, q.z), 0, () =>
      board(g, 6.4, 3.6, [
        ['THIS SITE HAS WORKED', 0.4],
        ['0', 1.1, RED],
        ['DAYS WITHOUT A LINE', 0.4],
        ['OUT OF PLACE', 0.4]
      ])
    )
  for (let i = 0; i < 5; i++) {
    q = find(2, 2)
    if (q) gang(k, q.s, q.side, 2, 4)
  }
  w.flock({ kind: 'bat', x: k.mark.x, z: k.mark.z, y: k.mark.h + 6, n: 9, flying: true, wide: 20 })
  w.flock({ kind: 'bat', x: T.heart.x, z: T.heart.z, y: 15, n: 6, flying: true, wide: 16 })
}

// ---- the rest of the plant, laid out square to the page as plants are, round a road that is not: sheds, tanks behind low walls, rows of containers, buildings that exist only in dashed lines, and floors that are read from above
const SHEDS = [
    'STORES',
    'SPARES',
    'PATTERN SHOP',
    'CANTEEN, COLD',
    'LOST PROPERTY',
    'OFFICE OF FORMS',
    'NIGHT SHIFT',
    'TEST BED 4',
    'RUBBERS',
    'PUMP HOUSE',
    'LONG STAND',
    'DRAWING OFFICE',
    'WASHROOM',
    'BLUE STORE'
  ],
  ROOMS = [
    'CANTEEN',
    'OFFICE',
    'OTHER OFFICE',
    'STAIRS (UP)',
    'STAIRS (DOWN)',
    'CUPBOARD',
    'WAITING',
    'STILL WAITING',
    'KITCHEN',
    'PLANT ROOM',
    'SPARE ROOM',
    'QUIET ROOM'
  ],
  LATER = ['PHASE 2', 'FUTURE EXTENSION', 'ON ORDER', 'BY OTHERS', 'IF FUNDS PERMIT']
function plots(k) {
  const { w, g } = k,
    r = k.dice('plots'),
    /** Look for a place for something `rad` metres round, not too far from a road: whoever drives by should see it. */
    find = (rad, near, tries, fn, most) => {
      for (let i = 0, n = 0; i < tries && n < most; i++) {
        const x = Math.round(r.range(w.x0 + rad + 6, w.x1 - rad - 6)),
          z = Math.round(r.range(k.T.dock + 26 + rad * 0.6, w.z1 - rad - 6)),
          o = k.open(x, z)
        if (o < rad + 5 || o > rad + near || !w.claim(x, z, rad, 1.5)) continue
        fn(x, z, n++)
      }
    }
  find(13, 34, 160, (x, z, i) => farm(k, r, x, z, i), 3)
  find(11, 24, 260, (x, z, i) => shed(g, r, x, z, SHEDS[i], r.range(13, 17), r.range(9, 12), r.range(5, 8.5)), 9)
  find(
    9,
    26,
    200,
    (x, z) => {
      const turn = r.chance(0.5),
        a = [-7, -2.4, 2.2],
        face = turn ? q90 : 0
      for (const u of a.slice(0, r.int(2, 3)))
        stacks(w, turn ? [x + u, z - 8] : [x - 8, z + u], turn ? [x + u, z + 8] : [x + 8, z + u], face, { lo: 1, hi: 4 })
    },
    7
  )
  find(10, 30, 160, (x, z, i) => phantom(k, x, z, LATER[i], r.range(12, 16), r.range(9, 13), r.range(9, 20)), 5)
  find(6.5, 30, 300, (x, z, i) => shed(g, r, x, z, SHEDS[9 + (i % 5)], r.range(6, 9), r.range(5, 7), r.range(3.4, 5)), 10)
  find(8, 60, 400, (x, z, i) => (i % 3 === 2 ? parking(g, r, x, z) : rooms(g, r, x, z, i)), 16)
}
/** A shed: walls with ribs, a flat roof with its machine, a gate somebody forgot to close, lit windows, a name. It does not break. */
function shed(g, r, x, z, name, W, D, H) {
  g.at(x, -0.1, z, r.int(0, 3) * q90, () =>
    g.object({ kind: 'metal', hp: Infinity, name: 'shed', solid: { w: W, d: D, h: H } }, () => {
      const lit = r.chance(0.7)
      g.box(0, 0, 0, W, H, D, r.pick(['slate', 'steel', 'steel', 'brick', 'teal']), { shard: 9, tone: 0.12, skip: 'y-', pen: OUT })
      g.box(r.range(-W / 4, W / 4), H, r.range(-1, 1), 2.6, 1.3, 2, 'white', { ...F, pen: MID, base: true })
      for (const e of [1, -1])
        g.at(0, 0, 0, e > 0 ? 0 : Math.PI, () => {
          const f = D / 2 + 0.03
          for (let u = -W / 2 + 1.3; u < W / 2 - 0.4; u += 1.6) g.line([u, 0.1, f], [u, H - 0.1, f], { ...THIN, over: 0 })
          g.quad([-1.7, 0, f + 0.02], [1.7, 0, f + 0.02], [1.7, 3, f + 0.02], [-1.7, 3, f + 0.02], 'deep', { ...F, tone: 0.3 })
          g.path(
            [
              [-1.7, 0, f + 0.04],
              [-1.7, 3, f + 0.04],
              [1.7, 3, f + 0.04],
              [1.7, 0, f + 0.04]
            ],
            MID
          )
          if (lit)
            for (const u of [-W / 2 + 1.6, W / 2 - 1.6]) {
              const q = [
                [u - 0.9, H - 2.2, f + 0.02],
                [u + 0.9, H - 2.2, f + 0.02],
                [u + 0.9, H - 1, f + 0.02],
                [u - 0.9, H - 1, f + 0.02]
              ]
              g.material('window', () => g.quad(...q, 'glow', F))
              g.path([...q, q[0]], { ...THIN, w: 1.3 })
            }
          txt(g, name, 0, Math.min(H - 0.9, 3.5), f + 0.06, Math.min(0.85, (W - 5) / (name.length * 0.7)), { ...ORANGE, w: 1.8, rank: 0 })
        })
    })
  )
}
/** Tanks that stand together in a basin, two by two. */
function farm(k, r, x, z, i) {
  const { w, g } = k,
    S = 5.6,
    B = 11
  bund(w, [
    [x - B, z - B],
    [x + B, z - B],
    [x + B, z + B],
    [x - B, z + B],
    [x - B, z - B]
  ])
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ]) {
    const R0 = r.range(3.4, 4.5)
    if (r.chance(0.15)) continue
    g.at(x + a * S, 0, z + b * S, 0, () =>
      tank(g, R0, r.range(6, 11), { tag: 'TK-' + (20 + i * 4 + a + 2 * b), face: Math.atan2(a, b), a0: r() * 6, stair: 1 })
    )
    w.wall({ x: x + a * S, z: z + b * S, r: R0 + 0.3, y0: -1, y1: 7 })
  }
  pipe(
    g,
    [
      [x - S, 0.6, z],
      [x + S, 0.6, z]
    ],
    0.25,
    'teal',
    { flanges: 2 }
  )
  pipe(
    g,
    [
      [x, 0.6, z - S],
      [x, 0.6, z + S]
    ],
    0.25,
    'steel',
    { flanges: 2 }
  )
}
/** A building that is still to come: its edges in dashes, a cross through its roof, and its name in the middle, for the road to read. */
function phantom(k, x, z, name, W, D, H) {
  const { g } = k,
    o = { ...PALE, w: 1.6, rank: 0, over: 0 },
    c = [
      [-W / 2, -D / 2],
      [W / 2, -D / 2],
      [W / 2, D / 2],
      [-W / 2, D / 2]
    ]
  g.at(x, 0, z, 0, () => {
    c.forEach(([a, b], i) => {
      const [e, f] = c[(i + 1) % 4]
      dash(g, [a, 0.05, b], [a, H, b], o)
      dash(g, [a, H, b], [e, H, f], o)
      dash(g, [a, 0.05, b], [e, 0.05, f], o)
    })
    dash(g, [-W / 2, H, -D / 2], [W / 2, H, D / 2], { ...o, rank: 1 })
    dash(g, [W / 2, H, -D / 2], [-W / 2, H, D / 2], { ...o, rank: 1 })
  })
  g.at(x, 0, z, k.toRoad(x, z), () => {
    txt(g, name, 0, 3.4, 0, Math.min(1.2, (Math.min(W, D) - 1) / (name.length * 0.7)), { ...PALE, w: 2, rank: 0 })
    txt(g, '(DASHED)', 0, 2.2, 0, 0.6, { ...PALE, rank: 1 })
  })
}
/** What an architect sees of a house: thick walls, doors with their swing, the names of the rooms. */
function rooms(g, r, x, z, i) {
  const W = r.range(12, 15),
    D = r.range(8, 11),
    cut = r.range(-0.15, 0.15) * W,
    wall = (a, b, c, d) => {
      for (const e of [-0.16, 0.16])
        g.line([a + (a === c ? e : 0), b + (b === d ? e : 0), 0], [c + (a === c ? e : 0), d + (b === d ? e : 0), 0], { ...OUT, over: 0.1 })
    },
    gate = (u, v, a) => {
      g.line([u, v, 0], [u + Math.cos(a) * 1.5, v + Math.sin(a) * 1.5, 0], MID)
      g.circle([u, v, 0], 1.5, { axis: 'z', seg: 8, a0: a, a1: a + q90, closed: false, ...THIN })
    }
  onFloor(g, x, 0.04, z, r.chance(0.5) ? q90 : 0, () => {
    wall(-W / 2, -D / 2, W / 2, -D / 2)
    wall(W / 2, -D / 2, W / 2, D / 2)
    wall(W / 2, D / 2, -W / 2, D / 2)
    wall(-W / 2, D / 2, -W / 2, -D / 2)
    wall(cut, -D / 2, cut, D / 2)
    wall(cut, 0, W / 2, 0)
    gate(cut, -D / 2 + 2, 0)
    gate(cut, D / 2 - 2, 0)
    gate(-W / 2 + 2, -D / 2, 0)
    const say = (t, u, v, wide) => txt(g, t, u, v, 0, Math.min(1, wide / (t.length * 0.7)), { w: 1.6, rank: 1 })
    say(ROOMS[(i * 3) % ROOMS.length], (cut - W / 2) / 2, -0.4, W / 2 + cut - 1)
    say(ROOMS[(i * 3 + 1) % ROOMS.length], (cut + W / 2) / 2, D / 4 - 0.3, W / 2 - cut - 1)
    say(ROOMS[(i * 3 + 2) % ROOMS.length], (cut + W / 2) / 2, -D / 4 - 0.3, W / 2 - cut - 1)
    dim(g, -W / 2, W / 2, D / 2 + 1.6, mm(W), { size: 0.8 })
    if (i % 4 === 1) cloud(g, cut + 0.6, 0.6, W / 2 - 0.6, D / 2 - 0.6, { n: String((i % 7) + 1) })
  })
}
/** A car park, half full, seen as car parks are drawn. */
function parking(g, r, x, z) {
  onFloor(g, x, 0.04, z, r.int(0, 1) * q90, () => {
    for (const e of [-1, 1]) {
      for (let i = 0; i <= 5; i++) g.line([-7.5 + i * 3, e * 1.4, 0], [-7.5 + i * 3, e * 6.6, 0], { ...YELLOW, w: 1.4, rank: 1, over: 0 })
      for (let i = 0; i < 5; i++)
        if (r.chance(0.55))
          g.at({ x: -6 + i * 3, y: e * 4, roll: e > 0 ? 0 : Math.PI, scale: 0.92 }, () => planCar(g, { w: 1.3, rank: 1 }, i % 2 === 0))
        else if (r.chance(0.4))
          txt(g, r.pick(['TAKEN', 'BOSS', 'NOT YOU', 'VISITOR']), -6 + i * 3, e * 4, 0, 0.42, { ...YELLOW, w: 1.2, rank: 1 })
    }
  })
}

function views(k) {
  const { w } = k,
    on = (s, d, h) => {
      const p = k.R.at(s, d, {})
      return [p.x, p.y + h, p.z]
    },
    m = k.mark,
    n = k.R.nearest(m.x, m.z, -1, {}),
    c = k.corners.find((q) => q.turn > 1) || k.corners[0] || { s: k.start + 200, side: 1 },
    j = k.jumps[0]?.s ?? k.start + k.L / 2,
    b = k.crossings[0]
  w.spot('menu', on(k.start - 24, 3, 2.6), on(k.start + 40, -1, 8), 58)
  w.spot('hero', on(k.start - 36, -3, 3.4), on(k.start + 40, 1, 11), 54)
  w.spot('corner', on(c.s - 30, 2, 2.6), on(c.s + 4, 0, 2), 60)
  w.spot('jump', on(j - 40, 3, 1.8), on(j + 6, 0, 4), 56)
  w.spot('mark', on(n.s - 26, 2, 3), [m.x, m.h * 0.45, m.z], 60)
  if (b) w.spot('bridge', on(b.under - 38, 2, 2.4), on(b.under + 4, 0, 5), 58)
  w.spot('plan', [0, 78, -k.T.half[1] - 60], [0, 0, 10], 56)
}
