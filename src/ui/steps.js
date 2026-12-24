/**
 * The Back button of a phone: one screen back, and out of the game only from a front door. And links that are opened in a window in which the game is running already.
 *
 * A browser keeps a list of steps. Ours carry a number: 0 is the page as it was opened, 1 stands for everything that lies behind a front door, and every link that arrives later puts one more on top. A step without a number is none of ours: somebody has just opened a link in this window, or typed something into the address. (By the address alone the two cannot be told apart: the same link may be opened twice.)
 */
const here = () => history.state?.in

export class Steps {
  /** atDoor(): is a front door on the screen? back(): one screen back. link(): there may be something new in the address. */
  constructor({ atDoor, back, link }) {
    Object.assign(this, { atDoor, back, link })
    if (here() === undefined) history.replaceState({ in: 0 }, '')
    this.n = here() // after a reload they are all still there
    addEventListener('popstate', (e) => (e.state?.in === undefined ? this.arrived() : this.popped()))
    addEventListener('hashchange', () => here() === undefined && this.arrived()) // the browser has said so already; should one ever forget
  }
  /** Something is on the screen that can be left. */
  mark() {
    if (this.n || this.atDoor()) return
    this.n = 1
    history.pushState({ in: 1 }, '')
  }
  /** A step that is none of ours: it gets its number, and what stands in the address is heard. */
  arrived() {
    // (Safari makes no new step for a link it has seen a moment ago, although that has been taken out of the address since)
    if (here() === undefined) history.replaceState({ in: ++this.n }, '')
    this.link()
  }
  popped() {
    const was = this.n
    this.n = here()
    if (this.n >= was) return // Forward
    if (this.atDoor()) return history.back()
    this.back()
    this.mark()
  }
}
