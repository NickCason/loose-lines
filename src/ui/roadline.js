import { curve, rnd } from './ink.js'

const NS = 'xmlns="http://www.w3.org/2000/svg"'
/** A road from above, as points from its start on, in a box of w by h; it is turned if it fits better that way. at(i): the same for one point of the road. */
export function fromAbove(road, w, h) {
  const [x0, z0, x1, z1] = road.box,
    turn = x1 - x0 > z1 - z0 !== w > h,
    P = [],
    W = turn ? z1 - z0 : x1 - x0,
    H = turn ? x1 - x0 : z1 - z0,
    k = Math.min((w - 24) / W, (h - 24) / H),
    ox = (w - W * k) / 2,
    oy = (h - H * k) / 2,
    from = Math.round(road.startI || 0),
    at = (i) => {
      const j = (i + from) % road.n
      return turn ? [ox + (z1 - road.z[j]) * k, oy + (x1 - road.x[j]) * k] : [ox + (x1 - road.x[j]) * k, oy + (z1 - road.z[j]) * k]
    }
  for (let i = 0; i < road.n; i += 5) P.push(at(i))
  P.push(P[0])
  return { P, at }
}
/** The same as one brush line, as svg. */
export function roadline(road, w = 300, h = 170, cls = '') {
  const { P, at } = fromAbove(road, w, h),
    s = at(0),
    t = at(14),
    a = Math.atan2(t[1] - s[1], t[0] - s[0]),
    c = Math.cos(a),
    q = Math.sin(a),
    T = (u, v) => `${(s[0] + c * u - q * v).toFixed(1)} ${(s[1] + q * u + c * v).toFixed(1)}`,
    r = rnd(6),
    J = (n) => P.map(([x, y]) => [x + (r() - 0.5) * n, y + (r() - 0.5) * n])
  return `<svg ${NS} class="roadline ${cls}" viewBox="0 0 ${w} ${h}"><path class="b1" pathLength="1" d="${curve(P)}"/><path class="b2" d="${curve(J(1.6))}"/><path class="flagline" d="M${T(0, -8)}L${T(0, 8)}M${T(5, -12)}L${T(17, -12)}M${T(12, -16)}L${T(18, -12)}L${T(12, -8)}"/></svg>`
}
