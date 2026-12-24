// Houses that come apart in slices: one object per floor and bay, each standing on the one below. Nothing is straight.
import { antenna, arc, awning, balcony, chimney, dabs, door, frame, pane, patch, rail, rect, ruled, stairs, tiles, vine } from './parts.js'
const EDGE = { w: 2.4, rank: 0, dbl: 0.22, over: 0.18 },
  WALLS = ['ochre', 'rose', 'cream', 'coral', 'lemon', 'terra', 'pink', 'white', 'ochre', 'rose', 'sky', 'sage']
let lastCol = '',
  lastTall = 0
/** The counters below go through the shop signs, posters and larders in turn. Porto starts them again for every drawing, so that it is the same town each time. */
export function startAgain() {
  lastCol = ''
  lastTall = shopNo = larder = adNo = 0
}
export function style(r, o = {}) {
  const W = o.W ?? r.pick([4.4, 5.2, 5.8, 6.4, 7.2, 8])
  let col = o.col ?? r.pick(WALLS)
  for (let i = 0; !o.col && i < 6 && col === lastCol; i++) col = r.pick(WALLS)
  lastCol = col
  let floors = o.floors ?? r.pick([2, 3, 3, 4, 4, 5])
  if (!o.floors && Math.abs(floors - lastTall) < 1) floors = Math.max(2, floors + r.sign())
  lastTall = floors
  const roof = o.roof ?? r.pick(['eave', 'eave', 'eave', 'gable', 'flat', 'flat', 'hip']),
    bays = o.bays ?? Math.max(1, Math.round(W / 2.65)),
    light = ['cream', 'white', 'lemon', 'pink', 'sky'].includes(col)
  return {
    D: r.range(5.6, 7.4),
    gh: r.range(2.9, 3.35),
    fh: r.range(2.5, 3.05),
    trim: light ? r.pick(['stone', 'pink', 'white']) : r.pick(['cream', 'white']),
    shut: r.pick(['green', 'green', 'deep', 'blue', 'green', 'wood', 'coral']),
    rh: r.range(1.2, 2.3),
    belt: r.chance(0.45),
    quoin: r.chance(0.16),
    face: r.int(0, 3),
    ground: [0, 1, 2, 3].map(() => r.pick(['door', 'shop', 'shop', 'store', 'blank'])),
    lean: [r.range(-0.9, 0.9), r.range(0.5, 1.5)],
    bulge: r.range(-0.02, 0.07),
    taper: -r.range(0.03, 0.13),
    twist: r.range(-0.09, 0.09),
    hp: 10,
    ...o,
    W,
    col,
    floors,
    roof,
    bays
  }
}
const SHOPS = [
  'PANE',
  'VINO',
  'LIMONI',
  'BARBIERE',
  'PESCI',
  'GELATI',
  'CORDE & NODI',
  'CAPPELLI',
  'OROLOGI',
  'PIZZA',
  'FIORI',
  'SCARPE',
  'LIBRI',
  'TABACCHI',
  'BUCHI (E RETI)',
  'ANTICHE NOVITÀ',
  'TORNO SUBITO',
  'FRENI'
]
let shopNo = 0
function opening(g, r, o, kind, x, bw, h) {
  const id = g.obj.id,
    w = bw * 0.76
  if (kind === 'shop') {
    rect(g, x - bw * 0.47, 0, x + bw * 0.47, 2.5, 0.008, o.col, { shard: 9, tone: 0.3 })
    const P = frame(x - w / 2, 0.02, x + w / 2, 2.15, 0.03)
    g.material('window', () => g.face(P, 'dark', { shard: 9 }))
    g.path(P, { closed: true, w: 1.6, rank: 1, over: 0.06 })
    g.line([x + w * 0.12, 0, 0.05], [x + w * 0.12, 2.15, 0.05], { w: 1.3, rank: 1 })
    g.line([x - w / 2, 1.62, 0.05], [x + w / 2, 1.6, 0.05], { w: 1, rank: 2 })
    rect(g, x - w * 0.46, 0.02, x + w * 0.08, 0.62, 0.06, o.shut, { shard: 9 })
    for (let k = 0; k < 2; k++) {
      const y = 0.75 + k * 0.42
      g.line([x - w * 0.46, y, 0.06], [x + w * 0.08, y, 0.06], { rank: 2, w: 1 })
      dabs(g, r, 5, (a, b) => [x - w * 0.44 + a * w * 0.5, y + 0.1 + b * 0.1, 0.07], [3, 1, 4, 7][(k + (shopNo >> 1)) % 4], 6)
    }
    const nm = o.sign ?? SHOPS[shopNo++ % SHOPS.length],
      sz = Math.min(0.36, (bw * 0.84) / (nm.length * 0.74))
    rect(g, x - bw * 0.46, 2.62, x + bw * 0.46, 2.62 + 0.58, 0.06, r.pick(['cream2', 'white', 'deep', 'cream2']), { shard: 9, tone: -0.08 })
    g.path(frame(x - bw * 0.46, 2.62, x + bw * 0.46, 3.2, 0.07), { closed: true, w: 1.2, rank: 1 })
    g.text(nm, x, 2.76, 0.08, sz, { w: 1.7, rank: 1 })
    g.object({ kind: 'cloth', hp: 1, on: id, solid: false, name: 'TENDA', detail: 1 }, () =>
      awning(
        g,
        r,
        x,
        2.55,
        bw * 0.96,
        r.range(1.1, 1.5),
        0.55,
        r.pick(['red', 'green', 'blue', 'orange', 'coral']),
        r.pick(['white', 'cream2'])
      )
    )
  } else if (kind === 'store') {
    const P = arc(x, 0, bw * 0.74, 2.45, 0.02, 5),
      c = r.pick(['blue', 'green', 'deep', 'wood', 'sky'])
    g.face(arc(x, 0, bw * 0.74 + 0.4, 2.65, 0.01, 6), 'stone', { shard: 9 })
    g.face(P, c, { shard: 9, tone: 0.1 })
    g.path(P, { closed: true, w: 1.7, rank: 1, dbl: 0.5 })
    g.line([x, 0, 0.04], [x + 0.02, 2.42, 0.04], { w: 1.4, rank: 1 })
    for (let i = 1; i < 5; i++) {
      const a = x - bw * 0.37 + (i * bw * 0.74) / 5,
        k = Math.sqrt(Math.max(0, 1 - ((a - x) / (bw * 0.37)) ** 2))
      g.line([a, 0.05, 0.04], [a, 1.35 + k * 0.9, 0.04], { rank: 2, w: 0.85, over: 0 })
    }
    for (const q of [0.5, 1.6]) g.line([x - bw * 0.34, q, 0.05], [x + bw * 0.34, q + 0.03, 0.05], { w: 1.8, rank: 2 })
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI,
        R = bw * 0.37
      g.line(
        [x + Math.cos(a) * R, 2.45 - R + Math.sin(a) * R, 0.03],
        [x + Math.cos(a) * (R + 0.24), 2.45 - R + Math.sin(a) * (R + 0.24), 0.03],
        { rank: 2, w: 1 }
      )
    }
  } else if (kind === 'door') {
    const q = r.sign() * bw * 0.17
    door(g, r, x + q, 0.28, 0, r.pick(['green', 'blue', 'red', 'deep', 'wood', 'orange']), {
      no: r.pick(['7½', '13', '3', '22', '1', '8', '104']),
      trim: o.trim,
      arch: r.chance(0.7)
    })
    if (bw > 2.3) {
      const wx = x - q * 2.1
      pane(g, r, wx, 1.15, 0.62, 0.7, 0, { round: o.trim, bars: 1 })
      for (const k of [-0.18, 0, 0.18]) g.line([wx + k, 1.15, 0.07], [wx + k, 1.85, 0.07], { w: 1.4, rank: 2 })
    }
    g.path(
      [
        [x + q + 0.7, 2.35, 0.02],
        [x + q + 0.7, 2.45, 0.3],
        [x + q + 0.7, 2.25, 0.34]
      ],
      { w: 1.5, rank: 2 }
    )
    g.material('lamp', () =>
      g.lathe(
        [
          [0.05, 2],
          [0.1, 2.06],
          [0.12, 2.22],
          [0, 2.3]
        ],
        'yellow',
        { x: x + q + 0.7, z: 0.34, seg: 5, rings: [2] }
      )
    )
  } else if (kind === 'arch') {
    const ow = bw * 0.76,
      R = ow / 2,
      hs = Math.min(h - 0.45 - R, 2.1),
      n = 6,
      x0 = x - bw / 2,
      x1 = x + bw / 2,
      dz = 0.55
    for (const [a, b] of [
      [x0, x - R],
      [x + R, x1]
    ]) {
      rect(g, a, 0, b, hs, 0, o.col, { shard: 1.6 })
      rect(g, a - 0.02, 0, b + 0.02, 0.5, 0.03, 'stone', { shard: 9 })
      g.line([a, 0.5, 0.04], [b, 0.5, 0.04], { rank: 2, w: 1 })
    }
    const A = (i) => [x - Math.cos((i / n) * Math.PI) * R, hs + Math.sin((i / n) * Math.PI) * R]
    for (let i = 0; i < n; i++) {
      const [a, b] = A(i),
        [c, d] = A(i + 1)
      g.quad([a, b, 0], [c, d, 0], [c, h, 0], [a, h, 0], o.col, { shard: 9 })
      g.quad([a, b, -dz], [c, d, -dz], [c, d, 0], [a, b, 0], o.trim, { shard: 9, tone: 0.22 })
    }
    if (hs < h) {
      rect(g, x0, hs, x - R, h, 0, o.col)
      rect(g, x + R, hs, x1, h, 0, o.col)
    }
    g.quad([x - R, 0, 0], [x - R, 0, -dz], [x - R, hs, -dz], [x - R, hs, 0], o.trim, { shard: 9, tone: 0.1 })
    g.quad([x + R, 0, -dz], [x + R, 0, 0], [x + R, hs, 0], [x + R, hs, -dz], o.trim, { shard: 9, tone: 0.1 })
    rect(g, x0, -0.3, x1, h, -2.1, 'terra', { shard: 2.4, tone: 0.34 })
    g.at(0, 0, -2.1, 0, () => {
      if (r.chance(0.5)) door(g, r, x + r.range(-0.3, 0.3), 0.05, 0, r.pick(['green', 'blue', 'red']), { step: false, trim: 'cream' })
      else {
        const P = frame(x - 0.7, 0.7, x + 0.7, 1.9, 0.03)
        g.material('lamp', () => g.face(P, 'yellow', { shard: 9 }))
        g.path(P, { closed: true, w: 1.3 })
        g.line([x, 0.7, 0.05], [x, 1.9, 0.05], { rank: 2 })
      }
    })
    const p = [[x - R, 0, 0.02]]
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI
      p.push([x - Math.cos(a) * R, hs + Math.sin(a) * R, 0.02])
    }
    p.push([x + R, 0, 0.02])
    g.path(p, { w: 2, rank: 0, dbl: 0.7 })
    g.path(
      p.slice(1, -1).map(([a, b, c]) => [x + (a - x) * 1.16, hs + (b - hs) * 1.16, c]),
      { w: 1.1, rank: 1 }
    )
    g.line([x, hs + R, 0.03], [x, hs + R * 1.2, 0.03], { w: 1.6, rank: 2 })
  } else {
    const y = 1.3
    pane(g, r, x + r.range(-0.2, 0.2), y, 0.8, 0.95, 0, {
      round: r.chance(0.5) && o.trim,
      shut: o.shut,
      st: r.int(0, 3),
      pots: r.chance(0.5)
    })
    if (r.chance(0.5)) {
      const q = r.sign() * bw * 0.33
      rect(g, x + q - 0.28, 0.8, x + q + 0.3, 1.6, 0.02, 'white', { shard: 9, tone: -0.1 })
      g.path(frame(x + q - 0.28, 0.8, x + q + 0.3, 1.6, 0.03), { closed: true, w: 1, rank: 2 })
      g.text(r.pick(['OPERA', 'CIRCO', 'GATTO', 'FESTA', 'SALTO']), x + q, 1.38, 0.035, 0.13, { w: 1.2, color: 1 })
      g.scribble([x + q - 0.2, 0.9, 0.035], [x + q + 0.2, 0.9, 0.035], [x + q + 0.2, 1.28, 0.035], [x + q - 0.2, 1.28, 0.035], {
        turns: 8,
        rank: 3
      })
    }
  }
}
/** Something worth driving through a wall for. */
const LARDER = [
  ['DAMIGIANE', 'glass', 'green'],
  ['IL PRANZO DELLA NONNA', 'glass', 'white'],
  ['PASTA FRESCA', 'paper', 'lemon'],
  ['GALLINE', 'paper', 'white'],
  ['SAPONE', 'paper', 'pink'],
  ['CUSCINI', 'cloth', 'sky'],
  ['BOTTI', 'wood', 'wood']
]
let larder = 0
function inside(g, r, x, D) {
  const [name, kind, c] = LARDER[larder++ % LARDER.length]
  g.object({ kind, hp: 1, drag: 0.01, name, score: 60, solid: { w: 1.8, d: 1.6, x, z: -D * 0.5, h: 1.2 } }, () => {
    const z = -D * 0.5
    if (name === 'IL PRANZO DELLA NONNA') {
      g.box(x, 0, z, 1.8, 0.8, 1.1, 'white', { shard: 0.7, top: 'coral' })
      for (let i = 0; i < 6; i++)
        g.lathe(
          [
            [0.1, 0.82],
            [0.2, 0.88],
            [0, 0.88]
          ],
          i % 2 ? 'white' : 'yellow',
          { x: x - 0.7 + (i % 3) * 0.7, z: z + (i > 2 ? 0.3 : -0.3), seg: 6 }
        )
    } else
      for (let i = 0; i < 4; i++) {
        const a = x + ((i % 2) - 0.5) * 0.9 + r.range(-0.1, 0.1),
          b = z + ((i >> 1) - 0.5) * 0.7
        if (kind === 'cloth') g.box(a, (i % 2) * 0.3, b, 0.5, 0.28, 0.4, i % 3 ? c : 'rose', { shard: 9, lines: false })
        else
          g.lathe(
            [
              [0.2, 0],
              [0.29, 0.34],
              [0.09, 0.66],
              [0, 0.78]
            ],
            i % 4 === 1 ? 'cream' : c,
            { x: a, z: b, seg: 5, rings: [1] }
          )
      }
  })
}
function cell(g, r, o, f, b, x, bw, y, h) {
  const { W, D, bays, col } = o,
    x0 = x - bw / 2,
    x1 = x + bw / 2,
    last = f === o.floors - 1,
    t = r.range(-0.04, 0.05),
    id = g.obj.id,
    kind = f ? '' : o.ground[b % o.ground.length],
    top = y + h,
    under = o.deep ?? 2.4
  if (kind !== 'arch') rect(g, x0, y, x1, top, 0, col, { shard: f > 1 ? 2.1 : 1.75, tone: t })
  if (!f) {
    rect(g, x0, -under, x1, 0, 0, col, { shard: 9, tone: 0.05 })
    if (o.face & 1 && kind !== 'arch') rect(g, x0, -0.4, x1, 0.62, 0.005, o.trim === 'white' ? 'stone' : 'terra', { shard: 9, tone: 0.06 })
  }
  const yb = f ? y : -under
  g.quad([x1, yb, -D], [x0, yb, -D], [x0, top, -D], [x1, top, -D], col, { shard: 3.4, tone: t })
  if (f && r.chance(0.42)) {
    const wx = x + r.range(-0.3, 0.3),
      yy = y + 0.8
    g.at(wx, 0, -D, Math.PI, () => {
      const P = frame(-0.42, yy, 0.42, yy + 1.2, 0.02)
      g.material('window', () => g.face(P, 'dark', { shard: 9 }))
      g.path(P, { closed: true, w: 1.1, rank: 1 })
      if (r.chance(0.35)) {
        rect(g, -0.86, yy, -0.42, yy + 1.2, 0.03, o.shut)
        rect(g, 0.42, yy, 0.86, yy + 1.2, 0.03, o.shut)
        g.path(frame(-0.86, yy, 0.86, yy + 1.2, 0.04), { closed: true, w: 1, rank: 2 })
      }
    })
  }
  for (const q of [-1, 1])
    if (q < 0 ? b === 0 : b === bays - 1) {
      const X = (q * W) / 2,
        S =
          q < 0
            ? [
                [X, yb, -D],
                [X, yb, 0],
                [X, top, 0],
                [X, top, -D]
              ]
            : [
                [X, yb, 0],
                [X, yb, -D],
                [X, top, -D],
                [X, top, 0]
              ]
      g.quad(...S, col, { shard: 2.9, tone: t })
      ruled(g, [X, Math.max(yb, -0.6), 0], [X, top, 0], EDGE)
      ruled(g, [X, Math.max(yb, -0.6), -D], [X, top, -D], { w: 1.7, rank: 0, over: 0.1 })
      if (f && !(o.mural && q === (o.wall ?? 1) && f < 3) && r.chance(o.open ? 0.7 : 0.3))
        g.at(X, 0, -D * r.range(0.3, 0.7), (q * Math.PI) / 2, () =>
          pane(g, r, 0, y + 0.9, 0.62, 0.95, 0, { shut: r.chance(0.5) && o.shut, st: r.int(0, 2), rank: 1 })
        )
      else if (r.chance(0.25)) g.at(X, 0, -D * r.range(0.3, 0.7), (q * Math.PI) / 2, () => patch(g, r, 0, y + h * 0.5, 0.7, 0.012))
      if (o.mural && q === (o.wall ?? 1) && f === 1)
        g.at(X, 0, -D / 2, (q * Math.PI) / 2, () => {
          const L = o.mural.split('|'),
            y1 = y + (o.floors > 3 ? 1.1 : 0.2)
          rect(g, -D * 0.44, y1, D * 0.44, y1 + 4.2, 0.02, 'lemon', { shard: 2, tone: -0.12 })
          g.path(frame(-D * 0.44, y1, D * 0.44, y1 + 4.2, 0.03), { closed: true, w: 1.6, rank: 1 })
          L.forEach((t, i) =>
            g.text(t, 0, y1 + 3.2 - i * 1.15, 0.05, Math.min(0.85, (D * 0.84) / (t.length * 0.74)), {
              w: 2.6,
              rank: 0,
              color: i % 2 ? 2 : 1
            })
          )
        })
      if (o.quoin)
        for (let k = 0; k < h / 0.62; k++) {
          const w = k % 2 ? 0.3 : 0.48,
            a = q < 0 ? X : X - w
          rect(g, a, y + k * 0.62 + 0.04, a + w, y + k * 0.62 + 0.55, 0.03, 'white', { shard: 9, tone: -0.06 })
          g.path(
            [
              [q < 0 ? a + w : a, y + k * 0.62 + 0.04, 0.04],
              [q < 0 ? a + w : a, y + k * 0.62 + 0.55, 0.04],
              [q < 0 ? a : a + w, y + k * 0.62 + 0.55, 0.04]
            ],
            { rank: 2, w: 0.9, over: 0 }
          )
        }
      else if (r.chance(0.3) && f) g.line([X - q * 0.22, y, 0.1], [X - q * 0.22, top, 0.1], { w: 2.2, rank: 2 })
    }
  if (last && o.roof !== 'flat') rect(g, x0, top - 0.72, x1, top, 0.006, col, { shard: 9, tone: 0.3 })
  if (f) {
    if (o.belt) {
      rect(g, x0, y - 0.08, x1, y + 0.1, 0.06, o.trim, { shard: 9, tone: -0.1 })
      ruled(g, [x0, y - 0.08, 0.07], [x1, y - 0.08, 0.07], { w: 1.5, rank: 1, over: 0 })
    } else if (r.chance(0.4))
      ruled(g, [x0 + r() * bw * 0.3, y, 0.02], [x1 - r() * bw * 0.3, y + r.range(-0.04, 0.04), 0.02], { w: 0.9, rank: 2 })
  }
  if (!f) return opening(g, r, o, kind, x, bw, h)
  if (o.special?.f === f && o.special.b === b) return o.special.fn(g, r, x, y, h, id, o)
  const w = Math.min(0.95, bw * 0.4),
    arch = (o.face & 2) > 0 && f === 1,
    balc = o.balc?.includes(f),
    jx = x + r.range(-0.07, 0.07),
    round = o.face < 2 || arch ? o.trim : null
  if (last && o.loggia) {
    const P = arc(x, y + 0.35, bw * 0.74, h - 0.75, 0.02, 6)
    g.face(P, 'pit', { shard: 9, tone: 0.22 })
    g.path(P, { closed: true, w: 1.7, rank: 1, dbl: 0.5 })
    rail(g, r, x - bw * 0.36, x + bw * 0.36, y + 0.35, 0.05, 0.6)
    return
  }
  if (r.chance(0.07)) return patch(g, r, x, y + h * 0.55, 0.6, 0.012)
  if (balc) {
    pane(g, r, jx, y + 0.04, w, Math.min(2.05, h - 0.5), 0, { round, shut: o.shut, st: r.pick([0, 0, 1, 1]), sill: false, lite: f > 1 })
    if (b % 2 === 0 || bw > 2.2)
      balcony(g, r, x, y + 0.05, bw * 0.84, id, { slab: o.trim, cloth: r.chance(0.3) && r.pick(['white', 'red', 'sky', 'yellow']) })
  } else
    pane(g, r, jx, y + 0.78, w, (last ? 0.62 : 1) * Math.min(1.5, h - 1.15) * r.range(0.93, 1.05), 0, {
      arch,
      round,
      shut: arch && r.chance(0.5) ? null : o.shut,
      st: r.pick([0, 0, 0, 1, 1, 2, 3]),
      pots: r.chance(0.24),
      lite: f > 1
    })
}
function roof(g, r, o, H, on) {
  if (o.roof === 'none') return
  const { W, D, bays, col } = o,
    bw = W / bays,
    h = o.rh,
    tc = o.tile ?? r.pick(['tile', 'tile', 'tile2'])
  if (o.roof === 'eave')
    for (let b = 0; b < bays; b++) {
      const x0 = -W / 2 + b * bw - (b ? 0 : 0.35),
        x1 = -W / 2 + (b + 1) * bw + (b < bays - 1 ? 0 : 0.35),
        wb = x1 - x0,
        ov = 0.62,
        P = (u, v) => [x0 + u, H - 0.14 + (h + 0.14) * v, ov - (D / 2 + ov) * v + 0.02],
        Q = (u, v) => [x1 - u, H - 0.14 + (h + 0.14) * v, -D - 0.4 + (D / 2 + 0.4) * v]
      g.object({ kind: 'stone', hp: 6, on: on[b], solid: false, name: 'TETTO', detail: 0 }, () => {
        for (let i = 0; i < 2; i++)
          g.quad(P((i * wb) / 2, 0), P(((i + 1) * wb) / 2, 0), P(((i + 1) * wb) / 2, 1), P((i * wb) / 2, 1), tc, {
            shard: 2,
            tone: r.range(0, 0.13)
          })
        g.quad(Q(0, 0), Q(wb, 0), Q(wb, 1), Q(0, 1), tc, { shard: 3, tone: 0.05 })
        rect(g, x0, H - 0.24, x1, H - 0.12, ov + 0.01, 'tile2')
        g.quad([x0, H - 0.24, ov], [x0, H - 0.24, 0], [x1, H - 0.24, 0], [x1, H - 0.24, ov], o.trim, { shard: 9, tone: 0.15 })
        tiles(g, r, P, wb, Math.hypot(D / 2, h), 0.55)
        g.line(P(0, 1), P(wb, 1), { w: 2.2, rank: 0, dbl: 0.4 })
        g.line(Q(0, 0), Q(wb, 0), { w: 1.6, rank: 0 })
        for (const q of [0, 1])
          if (q ? b === bays - 1 : b === 0) {
            const X = ((q ? 1 : -1) * W) / 2
            g.face(
              q
                ? [
                    [X, H, 0],
                    [X, H, -D],
                    [X, H + h, -D / 2]
                  ]
                : [
                    [X, H, -D],
                    [X, H, 0],
                    [X, H + h, -D / 2]
                  ],
              col,
              { shard: 3 }
            )
            g.line(P(q * wb, 0), P(q * wb, 1), { w: 2, rank: 0, over: 0.1 })
            g.line(Q((1 - q) * wb, 0), Q((1 - q) * wb, 1), { w: 1.5, rank: 0 })
          }
      })
    }
  else if (o.roof === 'gable') {
    const gh = Math.max(h, W * 0.36),
      e = 0.4,
      k = on[bays >> 1]
    g.object({ kind: 'stone', hp: 6, on: k, solid: false, name: 'TETTO', detail: 0 }, () => {
      g.face(
        [
          [-W / 2, H, 0],
          [W / 2, H, 0],
          [0, H + gh, 0]
        ],
        col,
        { shard: 2 }
      )
      g.face(
        [
          [W / 2, H, -D],
          [-W / 2, H, -D],
          [0, H + gh, -D]
        ],
        col,
        { shard: 4 }
      )
      pane(g, r, 0, H + gh * 0.16, W * 0.13, gh * 0.42, 0, { arch: true, round: o.trim, sill: false })
      for (const q of [1, -1]) {
        const P =
            q > 0
              ? (u, v) => [(W / 2 + e) * (1 - v), H - 0.16 + (gh + 0.2) * v, e - u]
              : (u, v) => [-(W / 2 + e) * (1 - v), H - 0.16 + (gh + 0.2) * v, -D - e + u],
          L = D + 2 * e
        g.quad(P(0, 0), P(L, 0), P(L, 1), P(0, 1), tc, { shard: 2.2, tone: 0.06 })
        tiles(g, r, P, L, Math.hypot(W / 2, gh), 0.45)
      }
      for (const z of [e, -D - e])
        g.path(
          [
            [-W / 2 - e, H - 0.16, z],
            [0, H + gh + 0.04, z],
            [W / 2 + e, H - 0.16, z]
          ],
          { w: z > 0 ? 2.5 : 1.6, rank: 0, dbl: 0.7, over: 0.2 }
        )
      g.path(
        [
          [-W / 2 - e, H - 0.36, e],
          [0, H + gh - 0.17, e],
          [W / 2 + e, H - 0.36, e]
        ],
        { w: 1.2, rank: 1 }
      )
      g.line([0, H + gh + 0.04, e], [0, H + gh + 0.04, -D - e], { w: 1.8, rank: 0 })
    })
  } else if (o.roof === 'hip') {
    const e = 0.5,
      k = on[bays >> 1],
      t = Math.max(0.1, W / 2 - D / 2.4),
      a = [
        [-W / 2 - e, H - 0.1, e],
        [W / 2 + e, H - 0.1, e],
        [W / 2 + e, H - 0.1, -D - e],
        [-W / 2 - e, H - 0.1, -D - e]
      ],
      p = [-t, H + h * 1.25, -D / 2],
      q = [t, H + h * 1.25, -D / 2]
    g.object({ kind: 'stone', hp: 6, on: k, solid: false, name: 'TETTO', detail: 0 }, () => {
      g.quad(a[0], a[1], q, p, tc, { shard: 2, tone: 0.05 })
      g.quad(a[2], a[3], p, q, tc, { shard: 3, tone: 0.05 })
      g.face([a[1], a[2], q], tc, { shard: 2.4 })
      g.face([a[3], a[0], p], tc, { shard: 2.4, tone: 0.06 })
      rect(g, a[0][0], H - 0.24, a[1][0], H - 0.1, e, 'tile2')
      const M = (A, B, C, E) => (u, v) => {
        const s = u / W,
          i = A.map((n, j) => n + (B[j] - n) * s),
          k2 = E.map((n, j) => n + (C[j] - n) * s)
        return i.map((n, j) => n + (k2[j] - n) * v + (j === 2 ? 0.03 : 0))
      }
      tiles(g, r, M(a[0], a[1], q, p), W, D / 2)
      for (const [m, n] of [
        [a[0], p],
        [a[1], q],
        [p, q]
      ])
        g.line(m, n, { w: 2.1, rank: 0, dbl: 0.5 })
      for (const [m, n] of [
        [a[2], q],
        [a[3], p],
        [a[1], a[2]],
        [a[2], a[3]],
        [a[3], a[0]]
      ])
        g.line(m, n, { w: 1.6, rank: 0 })
      g.lathe(
        [
          [0.1, H + h * 1.25],
          [0.16, H + h * 1.25 + 0.3],
          [0.03, H + h * 1.25 + 0.6],
          [0, H + h * 1.25 + 0.9]
        ],
        'stone',
        { z: -D / 2, seg: 5, rings: [1] }
      )
    })
  } else
    for (let b = 0; b < bays; b++) {
      const x = -W / 2 + (b + 0.5) * bw,
        ph = 0.8
      g.object({ kind: 'stone', hp: 6, on: on[b], solid: false, name: 'TERRAZZA', detail: 0 }, () => {
        g.quad([x - bw / 2, H, 0], [x + bw / 2, H, 0], [x + bw / 2, H, -D], [x - bw / 2, H, -D], 'terra', { shard: 3.2, tone: -0.06 })
        if (o.face & 1) {
          rail(g, r, x - bw / 2, x + bw / 2, H, -0.06, ph)
          g.line([x - bw / 2, H, 0.02], [x + bw / 2, H, 0.02], { w: 2, rank: 0 })
        } else {
          g.box(x, H, -0.12, bw, ph, 0.24, col, { skip: 'y- x- x+', shard: 9, lines: false, top: o.trim })
          g.line([x - bw / 2, H + ph, 0], [x + bw / 2, H + ph, 0], { w: 2.3, rank: 0, dbl: 0.5, over: 0.1 })
          g.line([x - bw / 2, H + ph - 0.14, 0.01], [x + bw / 2, H + ph - 0.14, 0.01], { w: 1, rank: 2 })
        }
        for (const q of [-1, 1])
          if (q < 0 ? !b : b === bays - 1) {
            g.box(q * (W / 2 - 0.12), H, -D / 2, 0.24, ph, D, col, { skip: 'y- z-', shard: 4, lines: false, top: o.trim })
            ruled(g, [(q * W) / 2, H, 0], [(q * W) / 2, H + ph, 0], EDGE)
            g.line([(q * W) / 2, H + ph, 0], [(q * W) / 2, H + ph, -D], { w: 1.8, rank: 0 })
          }
        g.box(x, H, -D + 0.12, bw, ph, 0.24, col, { skip: 'y- x- x+', shard: 9, lines: false, top: o.trim })
      })
    }
}
export function garment(g, r, x, y, z, k = 1) {
  const c = r.pick(['white', 'white', 'cream2', 'red', 'sky', 'yellow', 'blue', 'pink', 'white', 'orange']),
    t = r.int(0, 6),
    P =
      t < 2
        ? [
            [-0.55, -1],
            [0.55, -0.96],
            [0.55, 0],
            [-0.55, 0]
          ]
        : t < 4
          ? [
              [-0.3, -0.95],
              [0.3, -0.95],
              [0.3, -0.42],
              [0.58, -0.52],
              [0.62, -0.24],
              [0.26, 0],
              [-0.26, 0],
              [-0.62, -0.24],
              [-0.58, -0.52],
              [-0.3, -0.42]
            ]
          : t === 4
            ? [
                [-0.3, -1.1],
                [-0.06, -1.1],
                [0, -0.45],
                [0.06, -1.1],
                [0.3, -1.1],
                [0.27, 0],
                [-0.27, 0]
              ]
            : t === 5
              ? [
                  [-0.36, -0.42],
                  [-0.12, -0.55],
                  [0, -0.36],
                  [0.12, -0.55],
                  [0.36, -0.42],
                  [0.36, 0],
                  [-0.36, 0]
                ]
              : [
                  [-0.08, -0.5],
                  [0.16, -0.58],
                  [0.18, -0.45],
                  [0.07, -0.36],
                  [0.08, 0],
                  [-0.08, 0]
                ]
  const q = P.map(([a, b]) => [x + a * k, y + b * k * r.range(0.96, 1.05), z])
  g.face(q, c, { shard: t < 2 ? 0.8 : 9, both: true })
  g.path(q, { closed: true, w: 1.3, rank: 1, over: 0.03 })
  if (t < 2)
    for (const s of [-0.2, 0.22])
      g.line([x + s * k, y - 0.1, z + 0.02], [x + s * k * 1.1, y - 0.8 * k, z + 0.02], { rank: 2, w: 0.9, over: 0 })
  else if (r.chance(0.4))
    for (let i = 1; i < 4; i++)
      g.line([x - 0.25 * k, y - i * 0.2 * k, z + 0.02], [x + 0.25 * k, y - i * 0.2 * k, z + 0.02], {
        color: r.pick([1, 2]),
        w: 2.4,
        rank: 2,
        over: 0
      })
  return t < 2 ? 0.72 : t < 4 ? 0.7 : t === 6 ? 0.22 : 0.44
}
/** Washing between two points of the current frame. */
export function washing(g, r, A, B, on, { sag = 0.5, k = 1, n = 99, name = 'BUCATO' } = {}) {
  const dx = B[0] - A[0],
    dz = B[2] - A[2],
    L = Math.hypot(dx, dz)
  return g.object({ kind: 'cloth', hp: 1, on, solid: false, name, detail: 0 }, () =>
    g.at(A[0], 0, A[2], Math.atan2(-dz, dx), () => {
      const Y = (u) => A[1] + (B[1] - A[1]) * (u / L) - sag * 4 * (u / L) * (1 - u / L),
        p = []
      for (let i = 0; i <= 10; i++) p.push([(L * i) / 10, Y((L * i) / 10), 0])
      g.path(p, { w: 1.3, rank: 0, over: 0 })
      g.material('cloth', () => {
        let u = 0.7 + r() * 0.6,
          i = 0
        while (u < L - 0.7 && i++ < n) {
          u += garment(g, r, u + 0.35 * k, Y(u + 0.35 * k), 0.01, k) * k * 1.55 + r() * 0.35
          if (r.chance(0.12)) u += 1
        }
      })
    })
  )
}
function extras(g, r, o, H, on) {
  if (o.bare) return
  const { W, D, bays } = o,
    bw = W / bays,
    flat = o.roof === 'flat',
    ridge = o.roof === 'eave' ? o.rh : o.roof === 'gable' ? Math.max(o.rh, W * 0.36) : o.rh,
    mid = on[bays >> 1]
  for (let i = o.chim ?? (r.chance(0.6) ? 1 : 0); i > 0; i--) {
    const b = r.int(0, bays - 1),
      x = -W / 2 + (b + r.range(0.2, 0.8)) * bw,
      z = -D * r.range(0.3, 0.75),
      up = flat ? 0 : ridge * (1 - Math.abs(z / D + 0.5) * 2) * (o.roof === 'gable' ? 1 - Math.abs(x) / (W / 2) : 1)
    chimney(g, r, x, H + up * 0.9, z, on[b], r.range(0.9, 1.35))
  }
  g.object({ kind: 'metal', on: mid, solid: false, name: 'ANTENNA', detail: 1 }, () => {
    if (r.chance(0.6)) antenna(g, r, r.range(-0.3, 0.3) * W, H + (flat ? 0.2 : ridge * 0.7), -D * 0.5)
  })
  if (o.altana ?? r.chance(0.2)) {
    const s = Math.min(2.6, bw * 1.1),
      x = r.range(-0.2, 0.2) * W,
      y = H + (flat ? 0 : ridge * 0.55),
      h = 2.3,
      z = -D * 0.52,
      c = r.pick(['white', 'cream', 'pink', 'ochre'])
    g.object({ kind: 'stone', hp: 6, on: mid, solid: false, name: 'ALTANA', detail: 0 }, () => {
      g.box(x, y, z, s, h, s, c, { shard: 3, lines: false })
      for (const q of [-0.5, 0.5])
        for (const k of [-0.5, 0.5]) ruled(g, [x + q * s, y, z + k * s], [x + q * s, y + h, z + k * s], { w: 1.9, rank: 0 })
      for (const [a, q] of [
        [0, s / 2],
        [(r.sign() * Math.PI) / 2, s / 2]
      ])
        g.at(x, 0, z, a, () => pane(g, r, 0, y + 0.6, s * 0.36, 1.25, q, { arch: true, sill: false }))
      const e = s / 2 + 0.35,
        t = y + h,
        a = [
          [x - e, t, z + e],
          [x + e, t, z + e],
          [x + e, t, z - e],
          [x - e, t, z - e]
        ],
        p = [x, t + 1.1, z]
      for (let i = 0; i < 4; i++) {
        g.face([a[i], a[(i + 1) % 4], p], 'tile', { shard: 3 })
        g.line(a[i], p, { w: 1.8, rank: 0 })
        g.line(a[i], a[(i + 1) % 4], { w: 1.8, rank: 0 })
      }
    })
  }
  if (flat) {
    const a = [-W / 2 + 0.5, H + 2, -D * 0.35],
      b = [W / 2 - 0.5, H + 2.05, -D * 0.4]
    if (r.chance(0.6)) {
      g.object({ kind: 'wood', on: mid, solid: false, detail: 1 }, () => {
        for (const p of [a, b]) g.line([p[0], H, p[2]], [p[0], p[1] + 0.15, p[2]], { w: 2, rank: 1 })
      })
      washing(g, r, a, b, mid, { sag: 0.12, k: 0.9 })
    } else {
      const x0 = -W * 0.35,
        x1 = W * 0.35,
        z0 = -D * 0.72,
        z1 = -0.7
      g.object({ kind: 'foliage', on: mid, solid: false, name: 'PERGOLA', detail: 0 }, () => {
        for (const x of [x0, x1]) for (const z of [z0, z1]) g.line([x, H, z], [x, H + 2.3, z], { w: 2.2, rank: 1 })
        for (let i = 0; i <= 5; i++) {
          const x = x0 + ((x1 - x0) * i) / 5
          g.line([x, H + 2.3, z0 - 0.3], [x, H + 2.3, z1 + 0.3], { w: 1.6, rank: 1 })
        }
        g.material('foliage', () => {
          for (let i = 0; i < 3; i++)
            g.blob(r.range(x0, x1), H + 2.42, r.range(z0, z1), W * 0.24, 0.35, D * 0.2, i ? 'leaf' : 'leaf2', {
              seg: 6,
              leaves: 6,
              curl: 0.35,
              rough: 0.5
            })
        })
      })
    }
    for (let i = r.int(0, 1); i < 1; i++) {
      const x = r.range(-0.42, 0.42) * W
      g.object({ kind: 'foliage', on: mid, solid: false, name: 'VASO', detail: 1 }, () => {
        g.lathe(
          [
            [0.18, H + 0.8],
            [0.26, H + 1.12],
            [0, H + 1.12]
          ],
          'tile',
          { x, z: -0.12, seg: 6, rings: [1] }
        )
        g.material('foliage', () => g.blob(x, H + 1.45, -0.12, 0.32, 0.4, 0.32, 'leaf', { seg: 5, leaves: 5, curl: 0.16, rough: 0.5 }))
      })
    }
  }
  if (o.vine ?? r.chance(0.22)) {
    const q = r.sign(),
      x = q * (W / 2 - 0.3),
      n = r.int(3, 5),
      P = [[x, 0, 0]]
    for (let i = 1; i <= n; i++) P.push([x - q * r.range(0, 0.5) * (i / n) * 2.2, (i / n) * Math.min(H * 0.85, 8), 0])
    vine(g, r, P, r.range(0.65, 0.95), r.pick(['bloom', 'bloom', 'leaf', 'leaf2']), on[q < 0 ? 0 : bays - 1], r.pick([7, 7, 5]))
  }
}
export function house(g, r, o) {
  const { W, D, floors: n, gh, fh, bays } = o,
    bw = W / bays,
    H = gh + (n - 1) * fh,
    below = [],
    under = []
  let ridge = []
  g.wonk({ h: H, lean: o.lean, bulge: o.bulge, taper: o.taper, twist: o.twist }, () => {
    for (let f = 0; f < n; f++)
      for (let b = 0; b < bays; b++) {
        const x = -W / 2 + (b + 0.5) * bw,
          y = f ? gh + (f - 1) * fh : 0,
          h = f ? fh : gh
        under[b] = below[b]
        below[b] = g.object(
          {
            kind: 'stone',
            hp: o.hp,
            drag: f ? 0.04 : 0.12,
            on: below[b],
            name: o.name || 'CASA',
            score: 50,
            solid: { w: bw, d: D, x, z: -D / 2, y, h },
            detail: 0
          },
          () => cell(g, r, o, f, b, x, bw, y, h)
        )
        if (!f && r.chance(0.05)) inside(g, r, x, D)
      }
    roof(g, r, o, H, below)
    ridge = [-0.32, -0.1, 0.16, 0.34].map((k) =>
      g.xf(
        o.roof === 'flat'
          ? [k * W, H + 0.82, -0.12]
          : o.roof === 'gable'
            ? [0, H + Math.max(o.rh, W * 0.36) + 0.05, -D * (k + 0.5)]
            : [k * W * (o.roof === 'hip' ? 0.3 : 1), H + o.rh * (o.roof === 'hip' ? 1.25 : 1) + 0.05, -D / 2]
      )
    )
    extras(g, r, o, H, below)
    if (o.stair) stairs(g, r, o.stair * W * 0.45, -o.stair * W * 0.4, gh, 1.15, below[o.stair > 0 ? 0 : bays - 1])
  })
  return { H, ridge, top: below, under, on: below[bays >> 1], W, D, col: o.col }
}
const ADS = [
  'PERSO|GATTO|ENORME',
  'SAPONE|PULITO|COSÌ COSÌ',
  'SCUOLA|DI CURVE',
  'PASTA|LUNGA|E CORTA',
  'OMBRELLI|ASCIUTTI',
  'VISITATE|LA LUNA',
  'NODI|SCIOLTI|A MANO',
  'TUTTO|A META|PREZZO'
]
let adNo = 0
/** A row of houses along the road from s0 to s1. pick(i, s) returns a style, or { skip: metres } for an alley. */
export function row(w, r, s0, s1, side, gap, pick) {
  const out = []
  let gapped = true
  for (let s = s0, i = 0; i < 60; i++) {
    const o = pick(i, s)
    if (o.skip) {
      s += o.skip
      gapped = true
      if (s > s1) break
      continue
    }
    if (gapped && !o.mural && !o.special && o.floors > 2 && r.chance(0.7)) {
      o.mural = ADS[adNo++ % ADS.length]
      o.wall = -side
    }
    o.open = gapped
    gapped = false
    const p = w.road.at(s + 3, 0, {}),
      off = p.w / 2 + gap + (o.back || 0),
      k = Math.max(0.4, 1 - p.k * side * off),
      ds = (o.W + 0.1) / k
    if (s + ds > s1) break
    const sc = s + ds / 2
    s += ds
    w.beside(sc, side, gap + (o.back || 0), (g, q) => {
      const cx = q.x - (Math.sin(q.yaw) * o.D) / 2,
        cz = q.z - (Math.cos(q.yaw) * o.D) / 2
      if (!w.claim(cx, cz, Math.min(o.W, o.D) * 0.42, 0.2)) return
      out.push({ ...house(g, r, o), s: sc, side, y: q.y })
    })
  }
  return out
}
/** Cheap house for the terraces behind: two objects and a few marks. */
export function shack(g, r, W, H, D, col, plain = false) {
  g.wonk(
    {
      h: H,
      lean: [r.range(-0.6, 0.6), r.range(-0.2, 0.7)],
      taper: -r.range(0.02, 0.1),
      bulge: r.range(0, 0.06),
      twist: r.range(-0.08, 0.08)
    },
    () => {
      let on
      const sh = r.pick(['green', 'deep', 'blue', 'wood']),
        flat = r.chance(0.3),
        gable = r.chance(0.4)
      on = g.object({ kind: 'stone', hp: 11, drag: 0.16, name: 'CASA', solid: { w: W, d: D, z: -D / 2, h: H } }, () => {
        g.box(0, -3, -D / 2, W, H + 3, D, col, { shard: 4, lines: false, skip: flat ? 'y-' : 'y- y+' })
        for (const x of [-W / 2, W / 2]) {
          g.line([x, -1, 0], [x, H, 0], EDGE)
          g.line([x, -1, -D], [x, H, -D], { w: 1.6, rank: 0 })
        }
        const n = Math.round(H / 3),
          m = Math.max(1, Math.round(W / 2.8))
        for (let f = 0; f < n; f++)
          for (let b = 0; b < m; b++) {
            if (plain || r.chance(0.12)) continue
            const x = -W / 2 + ((b + 0.5) * W) / m + r.range(-0.15, 0.15),
              y = (f * H) / n + (f ? 0.9 : 0.2),
              P = frame(x - 0.42, y, x + 0.42, y + (f ? 1.3 : 1.7), 0.02)
            g.material('window', () => g.face(P, 'dark', { shard: 9 }))
            g.path(P, { closed: true, w: 1.3, rank: 1 })
            if (f && r.chance(0.6))
              for (const q of [-1, 1]) {
                rect(g, x + q * 0.64 - 0.22, y, x + q * 0.64 + 0.22, y + 1.3, 0.04, sh)
                g.path(frame(x + q * 0.64 - 0.22, y, x + q * 0.64 + 0.22, y + 1.3, 0.05), { closed: true, w: 1, rank: 2 })
              }
          }
        for (const q of [-1, 1])
          if (!plain && r.chance(0.8))
            g.at((q * W) / 2, 0, -D / 2, (q * Math.PI) / 2, () => {
              const P = frame(-0.4, H - 2, 0.4, H - 0.9, 0.02)
              g.material('window', () => g.face(P, 'dark', { shard: 9 }))
              g.path(P, { closed: true, w: 1.2, rank: 1 })
            })
        if (!flat) rect(g, -W / 2, H - 0.6, W / 2, H, 0.01, col, { shard: 9, tone: 0.3 })
        else
          for (const [a, b] of [
            [
              [-W / 2, H, 0],
              [W / 2, H, 0]
            ],
            [
              [-W / 2, H, 0],
              [-W / 2, H, -D]
            ],
            [
              [W / 2, H, 0],
              [W / 2, H, -D]
            ]
          ])
            g.line(a, b, { w: 2.2, rank: 0 })
      })
      if (!flat)
        g.object({ kind: 'stone', on, solid: false, name: 'TETTO', detail: 0 }, () => {
          const h = gable ? W * 0.34 : r.range(1.1, 1.9),
            e = 0.5,
            c = r.pick(['tile', 'tile2', 'tile'])
          if (gable) {
            g.face(
              [
                [-W / 2, H, 0],
                [W / 2, H, 0],
                [0, H + h, 0]
              ],
              col,
              { shard: 4 }
            )
            g.face(
              [
                [W / 2, H, -D],
                [-W / 2, H, -D],
                [0, H + h, -D]
              ],
              col,
              { shard: 4 }
            )
            g.quad([W / 2 + e, H - 0.15, e], [W / 2 + e, H - 0.15, -D - e], [0, H + h, -D - e], [0, H + h, e], c, { shard: 3 })
            g.quad([-W / 2 - e, H - 0.15, -D - e], [-W / 2 - e, H - 0.15, e], [0, H + h, e], [0, H + h, -D - e], c, {
              shard: 3,
              tone: 0.05
            })
            g.path(
              [
                [-W / 2 - e, H - 0.15, e],
                [0, H + h, e],
                [W / 2 + e, H - 0.15, e]
              ],
              { w: 2.3, rank: 0, dbl: 0.5 }
            )
            g.line([0, H + h, e], [0, H + h, -D - e], { w: 1.8, rank: 0 })
          } else {
            const P = (u, v) => [-W / 2 - e + u, H - 0.12 + h * v, e - (D / 2 + e) * v]
            g.quad(P(0, 0), P(W + 2 * e, 0), P(W + 2 * e, 1), P(0, 1), c, { shard: 3, tone: 0.04 })
            g.quad(
              [W / 2 + e, H - 0.12, -D - e],
              [-W / 2 - e, H - 0.12, -D - e],
              [-W / 2 - e, H + h, -D / 2],
              [W / 2 + e, H + h, -D / 2],
              c,
              { shard: 3 }
            )
            for (const q of [-1, 1]) {
              g.face(
                q > 0
                  ? [
                      [W / 2, H, 0],
                      [W / 2, H, -D],
                      [W / 2, H + h, -D / 2]
                    ]
                  : [
                      [-W / 2, H, -D],
                      [-W / 2, H, 0],
                      [-W / 2, H + h, -D / 2]
                    ],
                col,
                { shard: 9 }
              )
              g.path(
                [
                  [q * (W / 2 + e), H - 0.12, e],
                  [q * (W / 2 + e), H + h, -D / 2],
                  [q * (W / 2 + e), H - 0.12, -D - e]
                ],
                { w: 1.8, rank: 0 }
              )
            }
            g.line(P(0, 0), P(W + 2 * e, 0), { w: 2.2, rank: 0, dbl: 0.5 })
            g.line(P(0, 1), P(W + 2 * e, 1), { w: 2, rank: 0 })
            for (let i = 0; i < W * 0.9; i++) {
              const u = r() * W,
                v = r() * 0.7
              g.line(P(u, v), P(u, v + 0.22), { rank: 2, w: 1, over: 0 })
            }
          }
        })
      if (!plain && r.chance(0.6)) chimney(g, r, r.range(-0.3, 0.3) * W, H + (flat ? 0 : 0.7), -D * r.range(0.3, 0.7), on, 1.2)
    }
  )
}
/** A room built right across the street: an arch to drive under. */
export function overpass(w, r, s, { t = 3.2, col = 'ochre', y = 5.3, rise = 1.9, top = 9.6, sign, on } = {}) {
  w.onRoad(s, 0, (g, p) => {
    const a = p.w / 2 + 3,
      n = 10,
      P = []
    for (let i = 0; i <= n; i++) {
      const q = (i / n) * Math.PI
      P.push([-Math.cos(q) * a, y - 0.8 + Math.sin(q) * (rise + 0.8)])
    }
    P.push([a, top], [-a, top])
    g.wonk({ h: top, lean: [r.range(-0.5, 0.5), r.range(-0.5, 0.5)], sag: 0.35 }, () => {
      const id = g.object({ kind: 'stone', hp: 12, on, solid: false, name: 'ARCHIVOLTO', detail: 0 }, () => {
        g.extrude(P, -t / 2, t / 2, col, {
          shard: 2.4,
          smooth: true,
          pen: { w: 2.1, rank: 0, dbl: 0.5 },
          sides: Object.fromEntries([...Array(n).keys()].map((i) => [i, 'cream']))
        })
        for (const yaw of [Math.PI, 0])
          g.at(0, 0, 0, yaw, () => {
            for (const x of [-a * 0.55, 0, a * 0.55])
              pane(g, r, x, y + rise + 0.55, 0.85, 1.25, t / 2, {
                shut: 'green',
                st: r.int(0, 3),
                round: 'cream',
                pots: yaw && r.chance(0.7)
              })
            rect(g, -a, top - 0.5, a, top, t / 2 + 0.01, col, { shard: 9, tone: 0.3 })
            if (sign && yaw) {
              const sw = sign.length * 0.3 + 0.5
              rect(g, -sw / 2, y + rise - 0.38 + 0.25, sw / 2, y + rise + 0.4, t / 2 + 0.06, 'cream2', { shard: 9, tone: -0.1 })
              g.path(frame(-sw / 2, y + rise - 0.13, sw / 2, y + rise + 0.4, t / 2 + 0.07), { closed: true, w: 1.3 })
              g.text(sign, 0, y + rise - 0.02, t / 2 + 0.08, 0.32, { w: 1.7, rank: 1 })
            }
          })
      })
      g.object({ kind: 'stone', on: id, solid: false, name: 'TETTO', detail: 0 }, () => {
        for (const q of [1, -1]) {
          const F =
              q > 0
                ? (u, v) => [-a - 0.3 + u, top - 0.1 + 1.3 * v, (t / 2 + 0.5) * (1 - v)]
                : (u, v) => [a + 0.3 - u, top - 0.1 + 1.3 * v, -(t / 2 + 0.5) * (1 - v)],
            L = 2 * a + 0.6
          g.quad(F(0, 0), F(L, 0), F(L, 1), F(0, 1), 'tile', { shard: 2.6, tone: 0.06 })
          tiles(g, r, F, L, 2.4, 0.6)
        }
        g.line([-a - 0.3, top + 1.2, 0], [a + 0.3, top + 1.2, 0], { w: 2.1, rank: 0, dbl: 0.5 })
        for (const q of [-1, 1])
          g.face(
            q > 0
              ? [
                  [a, top, t / 2],
                  [a, top, -t / 2],
                  [a, top + 1.2, 0]
                ]
              : [
                  [-a, top, -t / 2],
                  [-a, top, t / 2],
                  [-a, top + 1.2, 0]
                ],
            col
          )
      })
    })
  })
}
/** Thin brick buttress between two houses. */
export function buttress(w, r, s, y, col = 'cream', on) {
  w.onRoad(
    s,
    0,
    (g, p) => {
      const a = p.w / 2 + 2.6,
        n = 9,
        P = []
      for (let i = 0; i <= n; i++) {
        const q = (i / n) * Math.PI
        P.push([-Math.cos(q) * a, y + Math.sin(q) * 1.7])
      }
      for (let i = n; i >= 0; i--) {
        const q = (i / n) * Math.PI
        P.push([-Math.cos(q) * a, y + 1 + Math.sin(q) * 1.75])
      }
      g.object({ kind: 'stone', hp: 12, on, solid: false, name: 'ARCO', detail: 0 }, () => {
        g.extrude(P, -0.45, 0.45, col, { shard: 2.4, smooth: true, pen: { w: 1.9, rank: 0, dbl: 0.4 } })
        for (let i = 1; i < n * 2; i++) {
          const q = (i / (n * 2)) * Math.PI,
            c = Math.cos(q),
            s1 = Math.sin(q)
          if (i % 3) g.line([-c * a, y + s1 * 1.7 + 0.05, -0.47], [-c * a * 1.01, y + s1 * 1.7 + 0.5, -0.47], { rank: 2, w: 1 })
        }
        g.material('foliage', () =>
          g.blob(r.range(-0.4, 0.4) * a, y + 2.8, 0, 1.4, 0.4, 0.5, r.pick(['leaf', 'bloom']), { seg: 7, leaves: 8, rough: 0.5 })
        )
      })
    },
    { y: 0 }
  )
}
export function acrossWashing(w, r, s, y, on, o = {}) {
  w.onRoad(s, 0, (g, p) => {
    const a = p.w / 2 + 2.6
    washing(g, r, [-a, y + r.range(-0.5, 0.5), r.range(-1, 1)], [a, y + r.range(-0.5, 0.5), r.range(-1, 1)], on, {
      sag: 0.55,
      k: 1.15,
      ...o
    })
  })
}
export function bunting(g, r, A, B, on, sag = 0.9) {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]),
    n = Math.round(L / 0.72),
    P = (t) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - sag * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t],
    c = ['red', 'white', 'green', 'yellow', 'blue', 'pink']
  g.object({ kind: 'cloth', hp: 1, on, solid: false, name: 'FESTONE', detail: 0 }, () => {
    const p = []
    for (let i = 0; i <= n; i++) p.push(P(i / n))
    g.path(p, { w: 1.2, rank: 0, over: 0 })
    g.material('cloth', () => {
      for (let i = 0; i < n; i++) {
        const a = P((i + 0.12) / n),
          b = P((i + 0.88) / n),
          m = P((i + 0.5) / n)
        m[1] -= 0.62
        g.face([a, m, b], c[i % 6], { shard: 9, both: true })
        g.path([a, m, b], { w: 1, rank: 1, over: 0 })
      }
    })
  })
}
