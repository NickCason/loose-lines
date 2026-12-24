// dev.html?map=porto : look at a map without the game. window.dev.view({...}) moves the camera; tools/shot.mjs drives it.
import * as THREE from 'three'
import { buildMap } from './kit/world.js'
import { Page } from './ink/page.js'
import { hasten, WINDOWS } from './ink/quick.js'
import { loadMap } from './maps/index.js'
const Q = new URLSearchParams(location.search),
  id = Q.get('map') || 'test',
  t0 = performance.now(),
  log = (...a) => console.log('[dev]', ...a)
const TRY = {
  1: {
    medium: 1,
    sun: [0.35, 0.8, -0.5],
    paper: 0xf4f0e4,
    ink: 0x1b1b22,
    haze: 0xf0ede4,
    skyTop: 0xc9ccd0,
    skyLow: 0xf6efe2,
    glow: 0xc93a2b,
    shade: 0x9aa3b8,
    hatch: [11, 1, 0.92, 0.1],
    wash: [0.8, 0.7, 0.2, 0.4],
    fog: [60, 300],
    bleed: 5,
    edge: 0.7
  },
  2: {
    medium: 2,
    sun: [0.45, 0.7, 0.55],
    paper: 0x1c4687,
    ink: 0xe9f1fb,
    dry: 0x173a74,
    haze: 0x24508f,
    glow: 0xffb347,
    skyTop: 0x123063,
    skyLow: 0x2b5a9b,
    shade: 0x0f2a57,
    hatch: [8, 0.5, 0.9, 0],
    wash: [0.42, 0.2, 0.3, 1],
    surf: { asphalt: 0x3f6fae, cobble: 0x4a78b0, grass: 0x2f6a9c, concrete: 0x4b7ab8 },
    fog: [120, 420],
    bleed: 1.2,
    edge: 0.15,
    grain: 0.12,
    vignette: 0.6
  }
}
const map = { ...(await loadMap(id)) }
if (Q.get('medium')) map.theme = TRY[Q.get('medium')]
const { data } = buildMap(map),
  t1 = performance.now()
log(
  'built',
  id,
  Math.round(t1 - t0),
  'ms',
  JSON.stringify(data.stats),
  'road',
  Math.round((await import('./core/road.js')).Road.from(data.road).length),
  'm'
)
const canvas = document.getElementById('c'),
  dpr = +(Q.get('dpr') || Math.min(2, devicePixelRatio)),
  gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
if (WINDOWS) hasten(gl.getContext())
gl.debug.onShaderError = (g, p, v, f) => {
  for (const s of [v, f]) {
    const m = g.getShaderInfoLog(s)
    if (m) {
      log('SHADER', m.slice(0, 900))
      const n = [...m.matchAll(/0:(\d+)/g)].slice(0, 3).map((x) => +x[1]),
        src = g.getShaderSource(s).split('\n')
      for (const l of n) log(l + ': ' + (src[l - 1] || '').slice(0, 700))
    }
  }
  log('LINK', g.getProgramInfoLog(p))
}
const page = new Page(gl, data, map.theme, { quality: +(Q.get('q') ?? 1) }),
  cam = new THREE.PerspectiveCamera(58, 1, 0.2, 1200),
  size = () => {
    const w = innerWidth,
      h = innerHeight
    gl.setPixelRatio(dpr)
    gl.setSize(w, h, false)
    page.setSize(w * dpr, h * dpr, w * dpr, h * dpr)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
  }
size()
addEventListener('resize', size)
page.washSheet(+(Q.get('wash') ?? 1))
page.u.uSkySoak.value = +(Q.get('wash') ?? 1)
let time = 0,
  last = performance.now()
const road = page.road
const dev = (window.dev = {
  page,
  cam,
  data,
  map,
  road,
  frames: 0,
  ms: 0,
  speed: 1,
  /** { s, d, up, back, side, look, fov } along the road, or { from:[..], to:[..] }, or { spot:'name' }, or { top: height, x, z } */
  view(v) {
    if (v.fov) {
      cam.fov = v.fov
      cam.updateProjectionMatrix()
    }
    if (v.spot) {
      const p = data.spots[v.spot]
      if (!p) return log('no spot', v.spot, Object.keys(data.spots))
      v = { from: p.from, to: p.to }
      cam.fov = p.fov
      cam.updateProjectionMatrix()
    }
    if (v.top) {
      const x = v.x ?? (road.box[0] + road.box[2]) / 2,
        z = v.z ?? (road.box[1] + road.box[3]) / 2
      cam.up.set(0, 0, 1)
      cam.position.set(x, v.top, z)
      cam.lookAt(x, 0, z)
    } else if (v.from) {
      cam.up.set(0, 1, 0)
      cam.position.set(...v.from)
      cam.lookAt(...v.to)
    } else {
      const { s = 0, d = 0, up = 2, back = 6, look = 14, side = 0, h = 1.2 } = v,
        a = road.at(s - back, d + side),
        b = road.at(s + look, d * 0.4)
      cam.up.set(0, 1, 0)
      cam.position.set(a.x, a.y + up, a.z)
      cam.lookAt(b.x, b.y + h, b.z)
    }
    cam.updateMatrixWorld()
  },
  /** Time the sheet every `step` metres of road (driver's view), waiting for the GPU each time. */
  bench(step = 60) {
    const g = gl.getContext(),
      px = new Uint8Array(4),
      out = []
    dev.busy = true
    for (let s = 0; s < road.length; s += step) {
      dev.view({ s, up: 2.1, back: 6, look: 18 })
      const one = () => {
        page.draw(cam, time, 0.016)
        g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px)
      }
      one()
      one()
      const t = performance.now()
      for (let i = 0; i < 4; i++) one()
      out.push([Math.round(s), +((performance.now() - t) / 4).toFixed(1), page.info.calls, Math.round(page.info.tris / 1000)])
    }
    dev.busy = false
    return out
  },
  smash(id, imp = [0, 1, 6]) {
    const t = data.tex,
      k = id * 24
    t[k + 3] = 1
    t[k + 8] = time
    t[k + 9] = t[k]
    t[k + 10] = t[k + 2] + 1
    t[k + 11] = t[k + 1]
    t.set(imp, k + 12)
    t[k + 15] = 0
    page.touch(id)
    page.shadowDirty = true
  },
  at(t) {
    time = t
  },
  get time() {
    return time
  }
})
dev.view({ s: 6 })
let acc = 0,
  n = 0
function frame() {
  const now = performance.now(),
    dt = Math.min(0.05, (now - last) / 1000)
  last = now
  time += dt * dev.speed
  page.draw(cam, time, dt)
  dev.frames++
  acc += dt
  if (++n === 60) {
    dev.fps = 60 / acc
    n = acc = 0
  }
  requestAnimationFrame(frame)
}
frame()
log('first frame', Math.round(performance.now() - t0), 'ms')
