// A whole session without a browser: the real cars, houses, people and page, and a renderer that draws nothing. For tests.
import { Session } from '../src/race/session.js'
import { buildMap } from '../src/kit/world.js'
import { loadMap } from '../src/maps/index.js'
import { MODS } from '../src/maps/list.js'
export const blind = () => ({
  autoClear: true,
  render() {},
  setRenderTarget() {},
  getRenderTarget: () => null,
  setClearColor() {},
  clear() {},
  clearDepth() {},
  initTexture() {},
  getContext: () => ({ flush() {} }),
  getDrawingBufferSize: (v) => v.set(1280, 720),
  getSize: (v) => v.set(1280, 720),
  getPixelRatio: () => 1,
  setPixelRatio() {},
  setSize() {},
  setViewport() {},
  setScissor() {},
  setScissorTest() {},
  info: { render: { calls: 0, triangles: 0 } }
})
const built = new Map()
export async function open(id, opt = {}) {
  const map = await loadMap(id)
  if (!built.has(id))
    built.set(id, () => {
      const { data } = buildMap(map)
      data.waterY = map.water?.y
      return data
    })
  const S = new Session(blind(), map, built.get(id)(), { quality: 1, ...opt })
  S.hero._stand()
  S.skip = true
  S.page.setSize(1280, 720, 1280, 720)
  return S
}
/** Hands and feet at rest, and hands and feet that make for the point x z at about v metres a second. */
export const REST = { steer: 0, throttle: 0, brake: 0, hand: false, boost: false }
export function to(S, x, z, v = 14) {
  const c = S.car,
    a = Math.atan2(x - c.x, z - c.z) - c.yaw
  return {
    ...REST,
    steer: Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a)) * 2)),
    throttle: c.speed < v ? 1 : 0,
    brake: c.speed > v + 4 ? 1 : 0
  }
}
/** A hooligan: the bot at the wheel, but every eleven seconds he goes for the nearest thing ahead that will break, and then throws the tail out. He aims, so he hits things whatever the car handles like. The same every time. */
export function hooligan(S, { undo = [], back = [] } = {}) {
  const u = undo.slice(),
    b = back.slice(),
    D = S.data.solids
  let at = 0
  const turn = (i) => {
      const c = S.car,
        a = Math.atan2(D[i * 16] - c.x, D[i * 16 + 1] - c.z) - c.yaw
      return Math.atan2(Math.sin(a), Math.cos(a))
    },
    pick = () => {
      const c = S.car
      let best = 0,
        bd = 45
      for (let i = 1; i < S.data.objects; i++) {
        const o = i * 16
        if (!(D[o + 11] & 1) || S.solids.broken[i] || D[o + 7] > 12 || D[o + 5] > c.y + 1 || D[o + 6] < c.y + 0.3) continue
        const d = Math.hypot(D[o] - c.x, D[o + 1] - c.z)
        if (d < bd && d > 5 && Math.abs(turn(i)) < 0.5) {
          bd = d
          best = i
        }
      }
      return best
    }
  return (dt) => {
    const t = S.time - 100,
      o = { ...S.bots[0].step(dt), boost: S.score.ink > 0.4 },
      k = t % 11
    if (k > 5.6 && k < 8.4) {
      if (!at || S.solids.broken[at] || Math.abs(turn(at)) > 1.2) at = pick()
      if (at) {
        o.steer = Math.max(-1, Math.min(1, turn(at) * 2.5))
        o.hand = false
        o.throttle = 1
        o.brake = 0
      }
    } else at = 0
    if (k >= 8.4 && k < 9.6) {
      o.steer = Math.floor(t / 11) % 2 ? 1 : -1
      o.hand = k < 9.2
      o.throttle = 1
      o.brake = 0
    }
    if (u.length && S.tape && S.time - S.tape.t0 > u[0]) {
      u.shift()
      o.undo = true
    }
    if (b.length && S.tape && S.time - S.tape.t0 > b[0]) {
      b.shift()
      o.reset = true
    }
    return o
  }
}
/** Drive until the clock says `secs` after GO. each(S): after every frame. fps may be a function of the frame number, to be as uneven as a real screen. */
export function drive(S, secs, wheel, { fps = 60, each = null, stop = null } = {}) {
  let n = 0
  while (!stop?.(S) && (S.phase === 'intro' || S.phase === 'grid' || S.time - S.tape.t0 < secs) && n < 60000) {
    const dt = 1 / (typeof fps === 'function' ? fps(n) : fps)
    S.frame(dt, wheel(dt), 16 / 9)
    S.draw(dt)
    n++
    each?.(S)
  }
  return n
}

/** A graphics card that says yes to everything. Enough for three.js to set itself up; nothing is drawn with it. */
const card = new Proxy(
  {},
  {
    get: (_, k) =>
      ({
        getParameter: (n) => (n === 'VERSION' ? 'WebGL 2.0' : /BOX|VIEWPORT/.test(n) ? [0, 0, 1, 1] : 16),
        getShaderPrecisionFormat: () => ({ precision: 23 })
      })[k] ?? (/^[A-Z]/.test(String(k)) ? k : () => ({}))
  }
)
/**
 * The whole game in a window of its own, without a browser: the real Game, and an interface that only writes down what it is told.
 * told: those events. hide(yes): another app comes in front, or goes. press(code): a key. event(name, more): anything else that happens to the window. pads: put a game pad in. frames(n, stop): time goes by.
 */
export async function desk({ audio = null, touch = null, phone = false } = {}) {
  const view = new EventTarget(),
    doc = Object.assign(new EventTarget(), { hidden: false }),
    told = [],
    pads = [],
    say = (where, name, more) => where.dispatchEvent(Object.assign(new Event(name, { cancelable: true }), more)),
    page = {
      document: doc,
      addEventListener: view.addEventListener.bind(view),
      navigator: { getGamepads: () => pads },
      location: { search: '?debug' }, // or game.js asks Vite what kind of build this is
      matchMedia: () => ({ matches: phone }),
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 1,
      Request: class {},
      fetch: async () => {
        throw new Error('there is no network here') // so the car is the stand-in made of boxes
      },
      Worker: class {
        async postMessage({ k, id }) {
          this.onmessage({ data: { k, data: buildMap((await MODS[id]()).default).data } })
        }
      }
    }
  for (const k in page) Object.defineProperty(globalThis, k, { value: page[k], configurable: true, writable: true })
  const { Game } = await import('../src/game.js' + (phone ? '?phone' : '')), // it looks once, when it is loaded
    game = new Game({ addEventListener() {}, getContext: () => card, style: {} }, { touch, event: (e) => told.push(e) }, audio)
  game.gl = blind()
  let now = performance.now()
  return {
    game,
    told,
    pads,
    event: (name, more) => say(view, name, more),
    press(code) {
      say(view, 'keydown', { code })
      say(view, 'keyup', { code })
    },
    hide(yes = true) {
      doc.hidden = yes
      say(doc, 'visibilitychange')
    },
    frames(n, stop) {
      while (n-- > 0 && !stop?.()) game.tick((now += 1000 / 60))
    }
  }
}
