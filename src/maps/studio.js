// The garage: a clean sheet with nothing on it but the car and its own dimensions.
/** Metres: nose, tail, front axle, rear axle, half the width. Names as in src/car/fleet.js. */
const CARS = {
  ray: [2.25, -2.25, 1.36, -1.28, 1.06],
  needle: [2.63, -3.12, 1.45, -1.45, 0.93],
  brick: [2.05, -2.3, 1.29, -1.29, 0.99],
  h4: [2.48, -2.42, 1.24, -1.34, 0.96],
  h2: [2.33, -2.5, 1.34, -1.22, 0.97],
  hb: [2.46, -2.41, 1.3, -1.16, 1.04],
  b2: [2.4, -2.21, 1.2, -1.18, 1.04],
  b6: [2.66, -2.52, 1.5, -1.22, 1.04]
}
let standing = 'ray'

export default {
  id: 'studio',
  name: 'The desk',
  seed: 9,
  music: 'menu',
  bounds: [-128, -128, 128, 128],
  pal: { ink: 0x3a3a46, red: 0xc8402f },
  theme: {
    medium: 0,
    sun: [0.46, 0.8, 0.42],
    paper: 0xf7f2e6,
    ink: 0x2d2a36,
    haze: 0xffffff,
    skyTop: 0xe9edf0,
    skyLow: 0xfffaf0,
    envTop: 0x5f7f98,
    envLow: 0xf3e6d0,
    envGround: 0x7c746c,
    fog: [26, 60],
    road: [0, 0, 0, 0],
    vignette: 0.75,
    surf: { asphalt: 0xfdfaf2 },
    wash: [0.3, 0.9, 0.12, 0.2],
    hatch: [11, 0.9, 0.4, 0.1],
    accents: [0, 0xc8402f, 0x2f5fa8, 0xe39a2e, 0x3f8a5a, 0xffffff, 0x8a8794, 0xd96a8f]
  },
  road: [
    [60, 0, 0, 10, 0, 'asphalt'],
    [42, 42, 0, 10],
    [0, 60, 0, 10],
    [-42, 42, 0, 10],
    [-60, 0, 0, 10],
    [-42, -42, 0, 10],
    [0, -60, 0, 10],
    [42, -42, 0, 10]
  ],
  start: 0,
  height: () => 0,
  surface: () => 'asphalt',
  /** Which car is standing here: its dimensions are on the paper, and everybody else's are under it. (null: no dimensions, somebody is drawing) */
  show(car) {
    standing = car
  },
  movers: {
    sizes: (t, since, p, o) => {
      if (p.car !== standing) o.y = -9
    }
  },
  build(w) {
    const g = w.s,
      y = 0.02,
      red = { w: 1.5, over: 0, color: 1, wob: 0.4 },
      thin = { w: 1.1, over: 0, color: 6, wob: 0.3 },
      flat = (x, z, yaw, fn) => g.at({ x, y, z, yaw, pitch: -Math.PI / 2 }, fn)
    const dim = (x0, z0, x1, z1, off) => {
      const dx = x1 - x0,
        dz = z1 - z0,
        l = Math.hypot(dx, dz),
        ux = dx / l,
        uz = dz / l,
        nx = -uz * off,
        nz = ux * off,
        A = [x0 + nx, y, z0 + nz],
        B = [x1 + nx, y, z1 + nz]
      g.line(A, B, red)
      for (const [p, s] of [
        [A, 1],
        [B, -1]
      ]) {
        g.line(p, [p[0] + (ux * s + uz * 0.35) * 0.22, y, p[2] + (uz * s - ux * 0.35) * 0.22], red)
        g.line(p, [p[0] + (ux * s - uz * 0.35) * 0.22, y, p[2] + (uz * s + ux * 0.35) * 0.22], red)
      }
      g.line([x0, y, z0], [x0 + nx * 1.1, y, z0 + nz * 1.1], thin)
      g.line([x1, y, z1], [x1 + nx * 1.1, y, z1 + nz * 1.1], thin)
      return [(A[0] + B[0]) / 2, (A[2] + B[2]) / 2]
    }
    g.ink({ rank: 0 }, () => {
      for (const [car, [nose, tail, front, rear, W]] of Object.entries(CARS)) {
        const mm = (v) => String(Math.round(v * 100) * 10),
          id = g.object({ moving: true, solid: false }, () => {
            const a = dim(W, tail, W, nose, -1.0)
            flat(a[0] + 0.22, a[1], Math.PI / 2, () => g.text(mm(nose - tail), 0, 0, 0, 0.34, { color: 1, w: 1.6 }))
            const b = dim(-W, rear, -W, front, 0.75)
            flat(b[0] - 0.22, b[1], -Math.PI / 2, () => g.text(mm(front - rear), 0, 0, 0, 0.3, { color: 1, w: 1.5 }))
            const c = dim(-W, tail, W, tail, -0.95)
            flat(c[0], c[1] - 0.12, Math.PI, () => g.text(mm(2 * W - 0.02), 0, 0, 0, 0.3, { color: 1, w: 1.5 }))
            for (const z of [front, rear]) {
              g.line([-2.7, y, z], [2.9, y, z], { ...thin, w: 0.9 })
              g.circle([0, y, z], 0.18, { ...thin, seg: 12 })
            }
          })
        w.mover(id, 'sizes', { pivot: [0, 0, 0], always: true, p: { car } })
      }
      g.line([0, y, -4], [0, y, 4.2], { ...thin, w: 0.9 })
      g.circle([0, y, 0], 5.4, { ...thin, seg: 44, w: 1 })
      g.circle([0, y, 0], 5.55, { ...thin, seg: 44, a1: 4.4, closed: false })
      for (let i = 0; i < 36; i++) {
        const t = (i / 36) * 6.283,
          r = i % 3 ? 5.28 : 5.1
        g.line([Math.sin(t) * r, y, Math.cos(t) * r], [Math.sin(t) * 5.4, y, Math.cos(t) * 5.4], thin)
      }
      flat(-3.6, 3.4, 0.5, () => g.text('NOT TO SCALE', 0, 0, 0, 0.42, { color: 1, w: 2 }))
    })
    w.spot('hero', [4, 1.6, 5], [0, 0.5, 0])
    w.spot('menu', [4, 1.6, 5], [0, 0.5, 0])
  }
}
