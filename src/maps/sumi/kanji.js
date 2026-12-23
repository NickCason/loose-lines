// Calligraphy: four words as my own stroke paths, in a box 0..100 (y up). Each stroke: [width, dryness, x,y, x,y ...].
import { mark } from './brush.js'
export const KANJI = {
  toge: [
    [9, 0.2, 19, 88, 18, 40],
    [8, 0.3, 5, 68, 6, 38, 36, 40],
    [8, 0.3, 35, 70, 35, 32],
    [10, 0.2, 66, 96, 66, 60],
    [8, 0.5, 67, 79, 88, 80],
    [9, 0.6, 42, 58, 94, 60],
    [9, 0.5, 46, 46, 94, 48],
    [11, 0.9, 69, 47, 69, 2],
    [9, 0.4, 74, 34, 88, 22]
  ],
  sumi: [
    [8, 0.2, 27, 95, 28, 66],
    [8, 0.3, 27, 94, 73, 95, 71, 66],
    [6, 0.4, 30, 81, 70, 82],
    [7, 0.4, 28, 68, 71, 69],
    [9, 0.2, 50, 94, 50, 47],
    [7, 0.4, 26, 57, 74, 58],
    [9, 0.6, 12, 46, 88, 48],
    [8, 0.2, 22, 40, 14, 29],
    [8, 0.2, 40, 40, 38, 31],
    [8, 0.2, 57, 40, 60, 31],
    [9, 0.2, 76, 41, 86, 30],
    [7, 0.4, 26, 19, 74, 20],
    [9, 0.2, 50, 30, 50, 3],
    [11, 0.9, 6, 2, 94, 4]
  ],
  kiri: [
    [8, 0.4, 20, 95, 80, 96],
    [8, 0.2, 12, 85, 9, 66],
    [8, 0.4, 12, 84, 90, 85, 84, 70],
    [8, 0.2, 50, 95, 50, 60],
    [6, 0.2, 26, 78, 38, 74],
    [6, 0.2, 25, 68, 37, 64],
    [6, 0.2, 62, 78, 74, 74],
    [6, 0.2, 62, 68, 75, 64],
    [7, 0.3, 10, 54, 40, 54, 27, 43],
    [7, 0.2, 18, 47, 28, 40],
    [8, 0.5, 5, 34, 46, 36, 40, 27],
    [8, 0.5, 26, 35, 26, 2, 19, 6],
    [7, 0.8, 24, 28, 6, 12],
    [7, 0.4, 62, 58, 50, 42],
    [7, 0.4, 58, 50, 88, 51],
    [8, 0.8, 78, 50, 66, 34, 48, 27],
    [8, 0.6, 60, 45, 76, 34, 95, 28],
    [8, 0.4, 52, 20, 86, 21, 80, 2, 72, 5],
    [9, 0.9, 68, 30, 64, 14, 46, 0]
  ],
  haya: [
    [8, 0.5, 38, 84, 92, 86],
    [8, 0.2, 44, 71, 46, 50],
    [8, 0.3, 44, 70, 86, 71, 83, 51],
    [6, 0.4, 46, 53, 84, 54],
    [11, 0.4, 65, 97, 65, 17],
    [9, 0.8, 62, 49, 50, 34, 36, 25],
    [9, 0.6, 68, 48, 80, 34, 92, 27],
    [10, 0.2, 12, 88, 24, 76],
    [9, 0.3, 6, 57, 25, 58, 15, 38, 25, 30, 14, 14],
    [14, 1, 4, 18, 24, 12, 56, 5, 98, 6]
  ],
  yama: [
    [12, 0.3, 50, 92, 50, 18],
    [10, 0.4, 14, 62, 15, 16, 86, 18],
    [10, 0.6, 86, 66, 86, 8]
  ],
  one: [[16, 1, 2, 48, 30, 54, 70, 50, 98, 54]]
}
/** Write one character in the XY plane of the frame, S metres high, standing on y = 0, reading from +Z. fat: heavier brush. */
export function kanji(g, name, S, { fat = 1.25, tone = 1, color = 'ink', both = true, z = 0 } = {}) {
  const k = S / 100
  KANJI[name].forEach(([w, dry, ...c], i) => {
    const P = []
    for (let j = 0; j < c.length; j += 2) P.push([(c[j] - 50) * k, c[j + 1] * k, z + i * 0.012 * k * 10])
    const W = w * fat * k
    mark(g, P, (t) => W * (1.12 - 0.3 * Math.sin(Math.min(1, t * 1.6) * 3.14159) * 0.7 - 0.15 * t), {
      tone,
      color,
      both,
      dry: dry * 0.8,
      m: P.length > 2 ? 4 * (P.length - 1) : 3,
      strips: W > 0.8 ? 5 : 3
    })
  })
}
/** The same, written small with the pen's own strokes (signs, banners, seals). */
export function kana(g, name, S, x, y, z, o = {}) {
  const k = S / 100
  for (const [w, , ...c] of KANJI[name]) {
    const P = []
    for (let j = 0; j < c.length; j += 2) P.push([x + (c[j] - 50) * k, y + c[j + 1] * k, z])
    g.path(P, { w: Math.min(6, w * k * 9), rank: 1, over: 0, wob: 0.6, ...o })
  }
}
/** A red seal: pressed on whatever stands there, S metres square. Always red, painted or not. */
export function seal(g, S, name = 'yama') {
  const n = Math.max(5, Math.round(S * 3.2)),
    r = g.r
  g.quad([-S / 2, 0, -0.03], [S / 2, 0, -0.03], [S / 2, S, -0.03], [-S / 2, S, -0.03], 'red', { both: true, tone: -0.2, shard: S })
  for (let i = 0; i <= n; i++) {
    const y = (i / n) * S
    g.line([-S / 2 - r() * 0.05 * S, y, 0], [S / 2 + r() * 0.05 * S, y + (r() - 0.5) * 0.06 * S, 0], {
      color: 1,
      w: 6,
      rank: 0,
      over: 0.03,
      wob: 0.6
    })
  }
  g.ink({ color: 5 }, () => kana(g, name, S * 0.72, 0, S * 0.14, 0.06, { color: 5, w: Math.min(6, S * 2.2) }))
}
