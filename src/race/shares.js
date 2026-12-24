/**
 * Two people colour one page: which part of it belongs to whom? The road and a strip on either side are cut into squares, and a square belongs to whoever drew over it last. What you see on the page is what counts.
 *
 *   take(who, x, z, r, t)   person `who` (0 or 1) has coloured everything within r metres of x z, at time t
 *   share(who)              0 to 1: how much of it is theirs
 *
 * Every square that changes hands is noted, so UNDO only has to go back through the list.
 */
const CELL = 4, // metres
  BESIDE = 2, // how much of what lies beside the road counts as well
  BLANK = 1,
  FIRST = 2 // below: this square is not part of it, nobody has it, and from here on: person 0, person 1

export class Shares {
  constructor(data, road) {
    this.x0 = data.x0
    this.z0 = data.z0
    this.w = Math.ceil((data.nx * 64) / CELL)
    this.h = Math.ceil((data.nz * 64) / CELL)
    this.cells = new Uint8Array(this.w * this.h)
    this.all = 0
    for (let i = 0; i < road.n; i++)
      this._round(road.x[i], road.z[i], road.w[i] / 2 + BESIDE, (k) => {
        if (!this.cells[k]) this.all++
        this.cells[k] = BLANK
      })
    this.have = [0, 0]
    this.log = [] // { t, k: which square, was }
  }
  /** f(number) for every square whose middle lies within r of x z. */
  _round(x, z, r, f) {
    x = (x - this.x0) / CELL - 0.5
    z = (z - this.z0) / CELL - 0.5
    r /= CELL
    for (let b = Math.max(0, Math.ceil(z - r)); b <= Math.min(this.h - 1, z + r); b++)
      for (let a = Math.max(0, Math.ceil(x - r)); a <= Math.min(this.w - 1, x + r); a++)
        if ((a - x) ** 2 + (b - z) ** 2 <= r * r) f(b * this.w + a)
  }
  _put(k, v) {
    const was = this.cells[k]
    if (was >= FIRST) this.have[was - FIRST]--
    if (v >= FIRST) this.have[v - FIRST]++
    this.cells[k] = v
    return was
  }
  take(who, x, z, r, t) {
    const v = FIRST + who
    this._round(x, z, r, (k) => {
      if (this.cells[k] && this.cells[k] !== v) this.log.push({ t, k, was: this._put(k, v) })
    })
  }
  share(who) {
    return this.have[who] / Math.max(1, this.all)
  }
  rewind(t) {
    const L = this.log
    while (L.length && L[L.length - 1].t > t) {
      const { k, was } = L.pop()
      this._put(k, was)
    }
  }
  reset() {
    this.rewind(-1)
  }
}
