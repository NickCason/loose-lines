/**
 * Keeps the game smooth: the drawing gives up fineness before the game gives up frames.
 * Tell it how long every frame took, and it says how fine the drawing should be (1 = every pixel of the screen).
 *
 * A slow screen looks just like a slow machine: 50 Hz monitors, and phones that save their battery by drawing thirty times a second.
 * So when the coarsest drawing turns out to be no quicker than the one it started from, it goes back to that one and leaves things alone.
 */
export class Pace {
  constructor({ min = 0.45, max = 1 } = {}) {
    this.min = min
    this.max = max
    this.ft = 16 // milliseconds a frame takes, evened out
    this.slow = 0 // how long it has been too slow, and how long it has been well, in milliseconds
    this.good = 0
    this.from = null // where the last way down began: { k, ft }
    this.settled = false
  }
  step(ms, k) {
    if (this.settled || ms > 90) return k
    this.ft += (ms - this.ft) * 0.05
    if (this.ft > 19.5) {
      this.slow += ms
      this.good = 0
    } else {
      this.slow = Math.max(0, this.slow - ms)
      if (this.ft < 17.4) this.good += ms
    }
    if (this.good > 2000) this.from = null // it helped
    if (this.slow > 900) {
      this.slow = 0
      if (k > this.min) {
        this.from ||= { k, ft: this.ft }
        this.ft = 17
        return Math.max(this.min, k - 0.1)
      }
      if (this.from && this.ft > this.from.ft * 0.9) {
        this.settled = true
        return this.from.k
      }
      this.from = null
    } else if (this.good > 9000 && k < this.max) {
      this.good = 0
      return Math.min(this.max, k + 0.06)
    }
    return k
  }
}
