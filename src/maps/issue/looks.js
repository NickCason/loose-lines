// The palette of every panel. A colourist of cheap comics had sixty-four colours: each of three plates at nothing, a quarter, a half or all of it.
const STEP = [0xff, 0xbf, 0x7a, 0x00]
/** Cyan, magenta, yellow: 0 none, 1 a quarter, 2 half, 3 solid. */
export const mix = (c, m, y) => (STEP[c] << 16) | (STEP[m] << 8) | STEP[y]
/** The ones everybody uses. */
export const RED = mix(0, 3, 3),
  YEL = mix(0, 0, 3),
  CYAN = mix(3, 0, 0),
  WHITE = 0xffffff,
  ORANGE = mix(0, 2, 3),
  NAVY = mix(3, 3, 0),
  GREEN = mix(3, 0, 3),
  VIOLET = mix(2, 2, 0),
  STEEL = mix(1, 0, 0)
/** Low in the corner every panel has a palette, a floor (src/ink/dots.js) and an hour of its own: sun is where the light comes from there. */
const S = { street: 0, quay: 1, marble: 2, lava: 3, space: 4, roof: 5, print: 6 }
export const LOOKS = {
  bank: {
    sun: [0.5, 0.72, -0.45],
    sky: [mix(0, 0, 1), mix(0, 1, 3)],
    ground: [mix(0, 0, 1), mix(0, 0, 2)],
    road: mix(1, 0, 0),
    kind: S.street
  },
  harbour: {
    night: 0.5,
    sun: [0.35, 0.55, 0.62],
    sky: [mix(0, 1, 2), mix(1, 3, 1)],
    ground: [mix(0, 1, 1), mix(3, 1, 0)],
    road: mix(0, 1, 3),
    kind: S.quay
  },
  museum: {
    night: 0.62,
    sun: [-0.5, 0.72, 0.5],
    sky: [mix(1, 1, 0), mix(2, 3, 0)],
    ground: [mix(0, 0, 1), mix(1, 2, 0)],
    road: mix(2, 0, 1),
    kind: S.marble
  },
  volcano: {
    sun: [-0.5, 0.62, 0.56],
    sky: [mix(0, 1, 3), mix(0, 3, 3)],
    ground: [mix(0, 2, 2), mix(0, 3, 3)],
    road: mix(0, 1, 2),
    kind: S.lava
  },
  space: {
    sun: [-0.45, 0.6, 0.55],
    sky: [mix(2, 2, 0), mix(3, 2, 0)],
    ground: [0xffffff, 0xffffff],
    road: mix(1, 0, 0),
    kind: S.space,
    night: 4,
    stars: 1
  },
  roofs: {
    sun: [-0.42, 0.75, -0.5],
    sky: [mix(1, 0, 0), mix(3, 2, 0)],
    ground: [mix(1, 1, 0), mix(2, 1, 0)],
    road: mix(1, 0, 0),
    kind: S.roof,
    night: 1
  },
  advert: { sky: [mix(0, 0, 1), mix(0, 0, 2)], ground: [mix(0, 0, 2), mix(0, 0, 2)], kind: S.print },
  letters: { sky: [mix(0, 0, 0), mix(0, 1, 0)], ground: [mix(0, 0, 0), mix(0, 0, 0)], kind: S.print },
  cape: { sky: [mix(0, 0, 0), mix(1, 0, 0)], ground: [mix(0, 0, 0), mix(0, 0, 0)], kind: S.print },
  crowd: { sky: [mix(0, 0, 0), mix(0, 1, 1)], ground: [mix(0, 0, 0), mix(0, 0, 0)], kind: S.print }
}
