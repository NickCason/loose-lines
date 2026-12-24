import { Actors, capture } from '../../ink/actors.js'
import { PAPER } from './shader.js'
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
const HUB = [0, 0.35, 0],
  ROAD = [0, 0, 0],
  BODY = [0, 7, 8, 9]
/** How car C moves. Bones 1 to 6 are wheels, each about its own hub; 7 to 9 are whatever this one has that will not sit still (move); 10 is the shadow, which stays on the road. ph: pitch, vx: metres rolled, vy: steer, vz: roll of the body. */
const drive =
  ({ wheels, steer: [front, share], piv, move }) =>
  (S, { ph, vx, vy, vz }, t) => {
    wheels.forEach((o, k) => {
      S.x(k + 1, o, vx / o[3])
      if (k < front) S.y(k + 1, o, vy * share)
    })
    move?.(S, piv, t)
    for (const b of BODY) S.z(b, HUB, vz)
    S.x(S.ALL, ROAD, ph)
  }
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

/** A coloured pencil instead of a grey one: which of the sheet's coloured pencils draws the lines (on the fridge there are only eight crayons, so it is the one that comes nearest), and what the paper has to know. */
function coloured(page, colour) {
  const { medium, accents } = page.theme,
    rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255].map((v) => v / 255)
  if (colour === null) return { lead: 0, uniforms: { uLead: { value: [0, 0, 0, 0] } } }
  if (medium === 3) {
    const far = (c) => Math.hypot(...rgb(c).map((v, i) => v - rgb(colour)[i])),
      nearest = [1, 2, 3, 4, 5, 6, 7].sort((a, b) => far(accents[a]) - far(accents[b]))[0]
    return { lead: nearest, uniforms: { uLead: { value: [...rgb(accents[nearest]), 1] } } }
  }
  const c = rgb(colour).map((v) => (medium === 2 ? 0.45 + 0.55 * v : v)), // on dark paper every pencil is a light one
    uAcc = page.u.uAcc.value.map((v) => v.clone())
  uAcc[1].fromArray(c)
  return { lead: 1, uniforms: { uLead: { value: [...c, 1] }, uAcc: { value: uAcc } } }
}

export class Rivals {
  /** cards: also letter each car's card round it (see card). mine: only this one, and it is the player's own (src/car/pencil.js); lead: its colour, 0xrrggbb, if it is not grey */
  constructor(page, n = 5, { cards = false, mine = null, lead = null } = {}) {
    this.list = mine === null ? GRADES.slice(0, n) : [GRADES[mine]]
    const tint = coloured(page, lead),
      H = page.u.uHatch.value,
      brush = page.theme.medium === 1,
      K = page.u.uLineK.value * (brush ? 0.7 : 1) // a brush would clot on something this small
    this.cars = this.list.map((grade) => {
      const i = GRADES.indexOf(grade),
        C = CARS[i],
        [a, b, c] = C.hatch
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
          pose: drive(C),
          rival: {
            paper: {
              vertexShader: page.matFill.vertexShader,
              fragmentShader: page.head + PAPER.replace('//:rival', page.ink?.rival ?? ''),
              // the pencils are pencil drawings on every sheet, so they need the plain way of drawing, also where a style says that it never comes to that
              defines: { ...page.defines, DRAWN_RETURNS: false, ONLY: 'RIVAL', RIVAL_CAR: 1 }
            },
            lead: tint.lead,
            uniforms: {
              uScarf: { value: [C.scarf ?? 0, C.scarf ? 1 : 0] },
              uHatch: { value: [H.x * a, H.y * b, H.z * (brush ? Math.min(c, 1.05) : c), H.w] },
              uLineK: { value: K },
              uShy: { value: mine === null ? 1 : 0 },
              ...tint.uniforms
            }
          }
        }
      )
    })
  }
  /** t: { x y z yaw pitch roll steer spin rub } per rival; spin is the angle a 34 cm wheel has turned; rub, if an eraser is at work: [rubbed out from the nose, drawn again from the tail], 0 to 1 each */
  place(i, t) {
    const a = this.cars[i]
    a.set(0, 0, [t.x, t.y, t.z, t.yaw], [0, 0, t.pitch, 1], [t.spin * 0.34, t.steer, t.roll, i * 0.13])
    a.rub[0] = t.rub?.[0] ?? 0
    a.rub[1] = t.rub?.[1] ?? 1
  }
  show(v) {
    for (const a of this.cars) for (const s of a.sets) s.f.visible = s.l.visible = v
  }
  dispose() {
    for (const a of this.cars) a.dispose()
  }
}
