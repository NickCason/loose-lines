// Tracing paper: the best lap is cut out of the tape, squeezed, kept, and driven again; every sixth of a lap says how you are doing.
import test from 'node:test'
import assert from 'node:assert/strict'
const kept = {}
globalThis.localStorage = {
  getItem: (k) => kept[k] ?? null,
  setItem: (k, v) => {
    kept[k] = String(v)
  }
}
const { drive, open } = await import('./headless.mjs'),
  { Lap } = await import('../src/race/ghost.js')
/** Five laps by the bot. skill: per lap. undo: seconds after GO. */
async function laps(skill, { undo = [], id = 'test' } = {}) {
  const S = await open(id, { mode: 'trace' }),
    out = { S, splits: [], laps: [], end: null },
    E = S.emit,
    u = undo.slice()
  S.emit = (e, d) => {
    if (e === 'split') out.splits.push({ ...d, lap: S.lap })
    if (e === 'lap') out.laps.push(d.time)
    if (e === 'finish') out.end = d
    if (e === 'undone') out.undone = S.time - S.tape.t0
    E(e, d)
  }
  drive(
    S,
    200,
    (dt) => {
      S.bots[0].skill = skill[S.lap - 1] ?? 0.8
      const o = { ...S.bots[0].step(dt) }
      if (u.length && S.time - S.tape.t0 > u[0]) {
        u.shift()
        o.undo = true
      }
      return o
    },
    { stop: () => S.done }
  )
  return out
}
const one = await laps([0.7, 0.7, 0.9, 0.8, 0.75])

test('five laps and the run is over; the best standing and the best flying lap are kept', () => {
  const { S, end } = one
  assert.equal(end.laps.length, 5)
  assert.equal(end.mode, 'trace')
  assert.ok(Math.abs(S.ghost.first.t - end.laps[0]) < 1e-3)
  assert.ok(Math.abs(S.ghost.flying.t - Math.min(...end.laps.slice(1))) < 1e-3)
  assert.ok(kept['loose-lines-trace-test'].length < 60000)
})
test('six splits a lap, from the first lap there is something to compare with; the sixth is the lap itself', () => {
  const { splits, end } = one
  assert.ok(!splits.some((s) => s.lap === 1 && s.k < 6), 'nothing to say in the first lap')
  for (let lap = 2; lap <= 4; lap++)
    assert.deepEqual(
      splits.filter((s) => (s.k < 6 ? s.lap === lap : s.lap === lap + 1)).map((s) => s.k),
      [1, 2, 3, 4, 5, 6]
    )
  const best = [end.laps[0], end.laps[1], Math.min(...end.laps.slice(1, 3))],
    six = splits.filter((s) => s.k === 6)
  six.slice(0, 3).forEach((s, i) => {
    assert.ok(Math.abs(s.d - (end.laps[i + 1] - best[i])) < 1e-3, `${s.d}`)
    assert.equal(s.best, s.d < 0)
  })
})
test('it comes back from the store, drives where you drove, and a redrawn sheet throws it away', async () => {
  const { S } = await laps([0.72, 0.76, 0.76, 0.76, 0.76]),
    a = one.S.ghost.flying,
    b = Lap.unpack(JSON.parse(JSON.stringify(a.pack())), S),
    p = {},
    q = {}
  for (let t = 0; t < a.t; t += 0.31) {
    a.at(t, p)
    b.at(t, q)
    assert.ok(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z) < 0.01)
  }
  assert.equal(b.s.length, 6)
  const o = a.pack()
  o.road++
  assert.equal(Lap.unpack(o, S), null)
  const G = S.ghost,
    T = S.tape,
    L = G.first,
    v = [{}]
  let worst = 0
  if (Math.abs(L.t - S.times[0]) < 1e-3)
    for (let t = 0.05; t < L.t - 0.05; t += 0.04) {
      L.at(t, p)
      T.view(G.laps[0].t0 - T.t0 + t, v, 1)
      worst = Math.max(worst, Math.hypot(p.x - v[0].x, p.y - v[0].y, p.z - v[0].z))
    }
  assert.ok(worst < 0.05, `${worst} m`)
})
test('an UNDO in the middle of a lap takes the lap back too', async () => {
  const { S, end, undone } = await laps([0.7, 0.7, 0.7, 0.7, 0.7], { undo: [26] })
  assert.ok(undone < 26)
  assert.equal(end.laps.length, 5)
  assert.ok(S.ghost.laps.every((l, i, a) => !i || l.t0 > a[i - 1].t0))
  const l = S.ghost.laps
  for (let i = 1; i < 5; i++) assert.ok(Math.abs(l[i].t0 - l[i - 1].t0 - end.laps[i - 1]) < 1e-3, 'laps follow each other without a gap')
})
