import { Actors, capture } from '../../ink/actors.js'
import { PAPER, pose } from './shader.js'
import h4 from './h4.js'
import h2 from './h2.js'
import hb from './hb.js'
import b2 from './b2.js'
import b6 from './b6.js'

/** The five pencils. Harder = lighter, straighter, more exact; softer = darker, looser, pushier. id is the grade, name the car's own; line is all it has to say for itself. */
export const GRADES = [
  {
    id: '4H',
    name: 'Hairline',
    line: 'Has never crossed a line. Has never seen the point.',
    skill: 0.93,
    loose: 0.12,
    side: -0.5,
    dark: 0.62
  },
  { id: '2H', name: 'Grand Arc', line: 'The scarf has been shut in the door since 1934.', skill: 0.86, loose: 0.3, side: 0.5, dark: 0.78 },
  { id: 'HB', name: 'Number Two', line: 'Chewed in every exam. Passed all of them.', skill: 0.8, loose: 0.5, side: 0, dark: 0.95 },
  { id: '2B', name: 'Big Softy', line: 'Says sorry first. Then leans on you.', skill: 0.83, loose: 0.8, side: -0.2, dark: 1.2 },
  { id: '6B', name: 'Soot', line: 'There is no eraser for this.', skill: 0.76, loose: 1, side: 0.3, dark: 1.55 }
]
export const CARS = [h4, h2, hb, b2, b6]
const POSE = pose(CARS.map((c) => c.move))
/** Draw rival i with a sketch kit, in its own frame: +Z forward, +X left, on the ground. */
export const drawRival = (g, i) => CARS[i].draw(g, GRADES[i])

/** What a designer letters round car i on a clean sheet: grade, name, its one line, its length, and three remarks. For the interface; read it from the car's left. */
export function card(g, i) {
  const R = GRADES[i],
    {
      long: [a, b],
      notes
    } = CARS[i],
    y = 0.03,
    pen = { over: 0.03, wob: 0.6, dbl: 0 },
    bold = { ...pen, w: 2.4, rank: 0 },
    thin = { ...pen, w: 1.2, rank: 1 },
    flat = (x, z, f) => g.at({ x, y, z, yaw: Math.PI / 2, pitch: -Math.PI / 2 }, f),
    X = 1.45
  g.line([X, y, a], [X, y, b], thin)
  for (const [z, s] of [
    [a, -1],
    [b, 1]
  ]) {
    g.line([X - 0.35, y, z], [X + 0.12, y, z], thin)
    for (const e of [0.05, -0.05]) g.line([X, y, z], [X + e, y, z + s * 0.17], thin)
  }
  flat(X + 0.24, -0.9, () => g.text(String(Math.round((a - b) * 1000)), 0, 0, 0, 0.17, thin))
  flat(2.75, 2.35, () => g.text(R.id, 0, 0, 0, 0.8, { ...bold, w: 3.2, align: 'l' }))
  flat(2.4, 0.95, () => g.text(R.name, 0, 0, 0, 0.42, { ...bold, align: 'l' }))
  flat(2.73, 0.93, () => g.text(R.line, 0, 0, 0, 0.13, { ...thin, align: 'l' }))
  for (const [t, p, [ty, tz]] of notes) {
    g.at({ x: 0.7, y: ty, z: tz, yaw: Math.PI / 2 }, () => g.text(t, 0, 0, 0, 0.13, { ...thin, w: 1.4 }))
    const m = [0.7, ty + (p[1] < ty ? -0.07 : 0.2), tz + (p[2] < tz ? -0.1 : 0.1)]
    g.path([m, [(m[0] + p[0]) / 2, m[1] * 0.35 + p[1] * 0.65, m[2] * 0.5 + p[2] * 0.5], p], { ...thin, over: 0 })
  }
}
const drawn = []
/** Rival i as a small model. Drawn once, kept for the next race. */
export const model = (i) => (drawn[i] ||= capture((g) => drawRival(g, i), {}, 9 + i * 7))

export class Rivals {
  /** cards: also letter each car's card round it (see card) */
  constructor(page, n = 5, { cards = false } = {}) {
    this.list = GRADES.slice(0, n)
    const H = page.u.uHatch.value,
      brush = page.theme.medium === 1,
      K = page.u.uLineK.value * (brush ? 0.7 : 1) // a brush would clot on something this small
    this.cars = this.list.map((_, i) => {
      const C = CARS[i],
        piv = [[0, 0.4, 0]],
        rad = [1],
        [a, b, c] = C.hatch
      for (let k = 1; k < 7; k++) {
        const w = C.wheels[k - 1] || [0, 0, 0, 1]
        piv.push(w.slice(0, 3))
        rad.push(w[3])
      }
      for (let k = 7; k < 11; k++) piv.push(C.piv[k] || [0, 0, 0])
      return new Actors(
        page,
        [
          {
            model: cards
              ? capture(
                  (g) => {
                    drawRival(g, i)
                    card(g, i)
                  },
                  {},
                  9 + i * 7
                )
              : model(i),
            count: 1
          }
        ],
        {
          flat: C.flat,
          rival: {
            piv,
            pose: POSE,
            paper: PAPER,
            uniforms: {
              uRad: { value: rad },
              uTurn: { value: [C.steer[0], C.steer[1], i] },
              uHatch: { value: [H.x * a, H.y * b, H.z * (brush ? Math.min(c, 1.05) : c), H.w] },
              uLineK: { value: K }
            }
          }
        }
      )
    })
  }
  /** t: { x y z yaw pitch roll steer spin } per rival; spin is the angle a 34 cm wheel has turned */
  place(i, t) {
    const a = this.cars[i]
    a.set(0, 0, [t.x, t.y, t.z, t.yaw], [0, 0, t.pitch, 1], [t.spin * 0.34, t.steer, t.roll, i * 0.13])
    a.flush(0)
  }
  show(v) {
    for (const a of this.cars) for (const s of a.sets) s.f.visible = s.l.visible = v
  }
  dispose() {
    for (const a of this.cars) a.dispose()
  }
}
