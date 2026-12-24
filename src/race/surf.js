import { clamp } from '../core/math.js'
import { Loose } from './tools/paper.js'

/** Metres of street to one splash, and seconds from its first drop to its last. */
const PIECE = 3.1,
  UP = 1.05,
  /** No more waves than this at the same time, and no more splashes on one side of any of them. */
  WAVES = 2,
  MOST = 30,
  /** The spikes of one splash: where each stands (in halves of its width), how far it leans, how tall it is. */
  SPIKES = [
    [-0.75, -0.42, 0.62],
    [-0.3, -0.12, 0.92],
    [0.15, 0.2, 1],
    [0.65, 0.55, 0.7]
  ],
  /** What it is painted with, on a sheet that has no coloured pencils of its own. */
  HUES = [0, 0xd8412f, 0x2f6fb5, 0xf2b21b, 0x3f9a5a, 0xe8468c]
export const huesOf = (map) => (map.theme?.accents?.length > 4 ? map.theme.accents : HUES)
/** Always the same number for the same splash: no two are alike. */
const rag = (a, b) => {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/**
 * Where a wave of colour runs down the street (Session._wave), it shoots up on both sides of the road: as if somebody had driven through a puddle of paint. The road between them stays free, for somebody is sliding on it.
 * They are drawn on the paper and with the pens of the sheet, like the tools, and written anew for every picture from nothing but the clock: UNDO takes them back, and the flip-book has them too.
 */
export class Surf {
  constructor(S) {
    this.S = S
    this.L = new Loose(S.page, WAVES * MOST * 2 * 12, WAVES * MOST * 2 * 14, { order: 1.65 })
    this.mat = S.page.ink?.splash ?? 0 // some styles have a better material for this than plain paper
    this.L.blank() // so that the graphics card has it ready
    this.L.end()
    this.on = true
  }
  frame(t) {
    const { S, L } = this,
      list = S.waves
    L.begin()
    let n = 0
    for (let i = list.length; i-- && n < WAVES; ) {
      const f = list[i],
        age = t - f.t
      if (age < 0) continue
      if (age > 8) break // (they are in the order in which they began)
      if (f.tall > 0.7 && this._draw(f, age)) n++
    }
    if (n || this.on) L.end()
    this.on = n > 0
  }
  /** One wave, age seconds after it left the car. Is there anything of it to be seen? */
  _draw(f, age) {
    const { S } = this,
      run = (f.r * 0.75) / f.dt,
      all = f.n * f.r * 0.75,
      head = age * run,
      long = Math.max(PIECE, (run * UP) / MOST), // a very fast one has them farther apart
      from = Math.max(1, Math.floor((head - run * UP) / long)),
      to = Math.min(Math.ceil(head / long), Math.floor(all / long)),
      hues = huesOf(S.map)
    if (from > to) return false
    for (const side of [1, -1])
      for (let a = from; a <= to; a++) {
        const r = rag(a, side),
          far = (a + (rag(a, side * 3) - 0.5) * 0.7) * long,
          u = (age - far / run - r * 0.1) / (UP * (0.72 + 0.28 * r)) // 0: it is just coming past here, 1: the last drop is down
        if (u <= 0 || u >= 1) continue
        const tall = f.tall * (0.38 + 0.85 * r * r) * clamp(far / 12, 0.3, 1) * clamp((all - far) / 26, 0.2, 1)
        this._splash(
          S._along(f, far, 0, _p),
          f.s === null ? 1 : f.way,
          side,
          tall,
          u,
          r,
          hues[1 + (((a >> 2) + (r > 0.8 ? 1 : 0) + (side > 0 ? 2 : 0)) % 4)],
          long,
          a
        )
      }
    return true
  }
  /**
   * One splash, the way they are drawn in comics: a crown of curved spikes that shoot up out of one spot. Past their highest point they let go of the ground, and what is left are drops.
   * p: the middle of the road there. tall: so high it gets. u: 0 to 1, how far it is through its life. r: its own number.
   */
  _splash(p, way, side, tall, u, r, hue, long, seed) {
    const L = this.L,
      co = Math.cos(p.yaw),
      si = Math.sin(p.yaw),
      ox = co * side, // outward
      oz = -si * side,
      ax = si * way, // and the way it runs
      az = co * way,
      off = (p.w ?? 9) / 2 + 0.8 + r * 1.5,
      x = p.x + ox * off,
      z = p.z + oz * off,
      y = (p.y ?? this.S.ground.land(x, z)) - 0.12,
      eye = this.S.cam.position,
      late = clamp((u - 0.4) / 0.5), // how far it has come apart
      up = tall * (u < 0.45 ? 1 - (1 - u / 0.45) ** 2 : 1 - 0.3 * ((u - 0.45) / 0.55) ** 2), // up in no time; what comes down are drops
      wide = Math.min(1.5, long * 0.42) * clamp(up / 1.2, 0.2, 1),
      n = [-ox * 0.85, 0.5, -oz * 0.85]
    if (Math.hypot(x - eye.x, z - eye.z) < 4 + tall) return // nothing goes off right in front of the reader: somebody has to see where they are going
    for (let i = 0; i < SPIKES.length; i++) {
      const [b, tilt, share] = SPIKES[i],
        q = rag(seed, i * 5 + side),
        h = up * share * (0.7 + 0.5 * q),
        lean = tilt + 0.25 + 0.35 * u + (q - 0.5) * 0.3, // all of them a little the way it runs
        thick = (0.12 + 0.13 * h) * (1 - 0.8 * late),
        /** k: how far up it. e: -1 and 1 are its two edges. */
        at = (k, e) => {
          const w = thick * e * (1 - k) ** 0.75 * (1 + 0.5 * k),
            fore = b * wide + h * (lean * 0.55 * k + lean * 0.75 * k * k) + w,
            out = h * (0.12 + 0.35 * u) * k * k + (i % 2) * 0.25
          return [x + ox * out + ax * fore, y + h * (k - 0.13 * k ** 4), z + oz * out + az * fore]
        }
      if (late < 1 && h > 0.12) {
        const foot = 0.85 * late * late, // it leaves the ground
          K = [0, 0.38, 0.7, 0.98].map((k) => foot + (0.98 - foot) * k),
          A = K.map((k) => at(k, -1)),
          B = K.map((k) => at(k, 1))
        for (let j = 0; j < 3; j++)
          L.quad(
            A[j],
            B[j],
            B[j + 1],
            A[j + 1],
            n,
            hue,
            0.56 - 0.05 * j - 0.05 * (i % 2),
            [
              [b - 0.3, K[j] * tall, 0],
              [b + 0.3, K[j] * tall, 0],
              [b + 0.3, K[j + 1] * tall, 0],
              [b - 0.3, K[j + 1] * tall, 0]
            ],
            this.mat
          )
        if (h > 0.4) {
          L.path([A[0], A[2], A[3]], 1.2, { wob: 0.5, seed: seed * 7 + side + i })
          L.line(B[1], B[3], 1.2, { wob: 0.5, seed: seed * 13 + side + i })
        }
      }
      // what lets go of the tip flies on by itself
      if (u < 0.22 || i === 0) continue
      const s = u - 0.22,
        tip = at(0.97, 0),
        go = s * tall * (0.8 + 0.7 * q),
        d = (0.08 + 0.16 * rag(seed, i + 13)) * Math.min(1.8, 0.4 + tall * 0.3) * Math.min(1, s * 9) * (1 - 0.55 * late),
        X = tip[0] + ax * go * (lean + 0.4) + ox * go * 0.45,
        Y = Math.max(y + 0.05, tip[1] + go * 1.15 - tall * 2.3 * s * s),
        Z = tip[2] + az * go * (lean + 0.4) + oz * go * 0.45
      // a drop: round below, pointed above
      L.quad(
        [X - ax * d, Y, Z - az * d],
        [X, Y - d * 0.95, Z],
        [X + ax * d, Y, Z + az * d],
        [X, Y + d * 1.7, Z],
        n,
        hue,
        0.42,
        null,
        this.mat
      )
    }
  }
  dispose() {
    this.L.dispose()
  }
}
const _p = {}
