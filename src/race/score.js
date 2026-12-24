import { clamp } from '../core/math.js'
import { GOLD } from '../ink/ring.js'
/** As high as two digits go. Nobody is stopped before that: a multiplier with a lid on it tells people to let go. */
export const MOST = 99
/** From here on a chain does not end at a wall: it loses half its multiplier, and goes on. */
const TOUGH = 6
/** So many seconds may pass without anything happening before a chain is cashed in: the longer it has become, the longer the straight that it survives. */
export const patience = (mult) => 1.5 + Math.min(1.2, (mult - 1) * 0.06)
/** Points, chains and the ink bottle. A chain grows while you slide, smash and scare people; it is banked when you calm down and smudged when you hit something that does not give. */
export class Score {
  constructor() {
    this.reset()
  }
  reset() {
    this.total = 0
    this.pts = 0
    this.mult = 1
    this.steps = 0
    this.idle = 0
    this.t = 0
    this.best = 0
    this.ink = 0.35
    this.longest = 0
    this.slideT = 0
    this.angle = 0
    this.stats = { gold: 0, smashed: 0, figures: 0, air: 0, drift: 0, chains: 0, close: 0, houses: 0 }
    this.gold = 0
    this.goldOut = 0
    this.inGold = false
    this.group = 0
    this.groupN = 0
    this.groupT = -9
  }
  save() {
    return { ...this, stats: { ...this.stats } }
  }
  load(o) {
    Object.assign(this, o, { stats: { ...o.stats } })
  }
  /** Something worth points happened. step: does it raise the multiplier */
  add(p, step = 0.25, ink = 0.02) {
    this.pts += p
    this.steps += step
    this.idle = 0
    this.ink = clamp(this.ink + ink)
    const m = Math.min(MOST, 1 + Math.floor(this.steps))
    const up = m > this.mult
    this.mult = m
    return up
  }
  tick(dt, c, grounded) {
    this.t += dt
    let up = false
    const a = Math.abs(c.beta)
    this.angle = c.slide ? clamp((a - 0.12) / 0.75) : 0
    if (c.slide && c.speed > 7 && a > 0.16 && grounded) {
      const g = a > GOLD[0] && a < GOLD[1],
        w = g ? 2 : 1
      this.inGold = g
      if (g) {
        this.gold += dt
        this.goldOut = 0
        this.stats.gold += dt
      } else {
        this.goldOut += dt
        if (this.goldOut > 0.35) this.gold = 0
      }
      this.slideT += dt
      this.stats.drift += c.speed * dt
      this.longest = Math.max(this.longest, this.slideT)
      up = this.add(
        this.angle * c.speed * dt * 7 * w,
        dt * (0.26 + (g ? 0.5 : 0.1)) * (1 + Math.min(1, (this.mult - 1) / 30)), // it climbs, and the higher it is the faster
        dt * (0.06 + (g ? 0.22 : 0.07)) * clamp(c.speed / 22, 0.4, 1.3)
      )
    } else {
      this.inGold = false
      if (!c.slide) {
        this.slideT = 0
        this.gold = 0
      }
      this.idle += grounded ? dt : 0
    }
    if (this.pts > 0 && this.idle > patience(this.mult)) return { bank: this.bank(), up }
    return up ? { up } : null
  }
  bank() {
    const v = Math.round(this.pts) * this.mult
    this.total += v
    if (v > this.best) this.best = v
    if (v > 400) this.stats.chains++
    const m = this.mult,
      p = Math.round(this.pts)
    this.pts = 0
    this.mult = 1
    this.steps = 0
    this.idle = 0
    return { v, m, p }
  }
  /** Something hard has been hit. all: it is over, however long it was. Returns the points that are gone, or, if the chain has only lost half its multiplier, { from, to }. */
  smudge(all = false) {
    const p = this.pts,
      m = this.mult
    this.idle = 0
    if (!all && m >= TOUGH) {
      this.mult = m >> 1
      this.steps = this.mult - 1
      return { from: m, to: this.mult }
    }
    this.pts = 0
    this.mult = 1
    this.steps = 0
    return p
  }
}
export const STAMPS = [
  { id: 'approved', text: 'APPROVED', c: 0x1f7a4d },
  { id: 'noted', text: 'APPROVED AS NOTED', c: 0x2f5fa8 },
  { id: 'revise', text: 'REVISE AND RESUBMIT', c: 0xc8821f },
  { id: 'rejected', text: 'REJECTED', c: 0xc23a2b }
]
