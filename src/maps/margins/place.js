// Finding one's way about the book: places are given as the reader sees them, u to the right and v up from the middle of the gutter.

/** Stand at u v, +Z looking toward the point tu tv. */
export const at = (w, u, v, tu, tv, fn, o) => w.stand(-u, v, Math.atan2(-(tu - u), tv - v), fn, o)
/** Where the road is nearest to u v, metres along. */
export const along = (w, u, v) => w.road.nearest(-u, v, -1, {}).s
/** A point beside the road or on it: s metres along, d to the left; [x, y, z, yaw]. */
export const on = (w, s, d = 0, h = 0) => {
  const p = w.road.at(s, d, {})
  return [p.x, p.y + h, p.z, p.yaw]
}
/** Several objects that a mover drives as one. part(fn, options) draws one of them in the frame it is called in; move(key, options) hands them over. */
export function troupe(w, name, base = {}) {
  const g = w.s,
    ids = [],
    pivot = g.xf([0, 0, 0])
  return {
    ids,
    pivot,
    part: (fn, o = {}) => {
      const id = g.object({ kind: 'paper', hp: 1e9, name, moving: true, solid: false, detail: 0, ...base, ...o }, fn)
      ids.push(id)
      return id
    },
    move: (key, o = {}) => w.mover(ids, key, { pivot, ...o })
  }
}
/** The same call for things that stay where they are. */
export const still =
  (g, name, base = {}) =>
  (fn, o = {}) =>
    g.object({ kind: 'paper', hp: 4, name, solid: false, detail: 0, ...base, ...o }, fn)
/** Directions in the world of the frame we draw in: [of +X, of +Z], each [x, z]. */
export function axes(g) {
  const o = g.xf([0, 0, 0]),
    a = g.xf([1, 0, 0]),
    b = g.xf([0, 0, 1])
  return { x: [a[0] - o[0], a[2] - o[2]], z: [b[0] - o[0], b[2] - o[2]] }
}
/** Whatever fn draws, however many objects it makes of it, becomes part of one moving thing: returns the ids. */
export function gather(g, extra, fn) {
  const keep = g.object,
    ids = []
  g.object = (o, f) => {
    const id = keep.call(g, { ...(typeof o === 'string' ? { kind: o } : o), ...extra, on: 0 }, f)
    ids.push(id)
    return id
  }
  fn()
  g.object = keep
  return ids
}
