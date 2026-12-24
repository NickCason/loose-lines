import { clamp, wrapPi } from '../core/math.js'
import { GRADES } from './rivals/index.js'

/**
 * What was good about a run (with two people: about the run of the one who is watched, session.tape.who), read from the notes on the tape and from the lists that UNDO keeps. The flip-book pencils them along its strip, the film is cut from them, and the critic writes about them.
 *
 *   moments(session)      [{ t, what, text, w, ... }] in order. t: seconds since GO; text: a few words for a caption; w: how good, from 0 to 6
 *
 *   what        and what else it knows
 *   slide       len (seconds), peak (radians)
 *   gold        len: held in the gold without letting go
 *   jump        len, high (metres over the ground), far (metres)
 *   plane       len: flown as a paper plane; down: when the wheels touched the road again
 *   smash       len, n (pieces), size (how wide they were, added up), name (of the biggest), x y z
 *   person      x y z
 *   pass        place (the new one), who (number of the other car), near (metres between the two)
 *   tool        name (of the tool), who (it was used on, or -1), by (0 is the player)
 *   giant       x y z, where there was something to see
 *   flood       a chain cashed in, and its colour runs down the street. path: [[seconds after t, x, y, z, how white it was there, 0 to 1], ...]; r: how wide; far: metres of white paper that were painted
 *   figure lap nib undo finish
 */
export function moments(S) {
  const T = S.tape,
    from = T.first / T.rate,
    to = T.n / T.rate,
    out = [],
    /** t: by the clock of the session. */
    add = (t, what, text, w, o) => {
      if (t - T.t0 < from - 0.05) return
      out.push({ t: clamp(t - T.t0, from, to), what, text, w: Math.min(6, w), ...o })
    }
  if (!T || T.n < 1) return out
  said(T, add)
  ran(S, add)
  driven(T, add)
  broken(S, add)
  if (T.C > 1) passed(T, add)
  used(S, add)
  woken(S, add)
  return out.sort((a, b) => a.t - b.t)
}
const secs = (s) => s.toFixed(1) + ' s',
  /** What car i is called: the people first, then the pencils. */
  named = (S, i) => (i < (S.people ?? 1) ? S.seats?.[i].name || 'the other one' : GRADES[i - (S.people ?? 1)]?.name || 'somebody')

/** What the session said at the time. */
function said(T, add) {
  let hold = null
  const held = (t) => {
    if (hold && hold.len >= 1.2) add(hold.t, 'gold', secs(hold.len) + ' in the gold', 0.8 + hold.len * 0.75, { len: hold.len })
    hold = null
    return t
  }
  for (const { t, e, d, who = T.who } of T.notes) {
    if (who !== T.who) continue
    if (e === 'lap') add(t, 'lap', `lap ${d.lap}`, 1)
    else if (e === 'finish') add(t, 'finish', 'finish', 3)
    else if (e === 'undo') {
      held(t)
      add(t, 'undo', 'undo', 0)
    } else if (e === 'nib') add(t, 'nib', 'gold nib', 2)
    else if (e === 'pop' && d.kind === 'person') add(t, 'person', d.text.toLowerCase(), 1.5, { x: d.x, y: d.y, z: d.z })
    else if (e === 'gold') {
      // letting go for a moment does not end it: then it goes on counting from where it was
      if (d.on && hold && d.t < hold.len - 0.05) held(t)
      if (d.on) hold ||= { t, len: 0 }
      else if (hold) hold.len = d.t
    } else if (e === 'held' && hold) hold.len = Math.max(hold.len, d)
  }
  held()
}

/** The colour of a chain on its way down the street (Session._run). Where there was paint already there is nothing to see. */
function ran(S, add) {
  const T = S.tape
  for (const { t, e, d, who } of T.notes) {
    if (e !== 'flood' || who !== T.who) continue
    const path = [],
      q = {},
      dt = d.dt ?? 0.13
    let far = 0
    for (let i = 0; i < d.n; i++) {
      const at = d.r * (0.35 + 0.75 * i),
        p = d.s === null ? { x: d.x + Math.sin(d.yaw) * at, z: d.z + Math.cos(d.yaw) * at } : S.road.at(d.s + d.way * at, 0, q),
        white = AROUND.reduce((n, [x, z]) => n + !T.coloured(p.x + x * d.r, p.z + z * d.r, t - 0.01), 0) / AROUND.length
      path.push([i * dt, p.x, S.ground.at(p.x, p.z, (p.y ?? S.ground.land(p.x, p.z)) + 0.4, -1, _g).y, p.z, white])
      far += white * d.r * 0.75
    }
    if (far > 30)
      add(t, 'flood', `${Math.round(far / 10) * 10} m of paint`, 1 + 3.6 * clamp(far / 190), { len: d.n * dt + 0.6, path, r: d.r, far })
  }
}
const AROUND = [
    [0, 0],
    [0.5, 0],
    [-0.5, 0],
    [0, 0.5],
    [0, -0.5]
  ],
  _g = {}

/** Slides, circles and flights are in the notes about the car itself. */
function driven(T, add) {
  const at = (n) => T.t0 + n / T.rate
  let a = -1, // a slide began at this note
    last = 0,
    peak = 0,
    round = 0,
    yaw = 0,
    up = -1, // the wheels left the ground at this one
    high = 0
  // on paper wings, or coming down from them: that is no jump
  const flights = (T.S.tools?.log || []).filter((n) => n.name === 'plane' && n.what === 'use' && n.by === T.who),
    flown = (t) => flights.some((n) => t > n.t - 0.1 && t < (n.down ?? 1e9) + 0.1)
  for (let n = T.first; n <= T.n; n++) {
    const q = T.read(n)
    if (q.slide && q.grounded && q.speed > 8) {
      if (a < 0) {
        a = n
        peak = round = 0
      } else round += wrapPi(q.yaw - yaw)
      last = n
      peak = Math.max(peak, Math.abs(q.beta))
    }
    yaw = q.yaw
    if (a >= 0 && (n - last > 10 || n === T.n || q.cut)) {
      const s = (last - a) / T.rate
      if (Math.abs(round) > 6.1) add(at(last) - s / 2, 'figure', 'a full circle', 4, { len: s })
      if (s > 1.3 && peak > 0.3) add(at(a), 'slide', secs(s) + ' sideways', Math.min(4, s * 0.8 + peak), { len: s, peak })
      a = -1
    }
    if (!q.grounded && !flown(at(n))) {
      if (up < 0) {
        up = n
        high = 0
      }
      high = Math.max(high, q.up)
    } else if (up >= 0) {
      const s = (n - up) / T.rate
      if (s > 0.38 && !q.cut && !flown(at(n))) {
        const [x0, , z0] = T.spot(up, T.who, _p),
          [x1, , z1] = T.spot(n, T.who, _q)
        add(at(up), 'jump', secs(s) + ' in the air', 1 + s * 2.4, { len: s, high, far: Math.hypot(x1 - x0, z1 - z0) })
      }
      up = -1
    }
  }
}

/** Hits by the player close together are one crash. */
function broken(S, add) {
  const sol = S.solids,
    D = S.data.solids
  const me = S.tape.who,
    { punches } = S.seats?.[me] ?? S
  let k = null
  const done = () => {
    if (k && (k.size > 3.2 || k.n > 5)) {
      const hard = punches.reduce((m, p) => (p.t > k.t - 0.1 && p.t < k.last + 0.3 ? Math.max(m, p.k) : m), 0)
      add(k.t, 'smash', k.size > 9 ? 'right through it' : 'smash', 1 + k.size * 0.22 + hard * 1.5, {
        len: k.last - k.t,
        n: k.n,
        size: k.size,
        name: k.name,
        hard,
        x: k.x,
        y: k.y,
        z: k.z
      })
    }
    k = null
  }
  for (const { t, i, by } of sol.log) {
    if (by !== me) continue
    const o = i * 16,
      size = Math.max(0, D[o + 2], D[o + 3]) * 2,
      name = sol.name(i)
    if (name === 'nib') continue
    if (k && t - k.last > 0.9) done()
    k ||= { t, last: t, size: 0, n: 0, best: -1, named: -1, name: '', x: 0, y: 0, z: 0 }
    k.last = Math.max(k.last, t)
    k.size += size
    k.n++
    if (size > k.best) {
      k.best = size
      k.x = D[o]
      k.y = D[o + 14]
      k.z = D[o + 1]
    }
    if (name && size > k.named) {
      k.named = size
      k.name = name
    }
  }
  done()
}

/** A place gained, and kept for a second. */
function passed(T, add) {
  let p = T.read(T.first).place,
    since = 0
  for (let n = T.first; n <= T.n; n++) {
    const { place } = T.read(n)
    if (place === p) {
      since = 0
      continue
    }
    if (++since < T.rate) continue
    if (place < p && place) {
      // whose place was it? The one who was nearest just then
      let near = 1e9,
        i = 0
      for (let m = Math.max(T.first, n - T.rate - 24); m <= Math.min(T.n, n - T.rate + 12); m += 3)
        for (let j = 0; j < T.C; j++) {
          if (j === T.who) continue
          const a = T.spot(m, T.who, _p),
            b = T.spot(m, j, _q),
            d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
          if (d < near) {
            near = d
            i = j
          }
        }
      const text = ['', 'into the lead', 'up to second', 'up to third', 'up to fourth', 'up to fifth'][place] || 'past one'
      add(T.t0 + (n - T.rate) / T.rate, 'pass', text, 2.3 + 1.6 * clamp((9 - near) / 6), { place, who: i, near })
    }
    p = place
    since = 0
  }
}

/** The pencil case (tools.js): what the player did with it, and what was done to the player. */
function used(S, add) {
  const me = S.tape.who,
    who = (i) => named(S, i)
  for (const n of S.tools?.log || []) {
    const mine = n.by === me
    if (n.what === 'slip') {
      if (mine && n.to >= 0 && n.to !== me) add(n.t, 'tool', who(n.to) + ' in the ink', 2.6, { name: 'ink', who: n.to, by: me })
      else if (n.to === me)
        add(n.t, 'tool', mine ? 'into your own ink' : who(n.by) + ' left ink there', 2, { name: 'ink', who: me, by: n.by })
    }
    if (n.what !== 'use') continue
    const say = (t, text, w) => add(t, 'tool', text, w, { name: n.name, who: n.to ?? -1, by: n.by })
    if (n.name === 'eraser' && n.hit) {
      if (mine) say(n.hit, who(n.to) + ' rubbed out', 3.2)
      else if (n.to === me) say(n.hit, `rubbed out by ${who(n.by)}`, 2.4)
    }
    if (!mine) continue
    if (n.name === 'eraser' && n.gate) say(n.comes, 'a gate in the wall', 2.4)
    if (n.name === 'pencil') say(n.t, 'a ramp, drawn', 2)
    if (n.name === 'ruler') say(n.t, 'one straight line', 2.6)
    if (n.name === 'plane') {
      const len = (n.open ?? n.down ?? S.time) - n.t
      if (len > 0.8) add(n.t, 'plane', secs(len) + ' as a paper plane', 3.6 + len * 0.2, { len, down: (n.down ?? S.time) - S.tape.t0 })
    }
    if (n.name === 'tape' && n.off && !n.torn && n.to >= 0) say(n.off, 'slung past ' + who(n.to), 2.6)
  }
}

/** The giant of the last lap: when it wakes, and whatever it does near the player. */
function woken(S, add) {
  const T = S.tape,
    up = T.notes.find((n) => n.e === 'finale')
  if (!up) return
  add(up.t, 'giant', (up.d?.wakes || 'something wakes').toLowerCase(), 2)
  const L = []
  for (const { t, m } of S.movers.log) {
    if (m.trigger?.lap !== 'last' || m.at < 0) continue
    for (const d of m.then || []) {
      const at = t + d.after,
        n = Math.round((at - T.t0) * T.rate)
      if (!(d.stomp || d.blast || d.punch || d.shout) || n < T.first || n > T.n) continue
      const p = T.spot(n, T.who, _p),
        far = Math.hypot(d.x - p[0], d.z - p[2])
      if (far < 90) L.push({ at, w: 3 + 3 * clamp(1.2 - far / 75) * (d.blast || d.stomp ? 1 : 0.6), x: d.x, y: d.y ?? p[1], z: d.z })
    }
  }
  L.sort((a, b) => b.w - a.w)
  for (const { at, w, x, y, z } of L.slice(0, 3)) add(at, 'giant', up.d?.name || 'the giant', w, { x, y, z })
}
const _p = [0, 0, 0],
  _q = [0, 0, 0]
