// Bakes every one-shot to wav for inspection: node tools/audio/foley.mjs <out folder>
import { mkdirSync } from 'node:fs'
import { bake, NAMES, rateOf, variants } from '../../src/audio/foley.js'
import { wav } from './car.mjs'
const dir = process.argv[2]
mkdirSync(dir, { recursive: true })
let total = 0,
  slow = ['', 0]
for (const name of NAMES)
  for (let v = 0; v < variants(name); v++) {
    const t = process.cpuUsage(),
      x = bake(name, v, rateOf(name, 48000)),
      ms = process.cpuUsage(t).user / 1000
    total += ms
    if (ms > slow[1]) slow = [name + v, ms]
    if (x.some((y) => !Number.isFinite(y))) console.log('NOT FINITE', name, v)
    wav(`${dir}/${name}${v}.wav`, x, 1, rateOf(name, 48000))
  }
console.log('baked', NAMES.length, 'names in', total.toFixed(0), 'ms; slowest', slow[0], slow[1].toFixed(0), 'ms')
