// A comment in the middle of a long line silences everything after it. Nothing in the source may be hidden like that.
import test from 'node:test'
import assert from 'node:assert'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { parseSync } from 'rolldown/experimental'

const files = (d) =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n)
    return statSync(p).isDirectory() ? files(p) : /\.m?js$/.test(n) ? [p] : []
  })
const parses = (t) => {
  for (let i = 0; i < 4; i++) {
    try {
      const r = parseSync('x.js', `function _() { ${t} }`)
      if (!r.errors.length) return r.program
    } catch {
      /* not code */
    }
    const u = t.replace(/\}\s*$/, '')
    if (u === t) return null
    t = u
  }
  return null
}
const code = (text) => {
  for (const m of text.matchAll(/\b(?:if|for|while) \(|\b(?:const|let|return|this\.|else)\b/g)) {
    const t = text.slice(m.index)
    if (/[;{=(]/.test(t) && parses(t)) return t
  }
  return null
}

test('no code is hidden behind a comment', () => {
  const bad = []
  for (const f of files('src')) {
    const s = readFileSync(f, 'utf8'),
      r = parseSync(f, s)
    for (const c of r.comments || []) {
      if (c.type !== 'Line') continue
      const before = s.slice(s.lastIndexOf('\n', c.start - 1) + 1, c.start)
      if (!before.trim()) continue
      const t = code(c.value)
      if (t) bad.push(`${f}:${s.slice(0, c.start).split('\n').length} // ... ${t.slice(0, 90)}`)
    }
  }
  assert.deepEqual(bad, [])
  assert.ok(code('the tyres stay on the road if (this.a) { this.a.b(); const w = 2; f(w) } }'), 'the test itself would notice')
})
