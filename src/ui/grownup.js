// Little hands: a slip for the grown-up, before the glass belongs to somebody who is four (little.js). It says two things: nothing can go wrong, and how one gets out again.
import { crayon } from './crayon.js'
import { button, dress, DRAW, el, line, loop, rnd } from './ink.js'

const NS = 'xmlns="http://www.w3.org/2000/svg"'
/** A phone, and a finger that stays in its corner while somebody counts to two. */
const corner = () => {
  const r = rnd(12)
  return `<svg ${NS} class="held-corner" viewBox="0 0 200 116" aria-hidden="true"><path class="glass" d="M20 14H180V106H20Z"/><path d="${line(20, 14, 180, 14, r, { over: 3 })}${line(180, 14, 180, 106, r, { over: 3 })}${line(180, 106, 20, 106, r, { over: 3 })}${line(20, 106, 20, 14, r, { over: 3 })}"/><path class="finger" d="M174 24Q168 16 160 23Q157 28 163 35L190 66Q206 60 205 44Z"/><path class="count" d="${loop(168, 25, 15, 15, r, { turns: 1.7 })}"/><path class="wax-car" d="M52 80Q50 64 68 62L78 50H104L118 62Q140 62 140 80Z"/><path d="M66 82A8 8 0 1 0 82 82A8 8 0 1 0 66 82M108 82A8 8 0 1 0 124 82A8 8 0 1 0 108 82"/></svg>`
}

export class Grownup {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen grownup veil')
    const slip = el('div', 'slip-of'),
      n = el('div', 'inner')
    dress(slip, DRAW.note({ shade: 9 }), { seed: 44 })
    n.append(
      el('div', 'title-in-wax', crayon('little hands', { seed: 6 })),
      el('p', '', 'For somebody who is four. The car finds the way by itself, one finger helps, and nothing can go wrong.'),
      el('div', 'how-out', corner() + '<p>To get out again, hold the corner for two seconds.</p>'),
      (this.go = button(
        '<b>Here you are</b>',
        () => {
          ui.game.save({ door: 'list' }) // tomorrow, with a child on the arm, that is the shorter way
          ui.start('fridge', 'free', { little: true })
        },
        { cls: 'main', tint: 'var(--t2)' }
      )),
      button('<b>Not now</b>', () => ui.back(), { kind: 'bare', cls: 'row' })
    )
    slip.append(n)
    this.el.append(slip)
  }
  open() {
    return this.go
  }
}
