import { GameAudio } from './index.js'

const $ = (id) => document.getElementById(id),
  a = (window.audio = new GameAudio())
const now = (text) => {
  $('now').innerHTML = text
}
const button = (where, text, go) => {
  const b = document.createElement('button')
  b.textContent = text
  b.onclick = () => go(b)
  $(where).append(b)
  return b
}
const slider = (where, text, value, go, lo = 0, hi = 1) => {
  const l = document.createElement('label'),
    i = document.createElement('input'),
    o = document.createElement('output')
  Object.assign(i, { type: 'range', min: lo, max: hi, step: (hi - lo) / 100, value })
  const set = () => {
    o.value = (+i.value).toFixed(hi > 5 ? 0 : 2)
    go(+i.value)
  }
  i.oninput = set
  l.append(text, i, o)
  $(where).append(l)
  set()
  return i
}
const line = (t, ...p) => {
  for (let i = 0; i < p.length - 2; i += 2)
    if (t < p[i + 2]) return t <= p[i] ? p[i + 1] : p[i + 1] + ((p[i + 3] - p[i + 1]) * (t - p[i])) / (p[i + 2] - p[i])
  return p[p.length - 1]
}

const still = {
  rpm: 0,
  throttle: 0,
  load: 0,
  gear: 1,
  speed: 0,
  slip: 0,
  drift: 0,
  ground: true,
  surface: 'asphalt',
  boost: 0,
  scrape: 0,
  timeScale: 1,
  cam: 0.5,
  edge: 0,
  chain: 1
}
const CHAINS = [1, 3, 9]
const hand = { ...still },
  s = { ...still }
let small = null,
  script = null,
  over = null,
  t0 = 0,
  done = 0,
  running = false,
  last = 0,
  chain = 0

const pull = (t) => {
  const g = Math.min(4, (t / 1.7) | 0),
    u = (t % 1.7) / 1.7
  return { gear: g + 1, rpm: line(u, 0, g ? 0.62 : 0.15, 1, 0.97), throttle: 1, load: 1, speed: 6 + 6.5 * t }
}
const slide = (t, more) => ({
  gear: 3,
  rpm: 0.66 + 0.1 * Math.sin(t * 1.3),
  throttle: 0.85,
  load: 0.8,
  speed: 21,
  edge: line(t, 0, 0.6, 0.8, 1.2),
  slip: line(t, 0.4, 0, 1.4, 0.5, 3, 0.8, 5, 0.6),
  drift: line(t, 0.6, 0, 2.4, 1),
  ...more
})
const DRIVES = {
  Idle: [5, () => ({})],
  'Blip the throttle': [
    5,
    (t) => ({ throttle: t % 1.6 < 0.28 ? 1 : 0, rpm: t % 1.6 < 0.3 ? (t % 1.6) * 2.4 : Math.max(0, 0.75 - ((t % 1.6) - 0.3) * 0.9) })
  ],
  'Pull through the gears': [8.5, pull],
  'A long straight': [9, (t) => ({ gear: 5, rpm: line(t, 0, 0.62, 9, 0.9), throttle: 1, load: 0.8, speed: line(t, 0, 32, 9, 55) })],
  'Foot down, then lift': [
    7,
    (t) =>
      t < 2.6
        ? { gear: 3, throttle: 1, load: 1, rpm: line(t, 0, 0.45, 2.6, 0.93), speed: 34 }
        : { gear: 3, load: -1, rpm: line(t, 2.6, 0.93, 7, 0.4), speed: 30 }
  ],
  'The grip runs out, slowly': [
    8,
    (t) => ({
      gear: 3,
      rpm: 0.58,
      throttle: 0.6,
      load: 0.5,
      speed: 26,
      edge: line(t, 0, 0.4, 4.5, 1.1, 5.2, 1.3, 7, 0.5),
      slip: line(t, 4.4, 0, 5.4, 0.4, 6.4, 0.25, 7, 0)
    })
  ],
  'A long drift': [9, (t) => slide(t)],
  'A slide held in the gold': [
    10,
    (t, at) => {
      if (at(2)) a.gold(true)
      for (let n = 1; n < 6; n++) if (at(2 + n)) a.gold(true, n)
      if (at(7.4)) a.gold(false)
      return {
        ...slide(t),
        slip: line(t, 0.4, 0, 1.6, 0.7, 7.4, 0.72, 8.6, 0),
        drift: line(t, 0.6, 0, 2, 0.6, 7.4, 0.6, 8.6, 0),
        edge: line(t, 0, 0.6, 1, 1.2, 7.4, 1.2, 9, 0.5)
      }
    }
  ],
  'Drift with boost': [7, (t) => slide(t, { boost: t > 2 && t < 5 ? 1 : 0 })],
  'Drift in slow motion': [8, (t) => slide(t, { timeScale: t > 2 && t < 5 ? 0.3 : 1 })],
  'Smash, then UNDO': [
    8,
    (t, at) => {
      if (at(2)) house()
      return slide(t, { timeScale: t > 3.6 && t < 6 ? -1.3 : 1 })
    }
  ],
  'Along the wall': [4, (t) => ({ gear: 3, rpm: 0.6, throttle: 0.5, load: 0.4, speed: 25, scrape: t > 0.6 && t < 3 ? 0.9 : 0 })],
  'Every surface': [
    21,
    (t) => {
      const k = Math.min(6, (t / 3) | 0),
        name = ['asphalt', 'cobble', 'grass', 'wood', 'gravel', 'water', 'concrete'][k]
      now('Surface: ' + name)
      return { gear: 3, rpm: 0.35, throttle: 0.2, speed: 18, surface: name, slip: t % 3 > 1.4 ? 0.7 : 0, drift: 0.6 }
    }
  ],
  'Rivals go past': [
    8,
    (t) => {
      a.rivals(
        [0, 1, 2, 3, 4].map((i) => ({
          dist: Math.abs(t - 1 - i * 1.4) * 14,
          rel: t < 1 + i * 1.4 ? 14 : -14,
          rpm: 0.7,
          pan: Math.max(-1, Math.min(1, (t - 1 - i * 1.4) * (i % 2 ? 1 : -1)))
        }))
      )
      return { rpm: 0.3, throttle: 0.2, speed: 15 }
    }
  ],
  'Two players: left, then right, then both': [
    12,
    (t, at) => {
      const mine = line(t, 0, 0, 0.5, 1, 3.5, 1, 4, 0, 7.5, 0, 8, 1),
        yours = line(t, 3.5, 0, 4, 1)
      a.second(1 / 60, {
        ...still,
        ...pull(t % 6.8),
        throttle: yours,
        load: yours * 2 - 1,
        slip: line(t, 9, 0, 9.6, 0.6, 11, 0.6, 12, 0),
        drift: 0.5
      })
      if (at(8.5)) a.horn(1)
      return { ...pull(t % 5.1), throttle: mine, load: mine * 2 - 1 }
    }
  ]
}
const house = () => {
  for (let i = 0; i < 40; i++)
    a.hit(['wood', 'stone', 'wood', 'glass', 'paper', 'stone'][i % 6], 0.3 + 0.3 * Math.random(), Math.random() - 0.5)
}

// A lap from tools/audio/race.mjs: the state of the game twenty times a second, and everything that happened
const KEYS = [
  'rpm',
  'throttle',
  'load',
  'gear',
  'speed',
  'slip',
  'drift',
  'ground',
  'surface',
  'boost',
  'scrape',
  'timeScale',
  'level',
  'chain',
  'edge'
]
async function lap(id) {
  now('Fetching the lap')
  const T = await fetch(`../../tools/audio/lap-${id}.json`)
    .then((r) => r.json())
    .catch(() => null)
  if (!T) return now(`The lap is not here. Make it with: node tools/audio/race.mjs ${id} tools/audio/lap-${id}.json --only last --keep 10`)
  a.underfoot = T.underfoot
  let k = 0
  const rv = Array.from({ length: 5 }, () => ({}))
  await a.music(T.music)
  light(T.music)
  start(
    [
      T.secs,
      (t) => {
        const x = t * T.fps,
          i = Math.min(T.state.length - 2, x | 0),
          f = Math.min(1, x - i),
          p = T.state[i],
          q = T.state[i + 1],
          o = {}
        KEYS.forEach((n, j) => {
          o[n] = typeof p[j] === 'number' && n !== 'gear' && n !== 'ground' && n !== 'chain' ? p[j] + (q[j] - p[j]) * f : p[j]
        })
        o.ground = !!o.ground
        for (; k < T.events.length && T.events[k][0] <= t; k++) {
          const [, fn, ...args] = T.events[k]
          if (fn !== 'shift') a[fn]?.(...args)
          if (fn === 'gold' || fn === 'word')
            now(
              fn === 'gold'
                ? args[0]
                  ? `<b>In the gold${args[1] ? ', ' + args[1] + ' s' : ''}</b>`
                  : 'A lap of ' + tunes[id]
                : `Chain ×${args[0]}`
            )
        }
        const R = T.rivals[Math.min(T.rivals.length - 1, ((t * T.fps) / 2) | 0)]
        if (R) {
          R.forEach((v, j) => {
            ;[rv[j].dist, rv[j].rel, rv[j].rpm, rv[j].pan] = v
          })
          a.rivals(rv)
        }
        a.setIntensity(o.level)
        return o
      }
    ],
    'A lap of ' + tunes[id],
    () => {
      a.music(null)
      light(null)
    }
  )
}

const LAMPS = [...document.querySelectorAll('#lamp i')],
  COUNT = document.querySelector('#lamp span')
const fired = new Set()
let gear = 1
function start([secs, f], name, after) {
  stop()
  done = secs
  script = f
  over = after
  t0 = performance.now()
  fired.clear()
  gear = 1
  now(name)
}
function stop() {
  script = null
  a.rivals([])
  a.second(0, null)
  a.gold(false)
  over?.()
  over = null
}
function frame(ms) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.05, (ms - last) / 1000)
  last = ms
  if (script) {
    const t = (ms - t0) / 1000
    if (t > done) {
      stop()
      now(running ? 'Engine running.' : 'Ready.')
    } else
      Object.assign(
        s,
        still,
        script(t, (x) => t >= x && !fired.has(x) && fired.add(x))
      )
    if (s.gear !== gear) {
      if (script) a.shift(s.gear)
      gear = s.gear
    }
  }
  if (!script) {
    Object.assign(s, hand)
    s.load = hand.throttle > 0.02 ? hand.throttle : hand.rpm > 0.1 ? -1 : 0
    if (!running) s.timeScale = 0
  }
  if (chain) s.chain = CHAINS[chain]
  a.update(dt, s)
  for (const k in goes) if (goes[k]) a.loop(k, goes[k])
  const b = a.beat()
  LAMPS.forEach((l, i) => {
    l.style.opacity = b.live && b.beat % 4 === i ? 0.08 + 0.92 * (1 - b.phase) ** 2 : 0.08
  })
  COUNT.textContent = b.live ? `bar ${b.bar + 1}, ${b.bpm.toFixed(0)} to the minute` : ''
}

$('wake').onclick = async () => {
  await a.unlock()
  $('wake').hidden = true
  document.querySelector('main').hidden = false
  now(
    a.ctx?.state === 'running'
      ? a.car?.node
        ? 'Ready.'
        : 'Ready, with the simple engine (this page has no AudioWorklet; use https or localhost).'
      : 'This browser would not start audio.'
  )
  requestAnimationFrame(frame)
}
for (const [id, name] of [
  ['porto', 'Porto Storto'],
  ['sumi', 'Sumi Pass'],
  ['works', 'The Works'],
  ['blackout', 'Blackout'],
  ['margins', 'The Margins'],
  ['quiet', 'The Quiet Planet'],
  ['issue', 'Issue No. 1'],
  ['fridge', 'The fridge door']
])
  button('laps', name, () => lap(id))
button('laps', 'Stop', () => {
  stop()
  now('Ready.')
})
for (const name in DRIVES) button('drives', name, () => start(DRIVES[name], name))
$('run').onclick = (e) => {
  running = !running
  e.target.textContent = running ? 'Stop the engine' : 'Start the engine'
  e.target.classList.toggle('on', running)
  now(running ? 'Engine running.' : 'Ready.')
}
$('up').onclick = () => {
  hand.gear = Math.min(6, hand.gear + 1)
  a.shift(hand.gear)
}
$('down').onclick = () => {
  hand.gear = Math.max(1, hand.gear - 1)
  a.shift(hand.gear)
}
$('bang').onclick = () => a.backfire()
{
  let n = 0,
    timer
  const b = $('goldhold'),
    go = () => {
      if (timer) return
      n = 0
      a.gold(true)
      b.classList.add('on')
      timer = setInterval(() => a.gold(true, ++n), 1000)
    },
    end = () => {
      if (!timer) return
      clearInterval(timer)
      timer = null
      a.gold(false)
      b.classList.remove('on')
    }
  b.onpointerdown = go
  b.onpointerup = b.onpointerleave = b.onpointercancel = b.onblur = end
  b.onkeydown = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      go()
    }
  }
  b.onkeyup = end
}
for (const [text, key, v, hi] of [
  ['Revs', 'rpm', 0],
  ['Throttle', 'throttle', 0],
  ['Speed, m/s', 'speed', 0, 60],
  ['Grip asked for', 'edge', 0, 1.5],
  ['Tyre slip', 'slip', 0],
  ['Drift depth', 'drift', 0],
  ['Boost', 'boost', 0],
  ['Wall scrape', 'scrape', 0],
  ['Time', 'timeScale', 1]
])
  slider(
    'car',
    text,
    v,
    (x) => {
      hand[key] = x
    },
    0,
    hi
  )
const l = document.createElement('label'),
  pick = document.createElement('select')
for (const n of ['asphalt', 'cobble', 'grass', 'wood', 'gravel', 'water', 'concrete']) pick.add(new Option(n))
pick.onchange = () => {
  hand.surface = pick.value
}
l.append('Surface', pick)
$('car').append(l)

let strength = 0.7
slider('strength', 'Strength', 0.7, (x) => {
  strength = x
})
for (const k of ['wood', 'stone', 'glass', 'metal', 'paper', 'cloth', 'foliage', 'person', 'cone', 'car', 'water', 'bell', 'fruit'])
  button('hits', k, () => a.hit(k, strength, Math.random() - 0.5))
button('hits', 'A house comes down (40 at once)', house)
button('hits', 'Landing', () => a.land(strength))
button('hits', 'A slide begins', () => a.skid('asphalt'))
for (const [k, text] of Object.entries({
  flutter: 'birds go up',
  meow: 'the enormous cat',
  purr: 'and when it is pleased',
  blot: 'a drop of ink the size of a car',
  nib: 'a gold nib found',
  cheer: 'the crowd',
  toll: 'a church bell swinging',
  chime: 'wind chime',
  taiko: 'big drum',
  splash: 'into the water',
  creak: 'rope and wood',
  thud: 'something heavy, softly',
  motor: 'a machine wakes',
  relay: 'relay',
  barrier: 'the barrier arm',
  steam: 'steam',
  woof: 'a small, pleased dog',
  monster: 'the one under the bed',
  roar: 'a dinosaur playing peekaboo',
  rocket: 'a rocket, by mouth',
  lala: 'someone colouring in'
}))
  button('things', `${text} (${k})`, () => a.hit(k, 1, 0))
const MORE = {
  giants: {
    waking: 'something is waking',
    stomp: 'a footstep',
    roarbig: 'the dragon',
    wingbeat: 'its wings',
    whale: 'the whale in the sand',
    snail: 'the snail',
    machine: 'the walking machine'
  },
  tools: {
    rattle: 'a tool arrives',
    tap: 'it waits for its moment',
    rub: 'eraser',
    scratch: 'a ramp is drawn',
    slap: 'ruler',
    splat: 'ink bomb',
    tape: 'sticky tape',
    snap: 'it lets go',
    fold: 'the paper folds itself',
    unfold: 'and is a car again'
  },
  weather: { thunder: 'thunder, a long way off', whistle: 'a firework goes up', fireworks: 'and bursts' },
  city: {
    neon: 'a neon tube',
    power: 'the whole block comes back',
    plug: 'a plug as big as a house',
    fuse: 'the fuse',
    slurp: 'noodles',
    tram: 'the tram',
    zap: 'an arc',
    horn: 'somebody else hoots',
    toot: 'one note, in tune'
  },
  book: {
    trumpet: 'a herald',
    lute: 'a lute',
    monk: 'a monk',
    quill: 'a quill',
    organ: 'a cat plays the organ',
    geese: 'the class',
    trebuchet: 'the trebuchet',
    leaf: 'gold leaf'
  },
  planet: { tread: 'the city takes a step', topple: 'fifteen needles' },
  dragon: {
    inkrush: 'it goes by',
    snore: 'the mountain is asleep',
    croak: 'the toad',
    gasp: 'ha..',
    gasp2: 'haa..',
    sneeze: 'TCHOO',
    timber: 'the gate',
    squeeze: 'tighter and tighter',
    inkup: 'back into the seal',
    seal: 'the seal'
  },
  compasses: {
    siren: 'the alarm',
    cork: 'the needle comes out',
    pierce: 'and goes in',
    lead: 'a thick line',
    cutout: 'a disc of paper falls',
    sproing: 'the crane',
    squeak: 'the hinge',
    clank: 'one step'
  },
  cat: {
    miao: 'it is awake',
    swish: 'a paw',
    chatter: 'ek-ek-ek',
    spit: 'cross, and wet',
    tiles: 'the roof',
    crack: 'the point of the pencil',
    campanile: 'the bell tower',
    boing: 'an awning'
  },
  comic: {
    pow: 'POW',
    cape: 'a cape',
    burst: 'through the page',
    press: 'the printing press',
    type: 'a caption',
    hat: 'the lair gets up',
    turnpage: 'he turns the page',
    clatter: 'suits of armour',
    coins: 'the piggy bank',
    shush: 'a marble bust',
    peep: 'an egg'
  },
  museum: {
    doze: 'the guard',
    lamps: 'the big lights',
    pendulum: 'the pendulum',
    dominoes: 'dominoes',
    dive: 'into a painting',
    emerge: 'and out again'
  }
}
for (const where in MORE)
  for (const [k, text] of Object.entries(MORE[where])) button(where, `${text} (${k})`, () => a.hit(k, 1, (Math.random() - 0.5) * 0.6))
button('city', 'the horn (press it again and again)', () => a.horn())
// as in the game: the brush is pressed on the page at the same moment
for (const [text, k] of [
  ['a small one', 0.18],
  ['a good one', 0.5],
  ['the best chain of the evening', 1]
])
  button('reward', `${text} (flood)`, () => {
    a.ui('bank')
    a.hit('flood', k)
  })
const goes = {}
for (const [k, text] of [
  ['rain', 'Rain on paper'],
  ['hiss', 'A wet road'],
  ['wind', 'Wind'],
  ['drip', 'Gutters, afterwards'],
  ['crickets', 'Crickets'],
  ['glitter', 'Glitter'],
  ['glide', 'Paper wings'],
  ['polisher', 'The floor polisher'],
  ['snow', 'Snow'],
  ['hall', 'A large hall']
])
  slider('goeson', text, 0, (x) => {
    goes[k] = x
  })
for (const n of [
  'tick',
  'select',
  'back',
  'page',
  'flip',
  'stamp',
  'bank',
  'cap',
  'sharpen',
  'undo',
  'count',
  'go',
  'lap',
  'star',
  'nib',
  'deny',
  'whoosh',
  'draw'
])
  button('ui', n, () => a.ui(n))
let mult = 1
button('ui', 'word: the chain grows (press again and again)', () => {
  mult = (mult % 10) + 1
  if (mult === 1) mult = 2
  a.word(mult)
})

const tunes = {
    gallery: 'The Gallery',
    porto: 'Porto Storto',
    sumi: 'Sumi Pass',
    works: 'The Works',
    blackout: 'Blackout',
    margins: 'The Margins',
    quiet: 'The Quiet Planet',
    issue: 'Issue No. 1',
    fridge: 'The fridge door'
  },
  all = {}
const light = (id) => {
  for (const k in all) all[k].classList.toggle('on', k === id)
}
for (const id in tunes)
  all[id] = button('music', tunes[id], (b) => {
    const on = !b.classList.contains('on')
    light(on ? id : null)
    a.music(on ? id : null)
    now(on ? tunes[id] : 'Ready.')
  })
$('small').onclick = (e) => {
  const c = a.ctx,
    on = e.target.classList.toggle('on')
  e.target.setAttribute('aria-pressed', on)
  if (!small) {
    small = [
      ['highpass', 300],
      ['highpass', 300],
      ['lowpass', 8000]
    ].map(([type, hz]) => {
      const f = c.createBiquadFilter()
      f.type = type
      f.frequency.value = hz
      return f
    })
    small[0].connect(small[1])
    small[1].connect(small[2])
    small[2].connect(c.destination)
  }
  a.out.disconnect()
  a.out.connect(on ? small[0] : c.destination)
}
$('chain').onclick = (e) => {
  chain = (chain + 1) % CHAINS.length
  e.target.classList.toggle('on', chain > 0)
  e.target.textContent = 'Chain ×' + CHAINS[chain]
}
slider('mix', 'Intensity', 0.6, (x) => a.setIntensity(x))
for (const [k, text, v] of [
  ['master', 'Volume, all', 0.85],
  ['music', 'Volume, music', 0.6],
  ['sfx', 'Volume, effects', 0.8]
])
  slider('mix', text, v, (x) => a.setVolumes({ [k]: x }))
