/**
 * Keeps the game smooth: the drawing gives up fineness before the game gives up frames.
 * Tell it how long every frame took, and it says how fine the drawing should be (1 = every pixel of the screen).
 * When the coarsest drawing is not enough, there are fewer things in it: .reach is how far one sees the small ones (page.js), from 1 down to `near`.
 * And when that is not enough either, the last step and the car, which are drawn at every point of the screen whatever the drawing, get fewer points: .screen, from 1 down to `rough`.
 *
 * A slow screen looks just like a slow machine: 50 Hz monitors, and phones that save their battery by drawing thirty times a second.
 * So when the coarsest and emptiest drawing turns out to be no quicker than the one it started from, it goes back to that one and leaves things alone.
 */
export class Pace {
  constructor({ min = 0.45, max = 1, near = 0.55, rough = 0.68 } = {}) {
    this.min = min
    this.max = max
    this.near = near
    this.rough = rough
    this.reach = 1
    this.screen = 1
    this.ft = 16 // milliseconds a frame takes, evened out
    this.slow = 0 // how long it has been too slow, and how long it has been well, in milliseconds
    this.good = 0
    this.from = null // where the last way down began: { k, reach, screen, ft }
    this.settled = false
    this.tried = false // has it ever been too slow here?
    this.same = 0 // for how long nothing has changed
  }
  /** Another sheet: everything is drawn again. (How fine it is drawn belongs to the machine, and stays.) other: another number of people, too, so whatever has been settled may be wrong now. */
  fresh(other = false) {
    this.reach = 1
    this.from = null
    this.slow = this.good = 0
    if (other) this.settled = false
  }
  step(ms, k) {
    if (this.settled || ms > 90) return k
    const { screen } = this,
      q = this._step(ms, k)
    this.same = q === k && screen === this.screen ? this.same + ms : 0
    return q
  }
  _step(ms, k) {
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
      this.tried = true
      if (k > this.min || this.reach > this.near || this.screen > this.rough) {
        this.from ||= { k, reach: this.reach, screen: this.screen, ft: this.ft }
        this.ft = 17
        if (k > this.min) return Math.max(this.min, k - 0.1)
        if (this.reach > this.near) this.reach = Math.max(this.near, this.reach - 0.25)
        else this.screen = this.rough
        return k
      }
      if (this.from && this.ft > this.from.ft * 0.9) {
        this.settled = true
        this.reach = this.from.reach
        this.screen = this.from.screen
        return this.from.k
      }
      this.from = null
    } else if (this.good > (this.tried ? 9000 : 2000) && (k < this.max || this.screen < 1)) {
      // fineness comes back a little at a time, that of the drawing first (and quickly, as long as nothing has gone wrong: then it is only the last visit that was slow). What was left out stays out while the sheet lasts: houses that come and go would be worse
      this.good = 0
      if (k < this.max) return Math.min(this.max, k + 0.06)
      this.screen = Math.min(1, this.screen + 0.16)
    }
    return k
  }
}
