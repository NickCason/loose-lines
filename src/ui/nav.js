// Arrows, Enter, Escape and a game pad on every screen that has buttons. The chosen one gets a pencil loop round it.
const LIST = 'button:not([disabled]),input,[data-nav]',
  seen = (e) => {
    const r = e.getBoundingClientRect()
    return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'
  }
export class Nav {
  constructor(ui) {
    this.ui = ui
    this.root = null
    this.pad = {}
    this.hold = 0
    addEventListener(
      'keydown',
      (e) => {
        if (!this.root) return
        const typing = e.target?.matches?.('input[type=text]'),
          k = e.key
        if (!typing && this.ui.now?.key?.(e)) {
          this.stop(e)
          return
        }
        if (typing && !/^(Escape|Enter|Tab|ArrowUp|ArrowDown)$/.test(k)) {
          e.stopPropagation()
          return
        }
        const D =
          {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
            KeyA: [-1, 0],
            KeyD: [1, 0],
            KeyW: [0, -1],
            KeyS: [0, 1]
          }[k] ||
          (!typing && { KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] }[e.code])
        if (D) {
          this.move(...D)
          this.stop(e)
        } else if (typing && k === 'Enter') {
          e.target.blur() // the name is written: that is all Enter means here, on a phone's keyboard too
          this.stop(e)
        } else if (k === 'Enter' || (e.code === 'Space' && !typing)) {
          if (!e.repeat) this.press()
          this.stop(e)
        } else if (k === 'Escape' || e.code === 'KeyP') {
          if (!e.repeat) this.ui.back()
          this.stop(e)
        } else if (k !== 'Tab' && !e.metaKey && !e.ctrlKey && !e.altKey) {
          this.ui.anykey?.()
          e.stopPropagation()
        }
      },
      { capture: true }
    )
    addEventListener('focusin', (e) => this.follow(e))
    addEventListener(
      'pointerdown',
      () => {
        this.quiet = true
        this.root?.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel'))
      },
      { capture: true }
    )
  }
  /** Tab, a tap or a mouse can move the focus too: what has it is what Enter means. */
  follow(e) {
    const b = e.target?.closest?.(LIST)
    if (!b || !this.root?.contains(b)) return
    this.now = b
    for (const x of this.root.querySelectorAll('.sel')) if (x !== b) x.classList.remove('sel')
  }
  stop(e) {
    e.preventDefault()
    e.stopPropagation()
  }
  /** Which screen listens now. first: the button to stand on. */
  use(root, first) {
    this.root = root
    this.now = null
    this.pad.a = this.pad.b = true // a button that is still down belongs to the screen before
    if (root && first) {
      this.now = first
      if (!this.quiet) this.pick(first, true)
    }
  }
  all() {
    return [...this.root.querySelectorAll(LIST)].filter(seen)
  }
  pick(e, silent) {
    this.root?.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel'))
    if (!e) return
    this.now = e
    e.classList.add('sel')
    e.focus({ preventScroll: true })
    e.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: 'smooth' })
    if (!silent) this.ui.sound('tick')
  }
  move(x, y) {
    if (this.ui.anykey?.() || this.ui.now?.arrows?.(x, y)) return
    const quiet = this.quiet
    this.quiet = false
    const L = this.all(),
      c = this.now && L.includes(this.now) ? this.now : null
    if (!c || quiet) return this.pick(c || L[0])
    if (c._adjust && x) return c._adjust(x)
    const a = c.getBoundingClientRect(),
      ax = a.left + a.width / 2,
      ay = a.top + a.height / 2
    let best = null,
      bd = 1e9
    for (const e of L) {
      if (e === c) continue
      const b = e.getBoundingClientRect(),
        dx = b.left + b.width / 2 - ax,
        dy = b.top + b.height / 2 - ay,
        along = dx * x + dy * y,
        across = Math.abs(dx * y) + Math.abs(dy * x),
        gap = x ? Math.max(0, b.top - a.bottom, a.top - b.bottom) : Math.max(0, b.left - a.right, a.left - b.right)
      if (along < 6) continue
      const d = along + across * 0.4 + gap * 3
      if (d < bd) {
        bd = d
        best = e
      }
    }
    if (best) this.pick(best)
  }
  press() {
    if (this.ui.anykey?.()) return
    const L = this.all(),
      e = this.now && L.includes(this.now) ? this.now : L[0]
    this.quiet = false
    if (e) {
      this.pick(e, true)
      e.click()
    }
  }
  /** Game pads have no events: look once a frame. */
  frame(dt) {
    if (!navigator.getGamepads) return
    const all = [...navigator.getGamepads()].filter((p) => p?.connected),
      g = all.find((p) => p.mapping === 'standard'),
      down = all.some((p) => p.buttons.some((b) => b.pressed)),
      { game } = this.ui
    // a browser lets no sound out before somebody has pressed something, and a pad's button counts. For everything else main.js listens
    if (down && !this.down) game?.audio?.unlock().then(() => game.save())
    this.down = down
    if (!g || !this.root) return
    const x = (g.buttons[15].pressed ? 1 : 0) - (g.buttons[14].pressed ? 1 : 0) || (Math.abs(g.axes[0]) > 0.6 ? Math.sign(g.axes[0]) : 0),
      y = (g.buttons[13].pressed ? 1 : 0) - (g.buttons[12].pressed ? 1 : 0) || (Math.abs(g.axes[1]) > 0.6 ? Math.sign(g.axes[1]) : 0),
      P = this.pad
    this.hold -= dt
    if (x || y) {
      if (x !== P.x || y !== P.y || this.hold <= 0) {
        this.move(x && !y ? x : 0, y)
        this.hold = x !== P.x || y !== P.y ? 0.36 : 0.13
      }
    }
    P.x = x
    P.y = y
    const a = g.buttons[0].pressed,
      b = g.buttons[1].pressed
    if (a && !P.a) this.press()
    if (b && !P.b) this.ui.back()
    P.a = a
    P.b = b
  }
}
