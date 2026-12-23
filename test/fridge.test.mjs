// The fourth sheet: it stays out of sight until it has been earned, the road stays on the paper, and its shaders are whole.
import test from 'node:test'
import assert from 'node:assert/strict'
import { found, SECRET, SHEETS, sheetsFor } from '../src/maps/index.js'
import { Road } from '../src/core/road.js'
import { buildMap } from '../src/kit/world.js'
import map from '../src/maps/fridge.js'
import { LEAF } from '../src/maps/fridge/land.js'
import * as A from '../src/ink/glsl.js'
import * as B from '../src/ink/glsl2.js'

test('the fridge joins the list with the fifteenth nib, not before', () => {
  const five = [0, 1, 2, 3, 4],
    all = Object.fromEntries(SHEETS.map((id) => [id, five]))
  assert.equal(map.id, SECRET)
  assert.equal(map.secret, true)
  for (const set of [
    undefined,
    {},
    { nibs: {} },
    { nibs: { ...all, works: [0, 1, 2, 3] } },
    { nibs: { ...all, works: [0, 1, 2, 3, 3] } },
    { nibs: { fridge: five } }
  ]) {
    assert.equal(found(set), false)
    assert.deepEqual(sheetsFor(set), SHEETS)
  }
  assert.deepEqual(sheetsFor({ nibs: all }), [...SHEETS, SECRET])
})

test('the fridge: the whole road is on the paper, seen from above it is wider than high, and there are five nibs', () => {
  const road = new Road(map.road)
  for (let i = 0; i < road.n; i++) {
    const e = road.w[i] / 2 + 3
    assert.ok(
      road.x[i] - e > LEAF[0] && road.x[i] + e < LEAF[2] && road.z[i] - e > LEAF[1] && road.z[i] + e < LEAF[3],
      `off the paper at ${i} m`
    )
  }
  const [x0, z0, x1, z1] = road.box
  assert.ok(x1 - x0 > z1 - z0, 'or the picture at the end hangs sideways')
  const { data } = buildMap(map)
  assert.equal(data.nibs.length, 5)
})

/** What is left of a shader when the preprocessor has chosen one medium. */
function chosen(src, medium) {
  const out = [],
    open = [],
    yes = (e) =>
      new Function(
        `return !!(${e
          .replace(/\/\/.*/, '')
          .replace(/defined\s*\(\s*\w+\s*\)/g, '0')
          .replace(/\bMEDIUM\b/g, medium)})`
      )()
  for (const l of src.split('\n')) {
    const [, k, e] = l.match(/^\s*#\s*(if|ifdef|ifndef|elif|else|endif)\b(.*)$/) || [],
      top = open[open.length - 1]
    if (!k) {
      if (open.every((o) => o.on)) out.push(l)
    } else if (k === 'if') {
      const v = yes(e)
      open.push({ on: v, was: v })
    } else if (k === 'ifdef') open.push({ on: false, was: false })
    else if (k === 'ifndef') open.push({ on: true, was: true })
    else if (k === 'elif') {
      top.on = !top.was && yes(e)
      top.was ||= top.on
    } else if (k === 'else') {
      top.on = !top.was
      top.was = true
    } else open.pop()
  }
  assert.equal(open.length, 0, 'an #if is left open')
  return out.join('\n')
}
test('every shader has one main in each of the four media, and its brackets close', () => {
  let n = 0
  for (const [name, src] of Object.entries({ ...A, ...B }))
    if (/_(VS|FS)$/.test(name))
      for (const medium of [0, 1, 2, 3]) {
        const t = chosen(src, medium).replace(/\/\/.*/g, ''),
          many = (c) => t.split(c).length
        n++
        assert.equal((t.match(/\bvoid main\b/g) || []).length, 1, `${name}, medium ${medium}`)
        assert.equal(many('{'), many('}'), `${name}, medium ${medium}: { }`)
        assert.equal(many('('), many(')'), `${name}, medium ${medium}: ( )`)
      }
  assert.ok(n >= 40)
})
