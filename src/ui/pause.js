// A slip of paper over the frozen drawing.
import { button, dress, DRAW, el } from './ink.js'
export class Pause {
  constructor(ui) {
    this.ui = ui
    const u = ui,
      g = () => ui.game
    this.el = el('div', 'screen pause')
    this.slip = el('div', 'slip-of')
    dress(this.slip, DRAW.note({ shade: 10 }), { seed: 40 })
    const n = el('div', 'inner')
    n.append(el('h2', '', 'Pencils down'))
    this.slip.append(n)
    this.el.append(this.slip)
    const add = (t, f) => {
      const b = button(`<b>${t}</b>`, f, { kind: 'bare', cls: 'row' })
      n.append(b)
      return b
    }
    this.first = add('Back to it', () => {
      u.sound('select')
      g().resume()
    })
    add('Start again', () => {
      u.sound('select')
      u.again()
    })
    this.flip = add('Flip-book', () => u.watch())
    add('Look round', () => {
      u.sound('page')
      u.show('photo', {}, true)
    })
    add('Settings', () => {
      u.sound('page')
      u.show('settings', {}, true)
    })
    add('Leave it', () => {
      u.sound('back')
      u.desk()
    })
  }
  open() {
    this.flip.style.display = this.ui.watchable ? '' : 'none'
    return this.first
  }
  back() {
    this.ui.game.resume()
    return true
  }
}
