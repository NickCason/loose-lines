// On Windows the shaders are put differently on their way to the driver (src/ink/quick.js). It has to be the same arithmetic.
import test from 'node:test'
import assert from 'node:assert/strict'
import { quick } from '../src/ink/quick.js'
import { open } from './headless.mjs'

const HEAD = 'precision highp sampler2D;\n',
  OWN = quick(HEAD, true)
/** What becomes of one statement in a function. */
const said = (s) =>
  quick(`${HEAD}void main() {\n${s}\n}\n`, true)
    .split('void main ( ) {\n')
    .pop()
    .replace(/\s*}\s*$/, '')

/** Sums of plain numbers look the same in GLSL and here, so both ways of putting them can simply be worked out. The functions it puts in the place of others are taken from its own text. */
const clamp = (x, a, b) => Math.min(Math.max(x, a), b),
  LIKE = {
    ...Object.fromEntries(
      ['abs', 'acos', 'asin', 'cos', 'exp', 'floor', 'log2', 'max', 'min', 'pow', 'sin', 'sqrt'].map((k) => [k, Math[k]])
    ),
    atan: Math.atan2,
    clamp,
    exp2: (x) => 2 ** x,
    fract: (x) => x - Math.floor(x),
    mix: (a, b, t) => a + (b - a) * t,
    smoothstep: (a, b, x) => clamp((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * clamp((x - a) / (b - a), 0, 1))
  },
  THEIRS = [...OWN.matchAll(/^float (\w+_)\(([^)]*)\) \{([\s\S]*?)\}$/gm)]
    .map(([, name, args, body]) => `function ${name}(${args.replaceAll('float ', '')}) {${body.replaceAll('float ', 'let ')}}`)
    .join('\n'),
  work = (s) => new Function(...Object.keys(LIKE), 'x', 'y', 'z', `${THEIRS}\nreturn ${s}`)

test('put differently, it comes to the same', () => {
  let seed = 1
  const dice = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 4 - 2
  for (const s of [
    '.92 + .16 * x',
    '1. - x',
    '1. - 2. * x',
    '-x * 3. - 1.',
    '-(x + 1.) * 2.',
    '2. * x * 3. * y',
    '-.5 * x * -4. * (y - 2.)',
    'x * 2. - y * 2.',
    '3. - (2. - x)',
    '4. / 2. * x',
    '1. / (1. + x * x)',
    '2. / x * 3.',
    'x / 2. / y',
    'x - y - 1. - z - 2.',
    '.5 + x - 1.5 - y',
    'x * (y * (z * 2.) * 2.)',
    'mix(x, y, .45)',
    'mix(2., x, .25) * 2.',
    'mix(x, y, z)',
    'smoothstep(.2, .7, x)',
    'smoothstep(.7, .2, x)',
    'smoothstep(-.3, .4, .5 * x + .1)',
    'smoothstep(1., 0., x)',
    'smoothstep(0., .5, abs(x)) * .3',
    'smoothstep(y, y + 1., x)',
    'smoothstep(y + 1., y, x)',
    'clamp(x, 0., 1.)',
    'clamp(x, -.5, .5) * 2.',
    'pow(abs(x), 1.7)',
    'pow(x, 2.)',
    'exp(-3. * x)',
    'exp(-x * x * 2.)',
    'abs(fract(x * 3.) - .5)',
    '1. - abs(2. * fract(x) - 1.)',
    'atan(x, y)',
    'acos(x * .49)',
    'asin(x * .49)',
    'max(0., 1. - 2. * abs(x)) + min(1., .5 * y)',
    'x < .5 ? 2. * y : 3. * z + 1.',
    'x > 0. && 1. - y > .5 ? 1. : -1.',
    '(x + 1.) * (y + 1.) * .5 - (x - 1.) * (y - 1.) * .5'
  ]) {
    const now = said(`return ${s};`).replace(/^return |;$/g, ''),
      a = work(s),
      b = work(now)
    for (let i = 0; i < 40; i++) {
      const at = [...Object.values(LIKE), dice(), dice(), dice()],
        was = a(...at),
        is = b(...at)
      assert.ok(Math.abs(is - was) <= 2e-4 + Math.abs(was) * 1e-6, `${s} = ${was}, but ${now.trim()} = ${is}`)
    }
  }
})

test('numbers go last, and there is one of them', () => {
  assert.equal(said('a = .92 + .16 * x;'), 'a = x * .16 + .92 ;')
  assert.equal(said('a = 2. * M * v * .5 * k;'), 'a = M * v * k ;')
  assert.equal(said('v.x += 2. * p.xz[1] * 3.;'), 'v.x += p.xz[1] * 6. ;')
})

test('whole numbers, constants, and whatever stands outside of a function stay as they are', () => {
  assert.equal(said('int i = 2 * k + 1;'), 'int i = 2 * k + 1 ;')
  assert.equal(said('const float K = 2. * .5 + 1.;'), 'const float K = 2. * .5 + 1. ;')
  assert.match(
    quick(`${HEAD}const vec3 C = 2. * vec3(.1); // red\nfloat f() {\nreturn 2. * k;\n}\n`),
    /const vec3 C = 2\. \* vec3 \( \.1 \) ;\nfloat f \( \) \{\nreturn twice_\(k\) ;/
  )
})

test('on real sheets nothing is lost, and nothing is asked for that is not there', async () => {
  const count = (s, x) => s.split(x).length,
    names = (s) => new Set(s.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '').match(/[A-Za-z_]\w*/g))
  for (const id of ['porto', 'quiet']) {
    const S = await open(id, { mode: 'free' }),
      seen = new Set()
    for (const x of S.scenes())
      x.traverse((o) => {
        for (const m of [o.material].flat())
          for (const [text, pixel] of [
            [m?.vertexShader, false],
            [m?.fragmentShader, true]
          ]) {
            if (!text?.includes(HEAD) || seen.has(text)) continue
            seen.add(text)
            const now = quick(text, pixel),
              own = now.slice(now.indexOf(HEAD) + HEAD.length).indexOf(OWN.slice(HEAD.length, HEAD.length + 200)),
              had = names(text),
              has = names(OWN)
            assert.equal(own, 0)
            for (const [a, b] of ['()', '[]', '{}']) assert.equal(count(now, a), count(now, b))
            for (const n of names(now)) assert.ok(had.has(n) || has.has(n), `${n} is new`)
            assert.doesNotMatch(now, /\bconst\b[^;]*\b(?:twice|mag|cubic|blend|power|square)_\(/)
          }
      })
    assert.ok(seen.size > 20, `${id}: ${seen.size} shaders`)
  }
})
