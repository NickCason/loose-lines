// What shows the way: poles with long pennants, rows of pale stones, two thin lines over the salt. Turquoise is left, coral is right.
import { smooth, TAU } from '../../core/math.js'
import { inCanyon, LAKE, shore } from './land.js'
import { mirrored } from './mirror.js'
import { PEN, stone, THIN } from './rock.js'
import { BRIDGE, LENGTH, M, road } from './road.js'

/** A pole h metres tall. The pennant points toward the frame's +X for flag > 0, -X for flag < 0, and is |flag| metres long. */
function pole(g, h, flag, color) {
  g.object({ kind: 'cloth', hp: 2, drag: 0.004, solid: { w: 0.3, d: 0.3, h }, name: 'flag', detail: 0 }, () => {
    g.lathe(
      [
        [0.07, -0.3],
        [0.05, h]
      ],
      'bone',
      { seg: 5, lines: false }
    )
    g.line([0, 0, 0], [0, h, 0], { ...PEN, kind: 3 })
    g.blob(0, h + 0.12, 0, 0.17, 0.17, 0.17, 'saffron', { seg: 6, rough: 0 })
    if (!flag) return
    const n = 4,
      q = Math.sign(flag),
      L = Math.abs(flag),
      at = (i, k) => [q * (0.05 + (L * i) / n), h - 0.15 - k * 1.15 * (1 - i / n) - 0.16 * Math.sin((i / n) * 3), 0.22 * Math.sin(i * 1.4)]
    g.material('cloth', () => {
      for (let i = 0; i < n; i++) {
        const P = [at(i, 1), at(i + 1, 1), at(i + 1, 0), at(i, 0)]
        g.quad(...(q > 0 ? P : P.reverse()), color, { both: true, shard: 99 })
      }
    })
    g.path([...Array(n + 1).keys()].map((i) => at(i, 0)).concat([...Array(n).keys()].map((i) => at(n - 1 - i, 1))), { ...THIN, sway: 1 })
  })
}

export function way(w) {
  const { r } = w,
    g = w.s,
    salt = (s) => {
      const p = road.at(s, 0, {})
      return shore(p.x, p.z) > 4 && p.y < 0.1
    },
    clear = (s) => s < BRIDGE[0] - 4 || s > BRIDGE[1] + 4
  // ---- the lake: two lines, and poles that stand on their own feet
  for (const q of [1, -1]) {
    let line = []
    const put = () => {
      if (line.length > 1) g.path(line, { ...PEN, w: 1.8, raw: true })
      line = line.slice(-1)
    }
    for (let s = M.leap; s < LENGTH + M.hand + 90; s += 3) {
      const p = road.at(s, 0, {}),
        e = road.at(s, q * (p.w / 2 - 0.25), {})
      if (shore(e.x, e.z) > -0.5 && p.y < 0.1) line.push([e.x, LAKE.y + 0.02, e.z])
      if (line.length > 4) put()
    }
    put()
  }
  // ---- poles: every 26 metres, closer together on the outside of a bend, where they say early that it is one
  const poles = (s0, s1) => {
    for (const side of [1, -1])
      for (let s = s0; s < s1; ) {
        const k = road.at(s, 0, {}).k,
          out = k * side < -0.006
        if (inCanyon(s) < 0.6 && clear(s))
          w.beside(
            s + r.range(-1, 1),
            side,
            1.3,
            (g) => pole(g, out ? 7.4 : 6.2, (side > 0 ? -1 : 1) * (out ? 4.6 : 3.2), side > 0 ? 'turq' : 'coral'),
            { yaw: r.range(-0.15, 0.15) }
          )
        s += out ? 13 : 26
      }
  }
  mirrored(w, () => poles(M.leap + 12, LENGTH + M.hand + 62))
  poles(M.hand + 66, M.canyon1 + 20)
  poles(M.canyon4 + 40, M.leap - 4)
  // ---- stones, one beside the other, all the way round
  for (const side of [1, -1])
    for (let s = M.hand + 50; s < M.leap - 3; s += r.range(3.4, 5)) {
      if (salt(s) || (!clear(s) && r() < 0.2)) continue
      const big = smooth(0.4, 1, r()),
        R = 0.3 + 0.34 * big
      w.beside(s, side, 0.35 + R, (g) =>
        g.object({ kind: 'stone', hp: 6, toss: true, drag: 0.008, name: 'stone', score: 5 }, () =>
          g.at(0, 0, 0, r() * TAU, () => stone(g, r, R, r() < 0.12 ? 'rose' : 'bone', { n: 5, tall: r.range(0.55, 0.8) }))
        )
      )
    }
}
