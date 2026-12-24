// Houses of a comic town: black windows, fat cornices, things on the roof. In a house's own frame its front is z = 0 and it stands behind that.
import { STUFF } from '../../ink/dots.js'
import { black, BOTH, caption, card, flat, letters, ONE, outline, rect, wide } from './brush.js'
import { mix } from './looks.js'
const EDGE = { w: 2.8, rank: 0, over: 0.12 }
/** Four walls without a lid or a floor, and the lines where they meet. */
const walls = (g, w, d, y0, y1, color, o = {}) => {
  const x = w / 2
  g.quad([-x, y0, 0], [x, y0, 0], [x, y1, 0], [-x, y1, 0], color, { shard: 2.2, ...o })
  g.quad([x, y0, 0], [x, y0, -d], [x, y1, -d], [x, y1, 0], color, { shard: 3.4, ...o })
  g.quad([-x, y0, -d], [-x, y0, 0], [-x, y1, 0], [-x, y1, -d], color, { shard: 3.4, ...o })
  g.quad([x, y0, -d], [-x, y0, -d], [-x, y1, -d], [x, y1, -d], color, { shard: 6, ...o })
  for (const q of [-x, x]) g.line([q, y0, 0.03], [q, y1, 0.03], EDGE)
}
/** A window is a hole: ink, with a slash of light in every third one. lit: somebody is up. */
export function pane(g, r, x, y, w, h, z, { lit = false, glint = r.chance(0.35), sill = true, cross = true } = {}) {
  if (lit) {
    g.material('lamp', () => rect(g, x - w / 2, y, x + w / 2, y + h, z, lit === true ? mix(0, 0, 3) : lit))
    g.path(outline(x - w / 2, y, x + w / 2, y + h, z + 0.02), { closed: true, w: 2.2, rank: 1 })
    if (cross) g.line([x, y, z + 0.03], [x, y + h, z + 0.03], { w: 2, rank: 1, over: 0 })
  } else {
    black(g, () => rect(g, x - w / 2, y, x + w / 2, y + h, z, 0))
    if (glint)
      card(g, () => {
        const k = w * 0.16,
          a = x - w * 0.18
        g.quad(
          [a, y + h * 0.22, z + 0.02],
          [a + k, y + h * 0.22, z + 0.02],
          [a + k + w * 0.3, y + h * 0.86, z + 0.02],
          [a + w * 0.3, y + h * 0.86, z + 0.02],
          mix(1, 0, 0),
          ONE
        )
      })
  }
  if (sill) {
    rect(g, x - w / 2 - 0.16, y - 0.2, x + w / 2 + 0.16, y, z + 0.12, 0xffffff)
    g.line([x - w / 2 - 0.2, y - 0.2, z + 0.13], [x + w / 2 + 0.2, y - 0.2, z + 0.13], { w: 1.8, rank: 2 })
  }
}
/** Bricks: a few, where the inker felt like it. */
const bricks = (g, r, w, y0, y1, z, n) => {
  for (let i = 0; i < n; i++) {
    const x = r.range(-w / 2 + 0.5, w / 2 - 1.4),
      y = r.range(y0 + 0.3, y1 - 0.6)
    for (let k = 0; k < 3; k++) {
      const a = x + (k === 1 ? 0.4 : 0)
      g.line([a, y + k * 0.3, z], [a + 0.6, y + k * 0.3, z], { w: 1.7, rank: 2, over: 0 })
    }
  }
}
/** What makes the top of a house: a shelf with a black shadow under it. */
const cornice = (g, w, d, y, color, out = 0.55, h = 0.7) => {
  black(g, () => rect(g, -w / 2, y - 0.5, w / 2, y, 0.05, 0))
  g.box(0, y, -d / 2 + out / 2, w + out * 2, h, d + out, color, { shard: 3, pen: EDGE, skip: '' })
}
/** A tank on legs: no roof in a comic is without one. */
export function tank(g, r, x, y, z, k = 1, on = 0, color = mix(0, 2, 3)) {
  return g.object({ kind: 'wood', hp: 7, solid: false, on, name: 'WATER TOWER', detail: 0 }, () =>
    g.at({ x, y, z, scale: k }, () => {
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ])
        g.line([a * 1.25, 0, b * 1.25], [a * 0.95, 2.6, b * 0.95], { w: 4.4, rank: 0, over: 0 })
      for (const q of [-1, 1]) g.line([-1.2 * q, 0.3, 1.2], [1 * q, 2.4, 1], { w: 2, rank: 1 })
      g.lathe(
        [
          [1.6, 2.5],
          [1.68, 4],
          [1.6, 5.6]
        ],
        color,
        { seg: 12, rings: [0, 1, 2], pen: { w: 2 } }
      )
      g.lathe(
        [
          [1.95, 5.5],
          [0.1, 7.1],
          [0, 7.12]
        ],
        mix(0, 3, 3),
        { seg: 12, rings: [0], pen: { w: 2.4 } }
      )
      for (let i = 0; i < 5; i++) {
        const a = i * 0.5 - 0.9
        g.line([Math.sin(a) * 1.7, 2.7, Math.cos(a) * 1.7], [Math.sin(a) * 1.7, 5.4, Math.cos(a) * 1.7], { w: 1.3, rank: 2, over: 0 })
      }
    })
  )
}
/**
 * One house. o: { w, d, h, color, trim, floor: height of a storey, lit: share of windows with a light in them, shop: { name, color, awning }, top: 'tank' 'board' 'none', board: [lines], lean, taper, name }
 */
export function house(w, r, o) {
  const g = w.s,
    {
      w: W = 11,
      d = 12,
      h = 18,
      color,
      trim = 0xffffff,
      floor = 3.4,
      lit = 0,
      shop,
      top = 'none',
      board,
      lean = 1.2,
      taper = -0.07,
      name = 'HOUSE',
      wide: ww = 1.25,
      tall = 1.9
    } = o,
    group = (w.houses = (w.houses || 0) + 1),
    base = shop ? 4.6 : 3.8,
    n = Math.max(1, Math.round((h - base) / (floor * 2)))
  g.wonk({ h, lean: [r.range(-0.6, 0.6), lean], taper }, () => {
    let on = g.object({ kind: 'stone', hp: 11, drag: 0.16, group, name, solid: { w: W, d, x: 0, z: -d / 2, y: 0, h: base } }, () => {
      walls(g, W, d, -1, base, shop ? (shop.color ?? trim) : color)
      if (shop) front(g, r, W, base, shop)
      else {
        for (let x = -W / 2 + 1.6; x < W / 2 - 1; x += 2.6) pane(g, r, x, 1.1, 1.3, 1.9, 0.04, { lit: r.chance(lit) })
        door(g, r, W / 2 - 1.7, 0)
      }
      g.line([-W / 2 - 0.1, base, 0.12], [W / 2 + 0.1, base, 0.12], { w: 3.4, rank: 0 })
    })
    const m = Math.max(2, Math.round(W / 2.7)),
      step = (W - 1.2) / m,
      fh = (h - base) / (n * 2)
    for (let i = 0; i < n; i++) {
      const y0 = base + i * fh * 2,
        y1 = y0 + fh * 2
      on = g.object({ kind: 'stone', hp: 11, drag: 0.1, on, group, name, solid: { w: W, d, x: 0, z: -d / 2, y: y0, h: fh * 2 } }, () => {
        walls(g, W, d, y0, y1, color)
        for (let f = 0; f < 2; f++)
          for (let a = 0; a < m; a++)
            pane(g, r, -W / 2 + 0.6 + step * (a + 0.5), y0 + f * fh + 0.85, ww, Math.min(tall, fh - 1.1), 0.04, { lit: r.chance(lit) })
        bricks(g, r, W, y0, y1, 0.05, 2)
        // a side that is seen has windows too
        for (const q of [-1, 1])
          g.at({ x: (q * W) / 2, y: 0, z: -d / 2, yaw: (q * Math.PI) / 2 }, () => {
            for (let f = 0; f < 2; f++)
              for (let a = 0; a < 2; a++)
                pane(g, r, (a - 0.5) * d * 0.45, y0 + f * fh + 0.85, ww, Math.min(tall, fh - 1.1), 0.04, {
                  lit: r.chance(lit),
                  glint: false,
                  sill: false
                })
          })
      })
    }
    g.object({ kind: 'stone', hp: 9, on, group, solid: false, name: 'CORNICE' }, () => cornice(g, W, d, h, trim))
    if (top === 'tank') tank(g, r, r.range(-W * 0.2, W * 0.2), h + 0.7, -d * 0.4, r.range(0.9, 1.25), on)
    if (board)
      g.object({ kind: 'wood', hp: 5, on, solid: false, name: 'BILLBOARD', detail: 0 }, () =>
        g.at(0, h + 0.7, -1.4, 0, () => {
          for (const x of [-0.36, 0, 0.36]) g.line([x * W, 0, -0.2], [x * W, 1.4, -0.2], { w: 4, rank: 0 })
          for (const x of [-0.36, 0.36]) g.line([x * W, 0, -2], [x * W, 4, -0.2], { w: 2.4, rank: 1 })
          g.at(0, 1.3, 0, 0, () => caption(g, board, o.letter || 1.25, { color: o.paint ?? 0xffffff, pad: 1 }))
        })
      )
  })
}
export function door(g, r, x, y, { w = 1.3, h = 2.5, color = mix(3, 0, 1), step = true } = {}) {
  black(g, () => rect(g, x - w / 2 - 0.18, y, x + w / 2 + 0.18, y + h + 0.18, 0.04, 0))
  rect(g, x - w / 2, y, x + w / 2, y + h, 0.07, color)
  g.path(outline(x - w * 0.32, y + 0.3, x + w * 0.32, y + h * 0.52, 0.09), { closed: true, w: 1.6, rank: 2 })
  g.path(outline(x - w * 0.32, y + h * 0.6, x + w * 0.32, y + h * 0.92, 0.09), { closed: true, w: 1.6, rank: 2 })
  g.circle([x + w * 0.38, y + h * 0.5, 0.12], 0.08, { axis: 'z', seg: 7, w: 3, rank: 1 })
  if (step) g.box(x, y - 0.4, 0.5, w + 0.8, 0.5, 1, 0xffffff, { shard: 9, pen: { w: 2 } })
}
/** A shop: a name over it, one big black window full of reflections, a door, an awning in stripes. */
function front(g, r, W, h, { name, sign = mix(0, 3, 3), awning = mix(0, 3, 3), goods, door: dc = mix(3, 0, 1) }) {
  const x0 = -W / 2 + 0.6,
    x1 = W / 2 - 2.6
  black(g, () => rect(g, x0, 0.7, x1, 3.0, 0.04, 0))
  card(g, () => {
    for (const [a, k] of [
      [0.14, 0.1],
      [0.3, 0.035],
      [0.72, 0.07]
    ]) {
      const x = x0 + (x1 - x0) * a,
        q = (x1 - x0) * k
      g.quad([x, 0.8, 0.06], [x + q, 0.8, 0.06], [x + q + 1.1, 2.9, 0.06], [x + 1.1, 2.9, 0.06], mix(1, 0, 0), ONE)
    }
  })
  goods?.(g, x0, x1)
  door(g, r, W / 2 - 1.5, 0, { color: dc, w: 1.2, h: 2.4 })
  const k = Math.min(0.95, (W - 1) / wide(name))
  flat(g, () => rect(g, -W / 2 + 0.2, h - 1.25, W / 2 - 0.2, h - 0.05, 0.1, sign))
  g.path(outline(-W / 2 + 0.2, h - 1.25, W / 2 - 0.2, h - 0.05, 0.13), { closed: true, w: 2.6, rank: 0 })
  letters(g, name, 0, h - 0.66 - k * 0.5, 0.16, k, { w: 1.2 + k * 1.8, rank: 0, over: 0, slant: 0.04, track: 1, kind: 3 })
  if (awning) {
    const n = Math.max(5, Math.round((x1 - x0 + 0.6) / 0.8)),
      st = (x1 - x0 + 0.6) / n
    g.material('cloth', () => {
      for (let i = 0; i < n; i++) {
        const a = x0 - 0.3 + i * st,
          c = i % 2 ? 0xffffff : awning
        g.quad([a, 2.5, 1.5], [a + st, 2.5, 1.5], [a + st, 3.3, 0.1], [a, 3.3, 0.1], c, BOTH)
        g.quad([a, 2.05, 1.52], [a + st, 2.05, 1.52], [a + st, 2.5, 1.5], [a, 2.5, 1.5], c, BOTH)
      }
    })
    g.line([x0 - 0.3, 2.5, 1.54], [x1 + 0.3, 2.5, 1.54], { w: 2.4, rank: 1 })
  }
}
/** A lamp post with a hat on. */
export const lamp = (g, on = false) =>
  g.object({ kind: 'metal', hp: 7, drag: 0.03, solid: { w: 0.5, d: 0.5, x: 0, z: 0, y: 0, h: 5 }, name: 'LAMP POST', detail: 0 }, () => {
    g.lathe(
      [
        [0.42, 0],
        [0.36, 0.5],
        [0.14, 0.8],
        [0.11, 4.6]
      ],
      mix(3, 3, 0),
      { seg: 8, rings: [1], pen: { w: 2 } }
    )
    g.material(on ? 'lamp' : STUFF.card, () =>
      g.lathe(
        [
          [0.2, 4.6],
          [0.5, 5.2],
          [0.46, 5.6]
        ],
        on ? mix(0, 0, 3) : 0xffffff,
        { seg: 10, rings: [0, 2], pen: { w: 2 } }
      )
    )
    g.lathe(
      [
        [0.72, 5.55],
        [0.3, 6],
        [0, 6.2]
      ],
      mix(3, 3, 0),
      { seg: 10, rings: [0], pen: { w: 2.4 } }
    )
  })
export const hydrant = (g) =>
  g.object({ kind: 'metal', toss: true, name: 'HYDRANT', solid: 'round' }, () => {
    g.lathe(
      [
        [0.34, 0],
        [0.34, 0.12],
        [0.24, 0.16],
        [0.24, 0.75],
        [0.3, 0.78],
        [0.26, 0.95],
        [0.08, 1.12],
        [0, 1.14]
      ],
      mix(0, 3, 3),
      { seg: 9, rings: [1, 4], pen: { w: 2 } }
    )
    for (const q of [-1, 1])
      g.at({ x: q * 0.3, y: 0.55, z: 0, roll: Math.PI / 2 }, () =>
        g.lathe(
          [
            [0.12, -0.1],
            [0.12, 0.1],
            [0, 0.1]
          ],
          mix(0, 0, 3),
          { seg: 7, rings: [1] }
        )
      )
  })
/** A sack of money. */
export const sack = (g, r, k = 1) =>
  g.object({ kind: 'cloth', toss: true, name: 'LOOT', solid: 'round' }, () => {
    g.blob(0, 0.55 * k, 0, 0.6 * k, 0.58 * k, 0.5 * k, 0xffffff, { seg: 9, rough: 0.08 })
    g.lathe(
      [
        [0.14 * k, 1.02 * k],
        [0.3 * k, 1.34 * k]
      ],
      0xffffff,
      { seg: 8, rings: [0, 1], pen: { w: 2 } }
    )
    for (const q of [0, Math.PI]) g.at(0, 0, 0, q, () => letters(g, '$', 0, 0.32 * k, 0.53 * k, 0.5 * k, { w: 4, rank: 0 }))
  })
export const crate = (g, r, k = 1, mark = '') =>
  g.object({ kind: 'wood', toss: true, name: mark ? 'CRATE OF ' + mark : 'CRATE' }, () => {
    g.box(0, 0, 0, 1.3 * k, 1.2 * k, 1.3 * k, mix(0, 1, 2), { shard: 9, pen: { w: 2.4, rank: 0 } })
    for (const a of [0, 1, 2, 3])
      g.at({ x: 0, y: 0, z: 0, yaw: (a * Math.PI) / 2 }, () => {
        if (mark && a % 2 === 0) letters(g, mark, 0, 0.42 * k, 0.67 * k, Math.min(0.42, 1.05 / wide(mark)) * k, { w: 3, rank: 0 })
        else g.line([-0.6 * k, 0.05, 0.66 * k], [0.6 * k, 1.15 * k, 0.66 * k], { w: 2, rank: 1 })
      })
  })
