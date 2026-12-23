// The stationery round the drawing. One screen at a time over the live picture; while you drive, the HUD and the thumbs.
import './style.css'
import { Touch } from '../race/touch.js'
import { Hud } from './hud.js'
import { el, hex, worn } from './ink.js'
import { crayon, grain } from './crayon.js'
import { Nav } from './nav.js'
import { Sheets, roadline } from './sheets.js'
import { Thumbs } from './thumbs.js'
import { Title } from './title.js'
import { apple } from './install.js'
import { FlipBook } from './flip.js'
import { Garage } from './garage.js'
import { Pause } from './pause.js'
import { Photo } from './photo.js'
import { Settings } from './settings.js'
import { Poster } from './poster.js'
import { file } from '../core/file.js'
import { Road } from '../core/road.js'
import { loadMap, SECRET } from '../maps/index.js'
import { GRADES } from '../race/rivals.js'
const coarse = matchMedia('(pointer: coarse)'),
  calm = matchMedia('(prefers-reduced-motion: reduce)')
const STRIP = file('./sheets/rivals.webp'),
  grid = () =>
    `<h2 class="on">On the grid</h2><div class="grid5">${GRADES.map((g, i) => `<figure style="--i:${i}"><i class="cut" style="background-image:url(${STRIP});background-position:${i * 25}% 0"></i><figcaption><b class="on">${g.id}</b><em class="on">${g.name}</em><span class="on">${g.line}</span></figcaption></figure>`).join('')}</div>`
export class UI {
  constructor(root) {
    this.root = root
    root.classList.add('ll')
    root.style.setProperty('--worn', `url(${worn()})`)
    root.style.setProperty('--wax', `url(${grain().toDataURL()})`)
    root.style.setProperty('--pigment', `url(${worn(200, 9, 0.12, 0.5)})`)
    this.pad = el('div', 'pad')
    root.append(this.pad)
    this.touch = new Touch(this.pad)
    this.thumbs = new Thumbs(this)
    this.hud = new Hud(this)
    root.append(this.hud.el, this.thumbs.el)
    this.stop = el(
      'button',
      'stop',
      '<svg viewBox="0 0 40 40" aria-hidden="true"><path class="back" d="M13 6 Q12 20 13.5 34M27 6 Q28.5 20 27 34"/><path d="M13 6 Q12 20 13.5 34M27 6 Q28.5 20 27 34"/></svg>'
    )
    this.stop.type = 'button'
    this.stop.tabIndex = -1
    this.stop.setAttribute('aria-label', 'Pause')
    this.stop.addEventListener('pointerdown', (e) => {
      e.preventDefault()
      e.stopPropagation()
      this.game.pause()
    })
    this.stop.addEventListener('click', () => {
      if (!this.game.paused) this.game.pause()
    })
    root.append(this.stop)
    this.cover = el('div', 'cover')
    root.append(this.cover)
    this.live = el('div', 'sr')
    this.live.setAttribute('role', 'status')
    root.append(this.live)
    this.nav = new Nav(this)
    this.screens = {}
    this.now = null
    this.stack = []
    this.shake = 1
    this.driving = false
    this.last = null
    this.deep = !!history.state?.in // after a reload the extra step is still there
    this.wakeful = false
    this.lock = null
    addEventListener('popstate', () => this.popped())
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.wakeful) this.awake(true)
    })
    let b = 0
    setInterval(() => {
      if (this.still || document.hidden) return
      b = (b + 1) % 3
      root.dataset.b = b
    }, 125)
    root.dataset.b = 0
    const again = () => {
      this.size()
      for (const t of [120, 400, 900]) setTimeout(() => this.size(), t)
    }
    addEventListener('resize', again)
    addEventListener('orientationchange', again)
    visualViewport?.addEventListener('resize', again)
    this.size()
    root.addEventListener('scroll', () => {
      root.scrollLeft = root.scrollTop = 0
    })
    for (const n of ['gesturestart', 'dblclick', 'contextmenu']) root.addEventListener(n, (e) => e.preventDefault(), { passive: false })
  }
  get still() {
    return calm.matches || this.game?.set.boil === false
  }
  bind(game) {
    this.game = game
  }
  /** What can really be seen, browser bar and all, handed to the style sheet as --vw, --vh, --vmin. */
  size() {
    const W = innerWidth,
      H = innerHeight,
      s = this.root.style
    if (W === this.W && H === this.H) return
    this.W = W
    this.H = H
    s.setProperty('--vw', W / 100 + 'px')
    s.setProperty('--vh', H / 100 + 'px')
    s.setProperty('--vmin', Math.min(W, H) / 100 + 'px')
    this.root.classList.toggle('tall', H > W)
    this.root.classList.toggle('squat', H > W && H < 540)
    this.hud.fit()
    this.now?.fit?.()
  }
  sound(n) {
    this.game?.audio?.ui(n)
  }
  // ---- screens
  show(name, opt = {}, keep = false) {
    this.stop.classList.remove('live')
    const S = (this.screens[name] ||= this.make(name))
    if (this.now && this.now !== S) {
      this.now.close?.()
      this.now.el.classList.remove('open')
      this.now.el.inert = true
      if (keep) this.stack.push([this.nameOf(this.now), this.now.opt])
    }
    if (!keep) this.stack.length = 0
    S.opt = opt
    if (!S.el.parentNode) this.root.append(S.el)
    S.el.inert = false
    const first = S.open?.(opt)
    void S.el.offsetWidth
    S.el.classList.add('open')
    this.now = S
    this.nav.use(S.el, first)
    this.mark()
    return S
  }
  hide() {
    if (this.now) {
      this.now.close?.()
      this.now.el.classList.remove('open')
      this.now.el.inert = true
    }
    this.now = null
    this.stack.length = 0
    this.nav.use(null)
    this.mark()
  }
  // ---- the Back button of a phone: one screen back, and out of the game only from the desk
  get untouched() {
    return this.atDesk && !!this.now.asleep
  }
  get atDesk() {
    return !!this.now && this.now === this.screens.title
  }
  /** One extra step in the browser's history stands for everything that is not the desk. */
  mark() {
    if (this.deep || this.atDesk) return
    this.deep = true
    history.pushState({ in: 1 }, '')
  }
  popped() {
    this.deep = !!history.state?.in
    if (this.deep) return // Forward
    if (this.atDesk) return history.back()
    if (this.now && (this.now === this.screens.poster || this.now === this.screens.pause))
      this.desk() // Escape leaves the drawing alone, but Back on a phone means it
    else if (this.now) this.back()
    else if (this.driving) this.game.pause()
    else {
      this.game.cancel()
      this.desk()
    } // a sheet was still being drawn
    this.mark()
  }
  nameOf(S) {
    return Object.keys(this.screens).find((k) => this.screens[k] === S)
  }
  make(name) {
    return new {
      title: Title,
      sheets: Sheets,
      pause: Pause,
      poster: Poster,
      garage: Garage,
      settings: Settings,
      photo: Photo,
      flip: FlipBook
    }[name](this)
  }
  back() {
    if (this.now?.back?.() === true) return
    const p = this.stack.pop()
    if (p) {
      const st = this.stack.slice()
      this.sound('back')
      this.show(p[0], { ...p[1], asleep: false, again: true })
      this.stack = st
    }
  }
  /** Open the flip-book from the slip that is showing; when it shuts, that slip is back as it was. */
  watch() {
    this.sound('flip')
    if (!this.game.flipbook(true)) this.sound('deny')
  }
  get watchable() {
    return (this.game.session?.tape?.n || 0) >= 15
  }
  anykey() {
    return this.now?.wake?.() || false
  }
  // ---- what the desk leads to
  pick(mode) {
    this.sound('page')
    this.show('sheets', { mode }, true)
  }
  /** An Android phone in a browser: use the whole glass (an iPhone cannot, an installed game already does), and do not let the screen go to sleep in the middle of a lap. */
  async stage(on) {
    const D = document,
      E = D.documentElement
    try {
      if (
        on &&
        coarse.matches &&
        this.game.set.full !== false &&
        D.fullscreenEnabled &&
        !D.fullscreenElement &&
        !apple() && // an iPad takes steering for typing and warns about it, in the middle of a corner
        !matchMedia('(display-mode: fullscreen)').matches
      )
        await E.requestFullscreen({ navigationUI: 'hide' })
    } catch {
      /* it was only an offer */
    }
    this.awake(on)
  }
  /** Keep the screen on. The browser takes this back whenever the game is out of sight, so it is asked for again on the way back. */
  async awake(on) {
    this.wakeful = on
    this.lock?.release().catch(() => {})
    this.lock = null
    if (!on || document.hidden) return
    try {
      const l = await navigator.wakeLock?.request('screen')
      if (this.wakeful && !this.lock) this.lock = l
      else l?.release()
    } catch {
      /* fine */
    }
  }
  async start(id, mode) {
    this.stage(true)
    this.last = id
    this.sound('select')
    this.hide()
    await this.game.open(id, mode).catch((e) => {
      console.error(e)
      this.desk()
    })
  }
  /** once more on the same sheet */
  again() {
    const g = this.game,
      S = g.session
    this.hide()
    g.restart()
    this.opened(S.map.id, S.mode, S)
  }
  async garage() {
    this.sound('select')
    this.hide()
    this.paint(null)
    const c = this.cover
    c.innerHTML = '<p>rolling it out</p>'
    c.classList.add('live')
    c.classList.remove('gone')
    try {
      const S = await this.game.garage(true)
      if (!S) return
      this.show('garage')
      this.sound('whoosh')
    } catch (e) {
      console.error(e)
      this.desk()
    }
    this.lift()
  }
  settings() {
    this.sound('page')
    this.show('settings', {}, true)
  }
  /** take the cover off */
  lift() {
    const c = this.cover
    c.classList.add('gone')
    setTimeout(() => {
      if (c.classList.contains('gone')) c.classList.remove('live', 'gone')
    }, 420)
  }
  /** Back to the desk, with a car going round behind it. */
  async desk(asleep = false) {
    this.stage(false)
    const g = this.game
    this.hud.close()
    this.thumbs.show(false)
    this.driving = false
    this.cover.classList.remove('live', 'gone')
    this.root.classList.remove('halted')
    this.paint(null)
    this.show('title', { asleep })
    if (g.session?.mode !== 'show') await this.world()
  }
  /** All fifteen nibs are in, and the wall has not been looked at since. Until then nothing else may give it away. */
  get news() {
    return this.game.sheets.includes(SECRET) && !this.game.set.seen.fridge
  }
  async world() {
    const g = this.game,
      L = g.sheets.filter((k) => k !== SECRET || !this.news),
      first = !g.set.pages && !this.last,
      id = first ? L[0] : this.last || L[Math.floor(Math.random() * L.length)]
    for (const k of [id, ...L.filter((x) => x !== id)])
      try {
        g.showId = k
        const S = await g.open(k, 'show', { quiet: true })
        if (S) {
          S.page.u.uReveal.value.z = 0
          this.root.classList.add('world')
        }
        return
      } catch (e) {
        console.warn('no show on', k, e.message)
      }
  }
  async begin() {
    this.cover.classList.remove('live')
    await this.desk(true)
    new Image().src = STRIP
  }
  // ---- called by the game
  /** Take the ink and paper of a sheet. */
  paint(map) {
    const T = map?.theme,
      s = this.root.style,
      dark = T?.medium === 2
    this.root.dataset.medium = T ? T.medium || 0 : ''
    const V = {
      '--pen': T ? hex(T.ink ?? 0x2b2730) : null,
      '--halo': T ? (dark ? '#143672' : '#fdf8ec') : null,
      '--hot': T ? (dark ? '#ff9a48' : '#c9382a') : null,
      '--cool': T ? (dark ? '#9fd0ff' : '#2f5fa8') : null,
      '--gold': T ? (dark ? '#ffc53a' : '#c47f08') : null,
      '--page': T ? hex(T.paper ?? 0xf6efdf) : null
    }
    for (const k in V) V[k] ? s.setProperty(k, V[k]) : s.removeProperty(k)
  }
  async loading(id, mode) {
    this.hide()
    this.hud.close()
    this.thumbs.show(false)
    this.stop.classList.remove('live')
    this.driving = false
    const c = this.cover
    c.innerHTML = ''
    c.classList.add('live')
    c.classList.remove('gone')
    try {
      const m = await loadMap(id)
      if (!c.classList.contains('live')) return
      this.paint(m)
      c.innerHTML = mode === 'race' ? this.gridPage() : this.roadPage(m)
      this.sound('sharpen')
    } catch {
      /* the page stays blank */
    }
  }
  gridPage() {
    return grid()
  }
  /** The road, being drawn. Not on the fridge: what that one looks like from above is for later. */
  roadPage(m) {
    if (m.stamps)
      return `<div class="waiting">${crayon('wait a minit', { seed: 12 })}</div><p class="on">she is looking for the red one</p>`
    const road = new Road(m.road),
      wide = innerWidth > innerHeight
    road.startI = (m.start || 0) / road.ds
    return `${roadline(road, wide ? 520 : 300, wide ? 300 : 420, 'drawing')}<p class="on">sharpening pencils</p>`
  }
  opened(id, mode, S) {
    this.root.classList.remove('halted')
    this.paint(S.map)
    this.lift()
    if (/show|garage/.test(mode)) return
    this.driving = true
    this.shake = this.game.set.shake ?? 1
    this.hide()
    this.hud.open(S)
    this.stop.classList.add('live')
    this.touchy(true)
    if (S.phase === 'intro') this.hud.title(S.map)
    else this.hud.el.classList.add('ready')
  }
  touchy(force) {
    const v = this.driving && (coarse.matches || this.touch.active) && (force || this.game.input.last !== 'keys')
    this.root.classList.toggle('thumbed', v)
    this.thumbs.show(v)
    this.pad.classList.toggle('live', this.driving)
  }
  event(name, d, S) {
    const H = this.hud
    switch (name) {
      case 'count':
        H.count(d)
        this.sound(d ? 'count' : 'go')
        break
      case 'pop':
        H.pop(d, S)
        break
      case 'mult':
        H.mult(d)
        break
      case 'bank':
        H.bank(d)
        break
      case 'gold':
        H.gold(d.on)
        break
      case 'held':
        H.held(d)
        break
      case 'smudge':
        H.smudge(d)
        break
      case 'lap':
        H.lap(d, S)
        this.tell(`Lap ${d.lap}`)
        break
      case 'undo':
        H.say('undo', 'mid2 rub2', 900)
        break
      case 'undone':
        H.undone(S)
        break
      case 'split':
        H.split(d, S)
        break
      case 'nib':
        this.nibbed(d)
        break
      case 'pause':
        this.root.classList.add('halted')
        if (this.now?.el.classList.contains('photo')) break
        if (!this.game.looking) {
          this.stop.classList.remove('live')
          this.touch.release()
          this.pad.classList.remove('live')
          this.show('pause', {})
        }
        break
      case 'resume':
        this.root.classList.remove('halted')
        this.hide()
        if (this.driving) {
          this.stop.classList.add('live')
          this.pad.classList.add('live')
        }
        break
      case 'finish':
        this.finish(d, S)
        break
      case 'flip': {
        const B = this.screens.flip
        if (d.end) B?.end()
        else if (d.on) this.show('flip', {}, true)
        else if (this.now === B) {
          const p = this.stack.pop()
          this.nav.quiet ||= false
          if (p) {
            const st = this.stack.slice()
            this.show(p[0], { ...p[1], again: true })
            this.stack = st
          } else this.hide()
        }
        break
      }
      case 'clip':
        this.screens.flip?.progress(d)
        break
    }
  }
  /** The last word on a run. An upright phone has room for it on two lines only. */
  ending(r) {
    return r.mode === 'race'
      ? ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'][r.place] || 'finished'
      : r.mode === 'trace' && r.record?.lap && !r.fresh
        ? 'better <br>line'
        : 'pencils <br>down'
  }
  /** The place, big, while the car rolls on; then the drawing. A tap or a key goes straight to it. */
  finish(r, S) {
    this.stop.classList.remove('live')
    this.touch.release()
    this.pad.classList.remove('live')
    this.hud.hint('')
    r.fresh = r.mode === 'trace' && this.hud.blank
    this.hud.say(this.ending(r), 'count go', 2400)
    this.sound(r.mode === 'race' && r.place === 1 ? 'cheer' : r.mode !== 'race' ? 'star' : 'lap')
    this.tell(r.mode === 'race' ? `Finished in place ${r.place}` : 'Finished')
    let gone = false
    const on = () => {
        if (gone) return
        gone = true
        clearTimeout(t)
        for (const n of ['pointerdown', 'keydown']) removeEventListener(n, early, true)
        if (this.game.session !== S || !S.done || this.now) return
        this.root.classList.add('halted')
        this.thumbs.show(false)
        this.hud.close()
        this.driving = false
        this.show('poster', { result: r, S })
      },
      t0 = performance.now(),
      early = (e) => {
        if (performance.now() - t0 > 1200 && !e.repeat && !/^(Shift|Control|Alt|Meta)/.test(e.key || '')) {
          e.stopPropagation()
          e.preventDefault?.()
          on()
        }
      },
      t = setTimeout(on, 2400)
    for (const n of ['pointerdown', 'keydown']) addEventListener(n, early, true)
  }
  /** A gold nib found. The fifteenth changes the wall: the sheets are laid out afresh the next time they are shown (see debut in sheets.js). */
  nibbed(d) {
    const all = d.fresh && this.news
    this.hud.nib(d, all)
    this.tell(d.fresh ? `Gold nib ${d.have} of ${d.of}` : 'You have that nib')
    if (all) {
      this.screens.sheets?.reset()
      this.tell('That was the last gold nib. There is something new on the wall.')
      this.hud.hint('that was the last<br>of them', 3.2, () => this.hud.hint('something has changed<br>on the wall', 6))
    }
  }
  tell(t) {
    this.live.textContent = t
  }
  frame(dt, S) {
    this.nav.frame(dt)
    this.now?.frame?.(dt, S)
    if (!this.driving || this.game.paused) return
    this.hud.frame(dt, S)
    this.thumbs.frame(dt)
    if ((this.fc = (this.fc || 0) + 1) % 30 === 0) this.touchy()
  }
}
