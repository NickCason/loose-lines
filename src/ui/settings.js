// General notes: the settings, set out like the notes column of a drawing.
import { clear } from '../maps/gallery/wall.js'
import { brush, button, dress, DRAW, el, line, loop, rnd } from './ink.js'
import { tick } from './garage.js'
import { apple } from './install.js'
const NS = 'xmlns="http://www.w3.org/2000/svg"',
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const KEYS = [
  ['arrows, A D', 'steer'],
  ['up, W', 'go'],
  ['down, S', 'brake'],
  ['space', 'drift'],
  ['shift, X', 'ink'],
  ['E', 'the thing you hold'],
  ['H', 'horn'],
  ['Z', 'undo'],
  ['C', 'camera'],
  ['R', 'back on the road'],
  ['Esc', 'pencils down']
]
export class Settings {
  constructor(ui) {
    this.ui = ui
    this.el = el('div', 'screen settings veil')
    this.slip = el('div', 'slip-of notes')
    dress(this.slip, DRAW.note({ shade: 10 }), { seed: 61 })
    this.in = el('div', 'inner')
    this.slip.append(this.in)
    this.el.append(this.slip)
    this.no = 0
  }
  open() {
    const g = this.ui.game,
      s = g.set,
      I = this.in
    I.textContent = ''
    I.append(el('h2', '', 'General notes'))
    const A = el('div', 'col'),
      B = el('div', 'col ticks')
    I.append(A, B)
    A.append(el('p', 'about', 'how loud'))
    const save = (o) => {
      g.save(o)
      return true
    }
    this.slider(
      A,
      'everything',
      () => g.set.master,
      (v) => save({ master: v })
    )
    this.slider(
      A,
      'the band',
      () => g.set.music,
      (v) => save({ music: v })
    )
    this.slider(
      A,
      'car and wreckage',
      () => g.set.sfx,
      (v) => save({ sfx: v }),
      true
    )
    this.choice(
      A,
      'steering help',
      [
        ['off', 0],
        ['some', 0.3],
        ['lots', 0.7]
      ],
      s.assist,
      (v) => save({ assist: v })
    )
    this.choice(
      A,
      'picture',
      [
        ['as it runs best', 'auto'],
        ['finest', 'full'],
        ['fastest', 'light']
      ],
      s.quality,
      (v) => {
        save({ quality: v })
        g.sheetK = v === 'full' ? 1 : v === 'light' ? 0.5 : g.sheetK
        g.resize()
      },
      'long'
    )
    this.check(
      B,
      'tilt to steer',
      () => g.set.tilt,
      async (v) => {
        if (v) {
          try {
            const D = window.DeviceOrientationEvent
            if (D?.requestPermission && (await D.requestPermission()) !== 'granted') return
          } catch {
            return
          }
        }
        save({ tilt: v })
      }
    )
    this.check(
      B,
      'goes by itself',
      () => g.set.auto,
      (v) => save({ auto: v })
    )
    this.check(
      B,
      'wobbly lines',
      () => g.set.boil,
      (v) => save({ boil: v })
    )
    this.check(
      B,
      'shaking',
      () => !!g.set.shake,
      (v) => {
        save({ shake: v ? 1 : 0 })
        this.ui.shake = v ? 1 : 0
      }
    )
    if (navigator.vibrate || navigator.getGamepads)
      this.check(
        B,
        'rumble',
        () => g.set.rumble !== false,
        (v) => save({ rumble: v })
      )
    if (
      document.fullscreenEnabled &&
      !apple() &&
      matchMedia('(pointer: coarse)').matches &&
      !matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
    )
      this.check(
        B,
        'whole screen',
        () => g.set.full !== false,
        (v) => {
          save({ full: v })
          if (!v && document.fullscreenElement) document.exitFullscreen().catch(() => {})
        }
      )
    let sure = 0
    const wipe = button(
      '<b>Clear my drawings</b>',
      () => {
        if (!sure) {
          sure = 1
          wipe.querySelector('b').textContent = 'All of them?'
          this.ui.sound('deny')
          return
        }
        if (sure === 1) {
          sure = 2
          save({ best: {}, stamps: {}, coverage: {}, pages: 0, seen: {}, skies: {}, drives: 0 })
          clear()
          this.ui.screens.wall?.reset()
          wipe.querySelector('b').textContent = 'Clean desk'
          this.ui.sound('undo')
        }
      },
      { kind: 'bare', cls: 'wipe' }
    )
    B.append(wipe)
    if (!matchMedia('(pointer: coarse)').matches) {
      const L = el('dl', 'legend', '<h3>legend</h3>' + KEYS.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join(''))
      I.append(L)
      this.slip.classList.add('three')
    }
    const out = button('<b>That will do</b>', () => this.ui.back(), { cls: 'main', tint: 'var(--t3)' })
    I.append(out)
    return out
  }
  slider(into, name, get, set, test) {
    const r = rnd(20 + this.no++),
      e = el(
        'div',
        'slide',
        `<span>${name}</span><div class="rule"><svg ${NS} viewBox="0 0 200 30" preserveAspectRatio="none"><path class="fat" d="${brush(0, 9, 198, 8, r)}"/></svg><svg ${NS} viewBox="0 0 200 30" preserveAspectRatio="none"><path class="pen" d="${line(0, 14, 200, 14, r)}${Array.from({ length: 11 }, (_, i) => line(i * 20, 14, i * 20, i % 5 ? 20 : 24, r)).join('')}"/></svg><svg ${NS} class="lead-pencil" viewBox="0 0 24 46"><path d="M12 45 L5 31 L5 3 L19 1 L19 31Z" class="wood"/><path d="M5 31 Q9 27 12 31 Q15 27 19 31 M12 45 L9.6 40 L14.4 40Z" class="pen"/></svg></div>`
      ),
      R = e.querySelector('.rule'),
      P = e.querySelector('.lead-pencil'),
      F = e.querySelector('.fat')
    e.tabIndex = 0
    e.dataset.nav = ''
    e.setAttribute('role', 'slider')
    e.setAttribute('aria-label', 'How loud: ' + name)
    e.setAttribute('aria-valuemin', 0)
    e.setAttribute('aria-valuemax', 100)
    dress(e, DRAW.loop, { over: true, cls: 'ring' })
    e.classList.add('btn')
    const show = () => {
        const v = get()
        P.style.left = v * 100 + '%'
        F.style.transform = `scaleX(${Math.max(0.001, v)})`
        e.setAttribute('aria-valuenow', Math.round(v * 100))
      },
      put = (v) => {
        set(Math.round(clamp(v) * 20) / 20)
        show()
        if (test && performance.now() - (this.t || 0) > 160) {
          this.t = performance.now()
          this.ui.sound('tick')
        }
      }
    e._adjust = (x) => {
      put(get() + x * 0.05)
      this.ui.sound('tick')
    }
    const at = (v) => {
      const b = R.getBoundingClientRect()
      put((v.clientX - b.left) / b.width)
    }
    R.addEventListener('pointerdown', (v) => {
      v.preventDefault()
      R.setPointerCapture(v.pointerId)
      at(v)
      R.onpointermove = at
    })
    for (const n of ['pointerup', 'pointercancel'])
      R.addEventListener(n, () => {
        R.onpointermove = null
      })
    show()
    into.append(e)
    return e
  }
  choice(into, name, opts, now, set, cls = '') {
    const e = el('div', 'choice ' + cls, `<span aria-hidden="true">${name}</span>`),
      L = opts.map(([t, v]) => {
        const b = button(
          `<b>${t}</b>`,
          () => {
            set(v)
            mark(v)
            this.ui.sound('tick')
          },
          { kind: 'bare', cls: 'opt' }
        )
        dress(b, (w, h, r) => `<path class="picked" d="${loop(w / 2, h / 2, w / 2 + 3, h / 2 + 1, r, { turns: 1.2 })}"/>`, { over: true })
        b.v = v
        e.append(b)
        return b
      }),
      mark = (v) => {
        const near = L.reduce((a, b) => (typeof v === 'number' ? (Math.abs(b.v - v) < Math.abs(a.v - v) ? b : a) : b.v === v ? b : a))
        for (const b of L) {
          b.classList.toggle('chosen', b === near)
          b.setAttribute('aria-pressed', b === near)
        }
      }
    mark(now)
    e.setAttribute('role', 'group')
    e.setAttribute('aria-label', name)
    into.append(e)
  }
  check(into, name, get, set) {
    const b = button(
        '',
        async () => {
          await set(!get())
          show()
          this.ui.sound('tick')
        },
        { kind: 'bare', cls: 'tick', label: name }
      ),
      sd = this.no++,
      show = () => {
        b.querySelector('.in').innerHTML = tick(get(), sd) + `<span>${name}</span>`
        b.setAttribute('role', 'switch')
        b.setAttribute('aria-checked', !!get())
      }
    show()
    into.append(b)
  }
}
