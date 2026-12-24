// The road of the Quiet Planet, written by a turtle: it walks, and with every metre it turns a little.
// It begins on the salt lake and goes round by the hand, the dunes, the canyon, the needles and once round the mesa, and comes home through the bones.
import { clamp, lerp, smooth, wrapPi } from '../../core/math.js'
import { Road } from '../../core/road.js'

/** name: [length in metres, turn in degrees (+ left), share of the length spent on getting into the bend and out of it]. The lengths of `mouth` and `under` are what closes the loop. */
const WALK = {
  lake: [130, 0],
  hand: [150, -112, 0.2],
  crest1: [56, 26, 0.3],
  crest2: [66, -42, 0.3],
  crest3: [44, 16, 0.3],
  door: [118, -110, 0.22],
  mouth: [77.193, 0],
  canyon1: [66, 44, 0.3],
  canyon2: [86, -66, 0.25],
  canyon3: [74, 50, 0.3],
  canyon4: [46, -28, 0.3],
  needles: [80, -48, 0.2],
  under: [20.069, 0],
  mesa: [300, 300, 0.05],
  bridge: [46, 0],
  high: [66, -30, 0.3],
  bones: [124, 0],
  leap: [50, 0]
}
/** Metres along where each piece begins. */
export const M = {}
let sum = 0
for (const [name, [len]] of Object.entries(WALK)) {
  M[name] = sum
  sum += len
}
export const LENGTH = sum,
  START = 50,
  LIP = M.leap,
  /** Here the road runs on an arch of rock, high above the road that comes from the needles. */
  BRIDGE = [M.bridge - 17, M.high + 19]

/** [metres along, height, width]: in between it is as smooth as sand. */
const SHAPE = [
  [0, 0, 32],
  [M.hand + 20, 0, 31],
  [M.crest1 - 26, 1.6, 28],
  // the dunes: a long way up on the side of the wind, and then there is no more road for a moment
  [M.crest1 + 22, 7.8, 25],
  [M.crest1 + 37, 3.8, 25],
  [M.crest1 + 52, 3.5, 25],
  [M.crest2 + 42, 9.6, 25],
  [M.crest2 + 57, 5.2, 25],
  [M.crest3 + 4, 4.9, 26],
  [M.crest3 + 36, 7.9, 27],
  [M.door + 60, 5.6, 28],
  [M.mouth + 30, 2.4, 25],
  [M.canyon1 + 30, 1.4, 22],
  [M.canyon2 + 40, 2, 22.5],
  [M.canyon3 + 40, 2.6, 22],
  [M.canyon4 + 30, 3, 23],
  [M.needles + 50, 3.6, 25],
  [M.mesa + 10, 4.2, 25],
  [M.mesa + 150, 13, 25],
  [M.mesa + 288, 21.4, 24],
  [M.bridge + 24, 22.2, 21],
  [M.high + 30, 20.6, 22],
  [M.bones + 10, 16.8, 23],
  // out of the mouth
  [M.leap - 30, 5, 24],
  [M.leap - 14, 4.4, 25],
  [M.leap, 4.9, 26],
  [M.leap + 13, 0.7, 28],
  [M.leap + 19, 0, 30],
  [LENGTH, 0, 32]
]
const shape = (s, k) => {
  let i = 1
  while (i < SHAPE.length - 1 && SHAPE[i][0] < s) i++
  const a = SHAPE[i - 1],
    b = SHAPE[i],
    t = clamp((s - a[0]) / (b[0] - a[0]))
  return lerp(a[k], b[k], k === 1 ? 0.35 * t + 0.65 * smooth(0, 1, t) : smooth(0, 1, t))
}

/** What the wheels roll on: salt, trodden sand, slabs. All of it is good, hard ground. */
const KIND = [
  [0, 'concrete'],
  [M.hand + 70, 'asphalt'],
  [M.mouth + 40, 'plaza'],
  [M.needles + 10, 'asphalt'],
  [M.mesa + 20, 'plaza'],
  [M.high + 30, 'asphalt'],
  [M.leap + 2, 'concrete']
]
const kind = (s) => KIND.findLast(([from]) => s >= from)[1]

const P = []
{
  const STEP = 0.5
  let x = 0,
    z = 0,
    yaw = 0,
    s = 0,
    next = 0
  for (const [len, turn, ease = 0] of Object.values(WALK)) {
    const n = Math.round(len / STEP),
      ds = len / n
    for (let i = 0; i < n; i++) {
      if (s >= next && s < LENGTH - 6) {
        P.push([x, z, shape(s, 1), shape(s, 2), 0, kind(s)])
        next = s + 8
      }
      const u = (i + 0.5) / n,
        a = (((turn * Math.PI) / 180 / n) * (ease ? Math.min(1, u / ease, (1 - u) / ease) : 1)) / (1 - ease)
      yaw += a / 2
      x += Math.sin(yaw) * ds
      z += Math.cos(yaw) * ds
      yaw += a / 2
      s += ds
    }
  }
}
/** Outsides of bends are a little higher. (+ raises the left side.) */
const bank = (s) => {
  const lift = (a, b, k) => k * smooth(a - 14, a + 18, s) * (1 - smooth(b - 18, b + 14, s))
  return (
    lift(M.hand + 40, M.crest1, 0.05) + lift(M.door, M.mouth, 0.075) + lift(M.needles, M.under, 0.045) - lift(M.mesa + 10, M.bridge, 0.02)
  )
}
P.forEach((p, i) => {
  p[4] = bank(i * 8)
})
export const ROAD = P

/** The same road as the game will build from these points, for whoever has to know the way before the world exists. */
export const road = new Road(ROAD)
/** The turning point of the long bend, and how far from it the road runs. */
export const MESA = (() => {
  const a = road.at(M.mesa + 60, 0, {}),
    b = road.at(M.mesa + 220, 0, {}),
    turn = wrapPi(b.yaw - a.yaw + Math.PI * 2),
    r = Math.hypot(a.x - b.x, a.z - b.z) / 2 / Math.abs(Math.sin(turn / 2))
  return { x: a.x + Math.cos(a.yaw) * r, z: a.z - Math.sin(a.yaw) * r, r }
})()
