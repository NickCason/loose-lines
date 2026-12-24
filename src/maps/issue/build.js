// Everything that stands on the page, panel by panel.
import { bank } from './bank.js'
import { sheets } from './frames.js'
import { looksIn, turnsPage } from './giant.js'
import { gutter } from './gutter.js'
import { CONE } from './land.js'
import { at } from './page.js'
import { M } from './road.js'
import { harbour } from './harbour.js'
import { museum } from './museum.js'
import { people } from './people.js'
import { roofs } from './roofs.js'
import { space } from './space.js'
import { volcano } from './volcano.js'
export function build(w) {
  sheets(w)
  bank(w)
  harbour(w)
  museum(w)
  volcano(w)
  space(w)
  roofs(w)
  gutter(w)
  people(w)
  looksIn(w)
  turnsPage(w)
  // ---- five gold nibs: behind the Baron's front door; under his hat; on the page of readers' letters; in an advertisement; and where the road stops and you do not
  const nib = (u, v, up) => {
    const [x, z] = at(u, v)
    w.nib(x, z, up && w.ground(x, z) + up)
  }
  w.nib(CONE.x + Math.sin(-0.918) * 21, CONE.z + Math.cos(-0.918) * 21)
  nib(193.2, 94.8, 1.5)
  nib(44, -10)
  nib(-53, -155)
  {
    const p = w.road.at(M.jump + 14, 0, {})
    w.nib(p.x, p.z, w.road.at(M.jump - 2, 0, {}).y - 0.5)
  }
  // ---- where to stand for a picture
  const on = (s, d, h) => {
    const p = w.road.at(s, d, {})
    return [p.x, p.y + h, p.z]
  }
  w.spot('hero', on(28, 3.4, 2.6), on(104, -4, 11), 62)
  w.spot('menu', on(28, 3.4, 2.6), on(104, -4, 11), 62)
  w.spot('harbour', on(206, -5, 3), on(300, 5, 9), 62)
  w.spot('lair', on(286, 4, 2.4), on(330, -9, 8), 58)
  w.spot('museum', on(M.hall2 + 14, 3, 2.2), on(M.gap3, 0, 7), 62)
  w.spot('door', on(M.foot + 3, 3, 2.6), on(M.foot + 44, -9, 9), 60)
  w.spot('space', on(M.space + 8, -2, 3.4), on(M.gap5, 5, 9), 64)
  w.spot('roofs', on(M.slope + 12, -3, 3), on(M.slope + 90, 3, 13), 60)
  w.spot('page', [0, 430, -8], [0, 0, -6], 48)
}
