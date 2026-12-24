import { clamp, lerp } from '../../core/math.js'
import { Bubble } from './bubble.js'
import { Decals, Props } from './paper.js'
import { EraserDrawing, InkDrawing, PencilDrawing, RulerDrawing, TapeDrawing } from './things.js'
import { PlaneDrawing } from './wings.js'

const DRAWINGS = {
  pencil: PencilDrawing,
  plane: PlaneDrawing,
  eraser: EraserDrawing,
  ruler: RulerDrawing,
  ink: InkDrawing,
  tape: TapeDrawing
}

/**
 * Where the tools are drawn. How each of them looks is in ./things.js and ./wings.js; what they all draw with is in ./paper.js:
 *   Loose     paper and pen strokes that change from frame to frame, in the ink of the sheet and in full colour from the start: rulers, tape, the pencils' paper planes
 *   Props     small models made with the sketch kit: the giant pencil, the eraser, the ink bottle, the roll of tape
 *   Decals    what lies on the road: blots, places marked, places rubbed out
 * Everything is worked out from the notes in tools.log, the clock and where the cars are drawn. Nothing is remembered from the frame before.
 */
export class Desk {
  constructor(tools) {
    this.T = tools
    this.S = tools.S
    this.page = tools.S.page
    this.draw = null
  }
  /** As soon as the cars are there, behind the loading cover: then the shaders are translated together with those of the sheet, and nothing has to be made ready in the middle of a corner. */
  begin() {
    if (this.draw) return
    this.decals = new Decals(this)
    this.props = new Props(this)
    this.bubble = new Bubble(this)
    this.draw = {}
    for (const k in DRAWINGS) this.draw[k] = new DRAWINGS[k](this)
    this.apart = [...this.draw.plane.own.map(({ scene }) => scene), this.draw.ink.mat] // (here as well, because Session.scenes() looks no deeper)
    this.fresh = 2
  }
  reset() {
    if (this.draw) for (const k in this.draw) this.draw[k].reset?.()
  }
  frame(t, real) {
    this.begin()
    const by = this.by
    for (const k in by) by[k].length = 0
    for (const n of this.T.log) if (n.name && n.t <= t && n.what !== 'give') by[n.name].push(n)
    this.decals.begin()
    this.props.begin()
    for (const k in this.draw) this.draw[k].frame(t, by[k], real, this.fresh > 0)
    for (let i = 0; i < this.T.people; i++) this._car(i, t)
    this.decals.end(this.fresh > 0)
    this.props.end(this.fresh > 0)
    this.bubble.frame(t, this.fresh > 0)
    if (this.fresh > 0) this.fresh--
  }
  by = { pencil: [], plane: [], eraser: [], ruler: [], ink: [], tape: [] }
  rubbed = []
  /** The car of person i, if an eraser is at it. (The plane has had its say already.) */
  _car(i, t) {
    const H = this.S.heroes?.[i] ?? this.S.hero,
      k = this.T.pale(i, t),
      cut = H.u.uCut.value
    if (!k && !this.rubbed[i]) return
    this.rubbed[i] = !!k
    cut.x = k ? lerp(2.9, -2.9, k[0]) : 99
    cut.y = k ? lerp(-2.9, 2.9, k[1]) : 99
    H.u.uGhost.value = k ? 1 - 0.5 * clamp(k[0] - k[1]) : 1
    H.hullRoot.visible = !k
  }
  /** [metres from the middle of car i to its tail, its height]. The pencils are all much alike. */
  bulk(i) {
    const size = this.T.person(i) && (this.S.heroes?.[i] ?? this.S.hero).size
    return size ? [size[0] / 2 + 0.03, size[2]] : [2.25, 1.15]
  }
  traced(...a) {
    return this.draw?.plane.traced(...a)
  }
  render(gl, cam, me) {
    if (!this.draw) return
    for (const k in this.draw) this.draw[k].render?.(gl, cam, me)
  }
  dispose() {
    if (!this.draw) return
    for (const k in this.draw) this.draw[k].dispose()
    this.decals.dispose()
    this.props.dispose()
    this.bubble.dispose()
  }
}
