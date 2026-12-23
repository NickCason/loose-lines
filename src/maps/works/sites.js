// Who stands where. Metres, +X to the left of the quay, +Z along it.
import { chimney, coolingTower } from './parts.js'
import { caliper, compasses, eraser, frenchCurve, ruler, setSquare, sharpener } from './desk.js'

export function landmarks(w) {
  const g = w.s
  g.at(-16, 0, -226, 0.35, () => {
    frenchCurve(g, 40)
    g.path(
      [
        [14.5, 26, 0],
        [22, 31, 0],
        [36, 31, 0]
      ],
      { color: 1, w: 1.7, rank: 0, over: 0 }
    )
    g.text('FAIRED BY EYE', 22.6, 31.8, 0, 1.5, { color: 1, w: 2, rank: 0, align: 'l' })
  })
  bolt(w)
  {
    let id
    g.at(5, 0, 80, Math.PI, () => {
      id = compasses(w, 22, 58)
    })
    w.mover(id, 'compass', { pivot: [27, 0, 80], range: 400, always: true, hit: { at: [-17, 1, 80], r: 1.1, h: 3, kind: 'wood' } })
  }
  ruler(w)
  eraser(w)
  g.at(152 - 15.5, 0, -107, 0, () => setSquare(g, 40, 64, 4.6))
  g.at(18, 0, -199, 0, () => sharpener(g))
  g.at(0, 0, w.road.at(74, 0, {}).z, Math.PI, () => caliper(g, w, 10.4, '20 800 (CHECK)'))
  {
    g.at(203, 0, -191, 0, () => coolingTower(g, 28, 74, {}))
    g.at(82, 0, -72, 0.3, () => coolingTower(g, 21, 56, { rule: 20, seg: 20, legs: 16 }))
    g.at(318, 0, -120, 0.5, () => coolingTower(g, 27, 72, { rule: 16, seg: 16, legs: 12 }))
    g.at(100, 0, -168, 0, () => chimney(g, 62, 3.4, 2.1))
    g.at(112, 0, -174, 0, () => chimney(g, 52, 3.1, 2))
    g.at(196, 0, 24, 0, () => chimney(g, 70, 3.6, 2.2))
  }
}
export { quaySide as quay } from './harbour.js'
export { apron, canyon, climb, joints } from './yard.js'
export { floor } from './floor.js'
export { control, hall, sweeper, yards } from './power.js'
import { bolt } from './machines.js'
export { mile } from './controls.js'
export { life } from './life.js'
