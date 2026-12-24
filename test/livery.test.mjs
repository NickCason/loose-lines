// What is drawn on the car: strokes that survive being packed, thinned out and mirrored. node --test test/
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { FLEET, inksOf } from '../src/car/fleet.js'
import { INKS, layOut, measure, MOST, pack, PENS, pieces, stroke, thin, unpack, viewOf } from '../src/car/livery.js'
import { READY } from '../src/car/readymade.js'
import { Surface } from '../src/car/surface.js'

/** A loaf of bread for a car: 4.4 m long, round on top. */
const loaf = () => {
    const geometry = new THREE.CapsuleGeometry(0.6, 3.2, 12, 40).rotateX(Math.PI / 2).toNonIndexed(),
      matrix = new THREE.Matrix4().makeScale(1.5, 0.9, 1).setPosition(0, 0.6, 0)
    return [{ geometry, matrix, paint: true }]
  },
  circle = (pen = 0, both = 0) => {
    const s = stroke(pen, 2, both)
    for (let i = 0; i <= 300; i++) {
      const a = (i / 300) * 6.2832
      s.q.push(0.9, 0.6 + 0.2 * Math.sin(a), 0.2 * Math.cos(a), 1, 0, 0, 0.017)
    }
    return s
  }

test('packed and unpacked, a drawing is the same to the millimetre, and small', () => {
  const all = [thin(circle(0, 1)), thin(circle(4, 2))],
    word = pack(all),
    back = unpack(word)
  assert.ok(word.length < 1200, `${word.length} letters`)
  assert.match(word, /^[\x20-\x7e]+$/)
  assert.equal(back.length, 2)
  back.forEach((s, i) => {
    assert.deepEqual([s.pen, s.ink, s.both, s.q.length], [all[i].pen, all[i].ink, all[i].both, all[i].q.length])
    s.q.forEach((v, k) => assert.ok(Math.abs(v - all[i].q[k]) < (k % 7 < 3 ? 0.00051 : k % 7 < 6 ? 0.02 : 0.0002)))
  })
  assert.equal(pack(back), pack(unpack(pack(back))))
})

test('half a word, somebody else’s word, or none at all is no reason to fall over', () => {
  const word = pack([thin(circle()), thin(circle())])
  assert.equal(unpack(word.slice(0, Math.floor(word.length / 8) * 4 + 1)).length <= 2, true)
  for (const w of [null, undefined, '', '1', '1%%%', '7abc', 'hello', '1' + btoa('\xff\xff\xff\xff\xff\xff')])
    assert.ok(Array.isArray(unpack(w)))
  assert.ok(unpack(pack(Array.from({ length: MOST + 50 }, () => thin(circle())))).length <= MOST)
})

test('thinned out, a line keeps its shape', () => {
  const s = circle(),
    t = thin(s)
  assert.ok(t.q.length < s.q.length / 4)
  for (let i = 0; i < s.q.length; i += 7) {
    let near = 1e9
    for (let j = 0; j + 7 < t.q.length; j += 7) {
      const [ay, az, by, bz] = [t.q[j + 1], t.q[j + 2], t.q[j + 8], t.q[j + 9]],
        l = (by - ay) ** 2 + (bz - az) ** 2,
        k = Math.max(0, Math.min(1, ((s.q[i + 1] - ay) * (by - ay) + (s.q[i + 2] - az) * (bz - az)) / l))
      near = Math.min(near, Math.hypot(ay + (by - ay) * k - s.q[i + 1], az + (bz - az) * k - s.q[i + 2]))
    }
    assert.ok(near < 0.00085)
  }
})

test('the five views lie side by side on the sheet and never on each other', () => {
  const boxes = measure(loaf()),
    C = layOut(boxes),
    on = boxes.map(([a0, b0, a1, b1], i) => [
      C[i][0] + a0 * C[i][2],
      C[i][1] + b0 * C[i][2],
      C[i][0] + a1 * C[i][2],
      C[i][1] + b1 * C[i][2]
    ])
  for (const [a0, b0, a1, b1] of on) assert.ok(a0 >= 0 && b0 >= 0 && a1 <= 1.0001 && b1 <= 1.0001)
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < i; j++)
      assert.ok(on[i][0] >= on[j][2] || on[j][0] >= on[i][2] || on[i][1] >= on[j][3] || on[j][1] >= on[i][3], `${i} on ${j}`)
})

test('a line over the shoulder is painted into both views, a line on the door only into one, and the other side gets its own', () => {
  const C = layOut(measure(loaf())),
    views = (s) => {
      const p = pieces(s, C, 0, 0.04),
        out = new Set()
      for (let i = 0; i < p.length; i += 16) out.add(C.findIndex((c) => c[0] === p[i + 8] && c[1] === p[i + 9]))
      return [...out].sort()
    },
    over = stroke(0, 1, 0, [0.85, 0.6, 0, 1, 0, 0, 0.01, 0.6, 1, 0, 0.7, 0.71, 0, 0.01, 0.2, 1.14, 0, 0.1, 0.99, 0, 0.01])
  assert.deepEqual(views(circle(0, 0)), [0])
  assert.deepEqual(views(circle(0, 1)), [0, 1])
  assert.deepEqual(views(over), [0, 2])
  assert.equal(viewOf(0.5, 0, 0, -1, 0), -1)
  assert.equal(viewOf(-0.5, 0, 0.9, 0.3, 0), 2) // the inside of the right-hand haunch belongs to the view from above
})

test('turned round for the other side, a number can still be read there', () => {
  const C = layOut(measure(loaf())),
    line = stroke(0, 0, 2, [0.9, 0.5, 0.5, 1, 0, 0, 0.01, 0.9, 0.5, 0.2, 1, 0, 0, 0.01]), // from the nose toward the tail on the left
    p = pieces(line, C, 0, 0.04)
  assert.equal(p.length, 32)
  assert.ok(Math.abs(p[16] - (0.08 - 0.5)) < 1e-9 && Math.abs(p[18] - (0.08 - 0.2)) < 1e-9) // from the tail toward the nose on the right: left to right on both sides
})

test('a ray finds the bodywork that every triangle by itself would find', () => {
  const parts = loaf(),
    S = new Surface(parts),
    mesh = new THREE.Mesh(parts[0].geometry, new THREE.MeshBasicMaterial()),
    ray = new THREE.Raycaster()
  mesh.matrixWorld.copy(parts[0].matrix)
  let met = 0
  for (let i = 0; i < 400; i++) {
    const a = i * 0.77,
      o = new THREE.Vector3(Math.sin(a) * 5, 0.2 + (i % 19) / 8, Math.cos(a) * 5),
      d = new THREE.Vector3(Math.sin(i) * 0.9, 0.1 + (i % 7) / 6, Math.cos(i * 1.3) * 2.2).sub(o).normalize(),
      h = S.hit(o.toArray(), d.toArray())
    ray.set(o, d)
    const want = ray.intersectObject(mesh, false)[0]
    assert.equal(!!h, !!want)
    if (!h) continue
    met++
    assert.ok(new THREE.Vector3(...h.p).distanceTo(want.point) < 1e-4)
    assert.ok(Math.abs(Math.hypot(...h.n) - 1) < 1e-6)
  }
  assert.ok(met > 150)
})

test('the drawings to start from: real strokes, in inks that show on the car, and small enough to keep', () => {
  const S = new Surface(loaf())
  for (const { id, make } of READY)
    for (const paint of [0xd8321f, 0xf3f0e8, 0x1b1b20, 0xf2b21b]) {
      const all = make({ S, F: 1.36, R: -1.28, tall: 1, n: 27, paint })
      assert.ok(all.length > 1, `${id} drew nothing`)
      assert.ok(pack(all).length < 8000)
      for (const s of all) {
        assert.ok(s.q.every(Number.isFinite) && s.q.length % 7 === 0)
        assert.ok(PENS[s.pen] && INKS[s.ink] !== undefined)
      }
      const c = INKS[all[0].ink]
      assert.ok(
        Math.abs(((c >> 16) & 255) - ((paint >> 16) & 255)) +
          Math.abs(((c >> 8) & 255) - ((paint >> 8) & 255)) +
          Math.abs((c & 255) - (paint & 255)) >
          100,
        `${id} does not show on ${paint.toString(16)}`
      )
    }
})

test('a number finds room on both sides of every finished car, and flames start behind its wheels', async () => {
  globalThis.self ??= globalThis // the loader asks for it
  for (const car of FLEET.filter((c) => c.kind === 'finished')) {
    const b = readFileSync(new URL(`../public/car/${car.model}_lo.glb`, import.meta.url)),
      { scene } = await new Promise((ok, no) => new GLTFLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '', ok, no)),
      { wheels, size } = { ...scene.userData, ...scene.children[0].userData },
      parts = []
    scene.updateMatrixWorld(true)
    scene.traverse((m) => {
      if (!m.isMesh) return
      let top = m
      for (let q = m; q; q = q.parent) if (/^(body|door_L|door_R|wing|glass)$/.test(q.name)) top = q
      const { name } = m.material
      if (/^(body|door_L|door_R|wing|glass)$/.test(top.name))
        parts.push({ geometry: m.geometry, matrix: m.matrixWorld, paint: /^paint/.test(name), second: /^paint2/.test(name) })
    })
    const [{ c, c2 }] = inksOf(car),
      about = { S: new Surface(parts), F: wheels.F[2], R: wheels.R[2], tall: size[2] / 1.2, n: 27, paint: c, paint2: c2 },
      made = (id) => READY.find((r) => r.id === id).make(about),
      number = made('number')
    for (const way of [1, -1]) {
      const here = number.filter((s) => s.q[3] * way > 0.3) // the first point looks that way
      assert.ok(here.length >= 3, `${car.id}: only ${here.length} strokes of a 27 on one side`)
      assert.equal(new Set(here.map((s) => s.ink)).size, 2)
    }
    assert.ok(made('flames').length > 12, `${car.id} does not burn`)
  }
})
