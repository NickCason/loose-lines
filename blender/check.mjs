// Reads both models of a car and its pen lines back and checks them against the brief: node blender/check.mjs [ray|needle|...] [folder]
import { readFileSync, statSync } from 'node:fs'
const car = process.argv[2] ?? 'ray',
  dir = process.argv[3] ?? new URL('../public/car', import.meta.url).pathname,
  bad = [],
  ok = (c, t) => {
    console.log(`${c ? 'ok  ' : 'FAIL'} ${t}`)
    if (!c) bad.push(t)
  }
const want = 'body door_L door_R wing glass cabin driver driver_head steering engine wheel_F wheel_R brake_F brake_R'.split(' '),
  names = new Set(want),
  mats = 'paint paint2 carbon glass lamp_front lamp_rear metal rubber rim fabric helmet belt gap'.split(' ')
for (const [file, most, size] of [
  [car, 170000, 3e6],
  [car + '_lo', 70000, 1.4e6]
]) {
  console.log(`\n${file}.glb`)
  const b = readFileSync(`${dir}/${file}.glb`)
  const jl = b.readUInt32LE(12),
    g = JSON.parse(b.subarray(20, 20 + jl)),
    bin = b.subarray(28 + jl),
    root = g.nodes[g.scenes[0].nodes[0]]
  ok(b.toString('latin1', 0, 4) === 'glTF' && b.readUInt32LE(8) === b.length, `container, ${(b.length / 1024).toFixed(0)} kB`)
  ok(b.length < size, `under ${size / 1e6} MB`)
  const by = Object.fromEntries(g.nodes.map((n) => [n.name, n])),
    all = [...want, ...(root.extras.arms ?? []).map((a) => a.node)]
  all.forEach((n) => names.add(n))
  ok(
    all.every((n) => by[n] && root.children.includes(g.nodes.indexOf(by[n]))),
    `all ${all.length} nodes, each on its own pivot`
  )
  ok(
    mats.every((m) => g.materials.some((k) => k.name === m)) && g.materials.length === mats.length,
    `materials: ${g.materials.map((m) => m.name).join(' ')}`
  )
  const view = (i, T, c) => {
    const a = g.accessors[i],
      v = g.bufferViews[a.bufferView],
      n = v.byteStride ? v.byteStride / T.BYTES_PER_ELEMENT : c,
      s = new T(bin.buffer, bin.byteOffset + v.byteOffset, v.byteLength / T.BYTES_PER_ELEMENT)
    return { n: a.count, at: (k, j) => s[k * n + j] }
  }
  let tris = 0,
    lo = [9, 9, 9],
    hi = [-9, -9, -9],
    ao = [1, 0],
    glow = 0,
    edge = 0,
    flip = 0
  const per = {}
  for (const name of all) {
    const n = by[name],
      m = g.nodes[n.children[0]],
      s = m.scale[0],
      t = n.translation,
      r = n.rotation ?? [0, 0, 0, 1]
    per[name] = 0
    const q = (p) => {
      const [x, y, z, w] = r,
        c = [y * p[2] - z * p[1] + w * p[0], z * p[0] - x * p[2] + w * p[1], x * p[1] - y * p[0] + w * p[2]]
      return [p[0] + 2 * (y * c[2] - z * c[1]), p[1] + 2 * (z * c[0] - x * c[2]), p[2] + 2 * (x * c[1] - y * c[0])]
    }
    for (const p of g.meshes[m.mesh].primitives) {
      const P = view(p.attributes.POSITION, Int16Array, 3),
        N = view(p.attributes.NORMAL, Int8Array, 3),
        C = view(p.attributes.COLOR_0, Uint8Array, 4),
        ia = g.accessors[p.indices],
        I = view(p.indices, ia.componentType === 5125 ? Uint32Array : Uint16Array, 1),
        V = (k) => [0, 1, 2].map((j) => (P.at(k, j) / 32767) * s)
      tris += ia.count / 3
      per[name] += ia.count / 3
      for (let k = 0; k < P.n; k++) {
        const v = q(V(k))
        for (let j = 0; j < 3; j++) {
          lo[j] = Math.min(lo[j], v[j] + t[j])
          hi[j] = Math.max(hi[j], v[j] + t[j])
        }
        const c = C.at(k, 0) / 255
        ao = [Math.min(ao[0], c), Math.max(ao[1], c)]
        edge += C.at(k, 1) > 127
        if (C.at(k, 2) > 127) glow++
      }
      for (let k = 0; k < ia.count; k += 3) {
        const [a, c, d] = [0, 1, 2].map((j) => I.at(k + j, 0)),
          A = V(a),
          B = V(c),
          D = V(d),
          u = B.map((x, j) => x - A[j]),
          w = D.map((x, j) => x - A[j]),
          n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
        if ([0, 1, 2].reduce((e, j) => e + n[j] * (N.at(a, j) + N.at(c, j) + N.at(d, j)), 0) < 0) flip++
      }
    }
  }
  console.log('triangles', tris, per)
  ok(tris <= most, `at most ${most} triangles`)
  console.log(
    'bounds',
    lo.map((x) => x.toFixed(3)),
    hi.map((x) => x.toFixed(3)),
    'extras',
    JSON.stringify(root.extras)
  )
  ok(ao[0] < 0.4 && ao[1] > 0.9, `occlusion runs ${ao.map((x) => x.toFixed(2))}`)
  ok(edge > 500, `${edge} vertices on crisp edges`)
  ok(glow > 20, `${glow} vertices glow (light bars)`)
  ok(flip / tris < 0.002, `${flip} faces wound against their normals`)
}
console.log(`\n${car}_ink.json`)
const k = JSON.parse(readFileSync(`${dir}/${car}_ink.json`)),
  L = Object.entries(k.parts)
let seg = 0,
  odd = 0,
  far = 0
for (const [, a] of L)
  for (const l of a) {
    seg += l.p.length / 3 - 1
    odd +=
      l.p.length % 3 || ![1, 2, 3].includes(l.w) || !['crease', 'gap', 'outline', 'detail'].includes(l.k) || !l.p.every(Number.isInteger)
        ? 1
        : 0
    far = Math.max(far, ...l.p.map(Math.abs))
  }
ok(L.every(([n]) => names.has(n)) && !odd, `pen lines well formed, parts: ${L.map(([n, a]) => `${n} ${a.length}`).join(', ')}`)
ok(seg <= 7000 && seg > 1000, `${seg} pen segments, farthest ${far} mm, ${(statSync(`${dir}/${car}_ink.json`).size / 1024).toFixed(0)} kB`)
console.log(bad.length ? `\n${bad.length} PROBLEM(S)` : '\nall good')
process.exitCode = bad.length ? 1 : 0
