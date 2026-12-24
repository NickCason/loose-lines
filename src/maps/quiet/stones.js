// Stones as big as cathedrals that float. Somebody has cut them into slices, and every slice turns at its own pace.
import { mirrored } from './mirror.js'
import { trickle } from './life.js'
import { block, corners, FINE, PEN, roundShadow, stone, THIN } from './rock.js'

/** The colours of the slices, from below, as they lie in the ground. */
const SLICES = ['ochre', 'cream', 'rose', 'mint', 'bone', 'coral', 'cream']
/** x z, height of its middle, half its width, half its height, slices, does the lake show it */
const STONES = [
  { x: 122, z: 74, y: 36, R: 20, H: 16, n: 5, lake: true },
  { x: -78, z: 70, y: 25, R: 11.5, H: 11, n: 4, lake: true },
  { x: -110, z: 2, y: 46, R: 25, H: 20, n: 6, sand: true },
  { x: -262, z: 154, y: 34, R: 16, H: 11, n: 4 },
  { x: 98, z: -338, y: 32, R: 18, H: 17, n: 5, sand: true },
  { x: -120, z: -372, y: 40, R: 15, H: 14, n: 4 }
]
export function stones(w) {
  const g = w.s,
    { r } = w
  STONES.forEach((S, k) => {
    const half = (t) => S.R * Math.sqrt(1 - Math.min(1, Math.abs(t * 2 - 1)) ** 2.6 * 0.93),
      draw = () => {
        for (let i = 0; i < S.n; i++) {
          const t0 = i / S.n + 0.045,
            t1 = (i + 1) / S.n - 0.045,
            ring = corners(r, 7 + ((i + k) % 3), 1, { rough: 0.09 }),
            at = (t) => ring.map(([x, z]) => [x * half(t), z * half(t)]),
            y = (t) => (t * 2 - 1) * S.H,
            color = SLICES[(i + k * 2) % SLICES.length]
          // the graphics card turns them (bones 32 and up, see src/ink/clear.js)
          g.at(S.x, S.y, S.z, 0, () =>
            g.object({ kind: 'stone', hp: Infinity, moving: true, solid: false, name: 'floating stone', detail: 0 }, () =>
              g.bone(32 + (k % 4) * 8 + i, () => {
                block(g, at(t0), y(t0), at(t1), y(t1), color, { under: color, pen: PEN, edges: THIN })
                if (i === S.n - 1 && k % 2 === 0) garden(g, r, half(t1) * 0.7, y(t1))
              })
            )
          )
        }
      }
    S.lake ? mirrored(w, draw) : draw()
    // it turns where it is, so its shadow stays where it is
    roundShadow(g, S.x, S.y, S.z, S.R * 0.97)
    if (S.sand) trickle(w, S.x + S.R * 0.3, S.y - S.H * 0.9, S.z)
  })
}
/** Somebody lives up there: a hut, a tree, a ladder that goes nowhere. So small that one sees how large the stone is. */
function garden(g, r, R, y) {
  g.at(R * 0.2, y, -R * 0.1, 0.6, () => {
    g.box(0, 0, 0, 3.2, 2.6, 2.6, 'white', { shard: 99, pen: FINE })
    g.extrude(
      [
        [-2, 2.5],
        [2, 2.5],
        [0, 4.4]
      ],
      -1.6,
      1.6,
      'coral',
      { shard: 99, pen: FINE }
    )
    g.quad([-0.4, 0, 1.32], [0.4, 0, 1.32], [0.4, 1.7, 1.32], [-0.4, 1.7, 1.32], 'teal', { shard: 99 })
  })
  g.at(-R * 0.45, y, R * 0.2, 0, () => {
    g.line([0, 0, 0], [0.3, 4, 0], { ...PEN })
    g.blob(0.3, 5.2, 0, 2.2, 1.5, 2.2, 'turq', { seg: 9, rough: 0.05 })
  })
  g.at(R * 0.5, y, R * 0.5, 0, () => stone(g, r, 1.2, 'cream'))
}
