// Who lives in Issue No. 1. Heroes, all of them with a cape and most of them sorry about it; henchmen, organised; and people who only came to the bank.
import { black, card, caption, ONE } from './brush.js'
import { mix, CYAN, GREEN, NAVY, RED, WHITE, YEL } from './looks.js'
const PURPLE = mix(2, 3, 0),
  SKIN = mix(0, 1, 1)
/** A cape, in a wind of its own. long: how far down it goes, out: how far it stands off */
export const cape = (g, color, { long = 0.35, out = 0.7, wave = 0.12 } = {}) =>
  g.sheet(
    (u, v) => {
      const x = (u - 0.5) * (0.34 + 0.8 * v),
        y = 1.44 - (1.44 - long) * v
      return [x, y + Math.sin(u * 9) * 0.05 * v, -0.11 - out * v ** 1.5 - Math.sin(u * 9 + v * 3) * wave * v]
    },
    6,
    5,
    color,
    { both: true, lu: [0, 0.33, 0.66, 1], lv: [1], pen: { w: 1.6 } }
  )
const mask = (g, color = 0) =>
    g.bone(1, () =>
      (color ? (f) => f() : (f) => black(g, f))(() => g.box(0, 1.6, 0.075, 0.215, 0.055, 0.09, color, { shard: 9, lines: false }))
    ),
  chest = (g, t, c = YEL) => {
    card(g, () =>
      g.face(
        [
          [-0.1, 1.33, 0.185],
          [0, 1.16, 0.18],
          [0.1, 1.33, 0.185]
        ],
        c,
        ONE
      )
    )
    g.text(t, 0, 1.235, 0.2, 0.09, { w: 1.6, rank: 2, over: 0 })
  },
  stripes = (g) =>
    black(g, () => {
      for (let i = 0; i < 5; i++)
        g.lathe(
          [
            [0.185, 0.95 + i * 0.095],
            [0.19, 0.985 + i * 0.095]
          ],
          0,
          { seg: 7, lines: false }
        )
    }),
  /** a sign on a stick, in the right hand */
  sign = (g, lines) =>
    g.bone(10, () => {
      g.line([-0.27, 0.8, 0.06], [-0.27, 2.2, 0.08], { w: 2.6, rank: 0, over: 0 })
      g.at(-0.27, 2.05, 0.1, 0, () => caption(g, lines, 0.17, { color: WHITE, pad: 1.4, pen: 2 }))
    })
export const FIGURES = {
  /** MR. TUESDAY: he only works Tuesdays */
  tuesday: {
    top: CYAN,
    legs: CYAN,
    skin: SKIN,
    hair: NAVY,
    shoes: RED,
    build: 1.35,
    sash: YEL,
    extra: (g) => {
      cape(g, RED)
      chest(g, 'T')
      mask(g)
    }
  },
  /** LADY LINT: everything sticks to her cape */
  lint: {
    top: PURPLE,
    legs: PURPLE,
    skin: SKIN,
    hair: YEL,
    shoes: WHITE,
    build: 0.95,
    sash: WHITE,
    extra: (g) => {
      cape(g, YEL, { out: 0.5 })
      chest(g, 'L', WHITE)
      mask(g)
    }
  },
  /** the sidekick: unpaid, and the cape was the smallest they had */
  sidekick: {
    top: GREEN,
    legs: YEL,
    shorts: true,
    skin: SKIN,
    hair: RED,
    shoes: GREEN,
    build: 0.9,
    extra: (g) => {
      cape(g, YEL, { long: 0.02, out: 0.9 })
      mask(g)
    }
  },
  henchman: {
    top: WHITE,
    legs: NAVY,
    skin: SKIN,
    hair: NAVY,
    shoes: NAVY,
    build: 1.35,
    hat: 'cap',
    hatCol: NAVY,
    extra: (g) => {
      stripes(g)
      mask(g)
    }
  },
  picketer: {
    top: WHITE,
    legs: NAVY,
    skin: SKIN,
    hair: null,
    shoes: NAVY,
    build: 1.45,
    hat: 'cap',
    hatCol: RED,
    extra: (g) => {
      stripes(g)
      mask(g)
      sign(g, ['MORE', 'LINES'])
    }
  },
  dental: {
    top: WHITE,
    legs: NAVY,
    skin: SKIN,
    hair: RED,
    shoes: NAVY,
    build: 1.1,
    extra: (g) => {
      stripes(g)
      mask(g)
      sign(g, ['WE HAVE', 'NAMES'])
    }
  },
  guard: { top: CYAN, legs: NAVY, skin: SKIN, hair: WHITE, shoes: NAVY, build: 1.5, hat: 'cap', hatCol: CYAN, sash: NAVY, beard: WHITE },
  gent: {
    top: mix(0, 2, 3),
    legs: NAVY,
    skin: SKIN,
    hair: NAVY,
    shoes: NAVY,
    hat: 'beret',
    hatCol: mix(0, 2, 3),
    hold: 'cane',
    build: 1.15
  },
  lady: { top: RED, skirt: RED, skin: SKIN, hair: YEL, hat: 'straw', hatCol: YEL, bag: CYAN },
  reader: { top: YEL, legs: CYAN, skin: SKIN, hair: NAVY, shoes: RED, hold: 'phone' },
  kid: { top: RED, legs: CYAN, shorts: true, skin: SKIN, hair: YEL, hold: 'balloon', holdCol: YEL }
}
