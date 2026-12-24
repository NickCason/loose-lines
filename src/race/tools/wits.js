import { hash2, wrapPi } from '../../core/math.js'
import { GRADES } from '../rivals/index.js'
import { SLAP } from './ruler.js'

/**
 * What the five pencils do with their tools. Each has a temper: which tools it is fond of, how it earns them, and when it thinks the moment has come.
 *   likes    how much more often than the others it draws a tool (1 if it is not mentioned)
 *   gold     the slide it is proud of, in radians: nobody but the player has to reach the gold of the ring
 *   eager    how fast it earns while it slides like that; neat: how fast while it drives fast and does not slide at all
 *   waits    seconds it thinks before it uses anything
 *   rubs     how much of it an eraser can take away
 */
const NOBODY = { likes: {}, gold: 0.46, eager: 1, neat: 0, waits: 2, rubs: 1 },
  TEMPER = {
    '4H': { likes: { ruler: 7, ink: 0.15, pencil: 0.6, tape: 0.4, eraser: 0.6 }, gold: 0.3, eager: 0.5, neat: 0.19, waits: 2 },
    '2H': { likes: { plane: 3, pencil: 2, ink: 0.3, eraser: 0.4 }, gold: 0.24, eager: 0.42, neat: 0.07, waits: 2.4 },
    HB: { likes: { tape: 2.5, pencil: 1.6, ruler: 0.8 }, gold: 0.22, eager: 0.62, neat: 0.06, waits: 1.4 },
    '2B': { likes: { ink: 6, plane: 0.7, ruler: 0.5 }, gold: 0.22, eager: 0.4, neat: 0.04, waits: 1 },
    '6B': {
      likes: { eraser: 6, tape: 1.4, ruler: 0.3, plane: 0.35, pencil: 0.4 },
      gold: 0.28,
      eager: 0.26,
      neat: 0,
      waits: 0.8,
      rubs: 0.45
    }
  }
/** Things done to the player: never two within so many seconds, never at the start, never just before the line. */
const CALM = 13,
  EARLY = 9,
  LATE = 140

export class Wits {
  constructor(tools) {
    this.T = tools
    this.tick = 0
    this.straights = null
    this.ways = []
  }
  reset() {
    this.tick = 0
  }
  /** The temper of car i. */
  way(i) {
    return (this.ways[i] ??= { ...NOBODY, ...TEMPER[GRADES[i - this.T.people]?.id] })
  }
  likes(i, k) {
    return this.way(i).likes[k] ?? 1
  }
  /** Metres of road ahead of s that a ruler could lie on. */
  straight(s) {
    const R = this.T.S.road,
      G = 8
    if (!this.straights) {
      const n = Math.ceil(R.length / G)
      this.straights = new Float32Array(n)
      const a = {},
        b = {},
        p = {}
      for (let k = 0; k < n; k++) {
        R.at(k * G, 0, a)
        for (let far = 24; far < 230; far += 8) {
          R.at(k * G + far, 0, b)
          const dx = b.x - a.x,
            dz = b.z - a.z,
            l = Math.hypot(dx, dz)
          let ok = true
          for (let q = 8; q < far && ok; q += 8) {
            R.at(k * G + q, 0, p)
            ok = Math.abs((p.x - a.x) * dz - (p.z - a.z) * dx) / l < p.w / 2 - 2
          }
          if (!ok) break
          this.straights[k] = far
        }
      }
      this.longest = Math.max(...this.straights)
    }
    const n = this.straights.length
    return this.straights[((Math.floor(s / G) % n) + n) % n]
  }
  /** How much of the road has a straight of at least so many metres ahead of it, 0 to 1. */
  share(far) {
    this.straight(0)
    return this.straights.filter((l) => l >= far).length / this.straights.length
  }
  /** May anything be done to person i now? */
  mercy(i, t) {
    const S = this.T.S
    if (S.cars[i].nanny) return false // never to somebody who is four
    if (S.raceT < EARLY || this.T.seat(i).done || (S.mode === 'race' && S.laps * S.L - S.cars[i].prog < LATE)) return false
    if (this.T.rubbed(i) || this.T.inked(i)) return false
    for (let k = this.T.log.length - 1; k >= 0; k--) {
      const n = this.T.log[k]
      if (t - n.t > CALM) break
      if (n.to === i && n.by !== i) return false
    }
    return true
  }
  step(t) {
    if (++this.tick % 12) return
    const { T } = this,
      C = T.S.cars
    for (let i = T.people; i < C.length; i++) {
      const name = T.hand[i]
      if (!name || C[i].fin) continue
      const got = this._since(i),
        w = this.way(i)
      if (t - got < w.waits * (0.7 + 0.6 * hash2(i, Math.round(got)))) continue
      if (this[name](i, t, t - got)) T.use(C[i])
    }
  }
  _since(i) {
    const L = this.T.log
    for (let k = L.length - 1; k >= 0; k--) if (L[k].what === 'give' && L[k].by === i) return L[k].t
    return 0
  }
  /** Straight enough ahead? */
  _calm(c, far) {
    const R = this.T.S.road
    for (let d = 0; d <= far; d += 8) if (Math.abs(R.at(c.s + d, 0, _p).k) > 0.016) return false
    return true
  }

  // ---- is this the moment? One question per tool; had: seconds in the hand
  ruler(i, t, had) {
    const c = this.T.S.cars[i],
      l = this.straight(c.s + c.speed * SLAP),
      off = Math.abs(wrapPi(this.T.way(i) - c.c.yaw))
    if (off > 0.12 || c.slide) return false
    // 4H keeps it for the one straight, the others for the next good one
    return l >= (this.way(i).likes.ruler > 3 ? this.longest * 0.86 : had > 20 ? 90 : 150)
  }
  pencil(i, t, had) {
    const { T } = this,
      c = T.S.cars[i]
    if (!this._calm(c, 44) || c.slide || c.speed < 20) return false
    return T.ahead(i, 16, 40, (j) => Math.abs(T.S.cars[j].d - c.d) < 3) >= 0 || had > 14
  }
  /** Where the road goes back and forth, the air is shorter. */
  plane(i, t, had) {
    const R = this.T.S.road,
      c = this.T.S.cars[i]
    let turns = 0
    for (let d = 20; d < 170; d += 6) turns += Math.abs(R.at(c.s + d, 0, _p).k) * 6
    return turns > (had > 15 ? 1.6 : 2.6) && c.speed > 12
  }
  eraser(i, t, had) {
    const { T } = this,
      j = T.ahead(i, 9, 52)
    if (T.person(j)) return this.mercy(j, t)
    return j > 0 && !T.rubbed(j) && had > 0.5
  }
  ink(i, t, had) {
    const { T } = this,
      C = T.S.cars,
      c = C[i],
      j = T.behind(i, 6, 80)
    if (j < 0) return had > 25
    const secs = T.gap(j, i) / Math.max(12, C[j].speed)
    // whoever follows has to be able to see it land
    if (Math.abs(C[j].d - c.d) > 4) return false
    return T.person(j) ? secs > 1.15 && secs < 2.6 && this.mercy(j, t) : secs > 0.6 && secs < 2
  }
  tape(i, t) {
    const { T } = this,
      c = T.S.cars[i],
      j = T.ahead(i, 12, 48)
    if (j < 0 || !this._calm(c, 60) || c.slide) return false
    return !T.person(j) || this.mercy(j, t)
  }
}
const _p = {}
