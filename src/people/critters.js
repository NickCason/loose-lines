import { hash2, rng, smooth } from '../core/math.js'
import { Actors, capture } from '../ink/actors.js'

/** Birds and bats: a body and two wings, a few strokes each. Bones: 0 body, 1 left wing, 2 right wing. Drawn 1 m long, facing +Z. */
export const KINDS = {
  gull: { body: 0xffffff, wing: 0xdfe5ea, tip: 0x4a4a55, beak: 0xe8a23a, size: 0.62, flap: 7 },
  pigeon: { body: 0xaab2c4, wing: 0x8c95ab, tip: 0x5a6074, beak: 0xd08a6a, size: 0.42, flap: 13 },
  crow: { body: 0x35333e, wing: 0x2b2a34, tip: 0x1d1c24, beak: 0x4a4650, size: 0.52, flap: 9 },
  swallow: { body: 0x4a5a86, wing: 0x3c4a74, tip: 0x26304e, beak: 0x3a3a44, size: 0.34, flap: 16 },
  crane: { body: 0xffffff, wing: 0xf4f2ee, tip: 0x26262e, beak: 0x6a6458, size: 1.35, flap: 3.4, legs: true, neck: true, cap: 0xd2402c },
  bat: { body: 0x3a4a6e, wing: 0x4f659a, tip: 0x2a3654, beak: 0x2a3654, size: 0.46, flap: 14 }
}
function drawBird(g, k) {
  const p = { w: 1.1, rank: 1, over: 0.01, wob: 0.5 }
  g.ink(p, () => {
    g.bone(0, () => {
      g.lathe(
        [
          [0.01, -0.42],
          [0.1, -0.2],
          [0.15, 0.05],
          [0.1, 0.26],
          [0.02, 0.36]
        ],
        k.body,
        { seg: 6, lines: false }
      )
    })
    g.bone(0, () => {
      g.at({ x: 0, y: 0.16, z: 0, pitch: Math.PI / 2 }, () =>
        g.lathe(
          [
            [0.02, -0.46],
            [0.13, -0.18],
            [0.15, 0.08],
            [0.07, 0.32],
            [0.01, 0.4]
          ],
          k.body,
          { seg: 7, rings: [1, 3], sides: 2 }
        )
      )
      if (k.neck) {
        g.path(
          [
            [0, 0.2, 0.34],
            [0, 0.42, 0.5],
            [0, 0.66, 0.5],
            [0, 0.72, 0.62]
          ],
          { w: 2.4 }
        )
        g.blob(0, 0.72, 0.6, 0.05, 0.05, 0.08, k.body, { seg: 5 })
        if (k.cap) g.blob(0, 0.765, 0.585, 0.035, 0.03, 0.045, k.cap, { seg: 5 })
        g.line([0, 0.71, 0.67], [0, 0.68, 0.86], { w: 1.8 })
      } else {
        g.blob(0, 0.25, 0.36, 0.085, 0.085, 0.1, k.body, { seg: 6 })
        g.face(
          [
            [-0.025, 0.24, 0.44],
            [0.025, 0.24, 0.44],
            [0, 0.22, 0.55]
          ],
          k.beak,
          { both: true }
        )
      }
      g.quad([-0.09, 0.15, -0.36], [0.09, 0.15, -0.36], [0.13, 0.13, -0.62], [-0.13, 0.13, -0.62], k.wing, { both: true, shard: 9 })
      for (const q of [-1, 1]) g.line([q * 0.09, 0.15, -0.36], [q * 0.13, 0.13, -0.62])
      if (k.legs) for (const q of [-1, 1]) g.line([q * 0.05, 0.1, -0.1], [q * 0.05, -0.55, -0.05], { w: 1.5 })
    })
    for (const q of [1, -1])
      g.bone(q > 0 ? 1 : 2, () => {
        const a = [q * 0.08, 0.2, 0.2],
          b = [q * 0.55, 0.24, 0.22],
          c = [q * 1.02, 0.2, -0.08],
          d = [q * 0.6, 0.2, -0.16],
          e = [q * 0.08, 0.18, -0.2],
          T = (x, y, z, col) => g.face(q > 0 ? [x, y, z] : [x, z, y], col, { both: true, shard: 9 })
        T(a, e, b, k.wing)
        T(b, e, d, k.wing)
        T(b, d, c, k.tip)
        g.path([a, b, c], { w: 1.6 })
        g.path([c, d, e], {})
        g.line(b, d, { rank: 2 })
      })
  })
}
const POSE = /* glsl */ `
vec3 pose(vec3 p, int b, float st, float age, float ph) {
  if (b == 1 || b == 2) {
    float q = b == 1 ? 1. : -1., f = st > .5 ? sin(uTime * iC.x + ph * 6.28) * (.55 + .25 * sin(uTime * .9 + ph * 9.)) + .12 : -1.25;
    vec3 o = vec3(q * .07, .19, 0.);
    if (st < .5) {
      p -= o;
      p = ry(p, q * 1.05);
      p += o;
    }
    p = rz(p, o, q * f);
  }
  if (st < .5) p.y += .03 * abs(sin(uTime * 2.1 + ph * 40.)) * step(.85, fract(uTime * .13 + ph));
  return p;
}
`

/** Birds that sit about, take off when a car comes near, circle and come home. Where they are is a function of when they were scared, so UNDO brings them back. */
export class Flocks {
  constructor(page, data, ground) {
    this.log = []
    this.events = []
    const list = (this.birds = []),
      kinds = []
    const r = rng(31)
    for (const f of data.flocks || []) {
      const K = KINDS[f.kind] || KINDS.gull
      let m = kinds.indexOf(f.kind)
      if (m < 0) m = kinds.push(f.kind) - 1
      const n = f.roost ? Math.min(f.n || f.roost.length, f.roost.length) : f.n || 6
      for (let i = 0; i < n; i++) {
        const a = r() * 6.283,
          d = Math.sqrt(r()) * (f.r ?? 3),
          h = f.roost
            ? f.roost[i]
            : [f.x + Math.cos(a) * d, f.y ?? ground.land(f.x + Math.cos(a) * d, f.z + Math.sin(a) * d) + 0.02, f.z + Math.sin(a) * d]
        list.push({
          m,
          id: list.length,
          h,
          yaw: r() * 6.283,
          sc: K.size * r.range(0.85, 1.15),
          flap: K.flap * r.range(0.85, 1.15),
          ph: r(),
          at: f.flying ? -r() * 60 : -1,
          fly: !!f.flying,
          scare: (f.scare ?? 13) * r.range(0.7, 1.25),
          up: (f.up ?? 9) * r.range(0.6, 1.4),
          wide: (f.wide ?? 16) * r.range(0.6, 1.4),
          long: r.range(9, 16),
          dir: r.sign(),
          legs: K.legs ? 0.55 * K.size : 0
        })
      }
    }
    this.n = list.length
    if (!this.n) return
    this.actors = new Actors(
      page,
      kinds.map((k) => ({
        model: capture((g) => drawBird(g, KINDS[k] || KINDS.gull), {}, 4),
        count: list.filter((b) => kinds[b.m] === k).length
      })),
      { critter: { piv: [[0, 0, 0], [0.07, 0.19, 0], [-0.07, 0.19, 0], ...Array(8).fill([0, 0, 0])], pose: POSE } }
    )
    this.by = kinds.map((_, m) => list.filter((b) => b.m === m))
  }
  /** cars, and bangs: [[x, z]...] things that just broke */
  step(t, cars, bangs) {
    if (!this.n) return
    for (const b of this.birds) {
      if (b.fly) continue
      const way = b.away
      if (b.at >= 0) {
        if (t - b.at > b.long + 0.5) {
          this.log.push({ t, b, was: b.at, way })
          b.at = -1
        }
        continue
      }
      let go = false
      for (const c of cars)
        if (
          c.speed > 3 &&
          Math.abs(c.x - b.h[0]) < b.scare &&
          Math.abs(c.z - b.h[2]) < b.scare &&
          Math.hypot(c.x - b.h[0], c.z - b.h[2]) < b.scare
        ) {
          go = true
          b.away = Math.atan2(b.h[0] - c.x + c.vx * 0.3, b.h[2] - c.z + c.vz * 0.3)
          break
        }
      if (!go)
        for (const e of bangs)
          if (Math.hypot(e[0] - b.h[0], e[1] - b.h[2]) < b.scare * 1.6) {
            go = true
            b.away = Math.atan2(b.h[0] - e[0], b.h[2] - e[1])
            break
          }
      if (go) {
        b.at = t + hash2(b.id, 3) * 0.35
        this.log.push({ t, b, was: -1, way })
        if (!this.last || t - this.last > 0.5) {
          this.last = t
          this.events.push({ type: 'flutter', x: b.h[0], y: b.h[1], z: b.h[2] })
        }
      }
    }
  }
  frame(t, x, z, fx, fz) {
    if (!this.n) return
    const A = this.actors
    this.by.forEach((list, m) => {
      let k = 0
      for (const b of list) {
        const s = b.at < 0 && !b.fly ? -1 : t - b.at,
          up = s >= 0
        let px = b.h[0],
          py = b.h[1] + b.legs,
          pz = b.h[2],
          yaw = b.yaw
        if (up) {
          const T = b.fly ? 1e9 : b.long,
            e = b.fly ? 1 : smooth(0, T * 0.28, s) * (1 - smooth(T * 0.68, T, s)),
            w = (s / 5.2) * b.dir + b.ph * 6.28,
            w0 = b.fly ? 0 : b.ph * 6.28,
            away = b.away || 0,
            r = b.wide,
            X = (q, ee) => b.h[0] + Math.sin(away) * r * 0.7 * ee + (Math.sin(q) - (b.fly ? 0 : Math.sin(w0))) * r * ee,
            Z = (q, ee) => b.h[2] + Math.cos(away) * r * 0.7 * ee + (Math.cos(q) - (b.fly ? 0 : Math.cos(w0))) * r * ee
          px = X(w, e)
          pz = Z(w, e)
          py += b.up * e + Math.sin(s * 1.3 + b.ph * 9) * 0.6 * e
          const s2 = s + 0.12,
            e2 = b.fly ? 1 : smooth(0, T * 0.28, s2) * (1 - smooth(T * 0.68, T, s2)),
            w2 = (s2 / 5.2) * b.dir + b.ph * 6.28,
            dx = X(w2, e2) - px,
            dz = Z(w2, e2) - pz
          yaw = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : yaw
          if (!b.fly && s > T) {
            px = b.h[0]
            py = b.h[1] + b.legs
            pz = b.h[2]
          }
        }
        const dx = px - x,
          dz = pz - z
        if (dx * dx + dz * dz > 22500 || dx * fx + dz * fz < -6) continue
        A.set(m, k++, [px, py, pz, yaw], [up ? 1 : 0, 0, b.ph, b.sc], [b.flap, 0, 0, b.ph * 50])
      }
      A.count(m, k)
      if (k) A.flush(m)
    })
  }
  rewind(t) {
    while (this.log.length && this.log[this.log.length - 1].t > t) {
      const e = this.log.pop()
      e.b.at = e.was
      e.b.away = e.way
    }
  }
  reset() {
    this.last = 0
    this.rewind(-1e9)
    this.log.length = 0
    this.events.length = 0
  }
  dispose() {
    this.actors?.dispose()
  }
}
