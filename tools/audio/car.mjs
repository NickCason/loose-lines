// Renders the car's worklet in Node, without a browser: node tools/audio/car.mjs <out folder> [scene ...]
// A scene is a length in seconds and a function of time that returns the game state (and may post events).
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'

export const SR = 48000
let Car
globalThis.sampleRate = SR
globalThis.AudioWorkletProcessor = class {
  constructor() {
    this.port = { onmessage: null }
  }
}
globalThis.registerProcessor = (_, c) => {
  Car = c
}
await import('../../src/audio/engine.worklet.js')

const line = (t, ...pts) => {
  // piecewise linear: t0,v0,t1,v1,...
  for (let i = 0; i < pts.length - 2; i += 2)
    if (t < pts[i + 2]) return t <= pts[i] ? pts[i + 1] : pts[i + 1] + ((pts[i + 3] - pts[i + 1]) * (t - pts[i])) / (pts[i + 2] - pts[i])
  return pts[pts.length - 1]
}
const base = { rpm: 0, thr: 0, load: 0, gear: 1, speed: 0, slip: 0, drift: 0, ground: 1, surf: 0, boost: 0, scrape: 0, time: 1, cam: 0.5 }
const drive = (rpm, on) => ({ rpm, thr: on, load: on ? 1 : -1, gear: 3, speed: 8 + 40 * rpm })

export const SCENES = {
  idle: [4, () => ({})],
  sweepOn: [6, (t) => drive(line(t, 0, 0.05, 6, 0.98), 1)],
  sweepOff: [6, (t) => drive(line(t, 0, 0.98, 6, 0.05), 0)],
  on60: [2.5, () => drive(0.6, 1)],
  off60: [2.5, () => drive(0.6, 0)],
  full: [4, (t) => drive(line(t, 0, 0.55, 4, 0.97), 1)],
  limiter: [2, () => ({ ...drive(1, 1), speed: 30 })],
  lift: [5, (t) => (t < 2 ? drive(line(t, 0, 0.5, 2, 0.92), 1) : drive(line(t, 2, 0.92, 5, 0.45), 0))],
  gears: [
    8,
    (t) => {
      const g = Math.min(3, Math.floor(t / 2)),
        u = (t % 2) / 2
      return { ...drive(0.55 + 0.42 * u, 1), gear: g + 2, speed: 12 + 5 * t, shift: u < 0.01 && t > 0.1 }
    }
  ],
  boost: [4, (t) => ({ ...drive(line(t, 0, 0.6, 4, 0.8), 1), boost: t > 1 && t < 3 ? 1 : 0 })],
  slow: [4, (t) => ({ ...drive(0.7, 1), slip: 0.6, drift: 1, time: t > 1.3 && t < 3 ? 0.3 : 1 })],
  drift: [
    8,
    (t) => ({
      ...drive(line(t, 0, 0.6, 2, 0.75, 4, 0.7, 8, 0.85), 1),
      speed: line(t, 0, 14, 8, 30),
      slip: line(t, 0, 0, 0.6, 0.1, 1.4, 0.5, 4, 0.75, 6, 0.95, 7.2, 0.4, 8, 0),
      drift: line(t, 1, 0, 2.5, 1, 7, 1, 8, 0)
    })
  ],
  gold: [
    9,
    (t) => ({
      ...drive(0.72 + 0.03 * Math.sin(t * 2), 0.8),
      speed: 22,
      edge: 1.2,
      slip: line(t, 0, 0, 1.5, 0.7, 8, 0.72, 9, 0),
      drift: line(t, 0, 0, 1.6, 0.6, 8, 0.6, 9, 0),
      gold: t > 2.5 && t < 7 ? 1 : 0
    })
  ], // a slide that finds the gold and holds it
  brink: [
    6,
    (t) => ({
      ...drive(0.55, 0.7),
      speed: 26,
      edge: line(t, 0, 0.3, 4, 1.15, 4.6, 1.3, 6, 0.4),
      slip: line(t, 4, 0, 4.8, 0.45, 5.4, 0.3, 6, 0)
    })
  ], // the grip runs out slowly
  tyres: [6, (t) => ({ rpm: 0, mute: 1, speed: line(t, 0, 10, 6, 34), slip: line(t, 0, 0.1, 1, 0.5, 6, 0.8), drift: line(t, 0, 0, 2, 1) })],
  surfaces: [14, (t) => ({ mute: 1, speed: 20, slip: t % 2 > 1 ? 0.7 : 0.05, drift: 0.5, surf: Math.floor(t / 2) })],
  scrape: [2, (t) => ({ mute: 1, speed: 20, scrape: t > 0.4 && t < 1.6 ? 0.9 : 0 })],
  rivals: [
    4,
    (t) => ({
      mute: 1,
      g0: 0.1,
      r0: 40,
      p0: -0.6,
      g4: line(t, 0, 0.02, 2, 0.14, 4, 0.02),
      r4: line(t, 0, 62, 2, 54, 4, 46),
      p4: line(t, 0, -1, 4, 1)
    })
  ],
  undo: [6, (t) => ({ ...drive(line(t, 0, 0.4, 3, 0.9), t < 2.6 ? 1 : 0), slip: 0.5, drift: 0.6, time: t > 3 && t < 5 ? -1.5 : 1 })]
}

// 'race:<tape.json>[:from[:seconds]]' plays a race from race.mjs. solo: engine | tyres | around
function race(path, from = 0, secs = 1e9) {
  const T = JSON.parse(readFileSync(path)),
    K = ['rpm', 'thr', 'load', 'gear', 'speed', 'slip', 'drift', 'ground', '', 'boost', 'scrape', 'time'],
    SF = ['asphalt', 'cobble', 'grass', 'wood', 'gravel', 'water', 'concrete'],
    E = T.events.filter((e) => e[1] === 'shift' || e[1] === 'gold')
  let k = E.findIndex((e) => e[0] >= from),
    gold = 0,
    gear = 1
  if (k < 0) k = 1e9
  from = +from
  return [
    Math.min(+secs, T.secs - from),
    (t) => {
      const i = Math.min(T.state.length - 1, ((from + t) * 60) | 0),
        q = T.state[i],
        s = {}
      K.forEach((n, j) => {
        if (n) s[n] = q[j]
      })
      s.surf = Math.max(0, SF.indexOf(q[8]))
      s.edge = q[14] ?? 0
      while (k < E.length && E[k][0] <= from + t) {
        const e = E[k++]
        if (e[1] === 'gold') gold = e[2] ? 1 : 0
        else {
          s.shift = e[2] >= gear ? 1 : -1
          gear = e[2]
        }
      }
      s.gold = gold
      ;(T.rivals[Math.min(T.rivals.length - 1, i >> 1)] || []).forEach((x, j) => {
        const near = 1 / (1 + (x[0] / 8) ** 1.7)
        s['g' + j] = near < 0.01 ? 0 : RIVAL * near
        s['r' + j] = (7 + 6 * x[2]) * (1 - 0.05 * j) * clamp(1 + x[1] / 140, 0.7, 1.4)
        s['p' + j] = x[3]
      })
      return s
    }
  ]
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  RIVAL = 0.09

export function render(name, solo) {
  const [len, state] = name.startsWith('race:') ? race(...name.slice(5).split(':')) : SCENES[name],
    n = Math.round((len * SR) / 128),
    car = new Car(),
    out = new Float32Array(n * 256)
  const p = {}
  for (const d of Car.parameterDescriptors) p[d.name] = [d.defaultValue]
  let was = 0
  if (solo) car.port.onmessage({ data: { solo } })
  const t0 = process.cpuUsage()
  for (let b = 0; b < n; b++) {
    if (b % 6 === 0) {
      // the game speaks 60 times a second
      const s = { ...base, ...state((b * 128) / SR) }
      if (s.shift && !was) car.port.onmessage({ data: { shift: s.shift === true ? 1 : s.shift } })
      was = s.shift
      for (const k in s) if (p[k]) p[k][0] = s[k]
      if (s.mute) car.fire = () => {}
    }
    const L = new Float32Array(128),
      R = new Float32Array(128)
    car.process([[]], [[L, R]], p)
    for (let i = 0; i < 128; i++) {
      out[(b * 128 + i) * 2] = L[i]
      out[(b * 128 + i) * 2 + 1] = R[i]
    }
  }
  return { out, cost: process.cpuUsage(t0).user / (len * 1e6) }
}

export function wav(path, x, channels = 2, rate = SR) {
  // 32-bit float
  const b = Buffer.alloc(44 + x.length * 4)
  b.write('RIFF', 0)
  b.writeUInt32LE(36 + x.length * 4, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(3, 20)
  b.writeUInt16LE(channels, 22)
  b.writeUInt32LE(rate, 24)
  b.writeUInt32LE(rate * channels * 4, 28)
  b.writeUInt16LE(channels * 4, 32)
  b.writeUInt16LE(32, 34)
  b.write('data', 36)
  b.writeUInt32LE(x.length * 4, 40)
  Buffer.from(x.buffer, x.byteOffset, x.byteLength).copy(b, 44)
  writeFileSync(path, b)
}

if (import.meta.url === 'file://' + process.argv[1]) {
  const dir = process.argv[2]
  mkdirSync(dir, { recursive: true })
  for (const name of process.argv.length > 3 ? process.argv.slice(3) : Object.keys(SCENES)) {
    const [scene, solo] = name.split('@'),
      { out, cost } = render(scene, solo),
      file = (scene.startsWith('race:') ? 'race-' + scene.split('/').pop().split('.')[0] : scene) + (solo ? '-' + solo : '')
    wav(`${dir}/${file}.wav`, out)
    console.log(file, 'cpu', (cost * 100).toFixed(1) + '%')
  }
}
