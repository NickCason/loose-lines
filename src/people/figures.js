// Scale figures: the people in the drawing. One body with a wardrobe; maps describe who lives there.
// Drawn standing at the origin, facing +Z, 1.75 m tall. Bones: 0 trunk, 1 head, 2 3 left arm, 4 5 right arm, 6 7 left leg, 8 9 right leg, 10 something held in the right hand.
import { smooth } from '../core/math.js'

export const PIVOT = [
  [0, 0.95, 0],
  [0, 1.46, 0],
  [0.21, 1.4, 0],
  [0.25, 1.12, 0],
  [-0.21, 1.4, 0],
  [-0.25, 1.12, 0],
  [0.1, 0.92, 0],
  [0.1, 0.48, 0],
  [-0.1, 0.92, 0],
  [-0.1, 0.48, 0],
  [-0.27, 0.86, 0.02]
]
const LEFT = [2, 3],
  RIGHT = [4, 5, 10],
  UPPER = [0, 1, 2, 3, 4, 5, 10],
  LEGS = [6, 7, 8, 9]
/**
 * The puppeteer: what each part of a scale figure does in each state. 0 stand 1 walk 2 wave 3 sit 4 work 5 run away 6 dive aside 7 flying, then a scribble 8 cheer.
 * S: its bones (src/ink/actors.js), st: state, age: seconds since that began, ph: phase, t: the clock. Bones: 0 trunk, 1 head, 2 3 left arm, 4 5 right arm, 6 7 left leg, 8 9 right leg, 10 whatever is in the right hand.
 */
export function person(S, { st, age, ph }, t) {
  const { sin, cos, abs, max, min } = Math,
    own = ph * 6.28,
    w = t * (st > 4.5 ? 15 : 6.2) + own,
    am = st === 1 ? 0.55 : st === 5 ? 1.15 : 0,
    br = sin(t * 1.6 + own)
  let armL = -sin(w) * am * 0.9,
    armR = -armL,
    elbowL = -0.15 - am * 0.5,
    elbowR = elbowL,
    legL = sin(w) * am,
    legR = -legL,
    kneeL = max(0, -cos(w)) * am * 1.1,
    kneeR = max(0, cos(w)) * am * 1.1,
    outL = 0.06 + 0.02 * br, // how far the arms are from the body
    outR = -outL,
    lean = 0,
    up = am * abs(cos(w)) * 0.05
  if (st === 2) {
    armR = -2.5
    outR = -0.35 + sin(t * 9 + own) * 0.32
    elbowR = -0.2
  } else if (st === 8) {
    const j = abs(sin(t * 7 + own))
    armL = armR = -2.7 + 0.3 * j
    outL = 0.3
    outR = -0.3
    up = j * 0.16
  } else if (st === 3) {
    legL = legR = -1.45
    kneeL = kneeR = 1.45
    up = -0.42
    armL = armR = -0.45
    elbowL = elbowR = -0.7
  } else if (st === 4) {
    const k = sin(t * 3.4 + own)
    armR = -1 + 0.45 * k
    armL = -0.9 + 0.3 * k
    elbowL = elbowR = -0.7
    lean = 0.25 + 0.1 * k
  } else if (st === 5) {
    armL = -2.6 + sin(w) * 0.5
    armR = -2.6 - sin(w) * 0.5
    elbowL = elbowR = -0.3
    lean = 0.22
  } else if (st === 6) {
    const k = smooth(0, 0.22, age)
    armL = armR = -2.9 * k
    lean = 1.25 * k
    up = 0.55 * sin((min(age, 0.55) / 0.55) * 3.14) - 0.62 * smooth(0.3, 0.6, age)
    legL = 0.25 * k
    legR = -0.1 * k
  } else if (st === 7) {
    const k = age * 17 + ph * 9
    armL = -1.6 + sin(k) * 1.4
    armR = -1.6 + cos(k * 1.1) * 1.4
    outL = 0.8
    outR = -0.8
    legL = sin(k * 0.9) * 0.9
    legR = cos(k * 0.8) * 0.9
    kneeL = 0.6 + 0.5 * sin(k)
    kneeR = 0.6
  }
  const P = PIVOT
  S.x(3, P[3], elbowL)
  S.x(5, P[5], elbowR)
  S.x(10, P[5], st < 4.5 && st !== 2 ? elbowR * 0.3 : elbowR) // what is in the hand is held steady
  for (const b of LEFT) {
    S.x(b, P[2], armL)
    S.z(b, P[2], outL)
  }
  for (const b of RIGHT) {
    S.x(b, P[4], b === 10 && st === 0 ? 0 : armR)
    S.z(b, P[4], outR)
  }
  S.x(7, P[7], kneeL)
  S.x(9, P[9], kneeR)
  S.x(6, P[6], legL)
  S.x(7, P[6], legL)
  S.x(8, P[8], legR)
  S.x(9, P[8], legR)
  S.x(1, P[1], br * 0.05)
  for (const b of UPPER) S.x(b, P[0], lean)
  if (st === 6) for (const b of LEGS) S.x(b, P[0], lean * 0.9)
  S.push(S.ALL, 0, up, 0)
}
/**
 * look: { top, legs, skin, hair, shoes: colours; build: 0.8 thin .. 1.6 stout; skirt: colour (long coat or dress to the shin); hat: 'straw'|'cap'|'hard'|'scarf'|'beret'|'cone'|'top'|'chef'|'hood'; hatCol; apron, scarf, sash, beard: colours; bag: colour;
 *   hold: 'umbrella'|'tray'|'cane'|'easel'|'camera'|'flag'|'clipboard'|'roll'|'broom'|'fish'|'balloon'|'lantern'|'wrench'|'phone'; holdCol; extra: (sketch) => {} drawn on the trunk }
 */
export function drawFigure(g, look = {}) {
  const {
      top = 0x6f86a8,
      legs = 0x55586b,
      skin = 0xe8bd97,
      hair = 0x4a3a34,
      shoes = 0x3b3640,
      build = 1,
      skirt,
      hat,
      hatCol = 0xe2c27a,
      apron,
      scarf,
      sash,
      beard,
      bag,
      hold,
      holdCol = 0xc8402f
    } = look,
    B = build,
    pen = { w: 1, rank: 1, over: 0.02, wob: 0.6 }
  g.ink({ w: 1, rank: 1, over: 0.015, wob: 0.5 }, () => {
    g.bone(0, () => {
      const w = 0.17 * B
      g.lathe(
        [
          [w * 0.92, 0.9],
          [w * 0.86, 1.05],
          [w * 1.02, 1.25],
          [w * 1.08, 1.38],
          [w * 0.5, 1.46]
        ],
        top,
        { seg: 7, rings: [], lines: true, sides: 0 }
      )
      g.path(
        [
          [-w * 1.05, 1.4, 0.02],
          [-w * 0.95, 1.15, 0.06],
          [-w * 0.95, 0.9, 0.04]
        ],
        pen
      )
      g.path(
        [
          [w * 1.05, 1.4, 0.02],
          [w * 0.92, 1.12, 0.06],
          [w * 0.97, 0.9, 0.04]
        ],
        pen
      )
      g.line([-w * 0.9, 0.93, w * 0.6], [w * 0.9, 0.92, w * 0.6], pen)
      if (skirt !== undefined) {
        g.lathe(
          [
            [0.3 * B, 0.32],
            [0.24 * B, 0.65],
            [w * 0.95, 0.96]
          ],
          skirt,
          { seg: 7, rings: [0], sides: 0 }
        )
        g.line([-0.29 * B, 0.33, 0.05], [-w, 0.95, 0.05], pen)
        g.line([0.29 * B, 0.33, 0.05], [w, 0.95, 0.05], pen)
        g.line([0.05, 0.34, 0.29 * B], [0.02, 0.8, 0.2 * B], { ...pen, rank: 2 })
      }
      if (apron !== undefined)
        g.quad([-0.13 * B, 0.5, w + 0.07], [0.13 * B, 0.5, w + 0.07], [0.1 * B, 1.12, w + 0.03], [-0.1 * B, 1.12, w + 0.03], apron, {
          shard: 9
        })
      if (scarf !== undefined)
        g.lathe(
          [
            [0.1, 1.4],
            [0.11, 1.45],
            [0.085, 1.5]
          ],
          scarf,
          { seg: 6, rings: [1] }
        )
      if (sash !== undefined)
        g.lathe(
          [
            [w * 1.02, 0.96],
            [w * 1.04, 1.06]
          ],
          sash,
          { seg: 7, rings: [0, 1] }
        )
      if (bag !== undefined) {
        g.box(0.24 * B, 0.78, 0, 0.1, 0.24, 0.24, bag, { shard: 9, pen })
        g.line([0.24 * B, 1.02, 0], [-0.12, 1.42, 0.05], pen)
      }
      look.extra?.(g)
    })
    g.bone(1, () => {
      g.lathe(
        [
          [0.045, 1.45],
          [0.05, 1.5]
        ],
        skin,
        { seg: 5, lines: false }
      )
      g.blob(0, 1.62, 0.005, 0.1, 0.125, 0.105, skin, { rough: 0.05, seg: 7 })
      g.circle([0, 1.62, 0.01], 0.1, { axis: 'z', ry: 0.125, seg: 9, w: 1, over: 0 })
      if (hair !== null) g.blob(0, 1.665, -0.025, 0.112, 0.1, 0.105, hair, { rough: 0.2, seg: 6, leaves: 2, curl: 0.06 })
      g.line([-0.035, 1.63, 0.112], [-0.03, 1.615, 0.112], { w: 1.3, rank: 2, over: 0 })
      g.line([0.035, 1.63, 0.112], [0.03, 1.615, 0.112], { w: 1.3, rank: 2, over: 0 })
      g.line([0, 1.62, 0.12], [0.012, 1.585, 0.135], { w: 0.8, rank: 2, over: 0 })
      if (beard !== undefined) g.blob(0, 1.535, 0.06, 0.075, 0.08, 0.06, beard, { rough: 0.3, seg: 6, leaves: 2, curl: 0.05 })
      const H = {
        straw: [
          [0.27, 1.69],
          [0.12, 1.71],
          [0.1, 1.79],
          [0, 1.81]
        ],
        cone: [
          [0.33, 1.66],
          [0.02, 1.88],
          [0, 1.885]
        ],
        cap: [
          [0.115, 1.68],
          [0.118, 1.72],
          [0.07, 1.79],
          [0, 1.8]
        ],
        hard: [
          [0.15, 1.68],
          [0.125, 1.7],
          [0.115, 1.77],
          [0.05, 1.825],
          [0, 1.83]
        ],
        beret: [
          [0.1, 1.71],
          [0.155, 1.74],
          [0.1, 1.785],
          [0, 1.79]
        ],
        top: [
          [0.19, 1.71],
          [0.11, 1.72],
          [0.115, 1.95],
          [0, 1.955]
        ],
        chef: [
          [0.105, 1.71],
          [0.1, 1.82],
          [0.15, 1.9],
          [0.1, 1.97],
          [0, 1.98]
        ],
        scarf: [
          [0.125, 1.55],
          [0.132, 1.65],
          [0.1, 1.745],
          [0, 1.77]
        ],
        hood: [
          [0.14, 1.5],
          [0.14, 1.66],
          [0.09, 1.76],
          [0, 1.79]
        ]
      }[hat]
      if (H) {
        g.lathe(H, hatCol, { seg: 8, rings: [0, Math.min(1, H.length - 2)], z: hat === 'scarf' || hat === 'hood' ? -0.02 : 0 })
        if (hat === 'cap') g.box(0, 1.685, 0.13, 0.15, 0.015, 0.1, hatCol, { shard: 9, pen })
      }
    })
    const limb = (b, a, c, r0, r1, col) =>
      g.bone(b, () => {
        g.tube([a, c], [r0, r1], col, { seg: 5, lines: 2, pen })
      })
    for (const q of [1, -1]) {
      const u = q > 0 ? 2 : 4,
        l = q > 0 ? 6 : 8,
        k = 0.052 * (0.8 + 0.2 * B)
      limb(u, [q * 0.2 * (0.7 + 0.3 * B), 1.39, 0], [q * 0.25 * (0.7 + 0.3 * B), 1.12, 0], k, k * 0.85, top)
      limb(
        u + 1,
        [q * 0.25 * (0.7 + 0.3 * B), 1.12, 0],
        [q * 0.27 * (0.7 + 0.3 * B), 0.88, 0.02],
        k * 0.8,
        k * 0.65,
        look.sleeves === false ? skin : top
      )
      g.bone(u + 1, () => g.blob(q * 0.272 * (0.7 + 0.3 * B), 0.85, 0.02, 0.035, 0.05, 0.035, skin, { seg: 5 }))
      limb(l, [q * 0.1, 0.94, 0], [q * 0.1, 0.48, 0.005], 0.082, 0.062, legs)
      limb(l + 1, [q * 0.1, 0.48, 0.005], [q * 0.1, 0.06, 0], 0.058, 0.045, look.shorts ? skin : legs)
      g.bone(l + 1, () => g.box(q * 0.1, 0, 0.045, 0.09, 0.08, 0.24, shoes, { shard: 9, pen }))
    }
    if (hold)
      g.bone(10, () => {
        const x = -0.27,
          c = holdCol,
          stick = (a, b) => g.line(a, b, { w: 1.8, rank: 1, over: 0 })
        if (hold === 'umbrella') {
          stick([x, 0.8, 0.06], [x + 0.08, 2.15, 0.12])
          g.lathe(
            [
              [0.62, 1.93],
              [0.45, 2.1],
              [0.2, 2.2],
              [0, 2.23]
            ],
            c,
            { x: x + 0.08, z: 0.12, seg: 8, rings: [0], sides: 5 }
          )
        } else if (hold === 'tray') {
          g.lathe(
            [
              [0.2, 1.28],
              [0.21, 1.3],
              [0, 1.3]
            ],
            c,
            { x: x - 0.02, z: 0.2, seg: 8, rings: [1] }
          )
          g.lathe(
            [
              [0.03, 1.3],
              [0.045, 1.42],
              [0.0, 1.42]
            ],
            0xffffff,
            { x: x - 0.06, z: 0.2, seg: 6 }
          )
        } else if (hold === 'cane') stick([x, 0.86, 0.1], [x, 0.01, 0.2])
        else if (hold === 'broom') {
          stick([x, 1.35, 0.1], [x, 0.2, 0.3])
          g.box(x, 0, 0.32, 0.3, 0.2, 0.08, c, { shard: 9, pen })
        } else if (hold === 'camera' || hold === 'phone') {
          g.box(x + 0.27, 1.5, 0.27, hold === 'phone' ? 0.08 : 0.15, 0.1, hold === 'phone' ? 0.02 : 0.08, 0x3a3a44, { shard: 9, pen })
        } else if (hold === 'clipboard') g.box(x + 0.06, 1.0, 0.2, 0.24, 0.32, 0.02, c, { shard: 9, pen })
        else if (hold === 'roll')
          g.tube(
            [
              [x, 0.75, 0.05],
              [x - 0.02, 1.5, 0.12]
            ],
            0.045,
            0xffffff,
            { seg: 6, lines: 2, pen }
          )
        else if (hold === 'flag') {
          stick([x, 0.8, 0.08], [x, 2.3, 0.08])
          g.material('cloth', () =>
            g.quad([x, 1.85, 0.08], [x + 0.62, 1.85, 0.12], [x + 0.62, 2.28, 0.12], [x, 2.28, 0.08], c, { both: true, shard: 0.3 })
          )
          g.path(
            [
              [x, 1.85, 0.08],
              [x + 0.62, 1.85, 0.12],
              [x + 0.62, 2.28, 0.12],
              [x, 2.28, 0.08]
            ],
            pen
          )
        } else if (hold === 'balloon') {
          g.path(
            [
              [x, 0.88, 0.05],
              [x - 0.05, 1.6, 0.08],
              [x, 2.2, 0.05]
            ],
            pen
          )
          g.blob(x, 2.42, 0.05, 0.2, 0.25, 0.2, c, { rough: 0.03, seg: 8 })
        } else if (hold === 'lantern') {
          stick([x, 0.86, 0.05], [x, 0.7, 0.2])
          g.material('lamp', () =>
            g.lathe(
              [
                [0.06, 0.4],
                [0.12, 0.48],
                [0.12, 0.6],
                [0.06, 0.68]
              ],
              c,
              { x, z: 0.2, seg: 7 }
            )
          )
        } else if (hold === 'fish') {
          g.blob(x, 0.6, 0.08, 0.05, 0.24, 0.09, c, { rough: 0.05, seg: 6 })
          g.line([x, 0.36, 0.08], [x, 0.28, 0.16], pen)
        } else if (hold === 'wrench') stick([x, 0.62, 0.1], [x, 1.02, 0.1])
        else if (hold === 'easel') {
          for (const [a, b] of [
            [-0.35, 0.75],
            [0.35, 0.75],
            [0, 1.15]
          ])
            stick([a, 0, b], [0, 1.6, 0.85])
          g.quad([-0.3, 0.85, 0.82], [0.3, 0.85, 0.82], [0.3, 1.35, 0.85], [-0.3, 1.35, 0.85], 0xffffff, { both: true, shard: 9 })
          g.path(
            [
              [-0.3, 0.85, 0.83],
              [0.3, 0.85, 0.83],
              [0.3, 1.35, 0.86],
              [-0.3, 1.35, 0.86]
            ],
            { ...pen, closed: true }
          )
        }
      })
  })
}
export const WARDROBE = {
  stroller: { top: 0xc87f5a, legs: 0x5b6478 },
  lady: { top: 0xb8566a, skirt: 0xb8566a, hat: 'straw', bag: 0xe2c27a },
  gent: { top: 0x54607c, legs: 0x3f4458, hat: 'beret', hatCol: 0x3d3a48, hold: 'cane', build: 1.2 },
  kid: { top: 0xe2b23e, legs: 0x4a79b0, shorts: true, hold: 'balloon' },
  photographer: { top: 0x7a8f6a, legs: 0x6b6358, hat: 'cap', hatCol: 0x7a8f6a, hold: 'camera' }
}
