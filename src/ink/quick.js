/**
 * On Windows browsers draw with Direct3D, and there every shader goes through Microsoft's compiler before the graphics card sees it. That takes long: at every visit, and in Firefox one after the other, while the reader waits.
 * (?windows in the address: as if this were one, for comparing pictures.)
 */
export const WINDOWS = /Windows/.test(globalThis.navigator?.userAgent) || /[?&]windows\b/.test(globalThis.location?.search)
/**
 * That compiler goes over the whole program in rounds until it finds nothing left to sort. What sends it round once more is nearly always one of a few turns of phrase, and all of them can be put differently without changing the picture:
 * `x * .16 + .92` for `.92 + .16 * x`. (docs/INK.md, "Quick to translate")
 *
 * Nobody who draws should have to think of that. So this puts it differently, in every shader on its way to the driver, and only on Windows: everywhere else the shaders are what is written in the files.
 * It is no compiler: it knows numbers, products, sums and calls, and leaves alone whatever else it finds.
 */
const TOKEN =
    /\/\/[^\n]*|\/\*[\s\S]*?\*\/|#[^\n]*|(?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?|\d+[eE][+-]?\d+|\d\w*|[A-Za-z_]\w*|&&|\|\||\^\^|<<=?|>>=?|[-+*/%&|^<>=!]=|\+\+|--|[^\s\w]/g,
  NUMBER = /^(?:\d+\.\d*|\.\d+|\d+(?=[eE]))(?:[eE][+-]?\d+)?$/,
  OPEN = { '(': ')', '[': ']' },
  /** Not things, though they look like names. */
  WORDS = /^(?:return|in|out|inout|const|flat|uniform|highp|mediump|lowp|precision|if|else|for|while)$/,
  OPS = /^[-+*/]$/

const TYPES = ['float', 'vec2', 'vec3', 'vec4'],
  /** f for every number that a value of type T has. */
  each = (T, f) =>
    T === 'float'
      ? f('x')
      : `${T}(${[...'xyzw']
          .slice(0, +T[3])
          .map((c) => f(`x.${c}`))
          .join(', ')})`
/** What it puts in the place of other things. Behind the shared head of a shader (glsl.js); what is not used costs nothing. */
const WAYS =
    TYPES.map(
      (T) => `
${T} mag_(${T} x) { return ${each(T, (x) => `${x} < 0. ? -${x} : ${x}`)}; }
${T} twice_(${T} x) { return x + x; }
${T} square_(${T} x) { return x * x; }
${T} cubic_(${T} q, float k, float c) { return q * q * (q * k + c); }
${T} fade_(float a, float b, ${T} x) { ${T} q = clamp((x - a) / (b - a), 0., .9999999); return q * q * (q * -2. + 3.); }
${T === 'float' ? '' : `${T} fade_(${T} a, ${T} b, ${T} x) { ${T} q = clamp((x - a) / (b - a), 0., .9999999); return q * q * (q * -2. + 3.); }`}
${T} blend_(${T} a, ${T} b, float t) { return (b - a) * t + a; }`
    ).join('') +
    `
int mag_(int x) {
  return x < 0 ? -x : x;
}
float power_(float x, float k) {
  return exp2(log2(x) * k);
}
float atan_(float y, float x) {
  float a = mag_(x), b = mag_(y), k = min(a, b) / max(max(a, b), 1e-9), s = k * k, t = ((((s * .0208449987 - .0851561952) * s + .180159213) * s - .330304785) * s + .99986648) * k;
  if (b > a) t = 1.57079633 - t;
  if (x < 0.) t = 3.14159265 - t;
  return y < 0. ? -t : t;
}
float acos_(float x) {
  return atan_(sqrt(max(1. - x * x, 0.)), x);
}
float asin_(float x) {
  return atan_(x, sqrt(max(1. - x * x, 0.)));
}
`,
  /** Only a pixel has neighbours. */
  NEIGHBOURS = TYPES.map((T) => `${T} slope_(${T} x) { return mag_(dFdx(x)) + mag_(dFdy(x)); }\n`).join(''),
  HEAD_ENDS = 'precision highp sampler2D;\n'

const say = (v) => {
  const s = String(+v.toPrecision(9))
  return /[.e]/.test(s) ? s.replace(/^(-?)0\./, '$1.') : s + '.'
}

/** Tokens into a tree: whatever stands in brackets becomes one node { open, kids }. */
function tree(tokens, end, at = { i: 0 }) {
  const kids = []
  while (at.i < tokens.length) {
    const t = tokens[at.i++]
    if (t === end) break
    kids.push(OPEN[t] ? { open: t, kids: tree(tokens, OPEN[t], at) } : t)
  }
  return kids
}
/** What ends a line, and what needs one for itself. */
const line = (t) => (t[0] === '#' ? `\n${t}\n` : t === ';' || t === '{' || t === '}' ? t + '\n' : t)
/** The value of a row of nodes that is nothing but a number. */
const value = (kids) => {
  const [a, b] = kids
  return kids.length === 1 && NUMBER.test(a) ? +a : kids.length === 2 && a === '-' && NUMBER.test(b) ? -b : undefined
}
/** f(…): the text of it. */
function call(name, kids) {
  const args = [[]]
  for (const k of kids) k === ',' ? args.push([]) : args.at(-1).push(k)
  const n = args.length,
    v = args.map(value),
    of = (i) => row(args[i])
  if (n === 3 && name === 'smoothstep') {
    const [a, b] = v
    if (a === undefined || b === undefined) return `fade_(${of(0)}, ${of(1)}, ${of(2)})`
    const w = b - a
    return `cubic_(clamp(${of(2)}, ${say(Math.min(a, b))}, ${say(Math.max(a, b))})${a ? ` ${a < 0 ? '+' : '-'} ${say(Math.abs(a))}` : ''}, ${say(-2 / w ** 3)}, ${say(3 / w ** 2)})`
  }
  if (n === 3 && name === 'mix' && v[2] !== undefined) return `blend_(${of(0)}, ${of(1)}, ${say(v[2])})`
  if (n === 3 && name === 'clamp' && v[1] === 0 && v[2] === 1) return `clamp(${of(0)}, 0., .9999999)`
  if (n === 2 && name === 'pow' && v[1] !== undefined) return v[1] === 2 ? `square_(${of(0)})` : `power_(${of(0)}, ${say(v[1])})`
  if (n === 1 && name === 'exp') return `exp2(${row([{ open: '(', kids: args[0] }, '*', '1.44269504'])})`
  if (n === 1 && name === 'abs') return `mag_(${of(0)})`
  if (n === 1 && name === 'fwidth') return `slope_(${of(0)})`
  if (n === 1 && (name === 'acos' || name === 'asin')) return `${name}_(${of(0)})`
  if (n === 2 && name === 'atan') return `atan_(${of(0)}, ${of(1)})`
  return `${name}(${row(kids)})`
}
/** One product, [{ op, x: { s, v } }]: its numbers go to the end, and become one. minus: that of all of it. */
function product(list, minus) {
  if (list.every(({ x }) => x.v !== undefined))
    return { v: list.reduce((a, { op, x }) => (op === '/' ? a / x.v : a * x.v), minus ? -1 : 1) }
  while (list[0].x.v !== undefined && list[1].x.v !== undefined) {
    const [a, b, ...more] = list,
      v = b.op === '/' ? a.x.v / b.x.v : a.x.v * b.x.v
    list = [{ op: '*', x: { s: say(v), v } }, ...more]
  }
  let much = 1
  let rest = list.filter(({ op, x }, i) => {
    if (x.v === undefined || op === '/' || (!i && list[1]?.op === '/')) return true
    much *= x.v
  })
  if (much < 0) {
    much = -much
    minus = !minus
  }
  // what is squared goes first
  const twin = rest.findIndex(({ op, x }, i) => op === '*' && rest.some((o, j) => j > i && o.op === '*' && o.x.s === x.s))
  if (twin > 0) {
    const same = ({ op, x }) => op === '*' && x.s === rest[twin].x.s
    rest = [...rest.filter(same), ...rest.filter((r) => !same(r))]
  }
  const s = rest.map(({ op, x }, i) => (i ? ` ${op} ` : '') + x.s).join('')
  if (much === 1) return { s, minus }
  if (much === 2) return { s: `twice_(${s})`, minus }
  return { s: `${s} * ${say(minus ? -much : much)}` }
}
/** One sum: a number goes to the end, unless all the rest is taken away from it. */
function sum(terms) {
  let more = 0
  const rest = terms.filter((t) => t.v === undefined || void (more += t.v)),
    first = rest.findIndex((t) => !t.minus)
  if (!rest.length) return { s: say(more), v: more }
  if (first > 0 && more) rest.unshift(...rest.splice(first, 1))
  const lead = more && first < 0 ? say(more) : ''
  let s = lead
  for (const t of rest) s += (s ? (t.minus ? ' - ' : ' + ') : t.minus ? '-' : '') + t.s
  if (more && !lead) s += ` ${more < 0 ? '-' : '+'} ${say(Math.abs(more))}`
  return { s }
}
/** Things and + - * / between them, as a sum of products (list: if it is only one, what it is made of). Whatever it cannot read it gives back as it was. */
function reckon(items) {
  const as = { s: items.map((i) => i.s ?? i).join(' ') },
    terms = []
  if (items.length < 2 || items.some((i) => i.whole)) return items.length === 1 ? items[0] : as
  let i = 0
  const signs = () => {
    let minus = false
    for (; items[i] === '-' || items[i] === '+'; i++) minus = minus !== (items[i] === '-')
    return minus
  }
  do {
    let minus = signs(),
      op = '*'
    const list = []
    for (;;) {
      const x = items[i++]
      if (!x?.s) return as
      if (x.list && op === '*') {
        // a product in brackets, in a product
        list.push(...x.list)
        if (x.minus) minus = !minus
      } else list.push({ op, x })
      if (items[i] !== '*' && items[i] !== '/') break
      op = items[i++]
      if (signs()) minus = !minus
    }
    terms.push({ ...product(list, minus), list, was: minus })
  } while (i < items.length)
  const [{ s, minus, list, was }] = terms
  return terms.length > 1 || !s ? sum(terms) : { s: minus ? `-${s}` : s, list, minus: was }
}
/** A row of nodes, put differently: a thing { s: its text, v: its value if it is a number }. */
function read(kids) {
  const out = []
  let items = [],
    only = true
  const settle = () => {
      if (!items.length) return
      const t = reckon(items)
      out.push(t.s)
      items = []
      return t
    },
    put = (x) => {
      if (items.length && items.at(-1).s) {
        settle() // two things side by side: a type and a name
        only = false
      }
      items.push(x)
    }
  for (let i = 0; i < kids.length; i++) {
    const k = kids[i]
    let x
    if (k.open) {
      const t = read(k.kids)
      x = k.open === '[' ? { s: `[${t.s}]` } : t.v !== undefined ? t : { ...t, s: `(${t.s})` }
    } else if (NUMBER.test(k)) x = { s: k, v: +k }
    else if (/^\w/.test(k) && !WORDS.test(k))
      x = kids[i + 1]?.open === '(' ? { s: call(k, kids[++i].kids) } : { s: k, whole: /^\d/.test(k) }
    else if (OPS.test(k)) {
      items.push(k)
      continue
    } else {
      settle()
      out.push(line(k))
      only = false
      continue
    }
    // what follows closely belongs to it: .xyz, [i]
    for (;;)
      if (kids[i + 1] === '.') x = { s: `${x.s}.${kids[(i += 2)]}` }
      else if (kids[i + 1]?.open === '[') x = { s: `${x.s}[${row(kids[++i].kids)}]` }
      else break
    put(x)
  }
  const last = settle()
  return only && last ? last : { s: out.join(' ') }
}
const row = (kids) => read(kids).s

/** text: a shader as three.js hands it to the driver. pixel: is it a pixel shader? */
export function quick(text, pixel) {
  const at = text.indexOf(HEAD_ENDS) + HEAD_ENDS.length
  if (at < HEAD_ENDS.length) return text // (one of a few lines, which has nothing of ours)
  // function by function, because most of them are the same in many shaders
  const parts = text.slice(at).split(/(?<=\n}\n)/),
    // constants with a name, as far as they are nothing but a number: everybody may use them who comes after them
    named = new Map(
      parts.flatMap((part) =>
        [...part.split('{')[0].matchAll(/^const float ([^;]*);/gm)].flatMap(([, list]) =>
          [...list.matchAll(/(\w+) = ([\d.]+)(?=,|$)/g)].map(([, name, v]) => [name, v])
        )
      )
    )
  return text.slice(0, at) + WAYS + (pixel ? NEIGHBOURS : '') + parts.map((part) => put(part, named)).join('\n')
}
const known = new Map()
/** A part of a shader, with what the names of its constants stand for. */
function put(part, named) {
  let key = part
  for (const [name, v] of named) if (part.includes(name)) key += `${name}=${v}`
  if (!known.has(key)) known.set(key, learn(part, named))
  return known.get(key)
}
/** Statement by statement. Constants, and whatever stands outside of a function, have to be known before a shader runs: nothing may be called there, so they stay as they are. */
function learn(part, named) {
  const tokens = (part.match(TOKEN) || []).filter((t) => !/^\/[/*]/.test(t)),
    said = [],
    means = new Map(named)
  let from = 0,
    deep = 0, // in so many curly brackets
    round = 0 // and in so many round ones
  tokens.forEach((t, i) => {
    if (OPEN[t]) round++
    else if (t === ')' || t === ']') round--
    if (round || !/^[;{}#]/.test(t)) return
    const one = tokens.slice(from, i + 1)
    if (deep) one.forEach((name, i) => one[i + 1] === '=' && means.delete(name)) // (somebody has something of his own that is called the same)
    said.push(deep && one[0] !== 'const' ? row(tree(one.map((t) => means.get(t) ?? t))) : one.map(line).join(' '))
    from = i + 1
    if (t === '{') deep++
    if (t === '}') deep--
  })
  return said.join('') + tokens.slice(from).join(' ')
}
const written = new WeakMap()
/** Every shader for this graphics card goes through quick() first. */
export function hasten(gl) {
  const { shaderSource } = Object.getPrototypeOf(gl)
  gl.shaderSource = (shader, text) => {
    written.set(shader, text)
    shaderSource.call(gl, shader, quick(text, gl.getShaderParameter(shader, gl.SHADER_TYPE) === gl.FRAGMENT_SHADER))
  }
}
/** The net under that: a program that some driver will not have when it is put differently is handed over once more, as it stands in the files. */
export function asWritten(gl, program) {
  const mine = (gl.getAttachedShaders(program) || []).filter((s) => written.has(s))
  if (!mine.length) return false
  const { shaderSource } = Object.getPrototypeOf(gl)
  for (const s of mine) {
    shaderSource.call(gl, s, written.get(s))
    gl.compileShader(s)
  }
  gl.linkProgram(program)
  return true
}
