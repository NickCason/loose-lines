// node tools/format.mjs [files...]: one statement to a line. Prettier does the JavaScript and the style sheets; the shaders inside template strings are laid out here, because Prettier leaves strings alone.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseSync } from 'rolldown/experimental'

const walk = (d) =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n)
    return statSync(p).isDirectory() ? walk(p) : /\.(m?js|css)$/.test(n) ? [p] : []
  })

/** Lay out GLSL: a new line after every ; { and } that is not inside brackets, two spaces for each level. Directives and comments keep their own lines. ${...} is copied as it is. */
export function glsl(src, base = '') {
  let out = [],
    line = '',
    depth = 0,
    round = 0,
    i = 0
  const flush = () => {
    const t = line.trim()
    if (t) out.push(base + '  '.repeat(Math.max(0, depth - (/^}(?! else)/.test(t) ? 1 : 0))) + t)
    line = ''
  }
  while (i < src.length) {
    const c = src[i],
      two = src.slice(i, i + 2)
    if (two === '${') {
      let k = i + 2,
        n = 1
      while (n && k < src.length) {
        if (src[k] === '{') n++
        if (src[k] === '}') n--
        k++
      }
      line += src.slice(i, k)
      i = k
      continue
    }
    if (two === '//') {
      let k = src.indexOf('\n', i)
      if (k < 0) k = src.length
      const note = src.slice(i, k).trimEnd()
      if (line.trim()) {
        line += ' ' + note
        flush()
      } else if (out.length && src.slice(src.lastIndexOf('\n', i - 1) + 1, i).trim()) out[out.length - 1] += ' ' + note
      else {
        line = note
        flush()
      }
      i = k + 1
      continue
    }
    if (two === '/*') {
      const k = src.indexOf('*/', i) + 2
      line += src.slice(i, k)
      i = k
      continue
    }
    if (c === '#' && !src.slice(src.lastIndexOf('\n', i) + 1, i).trim()) {
      flush()
      let k = src.indexOf('\n', i)
      if (k < 0) k = src.length
      out.push(base + src.slice(i, k).trimEnd())
      line = ''
      i = k + 1
      continue
    }
    if (c === '\n') {
      if (round || line.trim()) line = line.trimEnd() + ' '
      if (src[i + 1] === '\n' && !line.trim() && out.length && out[out.length - 1] !== '') out.push('')
      i++
      continue
    }
    if (c === '(' || c === '[') round++
    if (c === ')' || c === ']') round--
    if (c === '{' && !round) {
      line += c
      flush()
      depth++
      i++
      continue
    }
    if (c === '}' && !round) {
      flush()
      depth--
      let k = i + 1
      while (/[ \n]/.test(src[k] || '')) k++
      if (src[k] === ';' || src[k] === ',') {
        line = '}'
        i++
        continue
      }
      if (src.startsWith('else', k) && !src.slice(i, k).includes('\n#')) {
        line = '} '
        i = k
        depth++
        const t = line
        line = t
        depth--
        continue
      }
      line = '}'
      depth++
      flush()
      depth--
      i++
      continue
    }
    if (c === ';' && !round) {
      line += c
      flush()
      i++
      continue
    }
    if (c === ' ' && !line.trim()) {
      i++
      continue
    }
    line += c
    i++
  }
  flush()
  return out.join('\n')
}
const looksLikeGlsl = (t) =>
  /\bvoid main\s*\(|\b(?:vec[234]|float|mat[34])\s+\w+\s*\(|\buniform\s|\bvec[234]\s+\w+\s*=/.test(t) && t.length > 160
export function shaders(code, file = 'x.js') {
  const spans = [],
    ast = parseSync(file, code).program
  const visit = (n) => {
    if (!n || typeof n !== 'object') return
    if (Array.isArray(n)) return n.forEach(visit)
    if (n.type === 'TemplateLiteral') {
      const a = n.start + 1,
        b = n.end - 1
      if (looksLikeGlsl(code.slice(a, b))) {
        spans.push([a, b])
        return
      }
    }
    for (const k in n) if (k !== 'parent') visit(n[k])
  }
  visit(ast)
  for (const [a, b] of spans.sort((x, y) => y[0] - x[0])) code = code.slice(0, a) + '\n' + glsl(code.slice(a, b)) + '\n' + code.slice(b)
  return code
}
if (process.argv[1]?.endsWith('format.mjs')) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('--')),
    files = args.length ? args : [...walk('src'), ...walk('tools'), ...walk('test'), ...walk('blender'), 'vite.config.js']
  for (const f of files.filter((f) => !f.endsWith('.css'))) {
    const s = readFileSync(f, 'utf8'),
      t = shaders(s, f)
    if (t !== s) writeFileSync(f, t)
  }
  execFileSync(
    'npx',
    [
      '--yes',
      'prettier@3.4.2',
      '--write',
      '--log-level',
      'warn',
      '--print-width',
      '140',
      '--no-semi',
      '--single-quote',
      '--trailing-comma',
      'none',
      ...files
    ],
    { stdio: 'inherit' }
  )
}
