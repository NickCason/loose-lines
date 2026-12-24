// The stationery round the drawing. One screen at a time over the live picture; while you drive, the HUD and the thumbs.
import './style.css'
import { Touch } from '../race/touch.js'
import { Hud } from './hud.js'
import { curve, el, hex, worn } from './ink.js'
import { crayon, grain } from './crayon.js'
import { Caption } from './caption.js'
import { Nav } from './nav.js'
import { Steps } from './steps.js'
import { Front } from './front.js'
import { other, Plate, second } from './plate.js'
import { fromAbove } from './roadline.js'
import { Wall } from './wall.js'
import { Thumbs } from './thumbs.js'
import { Tool } from './tool.js'
import { Title } from './title.js'
import { away, reachable, sorry, Torn } from './torn.js'
import { lineSoFar, roadSoFar, sheetSoFar, underway } from './underway.js'
import { apple } from './install.js'
import { Bits } from './bits.js'
import { Keeping } from './keeping.js'
import { Grownup } from './grownup.js'
import { FlipBook } from './flip.js'
import { Garage } from './garage.js'
import { Pause } from './pause.js'
import { Photo } from './photo.js'
import { Settings } from './settings.js'
import { Draw, invited } from './draw.js'
import { Line } from './line.js'
import { Poster } from './poster.js'
import { file } from '../core/file.js'
import { Road } from '../core/road.js'
import { carOf } from '../car/fleet.js'
import { loadMap, SECRET } from '../maps/index.js'
import { hung, skyOf } from '../maps/visit.js'
import { GRADES } from '../race/rivals.js'
const coarse = matchMedia('(pointer: coarse)'),
  calm = matchMedia('(prefers-reduced-motion: reduce)')
const PAUSE = 'M13 6 Q12 20 13.5 34M27 6 Q28.5 20 27 34',
  /** Four pictures on a wall. */
  LIST = 'M6 7H17V17H6ZM23 7H34V17H23ZM6 23H17V33H6ZM23 23H34V33H23Z'
const STRIP = file('./sheets/rivals.webp'),
  /** two: then only the first three have come. */
  grid = (two) =>
    `<h2 class="on">On the grid</h2><div class="grid5">${GRADES.slice(0, two ? 3 : 5)
      .map(
        (g, i) =>
          `<figure style="--i:${i}"><i class="cut" style="background-image:url(${STRIP});background-position:${i * 25}% 0"></i><figcaption><b class="on">${g.id}</b><em class="on">${g.name}</em><span class="on">${g.line}</span></figcaption></figure>`
      )
      .join('')}</div>`
/** Screens somebody only passes through: a link that arrives takes their place. Any other lies under it. */
const PASSING = new Set(['flip', 'photo', 'bits', 'keeping', 'settings', 'hands', 'torn'])
export class UI {
  constructor(root) {
    this.root = root
    root.classList.add('ll')
    root.style.setProperty('--pigment', `url(${worn(200, 9, 0.12, 0.5)})`)
    // the wear of the stamps and the tooth of the crayon can wait until the title is up
    setTimeout(() => root.style.setProperty('--worn', `url(${worn()})`), 250)
    setTimeout(() => root.style.setProperty('--wax', `url(${grain().toDataURL()})`), 300)
    this.pad = el('div', 'pad')
    root.append(this.pad)
    this.touch = new Touch(this.pad)
    this.thumbs = new Thumbs(this)
    this.hud = new Hud(this)
    this.tool = new Tool(this)
    root.append(this.hud.el, this.thumbs.el, this.tool.el)
    this.stop = el('button', 'stop', '<svg viewBox="0 0 40 40" aria-hidden="true"><path class="back"/><path/></svg>')
    this.stop.type = 'button'
    this.stop.tabIndex = -1
    this._corner(false)
    this.stop.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      if (this.two || this.inside) return // what opens has a button right under the finger: wait until that is lifted (click), or it presses it
      e.preventDefault()
      this.game.pause()
    })
    this.stop.addEventListener('click', () => {
      if (!this.game.paused) this.game.pause()
    })
    root.append(this.stop)
    // in the museum: what stands beside the painting the car is in front of
    this.plate = new Plate(this, { floor: true })
    this.plate.onsky = (id, sky) => this.game.session.sky?.(id, sky || null)
    this.plate.onpair = (two) => (this.game.session.two = two && other(this.game))
    this.plate.el.addEventListener('pointerdown', (e) => e.stopPropagation()) // this finger does not steer
    root.append(this.plate.el)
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
    // the page has been loaded anew for something that had not come: see afresh()
    const { wish, ...step } = history.state || {}
    if (wish) {
      this.wished = this.renewed = JSON.stringify(wish)
      if (!wish.at) this.wish = wish // (the end of an address speaks for itself: invite())
      history.replaceState(step, '')
    }
    this.steps = new Steps({ atDoor: () => this.atDesk, back: () => this.popped(), link: () => this.invite(invited()) })
    this.touched = false
    for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => (this.touched = true), { once: true, capture: true })
    this.wakeful = false
    this.lock = null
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
      tall = H > W,
      s = this.root.style
    if (W === this.W && H === this.H) return
    this.W = W
    this.H = H
    this.tall = tall
    s.setProperty('--vw', W / 100 + 'px')
    s.setProperty('--vh', H / 100 + 'px')
    s.setProperty('--vmin', Math.min(W, H) / 100 + 'px')
    this.root.classList.toggle('tall', tall)
    this.root.classList.toggle('squat', tall && H < 540)
    this.root.classList.toggle('short', tall && H < 640)
    if (this.driving) this.hud.fit() // otherwise it measures itself when a drive opens
    this.two?.fit()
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
    this._plate()
    return S
  }
  /** Another screen in the place of this one; the way back stays the same. */
  swap(name, opt) {
    const way = this.stack.slice()
    this.show(name, opt)
    this.stack = way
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
    this._plate()
  }
  // ---- the Back button of a phone (steps.js)
  get untouched() {
    return !this.touched
  }
  /** Is the museum there, behind whatever is on the screen? */
  get inside() {
    const S = this.game?.session
    return S?.mode === 'hub' && !S.done
  }
  /** At one of the two front doors: in the museum, or in front of the wall when there is no museum behind it. */
  get atDesk() {
    if (!this.now) return this.inside
    return this.now === this.screens.title || (this.now === this.screens.wall && !this.inside)
  }
  mark() {
    this.steps.mark()
  }
  popped() {
    if (this.little?.live) return // a small hand has swiped from the edge: nothing happens
    if (this.now && (this.now === this.screens.poster || this.now === this.screens.pause))
      this.desk() // Escape leaves the drawing alone, but Back on a phone means it
    else if (this.now) this.back()
    else if (this.driving) this.game.pause()
    else {
      this.game.cancel()
      this.desk()
    } // a sheet was still being drawn
  }
  nameOf(S) {
    return Object.keys(this.screens).find((k) => this.screens[k] === S)
  }
  make(name) {
    return new {
      title: Title,
      wall: Wall,
      front: Front,
      bits: Bits,
      keeping: Keeping,
      hands: Grownup,
      pause: Pause,
      poster: Poster,
      garage: Garage,
      draw: Draw,
      line: Line,
      settings: Settings,
      photo: Photo,
      flip: FlipBook,
      torn: Torn
    }[name](this)
  }
  back() {
    if (this.now?.back?.() === true) return
    const p = this.stack.pop()
    if (p) {
      const st = this.stack.slice()
      this.sound('back')
      this.show(p[0], { ...p[1], again: true })
      this.stack = st
    }
  }
  /** Open the flip-book from the slip that is showing; when it shuts, that slip is back as it was. */
  async watch() {
    this.sound('flip')
    await this.game.cut()
    if (!this.game.flipbook(true)) this.sound('deny')
  }
  get watchable() {
    return (this.game.session?.tape?.n || 0) >= 15
  }
  anykey() {
    return this.now?.wake?.() || false
  }
  // ---- two front doors: the museum, and the list for people in a hurry. The one that was used last is the one that opens next time.
  /** The corner button: a pause, or in the museum the list. */
  _corner(list) {
    for (const p of this.stop.querySelectorAll('path')) p.setAttribute('d', list ? LIST : PAUSE)
    this.stop.setAttribute('aria-label', list ? 'The list' : 'Pause')
    this.stop.classList.toggle('list', list)
  }
  /** What the museum wants to know whenever it opens: which pictures may be entered, in which sky they hang, and how many people there are. */
  hall() {
    this.game.visited() // whoever just left a sheet has been there
    const set = this.game.set,
      sheets = hung(set)
    return { sheets, skies: Object.fromEntries(sheets.map((id) => [id, skyOf(set, id)])), two: this.company && other(this.game) }
  }
  /** Into the museum. from: 'garage' or 'easel', if that is where one comes from. */
  async enter(from) {
    this.sound('page')
    if (this.coming) await this.coming // it is being built behind the title
    if (this.inside) {
      this.hide()
      this.game.session.tour = false
      if (this.game.paused) this.game.resume()
      else this.opened('gallery', 'hub', this.game.session)
      return
    }
    this.hide()
    try {
      const { come } = await import('../maps/gallery/door.js')
      await come(this.game, from ? { from } : {})
    } catch (e) {
      await this.missed(e, { hall: true })
    }
  }
  /** Shut the list again: whoever opened it in the museum is still standing there. Otherwise it is the front door itself, and stays. */
  shut() {
    if (!this.inside) return true
    this.sound('back')
    this.game.resume()
    return true
  }
  /** Stand in front of a picture of the list. again: from one picture to the next. */
  stand(id, again = false) {
    if (again) return this.swap('front', { id })
    this.sound('page')
    this.show('front', { id }, true)
  }
  /** Off, from the plate of the list: this sheet, in the sky it hangs in, alone or together. */
  drive(id, way) {
    const g = this.game,
      sky = skyOf(g.set, id)
    g.save({ door: 'list', last: id, way })
    return this.start(id, way, { mood: sky || null, ...(this.company && way !== 'trace' && { two: other(g) }) })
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
  async start(id, mode, opt) {
    this.stage(true)
    this.sound('select')
    this.hide()
    try {
      await this.game.open(id, mode, opt)
    } catch (e) {
      await this.missed(e, opt?.guest ? { at: location.hash } : { id, mode, mood: opt?.mood, two: !!opt?.two, little: !!opt?.little })
    }
  }
  /** Something has not come. e: why not. wish: what it was; see grant(). back(): where to go instead. stay: something else is lying here that must not be lost, so nothing is loaded anew before somebody has said so. */
  async missed(e, wish, back = () => this.desk(), stay = false) {
    console.error(e)
    const key = JSON.stringify(wish)
    if (away(e) && !stay && key !== this.renewed && (await reachable())) {
      // there is a network: it was only this one file. Safari gets it if it is asked for again
      if (key === this.wished) return this.afresh(wish)
      this.wished = key
      return this.grant(wish)
    }
    await back().catch(() => this.desk()) // (if the museum does not come either, it is the wall)
    if (this.driving && !this.game.paused) this.game.pause()
    const again = async () => {
      if (!(await reachable())) return
      this.wished = key
      this.renewed = null
      this.grant(wish)
    }
    this.show('torn', { lost: e, again }, true)
  }
  /** The other browsers never ask again for a file that has once not come (and if there is a newer game by now, the old files are gone for good): the page has to be loaded anew. */
  afresh(wish) {
    this.game.paused = true // Safari hides the page before it loads it anew: a pause now would open the list, and that puts a step on top of the wish
    history.replaceState({ ...history.state, wish }, '', location.pathname + location.search + (wish.at || ''))
    location.reload()
  }
  /** What was wished for: { garage: { seat, leaf } }, { hall: true }, a sheet { id, mode, mood, two, little }, or { at }: the end of an address, for invite(). */
  grant(wish) {
    const { id, mode, mood, two, little } = wish
    if ('at' in wish) return this.afresh(wish)
    if (wish.garage) return this.garage(wish.garage)
    if (wish.hall) return this.enter()
    this.company = two
    return this.start(id, mode, { mood, ...(two && { two: other(this.game) }), ...(little && { little }) })
  }
  /** The same in the museum, for a sheet behind a painting. Says whether the page is being loaded anew. */
  async anew(e, wish) {
    if (!away(e) || JSON.stringify(wish) === this.renewed || !(await reachable())) return false
    this.afresh(wish)
    return true
  }
  /** A painting in the museum has given the car back, because there is nothing behind it yet. */
  refused(e) {
    const [what, why] = sorry(e)
    this.hud.hint(`${what}.<br>${why}`, 7)
    this.tell(`${what}. ${why}`)
  }
  /** once more on the same sheet */
  async again() {
    const g = this.game,
      S = g.session
    this.hide()
    if (await g.restart()) this.opened(S.map.id, S.mode, S)
  }
  /** seat: 1 for the car of whoever comes along. leaf: which slip lies on top. The way back is the way one came. */
  async garage({ seat = 0, leaf } = {}) {
    if (this.now !== this.screens.garage)
      // from one car to the other the way back stays the same
      this.home = this.inside && !this.now ? 'garage' : this.now === this.screens.front ? { id: this.now.id } : null
    this.sound('select')
    this.leaving()
    this.paint(null)
    const c = this.cover
    c.innerHTML = '<p>rolling it out</p>' + lineSoFar(seat ? second(this.game) : this.game.paint)
    c.classList.add('live')
    c.classList.remove('gone')
    this._waitFor(c, { usual: 16 })
    try {
      const g = this.game,
        o = g.set.second,
        theirs = seat && { car: carOf(o?.car ?? g.set.car), paint: second(g) },
        S = await g.open('studio', 'garage', { quiet: true, ...theirs })
      if (!S) return
      this.show('garage', { seat, leaf })
      this.sound('whoosh')
    } catch (e) {
      return this.missed(e, { garage: { seat, leaf } })
    }
    this.lift()
  }
  /** The drawing table. o: { track } a recipe to lay on it, { day: true } the sheet of the day, mode: what to drive it in. */
  draw(o = {}) {
    this.home = this.inside && !this.now ? 'easel' : null
    this.sound('page')
    this.show('draw', o, true)
  }
  /** Somebody came through a link: with it the page was opened, or it was opened while the game is running. q: what stood in it (invited() in draw.js), or null. It lies on top of whatever is there, and whoever says "not now" finds that again. */
  invite(q) {
    if (!q) return false
    const { draw, flip, torn } = this.screens,
      to = 'line' in q ? 'line' : 'draw'
    if (this.now && this.now === torn && !torn.again) return true // its button loads the page again, and the link is still in the address
    if (this.little?.live) {
      this.desk().then(() => this.invite(q))
      return true
    }
    this.ended?.() // a run is just over: first its drawing
    if (this.driving && !this.game.paused) this.game.pause()
    if (this.now && this.now === flip) this.game.flipbook(false)
    if (this.now && this.now === draw) draw.stay()
    else if (!this.now && !this.driving) {
      // a sheet is just being drawn: not that one, then
      this.game.cancel()
      this.leaving()
      this.cover.classList.remove('live', 'gone')
    }
    PASSING.has(this.nameOf(this.now)) ? this.swap(to, q) : this.show(to, q, true)
    return true
  }
  settings() {
    this.sound('page')
    this.show('settings', {}, true)
  }
  /** take the cover off */
  lift() {
    const c = this.cover
    this._waitFor(null)
    c.classList.add('gone')
    setTimeout(() => {
      if (c.classList.contains('gone')) c.classList.remove('live', 'gone')
    }, 420)
  }
  /** Out of whatever it is, to where one came from: through the painting back into the museum, or to the wall. */
  async desk() {
    const g = this.game
    if (g.via) return g.hall() // in through a painting, out through the same painting
    this.stage(false)
    await g.putAway()
    this.leaving()
    this.cover.classList.remove('live', 'gone')
    this.paint(null)
    this.screens.line?.plain()
    this.show('wall')
    g.paused = true // nobody sees what is behind it
    g.audio?.music('menu')
  }
  /** From a track that somebody drew, back to the table it was drawn on. */
  async table() {
    this.stage(false)
    await this.game.putAway()
    this.leaving()
    this.paint(null)
    this.show('draw')
  }
  /** Back from the garage, or from the drawing table: to the place in the museum where the car was left, or in front of the picture, or to the wall. */
  async return() {
    const to = this.home
    this.home = null
    if (to === 'garage' || to === 'easel') return this.enter(to)
    await this.desk()
    if (to?.id) this.show('front', { id: to.id }, true)
  }
  /** All fifteen nibs are in, and nobody has looked at the wall since. Until then nothing else may give it away. */
  get news() {
    return this.game.sheets.includes(SECRET) && !this.game.set.seen.fridge
  }
  /** The start: the name, and behind it the museum, through which the reader strolls until somebody touches something. Or, for whoever used that last, the wall at once. */
  async begin() {
    this.cover.classList.remove('live')
    new Image().src = STRIP
    const { wish } = this
    if (wish) {
      this.wish = null
      // (before the page is complete, Safari takes the lost file for the one it has)
      if (document.readyState !== 'complete') await new Promise((ok) => addEventListener('load', ok, { once: true }))
      return this.grant(wish)
    }
    if (this.game.set.door === 'list') {
      this.show('wall')
      this.game.audio?.music('menu')
      return
    }
    this.show('title')
    this.coming = import('../maps/gallery/door.js')
      .then(({ come }) => come(this.game, { quiet: true }))
      .then((S) => {
        if (S && this.now) S.tour = true // behind the title, or behind a slip that somebody has sent
      })
      .catch((e) => {
        console.warn('the museum is shut:', e.message)
        if (this.now === this.screens.title) this.show('wall')
      })
      .finally(() => (this.coming = null))
    await this.coming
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
      '--page': T ? hex(T.paper ?? 0xf6efdf) : null,
      ...T?.hud // where the ink of the drawing would not be read on its paper
    }
    for (const k in V) V[k] ? s.setProperty(k, V[k]) : s.removeProperty(k)
  }
  /** The sheet is being folded up: nothing may lie on it. */
  leaving() {
    this.hide()
    this.waiting(null)
    this.root.classList.remove('hub')
    this.little?.close()
    this.two?.close()
    this._away()
    this.root.classList.remove('halted')
  }
  /** Nobody drives any more: the instruments go. */
  _away() {
    this.near(null)
    this.hud.close()
    this.tool.close()
    this.thumbs.show(false)
    this.stop.classList.remove('live')
    this.driving = false
  }
  async loading(id, mode, { mood, two, little } = {}) {
    this.leaving()
    const c = this.cover
    c.innerHTML = ''
    c.classList.add('live')
    c.classList.remove('gone')
    try {
      const m = await loadMap(id, mood)
      if (!c.classList.contains('live')) return
      this.paint(m)
      c.innerHTML = mode === 'race' ? this.gridPage(two) : this.roadPage(m, little)
      this._waitFor(c)
      this.sound('sharpen')
    } catch {
      /* the page stays blank */
    }
  }
  /** The road that is drawn as far as the work has got; host: where it is. Nothing: the work is done. */
  _waitFor(host, o) {
    this.work?.()
    this.work = host ? underway(host, o) : null
  }
  /** A picture fills the screen while the sheet behind it is prepared: its road in the corner. id: which sheet. Nothing: it is there. */
  waiting(id) {
    this._waitFor(null)
    this.room?.remove()
    this.room = null
    if (!id) return
    if (!this.now) this._away() // the car is in there already
    this.room = el('div', 'waiting-room', sheetSoFar(id, this.game.paint))
    this.root.append(this.room)
    this._waitFor(this.room)
  }
  gridPage(two) {
    return grid(two) + lineSoFar(this.game.paint)
  }
  /** The road, being drawn. Not on the fridge: what that one looks like from above is for later. */
  roadPage(m, little) {
    const { paint } = this.game
    if (m.stamps && !little)
      return `<div class="waiting">${crayon('wait a minit', { seed: 12 })}</div><p class="on">she is looking for the red one</p>${lineSoFar(paint)}`
    const road = new Road(m.road),
      [w, h] = innerWidth > innerHeight ? [520, 300] : [300, 420]
    road.startI = (m.start || 0) / road.ds
    return roadSoFar(curve(fromAbove(road, w, h).P), w, h, paint, 'large') + (little ? '' : '<p class="on">sharpening pencils</p>')
  }
  opened(id, mode, S) {
    this.leaving() // a painting swallows the car without a word: what belonged to the hall is still on the glass
    this.paint(S.map)
    this.lift()
    if (/show|garage/.test(mode)) return
    if (this.screens.poster) this.screens.poster.S = null // the sheet that was finished last may go now
    this.driving = true
    this.shake = this.game.set.shake ?? 1
    this.hide()
    this.root.classList.toggle('hub', mode === 'hub')
    this._corner(mode === 'hub')
    if (this.game.via) this.game.save({ door: this.game.set.seen.slow ? 'list' : 'hall', last: id, way: mode })
    if (S.little) return this.small(S)
    if (S.people > 1) return this.pair(S)
    this.two?.dispose()
    this.two = null
    this.hud.open(S)
    this.tool.open(S)
    this.stop.classList.add('live')
    this.touchy(true)
    if (S.phase === 'intro') this.hud.title(S.map)
    else this.hud.el.classList.add('ready')
    if (mode === 'hub') this.stage(true)
  }
  // ---- in the museum
  /** What the car stands in front of: { id, mode, mood }, { place }, or nothing. */
  near(d) {
    const P = this.plate
    this.beside = d
    if (d?.place) P.place(d.place)
    else if (d) P.show(d.id, d.mode)
    this._plate()
  }
  /** The plate is there while the car stands in front of something, and nothing lies over the hall. */
  _plate() {
    this.plate.el.classList.toggle('live', !!this.beside && !this.now)
  }
  /** Whoever chose another sky, or somebody to come along, while the list lay over the hall, finds that done when it is gone. */
  _rehang() {
    const { set, session: S } = this.game
    for (const { id, mood, window } of S.doors) if (window && (mood || '') !== skyOf(set, id)) S.sky(id, skyOf(set, id) || null)
    S.two = this.company && other(this.game)
    if (this.beside?.id) this.plate.fill()
  }
  /** A machine that cannot keep up with the museum, although the paper is as coarse as it gets: from now on the list opens first. The museum stays one word away. dt: seconds since the frame before. */
  _labour(dt) {
    const g = this.game
    if (g.set.seen.slow || dt > 0.25) return
    this.toil = (this.toil || 0.016) * 0.98 + dt * 0.02 // evened out
    this.slow = this.toil > 0.05 && g.sheetK <= 0.5 ? (this.slow || 0) + dt : 0
    if (this.slow > 4) g.save({ door: 'list', seen: { ...g.set.seen, slow: 1 } })
  }
  /** The keys of the plate: the one that uses a tool in a race turns the sky here, and 2 asks somebody along; so does any button of a second pad. */
  _visit() {
    const { o } = this.game.input,
      live = this.plate.el.classList.contains('live')
    if (o.tool && live) this.plate.turn()
    if (o.along && live) this.plate.along(!this.plate.two)
    const [, second] = [...(navigator.getGamepads?.() || [])].filter((g) => g?.connected && g.mapping === 'standard'),
      down = !!second?.buttons.some((b) => b.pressed)
    if (down && !this.asked && live) this.plate.along(true)
    this.asked = down
  }
  /** Two people: a half for each (two.js). */
  async pair(S) {
    this.game.save({ seen: { ...this.game.set.seen, two: 1 } })
    const { Two } = await import('./two.js')
    if (this.game.session !== S) return
    this.two ||= new Two(this)
    this.two.open(S)
    this.stop.classList.add('live')
    this.touchy(true)
  }
  /** Somebody who is four: the whole glass is theirs (little.js). */
  async small(S) {
    const { Little } = await import('./little.js')
    if (this.game.session !== S) return
    ;(this.little ||= new Little(this)).open(S)
  }
  touchy(force) {
    const v =
      this.driving && !this.two && !this.little?.live && (coarse.matches || this.touch.active) && (force || this.game.input.last !== 'keys')
    this.root.classList.toggle('thumbed', v)
    this.thumbs.show(v)
    this.pad.classList.toggle('live', this.driving && !this.two && !this.little?.live)
  }
  event(name, d, S) {
    const H = this.hud
    if (name === 'torn') {
      this.leaving()
      this.cover.classList.remove('live', 'gone')
      this.show('torn')
      return
    }
    if (this.little?.live && this.little.event(name, d, S)) return
    if (this.two?.event(name, d, S)) return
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
      case 'dent':
        H.dent(d)
        break
      case 'lap':
        H.lap(d, S)
        this.tell(`Lap ${d.lap}`)
        break
      case 'finale':
        H.wakes(d, S)
        this.tell(d.wakes)
        break
      case 'undo':
        H.say('undo', 'mid2 rub2', 900)
        break
      case 'undone':
        H.undone(S)
        break
      case 'caption':
        ;(this.caption ||= new Caption(this)).say(d)
        break
      case 'split':
        H.split(d, S)
        break
      case 'nib':
        this.nibbed(d)
        break
      case 'near':
        this.near(d)
        break
      case 'portal':
        this.near(null)
        this.stop.classList.remove('live')
        break
      case 'studio':
        this.draw() // the empty sheet at the back of the museum
        break
      case 'garage':
        this.garage()
        break
      case 'tool':
      case 'warn':
      case 'hurt':
        this.tool.event(name, d)
        break
      case 'pause':
        this.root.classList.add('halted')
        if (this.now?.el.classList.contains('photo')) break
        if (this.inside) {
          this.sound('page')
          this.show('wall') // the list, over the hall
          break
        }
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
        if (this.inside) this._rehang()
        if (this.driving) {
          this.stop.classList.add('live')
          this.touchy(true)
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
      case 'reel':
        this.now?.told?.(d)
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
    if (r.two) this.two?.finish(r)
    else this.hud.say(this.ending(r), 'count go', 2400)
    this.sound(r.mode === 'race' && r.place === 1 ? 'cheer' : r.mode !== 'race' ? 'star' : 'lap')
    this.tell(r.mode === 'race' ? `Finished in place ${r.place}` : 'Finished')
    let gone = false
    const on = () => {
        if (gone) return
        gone = true
        this.ended = null
        clearTimeout(t)
        for (const n of ['pointerdown', 'keydown']) removeEventListener(n, early, true)
        if (this.game.session !== S || !S.done || this.now) return
        this.root.classList.add('halted')
        this.thumbs.show(false)
        this.hud.close()
        this.tool.close()
        this.two?.close()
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
    this.ended = on
  }
  /** A gold nib found. The fifteenth changes the wall: the sheets are laid out afresh the next time they are shown (see debut in sheets.js). */
  nibbed(d) {
    const all = d.fresh && this.news
    this.hud.nib(d, all)
    this.tell(d.fresh ? `Gold nib ${d.have} of ${d.of}` : 'You have that nib')
    if (all) {
      this.screens.wall?.reset()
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
    if (!S || !this.driving || this.game.paused) return
    if (this.little?.live) return this.little.frame(dt)
    if (this.two) return this.two.frame(dt)
    if (this.inside) {
      this._visit()
      this._labour(dt)
    }
    this.hud.frame(dt, S)
    this.tool.frame(dt, S)
    this.thumbs.frame(dt)
    if ((this.fc = (this.fc || 0) + 1) % 30 === 0) this.touchy()
  }
}
