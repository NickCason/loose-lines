// The ground plan: a comic book lying open. Seen from above it is a double page with panels, white gutters between them, and a fold down the middle with a staple in it.
// Worked out the way it looks on the page: u to the right, v up. In the world x = -u and z = v, so the picture at the end of a run hangs the right way up.
export const TALL = 56 // how high the sheets stand that the panels are printed on
/** What is printed in the panels, in the order you drive through them; the last four have no road in them. [u0, v0, u1, v1] */
export const PANELS = [
  { id: 'bank', box: [-236, 40, -8, 150] },
  { id: 'harbour', box: [8, 40, 236, 150] },
  { id: 'museum', box: [114, -56, 236, 28] },
  { id: 'volcano', box: [8, -166, 164, -68] },
  { id: 'space', box: [-98, -132, -8, -44] },
  { id: 'roofs', box: [-236, -166, -110, 28] },
  { id: 'advert', box: [-98, -166, -8, -144] },
  { id: 'letters', box: [8, -56, 102, 28] },
  { id: 'cape', box: [176, -166, 236, -68] },
  { id: 'crowd', box: [-98, -32, -8, 28] }
]
export const EDGE = [-258, -188, 258, 172] // where the paper ends
/** A place on the page, in the world. */
export const at = (u, v) => [-u, v]
/** The panels as the ink wants them: [x0, z0, x1, z1]. */
export const RECTS = PANELS.map(({ box: [a, b, c, d] }) => [-c, b, -a, d])
export const panel = (id) => PANELS.findIndex((p) => p.id === id)
/** Which panel is x z in? -1 is the gutter. out: how far a point may be outside its frame and still count */
export const within = (x, z, out = 0) => RECTS.findIndex(([x0, z0, x1, z1]) => x > x0 - out && x < x1 + out && z > z0 - out && z < z1 + out)
