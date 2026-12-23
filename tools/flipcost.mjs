// node tools/flipcost.mjs [map] [slow-down 6]: what the flip-book costs on a phone: a phone-sized page, the processor slowed down through the debugger. Time the tape takes per frame while driving, garbage it makes (none), memory, how long the book takes to open, and frames while it plays.
import { chromium } from 'playwright'
const [map = 'porto', slow = '6'] = process.argv.slice(2),
  PORT = process.env.PORT || 5310
setTimeout(() => {
  console.log('WATCHDOG')
  process.exit(3)
}, 168000).unref()
const b = await chromium.launch({
    channel: 'chromium',
    env: {
      ...process.env,
      ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
    },
    args: [
      '--headless=new',
      '--use-angle=gl-egl',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
      '--mute-audio',
      '--js-flags=--expose-gc'
    ]
  }),
  x = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }),
  p = await x.newPage(),
  c = await x.newCDPSession(p)
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 500)))
await p.goto(`http://127.0.0.1:${PORT}/?map=${map}&mode=race&bot&skip&fixed&mute`, { timeout: 60000 })
await p.waitForFunction('window.game?.session?.phase === "race"', null, { timeout: 60000, polling: 50 })
const heap = async () => {
  await p.evaluate('gc()')
  return (await c.send('Runtime.getHeapUsage')).usedSize
}
await c.send('Emulation.setCPUThrottlingRate', { rate: +slow })
const drive = await p.evaluate(async () => {
  const S = game.session,
    T = S.tape,
    names = ['step', 'hear', 'mark', 'puff', 'burst', 'soak', 'note'],
    own = {}
  let sum = 0,
    deep = 0,
    n = 0,
    js = 0
  for (const k of names) {
    own[k] = T[k]
    T[k] = function (...a) {
      if (deep) return own[k].apply(T, a)
      deep = 1
      const t = performance.now()
      own[k].apply(T, a)
      sum += performance.now() - t
      deep = 0
    }
  }
  const tick = game.tick.bind(game),
    wild = S.bots[0].step.bind(S.bots[0])
  S.bots[0].step = (dt) => {
    const o = wild(dt),
      k = (S.time - T.t0) % 9
    if (k > 6 && k < 7.4) {
      o.steer = 1
      o.hand = k < 7
      o.throttle = 1
      o.brake = 0
    }
    return o
  }
  game.tick = (t) => {
    const s = performance.now()
    tick(t)
    js += performance.now() - s
    n++
  }
  const t0 = performance.now()
  await new Promise((r) => setTimeout(r, 25000))
  const ms = performance.now() - t0
  game.tick = tick
  for (const k of names) delete T[k]
  return {
    fps: +((n / ms) * 1000).toFixed(1),
    'script ms a frame': +(js / n).toFixed(2),
    'tape ms a frame (with the stopwatch)': +(sum / n).toFixed(3),
    'game seconds': +(T.n / 30).toFixed(1)
  }
})
console.log('driving, processor', slow + 'x slower', JSON.stringify(drive))
await p.evaluate('game.pause()')
const h0 = await heap()
const steps = await p.evaluate(() => {
    const T = game.session.tape,
      S = game.session,
      n0 = T.n,
      on = T.on,
      time = S.time,
      t = performance.now()
    T.on = true
    for (let i = 0; i < 48000; i++) T.step()
    const ms = performance.now() - t
    T.n = n0
    T.fine.n = Math.min(T.fine.n, 1e9)
    T.on = on
    S.time = time
    return ms
  }),
  h1 = (await c.send('Runtime.getHeapUsage')).usedSize
console.log(
  '400 s of physics steps through the tape:',
  steps.toFixed(0),
  'ms =',
  ((steps / 48000) * 1000).toFixed(2),
  'us a step,',
  (steps / 24000).toFixed(4),
  'ms a frame; garbage',
  Math.max(0, Math.round((h1 - h0) / 1024)),
  'kB in all'
)
const h2 = await heap(),
  open = await p.evaluate(async () => {
    const t = performance.now(),
      F = game.flipbook(true),
      a = performance.now() - t
    while (document.querySelector('.flip.riffling')) await new Promise(requestAnimationFrame)
    F.camera = 'director'
    F.playing = false
    const t1 = performance.now()
    F.t = 5
    F.show(game.aspect)
    const first = performance.now() - t1
    let t2 = performance.now(),
      k = 0
    for (let s = F.to; s > 0; s -= F.to / 25) {
      F.t = s
      F.show(game.aspect)
      k++
    }
    const back = (performance.now() - t2) / k
    F.t = 0
    F.playing = true
    const G = []
    let last = performance.now()
    await new Promise((ok) => {
      const f = (t) => {
        G.push(t - last)
        last = t
        G.length < 240 ? requestAnimationFrame(f) : ok()
      }
      requestAnimationFrame(f)
    })
    G.shift()
    G.sort((a, b) => a - b)
    return {
      'open ms': Math.round(a),
      'first picture ms': Math.round(first),
      'a jump back ms': +back.toFixed(1),
      'playing, median frame ms': +G[G.length >> 1].toFixed(1),
      'worst of 240': +G[G.length - 1].toFixed(1),
      'tape MB': +(game.session.tape.bytes / 1e6).toFixed(2)
    }
  }),
  h3 = await heap()
console.log(JSON.stringify(open), 'book itself', Math.round((h3 - h2) / 1024), 'kB of heap')
await p.evaluate('game.flipbook(false)')
console.log('after shutting', Math.round(((await heap()) - h2) / 1024), 'kB more than before')
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(0)
