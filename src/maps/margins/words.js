// Words that stand up from the page. Every letter is a thing of its own: it can be knocked out of its word and goes tumbling off whole.
import { INK, PLAIN } from '../../ink/gold.js'
import { swept, textura } from './script.js'
import { slab } from './shapes.js'

/** One letter standing on the ground, in ink or in a colour. k: metres to a nib. */
export function letter(g, l, k, { color = null, thick = 0.5, name = 'LITTERA', hp = 3, drag = 0.012, toss = true } = {}) {
  if (!l.strokes.length) return 0
  const cx = l.w / 2,
    low = Math.min(0, ...l.strokes.flat().map((p) => p[1] - 0.3))
  return g.object({ kind: 'wood', hp, drag, toss, name, score: 15 }, () => {
    const draw = () => {
      for (const s of l.strokes)
        for (let i = 1; i < s.length; i++) {
          const P = swept(s[i - 1], s[i]).map(([x, y]) => [(x - l.x - cx) * k, (y - low) * k])
          slab(g, P, -thick / 2, thick / 2, color ?? 0xffffff, { line: false })
        }
    }
    g.material(color === null ? INK : PLAIN, draw)
  })
}
/** A line of words standing in the XY plane of the frame, reading from +Z. x: where it begins ('c': centred, 'r-9': ends at -9). k: metres to a nib; x-height is four nibs. miss(i): leave letter i out. */
export function words(g, text, { k = 0.6, x = 'c', color = null, first = null, miss = () => false, wild = 0.05, ...o } = {}) {
  const t = textura(text),
    x0 = x === 'c' ? (-t.width / 2) * k : typeof x === 'string' ? +x.slice(1) - t.width * k : x
  t.letters.forEach((l, i) => {
    if (!l.strokes.length || miss(i)) return
    g.at({ x: x0 + (l.x + l.w / 2) * k, y: 0, z: (g.r() - 0.5) * wild * 4, yaw: (g.r() - 0.5) * wild }, () =>
      letter(g, l, k, { ...o, color: i === 0 && first !== null ? first : color, thick: k * 0.85 })
    )
  })
  return t.width * k
}
