// The flip-book knows everything a run can bring: the tools of the pencil case, a blast, ramps, letters, impact frames, the paper plane. What the race showed is written down while it is driven, and has to be in the book again.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { drive, hooligan, open } from './headless.mjs'
import { Flip } from '../src/race/replay.js'

const LONG = !!process.env.LONG, // the whole of it takes a while
  SECS = LONG ? 46 : 22,
  uneven = (k) => 38 + ((k * 7919) % 71),
  /** second: what happens then */
  PLAN = [
    [1.5, 'ink'],
    [8.5, 'pencil'],
    [10, 'blast'],
    [11, 'ruler'],
    [13.5, 'eraser'],
    [15.5, 'tape'],
    [16.5, 'pencil'],
    [17.5, 'blast'],
    [18.5, 'plane']
  ].map(([t, what]) => [LONG ? t * 2 : t, what])

/** Everything in a scene that is written anew while the game runs, as far as it is shown: [which thing, which numbers, the numbers]. What stands still is left out, and so are tyre marks, smoke and splinters: test/replay.test.mjs has those. */
function picture(S) {
  const out = [],
    skip = new Set([S.marks.mesh, S.puffs.mesh, S.splint.mesh]),
    desk = S.tools.desk,
    scenes = { page: S.page.scene, hero: S.hero.scene, over: S.over }
  for (const k in desk.draw || {}) if (desk.draw[k].scene && desk.draw[k].on !== false) scenes[k] = desk.draw[k].scene
  for (const name in scenes) {
    let n = 0
    const walk = (o) => {
      n++
      if (!o.visible) return
      const g = o.geometry,
        what = `${name} ${n} ${o.name || o.renderOrder || ''}`
      if (o.isMesh && !skip.has(o)) {
        let many = Infinity
        if (g.isInstancedBufferGeometry) many = g.instanceCount
        else if (g.index && g.drawRange.count < Infinity) {
          many = 0
          for (let i = 0; i < g.drawRange.count; i++) many = Math.max(many, g.index.array[i] + 1)
        }
        for (const k in g.attributes) {
          const a = g.attributes[k],
            q = a.data || a
          if (q.usage !== THREE.DynamicDrawUsage) continue
          const wide = a.data ? a.data.stride : a.itemSize
          out.push([what, k, Array.from(q.array.subarray(0, Math.min(q.array.length, many * wide)))])
        }
      }
      for (const c of o.children) walk(c)
    }
    walk(scenes[name])
  }
  const U = S.page.u
  out.push([
    'uniforms',
    '',
    [
      ...(U.uImpact.value.y ? U.uImpact.value.toArray() : [0, 0, 0, 0]),
      U.uReveal.value.z,
      U.uSkySoak.value,
      ...S.hero.u.uCut.value.toArray(),
      S.hero.u.uGhost.value
    ]
  ])
  return out
}
const same = (a, b, why, near = 1e-6) => {
  assert.deepEqual(
    a.map((x) => [x[0], x[1], x[2].length]),
    b.map((x) => [x[0], x[1], x[2].length]),
    why
  )
  a.forEach(([what, k, v], i) => {
    const w = b[i][2]
    for (let j = 0; j < v.length; j++)
      if (!(Math.abs(v[j] - w[j]) <= near) && !Object.is(v[j], w[j])) assert.fail(`${why}: ${what} ${k} ${j} is ${v[j]}, not ${w[j]}`)
  })
}
/** The part of it that follows from the clock and the lists alone, not from where the camera was. */
const facts = (S) => ({
  t: S.time,
  undos: S.undos,
  tex: S.data.tex.slice(),
  words: [S.words.mesh.visible ? S.words.g.drawRange.count : 0, S.words.pos.array.slice(0, S.words.mesh.visible ? 900 : 0)],
  ramps: S.ramps.drawings.filter((d) => d.r).map((d) => [d.r.id, d.lines.instanceCount, d.p.array.slice(0, d.lines.instanceCount * 6)]),
  impact: S.page.u.uImpact.value.y,
  eye: S.cam.position.toArray(),
  people: S.crowd.list.map((p) => [p.st, p.t, p.x, p.y, p.z])
})

const S = await open(process.env.MAP || 'porto', { mode: 'race' }), // MAP=blackout: the same with another sheet
  seen = [],
  todo = PLAN.slice()
let k = 0
if (process.env.LAST) S.laps = 1 // LAST=1: the giant is awake from the beginning
drive(S, SECS, hooligan(S, { undo: [LONG ? 15 : 7] }), {
  fps: uneven,
  each: () => {
    const t = S.time - S.tape.t0
    if (S.phase !== 'race' || !S.tape.on) return
    if (todo.length && t > todo[0][0]) {
      const what = todo[0][1],
        c = S.car
      if (what === 'blast') {
        S.solids.blast(S.time, { x: c.x + Math.sin(c.yaw) * 14, z: c.z + Math.cos(c.yaw) * 14, r: 24, power: 30 })
        S.punch(0.8, c.x, c.y, c.z)
        todo.shift()
      } else {
        // a ruler wants a straight stretch: keep asking until there is one
        if (S.tools.held !== what) S.tools.give(c, what)
        if (S.tools.use(c)) todo.shift()
      }
      return // what has just been set off is not in the picture yet
    }
    if (++k % (LONG ? 23 : 13) === 0 && S.tick % 2 === 0) seen.push(facts(S))
  }
})

test('the run had everything in it', () => {
  const L = S.tools.log.filter((n) => n.what === 'use' && n.by === 0).map((n) => n.name)
  for (const [, what] of PLAN) if (what !== 'blast') assert.ok(L.includes(what), `${what} was used: ${L}`)
  assert.ok(S.ramps.list.length > 1 && S.words.log.length > 2 && S.punches.length > 0)
  assert.ok(seen.length > 40 && seen.some((f) => f.words[0]) && seen.some((f) => f.ramps.length))
})
test('the book shows what the race showed', () => {
  const F = (S.flip = new Flip(S)),
    T = S.tape,
    gone = S.solids.log.length
  F.playing = false
  F.camera = 'chase'
  // what an UNDO took back is not in the book, so of the moments before it only those that still happened count
  const undo = T.notes.find((n) => n.e === 'undo')?.t ?? 1e9,
    moved = new Map(S.movers.list.flatMap((m) => m.ids.map((i) => [i, m]))),
    kept = seen.filter((f) => f.undos === S.undos || f.t <= undo)
  let n = 0
  for (const f of kept.slice().reverse()) {
    if (f.t - T.t0 > F.to) continue
    F.t = f.t - T.t0
    F.show(16 / 9)
    const now = facts(S),
      at = (f.t - T.t0).toFixed(2)
    n++
    assert.equal(now.words[0], f.words[0], `letters at ${at}`)
    f.words[1].forEach((v, i) => assert.ok(Math.abs(v - now.words[1][i]) < 1e-3, `letter ${i} at ${at}: ${now.words[1][i]}, not ${v}`))
    assert.deepEqual(
      now.ramps.map((r) => r.slice(0, 2)),
      f.ramps.map((r) => r.slice(0, 2)),
      `ramps at ${at}`
    )
    f.ramps.forEach((r, i) => r[2].forEach((v, j) => assert.ok(Math.abs(v - now.ramps[i][2][j]) < 1e-3, `ramp ${i} at ${at}`)))
    assert.equal(now.impact, f.impact, `impact at ${at}`)
    f.people.forEach((p, i) => {
      if (p[0] !== 1)
        assert.ok(
          p.every((v, j) => Math.abs(v - now.people[i][j]) < 1e-3),
          `person ${i} at ${at}: ${now.people[i]}, not ${p}`
        )
    })
    for (let i = 24; i < f.tex.length; i += 24) {
      const m = moved.get(i / 24)
      if (m && !m.always && Math.hypot(m.pivot[0] - f.eye[0], m.pivot[2] - f.eye[2]) > (m.range || 260)) continue // what is far away stands still while one drives
      if (f.tex[i + 3] === 1 && f.tex[i + 8] > f.t) continue // the blast is on its way there: so far nothing shows
      assert.equal(now.tex[i + 3], f.tex[i + 3], `thing ${i / 24} (${S.solids.name(i / 24)}) at ${at}`)
      if (f.tex[i + 3] === 1) for (let j = 8; j < 16; j++) assert.equal(now.tex[i + j], f.tex[i + j], `how thing ${i / 24} broke, at ${at}`)
      if (f.tex[i + 3] === 2) {
        const d = Math.hypot(...[20, 21, 22].map((j) => now.tex[i + j] - f.tex[i + j]))
        assert.ok(
          d < (process.env.LAST ? 0.15 : 0.03),
          `thing ${i / 24} (${S.solids.name(i / 24)}) is ${d.toFixed(2)} m from where it was, at ${at}`
        )
      }
    }
  }
  assert.ok(n > 24 && gone > 9, `${n} moments, ${gone} things hit`)
  F.close()
  S.flip = null
})
test('jumping to a moment and playing up to it draw the same picture, tools and all', () => {
  const F = (S.flip = new Flip(S))
  F.playing = false
  let seed = 11
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    when = [
      ...PLAN.map(([t]) => t + 0.35),
      ...(LONG ? PLAN.map(([t]) => t + 1.6) : []),
      ...Array.from({ length: LONG ? 12 : 2 }, () => rnd() * F.to)
    ]
  when.forEach((t, k) => {
    t = Math.min(t, F.to)
    F.camera = F.cameras[k % F.cameras.length]
    F.t = rnd() * F.to
    F.show(1.6)
    F.t = t
    F.show(1.6)
    const a = picture(S)
    F.t = rnd() * F.to
    F.show(1.6)
    for (let s = Math.max(0, t - (LONG ? 1.5 + rnd() * 2 : 0.45)); s < t; s += 0.016) {
      F.t = s
      F.show(1.6)
    }
    F.t = t
    F.show(1.6)
    same(picture(S), a, `second ${t.toFixed(2)}, ${F.camera}`)
  })
  F.close()
  S.flip = null
})
test('a falling aerial neither paints the whole sheet nor spoils the score', () => {
  const T = S.tape,
    D = S.data.solids
  for (let i = 1; i < S.data.objects; i++)
    assert.ok(
      D[i * 16 + 2] >= 0 && D[i * 16 + 3] >= 0 && D[i * 16 + 12] >= 0,
      `${S.solids.name(i)}: ${D[i * 16 + 2]}, score ${D[i * 16 + 12]}`
    )
  assert.ok(T.soaks.n > 9)
  for (let i = 0; i < T.soaks.n; i++) {
    const r = T.soaks.v[i * 5 + 2]
    assert.ok(r > 0 && r <= 90, `a stamp of ${r} m`) // the widest is the flood of a great chain
  }
  for (const v of [S.score.pts, S.score.total, S.score.ink]) assert.ok(Number.isFinite(v), 'the score')
})
