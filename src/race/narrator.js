/**
 * The narrator: yellow boxes that remark on how you drive (src/ui/caption.js shows them).
 *
 * He listens to the events of the session, looks at the car now and then, and speaks when there is something to say: seldom, never twice in a row about the same kind of thing, and never the same line twice in a race. Rather than tell a joke again he says nothing.
 * A map switches him on with lines of its own: narrator: (session) => new Narrator(session, LINES, (x, z) => 'name of the place').
 * LINES: { occasion: ['A LINE.', ...] }. Occasions without lines are passed over. Besides those named in HEAR and step() below, the name of anything that can be broken is an occasion ('LAMP POST'), and so are 'in:place' on coming there and 'back:place' on being fetched out of it. {THING}, {PLACE} and {N} are filled in.
 * Like everything else he is a list with times in it. UNDO takes the end of the list back, and then he says so.
 */
const PLACE = ['', 'FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH', 'LAST'],
  /** how badly a thing wants to be said -> seconds of silence it needs first */
  QUIET = (weight) => (weight > 8 ? 0 : weight > 5 ? 3.4 : weight > 3 ? 7 : 12),
  /** seconds before he speaks about the same occasion again */
  AGAIN = 26,
  /** seconds a line rests when it has been told: longer than a race, and starting again does not wake it */
  REST = 240
/** What an event of the session means to him: [occasion, weight, words to fill in], or nothing. */
const HEAR = {
  go: (_, me) => [me.lines['go:' + me.S.mode] ? 'go:' + me.S.mode : 'go', 6],
  smudge: () => ['smudge', 5],
  nib: (d) => d.fresh && ['nib', 7],
  mult: (m) => m === 6 && ['chain', 5],
  held: (n) => (n === 2 ? ['drift', 6] : n === 5 ? ['long', 6] : null),
  lap: (d) => ['lap', 7, { N: ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'][d.lap] || d.lap }],
  finale: () => ['last', 9],
  back: (_, me) => (me.lines['back:' + me.place] ? ['back:' + me.place, 7] : ['back', 6]),
  finish: (d) => [
    d.mode !== 'race' ? 'done' : d.place === 1 ? 'won' : d.place === d.of ? 'tail' : 'finished',
    9,
    { PLACE: PLACE[d.place] }
  ],
  undo: () => ['undo', 10],
  /** Words thrown up by the world: what was broken, who was missed, how long it flew. */
  pop: ({ text, kind }, me) => {
    if (me.lines[text]) return [text, 6]
    if (kind === 'person') return ['person', 4]
    if (kind === 'big') return ['house', 6]
    if (text.startsWith('AIR')) return ['air', 5]
    const own = { CLOSE: ['close', 4], SWITCHBACK: ['switch', 5], 'KISSED THE WALL': ['kiss', 3] }[text]
    return own || (me.broke(text) ? ['smash', 3, { THING: text }] : null)
  }
}
export class Narrator {
  constructor(session, lines, where = () => '') {
    this.S = session
    this.lines = lines
    this.where = where
    this.things = new Set(session.data.names.map((n) => n.toUpperCase()))
    this.log = []
    this.now = session.time
    this.undone = 0
    this.fresh()
  }
  /** What he keeps an eye on, as if he had only just looked up. */
  fresh() {
    this.next = 0
    this.place = null
    this.pos = 0
    this.still = this.dull = this.out = 0
  }
  /** Is this the name of something that can be broken? */
  broke(text) {
    return this.things.has(text)
  }
  /** An event of the session. */
  note(event, data) {
    const what = event !== 'caption' && HEAR[event]?.(data, this)
    if (what) this.say(...what)
  }
  /** A quarter of a second has gone by: what is there to see? */
  step(t) {
    this.now = t
    if (t < this.next) return
    const S = this.S,
      c = S.car,
      dt = 0.25
    this.next = t + dt
    if (S.phase !== 'race' || S.done) return
    const place = this.where(c.x, c.z)
    if (place !== this.place) {
      if (this.place !== null && place !== 'gutter') this.say('in:' + place, 4)
      this.place = place
    }
    this.out = place === 'gutter' && !c.on ? this.out + dt : 0
    this.still = c.speed < 1.5 && S.raceT > 4 ? this.still + dt : 0
    this.dull = c.slide || c.speed < 12 || !c.on ? 0 : this.dull + dt
    if (this.out >= 0.5) this.say('gutter', 6)
    if (this.still >= 4) this.say('idle', 5)
    if (this.dull >= 13) this.say('dull', 4)
    if (S.wrong > 1.2) this.say('wrong', 6)
    if (c.speed > 53) this.say('fast', 3)
    if (S.mode === 'race' && S.raceT > 6) {
      if (this.pos && S.pos !== this.pos) this.say(S.pos < this.pos ? 'past' : 'passed', 3, { PLACE: PLACE[S.pos] })
      this.pos = S.pos
    }
  }
  /** One of the lines for this occasion, if it is worth breaking the silence for. What weighs 9 or more is always said. */
  say(cue, weight, words = {}) {
    const lines = this.lines[cue]
    if (!lines) return
    const t = this.S.time,
      last = this.log.at(-1),
      rest = lines.map((_, i) => t - (this.log.findLast((e) => e.cue === cue && e.i === i)?.t ?? -Infinity)),
      most = Math.max(...rest)
    if (weight < 9 && last && (last.cue === cue || t - last.t < QUIET(weight) || Math.min(...rest) < AGAIN || most < REST)) return
    // the line that has rested longest; among those never told chance decides, because nothing in the drawing depends on it. How often something was undone is the one thing that cannot be undone
    const free = lines.map((_, i) => i).filter((i) => rest[i] === most),
      i = cue === 'undo' ? this.undone++ % lines.length : free[Math.floor(Math.random() * free.length)],
      text = lines[i].replace(/\{(\w+)\}/g, (_, w) => words[w] ?? '')
    this.log.push({ t, cue, i })
    this.S.emit('caption', { text, cue })
  }
  /** UNDO: what was said about something that never happened was never said. */
  rewind(t) {
    while (this.log.length && this.log.at(-1).t > t) this.log.pop()
    this.now = t
    this.fresh()
  }
  /** From the start again. The clock goes back too, but what he said stays said: only longer ago. */
  reset() {
    const back = this.now - this.S.time
    this.log = this.log.map((e) => ({ ...e, t: e.t - back })).filter((e) => this.S.time - e.t < REST)
    this.now = this.S.time
    this.fresh()
  }
}
