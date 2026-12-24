import { FLEET, inksOf, paintOf } from '../car/fleet.js'
import { clamp, wrapPi } from '../core/math.js'
import { Pen, Reader, unpackTrack } from '../core/pack.js'
import { MODS } from '../maps/list.js'
import { crayons } from './crayons.js'
import { curve, Lap } from './ghost.js'

/**
 * "Here is my lap. Beat it.": a lap by post. All of it goes into an address, after the #, where no server ever sees it: about 450 signs for a lap of 45 seconds, 900 for a minute and a half.
 *
 *   card(S, set)              the best lap that is kept of this sheet (ghost.js), ready to be sent, or null. set: the settings of the player, of which only the name and the paints matter
 *   write(card)               → the text that goes after #line=
 *   read(text)                → the card, or null for anything that is not one
 *   sixths(card, road, start) → does it go round that road? Then when it was past each sixth of it, or else null
 *   lap(card, S)              → the lap itself, for tracing paper: game.open(card.id, 'trace', { mood: card.mood, guest: (S) => lap(card, S) })
 *
 * A card: { who, id, mood, car, paint, stripes, t, flying, air, x, z, yaw, up }
 *   who       up to twelve letters, or ''
 *   id        a sheet by its name, or the recipe of a drawn one (src/maps/drawn.js). mood: the weather it was driven in, or ''
 *   car       an entry of FLEET. paint: one of its inks
 *   t         seconds. flying: it began at full speed, not from standing
 *   x z yaw   where the car was and which way it pointed, at moments that lie equally far apart, from the start line to the start line (metres, radians)
 *   up        how high above the ground
 *   air       when it was a paper plane: [[from, until it unfolded], ...]
 *
 * It comes from a stranger, so nothing in it is believed: every number has a limit, names of sheets, cars and paints are looked up in our own lists, a name is letters and nothing else, and a line that does not go round the road is no lap.
 *
 * How it gets so small: six moments a second are enough for a car that weighs a ton, and everything else about it, the way its front wheels point, how it leans, how high the road is, follows from them. Each moment is told as how far off a guess it was, and the guess is that the car goes on turning and gathering speed as it did. What is left are small numbers, mostly 0, 1 and 2, in either direction, and the Pen (src/core/pack.js) spends little on those.
 */
const EDITION = 0, // whoever changes anything about how a card is written gives it another number, and goes on reading the old ones
  LONGEST = 4000, // signs. No honest card comes near it
  RATE = 6, // moments a second
  MOST = 1000, // and no more than this many, however long the lap was
  SHORT = 5, // seconds. Quicker than that nobody goes round anything, and slower than this is no lap to be proud of
  LONG = 600,
  // steps, all of them small enough not to be seen behind a car that is five metres long
  GRID = 0.05, // metres: where the car was is reckoned in these
  ALONG = 4, // so many of them make a step along the way,
  ACROSS = 3, // and across it, where one looks more closely
  NOSE = 0.04, // radians
  LIFT = 0.25, // metres of height above the ground
  AIR = 20, // a flight is told in twentieths of a second
  FAR = 32768,
  LOST = 8000, // a guess that is this many steps off was no guess: the card is damaged
  LEAP = 100 // metres a second. Nobody drives like that: here somebody was lifted back onto the road

// ---- names
/** The longest name there is. */
export const LETTERS = 12
/** A name is typed by anybody and read by somebody else. So it is made of letters, and of what stands between two names. No dots, no digits: it might be an address. Nothing invisible, and no towers of accents. */
export const plain = (name) =>
  [
    ...String(name ?? '')
      .normalize('NFC')
      .replace(/[ᅟᅠㅤﾠ]|[^\p{L}\p{M} '’-]/gu, '')
      .replace(/(\p{M}{2})\p{M}+/gu, '$1')
      .replace(/^[\p{M} '’-]+|\s+(?=\s)/gu, '')
  ]
    .slice(0, LETTERS)
    .join('')
    .trim()

// ---- what is on a card
/** Not everything that has a name is a sheet to be driven on. */
const INDOORS = new Set(['gallery', 'studio'])
const known = (id) => Object.hasOwn(MODS, id) && !INDOORS.has(id)
const steps = (t) => clamp(Math.round(t * RATE), 12, MOST)

export function card(S, set) {
  const G = S.ghost,
    best = [G?.first, G?.flying].filter(Boolean).sort((a, b) => a.t - b.t)[0]
  if (!best || best.t < SHORT || best.t > LONG) return null
  const car = FLEET.find((c) => c.id === best.car) || S.hero.car,
    paint = paintOf(car, set),
    t = Math.round(best.t * 1000) / 1000, // as it will be read
    n = steps(t),
    p = {},
    o = {},
    c = {
      who: plain(set.name),
      id: S.map.id,
      mood: S.map.mood?.id ?? '',
      car,
      paint,
      stripes: paint.stripes,
      t,
      flying: best === G.flying,
      air: best.air || [],
      x: [],
      z: [],
      yaw: [],
      up: []
    }
  let hint = -1
  for (let i = 0; i <= n; i++) {
    best.at((i / n) * t, p)
    S.ground.at(p.x, p.z, p.y + 0.4, hint, o)
    hint = o.i
    c.x.push(p.x)
    c.z.push(p.z)
    c.yaw.push(p.yaw)
    c.up.push(Math.max(0, p.y - o.flat))
  }
  return c
}
export function write(c) {
  const T = new Pen()
  tell(T, c)
  return T.done()
}
export function read(text) {
  try {
    const T = new Reader(
        String(text)
          .slice(0, LONGEST)
          .match(/^[\w-]*/)[0]
      ), // a full stop or a bracket after it belongs to the sentence it was sent in
      c = tell(T, null)
    return c && T.whole() ? c : null
  } catch {
    return null
  }
}
/** Tells a card, once for the one who writes (T is a Pen) and for the one who reads (T is a Reader, and there is no c yet): whatever T is asked to say, it answers with what is written there. null: this can not be a card. */
function tell(T, c) {
  if (T.many(EDITION, 'ed') !== EDITION) return null
  const drawn = T.yes(c && !known(c.id), 'drawn'),
    id = drawn ? T.signs(c?.id) : T.text(c?.id),
    mood = T.text(c?.mood),
    who = plain(T.text(c?.who)),
    model = T.text(c?.car.id),
    ink = T.text(c ? (c.paint?.id ?? '') : undefined),
    stripes = T.yes(c?.stripes, 'stripes'),
    flying = T.yes(c?.flying, 'flying'),
    t = T.number(c && Math.round(c.t * 1000), 20) / 1000
  if (drawn ? !unpackTrack(id) : !known(id)) return null
  if (!/^[a-z]{0,12}$/.test(mood) || t < SHORT || t > LONG) return null
  const car = FLEET.find((q) => q.id === model) || FLEET[0],
    paint = inksOf(car).find((q) => q.id === ink) || inksOf(car)[0] || null,
    air = [],
    way = moments(T, steps(t), t, c),
    flights = T.many(c?.air.length, 'flights')
  if (flights > 20) return null
  for (let i = 0; i < flights; i++) {
    const [a, b] = c ? c.air[i] : [],
      from = T.many(c ? clamp(Math.round(a * AIR), 0, LONG * AIR) : undefined, 'from'),
      long = T.many(c ? clamp(Math.round((b - a) * AIR), 0, LONG * AIR) : undefined, 'long')
    air.push([from / AIR, (from + long) / AIR])
  }
  if (!seal(T)) return null
  return { who, id, mood, car, paint, stripes, t, flying, air, ...way }
}
/** The six bits of a Reader let one damaged card in sixty-four pass. Twelve more, and it is one in a quarter of a million. */
const seal = (T) => {
  const s = T.sum % 4093
  return T.number(s, 12) === s
}
/**
 * The line itself. Both sides make the same guess about every moment, so both must reckon alike to the last bit. That is why everything here is whole numbers, and + - * / and roots, which every browser rounds the same way. Sines are not.
 */
function moments(T, n, t, c) {
  const small = (v, most = LOST) => {
      if (!(Math.abs(v) < most)) throw new Error('lost the way')
      return v
    },
    most = ((LEAP * t) / n / GRID) ** 2,
    first = (v) => T.number(c && clamp(Math.round(v / GRID) + FAR, 0, 2 * FAR - 1), 16) - FAR,
    X = [first(c?.x[0])],
    Z = [first(c?.z[0])],
    yaw = [],
    up = []
  let vx = 0, // how far it came in the last step, and in the one before that
    vz = 0,
    wx = 0,
    wz = 0,
    a = 0,
    b = 0
  for (let i = 1; i <= n; i++) {
    const [gx, gz] = guess(vx, vz, wx, wz),
      far = Math.sqrt(gx * gx + gz * gz),
      ux = far > 5 ? gx / far : 1, // which way is ahead
      uz = far > 5 ? gz / far : 0,
      ex = c && c.x[i] / GRID - X[i - 1] - gx,
      ez = c && c.z[i] / GRID - Z[i - 1] - gz
    a = small(T.near(c ? Math.round((ex * ux + ez * uz) / ALONG) : undefined, 'a', a))
    b = small(T.near(c ? Math.round((ez * ux - ex * uz) / ACROSS) : undefined, 'b', b))
    X.push(small(Math.round(X[i - 1] + gx + a * ALONG * ux - b * ACROSS * uz), FAR))
    Z.push(small(Math.round(Z[i - 1] + gz + a * ALONG * uz + b * ACROSS * ux), FAR))
    wx = vx
    wz = vz
    vx = X[i] - X[i - 1]
    vz = Z[i] - Z[i - 1]
    if (vx * vx + vz * vz > most) vx = vz = 0 // it was put back onto the road, and stands
  }
  // how far it slides: the way it points, next to the way it goes
  let last = 0,
    slide = 0
  for (let i = 0; i <= n; i++) {
    const j = Math.max(0, i - 1),
      k = Math.min(n, i + 1),
      goes = Math.atan2(X[k] - X[j], Z[k] - Z[j])
    last = small(T.near(c ? Math.round(wrapPi(c.yaw[i] - goes) / NOSE) - slide : undefined, 'd', last))
    slide += last
    yaw.push(wrapPi(goes + slide * NOSE))
  }
  last = 0
  let high = 0
  for (let i = 0; i <= n; i++) {
    last = small(T.near(c ? Math.round(c.up[i] / LIFT) - high : undefined, 'u', last))
    high += last
    up.push(clamp(high * LIFT, 0, 200))
  }
  return { x: X.map((v) => v * GRID), z: Z.map((v) => v * GRID), yaw, up }
}
/** The next step, if it goes on turning as it did, and halfway on gathering speed. */
function guess(vx, vz, wx, wz) {
  const was = wx * wx + wz * wz,
    is = vx * vx + vz * vz
  if (was < 100 || is < 100) return [vx, vz] // hardly moving: there is nothing in the way it turned
  const c = (vx * wx + vz * wz) / was,
    s = (vz * wx - vx * wz) / was,
    r = (1 + (Math.sqrt(is / was) - 1) * 0.6) / Math.sqrt(c * c + s * s)
  return [(vx * c - vz * s) * r, (vz * c + vx * s) * r]
}

// ---- and a lap again
/** Where the car of a card is, t seconds into the lap: at(t, out) writes x z yaw up, a (the last moment before that) and u (how far it is to the next). */
export function way({ t: T, x, z, yaw, up }) {
  const n = x.length - 1,
    most = (LEAP * T) / n,
    leap = x.map((v, i) => i < n && Math.hypot(x[i + 1] - v, z[i + 1] - z[i]) > most), // between this moment and the next it was put back
    turn = [yaw[0]]
  for (let i = 1; i <= n; i++) turn.push(turn[i - 1] + wrapPi(yaw[i] - yaw[i - 1]))
  /** A curve through the four moments round this place. Where there is none before or after, it goes straight on. */
  const on = (v, i, u) => {
    const b = v[i],
      c = v[i + 1],
      a = i > 0 && !leap[i - 1] ? v[i - 1] : 2 * b - c,
      d = i + 2 <= n && !leap[i + 1] ? v[i + 2] : 2 * c - b
    return curve(a, b, c, d, u)
  }
  return (t, o = {}) => {
    const f = clamp((t / T) * n, 0, n),
      i = Math.min(n - 1, Math.floor(f)),
      u = leap[i] ? (f - i < 0.5 ? 0 : 1) : f - i
    o.a = i
    o.u = u
    o.x = on(x, i, u)
    o.z = on(z, i, u)
    o.yaw = on(turn, i, u)
    o.up = Math.max(0, up[i] + (up[i + 1] - up[i]) * u)
    return o
  }
}
const HZ = 30,
  round = (d, L) => ((((d + L / 2) % L) + L) % L) - L / 2
/** Follows a card round a road. Returns the six times at which another sixth of it was behind the car, with .done: how far it had come at every thirtieth of a second. Or null, if this does not lead once round this road: then it is not a lap of this sheet, or the sheet has been drawn anew. */
export function sixths(c, road, start = 0) {
  const at = way(c),
    L = road.length,
    p = {},
    q = {},
    N = Math.floor(c.t * HZ) + 1,
    done = new Float32Array(N),
    out = []
  let far = 0,
    was = 0
  for (let i = 0; i < N; i++) {
    at(i / HZ, p)
    road.nearest(p.x, p.z, i ? q.i : -1, q)
    if (!i) {
      far = round(q.s - start, L)
      if (far < -60 || far > 15 || q.dist > 40) return null
    } else if (q.dist - q.w / 2 < 15) {
      const d = round(q.s - was, L)
      if (Math.abs(d) < L * 0.3) far += d
      else {
        const at = (((q.s - start) % L) + L) % L
        far = at + L * Math.floor((far - at) / L)
      } // too much for a shortcut: it has to go round again
    } // far from the road, the nearest piece of it says nothing (as in session.js)
    if (!i || q.dist - q.w / 2 < 15) was = q.s
    done[i] = Math.max(far, i ? done[i - 1] : -60)
    for (let k; i && out.length < 5 && done[i] >= (k = ((out.length + 1) * L) / 6); ) {
      const step = done[i] - done[i - 1]
      out.push((i - (step > 0 ? (done[i] - k) / step : 0)) / HZ)
    }
  }
  if (out.length < 5 || Math.abs(done[N - 1] - L) > L * 0.1) return null
  out.push(c.t)
  out.done = done
  return out
}
/** Half a wheelbase, half a track. */
const Z = 1.32,
  X = 0.85,
  _o = {}
/** The lap of a card, on this sheet, for the tracing paper (ghost.js). */
export function lap(c, S) {
  const s = sixths(c, S.road, S.start)
  if (!s) return null
  const at = way(c),
    G = S.ground,
    n = s.done.length,
    // how high it was at each moment that is on the card, above the piece of road or land that it came along
    p = {},
    y = [],
    follow = { i: -1, y: S.road.at(S.start).y }
  for (let i = 0; i < c.x.length; i++) {
    G.at(c.x[i], c.z[i], follow.y + 0.6, follow.i, _o)
    follow.i = _o.i
    follow.y = _o.flat + c.up[i]
    y.push(follow.y)
  }
  let hint = -1,
    high = y[0]
  const height = (dz, dx, sin, cos) => G.at(p.x + sin * dz + cos * dx, p.z + cos * dz - sin * dx, high + 0.6, hint, _o, true).flat,
    rows = []
  for (let i = 0; i < n; i++) {
    const t = i / HZ
    at(t, p)
    const up = c.up[p.a] > 0 || c.up[p.a + 1] > 0,
      fly = y[p.a] + (y[p.a + 1] - y[p.a]) * p.u
    G.at(p.x, p.z, (up ? fly : high) + 0.6, hint, _o)
    hint = _o.i
    high = up ? Math.max(_o.flat, fly) : _o.flat
    rows.push({ x: p.x, z: p.z, yaw: p.yaw, y: high, up })
  }
  // the attitude: what is under the wheels, and how the body leans when it is thrown about
  const go = (i, k) => {
    const a = rows[Math.max(0, i - k)],
      b = rows[Math.min(n - 1, i + k)],
      dt = (Math.min(n - 1, i + k) - Math.max(0, i - k)) / HZ,
      vx = (b.x - a.x) / dt,
      vz = (b.z - a.z) / dt
    return { v: Math.hypot(vx, vz), dir: Math.atan2(vx, vz), rise: (b.y - a.y) / dt, turn: wrapPi(b.yaw - a.yaw) / dt }
  }
  return Lap.write(
    S.data,
    n,
    (i) => {
      const r = rows[i],
        g = go(i, 3),
        b = go(Math.max(0, i - 4), 3),
        e = go(Math.min(n - 1, i + 4), 3),
        dt = (Math.min(n - 1, i + 4) - Math.max(0, i - 4)) / HZ,
        moves = g.v > 3 && g.v < LEAP,
        slide = moves ? wrapPi(r.yaw - g.dir) : 0,
        side = moves ? clamp((g.v * wrapPi(e.dir - b.dir)) / dt, -14, 14) : 0,
        push = moves ? clamp((e.v - b.v) / dt, -14, 14) : 0,
        sin = Math.sin(r.yaw),
        cos = Math.cos(r.yaw)
      p.x = r.x
      p.z = r.z
      high = r.y
      hint = -1
      G.at(p.x, p.z, high + 0.6, hint, _o)
      hint = _o.i
      r.pitch = r.up
        ? clamp(-0.85 * Math.atan2(g.rise, g.v + 1) - 0.04, -0.6, 0.5)
        : Math.atan((height(-Z, 0, sin, cos) - height(Z, 0, sin, cos)) / (2 * Z)) - push * NOD
      r.roll = r.up ? 0 : Math.atan((height(0, X, sin, cos) - height(0, -X, sin, cos)) / (2 * X)) + side * LEAN
      r.wheelA = clamp(-0.7 * slide + 1.87 * (moves ? clamp((g.turn * 1.36) / g.v, -1.2, 1.2) : 0), -0.65, 0.65)
      return r
    },
    {
      t: c.t,
      off: 0,
      rate: HZ,
      s: [...s],
      done: s.done,
      air: c.air,
      who: c.who,
      flying: c.flying,
      car: c.car,
      paint: c.paint,
      colour: c.paint && crayons([c.paint], S.page.theme)[0]
    }
  )
}
const NOD = 0.001, // radians for every metre a second squared
  LEAN = 0.0018
