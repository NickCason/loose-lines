// "The good bits": the film is laid out on the music, tells its story without a hole, and every camera sees the car.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as THREE from 'three'
import { drive, hooligan, open } from './headless.mjs'
import { Flip } from '../src/race/replay.js'
import { chapters, cutsBetween, pulse } from '../src/race/film/bars.js'
import { tell } from '../src/race/film/story.js'

const MUSIC = JSON.parse(fs.readFileSync(new URL('../public/audio/music.json', import.meta.url))),
  near = (a, b, e = 0.06) => Math.abs(a - b) < e

test('every piece of music has room for a film, and its hardest beat is the peak', () => {
  for (const [id, info] of [
    ...Object.entries(MUSIC),
    ['nothing', null],
    ['a piece without cuts', { bpm: 96, introBars: 2, loopLength: 40 }]
  ]) {
    const C = chapters(info),
      { bar, beat, strong } = pulse(info),
      hits = strong.map(([t, k]) => [t - C.from, k]),
      line = [0, C.drop, C.breath, ...C.run, C.peak, C.last, C.rise, C.card, C.end]
    assert.ok(C.end > 18 && C.end < 31.5, `${id}: ${C.end} s`)
    for (let i = 1; i < line.length; i++) assert.ok(line[i] > line[i - 1] + 0.15, `${id}: ${line.map((t) => t.toFixed(2))}`)
    assert.ok(C.drop > 2 && C.drop < 4.7, `${id} opens for ${C.drop} s`)
    if (info?.cuts?.some(([, k]) => k === 3)) {
      assert.ok(
        hits.some(([t, k]) => k > 1 && near(t, C.drop)),
        `${id}: off we go on a strong beat`
      )
      assert.ok(
        hits.some(([t, k]) => k === 3 && near(t, C.peak)),
        `${id}: the peak is on the hardest beat`
      )
    }
    // nothing is cut off the beat
    for (const t of [C.last, C.rise, C.card, C.end])
      assert.ok(near(((C.from + t) / beat) % 1, 0, 0.07) || near(((C.from + t) / beat) % 1, 1, 0.07), `${id}: ${t}`)
    const cuts = cutsBetween(C, C.drop, C.breath)
    assert.ok(cuts[0] === C.drop && cuts[cuts.length - 1] === C.breath && cuts.length > 3, `${id}: ${cuts}`)
    for (let i = 1; i < cuts.length; i++) assert.ok(cuts[i] - cuts[i - 1] > 0.44 && cuts[i] - cuts[i - 1] < bar * 2.1, `${id}: ${cuts}`)
  }
})

const S = await open('test', { mode: 'race' })
let cashed = 0
drive(S, 34, hooligan(S, { undo: [12] }), {
  each() {
    // somewhere on the road, a great chain is cashed in
    if (cashed || S.time < S.tape.t0 + 14 || S.phase !== 'race' || Math.abs(S.car.d) > S.car.roadW / 2) return
    cashed = S.time
    S._flood(9000)
  }
})
const F = (S.flip = new Flip(S))
F.playing = false
F.direct.work()

test('the story has no hole in it, and every blow falls on its beat', () => {
  for (const [aspect, info] of [
    [9 / 16, MUSIC.porto],
    [1, MUSIC.works],
    [16 / 9, null]
  ]) {
    const R = tell(F, info, aspect),
      kinds = R.shots.map((s) => s.kind)
    assert.equal(R.shots[0].a, 0)
    assert.equal(R.shots[R.shots.length - 1].b, R.secs)
    R.shots.forEach((s, i) => {
      if (i) assert.ok(near(s.a, R.shots[i - 1].b, 1e-6), `a hole at ${s.a}`)
      if (s.H >= s.a && s.H <= s.b) assert.ok(near(s.when(s.H), s.T, 0.02), `${s.kind}: ${s.when(s.H)} is not ${s.T}`)
      // time only goes forwards, and never at a crawl for no reason
      for (let f = s.a, was = -1e9; f < s.b; f += 0.05) {
        const t = s.when(f)
        assert.ok(t >= was - 1e-9 && Number.isFinite(t), `${s.kind} at ${f}`)
        was = t
      }
    })
    for (const k of ['open', 'go', 'breath', 'run', 'peak', 'last', 'rise', 'card']) assert.ok(kinds.includes(k), k)
    assert.ok(/again|flood/.test(kinds[kinds.indexOf('peak') + 1]), `${kinds}`)
    assert.ok(kinds.length > 11, `${kinds}`)
    assert.ok(near(R.shots.find((s) => s.kind === 'peak').a, R.chapters.peak, 1e-6))
    // the same drive, the same film
    const again = tell(F, info, aspect)
    assert.deepEqual(
      again.shots.map((s) => [s.kind, s.name, s.a, s.T]),
      R.shots.map((s) => [s.kind, s.name, s.a, s.T])
    )
  }
})
test('a chain that is cashed in paints the street, and the film stands where one sees it', () => {
  const m = F.marks.filter((q) => q.what === 'flood').find((q) => near(q.t, cashed - S.tape.t0, 0.05)),
    L = S.tape.soaks
  assert.ok(m, 'it is a moment')
  assert.ok(m.far > 40 && m.text === `${Math.round(m.far / 10) * 10} m of paint`, m.text)
  for (const [late, x, , z, white] of m.path) {
    assert.ok(white >= 0 && white <= 1)
    let there = false
    for (let i = L.first; i < L.n && !there; i++) {
      const j = i % L.cap
      there = near(L.t[j], cashed + late, 0.03) && near(L.v[j * 5], x, 0.1) && near(L.v[j * 5 + 1], z, 0.1)
    }
    assert.ok(there, `no colour came to ${x.toFixed()} ${z.toFixed()}`)
  }
  for (const aspect of [9 / 16, 16 / 9]) {
    const R = tell(F, MUSIC.porto, aspect),
      s = R.shots.find((q) => q.m?.what === 'flood' && q.kind !== 'run')
    assert.ok(s, 'it is in the film')
    assert.ok(s.when(s.a) <= s.m.t + 1e-6 && s.when(s.b) > s.m.t + 0.7, 'from white paper to paint')
    const seen = R.cameras._runs(s.put, (k) => s.when(s.a + (s.b - s.a) * k), s.m)
    assert.ok(seen > 0.45, `${s.name} sees ${seen.toFixed(2)} of it`)
  }
})
test('the same thing twice in a row is seen from two sides', () => {
  for (const aspect of [9 / 16, 16 / 9]) {
    const R = tell(F, MUSIC.porto, aspect),
      K = R.cameras,
      i = R.shots.findIndex((s) => s.kind === 'again')
    if (i < 0) continue
    const [a, b] = [R.shots[i - 1], R.shots[i]].map((s) => {
      const p = K._set(s.put, b0(s), 0.5).clone(),
        v = K.at(b0(s), {})
      return { dir: p.sub(new THREE.Vector3(v.x, v.y, v.z)), far: 1 / Math.tan(K.C.fov / 114.59) }
    })
    assert.ok(a.dir.angleTo(b.dir) > 0.4 || Math.abs(Math.log((a.far / a.dir.length()) * (b.dir.length() / b.far))) > 0.45, 'a hiccup')
  }
  function b0(s) {
    return Math.max(F.from, Math.min(F.to, s.m.t))
  }
})
test('whoever holds the camera sees the car, and stands on firm ground', () => {
  for (const aspect of [9 / 16, 16 / 9]) {
    const R = tell(F, MUSIC.sumi, aspect),
      K = R.cameras,
      C = new THREE.PerspectiveCamera(50, aspect, 0.2, 1400),
      p = new THREE.Vector3()
    let all = 0,
      seen = 0
    for (const s of R.shots) {
      if (/open|rise|card/.test(s.kind) || /wheel|nose/.test(s.name)) continue // (right beside a wheel one does not see the whole car)
      for (let k = 0.05; k < 1; k += 0.1) {
        const t = Math.max(F.from, Math.min(F.to, s.when(s.a + (s.b - s.a) * k))),
          c = K.at(t, {})
        C.up.set(0, 1, 0)
        s.put(C, t, k)
        C.aspect = aspect
        C.updateProjectionMatrix()
        C.updateMatrixWorld()
        for (const v of [...C.position.toArray(), ...C.quaternion.toArray(), C.fov]) assert.ok(Number.isFinite(v), `${s.kind} ${s.name}`)
        assert.ok(C.position.y > S.ground.land(C.position.x, C.position.z) - 0.05, `${s.kind} ${s.name} looks out of the ground`)
        p.set(c.x, c.y + 0.6, c.z).project(C)
        all++
        if (p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && K.clear(...C.position.toArray(), c.x, c.y + 0.9, c.z, t)) seen++
      }
    }
    assert.ok(seen > all * 0.85, `${seen} of ${all}`)
  }
})
