// The street with the start on it: shops with towers standing on their shoulders, a great many cables, and on the left an opening where the soup is.
import { lerp } from '../../core/math.js'
import { BLINK, BREATHE, FAIL, STEADY } from '../../ink/gel.js'
import { blockAt, CYAN, MINT, ORANGE, PINK, VIOLET, WARM, WHITE, YELLOW } from './look.js'
import { awning, bin, blade, box, crate, F, FINE, firm, lamp, MID, neon, OUT, roof, screen, THIN, tower, vending, wire } from './parts.js'
import * as SIGN from './signs.js'

/** What is sold: [name, dye, awning, stripe, what is in the window] */
export const SHOPS = {
  noodles: ['NOODLES', PINK, 'pink', 'white'],
  open: ['OPEN', MINT, 'mint', 'dark'],
  karaoke: ['KARAOKE', VIOLET, 'violet', 'white'],
  baths: ['BATHS', CYAN, 'cyan', 'white'],
  fuses: ['FUSES', YELLOW, 'yellow', 'dark'],
  pawn: ['PAWN', ORANGE, 'orange', 'white'],
  tea: ['TEA', MINT, 'mint', 'white'],
  radio: ['RADIO', PINK, 'red', 'white'],
  lamps: ['LAMPS', WARM, 'yellow', 'white'],
  candles: ['CANDLES', ORANGE, 'orange', 'dark'],
  umbrellas: ['UMBRELLAS', CYAN, 'cyan', 'dark'],
  socks: ['SOCKS', PINK, 'pink', 'dark'],
  bulbs: ['BULBS', YELLOW, 'white', 'yellow'],
  dentist: ['DENTIST', WHITE, 'ice', 'white'],
  keys: ['KEYS CUT', ORANGE, 'red', 'dark'],
  watts: ["WATT'S ON", VIOLET, 'violet', 'pink'],
  masks: ['MASKS', ORANGE, 'red', 'yellow'],
  dumplings: ['DUMPLINGS', YELLOW, 'yellow', 'white'],
  goldfish: ['GOLDFISH', ORANGE, 'orange', 'white'],
  mended: ['MENDED', CYAN, 'cyan', 'dark'],
  hats: ['HATS', VIOLET, 'violet', 'dark'],
  kites: ['KITES', MINT, 'mint', 'pink'],
  buns: ['BUNS', WARM, 'yellow', 'dark'],
  spoons: ['SPOONS', PINK, 'pink', 'white'],
  twine: ['TWINE', MINT, 'mint', 'dark'],
  ices: ['ICES', CYAN, 'ice', 'pink']
}
const pane = (g, x0, x1, y0, y1, col, bars = 0, mat = 'window') => {
  g.material(mat, () => g.quad(...box(x0, x1, y0, y1, 0.03), col, { shard: 1.5 }))
  g.path(box(x0, x1, y0, y1, 0.05), { ...MID, closed: true })
  for (let i = 1; i <= bars; i++) g.line([lerp(x0, x1, i / (bars + 1)), y0, 0.05], [lerp(x0, x1, i / (bars + 1)), y1, 0.05], THIN)
}
/** What can be seen in a shop window: bottles, bowls, boxes in a row. */
const shelf = (g, x0, x1, y, cols) => {
  const r = g.r
  g.line([x0, y, 0.07], [x1, y, 0.07], THIN)
  for (let x = x0 + 0.2; x < x1 - 0.2; x += r.range(0.22, 0.4)) {
    const w = r.range(0.07, 0.14),
      h = r.range(0.18, 0.42)
    g.quad(...box(x - w, x + w, y, y + h, 0.07), 'dark', F)
    if (r() < 0.5) g.path(box(x - w, x + w, y, y + h, 0.09), { ...FINE, rank: 2, closed: true, color: r.pick(cols), w: 1 })
  }
}
/** A shop two floors high that comes apart, W wide, its front at z = 0, 3.4 m deep. */
export function shop(g, W, key, { h = 6.4, sign = true } = {}) {
  const r = g.r,
    [name, dye, a, b] = SHOPS[key],
    D = 3.4,
    x0 = -W / 2,
    x1 = W / 2,
    door = r() < 0.5 ? -1 : 1,
    dx = door * (W / 2 - 1.3)
  let ground
  g.ink({ kind: dye }, () => {
    ground = g.object({ kind: 'stone', hp: 10, name: name.toLowerCase(), drag: 0.16, solid: { w: W, d: D, h: 3.3, z: -D / 2 } }, () => {
      g.box(0, 0, -D / 2, W, 3.3, D, 'wall', { shard: 1.9, pen: OUT, tone: 0.1, skip: 'y-y+z-' })
      const wx0 = door < 0 ? dx + 1 : x0 + 0.4,
        wx1 = door < 0 ? x1 - 0.4 : dx - 1
      pane(g, wx0, wx1, 0.75, 2.55, 'warm', 3)
      shelf(g, wx0 + 0.1, wx1 - 0.1, 0.8, [dye, 5, 3])
      shelf(g, wx0 + 0.1, wx1 - 0.1, 1.6, [dye, 2, 7])
      pane(g, dx - 0.6, dx + 0.6, 0, 2.4, r() < 0.5 ? 'ice' : 'warm', 1, 'lamp')
      g.line([dx - 0.1, 1, 0.08], [dx - 0.1, 1.35, 0.08], { ...MID, w: 2 })
      for (let i = 0; i < 3; i++) g.line([wx0, 0.12 + i * 0.2, 0.03], [wx1, 0.12 + i * 0.2, 0.03], FINE)
    })
    g.object({ kind: 'cloth', hp: 2, on: ground, name: 'awning', drag: 0.02, solid: { w: W * 0.94, d: 1.6, h: 0.9, y: 2.2, z: 0.8 } }, () =>
      awning(g, W * 0.94, 3.25, r.range(1.3, 1.9), a, b)
    )
    g.object({ kind: 'stone', hp: 10, on: ground, drag: 0.1, solid: { w: W, d: D, h: h - 3.3, y: 3.3, z: -D / 2 } }, () => {
      g.box(0, 3.3, -D / 2, W, h - 3.3, D, 'wall', { shard: 1.9, pen: OUT, tone: 0.05, skip: 'y-z-' })
      const n = Math.max(2, Math.round(W / 2.6)),
        t = Math.min(5.6, h - 0.6)
      for (let i = 0; i < n; i++) {
        const x = x0 + (W * (i + 0.5)) / n,
          k = r()
        if (k < 0.16) {
          g.box(x, 3.9, 0.3, 1.1, 0.8, 0.6, 'slate', { ...F, pen: MID })
          g.circle([x - 0.18, 4.3, 0.62], 0.3, { axis: 'z', seg: 9, ...THIN })
          g.path(
            [
              [x + 0.4, 3.9, 0.3],
              [x + 0.42, 3.4, 0.2],
              [x + 0.3, 3.35, 0.1]
            ],
            THIN
          )
        } else pane(g, x - 0.72, x + 0.72, 3.9, t, k < 0.75 ? 'warm' : a, 1)
      }
      if (r() < 0.6) {
        g.path(box(x0 + 0.3, x1 - 0.3, 3.55, 4.35, 0.75), { ...MID, closed: true })
        for (let x = x0 + 0.5; x < x1 - 0.3; x += 0.34) g.line([x, 3.55, 0.75], [x, 4.35, 0.75], FINE)
        for (const x of [x0 + 0.3, x1 - 0.3]) for (const y of [3.55, 4.35]) g.line([x, y, 0], [x, y, 0.75], THIN)
      }
    })
    if (sign)
      g.object({ kind: 'glass', hp: 3, on: ground, name: 'neon', score: 60, solid: false }, () => {
        const size = Math.min(1.9, (W * 0.92) / (name.length * 0.74))
        neon(g, name, 0, h + 0.4, -0.3, size, dye, { act: r() < 0.14 ? FAIL : STEADY })
        for (const y of [0.18, size + 0.6]) g.line([-W * 0.44, h + y, -0.36], [W * 0.44, h + y, -0.36], MID)
        for (const x of [-W * 0.4, 0, W * 0.4]) {
          g.line([x, h, -0.36], [x, h + size + 0.6, -0.36], THIN)
          g.line([x, h, -1.6], [x, h + size + 0.5, -0.4], FINE)
        }
      })
  })
}
/** Signs on a scaffold on a roof, seen from the street. fn draws the glass, w by h */
export function hoarding(g, w, h, fn, { legs = 1.6 } = {}) {
  for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 4) {
    g.line([x, 0, 0], [x, legs + h, 0], MID)
    g.line([x, 0, -2.2], [x, legs + h * 0.8, 0], THIN)
  }
  for (const y of [legs, legs + h / 2, legs + h]) g.line([-w / 2, y, 0], [w / 2, y, 0], THIN)
  for (let i = 0; i < 4; i++) g.line([-w / 2 + (w * i) / 4, legs, 0], [-w / 2 + (w * (i + 1)) / 4, legs + h, 0], FINE)
  g.at(0, legs, 0.15, 0, () => fn(g))
}
/** One house of a street: W wide at s metres along, on side 1 (left) or -1. shop: key, top: { h, look, d, lean, dye, belts }, and fn(g, h) draws on its front. */
export function house(w, s, side, W, key, top, fn) {
  const g = w.s,
    r = w.r,
    h0 = r.range(5.9, 7.2)
  g.bone(blockAt(s), () => {
    if (key) w.beside(s, side, 3.1, () => shop(g, W - 0.35, key, { h: h0 }))
    w.beside(s, side, 6.7, () => {
      const kind = top.kind ?? r.pick([0, 0, PINK, CYAN, VIOLET, MINT]),
        up = tower(g, W - 0.25, top.d ?? 14, top.h, {
          look: 0,
          dye: 1,
          belts: 1,
          lean: [r.range(-0.6, 0.6), r.range(0, 1.6)],
          ...top,
          kind
        }),
        [x, y, z] = up(1)
      firm(w, W - 0.3, top.d ?? 14)
      g.ink({ kind }, () => {
        g.at(x, y, z - (top.d ?? 14) / 2, 0, () => roof(g, W - 1, (top.d ?? 14) - 1, r.int(2, 4)))
        fn?.(g, top.h, up)
      })
    })
  })
}
/** The shops, from the start to the bend. */
export function street(w) {
  const g = w.s,
    r = w.r,
    R = -1,
    L = 1,
    at = (g, x, y, z, k, fn) => g.at({ x, y, z, scale: k }, () => fn(g))
  // ---- the right-hand side, all the way down
  house(w, 3, R, 12, 'candles', { h: 34, look: 2, dye: ORANGE, d: 13, belts: 2 }, (g) => blade(g, 'SAUNA', 9, 1.9, CYAN, { face: 1 }))
  house(w, 14.5, R, 10.5, 'radio', { h: 22, look: 0, dye: PINK, d: 12 }, (g, h) => at(g, 0, h * 0.62, 0.5, 2.4, SIGN.note))
  house(w, 26, R, 12, 'umbrellas', { h: 47, look: 1, dye: CYAN, d: 14, belts: 3, edge: CYAN, from: 8 }, (g) => {
    at(g, -2.6, 13, 0.5, 2.1, SIGN.umbrella)
    g.at(4.6, 0, 0, 0, () => blade(g, 'SOLD OUT', 10, 1.35, PINK, { face: 1, act: FAIL }))
  })
  house(w, 37.5, R, 10.5, 'noodles', { h: 28, look: 4, dye: YELLOW, d: 13 }, (g, h) => at(g, 0.2, 12.5, 0.9, 3.1, SIGN.noodles))
  house(w, 49, R, 12, 'pawn', { h: 41, look: 3, dye: ORANGE, d: 14, lean: [-0.8, 2.2] }, (g) =>
    blade(g, 'DARTS', 9.5, 2.2, ORANGE, { face: 1 })
  )
  house(w, 61, R, 11.5, 'dentist', { h: 25, look: 5, dye: MINT, d: 12 }, (g, h) =>
    g.at(0, h, -1.5, 0, () => hoarding(g, 10, 4.4, () => neon(g, 'GRIN', 0, 0.7, 0, 3.4, WHITE)))
  )
  house(w, 73, R, 12, 'fuses', { h: 52, look: 0, dye: VIOLET, d: 14, belts: 4, lean: [0.6, 2.6], edge: VIOLET, from: 8 }, (g) => {
    g.at(-3.8, 0, 0, 0, () => blade(g, 'HOTEL', 10, 2.7, VIOLET, { face: 1, act: BREATHE }))
    at(g, 2.4, 14, 0.6, 2.2, SIGN.moon)
  })
  house(w, 85, R, 11.5, 'socks', { h: 31, look: 6, dye: PINK, d: 13 }, (g, h) => {
    g.at(0, 0, 0.3, 0, () => screen(g, 0, 11, 0, 9, 7, 0, 'cyan'))
  })
  house(w, 97, R, 12, 'baths', { h: 38, look: 2, dye: CYAN, d: 14, belts: 2 }, (g) => at(g, 0, 13, 0.6, 2.6, SIGN.leap))
  house(w, 109, R, 11.5, 'keys', { h: 45, look: 4, dye: MINT, d: 14, lean: [-1, 2.4], edge: MINT, from: 8 }, (g) =>
    blade(g, 'BOWLING', 9, 1.8, MINT, { face: 1 })
  )
  house(w, 121, R, 12, 'lamps', { h: 27, look: 1, dye: YELLOW, d: 13 }, (g, h) => {
    at(g, 0, 11.5, 0.6, 2.2, SIGN.bulb)
    g.at(0, h, -2, 0, () => hoarding(g, 11, 3.6, () => neon(g, 'SLIGHTLY USED', 0, 1, 0, 1.25, YELLOW)))
  })
  house(w, 133, R, 11, 'tea', { h: 36, look: 3, dye: PINK, d: 14 }, (g) => at(g, 0, 12.5, 0.6, 2.3, SIGN.tea))
  // ---- the left-hand side, as far as the soup
  house(w, 18, L, 11.5, 'bulbs', { h: 24, look: 2, dye: YELLOW, d: 15 }, (g, h) => {
    g.at(0, h, -2, 0, () => hoarding(g, 10.5, 5.2, () => at(g, 0, 2.6, 0, 2.1, SIGN.eye)))
  })
  house(w, 30, L, 12, 'watts', { h: 56, look: 0, dye: PINK, d: 16, belts: 5, lean: [0.8, 2.8], edge: PINK, from: 8 }, (g) => {
    g.at(-3.6, 0, 0, 0, () => blade(g, 'SOUP', 10, 2.6, PINK, { face: -1 }))
    at(g, 2.2, 15, 0.6, 1.8, (g) => SIGN.arrow(g, 1, YELLOW, 1.7))
    neon(g, 'HUGE', 2.4, 17.6, 0.6, 1.9, YELLOW, { act: BLINK })
  })
  house(w, 42, L, 11.5, 'karaoke', { h: 33, look: 6, dye: CYAN, d: 15 }, (g) => at(g, 0, 13, 0.7, 2.6, SIGN.prawn))
  house(w, 54, L, 12, 'open', { h: 40, look: 1, dye: MINT, d: 15, belts: 2, lean: [-0.5, 2] }, (g) => {
    neon(g, 'WHEN LIT', 0, 9.6, 0.5, 1.7, MINT, { act: FAIL })
    blade(g, 'SHOES', 12.5, 1.9, YELLOW, { face: -1 })
  })
  // ---- on the pavement: lamps, machines, boxes
  for (const [s, k] of [
    [10, 1],
    [22, -1],
    [34, 1],
    [46, -1],
    [58, 1],
    [70, -1],
    [94, -1],
    [118, -1]
  ])
    g.bone(blockAt(s), () => w.beside(s, k, 1.0, () => lamp(g, 7.8)))
  const DRINKS = [
    ['COLD', 'cyan', 'white'],
    ['HOT', 'red', 'yellow'],
    ['LUKEWARM', 'lilac', 'mint'],
    ['DAMP', 'mint', 'cyan']
  ]
  let n = 0
  for (const [s, k] of [
    [12.2, -1],
    [20.4, 1],
    [31.6, -1],
    [43, -1],
    [36.4, 1],
    [55.4, -1],
    [79, -1],
    [91, -1],
    [103, -1],
    [115, -1]
  ])
    g.bone(blockAt(s), () => {
      for (let i = 0; i < 2; i++) w.beside(s + i * 1.25, k, 2.35, () => vending(g, DRINKS[n++ % 4]))
    })
  for (let i = 0; i < 26; i++) {
    const s = r.range(0, 130),
      k = s < 60 && r() < 0.5 ? 1 : -1
    g.bone(blockAt(s), () =>
      w.beside(s, k, r.range(1.3, 2.4), () => (r() < 0.55 ? crate(g, r.range(0.7, 1)) : bin(g)), { yaw: r.range(-1, 1) })
    )
  }
  // ---- overhead: cables that nobody has ever taken down
  for (let s = 2; s < 66; s += r.range(5.5, 9)) {
    const a = w.road.at(s, 13.8, {}),
      b = w.road.at(s + r.range(-7, 7), -13.8, {}),
      h = r.range(8.4, 13)
    for (let k = 0; k < 3; k++)
      wire(g, [a.x, h + k * 0.45, a.z], [b.x, h + k * 0.5 + r.range(-1.6, 1.6), b.z], r.range(0.8, 2.4), { w: 0.9 + 0.3 * (k === 0) })
  }
}
