// node tools/catalogue.mjs     writes src/maps/catalogue.js: what the wall, the plate and the postcards have to know about every sheet before it is opened. Run it when a sheet gets another name, line, number, road or mood (test/catalogue.test.mjs notices).
import fs from 'node:fs'
import { loadMap, SECRET, SHEETS } from '../src/maps/index.js'
import { entry } from '../src/maps/entry.js'

const all = {}
for (const id of [...SHEETS, SECRET]) all[id] = entry(await loadMap(id))
const text = `// Written by tools/catalogue.mjs: what is said about a sheet before it is opened. Its module, with all its houses, is only fetched when somebody wants to go there.
export const CATALOGUE = ${JSON.stringify(all, null, 2)}
`
fs.writeFileSync(new URL('../src/maps/catalogue.js', import.meta.url), text)
console.log(
  Object.entries(all)
    .map(([id, e]) => `${e.no} ${e.name}: ${Object.keys(e.skies).join(', ') || 'one sky'}`)
    .join('\n')
)
process.exit(0)
