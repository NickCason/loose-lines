import { hash2, lerp, smooth } from '../core/math.js'

/**
 * What the weather is at any moment. Nothing here is counted up from frame to frame: everything is worked out from the clock and from the few things that were written down (when each lap began, where each flash and each rocket was). So the rain falls upwards during UNDO, and the flip-book shows the same storm again.
 *
 * How much there is of each kind, 0 to 1:
 *   dress      how far the mood's theme has replaced the map's own
 *   night      the page washed over with ink
 *   rain       falling. wet: how wet the paper is already, if it should be wetter than the rain alone makes it
 *   snow       lying. flakes: falling; the same as snow, if a mood does not say
 *   wind       gusts, and what they carry away
 *   lightning, fireworks, glitter, fireflies
 *
 * A mood that stays as it is just says so: { night: 1, rain: .4 }. One that changes has a plan:
 *   plan: [
 *     { wind: .2 },                                     from the very beginning
 *     { at: 30, over: 10, wind: .5 },                   thirty seconds after GO, reached ten seconds later
 *     { lap: 2, over: 18, dress: 1, rain: 1, wind: 1 }, from the start of a lap on (or lap: 'last', which is when the giant wakes)
 *     { lap: 'last', over: 25, rain: 0 }
 *   ]
 * Whatever an entry does not mention stays as it was; before the first one there is nothing at all.
 */
export const KEYS = ['dress', 'night', 'rain', 'wet', 'snow', 'flakes', 'wind', 'lightning', 'fireworks', 'glitter', 'fireflies']
/** Seconds of rain before the paper is wet, and seconds until it is dry again. */
const SOAK = 4,
  DRY = 44
/** One flash at most in so many seconds. */
const SLOT = 7
/** Seconds from one rocket to the next. */
const PACE = 0.55

const own = (mood, k) => mood[k] ?? (k === 'dress' ? 1 : k === 'flakes' ? (mood.snow ?? 0) : 0)

export class Forecast {
  constructor(mood) {
    this.mood = mood
    this.fixed = !mood.plan
    this.plan = (mood.plan || []).map((e) => ({ ...e, flakes: e.flakes ?? e.snow }))
    this.laps = []
    this.t0 = Infinity
  }
  /** Can there be any of this kind at all? What there never is, is not even compiled. */
  ever(k) {
    return this.most(k) > 0
  }
  /** The most there will ever be of it. */
  most(k) {
    return this.fixed ? own(this.mood, k) : Math.max(0, ...this.plan.map((e) => e[k] || 0))
  }
  reset() {
    this.t0 = Infinity
    this.laps.length = 0
  }
  /** GO: from here on the seconds count. */
  go(t) {
    this.t0 = t
  }
  /** Lap n (or 'last') has begun. */
  lap(n, t) {
    if (!this.laps.some((l) => l.n === n)) this.laps.push({ n, t })
  }
  rewind(t) {
    while (this.laps.length && this.laps[this.laps.length - 1].t > t) this.laps.pop()
  }
  /** When entry e begins: always has, some time, or not yet. */
  _from(e) {
    if (e.lap === undefined) return e.at || e.over ? this.t0 + (e.at || 0) : -Infinity
    for (const l of this.laps) if (l.n === e.lap) return l.t + (e.at || 0)
    return Infinity
  }
  /** How much there is of k at time t. */
  at(k, t) {
    if (this.fixed) return own(this.mood, k)
    let v = 0
    for (const e of this.plan) {
      if (e[k] === undefined) continue
      const a = this._from(e)
      if (t >= a) v = lerp(v, e[k], e.over ? smooth(0, e.over, t - a) : 1)
    }
    return v
  }
  /** How wet the paper is. It takes a few seconds of rain, and longer to dry. */
  wet(t) {
    if (this.fixed) return Math.max(this.at('rain', t), this.at('wet', t))
    let w = 0
    for (let a = 0; a < DRY; a += 2) w = Math.max(w, Math.max(this.at('rain', t - SOAK - a), this.at('wet', t - a)) * (1 - a / DRY))
    return w
  }
  /** The wettest it has ever been. What has run stays run when it dries. */
  stain(t) {
    let w = this.wet(t)
    if (this.fixed) return w
    for (const e of this.plan) {
      const a = this._from(e)
      if (a <= t) w = Math.max(w, this.at('rain', a), this.at('wet', a))
    }
    return w
  }
  /** Is there a flash between was and now? { t, far: metres away, side: -1 to 1 across the view, seed } */
  flash(was, now) {
    const k = Math.floor((now - this.t0) / SLOT),
      t = this.t0 + (k + 0.1 + 0.8 * hash2(k, 11)) * SLOT
    if (!(was < t && now >= t) || hash2(k, 12) > this.at('lightning', t) * 0.85) return null
    return { t, far: 120 + 1500 * hash2(k, 13) ** 2, side: hash2(k, 14) * 2 - 1, seed: k }
  }
  /** Is there a rocket between was and now, if the first went up at t0? They come in volleys, with time to breathe in between. */
  rocket(was, now, t0) {
    const k = Math.floor((now - t0) / PACE),
      t = t0 + (k + 0.8 * hash2(k, 21)) * PACE
    if (k < 0 || !(was < t && now >= t) || hash2(k, 22) > (0.4 + 0.45 * Math.sin(k * 0.7)) * this.at('fireworks', t)) return null
    return { t, seed: k }
  }
}
/** Seconds between a flash so many metres away and its thunder. */
export const lag = (metres) => metres / 340
/** Gusts: how hard the wind blows at time t, 0 to about 1.6 times k. */
export const gust = (t, k) =>
  k * Math.max(0, 0.45 + 0.3 * Math.sin(t * 0.61) + 0.2 * Math.sin(t * 1.37 + 1.1) + 0.75 * Math.max(0, Math.sin(t * 0.23 + 0.6)) ** 3)
