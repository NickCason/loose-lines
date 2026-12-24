import { clamp } from './math.js'

/**
 * What one feels: the rumble of a game pad, and the buzz of a phone. All patterns are here and nowhere else, and so is the one switch (game.set.rumble).
 *
 *   feel(name, k = 1, who = 0)    now. name: one of PATTERNS. k: how much of it, 0 to 1. who: with two people, which of them
 *   allow(yes)                    the switch
 *   told(event, data, who)        what the game says to the interface: some of it can be felt
 *   watch(game, dt)               once a frame. Crashes, gears, landings and the gold are seen here by looking at the session, so nobody has to report them
 *
 * Only what somebody holds is ever moved: the pad that was used last (or each person's own), the phone only if it was touched. An iPhone has nothing that a page may move.
 *
 * Never a drone. A purr is three small strokes and a pause. Hands get tired of it: everything that is felt adds to that, it wears off within a few seconds, and until then small things are left out and great ones are weaker.
 */
export const PATTERNS = {
  // strokes for a pad: [begins after ms, lasts ms, light motor, heavy motor]; for a phone: ms on, off, on ...; rank: what may interrupt what
  press: { pad: [], phone: [8], rank: 1 }, // a button drawn on the glass
  grip: { pad: [], phone: [12], rank: 1 }, // and the big one
  shift: { pad: [[0, 24, 0.3, 0.12]], phone: [6], rank: 0 },
  gold: { pad: [[0, 20, 0.5, 0]], phone: [10], rank: 2 }, // the ring closes
  purr: {
    pad: [
      [0, 26, 0.24, 0],
      [70, 26, 0.24, 0],
      [140, 26, 0.24, 0]
    ],
    phone: [5, 60, 5, 60, 5],
    rank: 0
  },
  land: { pad: [[0, 70, 0.25, 0.7]], phone: [22], rank: 2 },
  crash: {
    pad: [
      [0, 130, 0.8, 1],
      [130, 90, 0.3, 0.3]
    ],
    phone: [70],
    rank: 3
  },
  step: {
    pad: [
      [0, 150, 0.1, 1],
      [170, 90, 0.05, 0.4]
    ],
    phone: [45, 40, 20],
    rank: 3
  }, // a giant puts a foot down
  count: { pad: [[0, 30, 0.35, 0.1]], phone: [10], rank: 1 },
  go: { pad: [[0, 110, 0.6, 0.5]], phone: [30], rank: 2 },
  undo: {
    pad: [
      [0, 40, 0.35, 0],
      [90, 40, 0.35, 0],
      [180, 40, 0.35, 0]
    ],
    phone: [12, 50, 12, 50, 12],
    rank: 2
  }, // an eraser, to and fro
  tool: {
    pad: [
      [0, 25, 0.5, 0.2],
      [80, 25, 0.5, 0.2]
    ],
    phone: [18],
    rank: 2
  },
  warn: {
    pad: [
      [0, 40, 0.6, 0],
      [110, 40, 0.6, 0]
    ],
    phone: [12, 60, 12],
    rank: 2
  },
  nib: {
    pad: [
      [0, 30, 0.7, 0],
      [90, 60, 0.4, 0.3]
    ],
    phone: [12, 40, 20],
    rank: 2
  },
  stamp: { pad: [[0, 70, 0.4, 0.9]], phone: [30], rank: 3 },
  finish: {
    pad: [
      [0, 60, 0.5, 0.4],
      [120, 60, 0.5, 0.4],
      [240, 160, 0.7, 0.7]
    ],
    phone: [20, 40, 20, 40, 50],
    rank: 3
  }
}
/** What the game says, and what that feels like. */
const EVENTS = {
    undo: 'undo',
    nib: 'nib',
    tool: 'tool',
    warn: 'warn',
    hurt: 'warn',
    ask: 'warn',
    finish: 'finish',
    home: 'finish',
    beaten: 'finish'
  },
  PURR = 0.62, // seconds from one purr to the next
  REST = 0.32, // how much of the tiredness wears off in a second
  ENOUGH = [0.5, 0.5, 1, 1.2] // so tired, and nothing of this rank is felt any more

let on = true,
  game = null,
  later = [] // strokes that are still to come: { at, who, ms, weak, strong }
const hands = [0, 1].map(() => ({ tired: 0, rank: 0, k: 0, until: 0 })),
  was = [{}, {}],
  now = () => performance.now()

export function allow(yes) {
  on = yes !== false
  if (!on) later = []
}
/** What person k has in their hands: { pad } or { phone: true }, or null. */
function held(k) {
  const nav = globalThis.navigator,
    two = game?.session?.people > 1,
    grip = two ? game.hands?.at[k] : null,
    last = game?.input?.last
  if (two ? grip?.name === 'pad' : last === 'pad') {
    const all = [...(nav?.getGamepads?.() || [])]
    return { pad: two ? all[grip.i] : all.find((p) => p?.connected && p.mapping === 'standard') }
  }
  // a phone moves for everybody who holds it
  return nav?.vibrate &&
    (two ? grip?.name === 'touch' : last === 'touch' || game?.session?.little) &&
    nav.userActivation?.hasBeenActive !== false
    ? { phone: true }
    : null
}
function stroke(pad, ms, weak, strong) {
  const a = pad?.vibrationActuator
  if (a?.playEffect)
    a.playEffect('dual-rumble', { startDelay: 0, duration: ms, weakMagnitude: weak, strongMagnitude: strong })?.catch?.(() => {})
  else pad?.hapticActuators?.[0]?.pulse?.(Math.max(weak * 0.6, strong), ms)
}
export function feel(name, k = 1, who = 0) {
  const p = PATTERNS[name],
    h = hands[who] || hands[0],
    t = now()
  if (!on || !p || !(k > 0.02) || h.tired > ENOUGH[p.rank]) return false
  if (t < h.until && (p.rank < h.rank || (p.rank === h.rank && k < h.k * 1.4))) return false // it would cut off something that is just being felt
  const what = held(who)
  if (!what) return false
  const much = clamp(k) * (1 - 0.6 * clamp(h.tired))
  let long = 0,
    work = 0
  if (what.phone) {
    // it knows only on and off: less of it is shorter
    const ms = p.phone.map((v, i) => (i % 2 ? v : Math.max(5, Math.round(v * (0.4 + 0.6 * much)))))
    globalThis.navigator.vibrate(ms)
    long = ms.reduce((a, b) => a + b, 0)
    work = ms.reduce((a, b, i) => a + (i % 2 ? 0 : b), 0) / 260
  } else {
    if (!p.pad.length) return false
    later = later.filter((s) => s.who !== who)
    for (const [at, ms, weak, strong] of p.pad) {
      const s = { at: t + at, who, ms, weak: weak * much, strong: strong * much }
      at ? later.push(s) : stroke(what.pad, ms, s.weak, s.strong)
      long = Math.max(long, at + ms)
      work += (ms * Math.max(s.weak * 0.5, s.strong)) / 260
    }
  }
  h.rank = p.rank
  h.k = k
  h.until = t + long
  h.tired = Math.min(1.5, h.tired + work)
  return true
}
export function told(event, d, who = 0) {
  if (event === 'count') feel(d ? 'count' : 'go', 1, who)
  else if (EVENTS[event] && !(event === 'ask' && !d?.on) && !(event === 'tool' && d?.used)) feel(EVENTS[event], 1, who)
}
export function watch(g, dt) {
  game = g
  const t = now(),
    S = g.session
  for (const h of hands) h.tired = Math.max(0, h.tired - REST * dt)
  if (later.length) {
    for (const s of later) if (s.at <= t) stroke(held(s.who)?.pad, s.ms, s.weak, s.strong)
    later = later.filter((s) => s.at > t)
  }
  const drives = on && S && !g.paused && !S.flip && S.phase === 'race' && !/show|garage/.test(S.mode)
  ;(S?.seats || [S]).forEach((q, k) => {
    const w = was[k]
    if (!drives || q.done || w.q !== q) {
      // nothing to compare with yet
      Object.assign(w, { q: drives && !q.done ? q : null, gear: q?.car?.gear, jolt: q?.jolt || 0, gold: false, purr: 0, flew: false })
      if (q) q.thud = null
      return
    }
    const c = q.car,
      small = S.little ? 0.5 : 1,
      rise = q.jolt - w.jolt * Math.max(0, 1 - 7 * dt)
    if (q.thud != null) feel('step', q.thud * small, k)
    else if (rise > 0.12) feel(w.flew && c.grounded ? 'land' : 'crash', clamp(q.jolt) * small, k)
    q.thud = null
    if (!S.little) {
      if (q.goldIn && !w.gold) {
        feel('gold', 1, k)
        w.purr = PURR
      } else if (q.goldIn && (w.purr -= dt) <= 0) {
        w.purr = PURR
        feel('purr', 0.5 + 0.1 * Math.min(5, q.score.gold), k)
      } else if (c.gear !== w.gear && c.speed > 4) feel('shift', 1, k)
    }
    w.gold = !!q.goldIn
    w.gear = c.gear
    w.jolt = q.jolt
    w.flew = !c.grounded
  })
}
