import { hash2 } from '../core/math.js'
import { GRADES } from './rivals/index.js'

/**
 * What the five pencils have to say. Seldom, dry, and only when the reader can see who is speaking: a bubble drawn over the car (./tools/bubble.js draws it).
 * Like everything else it is a list with times in it, and UNDO takes the end of the list back.
 *
 * Occasions: go (on the grid), pass (they come by), passed (you are about to), use (a tool, by its name), hurt and inked (something of yours has got them), bump (you ran into them), last (the last lap begins)
 */
const LINES = {
  '4H': {
    go: ['WITHIN TOLERANCE.', 'I HAVE MEASURED THIS.'],
    pass: ['STRAIGHTER.', 'MIND THE MARGIN.', 'AS DRAWN.'],
    passed: ['NOT TO SCALE.', 'THAT WAS FREEHAND.', 'CHECK YOUR WORK.'],
    ruler: ['AT LAST. A LINE.', 'EXACTLY.'],
    eraser: ['A CORRECTION.'],
    hurt: ['I WAS CORRECT.', 'THAT WILL SHOW.'],
    inked: ['INK. HOW FINAL.'],
    bump: ['0.3 MM, PLEASE.', 'THAT IS MY EDGE.'],
    last: ['REVISION THREE.']
  },
  '2H': {
    go: ['MIND THE SCARF.', 'ONE STARTS SLOWLY.'],
    pass: ['AFTER YOU. NO, AFTER ME.', 'CHARMING CORNER.', 'DO KEEP UP, DEAR.'],
    passed: ['WE HAD BRAKES ONCE.', 'IN SUCH A HURRY.'],
    plane: ['ONE USED TO FLY.', 'LOOK. NO ROAD.'],
    pencil: ['ALLEY-OOP.'],
    hurt: ['I SAY.', 'MY GOOD COAT.', 'NOT THE SCARF.'],
    bump: ['WE HAVE NOT MET.', 'OH, DO STOP.'],
    last: ['ONCE MORE, WITH STYLE.']
  },
  HB: {
    go: ['IS THIS ON THE TEST?', 'I DID NOT REVISE.'],
    pass: ['PASSED.', 'SHOW YOUR WORKING.', 'B PLUS.'],
    passed: ['CAN I COPY THAT?', 'NO RUNNING.', 'I WAS CHEWING.'],
    tape: ['BORROWING THIS.', 'GROUP WORK!'],
    pencil: ['I DREW THAT.'],
    hurt: ['MISS! MISS!', 'THAT WAS HOMEWORK.'],
    bump: ['SHARPEN UP.', 'STOP KICKING MY CHAIR.'],
    last: ['TIME IS NEARLY UP.']
  },
  '2B': {
    go: ['SORRY IN ADVANCE.', 'EVERYONE COMFY?'],
    pass: ['SORRY! COMING THROUGH.', 'SORRY. WIDE LOAD.', 'WAS THAT YOUR FOOT?'],
    passed: ['NO, NO, YOU GO.', 'WELL DRAWN!'],
    ink: ['OH NO. SORRY!', 'SORRY! IT SLIPPED.', 'I AM SO SORRY.'],
    hurt: ['MY FAULT. SORRY.', 'I PROBABLY EARNED THAT.'],
    bump: ['SORRY!', 'SORRY. AGAIN.'],
    last: ['LAST ONE. SORRY.']
  },
  '6B': {
    go: ['HM.', 'NO.'],
    pass: ['MINE.', 'MOVE.', 'SMUDGE.'],
    passed: ['HM.', 'LATER.'],
    eraser: ['GONE.', 'BETTER.'],
    hurt: ['THERE IS NO ERASER FOR THIS.', 'NO.', 'DARKER.'],
    inked: ['MORE.', 'NICE COLOUR.'],
    bump: ['WAS THAT YOU?', 'CUTE.'],
    last: ['BLACK.']
  }
}
/** Seconds: how long one is up, the least between two of them, and between two of the same car. */
const UP = 2.3,
  REST = 9,
  SHY = 21

export class Remarks {
  constructor(tools) {
    this.T = tools
    this.log = [] // { t, by, text }
    this.reset()
  }
  reset() {
    this.log.length = 0
    this.was = null
    this.lap = 1
    this.bumped = 0
  }
  rewind(t) {
    while (this.log.length && this.log[this.log.length - 1].t > t) this.log.pop()
    this.was = null
  }
  /** The bubble that is up at time t, or null. */
  at(t) {
    for (let k = this.log.length - 1; k >= 0; k--) {
      const r = this.log[k]
      if (r.t > t) continue
      return t - r.t < UP ? r : null
    }
    return null
  }
  grade(i) {
    return GRADES[i - this.T.people]?.id
  }
  /** Can a reader see car i, and is it near enough to be read? */
  _seen(i) {
    for (let k = 0; k < this.T.people; k++) if (this._sees(this.T.S.cars[k], this.T.S.cars[i])) return true
    return false
  }
  _sees(m, c) {
    const dx = c.x - m.x,
      dz = c.z - m.z,
      d = Math.hypot(dx, dz)
    return d < 42 && d > 3 && dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw) > d * 0.62
  }
  /** late: seconds until the bubble comes up. */
  say(i, when, { rest = REST, shy = SHY, sure = false, late = 0 } = {}) {
    const S = this.T.S,
      t = S.time,
      L = LINES[this.grade(i)]?.[when],
      last = this.log[this.log.length - 1]
    if (!L || S.mode !== 'race' || S.done || (last && t - last.t < rest)) return false
    let n = 0
    for (const r of this.log)
      if (r.by === i) {
        n++
        if (t - r.t < shy) return false
      }
    if (!sure && !this._seen(i)) return false
    // the lines of an occasion come round in turn
    const text = L[(n + Math.floor(hash2(i, 5) * 7)) % L.length]
    this.log.push({ t: t + late, by: i, text })
    return true
  }
  /** Note n was just written: somebody has used a tool. */
  used(n) {
    this.say(n.by, n.name, { rest: 4, shy: 12 })
  }
  /** What note n did has reached car i. */
  hurt(n, i) {
    const own = n.name === 'ink' && LINES[this.grade(i)]?.inked
    if (this.T.person(n.by) || this._seen(i)) this.say(i, own ? 'inked' : 'hurt', { rest: 3, shy: 9, late: n.name === 'eraser' ? 0.6 : 0 }) // (it is worth seeing how somebody is rubbed out)
  }
  bump(i) {
    if (this.T.S.time - this.bumped < 2) return
    this.bumped = this.T.S.time
    this.say(i, 'bump')
  }
  step() {
    const S = this.T.S
    if (++this.k % 24 || S.mode !== 'race') return
    if (S.raceT > 0.3 && !this.log.length && S.raceT < 2) {
      // the one right in front of the player opens the conversation
      const i = this.T.ahead(0, 2, 40)
      this.say(i, 'go', { sure: true })
    }
    const me = S.car.prog,
      now = S.cars.map((c) => c.prog > me),
      A = this.was
    this.was = now
    if (S.lap === S.laps && this.lap < S.laps && S.lapT > 2) {
      this.lap = S.laps
      const i = this.T.ahead(0, 3, 38)
      this.say(i, 'last')
      return
    }
    if (S.lap < S.laps) this.lap = S.lap
    if (!A || S.raceT < 6) return
    for (let i = this.T.people; i < now.length; i++) if (now[i] && !A[i]) this.say(i, 'pass')
    // somebody about to be passed speaks while one can still see them
    const i = this.T.ahead(0, 5, 14)
    if (i >= 0 && S.car.speed > S.cars[i].speed + 5) this.say(i, 'passed')
  }
  k = 0
}
