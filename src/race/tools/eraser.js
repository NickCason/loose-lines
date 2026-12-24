import { clamp } from '../../core/math.js'
import { OBJ_TEX } from '../../kit/world.js'

/**
 * The eraser rubs out the car ahead: its lines go, from nose to tail, and with them the engine. A pale ghost rolls on for two seconds, everybody drives through it, and then it is drawn in again.
 * Against the player it comes down on a place, not on a car: the place is marked on the road well before, and whoever is not there is not rubbed out.
 * With nobody ahead it rubs a gate into whatever stands in the way.
 */
export const odds = [0.9, 1]
/** So many seconds before it comes down on the player, the place is fixed. */
export const FIXED = 0.85
const FAR = 65,
  /** Seconds from the button to the rubbing, for a pencil and for the player. */
  SOON = 0.45,
  WARN = 1.6,
  PALE = 1.9,
  PALE_ME = 1.5,
  BACK = 0.55,
  /** The place: half its width and half its length. */
  W = 2.3,
  L = 4.2,
  GATE = 16

export function use(T, i, t) {
  const S = T.S,
    to = T.ahead(i, 5, FAR, (j) => !T.rubbed(j) && !T.flying(j) && !T.riding(j))
  if (to < 0) return gate(T, i, t)
  const me = T.person(to),
    comes = t + (me ? WARN : SOON),
    pale = me ? PALE_ME : PALE * T.wits.way(to).rubs
  T.tell(to, 'warn', { name: 'eraser', by: i, secs: WARN })
  return { to, comes, pale, hit: 0, place: null, end: comes + pale + BACK + 2.5 }
}
/** Nobody ahead: what stands in the way is rubbed out, as deep as a house. */
function gate(T, i, t) {
  const S = T.S,
    c = S.cars[i],
    way = T.way(i),
    s = Math.sin(way),
    k = Math.cos(way),
    first = T.sight.clear(c.x, c.y, c.z, way, 95, 1.3)
  if (first >= 95) return null
  const ids = [],
    seen = new Set(),
    at = (d) => t + 0.34 + Math.max(0, d - first) * 0.024
  for (let d = first - 1; d < first + GATE; d += 1.3) {
    const x = c.x + s * d,
      z = c.z + k * d,
      y = S.ground.at(x, z, c.y + 1, -1, _g).flat
    T.sight.around(x, z, 2.4, y + 0.1, y + 4.4, (id) => {
      if (!T.sight.hard(id) && !seen.has(id)) {
        seen.add(id)
        ids.push([at(d), id])
      }
      return false
    })
  }
  if (!ids.length) return null
  const x = c.x + s * first,
    z = c.z + k * first
  T.sound('rub', x, c.y, z)
  return { to: -1, comes: t + 0.34, gate: ids, x, y: c.y, z, yaw: way, deep: GATE, end: at(first + GATE) + 0.4 }
}
export function step(T, n, t, dt) {
  const S = T.S
  if (n.gate) {
    let k = 0
    for (const [at, id] of n.gate) if (at <= t && at > t - dt && rub(S, id, t)) k++
    if (k && n.gate[0][0] > t - dt) T.pop(n.by, 'A GATE', n.x, S.cars[n.by].y + 3, n.z, 120, 0.5)
    return
  }
  const c = S.cars[n.to]
  if (T.person(n.to) && !n.place && t >= n.comes - FIXED) {
    // here, and nowhere else
    T.set(n, 'place', { t, ...spot(S, c, FIXED) })
  }
  if (t < n.comes || n.done) return
  T.set(n, 'done', t)
  T.sound('rub', c.x, c.y, c.z)
  if (n.place) {
    const q = n.place,
      dx = c.x - q.x,
      dz = c.z - q.z,
      s = Math.sin(q.yaw),
      k = Math.cos(q.yaw)
    if (Math.abs(dx * s + dz * k) > L || Math.abs(dx * k - dz * s) > W) {
      T.pop(n.to, 'MISSED', c.x, c.y + 2, c.z, 100, 0.5)
      return
    }
  } else if (T.flying(n.to) || T.riding(n.to)) return
  T.set(n, 'hit', t)
  S.splint.burst(c.x, c.y + 0.9, c.z, 22, 2.4, c.vx * 0.7, 4, c.vz * 0.7, t)
  T.pop(n.by, 'RUBBED OUT', c.x, c.y + 2, c.z, 200, 0.5)
  T.tell(n.to, 'hurt', { name: 'eraser', by: n.by })
  T.remarks.hurt(n, n.to)
}
/** Where car c (or whatever it is drawn as) will be in `secs` seconds if it goes on along the road. */
export function spot(S, c, secs) {
  const R = S.road,
    q = R.nearest(c.x, c.z, -1, {}, c.y),
    along = c.vx * Math.sin(q.yaw) + c.vz * Math.cos(q.yaw),
    p = R.at(q.s + along * secs, clamp(q.d, 1.5 - q.w / 2, q.w / 2 - 1.5), {})
  return { x: p.x, y: p.y, z: p.z, yaw: p.yaw }
}
/** An engine that is not drawn does not push. */
export function hands(T, n, i, o) {
  if (n.to !== i || !n.hit || T.S.time > n.hit + n.pale) return
  o.throttle = 0
  o.boost = false
}
/** One drives straight through a ghost, and out of it again before it is solid. */
export function apart(T, n, i, j, t) {
  if (!n.hit || (n.to !== i && n.to !== j)) return false
  const C = T.S.cars
  return t < n.hit + n.pale + BACK || Math.hypot(C[i].x - C[j].x, C[i].z - C[j].z) < 5
}
/** How a car looks that is being rubbed out: gone from the nose up to this share of its length, and drawn again from the tail. [0, 0]: all there. */
export function pale(n, t) {
  if (!n?.hit || t < n.hit) return null
  const a = t - n.hit,
    b = a - n.pale
  if (b > BACK) return null
  _k[0] = clamp(a / 0.42)
  _k[1] = clamp(b / BACK)
  return _k
}
/** Object id is not broken, it is simply not there any more. What stood on it comes down. */
function rub(S, id, t) {
  const sol = S.solids
  if (sol.broken[id]) return false
  const T = S.data.tex,
    k = id * OBJ_TEX * 4
  sol.broken[id] = 1
  T[k + 3] = 2
  T[k + 16] = T[k + 17] = T[k + 18] = 0
  T[k + 19] = 1
  T[k + 20] = T[k + 22] = 0
  T[k + 21] = -900
  S.page.touch(id)
  S.page.shadowDirty = true
  sol.log.push({ t, i: id, a: 1 })
  sol._drop(id, t, [0, 0, 0], -1, 1)
  const o = id * 16,
    D = S.data.solids
  S.splint.burst(D[o], D[o + 14], D[o + 1], 8, 2, 0, 2, 0, t)
  return true
}
const _g = {},
  _k = [0, 0]
