// node tools/fits.mjs [--engine chromium|firefox|webkit] [--url http://...] [--only wall,poster] [--sizes 844x390,390x844] [--shots 1]
// Does everything fit? Builds the game as it ships (the minifier once threw the title off the screen, and only the build showed it), serves it, opens every screen the interface has, and at every size asserts:
//   every visible word and button is inside the window; no two words, buttons or small drawings lie on each other; nothing is too small to read on a phone; and the buttons that must be there are there.
// Each size is tried plain, with a browser bar (what Safari takes from an iPhone: 180 px upright, 50 on its side; 84 on bigger screens), with a notch and home bar as an installed app has them, and, on its side, with both. The window is resized live from one to the next, so turning the phone is tested too. Exit code 1 if anything is wrong.
import { execFileSync } from 'child_process'
import http from 'http'
import fs from 'fs'
import os from 'os'
import path from 'path'
import * as pw from 'playwright'
const A = process.argv.slice(2),
  opt = {}
for (let i = 0; i < A.length; i += 2) opt[A[i].slice(2)] = A[i + 1]
const SIZES = (
    opt.sizes ||
    '2560x1080,430x932,390x844,360x640,768x1024,844x390,932x430,667x375,1024x768,1180x820,1280x720,1366x650,1920x1080,2560x1440,3440x1440'
  )
    .split(',')
    .map((s) => s.split('x').map(Number)),
  ENGINE = opt.engine || 'chromium',
  only = opt.only?.split(','),
  limit = +(opt.limit || 1800)
setTimeout(() => {
  console.log('WATCHDOG')
  stop()
  process.exit(3)
}, limit * 1000).unref()
let srv = null,
  dir = null
const stop = () => {
  srv?.close?.()
  srv = null
  if (dir) fs.rmSync(dir, { recursive: true, force: true })
  dir = null
}
process.on('exit', stop)
let url = opt.url
if (!url) {
  dir = path.join(os.tmpdir(), 'loose-fits-' + process.pid)
  for (let i = 0; ; i++)
    try {
      execFileSync('node', ['node_modules/vite/bin/vite.js', 'build', '--outDir', dir, '--emptyOutDir', '--logLevel', 'error'], {
        stdio: ['ignore', 'inherit', 'pipe']
      })
      break
    } catch (e) {
      const t = String(e.stderr || e)
      if (i > 60 || !/another Vite build/i.test(t)) {
        console.error(t)
        process.exit(2)
      }
      await new Promise((r) => setTimeout(r, 3000))
    } // one build at a time in this folder: wait for the other
  const T = {
      html: 'text/html',
      js: 'text/javascript',
      css: 'text/css',
      json: 'application/json',
      webmanifest: 'application/manifest+json',
      svg: 'image/svg+xml',
      png: 'image/png',
      webp: 'image/webp',
      woff2: 'font/woff2',
      glb: 'model/gltf-binary',
      m4a: 'audio/mp4'
    },
    root = dir
  srv = http.createServer((q, a) => {
    let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname))
    if (!f.startsWith(root)) return a.writeHead(403).end()
    if (f.endsWith(path.sep)) f += 'index.html'
    fs.readFile(f, (e, d) =>
      e ? a.writeHead(404).end() : a.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }).end(d)
    )
  })
  await new Promise((r) => srv.listen(0, '127.0.0.1', r))
  url = `http://127.0.0.1:${srv.address().port}/`
}
const b = await pw[ENGINE].launch(
    ENGINE === 'chromium'
      ? {
          channel: 'chromium',
          env: {
            ...process.env,
            ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
          },
          args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
        }
      : {}
  ),
  x = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, hasTouch: true, serviceWorkers: 'block' }),
  p = await x.newPage()
let bad = 0
const said = new Map()
p.on('pageerror', (e) => {
  bad++
  console.log('PAGEERROR', String(e.stack || e).slice(0, 400))
})
p.on('console', (m) => m.type() === 'error' && console.log('  said:', m.text().slice(0, 300)))
p.on('framenavigated', (f) => f === p.mainFrame() && console.log('  the page is now', f.url().slice(0, 120)))
await p.addInitScript(
  `localStorage.setItem('loose-lines', JSON.stringify({ door: 'list', pages: 41, drives: 9, beaten: { 1: true }, name: 'Bartholomew Longname', best: { 'porto:race': { time: 131.2, lap: 42.31, score: 1234567 }, 'sumi:race': { time: 160.2, lap: 51.02 }, 'works:race': { time: 754.3, lap: 151.02 }, 'porto:drift': { score: 1234567 } }, stamps: { 'porto:race': 1, 'sumi:race': 2, 'works:race': 3, 'porto:drift': 0 }, coverage: { porto: .46, sumi: 1, works: .03 }, nibs: { porto: [0, 1, 2, 3, 4], sumi: [0, 1, 2, 3, 4], works: [0, 2, 3, 4] }, seen: { cars: 9 } })); localStorage.setItem('loose-lines-trace-porto', JSON.stringify({ flying: { t: 142.31 } }))`
)
await p.goto(url + (url.includes('?') ? '&' : '?') + 'mute&fixed&dpr=0.25&q=0', { waitUntil: 'load', timeout: 60000 })
await p.waitForFunction('window.game?.ui.now', null, { timeout: 90000, polling: 100 })
await p.evaluate(() => {
  const U = game.ui,
    st = document.createElement('style')
  st.textContent =
    '#ui *, #ui *::before { transition: none !important; animation-duration: .001s !important; animation-delay: 0s !important; animation-iteration-count: 1 !important }'
  document.head.append(st)
  game.set.boil = false
  // a drive in full swing, frozen: the longest numbers and names there can be. In: whose instruments
  const busy = (S, In = U) => {
    S.phase = 'race'
    S.raceT = 754.3
    S.clockLeft = 118.4
    S.lap = 2
    S.pos = 6
    S.bestLap = 142.31
    S.painted = S.cellN * 0.87
    S.car.speed = 79.4
    S.car.beta = 0.7
    Object.assign(S.score, { total: 1234567, pts: 123456, mult: 10, steps: 10, idle: 0, angle: 0.9, gold: 9, inGold: true, ink: 0.6 })
    const H = In.hud
    H.shown = 1234567
    H.gold(true)
    H.held(9)
    for (let i = 0; i < 120; i++) {
      H.frame(1 / 60, S)
      In.thumbs.frame(1 / 60)
    }
    H.sc = 1 + 9 * H.grow + 0.1
    H.vs = 0
    H.frame(1 / 240, S)
  }
  // the lap you are tracing, or none
  const lapOf = (t) => Object.defineProperty(game.session.ghost, 'best', { configurable: true, get: () => t })
  // every one-shot animation is stopped where it can be read
  const hold = (k = 0.45) => {
    for (const a of document.getAnimations()) {
      const t = a.effect?.getComputedTiming()
      if (a.constructor.name === 'CSSAnimation' || a.constructor.name === 'CSSTransition' || !t || !isFinite(t.endTime)) continue
      a.pause()
      a.currentTime = t.delay + t.duration * k
    }
  }
  const drive = async (id, mode, plain) => {
      game.tick = T0
      await U.start(id, mode)
      game.session.skip = true
      game.tick = () => {}
      U.hud.el.classList.add('ready')
      U.touch.active = true
      U.touchy(true)
      document.querySelectorAll('.sheetname').forEach((e) => e.remove())
      U.cover.classList.remove('live', 'gone')
      if (!plain) busy(game.session)
    },
    T0 = game.tick.bind(game)
  game.tick = () => {}
  const res = (mode) => ({
      mode,
      map: game.session.map.id,
      place: 5,
      of: 6,
      time: 754.31,
      best: 142.31,
      laps: [142.31, 151.2, 160.8],
      score: 1234567,
      chain: 987654,
      longest: 12.4,
      stats: { figures: 128, houses: 31, gold: 45.2, smashed: 400 },
      coverage: 1,
      stamp: 1,
      page: 142,
      record: { time: 1, lap: 1, score: 1 }
    }),
    coach = (n) => {
      const H = U.hud,
        S = game.session,
        g = game.set.seen
      H.ce?.remove()
      H.ce = null
      H.note = null
      game.autopilot = false
      for (const k of ['steer', 'drift', 'gold', 'shoot']) g[k] = 1
      delete g[n]
      S.raceT = 5
      S.score.inGold = false
      S.score.gold = 0
      const road = S.road.at
      S.road.at = () => ({ k: 0.1 })
      if (n === 'gold') {
        H.note = 'drift'
        H.at = S.time
        H.until = S.time + 9
        S.score.inGold = true
      }
      if (n === 'shoot') {
        g.gold = 1
        S.score.gold = 2
      }
      S.car.slide = n === 'shoot' || n === 'gold' ? 1 : 0
      S.car.speed = 40
      H.coach(S)
      S.road.at = road
      H.ce?.classList.add('live')
    }
  /** The end of a run: the page, with everything that is said about it and one invitation. */
  const finish = async (r) => {
      U.hud.close()
      U.thumbs.show(false)
      U.driving = false
      game.set.cards = { n: {} }
      game.session.tape.n = 99
      U.show('poster', { result: r, S: game.session })
      for (let i = 0; i < 100 && !r.two && !document.querySelector('.cutting.live'); i++) await new Promise((ok) => setTimeout(ok, 50))
    },
    half = (name, place) => ({
      name,
      place,
      crayon: 0xd8321f,
      share: 0.51,
      best: 142.31,
      time: 754.3,
      longest: 12.4,
      stats: { figures: 12, houses: 3 }
    }),
    busily = () => new Promise((ok) => setTimeout(ok, 100))
  window.FIT = {
    screens: {
      title: () => U.show('title'),
      wall: () => {
        U.show('wall')
        dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt() {}, userChoice: Promise.resolve({}) }))
      },
      'a picture': () => U.stand('porto'),
      'a picture, at night, for two': () => {
        U.now.plate.pick('night')
        U.now.plate.along(true)
      },
      'a picture with a long name': () => {
        U.now.plate.along(false)
        U.stand('quiet', true)
      },
      settings: () => {
        U.show('wall')
        U.show('settings', {}, true)
      },
      'settings, with a mouse': () => {
        const real = window.matchMedia
        window.matchMedia = (q) => (/coarse/.test(q) ? { matches: false } : real.call(window, q))
        U.back()
        U.show('settings', {}, true)
        window.matchMedia = real
      },
      'little hands': () => {
        U.back()
        U.show('hands', {}, true)
      },
      'race touch': async () => {
        U.hide()
        await drive('porto', 'race')
      },
      'race overtake': () => {
        U.hud.told = 9
        U.hud.last.lap = null
        U.hud.text('lap', 'Number Two came by')
      },
      'race pops': () => {
        U.hud.pops.forEach((q) => {
          q.until = 0
          q.p.getAnimations().forEach((a) => a.cancel())
        })
        const S = game.session,
          c = S.car
        for (const [t, n, k] of [
          ['scribbled!', 25, 'person'],
          ['new door', 250, 'big'],
          ['golden line', 420, 'gold'],
          ['traded paint', 40, ''],
          ['kissed the wall', 90, ''],
          ['switchback', 120, '']
        ])
          U.hud.pop({ text: t.toUpperCase(), points: n, x: c.x + (k ? -2 : 2), y: c.y + 1, z: c.z + 3, kind: k }, S)
        hold(0.5)
      },
      // a chain that nobody has cut for minutes: three figures behind the cross, and points without end
      'race long chain': () => {
        const S = game.session,
          H = U.hud
        H.pops.forEach((q) => q.p.getAnimations().forEach((a) => a.cancel()))
        Object.assign(S.score, { total: 98765432, pts: 1234567, mult: 99, steps: 99 })
        H.shown = 98765432
        for (let i = 0; i < 60; i++) H.frame(1 / 60, S)
        H.mult(99)
        H.sc = 9
        H.vs = 0
        H.frame(1 / 240, S)
        hold(0.5)
      },
      'race dent': () => {
        const S = game.session
        S.score.mult = 50
        U.hud.dent({ from: 99, to: 50 })
        U.hud.frame(1 / 240, S)
        hold(0.5)
      },
      'race bank': () => {
        U.hud.pops.forEach((q) => q.p.getAnimations().forEach((a) => a.cancel()))
        U.hud.$.chain.classList.remove('live')
        U.hud.bank({ v: 1234560, m: 10, p: 123456 })
        hold(0.4)
      },
      'race smudge': () => {
        U.hud.stamps.forEach((q) => q.getAnimations().forEach((a) => a.cancel()))
        U.hud.smudge(123456)
        hold(0.4)
      },
      'count 3': () => {
        U.hud.smear.style.visibility = 'hidden'
        U.hud.count(3)
        hold()
      },
      draw: () => {
        U.hud.$.says.textContent = ''
        U.hud.count(0)
        hold()
      },
      'last lap': () => {
        U.hud.$.says.textContent = ''
        U.hud.say('last lap', 'mid2', 1500)
        hold()
      },
      sheetname: () => {
        U.hud.$.says.textContent = ''
        U.hud.el.classList.remove('ready')
        game.session.phase = 'intro'
        U.hud.title(game.session.map)
      },
      'wrong way': () => {
        game.session.phase = 'race'
        U.hud.el.classList.add('ready')
        U.hud.$.says.textContent = ''
        U.hud.$.wrong.classList.add('live')
      },
      'coach steer': () => {
        U.hud.$.wrong.classList.remove('live')
        coach('steer')
      },
      'coach drift': () => coach('drift'),
      'coach gold': () => coach('gold'),
      'coach shoot': () => coach('shoot'),
      'race keys': () => {
        U.hud.ce?.classList.remove('live')
        U.root.classList.remove('thumbed')
        U.thumbs.el.classList.remove('live')
        busy(game.session)
      },
      'coach drift keys': () => {
        game.input.last = 'keys'
        coach('drift')
      },
      'coach gold keys': () => coach('gold'),
      'finish second': () => {
        U.hud.ce?.classList.remove('live')
        U.hud.$.says.textContent = ''
        U.hud.say(U.ending({ mode: 'race', place: 2 }), 'count go', 2400)
        hold()
      },
      'finish pencils down': () => {
        U.hud.$.says.textContent = ''
        U.hud.say(U.ending({ mode: 'free' }), 'count go', 2400)
        hold()
      },
      'finish better line': () => {
        U.hud.$.says.textContent = ''
        U.hud.say(U.ending({ mode: 'trace', record: { lap: 1 } }), 'count go', 2400)
        hold()
      },
      pause: () => {
        U.hud.ce?.classList.remove('live')
        game.session.tape.n = 99
        game.paused = false
        game.pause()
        game.session.tape.n = 0
      },
      photo: () => {
        U.show('photo', {}, true)
      },
      'poster race': async () => {
        game.paused = false
        U.root.classList.remove('halted')
        await finish(res('race'))
      },
      'poster two': async () => {
        const S = game.session
        S.seats = [S, S]
        await finish({ ...res('race'), won: 0, two: [half('Bartholomew', 2), half('Clementine', 4)] })
        delete S.seats
      },
      keeping: async () => {
        await finish(res('race'))
        Object.defineProperty(game, 'canFilm', { configurable: true, get: () => true })
        U.now.keep()
      },
      'keeping, two names': async () => {
        const S = game.session
        S.seats = [S, S]
        await finish({ ...res('race'), won: 0, two: [half('Bartholomew', 2), half('Clementine', 4)] })
        delete S.seats
        game.set.other = 'Clementine Longname'
        U.now.keep()
      },
      'keeping, the film': () => {
        game.reel = () => new Promise(() => {})
        U.now.film()
        U.now.told({ what: 'drawing', picture: document.createElement('canvas'), second: 17, seconds: 24 })
      },
      'keeping, there it is': () => {
        U.now.job = null
        U.now.in.querySelector('h2').textContent = 'There it is'
        U.now.count.textContent = '12.4 MB'
        const b = document.createElement('div')
        b.innerHTML = '<button type="button" class="btn main"><span class="in"><b>Share it</b></span></button>'
        U.now.first.before(b.firstChild)
      },
      'the good bits': () => {
        game.goodBits = () => new Promise(() => {})
        U.show('bits')
      },
      'drift touch': async () => {
        U.hide()
        await drive('sumi', 'drift')
      },
      'poster drift': () => finish({ ...res('drift'), stamp: 2 }),
      'free touch': async () => {
        U.hide()
        await drive('works', 'free')
      },
      'free nib': () => {
        U.hud.nib({ fresh: true, have: 5, of: 5 }, false)
        hold(0.5)
      },
      'free, something changed': () => {
        U.hud.$.found.classList.remove('live')
        U.hud.hint('something has changed<br>on the wall', 99)
      },
      'trace touch': async () => {
        U.hide()
        await drive('porto', 'trace', true)
        lapOf(142.31)
        busy(game.session)
        U.hud.split({ d: -12.34, k: 2, of: 6 }, game.session)
        U.hud.split({ d: 12.34, k: 3, of: 6 }, game.session)
        hold(0.5)
      },
      'trace nib': () => {
        U.hud.nib({ fresh: true, have: 5, of: 5 }, false)
        hold(0.5)
      },
      'trace line': () => {
        U.hud.$.found.classList.remove('live')
        U.hud.line = { d: -12.34, up: true }
        U.hud.lap({ lap: 2, time: 142.31 }, game.session)
        hold(0.5)
      },
      'trace nothing': () => {
        U.hud.$.split.classList.remove('live')
        game.session.lap = 1
        lapOf(null)
        U.hud.hint('nothing to trace yet.<br>draw one lap', 99)
      },
      'trace keys': () => {
        U.root.classList.remove('thumbed')
        U.thumbs.el.classList.remove('live')
        U.hud.split({ d: 12.34, k: 3, of: 6 }, game.session)
        hold(0.5)
      },
      'poster trace': () => {
        U.hud.hint('')
        return finish({ ...res('trace'), laps: [142.31, 151.2, 160.8, 149.1, 144.4] })
      },
      'museum, a painting': async () => {
        U.hide()
        await drive('porto', 'free', true)
        U.root.classList.add('hub')
        U._corner(true)
        U.near({ id: 'porto', mode: 'race' })
        await busily()
      },
      'museum, for two, tracing': () => {
        U.company = true
        U.near({ id: 'quiet', mode: 'trace' })
      },
      'museum, keys': () => {
        U.company = false
        U.root.classList.remove('thumbed')
        U.thumbs.show(false)
        U.near({ id: 'works', mode: 'drift' })
      },
      'museum, the easel': () => U.near({ place: 'easel' }),
      'museum, the garage': () => U.near({ place: 'garage' }),
      'museum, no way in': () => {
        U.near(null)
        U.refused(new Error('Failed to fetch'))
      },
      'flip-book': async () => {
        U.hide()
        await drive('porto', 'race', true)
        const S = game.session
        for (let i = 0; i < 1500 && S.tape.n < 260; i++) S.frame(1 / 60, S.bots[0].step(1 / 60), 1.6)
        game.flipbook(true)
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        const B = U.screens.flip
        for (let i = 0; i < 90 && (i < 4 || B.riff); i++) {
          S.flip.frame(1 / 60, 1.6)
          B.frame(0.06)
        }
        S.flip.playing = false
        S.flip.t = 5
        B.say('through the house', 99)
        S.flip.speed = 0.1
        B.frame(0.01)
      },
      'flip cameras': () => {
        U.screens.flip.cameras()
      },
      'flip keep': () => {
        U.screens.flip.unfold()
        U.screens.flip.shapes()
      },
      'flip working': async () => {
        const c = game.clip
        game.clip = () => new Promise(() => {})
        U.screens.flip.make('square')
        U.screens.flip.progress({ k: 0.43 })
        game.clip = c
      },
      'flip share': () => {
        const B = U.screens.flip,
          I = B.inner,
          b = document.createElement('div')
        I.innerHTML = '<h2>There it is</h2><p>12.4 MB</p>'
        b.innerHTML =
          '<button type="button" class="btn main"><span class="in"><b>Share it</b></span></button><button type="button" class="btn row"><span class="in"><b>Throw it away</b></span></button>'
        I.append(...b.children)
      },
      'the wall with a fridge': () => {
        U.screens.flip.film = null
        U.screens.flip.pop = null
        game.flipbook(false)
        U.hide()
        U.near(null)
        U.root.classList.remove('hub')
        U.hud.close()
        U.thumbs.show(false)
        U.driving = false
        game.set.nibs.works = [0, 1, 2, 3, 4]
        game.set.seen.fridge = 1
        U.show('wall')
      },
      'the wall, fridge driven': () => {
        game.set.stamps['fridge:race'] = 3
        game.set.best['fridge:race'] = { time: 754.3, lap: 151.02 }
        game.set.coverage.fridge = 1
        U.now.fill()
      },
      'a picture on the fridge': () => U.stand('fridge'),
      'poster fridge': async () => {
        U.hide()
        await drive('fridge', 'race')
        await finish(res('race'))
      },
      'cover fridge': () => {
        U.hide()
        U.cover.classList.remove('gone')
        U.cover.classList.add('live')
        U.cover.innerHTML = U.roadPage(game.session.map)
      },
      'the grid': () => {
        U.hud.close()
        U.thumbs.show(false)
        U.hide()
        U.driving = false
        U.cover.classList.remove('gone')
        U.cover.classList.add('live')
        U.cover.innerHTML = U.gridPage()
      },
      'the cover': () => {
        U.cover.innerHTML = U.roadPage(game.session.map)
      },
      garage: async () => {
        U.cover.classList.remove('live')
        game.tick = T0
        await U.garage()
        game.tick = () => {}
        U.cover.classList.remove('live', 'gone')
      },
      'garage pens': () => U.now.turn('pens'),
      'garage cars': () => U.now.turn('cars'),
      'two, on the way in': async () => {
        game.tick = T0
        await U.start('porto', 'race', { two: true })
        for (let i = 0; i < 60 && !U.two; i++) await busily()
        game.tick = () => {}
        U.cover.classList.remove('live', 'gone')
        U.two.frame(1 / 60)
      },
      'two, driving': () => {
        const S = game.session
        for (const [k, h] of U.two.halves.entries()) {
          h.hud.el.classList.add('ready')
          h.hud.el.querySelector('.sheetname')?.remove()
          h.tell('')
          busy(S.seats[k], h)
        }
      },
      'two, one of them is home': () => {
        U.two.halves[0].hud.$.chain.classList.remove('live')
        U.two.halves[1].tell('<b>third is taken</b>half a minute more', 'late')
      },
      'little, driving': async () => {
        game.tick = T0
        await U.start('fridge', 'free', { little: true })
        for (let i = 0; i < 60 && !U.little?.live; i++) await busily()
        game.tick = () => {}
        U.cover.classList.remove('live', 'gone')
        U.root.classList.remove('hub')
      },
      'little, the end': () => {
        U.little.lay()
        U.little.stick()
        U.little.el.classList.add('choose')
        for (const a of document.getAnimations()) a.finish?.()
      },
      'behind a painting': () => {
        U.waiting('sumi')
      },
      'the paper tore': () => {
        U.event('torn')
      },
      'no paper': () => {
        U.show('torn', { never: true })
      },
      'paper that did not come': () => {
        U.show('torn', { lost: new Error('Failed to fetch'), again() {} })
      }
    },
    set(W, H, bar, notch) {
      const R = U.root,
        tall = H > W
      Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => H - bar })
      R.style.bottom = bar + 'px'
      for (const [k, v] of Object.entries(
        notch ? (tall ? { t: 59, b: 34, l: 0, r: 0 } : { t: 0, b: 21, l: 59, r: 59 }) : { t: 0, b: 0, l: 0, r: 0 }
      ))
        R.style.setProperty('--' + k, v + 'px')
      dispatchEvent(new Event('resize'))
      if (U.now?.frame && U.now.vis) U.now.frame(1 / 60, game.session)
      if (U.driving && U.hud.live && !game.paused && !game.session.flip) {
        U.hud.wide = 0
        for (let i = 0; i < 6; i++) U.hud.frame(1 / 240, game.session)
      }
      if (U.driving && U.two && game.session.seats && !game.paused)
        for (const [k, h] of U.two.halves.entries()) {
          h.hud.wide = 0
          for (let i = 0; i < 6; i++) h.hud.frame(1 / 240, game.session.seats[k])
        }
      this.each[this.name]?.()
    },
    each: {},
    look(W, H) {
      for (const a of document.getAnimations()) if (a instanceof CSSTransition) a.finish() // what is on its way out has gone
      const out = [],
        boxes = [],
        shown = (e) => {
          for (let q = e; q && q !== document.body; q = q.parentElement) {
            const c = getComputedStyle(q)
            if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.06) return false
          }
          return true
        },
        name = (e) =>
          (e.closest('button')?.textContent.trim().slice(0, 24) || e.textContent.trim().slice(0, 24)) +
          ' <' +
          (e.getAttribute('class') || e.parentElement.getAttribute('class') || e.tagName) +
          '>',
        phone = Math.min(W, H) < 500
      // the interface itself; and with two people the half of each
      for (const R of [U.root, ...document.querySelectorAll('.half:not(.away)')]) {
        const room = R === U.root ? { left: 0, top: 0, right: W, bottom: H } : R.getBoundingClientRect()
        boxes.length = 0
        const w = document.createTreeWalker(R, NodeFilter.SHOW_TEXT)
        while (w.nextNode()) {
          const n = w.currentNode,
            e = n.parentElement
          if (!n.data.trim() || !e || e.closest('.sr,style,.smear b:nth-child(-n+3),.st') || !shown(e)) continue
          const svg = e.closest('svg')
          if (svg && !e.classList.contains('body')) continue
          const g = document.createRange()
          g.selectNodeContents(n)
          for (const r of svg ? [e.getBoundingClientRect()] : g.getClientRects()) {
            if (r.width < 1) continue
            const f = r.height,
              caps = getComputedStyle(e).fontFamily.startsWith('Mark')
            boxes.push({ e, t: 'text', x0: r.left, x1: r.right, y0: r.top + f * 0.17, y1: r.bottom - f * (caps ? 0.2 : 0.06), n: name(e) })
          }
          const fs = parseFloat(getComputedStyle(e).fontSize) * (e.closest('.swing') ? 0.67 : 1)
          if (phone && fs < 11.4) out.push(`small ${fs.toFixed(1)}px: ${name(e)}`)
        }
        for (const e of R.querySelectorAll('.hud .six i, .hud .nibs, .hud .flask, .hud .rub > svg'))
          if (shown(e)) {
            const r = e.getBoundingClientRect()
            if (r.width > 1)
              boxes.push({
                e,
                t: 'drawing',
                x0: r.left,
                x1: r.right,
                y0: r.top,
                y1: r.bottom,
                n: '(' + (e.getAttribute('class') || 'sixth of a lap') + ')'
              })
          }
        for (const e of R.querySelectorAll('button, input, [role=slider]')) {
          if (!shown(e)) continue
          const r = e.getBoundingClientRect()
          if (r.width > 1) boxes.push({ e, t: 'button', x0: r.left, x1: r.right, y0: r.top, y1: r.bottom, n: name(e) })
        }
        for (const q of boxes) {
          const d = [room.left - q.x0, room.top - q.y0, q.x1 - room.right, q.y1 - room.bottom].map((v) => Math.round(v)),
            m = Math.max(...d)
          if (m > 1) out.push(`${q.t} ${['left', 'top', 'right', 'bottom'][d.indexOf(m)]} by ${m}: ${q.n}`)
        }
        const loose = '.stamp,.lead,.pop,.say,.bankstamp,.smear,.word,.fresh,.flag'
        for (let i = 0; i < boxes.length; i++)
          for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i],
              c = boxes[j]
            if (
              a.e.contains(c.e) ||
              c.e.contains(a.e) ||
              a.e.closest(loose) ||
              c.e.closest(loose) ||
              (a.e.closest('.wordmark') && c.e.closest('.wordmark'))
            )
              continue
            const w2 = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0),
              h = Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0)
            if (w2 <= 2 || h <= 2) continue
            const k = (w2 * h) / Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (c.x1 - c.x0) * (c.y1 - c.y0))
            if (k > 0.12) out.push(`overlap ${(k * 100) | 0}%: ${a.n} / ${c.n}`)
          }
      }
      const sc = U.root.querySelector('.settings.open')
      if (sc && sc.scrollHeight > sc.clientHeight + 3) out.push(`settings has to be scrolled, ${sc.scrollHeight - sc.clientHeight}px`)
      return [...new Set(out)]
    }
  }
})
const names = await p.evaluate('Object.keys(FIT.screens)')
let checks = 0
// what has to be there: a button can also go missing altogether, and then everything fits
const MUST = {
  wall: 'museum|garage|settings|little hands|Porto Storto|Sumi Pass|The Works|Blackout|The Margins|The Quiet Planet|Issue No. 1|day|own',
  'a picture': 'Back|race|drift|sketch|trace|as it is|Festa|One person|Two people',
  'the wall with a fridge': 'The Fridge',
  'garage cars': 'Fair Copy|Needle|Brick|Hairline|Grand Arc|Number Two|Big Softy|Soot|Take it out',
  keeping: 'the drawing|the film|That will do',
  'little hands': 'Here you are|Not now',
  'the paper tore': 'Take a new sheet',
  'paper that did not come': 'Try again|Not now',
  'keeping, the film': 'Never mind',
  'the good bits': 'Again|Keep|Look for yourself|Back',
  pause: 'Back to it|Start again|Flip-book|Look round|Settings|Leave it',
  'flip-book': 'before|Play or pause|next good moment|Speed|Camera|Keep this bit|Shut|Time',
  'flip cameras': 'the director|right behind|from the kerb|at the wheel|from above|walk round it',
  'flip keep': 'square|wide|tall',
  'flip working': 'Stop'
}
for (const k of ['race', 'two', 'drift', 'trace', 'fridge']) MUST['poster ' + k] = 'The good bits|Keep|Again|Out'
for (const n of names) {
  await p.setViewportSize({ width: 1280, height: 720 })
  await p.evaluate('FIT.set(1280, 720, 0, false)')
  const err = await p.evaluate(async (n) => {
    try {
      FIT.name = n
      await FIT.screens[n]()
      if (n === 'race pops') FIT.each[n] = FIT.screens[n]
    } catch (e) {
      return String(e.stack || e).slice(0, 400)
    }
  }, n)
  if (err) {
    bad++
    console.log('CANNOT OPEN', n, err)
    continue
  }
  if (only && !only.some((o) => n.includes(o))) continue
  await p.waitForTimeout(60)
  if (MUST[n]) {
    const L = await p.evaluate(
        `[...document.querySelectorAll('.screen.open :is(button, [role=slider])')].map((b) => (b.getAttribute('aria-label') || '') + ' ' + b.textContent)`
      ),
      gone = MUST[n].split('|').filter((t) => !L.some((l) => l.toLowerCase().includes(t.toLowerCase())))
    if (gone.length) {
      bad++
      console.log(`${n}: MISSING ${gone.join(', ')}`)
    }
  }
  for (const [W, H] of SIZES) {
    await p.setViewportSize({ width: W, height: H })
    const phone = Math.min(W, H) < 500,
      B = phone ? (H > W ? 180 : 50) : 84
    for (const [bar, notch] of [
      [0, 0],
      [B, 0],
      [0, 1],
      [B, 1]
    ]) {
      if (((notch || bar) && Math.min(W, H) > 1000) || (notch && !phone) || (bar && notch && H > W) || (notch && Math.max(W, H) < 780))
        continue
      await p.evaluate(([W, H, bar, notch]) => FIT.set(W, H, bar, notch), [W, H, bar, notch])
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      const r = await p.evaluate(([W, H]) => FIT.look(W, H), [W, H - bar])
      checks++
      for (const m of r) {
        bad++
        const k = n + '|' + m.replace(/\d+/g, '#'),
          c = (said.get(k) || 0) + 1
        said.set(k, c)
        if (c <= 3) console.log(`${n} @ ${W}x${H}${bar ? ' bar' : ''}${notch ? ' notch' : ''}: ${m}`)
      }
      if (opt.shots && !bar && !notch) {
        fs.mkdirSync('shots/fits', { recursive: true })
        await p.screenshot({ path: `shots/fits/${n.replace(/ /g, '-')}_${W}x${H}.jpg`, type: 'jpeg', quality: 80 })
      }
    }
  }
}
console.log(`${ENGINE}: ${names.length} screens, ${SIZES.length} sizes, ${checks} checks, ${bad ? bad + ' problems' : 'all fits'}`)
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 4000))])
stop()
process.exit(bad ? 1 : 0)
