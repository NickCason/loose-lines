// Everything in the drawings that has a voice of its own: people, beasts, machines, and the small events they cause.
// Each entry is a name: [how many versions, seconds, how it is made].
import { BAR, bounce, brass, chant, creak, giggle, glass, hit, horn, huff, path, say, swell, TAU, throat, voice } from './sheet.js'
const { sin, cos, exp, max, min, abs, pow, PI } = Math

const wa = (at, len) => (t) => pow(max(0, sin(PI * min(1, max(0, (t - at) / len)))), 0.6)
const PEOPLE = [
  (s) =>
    horn(
      s,
      0,
      0.42,
      (t) => 294 + 230 * pow(t / 0.42, 1.6),
      (t) => min(1, t * 6)
    ), // wah?
  (s) =>
    horn(
      s,
      0,
      0.46,
      (t) => (t < 0.2 ? 440 : 349),
      (t) => max(wa(0, 0.19)(t), wa(0.21, 0.25)(t))
    ), // wa-wah
  (s) =>
    horn(
      s,
      0,
      0.8,
      (t) => (t < 0.24 ? 392 : 370 - 150 * pow((t - 0.24) / 0.56, 2)) * (1 + 0.02 * sin(TAU * 6 * t)),
      (t) => max(wa(0, 0.22)(t), wa(0.25, 0.6)(t))
    ), // wah waaah
  (s) =>
    horn(
      s,
      0,
      0.2,
      (t) => 440 + 1900 * t,
      (t) => min(1, t * 14),
      0.5
    ), // hup!
  (s) =>
    horn(
      s,
      0,
      0.5,
      (t) => 294 * (1 + 0.18 * t),
      (t) => min(1, t * 9),
      0.8,
      0.9
    ), // brrrap
  (s) =>
    horn(
      s,
      0,
      0.72,
      (t) => (587 - 240 * t) * (1 + 0.09 * sin(TAU * 7 * t)),
      (t) => 0.55 + 0.45 * sin(TAU * 7 * t - 1),
      0.3
    ) // whoa-oa-oa
]
const CAT = [
  // mrrow, mrrp?, and a yawn. As big as a delivery van, so everything is low and slow
  (s) =>
    throat(
      s,
      0,
      1.3,
      path(0, 118, 0.3, 196, 0.6, 176, 1, 100),
      (u) => [path(0, 170, 0.25, 320, 0.55, 460, 1, 210)(u), path(0, 520, 0.3, 1180, 0.6, 850, 1, 480)(u), 1700],
      { purr: path(0, 0.8, 0.28, 0, 1, 0) }
    ),
  (s) =>
    throat(s, 0, 0.55, path(0, 112, 0.5, 150, 1, 236), (u) => [path(0, 190, 1, 380)(u), path(0, 620, 1, 1240)(u), 1800], {
      purr: path(0, 0.9, 0.7, 0.75, 1, 0.2)
    }),
  (s) =>
    throat(
      s,
      0,
      1.75,
      path(0, 176, 0.25, 238, 0.6, 205, 1, 92),
      (u) => [path(0, 260, 0.3, 540, 0.7, 470, 1, 220)(u), path(0, 1000, 0.3, 900, 1, 560)(u), 1650],
      { air: 0.16 }
    )
]
// A small dog that is pleased to see you
const bark = (s, at, f, amp, len = 0.15) => {
  voice(
    s,
    at,
    len,
    amp,
    (t) => f * path(0, 0.72, 0.28, 1.24, 0.6, 1.02, 1, 0.55)(t / len),
    say([0, 'w', 0.5], [len * 0.28, 'a', 1], [len * 0.55, 'a', 0.9], [len, 'u', 0]),
    { air: 0.2, rough: 0.35 }
  )
  s.thump(at, 0.16 * amp, 210, 130, 0.03)
  s.noise(at + len * 0.8, 0.05, 0.05 * amp, 1200, 1.1, hit(1.5))
}
const DOG = [
  (s) => {
    bark(s, 0, 520, 1)
    bark(s, 0.23, 560, 0.9)
    for (let k = 0; k < 4; k++) huff(s, 0.52 + 0.13 * k, 0.09, 0.075, k % 2 ? 900 : 1500, k % 2 ? 1000 : 1350)
  },
  (s) => {
    bark(s, 0, 475, 1, 0.17)
    voice(s, 0.26, 0.34, 0.24, (t) => 250 + 190 * pow(t / 0.34, 2), say([0, 'm', 0.6], [0.2, 'u', 1], [0.34, 'm', 0]), { air: 0.2 })
  }, // and a question
  (s) => {
    bark(s, 0, 610, 0.85, 0.12)
    bark(s, 0.16, 640, 0.9, 0.12)
    bark(s, 0.35, 560, 1, 0.16)
  }
]
// The one under the bed. It has practised this in front of a mirror
const MONSTER = [
  (s) => {
    // rooaaar, then the voice gives way, then: hi
    voice(
      s,
      0,
      0.98,
      1,
      (t) => path(0, 176, 0.35, 226, 0.75, 196, 0.93, 188, 0.98, 330)(t),
      say([0, 'r', 0.6], [0.16, 'r', 1], [0.28, 'o', 1], [0.62, 'a', 1], [0.86, 'r', 0.7], [0.98, 'r', 0]),
      { rough: 0.75, air: 0.08 }
    )
    huff(s, 1.3, 0.09, 0.09, 1300, 1900)
    voice(s, 1.37, 0.34, 0.42, (t) => 318 - 60 * pow(t / 0.34, 2), say([0, 'a', 0.5], [0.09, 'a', 1], [0.2, 'i', 0.9], [0.34, 'i', 0]), {
      air: 0.12
    })
  },
  (s) => {
    // bwa. ha. ha. It was going to be a terrible laugh
    voice(s, 0, 0.36, 0.95, (t) => 214 - 90 * t, say([0, 'm', 0.3], [0.05, 'w', 0.6], [0.13, 'a', 1], [0.26, 'a', 0.8], [0.36, 'a', 0]), {
      rough: 0.7,
      air: 0.08
    })
    for (let k = 0; k < 2; k++) {
      const t0 = 0.48 + 0.34 * k
      huff(s, t0 - 0.04, 0.07, 0.1, 1100, 1300)
      voice(s, t0, 0.24, 0.9 - 0.12 * k, (t) => 204 + 10 * k - 100 * t, say([0, 'a', 0.6], [0.06, 'a', 1], [0.24, 'a', 0]), {
        rough: 0.7,
        air: 0.08
      })
    }
    giggle(s, 1.3, 4, 450, 0.4)
  },
  (s) => {
    // blurgh. Oh. Hello
    voice(
      s,
      0,
      0.8,
      1,
      (t) => path(0, 210, 0.3, 242, 0.8, 172)(t),
      say([0, 'l', 0.4], [0.1, 'l', 0.7], [0.24, 'u', 1], [0.5, 'r', 0.9], [0.8, 'r', 0]),
      { rough: 0.85, air: 0.1 }
    )
    voice(s, 1.12, 0.3, 0.36, (t) => 392 - 330 * t, say([0, 'o', 0.4], [0.07, 'o', 1], [0.3, 'u', 0]), { air: 0.14 })
  }
]
// Peekaboo: down behind the television with a breath held (0.4 s), up with a roar, and then it cannot keep a straight face
const rolled = (until, m) => (t) => {
  const q = m(t)
  if (t < until) q[3] *= 0.5 + 0.5 * sin(TAU * 23 * t)
  return q
}
const DINO = [
  (s) => {
    huff(s, 0, 0.3, 0.16, 800, 1900)
    voice(
      s,
      0.42,
      1.0,
      1,
      (t) => path(0, 214, 0.2, 262, 0.36, 352, 0.65, 312, 1, 206)(t),
      rolled(0.2, say([0, 'r', 0.7], [0.2, 'r', 1], [0.3, 'a', 1], [0.72, 'a', 1], [0.88, 'r', 0.6], [1, 'r', 0])),
      { rough: 0.7, air: 0.09 }
    )
    giggle(s, 1.62, 3, 490, 0.36)
  },
  (s) => {
    huff(s, 0, 0.28, 0.16, 900, 2000)
    for (const [t0, f, g] of [
      [0.42, 286, 1],
      [0.9, 310, 0.95]
    ])
      voice(
        s,
        t0,
        0.42,
        g,
        (t) => f * path(0, 0.78, 0.15, 1.14, 0.42, 0.66)(t),
        say([0, 'r', 0.8], [0.09, 'r', 1], [0.17, 'a', 1], [0.29, 'o', 0.9], [0.37, 'r', 0.6], [0.42, 'r', 0]),
        { rough: 0.65, air: 0.09 }
      )
    giggle(s, 1.56, 4, 460, 0.34)
  },
  (s) => {
    huff(s, 0, 0.32, 0.16, 700, 1800)
    voice(
      s,
      0.42,
      1.15,
      1,
      (t) => path(0, 208, 0.45, 268, 0.62, 372, 0.84, 330, 1.15, 214)(t) * (1 + (t < 0.45 ? 0.06 * sin(TAU * 23 * t) : 0)),
      rolled(0.45, say([0, 'r', 0.7], [0.45, 'r', 1], [0.55, 'a', 1], [0.95, 'a', 0.9], [1.15, 'a', 0])),
      { rough: 0.6, air: 0.09 }
    )
  } // with a long rolled r, which is new
]
// Three notes of the tune, nearly, by someone who is thinking about the sky and whether it goes all the way down
function lala(s, notes, off) {
  const T = [0.05, 0.47, 0.89],
    L = [0.4, 0.4, 0.72]
  notes.forEach((f, i) => {
    const hz = f * pow(2, off[i] / 1200),
      len = L[i]
    voice(
      s,
      T[i],
      len,
      i === 2 ? 0.95 : 1,
      (t) =>
        hz *
        (1 - 0.055 * exp(-t * 22)) *
        (1 + 0.007 * sin(TAU * 5.2 * t) * min(1, t * 3)) *
        (i === 2 ? 1 - 0.05 * pow(max(0, t - 0.35) / 0.37, 2) : 1),
      say([0, 'l', 0.45], [0.055, 'l', 0.5], [0.12, 'a', 1], [len * 0.7, 'a', 0.78], [len, i === 2 ? 'a' : 'l', i === 2 ? 0 : 0.3]),
      { air: 0.06 }
    )
  })
  for (let k = 0, t = 0; t < 1.75; k++) {
    if (k % 6 < 4) s.rasp(t, 0.15, 0.26 * s.rnd(0.7, 1), (u) => 0.05 + 0.07 * sin(PI * u), swell, 0.13)
    t += s.rnd(0.15, 0.19)
  } // wax on cheap paper, all the while
}
// 3, 2, 1. The engine is a pair of lips, and there is only so much breath
function liftoff(s, v) {
  for (const [t, g] of v
    ? [
        [0, 0.7],
        [0.16, 0.9]
      ]
    : [
        [0, 0.6],
        [0.11, 0.7],
        [0.2, 0.9]
      ]) {
    s.noise(t, 0.05, 0.5 * g, 620, 1, hit(1.6), 420)
    s.thump(t, 0.2 * g, 180, 120, 0.014)
  }
  const cheeks = (r, k) => (u) => 1 - 0.3 * (0.5 + 0.5 * sin(TAU * r * u + k))
  s.noise(0.25, 0.78, 0.42, 760, 1.2, (u) => pow(u, 1.2) * cheeks(7, 1)(u) * min(1, (1 - u) * 9), 1150) // fffff
  s.noise(0.88, 2.15, 0.95, 1150, 1.7, (u) => min(1, u * 12) * pow(1 - u, 1.25) * cheeks(15, 0)(pow(u, 0.9)), 1650)
  s.noise(0.95, 1.5, 0.3, 700, 0.8, (u) => min(1, u * 8) * pow(1 - u, 1.6), 1100) // SHHHHhhhh
  voice(
    s,
    0.9,
    1.75,
    0.34,
    (t) => path(0, 208, 1.1, 430 + 40 * v, 1.75, 520 + 40 * v)(t),
    say([0, 'u', 0.5], [0.3, 'u', 1], [1.0, 'o', 0.7], [1.75, 'u', 0]),
    { air: 0.2 }
  ) // some of it is voice: it always is
  huff(s, 3.12, 0.2, 0.2, 900, 1900) // and in again
}

// The gold nib carries a third, so it exists in minor and (with an M) in major
const nib = (s, third) => {
  // a gold pen nib: a quick flourish, and then the first four notes of the tune in glass
  s.rasp(0, 0.13, 1.1, (u) => 0.03 + 0.11 * abs(sin(TAU * 1.5 * u)), swell, 0.24)
  ;[
    [0.1, 587.33],
    [0.185, 880],
    [0.27, third],
    [0.4, 1318.5]
  ].forEach(([t, f], i) => glass(s, t, 0.5 + 0.12 * i, f, i === 3 ? 0.55 : 0.3))
  s.ring(0.4, 0.25, 659.26, 0.5)
  s.room(0.12)
}

// ---- the giants, who wake on the last lap

// Under everything: it breathes in for the first time in years, and the pencils on the desk begin to tremble
const waking = (s) => {
  for (const [f, g] of [
    [36.7, 0.36],
    [73.4, 0.28],
    [146.8, 0.16],
    [220, 0.13],
    [293.7, 0.12],
    [440, 0.06]
  ])
    s.tone(
      0,
      5,
      g,
      (t) => f * (1 + 0.004 * sin(TAU * 0.4 * t + f)),
      (u) => pow(sin(PI * pow(u, 1.5)), 1.4) * (0.75 + 0.25 * sin(TAU * 11 * u))
    )
  for (const [t, g] of [
    [0.5, 0.4],
    [0.86, 0.3],
    [1.9, 0.6],
    [2.24, 0.45],
    [3.2, 0.85],
    [3.5, 0.6]
  ])
    s.thump(t, g, 62, 40, 0.11)
  s.noise(1.2, 3.4, 0.6, 130, 0.9, (u) => pow(u, 2.2) * min(1, (1 - u) * 9), 620)
  for (let t = 1.6, k = 0; t < 4.55; k++) {
    s.ring(t, 0.05 * (t - 1.2) * s.rnd(0.5, 1), s.rnd(700, 1700), 0.008)
    t += 0.4 * pow(0.955, k) * s.rnd(0.6, 1.3) + 0.02
  }
  s.soften(2400)
}
const stomp = (s, v) => {
  s.thump(0, 1.3, 78 - 6 * v, 31, 0.24)
  s.thump(0.03, 0.5, 130, 52, 0.09)
  s.noise(0, 0.4, 0.8, 460, 0.8, hit(1.8), 130)
  // the floor answers: this is the part a phone can play
  for (const [f, g, d] of [
    [262, 0.7, 0.07],
    [398, 0.55, 0.05],
    [610, 0.4, 0.03],
    [930, 0.2, 0.014]
  ])
    s.ring(0.004, g, f - 8 * v, d)
  s.rasp(0.02, 0.32, 0.9, (u) => 0.08 * (1 - u), hit(1.4), 0.1)
  // everything on the table jumps, and lands again
  for (let i = 0; i < 9; i++) {
    const t = 0.2 + 0.65 * pow(s.r(), 1.3)
    s.struck(t, 0.17 * s.rnd(0.4, 1) * (1.2 - t), s.rnd(420, 1100), 0.02, BAR, 0.6)
  }
  s.soften(3000)
}
const roarBig = (s, v) => {
  const top = [104, 88][v],
    mouth = (k) => (u) => [k * path(0, 210, 0.25, 430, 0.6, 390, 1, 190)(u), k * path(0, 560, 0.25, 980, 0.6, 860, 1, 480)(u), 1500]
  huff(s, 0, 0.5, 0.25, 220, 520)
  throat(s, 0.42, 2.1, path(0, 58, 0.22, top, 0.55, top * 0.9, 1, 44), mouth(1), {
    air: 0.35,
    purr: path(0, 0.9, 0.3, 0.55, 1, 0.9),
    soft: 0.16
  })
  throat(s, 0.46, 1.9, path(0, 44, 0.25, top * 0.752, 0.6, top * 0.66, 1, 36), mouth(0.85), { air: 0.2, purr: () => 0.5, soft: 0.1 })
  s.noise(0.5, 1.9, 0.28, 320, 0.8, (u) => swell(pow(u, 0.6)), 180)
  s.soften(2600)
  s.space(0.34, 2.6, 1.6, 0.4)
  s.fade(0.8)
}
const wingbeat = (s, v) => {
  s.noise(0, 0.52, 1, 130 + 15 * v, 1, swell, 380)
  s.thump(0.12, 0.45, 66, 40, 0.12)
  s.rasp(0.3, 0.1, 0.55, () => 0.1, hit(1), 0.14)
  s.noise(0.46, 0.5, 0.42, 290, 1, swell, 150)
  s.soften(1500)
}
// It sings to the other moon. Long, slow, and the dunes answer
const SONG = [
  [
    [0.1, 3.4, 1, path(0, 98, 0.2, 146.8, 0.6, 146.8, 0.85, 174.6, 1, 130.8)],
    [3.2, 2.4, 0.42, path(0, 293.7, 0.3, 440, 0.7, 415.3, 1, 349.2)],
    [5.3, 3, 0.85, path(0, 146.8, 0.35, 130.8, 0.6, 110, 1, 73.4)]
  ],
  [
    [0.1, 2.6, 0.9, path(0, 220, 0.25, 220, 0.6, 146.8, 1, 110)],
    [2.5, 3.2, 1, path(0, 110, 0.3, 196, 0.7, 220, 1, 293.7)],
    [5.6, 2.6, 0.4, path(0, 440, 0.4, 587.3, 0.75, 523.3, 1, 440)]
  ]
]
const whale = (s, v) => {
  for (const [at, len, amp, f] of SONG[v])
    voice(
      s,
      at,
      len,
      amp,
      (t) => f(t / len) * (1 + 0.012 * sin(TAU * 3.1 * t) * min(1, t)),
      (t) => [f(t / len) * 2.1, f(t / len) * 3.4 + 120, 1500, pow(sin(PI * pow(min(1, t / len), 0.7)), 0.8)],
      { air: 0.02, rough: 0.03 }
    )
  s.soften(1900)
  s.space(0.9, 5.5, 2.2, 0.22)
  s.fade(2.4)
}
// Enormous, wet and dignified. It has remarked on the weather
const snail = (s, v) => {
  s.noise(0, 1.7, 0.5, 240, 0.9, (u) => swell(u) * (0.6 + 0.4 * sin(TAU * 3 * u + v)), 420)
  creak(s, 0.1, 1.5, 0.35, (u) => 16 + 12 * sin(PI * u), [
    [190, 0.03],
    [360, 0.02],
    [720, 0.008]
  ])
  for (let i = 0; i < 9; i++) s.thump(0.15 + 1.4 * s.r(), 0.35 * s.rnd(0.4, 1), s.rnd(110, 180), s.rnd(260, 420), 0.022)
  const f = path(0, 1, 0.3, 1.1, 1, 0.84)
  voice(
    s,
    1.75,
    0.95,
    0.5,
    (t) => (96 - 6 * v) * f(t / 0.95),
    chant([0, 'm', 0.4], [0.15, 'm', 1], [0.55, v ? 'o' : 'm', 0.9], [0.95, 'm', 0]),
    { rough: 0.25, air: 0.05 }
  )
  s.soften(3000)
}
const machine = (s, v) => {
  for (const [t, f, g] of [
    [0, 118, 1],
    [0.62, 96, 0.8],
    [1.24, 118, 1],
    [1.86, 88, 0.85]
  ]) {
    s.struck(
      t,
      0.6 * g,
      f * (v ? 0.9 : 1),
      0.16,
      [
        [1, 1],
        [2.3, 0.7],
        [3.9, 0.6],
        [5.2, 0.35],
        [7.7, 0.2]
      ],
      0.5
    )
    s.thump(t, 0.9 * g, 105, 46, 0.1)
    s.noise(t + 0.16, 0.34, 0.22 * g, 700, 0.9, hit(1.2), 1100)
    for (let k = 0; k < 4; k++) s.ring(t + 0.3 + 0.07 * k, 0.12, 620 + 40 * k, 0.012)
  }
  s.tone(
    0,
    2.5,
    0.16,
    (t) => 55 * (1 + 0.03 * sin(TAU * 1.6 * t)),
    (u) => min(1, u * 8) * min(1, (1 - u) * 5),
    [1, 0.6, 0.45, 0.3, 0.2]
  )
  s.soften(3600)
}

// ---- what is in the pencil case

const rub = (s, v) => {
  for (let i = 0; i < 3; i++) {
    const at = i * (0.17 + 0.01 * v),
      back = i & 1
    s.noise(at, 0.16, 0.9 - 0.15 * i, back ? 620 : 470, 1.1, swell, back ? 520 : 600)
    s.rasp(at, 0.15, 0.3, () => 0.09, swell, 0.14)
    s.tone(at + 0.09, 0.05, 0.05, (t) => 900 + 60 * v + 2600 * t, swell)
  }
  // and the crumbs are blown away
  s.noise(0.58, 0.17, 0.25, 900, 0.8, swell, 500)
  s.soften(3400)
}
// Three quick strokes against a ruler, and there is a ramp
const scratch = (s, v) => {
  ;[
    [0, 0.3, 1],
    [0.36, 0.26, 0.85],
    [0.7, 0.2, 1]
  ].forEach(([at, len, g], i) => {
    s.ring(at, 0.2, 320 + 30 * v, 0.012)
    s.rasp(
      at,
      len,
      2.6 * g,
      (u) => (0.1 + 0.03 * i) * pow(sin(PI * min(1, u * 0.9 + 0.06)), 0.7),
      (u) => min(1, u * 20) * min(1, (1 - u) * 14),
      0.24
    )
  })
  s.thump(0.93, 0.35, 190, 120, 0.02)
}
// A ruler brought down on the desk, and then the rest of it, humming over the edge
const slap = (s, v) => {
  s.noise(0, 0.012, 1, 1900, 0.7, hit(1.5))
  s.struck(
    0,
    0.9,
    410 + 40 * v,
    0.022,
    [
      [1, 1],
      [2.4, 0.8],
      [4.3, 0.5]
    ],
    0.4
  )
  s.thump(0, 0.9, 170, 88, 0.035)
  for (let t = 0.05; t < 0.85; ) {
    const g = exp(-t * 4.2)
    s.ring(t, 0.3 * g, 560 + 50 * v, 0.006)
    s.ring(t, 0.24 * g, 190, 0.012)
    t += 1 / (30 + 62 * pow(t / 0.85, 0.8))
  }
}
const splat = (s, v) => {
  s.noise(0, 0.07, 0.35, 500, 1, (u) => u * u, 900)
  s.thump(0.06, 1.1, 250 - 20 * v, 58, 0.075)
  s.noise(0.06, 0.26, 0.9, 1000, 0.8, hit(1.7), 260)
  for (let i = 0; i < 16; i++) {
    const t = 0.1 + 0.5 * pow(s.r(), 1.5)
    s.thump(t, 0.3 * s.rnd(0.3, 1) * (0.8 - t), s.rnd(500, 900), s.rnd(220, 380), 0.008)
  }
  // and it drips
  for (const t of [0.78, 1.05 + 0.04 * v, 1.22]) s.thump(t, 0.16, 300, 640, 0.016)
  s.soften(3600)
}
const tape = (s, v) => {
  for (let t = 0; t < 0.66; ) {
    const u = t / 0.66,
      g = 0.5 + 0.5 * u
    s.ring(t, g * s.rnd(0.5, 1), 900 + 500 * u + 60 * v, 0.0035)
    s.ring(t, 0.5 * g, 1700 + 500 * u, 0.002)
    t += s.rnd(0.75, 1.25) / (70 + 150 * u)
  }
  s.noise(0, 0.66, 0.1, 1300, 0.9, (u) => 0.5 + 0.5 * u, 2000)
  // torn off, and pressed down with a thumb
  s.rasp(0.7, 0.06, 1.6, () => 0.3, hit(1), 0.3)
  s.struck(0.7, 0.4, 700, 0.01, BAR, 0.5)
  s.thump(0.84, 0.3, 150, 100, 0.02)
  s.soften(4800)
}
// Five creases, a flick, and it flies
const fold = (s, v) => {
  ;[0, 0.34, 0.66, 0.94, 1.18].forEach((t, i) => {
    s.noise(t, 0.16, 0.35, 620 + 60 * i, 1, swell, 1100)
    s.rasp(t + 0.1, 0.07, 1.1, () => 0.12 + 0.02 * i, hit(0.8), 0.2)
    s.ring(t + 0.12, 0.2, 640 + 70 * i + 30 * v, 0.008)
  })
  s.noise(1.42, 0.42, 0.55, 420, 0.9, (u) => swell(pow(u, 0.7)), 1200)
  s.soften(4600)
}
// Air over paper wings, and their edges trembling. A loop
const glide = (s) => {
  for (const [f, q, g, k] of [
    [240, 0.8, 0.8, 1],
    [520, 1.4, 0.5, 2],
    [980, 3, 0.3, 3]
  ])
    s.noise(0, 4.5, g, f, q, (u) => 0.7 + 0.3 * sin(TAU * k * 1.125 * u + 2 * k))
  for (let t = 0; t < 4.45; ) {
    s.noise(t, 0.03, 0.08 * (0.6 + 0.4 * sin((TAU * t) / 1.5)), 700, 1.2, swell)
    t += s.rnd(0.9, 1.1) / 17
  }
  s.soften(1900)
}

// ---- weather

// On paper it goes tp, tp, tp. A loop
const rain = (s) => {
  s.noise(0, 5.5, 0.1, 1100, 0.5, () => 1)
  s.noise(0, 5.5, 0.16, 330, 0.7, () => 1)
  for (let i = 0; i < 480; i++) {
    const t = 5.45 * s.r(),
      g = pow(s.r(), 3)
    s.thump(t, 0.1 + 0.5 * g, s.rnd(700, 1500), s.rnd(380, 620), 0.0035 + 0.004 * g)
    if (g > 0.5) s.ring(t, 0.1 * g, s.rnd(230, 420), 0.012)
  }
  s.soften(3600)
}
// Somebody shakes a large sheet of paper, a long way off
const thunder = (s, v) => {
  s.noise(0, 0.5, 0.35, 420, 0.9, hit(1.4), 160)
  for (let i = 0; i < 9; i++) {
    const t = 0.3 * v + 4.2 * pow(s.r(), 1.25)
    s.noise(
      t,
      s.rnd(0.5, 1.3),
      s.rnd(0.35, 1) * exp(-t * 0.35),
      s.rnd(62, 130),
      0.9,
      (u) => pow(sin(PI * pow(u, 0.45)), 1.2),
      s.rnd(45, 80)
    )
  }
  for (let t = 0.05; t < 4; ) {
    s.noise(t, 0.1, 0.1 * exp(-t * 0.7), 300, 1.6, swell, 210)
    t += s.rnd(0.9, 1.1) / (9 - 1.2 * t)
  }
  s.soften(700)
  s.space(0.4, 3.5, 2, 0.5)
  s.fade(1.5)
}
// It bursts at once: the way up is a sound of its own, see whistle in scenes.js
const fireworks = (s, v) => {
  s.thump(0, 1.1, 120 - 10 * v, 46, 0.13)
  s.noise(0, 0.5, 0.5, 420, 0.7, hit(2), 160)
  for (let i = 0; i < 70; i++) {
    const t = 0.17 + 1.9 * pow(s.r(), 1.2)
    s.ring(t, 0.05 * (2.1 - t) * s.rnd(0.3, 1), s.rnd(1100, 2700), 0.004)
  }
  ;[587.3, 880, 1174.7, 1318.5, 1760].forEach((f, i) => glass(s, 0.27 + 0.16 * i + 0.1 * s.r(), 0.1, f, 0.35))
  s.soften(4600)
  s.space(0.3, 2.4, 1.6, 0.35)
  s.fade(0.7)
}

// ---- the city

const FLICKER = [
  [
    [0.05, 0.09],
    [0.22, 0.26],
    [0.34, 0.52],
    [0.7, 1.9]
  ],
  [
    [0, 0.2],
    [0.42, 0.46],
    [0.6, 1.9]
  ],
  [
    [0.03, 0.05],
    [0.12, 0.15],
    [0.3, 0.33],
    [0.5, 0.8],
    [0.95, 1.9]
  ]
]
const neon = (s, v) => {
  for (const [a, b] of FLICKER[v]) {
    s.tone(
      a,
      b - a,
      0.5,
      () => 110,
      (u) => (b > 1.5 ? min(1, (1 - u) * 1.6) : 1),
      [0.5, 1, 0.3, 0.55, 0.2, 0.3, 0.1, 0.16]
    )
    s.noise(a, min(0.05, b - a), 0.35, 1500, 1, hit(1))
    s.ring(a, 0.22, 1318.5, 0.05)
    s.ring(a, 0.1, 2637, 0.03)
  }
  s.soften(4200)
}
// A switch the size of a door, and then every window in the street
const power = (s, v) => {
  s.struck(
    0,
    0.7,
    165,
    0.09,
    [
      [1, 1],
      [2.3, 0.7],
      [4.1, 0.4]
    ],
    0.5
  )
  s.thump(0, 1, 120, 52, 0.07)
  s.tone(
    0.08,
    2.9,
    0.45,
    (t) => 36.7 + 36.7 * pow(min(1, t / 1.1), 0.6),
    (u) => min(1, u * 5) * pow(1 - u, 0.9),
    [1, 0.8, 0.5, 0.45, 0.25, 0.2, 0.12]
  )
  for (let k = 0, t = 0.35; k < 9; k++) {
    s.ring(t, 0.28, 1050 + 30 * k, 0.005)
    s.ring(t, 0.16, 430, 0.01)
    t += 0.15 * pow(0.9, k)
  }
  const up = [
    [293.7, 440, 587.3, 880, 1174.7, 1318.5, 1760],
    [220, 440, 659.3, 880, 1318.5, 1174.7, 1760]
  ][v]
  up.forEach((f, i) => glass(s, 0.55 + 0.13 * i, 0.16, f, 0.4))
  s.space(0.25, 1.6, 1.2, 0.3)
  s.fade(0.5)
}
// The car's own: a pair of trumpets, a third apart
const beep = (s, at, len, low) => {
  brass(s, at, len, 0.6, low, { bright: 0.85 })
  brass(s, at, len, 0.6, 440, { bright: 0.85 })
}
const honk = (s, v, low) => {
  if (v) beep(s, 0, 0.1, low)
  beep(s, v ? 0.16 : 0, 0.32, low)
  s.room(0.1)
}

// ---- the book

const FANFARE = [
  [
    [0, 0.13, 293.7],
    [0.17, 0.13, 293.7],
    [0.34, 0.8, 440]
  ],
  [
    [0, 0.2, 440],
    [0.26, 0.9, 587.3]
  ],
  [
    [0, 0.11, 440],
    [0.15, 0.11, 440],
    [0.3, 0.11, 440],
    [0.45, 0.8, 587.3]
  ]
]
const trumpet = (s, v) => {
  FANFARE[v].forEach(([at, len, f], i, all) => {
    const last = i === all.length - 1
    // the third herald has not practised
    brass(s, at, len, 1, f, { bright: 0.75, vib: last ? 1 : 0, crack: last && v === 2 ? 0.09 : 0 })
  })
  s.soften(4600)
  s.space(0.4, 1.7, 1, 0.3)
  s.fade(0.4)
}
const lute = (s, v) => {
  const [notes, gap] = [
    [[146.8, 220, 293.7, 440, 587.3], 0.035],
    [[146.8, 196, 293.7, 392, 493.9], 0.05],
    [[440, 392, 329.6, 293.7, 220, 293.7], 0.16]
  ][v]
  notes.forEach((f, i) => s.pluck(i * gap, 0.7, f * s.rnd(0.998, 1.002), 1.5, 0.4))
  s.soften(4200)
  s.room(0.2, 1.4)
}
const monk = (s, v) => {
  const wave = (t) => 1 + 0.006 * sin(TAU * 5 * t) * min(1, t)
  if (v === 0) {
    // A-men
    voice(
      s,
      0.05,
      1.05,
      1,
      (t) => path(0, 146.8, 0.55, 146.8, 0.68, 164.8, 1, 164.8)(t / 1.05) * wave(t),
      chant([0, 'a', 0.4], [0.14, 'a', 1], [0.95, 'a', 0.9], [1.05, 'm', 0.5]),
      { air: 0.03 }
    )
    voice(s, 1.08, 1.1, 1, (t) => 146.8 * wave(t), chant([0, 'm', 0.5], [0.1, 'e', 1], [0.6, 'e', 0.9], [0.8, 'n', 0.6], [1.1, 'n', 0]), {
      air: 0.03
    })
  } else if (v === 1) {
    // two of them, a fifth apart
    for (const [f, g] of [
      [146.8, 1],
      [220, 0.8]
    ])
      voice(s, 0.05, 1.9, g, (t) => f * wave(t + f), chant([0, 'm', 0.4], [0.3, 'o', 1], [1.3, 'u', 0.8], [1.9, 'm', 0]), { air: 0.03 })
  } else {
    // somebody clears his throat in the middle of it all
    voice(s, 0.05, 0.16, 0.8, (t) => 120 - 60 * t, chant([0, 'a', 1], [0.16, 'a', 0]), { rough: 0.7, air: 0.12 })
    voice(s, 0.3, 0.4, 1, (t) => 112 - 40 * t, chant([0, 'e', 0.8], [0.2, 'e', 1], [0.4, 'm', 0]), { rough: 0.6, air: 0.1 })
    voice(s, 1, 1, 0.5, (t) => 146.8 * wave(t), chant([0, 'm', 0.3], [0.2, 'm', 1], [1, 'm', 0]), { air: 0.03 })
  }
  s.soften(3200)
  s.space(0.55, 2.6, 1.3, 0.35)
  s.fade(0.9)
}
const quill = (s, v) => {
  for (let k = 0, t = 0; t < 0.8; k++) {
    const len = s.rnd(0.05, 0.11)
    s.rasp(t, len, 1.6 * s.rnd(0.6, 1), () => 0.13 + 0.05 * (k & 1), swell, 0.3)
    // it stops to think, and is dipped
    t += len + (k % 5 === 3 + (v & 1) ? 0.14 : 0.015)
  }
  s.soften(3400)
}

// ---- the comic

const pow_ = (s, v) => {
  const [low, chord] = [
    [146.8, [293.7, 440, 587.3]],
    [110, [329.6, 440, 659.3]],
    [146.8, [220, 440, 587.3, 659.3]]
  ][v]
  if (v === 2)
    for (const [t, f] of [
      [0, 190],
      [0.07, 150],
      [0.14, 115]
    ])
      s.thump(t, 0.8, f * 1.4, f, 0.06)
  const at = v === 2 ? 0.21 : 0
  s.thump(at, 1.1, 150, 52, 0.08)
  s.noise(at, 0.16, 0.45, 2300, 0.6, hit(1.6), 1700)
  brass(s, at, 0.34, 0.55, low, { bright: 0.8, fall: 2 })
  for (const f of chord) brass(s, at + s.rnd(0, 0.008), 0.3, 0.42, f, { bright: 0.85, fall: v === 1 ? 0 : 3 })
  s.room(0.15)
}
const cape = (s, v) => {
  s.noise(0, 0.42, 0.9, 300 + 40 * v, 1, (u) => sin(PI * pow(u, 1.5)), 950)
  ;[0.36, 0.45, 0.53].forEach((t, i) => {
    s.noise(t, 0.09, 0.7 - 0.18 * i, 520, 0.9, swell, 260)
    s.thump(t + 0.01, 0.3 - 0.08 * i, 110, 70, 0.02)
  })
  s.soften(3000)
}

export const VOICES = {
  person: [
    6,
    0.85,
    (s, v) => {
      PEOPLE[v](s)
      s.rasp(0, 0.16, 0.7, () => 0.3, hit(1))
    }
  ],
  // things that live in the drawings
  flutter: [
    3,
    1.7,
    (s, v) => {
      for (let b = 0; b < 4 + v; b++) {
        const f = s.rnd(8.5, 13),
          at = s.rnd(0, 0.28),
          g = s.rnd(0.5, 1)
        for (let k = 0; k < 14; k++) {
          const t = at + k / (f * (1 - 0.02 * k))
          if (t < 1.6) {
            s.noise(t, 0.055, g * pow(0.86, k), s.rnd(620, 1000), 0.7, swell, 420)
            s.thump(t, 0.1 * g * pow(0.82, k), 120, 90, 0.018)
          }
        }
      }
    }
  ], // birds going up
  meow: [3, 1.8, (s, v) => CAT[v](s)],
  purr: [
    1,
    2.6,
    (s) => {
      for (let t = 0, k = 0; t < 2.45; k++) {
        const out = t < 1.3,
          u = out ? t / 1.3 : (t - 1.3) / 1.15,
          g = sin(PI * min(1, u)) * (out ? 1 : 0.65)
        s.thump(t, g, out ? 104 : 122, out ? 80 : 96, 0.013)
        s.noise(t, 0.028, 0.5 * g, out ? 300 : 430, 1, hit(1.5))
        t += s.rnd(0.94, 1.06) / (out ? 24 : 26)
      }
    }
  ],
  blot: [
    2,
    1.9,
    (s) => {
      // a drop of ink the size of a car
      s.thump(0, 1.2, 190, 44, 0.15)
      s.noise(0, 0.32, 0.75, 720, 0.7, hit(1.6), 190)
      s.noise(0.02, 0.5, 0.3, 1300, 0.6, hit(2.2), 480)
      for (let i = 0; i < 6; i++) s.thump(0.16 + 0.1 * i + s.rnd(0, 0.03), 0.3 * pow(0.8, i), 130 + 40 * s.r(), 260 + 90 * s.r(), 0.028) // it settles, glugging
      for (let i = 0; i < 26; i++) {
        const t = 0.28 + 1.3 * pow(s.r(), 1.3)
        s.thump(t, 0.16 * (1.7 - t) * s.r(), s.rnd(520, 900), s.rnd(260, 420), 0.008)
        s.rasp(t, 0.012, 0.12, () => 0.1, hit(1))
      }
    }
  ],
  motor: [
    2,
    2.2,
    (s, v) => {
      // a big machine woken up
      s.ring(0, 0.5, 900, 0.006)
      s.thump(0.004, 0.5, 160, 90, 0.02)
      const { o, sr } = s,
        top = [98, 73.4][v]
      for (let i = (0.03 * sr) | 0, p = 0, y = 0, z = 0; i < o.length; i++) {
        const t = i / sr - 0.03,
          k = 1 - exp(-t / 0.55),
          g = min(1, t * 6) * min(1, (2.12 - t) * 1.6) * (0.55 + 0.45 * k)
        p += (top * (0.12 + 0.88 * k)) / sr
        const x = 2 * (p % 1) - 1 + 0.6 * sin(TAU * 11 * p) * (1 - 0.5 * k) + 0.12 * s.rnd()
        y += (x - y) * 0.1
        z += (y - z) * 0.09
        o[i] += 0.85 * g * z
      }
    }
  ],
  relay: [
    3,
    0.6,
    (s, v) => {
      for (const t of [
        [0, 0.11],
        [0, 0.07, 0.29],
        [0, 0.17, 0.21, 0.34]
      ][v])
        for (const [d, g] of [
          [0, 1],
          [0.004, 0.5],
          [0.0075, 0.25]
        ]) {
          s.ring(t + d, 0.8 * g, s.rnd(1050, 1250), 0.005)
          s.ring(t + d, 0.5 * g, 430, 0.01)
          s.noise(t + d, 0.003, 0.4 * g, 2600, 0.9, hit(1))
        }
    }
  ],
  barrier: [
    2,
    2.0,
    (s, v) => {
      // the arm goes up: a small motor, a dry hinge, a stop
      const { o, sr } = s
      for (let i = 0, p = 0, y = 0; i < 1.45 * sr; i++) {
        const t = i / sr
        p += ((128 + 14 * sin(TAU * 3.1 * t)) * min(1, 0.4 + t * 5)) / sr
        y += (2 * (p % 1) - 1 - y) * 0.05
        o[i] += 0.5 * y * min(1, t * 20) * min(1, (1.45 - t) * 12)
      }
      creak(s, 0.25, 0.9, 0.16, (u) => 38 + 30 * u, [
        [430 + 60 * v, 0.02],
        [980, 0.012]
      ])
      s.thump(1.46, 0.9, 150, 72, 0.05)
      s.struck(
        1.46,
        0.3,
        310,
        0.06,
        [
          [1, 1],
          [2.4, 0.6],
          [4.1, 0.3]
        ],
        0.5
      )
      bounce(s, 1.58, 0.09, 3, (at, g) =>
        s.struck(
          at,
          0.2 * g,
          340,
          0.03,
          [
            [1, 1],
            [2.4, 0.5]
          ],
          0.5
        )
      )
    }
  ],
  steam: [
    3,
    1.5,
    (s, v) => {
      s.noise(0, 0.9 + 0.2 * v, 0.8, 900, 0.9, (u) => min(1, u * 16) * pow(1 - u, 1.7), 1500)
      s.noise(0, 1.4, 0.35, 620, 0.7, (u) => min(1, u * 9) * pow(1 - u, 2.2), 380)
      s.ring(0, 0.3, 520, 0.012)
      s.thump(0, 0.25, 140, 90, 0.03)
    }
  ],
  splash: [
    3,
    1.5,
    (s) => {
      s.thump(0, 0.9, 130, 52, 0.1)
      s.noise(0, 0.7, 0.9, 1100, 0.7, hit(1.7), 360)
      s.noise(0.1, 1.0, 0.3, 1900, 0.8, (u) => swell(pow(u, 0.6)) * (1 - u), 1500)
      for (let i = 0; i < 34; i++) {
        const t = 0.15 + 1.2 * pow(s.r(), 1.2)
        s.thump(t, 0.2 * (1.5 - t) * s.r(), s.rnd(300, 620), s.rnd(620, 1300), 0.012)
      }
    }
  ],
  nib: [1, 2.2, (s) => nib(s, 1396.9)],
  nibM: [1, 2.2, (s) => nib(s, 1480)],
  creak: [
    3,
    1.2,
    (s, v) =>
      creak(s, 0, [0.9, 0.65, 1.1][v], 0.6, [(u) => 26 + 34 * u, (u) => 62 - 26 * u, (u) => 20 + 26 * sin(PI * u)][v], [
        [230 + 40 * v, 0.022],
        [540 + 70 * v, 0.014],
        [1080, 0.007]
      ])
  ],
  thud: [
    3,
    0.6,
    (s, v) => {
      s.thump(0, 1.2, 105 - 12 * v, 47, 0.085)
      s.noise(0, 0.12, 0.8, 480, 0.8, hit(2), 260)
      s.ring(0, 0.3, 390 + 30 * v, 0.02)
      s.noise(0.02, 0.35, 0.1, 900, 0.6, hit(1.5), 500)
    }
  ],
  cheer: [
    2,
    2.0,
    (s, v) => {
      // nine small people with kazoos and one with a trumpet, delighted
      const C = [293.7, 349.2, 440, 523.3, 587.3]
      for (let k = 0; k < 7; k++) {
        const f = C[(k * 2 + v) % 5] * (k % 3 ? 1 : 0.5),
          at = s.rnd(0, 0.22),
          len = s.rnd(0.65, 1.15),
          up = s.rnd(0.03, 0.1)
        horn(
          s,
          at,
          len,
          (t) => f * (1 - 0.18 * exp(-t * 14) + up * sin((PI * t) / len)) * (1 + 0.012 * sin(TAU * 5.5 * t + k)),
          (t) => 0.35 + 0.6 * min(1, t * 6),
          k % 3 ? 0.35 : 0
        )
      }
      for (const k of s.o.keys()) s.o[k] *= 0.4
      for (let i = 0; i < 46; i++) {
        const t = 0.15 + 1.7 * s.r()
        s.noise(t, 0.03, 0.5 * (1.95 - t) * s.rnd(0.3, 1), s.rnd(900, 1500), 1.1, hit(2.4))
      }
      s.room(0.12)
    }
  ],
  taiko: [
    3,
    2.0,
    (s, v) => {
      const at = [[0, 1]],
        f = [73.4, 73.4, 98][v]
      if (v === 1) at.push([0.17, 0.7])
      for (const [t, g] of at) {
        s.thump(t, 1.2 * g, f * 1.5, f, 0.3)
        s.struck(
          t,
          0.4 * g,
          f,
          0.16,
          [
            [1.59, 1],
            [2.14, 0.7],
            [2.65, 0.5],
            [3.5, 0.3]
          ],
          0.5
        )
        // skin and shell: what is left of it on a phone
        s.noise(t, 0.05, 0.9 * g, 560, 0.9, hit(2))
        for (const [q, k, d] of [
          [352, 0.5, 0.05],
          [587, 0.35, 0.03],
          [905, 0.2, 0.012]
        ])
          s.ring(t, k * g, q, d)
      }
      s.room(0.14, 1.7)
    }
  ],
  chime: [
    3,
    2.8,
    (s, v) => {
      const N = [587.3, 659.3, 698.5, 880, 932.3, 1174.7, 1318.5]
      for (let i = 0, t = 0; i < 7; i++) {
        glass(s, t, 0.5 * s.rnd(0.4, 1) * pow(0.9, i), N[(i * [3, 2, 5][v] + v) % 7], 0.42)
        t += s.rnd(0.06, 0.34)
      }
    }
  ],
  woof: [3, 1.1, (s, v) => DOG[v](s)],
  monster: [3, 2.0, (s, v) => MONSTER[v](s)],
  roar: [3, 2.1, (s, v) => DINO[v](s)],
  rocket: [2, 3.4, (s, v) => liftoff(s, v)],
  lala: [
    3,
    1.85,
    (s, v) =>
      lala(
        s,
        [
          [293.66, 440, 369.99],
          [369.99, 329.63, 293.66],
          [440, 369.99, 329.63]
        ][v],
        [
          [-32, 41, -58],
          [28, -46, 35],
          [-38, 52, -30]
        ][v]
      )
  ],
  toll: [
    1,
    7.5,
    (s) => {
      // a church bell swinging, a stroke at each end of the swing: Math.sin(since * 3) in a mover keeps time with it
      for (let k = 0; k < 6; k++) {
        const t = 0.524 + 1.047 * k,
          g = exp(-0.3 * (t - 0.5)),
          f = 220 * (1 + 0.0016 * (k % 2 ? 1 : -1))
        for (const [m, a, d] of [
          [0.5, 0.35, 1.4],
          [1, 0.6, 1.0],
          [1.2, 0.5, 0.8],
          [1.5, 0.22, 0.6],
          [2, 0.7, 0.65],
          [2.51, 0.2, 0.35],
          [3.01, 0.25, 0.25],
          [4.17, 0.16, 0.14]
        ])
          s.ring(t, a * g * (k % 2 ? 0.85 : 1), f * m, d)
        s.noise(t, 0.008, 0.3 * g, 1900, 0.8, hit(2))
      }
    }
  ],

  // the last lap
  waking: [1, 5.2, waking],
  stomp: [3, 1.7, stomp],
  roarbig: [2, 4, roarBig],
  wingbeat: [3, 1.05, wingbeat],
  whale: [2, 11, whale],
  snail: [2, 2.8, snail],
  machine: [2, 2.6, machine],

  // tools
  rub: [3, 0.78, rub],
  scratch: [3, 1.05, scratch],
  slap: [2, 0.95, slap],
  splat: [3, 1.4, splat],
  tape: [3, 0.95, tape],
  fold: [2, 1.9, fold],
  glide: [1, 4.5, glide],

  // weather
  rain: [1, 5.5, rain],
  thunder: [2, 7, thunder],
  fireworks: [3, 3, fireworks],

  // the city, and the car in it
  neon: [3, 1.95, neon],
  power: [2, 3.2, power],
  horn: [2, 0.7, (s, v) => honk(s, v, 349.2)],
  hornM: [2, 0.7, (s, v) => honk(s, v, 370)],
  toot: [1, 0.45, (s) => [349.2, 174.6].forEach((f) => brass(s, 0, 0.3, 0.6, f, { bright: 0.85 }))],

  // the book
  trumpet: [3, 1.9, trumpet],
  lute: [3, 1.9, lute],
  monk: [3, 3.6, monk],
  quill: [3, 0.95, quill],

  // the comic
  pow: [3, 0.85, pow_],
  cape: [3, 0.75, cape]
}
