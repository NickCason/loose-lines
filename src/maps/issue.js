// Sheet 8. Issue No. 1: a comic on newsprint. The pieces live in ./issue/, the printing in ../ink/dots.js.
import * as DOTS from '../ink/dots.js'
import { BRIDGES, ROAD, START } from './issue/road.js'
import { height, SEA, surface } from './issue/land.js'
import { EDGE, PANELS, RECTS, within } from './issue/page.js'
import { build } from './issue/build.js'
import { FIGURES } from './issue/folk.js'
import { MOVERS } from './issue/life.js'
import { LINES } from './issue/lines.js'
import { Narrator } from '../race/narrator.js'
import { LOOKS } from './issue/looks.js'

const SUN = [0.5, 0.72, -0.45]
export default {
  id: 'issue',
  no: 8,
  name: 'Issue No. 1',
  seed: 12,
  tagline: 'Meanwhile, sideways',
  music: 'issue',
  bounds: [EDGE[0] + 4, EDGE[1] + 4, EDGE[2] - 4, EDGE[3] - 4],
  shoulder: 1.8,
  blend: 9,
  water: { y: SEA },
  sunAt: (x, z) => LOOKS[PANELS[Math.max(0, within(x, z, 6))].id].sun || SUN,
  road: ROAD,
  start: START,
  bridges: BRIDGES,
  height,
  surface,
  figures: FIGURES,
  movers: MOVERS,
  build,
  burst: { r: 36, sound: 'press' }, // the first slide of every lap prints a whole neighbourhood
  reach: 1.15,
  giant: { wakes: 'the hat gets up' },
  narrator: (session) => new Narrator(session, LINES, (x, z) => PANELS[within(x, z)]?.id || 'gutter'),
  theme: {
    medium: 0,
    ink: DOTS,
    stain: { kind: 'dots', colours: [0x2fa8dc, 0xe4407c, 0xf8d43e] },
    pen: 0x1a1720,
    sun: SUN,
    paper: 0xf5ecd4,
    haze: 0xffffff,
    fog: [150, 520],
    grain: 0.1,
    panels: PANELS.map((p, i) => ({ box: RECTS[i], ...LOOKS[p.id] })),
    press: ROAD.map((p) => [p[0], p[1]]),
    skyTop: 0x5ab4e8,
    skyLow: 0xfff0b0
  }
}
