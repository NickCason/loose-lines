// The printing of Issue No. 1 (src/ink/dots.js): short shaders, because a weak card needs seconds to translate long ones and then gives up; and every place belongs to the panel it lies in.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import * as DOTS from '../src/ink/dots.js'
import issue from '../src/maps/issue.js'

const T = issue.theme,
  V3 = (c) => new THREE.Color(c)

test('the comic: whoever prints, prints once', () => {
  const calls = (s, f) => (s.match(new RegExp(`\\b${f}\\(`, 'g')) || []).length
  for (const k of ['fill', 'ground', 'road', 'sky'])
    assert.equal(calls(DOTS[k], 'print'), 1, `${k}: every call is a copy of 400 instructions`)
  for (const f of ['dots', 'feather']) assert.equal(calls(DOTS.hatch, f), 2, `${f}: once to say what it is, once to use it`)
})
test('the comic: the picture that says which panel a place belongs to is right up to the frames', () => {
  const u = DOTS.uniforms(T, V3, THREE),
    { data, width: N } = u.uWhere.value.image,
    { x, y, z, w } = u.uWhereAt.value,
    at = (px, pz) => {
      const c = (v) => Math.min(N - 1, Math.max(0, Math.floor(v * N)))
      return data[c((pz - y) * w) * N + c((px - x) * z)]
    }
  assert.ok(T.panels.length > 5)
  T.panels.forEach(({ box: [x0, z0, x1, z1] }, k) => {
    for (let i = 0; i <= 40; i++) {
      const f = 0.05 + (i / 40) * 0.99,
        px = x0 + 0.05 + (x1 - x0 - 0.1) * Math.min(1, f),
        pz = z0 + 0.05 + (z1 - z0 - 0.1) * Math.min(1, f)
      for (const [a, b] of [
        [px, z0 + 0.05],
        [px, z1 - 0.05],
        [x0 + 0.05, pz],
        [x1 - 0.05, pz]
      ])
        assert.equal(at(a, b), k, `panel ${k} at ${a.toFixed(1)} ${b.toFixed(1)}`)
    }
  })
  DOTS.dispose(u)
})
