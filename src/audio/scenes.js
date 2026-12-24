// What the sheets and the pencil case asked for: noises that belong to one place or to one moment.
// Each entry is a name: [how many versions, seconds, how it is made].
import { BAR, bounce, chant, creak, dice, glass, hit, huff, late, path, say, Sheet, splinters, swell, TAU, throat, voice } from './sheet.js'
const { sin, exp, max, min, pow, PI } = Math

const STONE = [
    [1, 1],
    [2.31, 0.8],
    [3.9, 0.6],
    [5.7, 0.4]
  ],
  IRON = [
    [1, 1],
    [2.3, 0.7],
    [3.9, 0.5],
    [5.2, 0.3]
  ]
/** Drops that come down on paper: n of them between two moments, thinning out. */
const patter = (s, n, from, to, amp) => {
  for (let i = 0; i < n; i++) {
    const u = pow(s.r(), 1.4)
    s.thump(from + (to - from) * u, amp * s.rnd(0.3, 1) * (1 - 0.6 * u), s.rnd(520, 1000), s.rnd(240, 420), 0.007)
  }
}
/** Everything that stands on the table jumps, and lands again. */
const jumps = (s, n, from, to, amp) => {
  for (let i = 0; i < n; i++) s.struck(from + (to - from) * pow(s.r(), 1.3), amp * s.rnd(0.4, 1), s.rnd(420, 1100), 0.016, BAR, 0.6)
}
/** Wood or rope that is pulled: slips that come faster and louder until it stops. rate and loud are functions of 0..1. */
const strain = (s, at, len, rate, loud, knots) => {
  for (let t = 0; t < len; ) {
    const u = t / len
    for (const [f, g, d] of knots) s.ring(at + t, loud(u) * g * s.rnd(0.6, 1), f * (1 + 0.25 * u), d)
    t += s.rnd(0.85, 1.15) / rate(u)
  }
}

// ---- a chain is cashed in, and its colour runs out over the town. index.js puts the three of them together, see flood()

// Water: a wet edge that runs outwards, paper that drinks, and drops that find their own way
const flood = (s, v) => {
  s.thump(0, 0.45, 116, 64, 0.09)
  s.noise(0, 1.75, 0.95, 190, 0.7, (u) => pow(sin(PI * pow(u, 0.45)), 1.2), 560 + 50 * v)
  s.noise(0.05, 1.6, 0.36, 820, 0.8, (u) => swell(pow(u, 0.6)) * (0.7 + 0.3 * sin(TAU * (5 + v) * u)), 1500)
  s.rasp(
    0.02,
    0.9,
    0.45,
    (u) => 0.09 - 0.05 * u,
    (u) => swell(pow(u, 0.5)),
    0.15
  )
  for (let i = 0; i < 26; i++) {
    const u = pow(s.r(), 0.8)
    s.thump(0.15 + 1.4 * u, 0.13 * s.rnd(0.3, 1) * (1 - 0.5 * u), s.rnd(260, 480), s.rnd(480, 900), 0.012)
  }
  s.soften(2600)
}
// The note in it: D3, moved by playback rate. It opens slowly, like ink in a glass of water
const bloom = (s) => {
  for (const [f, g] of [
    [146.8, 0.8],
    [147.35, 0.55],
    [73.4, 0.3],
    [293.9, 0.7],
    [294.7, 0.45],
    [440.7, 0.34]
  ])
    s.tone(
      0,
      1.9,
      0.4 * g,
      () => f,
      (u) => pow(min(1, u * 9), 1.5) * pow(1 - u, 1.8),
      [1, 0.2, 0.05]
    )
}
// And when it dries: a drop of light, A5
const dew = (s, v) => {
  glass(s, 0, 0.8, 880, 0.26 + 0.06 * v)
  s.noise(0, 0.12, 0.05, 1900, 1.4, swell, 2600)
}
// The brush is pressed on the page
const bank = (s, v) => {
  s.thump(0, 1, 176 - 14 * v, 92, 0.034)
  s.noise(0, 0.07, 0.7, 520, 0.8, hit(1.8), 260)
  s.struck(0.004, 0.5, 430 + 40 * v, 0.018, BAR, 0.5)
  s.rasp(0.02, 0.16, 0.6, (u) => 0.08 * (1 - u), hit(1.2), 0.15)
  s.soften(3600)
  s.room(0.16)
}

// ---- the pencil case

// Shaken twice, and something falls into your hand
const rattle = (s, v) => {
  for (const [at, n, g] of [
    [0, 9, 0.8],
    [0.17 + 0.02 * v, 8, 0.6]
  ]) {
    for (let i = 0; i < n; i++) s.struck(at + 0.11 * s.r(), g * s.rnd(0.3, 1), s.rnd(900, 2000), 0.009, BAR, 0.6)
    s.thump(at + 0.03, 0.5, 240, 170, 0.018)
    s.ring(at + 0.03, 0.25, 640, 0.012)
  }
  s.struck(0.4, 0.9, 1180 + 120 * v, 0.012, BAR, 0.5)
  s.thump(0.4, 0.4, 190, 130, 0.015)
  s.soften(4800)
}
// The creases open one after the other, and then there is a car again, all at once
const unfold = (s, v) => {
  ;[0, 0.09, 0.18, 0.27].forEach((t, i) => {
    s.rasp(t, 0.07, 1.1, () => 0.16 - 0.02 * i, hit(0.8), 0.22)
    s.ring(t, 0.2, 900 - 90 * i + 30 * v, 0.007)
  })
  s.noise(0.2, 0.2, 0.5, 380, 1, swell, 900)
  s.tone(0.4, 0.06, 0.8, (t) => 150 + 3400 * t, hit(0.7))
  s.thump(0.405, 0.9, 150, 84, 0.045)
  s.noise(0.4, 0.05, 0.5, 900, 0.8, hit(2))
  s.struck(0.52, 0.16, 330 + 30 * v, 0.05, IRON, 0.5)
  s.thump(0.55, 0.4, 100, 70, 0.04)
  s.soften(4600)
}
// It lets go, whips back, and lies there
const snap = (s, v) => {
  s.noise(0, 0.006, 1, 2300, 0.7, hit(1))
  s.ring(0, 0.8, 980 + 90 * v, 0.008)
  s.pluck(0, 0.5, 196 + 14 * v, 0.12, 0.6)
  s.noise(0.01, 0.14, 0.7, 1700, 1.3, (u) => pow(1 - u, 0.7) * min(1, u * 8), 480)
  s.rasp(0.02, 0.1, 0.6, (u) => 0.3 * (1 - u), hit(1), 0.25)
  s.thump(0.15, 0.5, 190, 110, 0.02)
  s.rasp(0.15, 0.05, 0.9, () => 0.2, hit(1.4), 0.3)
  s.soften(4800)
}
// A finger on the desk
const tap = (s, v) => {
  s.struck(0, 0.8, 1080 + 130 * v, 0.007, BAR, 0.5)
  s.thump(0, 0.4, 260, 190, 0.008)
}

// ---- the book

// A wooden pipe: a cough of air before every note, and a little air in it all the time
const pipe = (s, at, len, f, g, sag = 0) => {
  s.noise(at, 0.045, 0.45 * g, f * 2.6, 2, hit(1))
  s.noise(at, len, 0.05 * g, f * 2, 3, () => 1)
  s.tone(
    at,
    len,
    0.5 * g,
    (t) => f * (1 - 0.02 * exp(-t * 50) - sag * pow(t / len, 6)),
    (u) => min(1, u * len * 60) * min(1, (1 - u) * len * 25),
    [1, 0.28, 0.2, 0.05, 0.06]
  )
}
// Nine pipes, one after the other every 0.155 s, as they jump in the picture. The first time it is a scale, the second time nearly a tune: a cat plays
const SCALE = [
  [293.7, 329.6, 349.2, 392, 440, 493.9, 523.3, 587.3, 659.3],
  [293.7, 440, 698.5, 659.3, 329.6, 493.9, 784, 698.5, 587.3]
]
const organ = (s, v) => {
  SCALE[v].forEach((f, i) => pipe(s, 0.155 * i, 0.15, f, 0.7))
  // and then it sits down on the keys, and the dog at the bellows runs out of breath
  for (const f of [293.7, 440, 587.3]) pipe(s, 1.42, 1.15, f, 0.5, 0.05)
  s.soften(4200)
  s.room(0.2, 1.3)
}
// Yes, yes, yes, says the class
const honk = (s, at, f, g, len = 0.2) =>
  voice(
    s,
    at,
    len,
    g,
    (t) => f * (t < len * 0.35 ? 0.72 : 1) * (1 - 0.5 * max(0, t / len - 0.75)),
    say([0, 'e', 0.6], [len * 0.33, 'a', 1], [len * 0.7, 'A', 1], [len, 'o', 0]),
    { rough: 0.5, air: 0.12 }
  )
const GEESE = [
  [
    [0, 410],
    [0.27, 470],
    [0.5, 410],
    [0.8, 360]
  ],
  [
    [0, 470],
    [0.16, 360],
    [0.36, 480],
    [0.55, 415],
    [0.74, 470],
    [1.02, 360]
  ],
  [
    [0, 360, 0.42],
    [0.55, 470],
    [0.72, 480]
  ]
]
const geese = (s, v) => {
  for (const [t, f, len] of GEESE[v]) honk(s, t, f * s.rnd(0.98, 1.02), s.rnd(0.7, 1), len ?? s.rnd(0.16, 0.24))
  // and one of them has to stretch its wings
  for (let k = 0; k < 5; k++) s.noise(0.35 + 0.1 * k + 0.1 * v, 0.07, 0.3 * pow(0.85, k), 520, 0.8, swell, 320)
  s.soften(4000)
}
// The hook is knocked out, the beam comes round, the spoon lets go at 0.42 and the weight arrives at 0.55. Then it swings, and complains
const trebuchet = (s, v) => {
  s.struck(0, 0.6, 640, 0.012, BAR, 0.5)
  strain(
    s,
    0.01,
    0.4,
    (u) => 40 + 90 * u,
    (u) => 0.35 * swell(min(1, u * 1.1)),
    [
      [170, 1, 0.03],
      [390, 0.8, 0.018],
      [820, 0.5, 0.008]
    ]
  )
  s.noise(0.04, 0.4, 0.9, 170, 1, late(1.6), 620)
  s.noise(0.4, 0.2, 0.7, 900, 1.2, hit(1.2), 420)
  s.thump(0.55, 1.1, 96, 44, 0.11)
  s.struck(0.55, 0.8, 138 - 10 * v, 0.07, BAR, 0.4)
  jumps(s, 6, 0.6, 1.1, 0.14)
  for (let k = 0; k < 3; k++)
    creak(s, 0.82 + 0.43 * k, 0.3, 0.32 * pow(0.6, k), (u) => 22 + 18 * u, [
      [210 + 30 * v, 0.024],
      [520, 0.014],
      [1000, 0.006]
    ])
  s.soften(3800)
}
// Breathed on, so that it takes; and down it goes. It is thinner than paper and never lies quite flat
const leaf = (s, v) => {
  s.noise(0, 0.42, 0.5, 620 + 50 * v, 0.9, swell, 900)
  for (let i = 0; i < 34; i++) s.ring(0.3 + 0.5 * s.r(), 0.14 * s.rnd(0.3, 1), s.rnd(1900, 3600), s.rnd(0.002, 0.005))
  s.rasp(0.32, 0.4, 0.4, (u) => 0.1 + 0.05 * sin(TAU * 3 * u), swell, 0.2)
  s.noise(0.72, 0.2, 0.3, 1200, 1.2, swell, 760)
  s.soften(4400)
}

// ---- the quiet planet

// One foot of a city, a kilometre away; and up there the shutters and the pans answer
const tread = (s, v) => {
  s.thump(0, 1, 58 - 4 * v, 29, 0.26)
  s.thump(0.02, 0.55, 122, 74, 0.09)
  // the part a phone can play
  for (const [f, g, d] of [
    [247, 0.42, 0.1],
    [392, 0.34, 0.07],
    [587, 0.2, 0.04]
  ])
    s.ring(0.02, g, f - 6 * v, d)
  s.noise(0.01, 0.9, 0.8, 420, 0.8, hit(2.2), 150)
  jumps(s, 8, 0.25, 0.95, 0.12)
  s.soften(1000)
  s.space(0.7, 3, 2.2, 0.4)
  s.fade(0.9)
}
// Fifteen needles, each a little taller than the last, fall on one another: the times and heights are those of src/maps/quiet/life.js
const topple = (s) => {
  s.noise(0.1, 6.3, 0.35, 105, 0.9, (u) => (0.25 + 0.75 * u) * min(1, u * 9) * min(1, (1 - u) * 14), 150)
  let wait = 0
  for (let i = 0; i < 15; i++) {
    const h = 7.5 + 1.45 * i,
      t = wait + 0.7 + 0.022 * h,
      g = 0.4 + 0.035 * i,
      f = 330 * pow(7.5 / h, 0.62)
    // it leans, grinding on its foot, and lands on the next one
    s.noise(wait + 0.1, 0.6, 0.16 * g, 420, 1.4, late(1.4), 260)
    s.struck(t, 1.1 * g, f * s.rnd(0.95, 1.05), 0.04, STONE, 0.3)
    s.thump(t, 0.8 * g, 96 - 2 * i, 46 - i, 0.085)
    s.noise(t, 0.07, 0.7 * g, 1100, 0.6, hit(2.2), 420)
    for (let k = 0; k < 5; k++) s.ring(t + 0.04 + 0.3 * s.r(), 0.16 * g * s.r(), s.rnd(600, 1900), 0.007)
    wait += (h * 0.62 + 1.2) / 33
  }
  // the last one is the gate
  const end = 6.27
  s.thump(end, 1.1, 82, 31, 0.22)
  s.struck(end, 1, 205, 0.07, STONE, 0.3)
  s.noise(end, 0.8, 0.7, 520, 0.7, hit(2), 130)
  for (let i = 0; i < 30; i++) {
    const u = pow(s.r(), 1.6)
    s.ring(end + 0.1 + 1.3 * u, 0.2 * (1 - 0.7 * u) * s.r(), s.rnd(500, 1800), s.rnd(0.005, 0.012))
  }
  s.soften(3000)
  s.space(0.3, 2.2, 1.7, 0.4)
  s.fade(0.6)
}

// ---- weather

// Tyres on a wet road, and what they throw against the sills. A loop
const hiss = (s) => {
  for (const [f, q, g, k] of [
    [2100, 0.6, 0.8, 3],
    [900, 0.7, 0.6, 2],
    [320, 0.8, 0.35, 1]
  ])
    s.noise(0, 4.5, g, f, q, (u) => 0.85 + 0.15 * sin(TAU * k * 1.125 * u + k))
  for (let i = 0; i < 260; i++) s.ring(4.45 * s.r(), 0.2 * pow(s.r(), 2), s.rnd(1100, 2600), 0.003)
  s.soften(3800)
}
// It blows, the wires hum the first notes of the tune, and somewhere a corner of the page has come loose. A loop
const wind = (s) => {
  for (const [f, q, g, k] of [
    [170, 0.9, 1, 1],
    [330, 2.2, 0.7, 2],
    [560, 4, 0.3, 3]
  ])
    s.noise(0, 8.5, g, f, q, (u) => 0.65 + 0.35 * sin(TAU * k * 1.0625 * u + 2 * k))
  for (const [f, g, k] of [
    [146.8, 0.05, 1],
    [220, 0.04, 2],
    [349.2, 0.022, 3]
  ])
    s.tone(
      0,
      8.5,
      g,
      (t) => f * (1 + 0.002 * sin(TAU * 0.7 * t + k)),
      (u) => 0.5 + 0.5 * sin(TAU * k * 1.0625 * u + 4 * k),
      [1, 0.5, 0.3]
    )
  for (const [at, n, rate] of [
    [1.1, 7, 15],
    [3.7, 10, 18],
    [6.4, 6, 13]
  ])
    for (let k = 0; k < n; k++) {
      const t = at + k / (rate * s.rnd(0.9, 1.1))
      s.noise(t, 0.045, 0.45 * swell((k + 0.5) / n), 620, 1, swell, 380)
      s.rasp(t, 0.03, 0.3 * swell((k + 0.5) / n), () => 0.13, swell, 0.2)
    }
  s.soften(2400)
}
// From a gutter, an awning, into a puddle: never two in step. A loop
const DRIPS = [0.3, 1.45, 2.1, 3.35, 4.6, 4.95, 6.3, 7.4, 8.15, 9.1]
const drip = (s) => {
  DRIPS.forEach((t, i) => {
    const g = s.rnd(0.5, 1)
    if (i % 3 === 0)
      for (const [f, a] of [
        [740, 0.6],
        [1190, 0.35],
        [1870, 0.15]
      ])
        s.ring(t, a * g, f * s.rnd(0.97, 1.03), 0.03)
    else if (i % 3 === 1) {
      s.thump(t, 0.6 * g, 230, 160, 0.03)
      s.noise(t, 0.02, 0.3 * g, 900, 0.9, hit(1.5))
    } else s.thump(t, 0.6 * g, 480, s.rnd(1000, 1350), 0.018)
    s.ring(t, 0.2 * g, s.rnd(520, 680), 0.008)
  })
  s.space(0.25, 1.2, 1, 0.4)
}
// Three of them, a good way off, and every one is sure that the other two are out of time. Now and then a frog agrees. A loop
const crickets = (s) => {
  for (const [f, gap, at, g] of [
    [3150, 1.12, 0.1, 1],
    [3420, 1.43, 0.45, 0.6],
    [2880, 0.96, 0.8, 0.45]
  ])
    for (let t = at; t < 9.2; t += gap * s.rnd(0.94, 1.06))
      for (let k = 0; k < 4; k++) s.ring(t + 0.034 * k, 0.3 * g * (0.6 + 0.13 * k), f, 0.007)
  for (const [at, g] of [
    [3.2, 1],
    [3.62, 0.8],
    [7.7, 0.9]
  ])
    for (let k = 0; k < 9; k++) {
      s.ring(at + k / 46, 0.5 * g * swell((k + 1) / 11), 236 + 5 * k, 0.012)
      s.ring(at + k / 46, 0.25 * g * swell((k + 1) / 11), 560 + 12 * k, 0.006)
    }
  s.space(0.5, 1.4, 1.6, 0.35)
}
// Hardly there: glitter that lands on glitter. A loop
const glitter = (s) => {
  for (let i = 0; i < 54; i++) s.ring(6.4 * s.r(), 0.5 * pow(s.r(), 2.2), s.rnd(1900, 3900), s.rnd(0.008, 0.05))
  for (const [t, f] of [
    [0.9, 1174.7],
    [2.6, 1760],
    [4.1, 1480],
    [5.5, 2349.3]
  ])
    glass(s, t, 0.12, f, 0.2)
}
// On its way up, and a little out of breath at the top
const whistle = (s, v) => {
  s.tone(
    0,
    1.05,
    0.5,
    (t) => (430 + 55 * v) * pow(3.1, pow(t / 1.05, 0.8)) + 12 * sin(TAU * 13 * t),
    (u) => min(1, u * 8) * pow(1 - u, 0.6),
    [1, 0.12]
  )
  s.noise(0, 1.05, 0.3, 900, 1.6, (u) => (0.4 + 0.6 * u) * min(1, (1 - u) * 8), 1900)
  s.soften(4000)
}

// ---- the dragon

// A brush as wide as a road goes by: wet at the front, and dry at the end, when the bristles part
const inkrush = (s, v) => {
  const by = (u) => pow(sin(PI * pow(u, 0.62)), 1.3)
  s.noise(0, 2, 1, 760 - 60 * v, 0.8, by, 190)
  s.noise(0, 1.2, 0.5, 240, 1.4, (u) => swell(u) * (0.7 + 0.3 * sin(TAU * 9 * u)), 150)
  s.rasp(
    0.65,
    1.3,
    1.5,
    (u) => 0.22 - 0.15 * u,
    (u) => swell(pow(u, 0.7)),
    0.22
  )
  for (let k = 0; k < 4; k++) s.rasp(1.05 + 0.2 * k + 0.05 * s.r(), 0.12, 0.8 - 0.17 * k, () => 0.12 - 0.02 * k, swell, 0.2)
  patter(s, 12, 0.6, 1.9, 0.16)
  s.soften(3200)
}
// The breath before it. The second time it is a matter of seconds
const gasp = (k) => (s) => {
  huff(s, 0, 0.38, 0.75, 420 * k, 1250 * k)
  voice(s, 0.04, 0.34, 0.55, (t) => (96 + 150 * t) * k, chant([0, 'o', 0.2], [0.12, 'a', 0.8], [0.3, 'a', 1], [0.34, 'a', 0]), {
    rough: 0.3,
    air: 0.5
  })
  s.soften(2800)
  s.space(0.25, 1.1, 1.6, 0.45)
  s.fade(0.2)
}
const sneeze = (s) => {
  s.noise(0, 0.05, 0.9, 2100, 0.7, hit(0.7), 1500)
  s.noise(0.03, 0.36, 1, 1500, 0.6, hit(1.3), 420)
  s.thump(0.03, 1.2, 110, 40, 0.14)
  voice(s, 0.05, 0.44, 0.9, (t) => 168 - 210 * t, chant([0, 'i', 0.5], [0.09, 'u', 1], [0.44, 'u', 0]), { rough: 0.6, air: 0.25 })
  patter(s, 46, 0.3, 1.4, 0.42)
  s.soften(3600)
  s.space(0.25, 1.3, 1.7, 0.45)
  s.fade(0.3)
}
// Ge-ko. It is made of stone, and it has seen dragons before
const croak = (s) => {
  for (const [at, len, f0, f1, g] of [
    [0, 0.17, 50, 66, 0.8],
    [0.25, 0.32, 62, 42, 1]
  ]) {
    s.ring(at, 0.6 * g, 940, 0.006)
    for (let t = 0; t < len; ) {
      const u = t / len,
        e = g * swell(min(1, 0.1 + u))
      for (const [f, a, d] of [
        [188, 1, 0.022],
        [402, 0.8, 0.014],
        [760, 0.5, 0.008],
        [1430, 0.18, 0.004]
      ])
        s.ring(at + t, a * e, f * (at ? 1.05 - 0.22 * u : 0.95 + 0.2 * u), d)
      t += 1 / (f0 + (f1 - f0) * u)
    }
  }
  s.room(0.25, 1.6)
}
// Up the brush, faster and faster, and then there is no more
const inkup = (s) => {
  s.noise(0, 0.9, 1, 210, 1.6, (u) => pow(u, 1.5), 2300)
  s.tone(
    0,
    0.9,
    0.35,
    (t) => 70 * pow(9, pow(t / 0.9, 1.7)),
    (u) => pow(u, 1.3),
    [1, 0.4, 0.2]
  )
  for (let t = 0.05; t < 0.88; ) {
    s.thump(t, 0.5 * t, 300 + 900 * t, 500 + 1300 * t, 0.006)
    t += 0.075 - 0.062 * t
  }
}
// Stone, thick paper, and the table under both of them
const seal = (s) => {
  s.thump(0, 1.3, 104, 38, 0.13)
  s.struck(0, 1.3, 268, 0.045, STONE, 0.3)
  s.noise(0, 0.08, 1.3, 900, 0.6, hit(2), 400)
  for (const [f, g, d] of [
    [92, 0.6, 0.2],
    [171, 0.5, 0.13],
    [263, 0.35, 0.08],
    [398, 0.2, 0.05]
  ])
    s.ring(0.012, g, f, d)
  jumps(s, 7, 0.2, 0.75, 0.16)
  s.soften(3400)
  s.room(0.2, 1.8)
}
// One great crack, and then nine beams, one after the other
const timber = (s) => {
  s.noise(0, 0.05, 1, 1500, 0.6, hit(2), 600)
  s.struck(0, 1, 165, 0.09, BAR, 0.4)
  s.thump(0, 1, 120, 52, 0.09)
  splinters(s, 26, 0.35, 0.5, 1300)
  for (let i = 0; i < 9; i++) {
    const t = 0.26 + 0.155 * i + 0.03 * s.rnd(),
      f = s.rnd(130, 290)
    s.struck(t, 0.7 * s.rnd(0.6, 1), f, 0.07, BAR, 0.5)
    s.thump(t, 0.45, f * 0.9, f * 0.45, 0.04)
    bounce(s, t + 0.09, 0.07, 2, (at, g) => s.struck(at, 0.25 * g, f * 1.3, 0.03, BAR, 0.5))
  }
  s.soften(4200)
}
// A mountain, asleep. In: the rocks tremble a little. Out: a long breath, and at the end of it the nose whistles
const snore = (s) => {
  throat(s, 0.1, 1.5, path(0, 30, 0.5, 38, 1, 33), (u) => [150 + 60 * swell(u), 380, 900], { air: 0.5, soft: 0.1 })
  s.noise(0.1, 1.6, 0.5, 210, 1, swell, 340)
  s.noise(2, 1.9, 0.55, 300, 0.9, (u) => sin(PI * pow(u, 0.6)), 150)
  s.tone(3, 0.85, 0.08, (t) => 640 - 90 * t + 10 * sin(TAU * 5 * t), swell)
  s.soften(1300)
  s.space(0.6, 3, 2, 0.4)
  s.fade(0.6)
}
// Tighter, and tighter, and
const squeeze = (s) => {
  strain(
    s,
    0,
    1,
    (u) => 13 + 80 * u * u,
    (u) => 0.25 + 0.75 * pow(u, 1.3),
    [
      [230, 1, 0.024],
      [540, 0.8, 0.014],
      [1080, 0.5, 0.007]
    ]
  )
  s.noise(0, 1, 0.3, 420, 1.6, late(1.6), 900)
}

// ---- the city with the power out

// A fat pop, and the hum of everything goes down the drain
const fuse = (s) => {
  s.noise(0, 0.03, 1, 1900, 0.6, hit(1.5))
  s.thump(0, 1.2, 210, 60, 0.05)
  s.ring(0, 0.5, 340, 0.03)
  s.noise(0, 0.18, 0.4, 700, 0.8, hit(2), 300)
  s.tone(
    0.05,
    1.2,
    0.5,
    (t) => 110 * pow(0.22, pow(t / 1.2, 0.9)),
    (u) => pow(1 - u, 0.8),
    [0.5, 1, 0.35, 0.5, 0.2, 0.2]
  )
  s.soften(4200)
}
// Rubber, clunk, and there is something in it
const plug = (s) => {
  s.tone(0, 0.24, 0.3, (t) => 520 + 900 * t + 40 * sin(TAU * 38 * t), swell, [1, 0.5, 0.3, 0.2])
  s.noise(0.02, 0.2, 0.25, 760, 2, swell, 1200)
  s.thump(0.3, 1.2, 130, 50, 0.07)
  s.struck(0.3, 0.7, 196, 0.04, IRON, 0.4)
  s.ring(0.335, 0.4, 520, 0.01)
  s.tone(
    0.34,
    0.48,
    0.4,
    () => 55,
    (u) => min(1, u * 10) * (1 - u),
    [0.5, 1, 0.3, 0.5, 0.2]
  )
  s.soften(3800)
}
// A noodle as long as a street, and then a small noise of satisfaction
const slurp = (s, v) => {
  s.noise(0, 1.32, 1, 430, 2.2, (u) => (0.35 + 0.65 * u) * (0.6 + 0.4 * sin(TAU * (22 * u + 10 * u * u))) * min(1, u * 8), 1400 + 150 * v)
  s.tone(
    0.05,
    1.25,
    0.2,
    (t) => 170 + 300 * pow(t / 1.25, 1.6) + 20 * sin(TAU * 21 * t),
    (u) => min(1, u * 6),
    [1, 0.5, 0.25]
  )
  s.thump(1.33, 0.8, 260, 900, 0.018)
  s.noise(1.33, 0.03, 0.5, 1100, 1, hit(1))
  voice(s, 1.45, 0.25, 0.3, (t) => 200 - 120 * t, chant([0, 'm', 0.5], [0.08, 'm', 1], [0.25, 'm', 0]), { air: 0.05 })
  s.soften(3400)
}
// Two strokes with the heel
const tram = (s, v) => {
  ;[0, 0.19 - 0.02 * v].forEach((t, i) => {
    for (const [m, g, d] of [
      [1, 1, 0.13],
      [2.02, 0.35, 0.07],
      [2.74, 0.45, 0.05],
      [4.3, 0.2, 0.02]
    ])
      s.ring(t, g * (i ? 0.9 : 1), 880 * m, d)
    s.noise(t, 0.005, 0.5, 2400, 0.8, hit(1))
    s.thump(t, 0.3, 300, 200, 0.01)
  })
  s.soften(5200)
}
const zap = (s, v) => {
  for (let t = 0; t < 0.24; ) {
    const g = s.rnd(0.3, 1) * (1 - t / 0.3)
    s.noise(t, s.rnd(0.003, 0.012), g, s.rnd(1300, 3200), 0.9, hit(0.8))
    s.ring(t, 0.5 * g, s.rnd(380, 900), 0.003)
    t += s.rnd(0.003, 0.02 + 0.008 * v)
  }
  s.tone(0, 0.22, 0.2, () => 110, hit(0.6), [0.3, 1, 0.4, 0.7, 0.3, 0.4])
  s.soften(5000)
}

// ---- the compasses

// An old one: it has to be wound up before it can be alarmed. Two notes, a long way off
const siren = (s) => {
  const f = path(0, 110, 0.3, 440, 0.54, 440, 0.62, 329.6, 0.9, 329.6, 1, 250)
  s.tone(
    0,
    1.5,
    0.6,
    (t) => f(t / 1.5) * (1 + 0.004 * sin(TAU * 9 * t)),
    (u) => min(1, u * 5) * min(1, (1 - u) * 7),
    [1, 0.7, 0.5, 0.35, 0.22, 0.14]
  )
  s.noise(0, 1.5, 0.14, 420, 1.2, swell, 640)
  s.soften(1500)
  s.space(0.6, 2, 2, 0.4)
  s.fade(0.4)
}
// Out of thick paper: it holds, it holds, it does not hold
const cork = (s) => {
  s.tone(0, 0.24, 0.3, (t) => 640 + 1900 * t + 50 * sin(TAU * 60 * t), late(0.8), [1, 0.5, 0.3])
  s.rasp(0, 0.24, 0.7, (u) => 0.08 + 0.12 * u, late(1), 0.2)
  s.thump(0.26, 1.2, 170, 430, 0.03)
  s.noise(0.26, 0.05, 0.6, 800, 0.8, hit(1.6))
  s.thump(0.262, 0.6, 120, 80, 0.04)
  s.soften(4000)
}
// Through the page, and into the table
const pierce = (s) => {
  s.rasp(0, 0.12, 2.6, (u) => 0.45 - 0.2 * u, hit(0.7), 0.3)
  s.noise(0, 0.1, 0.7, 1700, 0.7, hit(1), 700)
  s.thump(0.09, 1.2, 128, 60, 0.07)
  s.struck(0.09, 0.8, 188, 0.045, BAR, 0.4)
  for (let i = 0; i < 9; i++) s.ring(0.16 + 0.35 * s.r(), 0.14 * s.r(), s.rnd(900, 2200), 0.005)
  s.soften(4400)
}
// Graphite as thick as a tree. Pieces begun every 0.7 s are one line: the ends are cut to fit
const lead = (s, v) => {
  const edge = (u) => min(1, u * 36, (1 - u) * 36)
  s.rasp(0, 0.72, 2.2, (u) => 0.085 + 0.018 * sin(TAU * (2 * u + v / 3)), edge, 0.13)
  s.noise(0, 0.72, 0.5, 210 + 12 * v, 1.1, edge)
  s.noise(0, 0.72, 0.16, 900, 0.9, edge)
  for (let t = 0.03; t < 0.68; t += s.rnd(0.025, 0.05)) s.ring(t, 0.12 * s.r(), s.rnd(260, 520), 0.012)
  s.soften(2800)
}
// It takes a second to come down, and then it is there everywhere at once
const cutout = (s) => {
  s.noise(0, 1, 0.55, 260, 1, (u) => pow(u, 1.4) * min(1, (1 - u) * 14), 120)
  s.noise(1, 0.16, 1, 900, 0.6, hit(1.6), 300)
  s.thump(1, 1.2, 128, 58, 0.08)
  s.struck(1, 0.5, 210, 0.05, BAR, 0.4)
  s.rasp(1.02, 0.16, 0.8, (u) => 0.12 * (1 - u), hit(1.2), 0.15)
  s.noise(1.05, 0.35, 0.3, 380, 0.8, hit(1.3), 200)
  s.soften(3400)
}
// The rope is gone, and the arm nods: yes, yes, yes ... yes ... yes
const sproing = (s) => {
  s.noise(0, 0.01, 1, 2400, 0.7, hit(1))
  s.ring(0, 0.7, 1180, 0.012)
  s.pluck(0, 0.5, 146.8, 0.3, 0.7)
  const { o, sr } = s
  for (let i = 0, p = 0, w = 0; i < min(o.length, 1.8 * sr); i++) {
    const t = i / sr
    w += (3 + 13 * exp(-t * 1.6)) / sr
    p += (196 * (1 + 0.16 * exp(-t * 1.1) * sin(TAU * w))) / sr
    o[i] +=
      0.5 *
      exp(-t * 1.9) *
      min(1, t * 300) *
      (sin(TAU * p) + 0.45 * sin(TAU * 2.76 * p) * exp(-t * 3) + 0.2 * sin(TAU * 5.4 * p) * exp(-t * 7))
  }
  s.soften(4400)
}
// One iron leg is put down: a single stroke of the machine (voices.js), for whoever walks
const clank = (s, v) => {
  s.struck(
    0,
    0.7,
    [118, 98, 108][v],
    0.1,
    [
      [1, 1],
      [2.3, 0.8],
      [3.9, 0.7],
      [5.2, 0.4],
      [7.7, 0.2]
    ],
    0.5
  )
  s.noise(0.09, 0.24, 0.2, 680, 0.9, hit(1.2), 1100)
  for (const k of [0, 1]) s.ring(0.2 + 0.07 * k, 0.14, 620 + 50 * k + 20 * v, 0.012)
  s.soften(3600)
}
const squeak = (s, v) => {
  strain(
    s,
    0.02,
    0.26,
    (u) => 120 + 60 * u,
    (u) => 0.6 * swell(min(1, 0.1 + 0.95 * u)),
    [
      [690 + 60 * v, 1, 0.012],
      [1390 + 90 * v, 0.35, 0.006]
    ]
  )
  s.thump(0.02, 0.15, 180, 140, 0.015)
}

// ---- the cat, who is as big as a house

// MIAAAOOO. It was asleep
const miao = (s) => {
  throat(
    s,
    0,
    1.85,
    path(0, 92, 0.18, 178, 0.45, 196, 0.72, 158, 1, 78),
    (u) => [path(0, 180, 0.2, 340, 0.5, 620, 0.8, 480, 1, 210)(u), path(0, 1500, 0.22, 1700, 0.5, 1080, 0.8, 760, 1, 460)(u), 2100],
    { air: 0.12, purr: path(0, 0.7, 0.2, 0.15, 0.7, 0.25, 1, 0.7), soft: 0.16 }
  )
  s.soften(3000)
  s.space(0.22, 1.3, 1.5, 0.45)
  s.fade(0.3)
}
// A paw comes through the air. This is the warning
const swish = (s, v) => {
  s.noise(0, 0.25, 1, 420 + 60 * v, 1.1, (u) => sin(PI * pow(u, 1.5)), 1500)
  s.noise(0, 0.25, 0.5, 170, 1, (u) => sin(PI * pow(u, 1.3)), 420)
}
// Ek-ek-ek: there is a bird on the other side of the window
const chatter = (s, v) => {
  for (let k = 0, t = 0.02; k < 9 - v; k++) {
    const f = 205 + 12 * (k % 3) + 8 * v
    voice(s, t, 0.055, 0.8 * s.rnd(0.7, 1), (q) => f * (1.12 - 2.6 * q), say([0, 'e', 0.8], [0.02, 'e', 1], [0.055, 'e', 0]), {
      rough: 0.6,
      air: 0.3
    })
    s.ring(t, 0.3, 620, 0.006)
    t += k === 3 ? 0.21 : 0.093 + 0.012 * s.rnd()
  }
  s.soften(3400)
}
// The point of a pencil as tall as a lighthouse: wood, and then graphite rolling away
const crack = (s) => {
  s.noise(0, 0.03, 1, 1800, 0.7, hit(1.6), 700)
  s.struck(0, 1, 262, 0.05, BAR, 0.4)
  s.thump(0, 0.9, 170, 70, 0.05)
  splinters(s, 12, 0.16, 0.5, 1300)
  bounce(s, 0.2, 0.12, 4, (at, g) => {
    s.struck(at, 0.5 * g, 820, 0.012, BAR, 0.5)
    s.thump(at, 0.35 * g, 220, 150, 0.014)
  })
  s.rasp(0.2, 0.3, 0.5, (u) => 0.09 * (1 - u), hit(1), 0.16)
  s.soften(4400)
}
// Stones with bells in them
const campanile = (s) => {
  s.noise(0, 1.5, 0.35, 130, 0.9, (u) => min(1, u * 6) * pow(1 - u, 0.8), 90)
  for (let i = 0; i < 13; i++) {
    const t = 1.35 * pow(i / 13, 0.85) + 0.05 * s.r(),
      g = s.rnd(0.45, 1)
    s.struck(t, 0.6 * g, s.rnd(210, 380), 0.03, STONE, 0.4)
    s.thump(t, 0.8 * g, 92, 46, 0.075)
    s.noise(t, 0.06, 0.6 * g, 1100, 0.6, hit(2.3), 420)
  }
  for (const [t, f, g] of [
    [0.12, 220, 1],
    [0.62, 293.7, 0.8],
    [1.18, 220, 0.6]
  ])
    for (const [m, a, d] of [
      [1, 0.6, 0.45],
      [1.2, 0.5, 0.35],
      [2, 0.7, 0.28],
      [3.01, 0.25, 0.12]
    ])
      s.ring(t, 0.5 * a * g, f * m, d)
  s.soften(3400)
  s.fade(0.5)
}
// Cross. And then it is wet as well
const spit = (s, v) => {
  s.noise(0, 0.5, 1, 1500 + 120 * v, 0.9, (u) => min(1, u * 12) * pow(1 - u, 0.7), 1900)
  s.noise(0, 0.5, 0.5, 640, 1, (u) => min(1, u * 10) * pow(1 - u, 0.8), 820)
  s.noise(0.52, 0.03, 0.9, 900, 0.8, hit(1))
  s.thump(0.52, 0.5, 150, 100, 0.02)
  patter(s, 9, 0.54, 0.76, 0.3)
  s.soften(3800)
}
// Terracotta: it slides, it thinks about it, it goes
const tiles = (s, v) => {
  s.rasp(
    0,
    0.6,
    1,
    (u) => 0.05 + 0.1 * u,
    (u) => 0.3 + 0.7 * u,
    0.2
  )
  for (let i = 0; i < 17; i++) {
    const t = 0.1 + 0.95 * pow(i / 17, 0.75) + 0.03 * s.r(),
      f = s.rnd(560, 980),
      g = s.rnd(0.35, 1) * (0.5 + 0.5 * min(1, t * 2))
    s.struck(t, 0.6 * g, f * (1 - 0.05 * v), 0.016, STONE, 0.5)
    s.noise(t, 0.02, 0.4 * g, 1700, 0.9, hit(1.6))
  }
  s.thump(0.95, 0.5, 130, 70, 0.04)
  s.soften(4400)
}
// Canvas, stretched on a frame
const boing = (s, v) => {
  const { o, sr } = s,
    f = [174.6, 196][v]
  s.thump(0, 0.6, 130, 78, 0.04)
  s.noise(0, 0.08, 0.6, 620, 0.8, hit(1.6), 300)
  for (let i = 0, p = 0; i < min(o.length, 0.42 * sr); i++) {
    const t = i / sr
    p += (f * (1 + 0.9 * t + 0.1 * exp(-t * 9) * sin(TAU * 17 * t))) / sr
    o[i] += 0.7 * exp(-t * 7) * min(1, t * 200) * (0.7 * sin(TAU * p) + 0.7 * sin(TAU * 2 * p) + 0.4 * sin(TAU * 3 * p))
  }
}

// ---- issue no. 1

// Through a page of newsprint as big as a house, with the air that was behind it
const burst = (s, v) => {
  s.noise(0, 0.5, 0.9, 260 + 30 * v, 0.8, (u) => min(1, u * 14) * pow(1 - u, 1.4), 620)
  s.thump(0, 0.8, 110, 56, 0.06)
  const len = 0.26 + 0.04 * v
  s.rasp(
    0,
    len,
    2,
    (u) => 0.34 - 0.18 * u,
    (u) => min(1, u * 20) * pow(1 - u, 0.6) * (0.55 + 0.45 * sin(TAU * (6 + v) * u)),
    0.26
  )
  // and the pieces flap away
  for (let k = 0; k < 4; k++) s.noise(0.3 + 0.085 * k + 0.02 * s.r(), 0.07, 0.42 - 0.09 * k, 620 + 60 * v, 0.9, swell, 340)
  s.soften(3600)
}
// Ka-chunk, and a sheet slides out
const press = (s) => {
  s.struck(0, 0.6, 420, 0.014, IRON, 0.5)
  s.thump(0, 0.5, 170, 110, 0.02)
  s.thump(0.11, 1.3, 118, 48, 0.07)
  s.struck(0.11, 1.1, 226, 0.045, IRON, 0.3)
  s.noise(0.11, 0.05, 0.7, 900, 0.8, hit(1.6), 420)
  s.noise(0.2, 0.34, 0.45, 900, 0.9, (u) => min(1, u * 9) * (1 - u), 1500)
  s.rasp(0.2, 0.3, 0.4, () => 0.12, swell, 0.18)
  s.soften(4200)
}
// Somebody has something to say about this. Ding
const type = (s, v) => {
  for (let k = 0, t = 0; k < 3 + (v & 1); k++) {
    s.struck(t, 0.8 * s.rnd(0.7, 1), 760 + 90 * s.r(), 0.006, IRON, 0.5)
    s.thump(t, 0.4, 210, 140, 0.01)
    t += 0.062 + 0.02 * s.r()
  }
  s.ring(0.27, 0.32, 2349.3, 0.05)
  s.ring(0.27, 0.1, 2349.3 * 1.96, 0.02)
  s.soften(5200)
}
// An opera hat, the size of a tower: spring, cloth, and it stands
const hat = (s) => {
  s.pluck(0, 0.6, 110, 0.25, 0.5)
  s.tone(0, 0.3, 0.5, (t) => 90 + 900 * t + 40 * sin(TAU * 26 * t), hit(0.7), [1, 0.5, 0.3])
  s.noise(0.08, 0.42, 0.9, 300, 0.9, late(1.2), 900)
  for (let k = 0; k < 5; k++) s.ring(0.12 + 0.075 * k, 0.3, 300 + 60 * k, 0.02)
  s.thump(0.5, 1.3, 104, 44, 0.12)
  s.noise(0.5, 0.2, 0.8, 520, 0.7, hit(1.8), 180)
  s.struck(0.5, 0.4, 156, 0.06, BAR, 0.4)
  s.noise(0.62, 0.3, 0.25, 420, 0.9, swell, 260)
  s.soften(3200)
}
// One sheet, as heavy as a carpet, goes over the road from one side to the other
const turnpage = (s) => {
  s.noise(0, 2.1, 0.7, 170, 0.9, (u) => pow(sin(PI * pow(u, 1.2)), 1.2), 460)
  s.rasp(
    0.1,
    2,
    1.1,
    (u) => 0.05 + 0.13 * sin(PI * u),
    (u) => swell(u) * (0.6 + 0.4 * sin(TAU * (4 * u + 3 * u * u))),
    0.16
  )
  for (let k = 0; k < 5; k++) s.noise(0.5 + 0.28 * k, 0.16, 0.3, 420 + 40 * k, 0.9, swell, 260)
  s.noise(2.05, 0.4, 0.9, 620, 0.7, hit(1.5), 160)
  s.thump(2.06, 1, 92, 46, 0.1)
  s.rasp(2.1, 0.3, 0.7, (u) => 0.1 * (1 - u), hit(1.2), 0.15)
  s.soften(2800)
}
// Six knights fall over, politely, one after the other; and somebody's helmet goes on
const clatter = (s) => {
  for (let i = 0, t = 0.02, gap = 0.22; i < 6; i++) {
    const f = s.rnd(250, 340)
    s.struck(t, 0.8, f, 0.055, IRON, 0.5)
    s.struck(t + 0.02, 0.4, f * 2.1, 0.03, IRON, 0.5)
    s.noise(t, 0.012, 0.5, 2000, 0.8, hit(1.5))
    s.thump(t, 0.4, 130, 84, 0.03)
    t += gap
    gap *= 0.8
  }
  // round, and round, and flat
  for (let t = 0.95, gap = 0.13; gap > 0.012; ) {
    s.struck(t, 0.4 * pow(gap / 0.13, 0.5), 520, 0.03, IRON, 0.5)
    t += gap
    gap *= 0.84
  }
  s.soften(4200)
}
const coins = (s) => {
  s.struck(0, 0.6, 340, 0.02, STONE, 0.4)
  for (let i = 0; i < 42; i++) {
    const u = pow(s.r(), 1.3),
      f = s.rnd(1500, 2900)
    s.ring(0.03 + 0.68 * u, 0.4 * s.rnd(0.3, 1) * (1 - 0.6 * u), f, 0.022)
    s.ring(0.03 + 0.68 * u, 0.16 * (1 - 0.6 * u), f * 1.52, 0.012)
  }
  s.soften(5000)
}
// Marble does not like to be shouted at
const shush = (s) => {
  s.noise(0, 0.56, 1, 1500, 1, (u) => min(1, u * 9) * min(1, (1 - u) * 4), 1250)
  s.noise(0, 0.56, 0.4, 700, 1.2, (u) => min(1, u * 7) * min(1, (1 - u) * 4), 620)
  s.tone(0.02, 0.5, 0.06, (t) => 233 - 30 * t + 6 * sin(TAU * 9 * t), swell, [1, 0.8, 0.7, 0.6, 0.4, 0.3])
  s.soften(3800)
}
// Mum?
const peep = (s) => {
  s.tone(
    0.02,
    0.32,
    0.7,
    (t) => 780 - 240 * swell(min(1, t / 0.18)) + 1700 * pow(max(0, t - 0.12), 1.2),
    (u) => min(1, u * 9) * min(1, (1 - u) * 5),
    [1, 0.35, 0.12]
  )
  s.noise(0.02, 0.3, 0.16, 900, 1.5, swell, 1500)
  s.soften(4000)
}

// ---- the gallery

// The guard, asleep in his chair. In with a rattle, out through the lips
const doze = (s, v) => {
  for (let t = 0.1; t < 1.15; ) {
    const u = (t - 0.1) / 1.05,
      g = sin(PI * u)
    s.thump(t, 0.6 * g, 118 + 10 * v, 84, 0.011)
    s.ring(t, 0.4 * g, 430 + 40 * v, 0.008)
    s.noise(t, 0.02, 0.4 * g, 700, 1.2, hit(1.4))
    t += s.rnd(0.9, 1.1) / (27 + 5 * v)
  }
  s.noise(0.1, 1.05, 0.2, 620, 1.2, swell, 900)
  s.noise(1.6, 0.9, 0.35, 520, 1, (u) => sin(PI * pow(u, 0.6)), 330)
  for (let k = 0; k < 6 - v; k++) s.thump(1.66 + 0.055 * k, 0.2 * pow(0.8, k), 210, 150, 0.01)
  s.soften(3000)
}
// Head first into something deep: the light goes, the ears close, and what is left of the air goes up past them
const dive = (s, v) => {
  s.noise(0, 0.3, 1, 1300, 0.7, hit(1.3), 420)
  s.thump(0.01, 1.1, 170, 52, 0.11)
  s.noise(0.05, 1.45, 0.8, 520, 0.9, (u) => min(1, u * 12) * pow(1 - u, 1.1), 110)
  s.tone(0.05, 1.4, 0.3, (t) => 150 - 62 * t, hit(1), [1, 0.4])
  for (let i = 0; i < 34; i++) {
    const t = 0.16 + 1.2 * pow(s.r(), 0.9),
      f = s.rnd(210, 420) + 60 * v
    s.thump(t, 0.34 * s.rnd(0.3, 1) * (1.5 - t), f, f * 2.3, 0.016)
  }
  s.soften(2600)
}
// Up, up, and pop: there is air again
const emerge = (s) => {
  for (let i = 0; i < 16; i++) {
    const t = 0.26 * pow(i / 16, 0.8)
    s.thump(t, 0.2 + 1.2 * t, 260 + 1500 * t, 480 + 2400 * t, 0.009)
  }
  s.thump(0.28, 1.1, 160, 520, 0.028)
  s.noise(0.28, 0.05, 0.7, 1000, 0.8, hit(1.4))
  s.noise(0.3, 0.45, 0.6, 1500, 0.7, hit(1.6), 700)
  patter(s, 22, 0.34, 0.85, 0.32)
  s.soften(3800)
}
// Fifteen pieces of marble, each 0.115 s after the last, and the end of the row lies down flat
const dominoes = (s) => {
  for (let i = 0; i < 15; i++) {
    const t = 0.4 + 0.115 * i,
      f = 430 + 60 * sin(1.9 * i)
    s.struck(t, 0.55 + 0.02 * i, f, 0.026, STONE, 0.4)
    s.thump(t, 0.4, 150, 88, 0.024)
    s.noise(t, 0.02, 0.35, 1200, 0.8, hit(1.8))
  }
  s.thump(2.23, 1, 116, 56, 0.07)
  s.struck(2.23, 0.9, 268, 0.05, STONE, 0.3)
  s.noise(2.23, 0.12, 0.7, 700, 0.7, hit(2), 260)
  s.soften(3600)
  s.space(0.2, 1.8, 1.8, 0.4)
  s.fade(0.4)
}
// Brass on a long wire, once at the bottom of every swing
const pendulum = (s, v) => {
  s.ring(0, 0.7, 540 + 30 * v, 0.02)
  s.ring(0, 0.3, 1290, 0.009)
  s.thump(0, 0.5, 170, 120, 0.016)
  s.noise(0.01, 0.16, 0.1, 420, 1.2, swell, 260)
}
// The big lights: a row of switches as large as doors, and none of them quite ready
const lamps = (s) => {
  for (const [t, f, g] of [
    [0, 1, 1],
    [0.15, 0.94, 0.75],
    [0.27, 1.06, 0.85],
    [0.46, 0.97, 0.8],
    [0.6, 1.03, 0.9],
    [0.82, 0.9, 1]
  ]) {
    s.thump(t, 0.9 * g, 140 * f, 62, 0.05)
    s.struck(t, 0.6 * g, 305 * f, 0.03, IRON, 0.4)
    s.noise(t, 0.02, 0.5 * g, 1500, 0.8, hit(1.5))
    s.tone(
      t,
      1.35 - t,
      0.05 * g,
      () => 110 * f,
      (u) => min(1, u * 12) * pow(1 - u, 0.5),
      [0.6, 1, 0.3, 0.5]
    )
  }
  s.soften(3600)
  s.space(0.35, 2.2, 2.2, 0.4)
  s.fade(0.5)
}
// A small motor, and a large brush that has the whole night. A loop
const polisher = (s) => {
  s.tone(
    0,
    4.5,
    0.3,
    (t) => 98 * (1 + 0.006 * sin(TAU * 0.5 * t)),
    (u) => 0.85 + 0.15 * sin(TAU * 9 * u),
    [1, 0.6, 0.45, 0.25, 0.2, 0.1]
  )
  s.noise(0, 4.5, 0.5, 620, 0.8, (u) => 0.55 + 0.45 * sin(TAU * 13.5 * u))
  s.noise(0, 4.5, 0.25, 1300, 1, (u) => 0.55 + 0.45 * sin(TAU * 13.5 * u + 2))
  s.soften(2400)
}

// ---- the gallery at night: the whole minute of it, one ear at a time. It is a layer of the music, drawn here because it would be a big file for a pair of
// shoes. What happens when is written in tools/audio/pieces/gallery.py, and the two agree

const ROOM = 65, // seconds in the buffer: one bar to begin with, a round of a minute, and a little more
  BEAT = 60 / 96,
  LOUD = 0.34 // beside the piano and the radio, which are files
/** Leather on parquet: a heel, and then the rest of the shoe. */
const heel = (s, at, g) => {
  s.struck(
    at,
    g,
    148 * s.rnd(0.98, 1.02),
    0.022,
    [
      [1, 1],
      [1.575, 0.7],
      [3.46, 0.35],
      [8.38, 0.12]
    ],
    0.75
  )
  s.noise(at, 0.03, 0.14 * g, 1300, 0.9, hit(3))
  s.noise(at + 0.075, 0.06, 0.2 * g, 700, 0.9, hit(1.8))
}
/** What the guard hums when nobody is listening: [beat, notes as [hertz, beats]]. */
const HUM = [
  [
    23,
    [
      [220, 0.5],
      [261.6, 0.5],
      [293.7, 1.5],
      [220, 2.5]
    ]
  ],
  [
    32,
    [
      [293.7, 1.5],
      [349.2, 1.5],
      [440, 1],
      [392, 3],
      [329.6, 0.5],
      [349.2, 0.5],
      [261.6, 1.5],
      [329.6, 1.5],
      [392, 1],
      [349.2, 2.5]
    ]
  ]
]
export const room = (sr, ear) => {
  // both ears hear the same steps, so both are drawn with the same dice
  const r = dice(77),
    // where things are: how loud at this ear, and how much of the hall is in between
    places = [
      ['left', [1, 0.42], 0.55],
      ['middle', [0.8, 0.8], 0.45],
      ['right', [0.4, 1], 0.7],
      ['far', [0.24, 0.42], 1.6],
      ['guard', [1.1, 1.1], 0.7]
    ].map(([name, gain, wet]) => ({ name, gain: gain[ear], wet, s: new Sheet(sr, ROOM, r) })),
    [left, middle, right, far, guard] = places.map((p) => p.s),
    walk = (s, bar, steps, from, to) => {
      for (let k = 0; k < steps; k++) {
        const v = from + ((to - from) * k) / (steps - 1)
        heel(s, (4 * (bar + 1) + k) * BEAT + 0.012 * s.rnd(), v * v * (k % 2 ? 1 : 0.85))
      }
    },
    at = (bar, beat) => (4 * (bar + 1) + beat) * BEAT
  // he comes, stops to listen, goes by, and is heard again upstairs
  walk(left, -1, 4, 0.35, 0.45)
  walk(left, 0, 16, 0.47, 0.87)
  walk(middle, 8, 12, 0.9, 0.9)
  walk(right, 11, 14, 0.87, 0.39)
  walk(far, 17, 20, 0.63, 0.9)
  for (const [s, t] of [
    [left, at(4, 1)],
    [middle, at(10, 3)]
  ])
    creak(s, t, 0.42, 0.13, (u) => 34 + 16 * sin(PI * u), [
      [310, 0.018],
      [690, 0.01]
    ])
  for (let i = 0, t = at(5, 0); i < 9; i++) {
    middle.ring(t, 0.07 * s1(r), 2300 + 1700 * r(), 0.06)
    t += 0.05 * r() + 0.01
  }
  for (const [t, g] of [
    [at(15, 1.5), 0.7],
    [at(22, 2.5), 0.45]
  ]) {
    far.thump(t, 0.6 * g, 92, 58, 0.14)
    far.noise(t, 0.2, 0.2 * g, 330, 0.8, hit(2.5))
  }
  for (let bar = 5; bar < 24; bar++)
    if (bar < 8 || bar > 14)
      for (let b = 0; b < 4; b++) {
        const tock = b % 2
        left.ring(at(bar, b), 0.08, tock ? 1500 : 1900, 0.006)
        left.ring(at(bar, b), 0.03, tock ? 520 : 620, 0.011)
      }
  for (const [from, notes] of HUM)
    notes.reduce((beat, [f, len]) => {
      const secs = len * BEAT
      voice(
        guard,
        (beat + 4) * BEAT,
        secs * 0.97,
        0.62,
        (t) => f * (1 - 0.04 * exp(-t * 14)) * (1 + 0.008 * sin(TAU * 5 * t) * min(1, max(0, t - 0.25) * 4)),
        chant([0, 'm', 0.5], [min(0.12, secs * 0.4), 'm', 1], [secs * 0.8, 'm', 0.9], [secs * 0.97, 'm', 0.2]),
        { air: 0.05 }
      )
      return beat + len
    }, from)
  far.soften(800) // through two floors
  guard.soften(620) // with his mouth closed
  const out = new Float32Array(places[0].s.o.length)
  for (const { s, gain, wet } of places) {
    s.space(wet, 3.4, ear ? 2.5 : 2.4, 0.3)
    for (let i = 0; i < out.length; i++) out[i] += LOUD * gain * s.o[i]
  }
  // the round is a minute long: what rings on at its end is heard again at its beginning
  const round = Math.round(60 * sr),
    begin = Math.round(4 * BEAT * sr)
  for (let i = begin; i + round < out.length; i++) out[i + round] = out[i]
  return out
}
const s1 = (r) => 0.3 + 0.7 * r()
/** What the same hall answers to a single clap: for everything else that makes a noise in there. */
export const hall = (sr, ear) => {
  const s = new Sheet(sr, 2.1, dice(78))
  s.o[0] = 1
  s.space(1, 2.6, ear ? 2.5 : 2.4, 0.4)
  s.o[0] = 0
  s.fade(0.5)
  return s.o
}

export const SCENES = {
  // the reward
  flood: [3, 1.85, flood],
  bloom: [1, 1.9, bloom],
  dew: [2, 1.2, dew],
  bank: [2, 0.4, bank],
  // the pencil case
  rattle: [3, 0.55, rattle],
  unfold: [2, 0.8, unfold],
  snap: [3, 0.35, snap],
  tap: [2, 0.08, tap],
  // the book
  organ: [2, 2.7, organ],
  geese: [3, 1.45, geese],
  trebuchet: [2, 2.2, trebuchet],
  leaf: [3, 0.95, leaf],
  // the quiet planet
  tread: [3, 3, tread],
  topple: [1, 8.4, topple],
  // weather
  hiss: [1, 4.5, hiss],
  wind: [1, 8.5, wind],
  drip: [1, 10, drip],
  crickets: [1, 9.5, crickets],
  glitter: [1, 6.5, glitter],
  whistle: [3, 1.1, whistle],
  // the dragon
  inkrush: [3, 2.1, inkrush],
  gasp: [1, 0.75, gasp(1)],
  gasp2: [1, 0.75, gasp(1.6)],
  sneeze: [1, 1.7, sneeze],
  croak: [1, 0.85, croak],
  inkup: [1, 0.9, inkup],
  seal: [1, 1.1, seal],
  timber: [1, 2, timber],
  snore: [1, 4.6, snore],
  squeeze: [1, 1, squeeze],
  // the city
  fuse: [1, 1.3, fuse],
  plug: [1, 0.85, plug],
  slurp: [2, 1.75, slurp],
  tram: [2, 0.75, tram],
  zap: [3, 0.3, zap],
  // the compasses
  siren: [1, 2.1, siren],
  cork: [1, 0.5, cork],
  pierce: [1, 0.62, pierce],
  lead: [3, 0.72, lead],
  cutout: [1, 1.45, cutout],
  sproing: [1, 1.85, sproing],
  clank: [3, 0.65, clank],
  squeak: [3, 0.36, squeak],
  // the cat
  miao: [1, 2.2, miao],
  swish: [2, 0.27, swish],
  chatter: [2, 1.05, chatter],
  crack: [1, 0.65, crack],
  campanile: [1, 2, campanile],
  spit: [2, 0.8, spit],
  tiles: [2, 1.2, tiles],
  boing: [2, 0.45, boing],
  // issue no. 1
  burst: [4, 0.75, burst],
  press: [1, 0.56, press],
  type: [3, 0.42, type],
  hat: [1, 1, hat],
  turnpage: [1, 2.8, turnpage],
  clatter: [1, 1.75, clatter],
  coins: [1, 0.85, coins],
  shush: [1, 0.6, shush],
  peep: [1, 0.4, peep],
  // the gallery
  doze: [3, 2.6, doze],
  dive: [2, 1.55, dive],
  emerge: [1, 0.9, emerge],
  dominoes: [1, 3.1, dominoes],
  pendulum: [2, 0.2, pendulum],
  lamps: [1, 2.2, lamps],
  polisher: [1, 4.5, polisher]
}
