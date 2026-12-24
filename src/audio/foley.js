// Every one-shot in the game, baked from arithmetic into short mono buffers. No Web Audio here, so Node can test it.
// bake(name, variant, sampleRate) -> Float32Array, peak 1. How loud it is in the game is decided in index.js.
import { BAR, bounce, dice, glass, hit, late, Sheet, splinters, swell, TAU } from './sheet.js'
import { hall, room, SCENES } from './scenes.js'
import { VOICES } from './voices.js'
const { sin, exp, max, min, abs, pow, tanh, PI } = Math

// Two that carry a third, so they exist in minor and (with an M) in major
const go = (s, third) => {
  ;[146.8, 220, 293.7, third, 440, 587.3, 659.3].forEach((f, i) => s.pluck(0.011 * i, 0.55, f, 1.4, 0.75))
  s.struck(0, 0.7, 1174.7, 0.05, BAR, 0.8)
  s.noise(0, 0.25, 0.3, 5000, 0.6, hit(3))
  s.thump(0, 0.8, 130, 73, 0.09)
  s.room(0.3)
}
const star = (s, third) => {
  ;[587.3, third, 880, 1174.7, third * 2].forEach((f, i) => {
    const at = i * 0.062
    s.ring(at, 0.6, f * 2, 0.24)
    s.ring(at, 0.3, f * 4.01, 0.1)
    s.ring(at, 0.22, f * 7.9, 0.03)
    s.noise(at, 0.003, 0.3, 7000, 0.8, hit(1))
  })
  s.room(0.3)
}

// name: [variants, seconds, how]
const SOUNDS = {
  // what the world is made of
  wood: [
    3,
    0.55,
    (s, v) => {
      s.struck(
        0,
        0.9,
        [210, 158, 285][v],
        0.075,
        [
          [1, 1],
          [2.05, 0.7],
          [3.17, 0.6],
          [4.33, 0.4],
          [6.1, 0.3],
          [8.7, 0.2]
        ],
        0.5
      )
      s.thump(0, 0.8, 130, 72, 0.06)
      s.noise(0, 0.02, 0.9, 2600, 0.7, hit(2))
      splinters(s, 9, 0.16, 0.45, 1700)
      s.rasp(0.01, 0.13, 1.6, () => 0.18, hit(1.6))
    }
  ],
  stone: [
    3,
    0.75,
    (s, v) => {
      s.struck(
        0,
        0.9,
        [330, 260, 415][v],
        0.028,
        [
          [1, 1],
          [2.31, 0.8],
          [3.9, 0.7],
          [5.7, 0.45],
          [8.8, 0.3]
        ],
        0.35
      )
      s.thump(0, 1.1, 96, 48, 0.085)
      s.noise(0, 0.05, 1, 1500, 0.6, hit(2.5), 700)
      for (let i = 0; i < 16; i++) {
        const at = 0.05 + 0.6 * pow(s.r(), 1.4),
          g = 0.4 * (1 - at)
        s.ring(at, g, s.rnd(700, 2600), s.rnd(0.004, 0.012))
        s.noise(at, 0.02, g * 0.5, s.rnd(900, 3000), 1.2, hit(2))
      }
    }
  ],
  glass: [
    3,
    1.1,
    (s) => {
      s.noise(0, 0.03, 0.6, 3400, 0.6, hit(2))
      s.struck(
        0,
        0.6,
        s.rnd(1200, 1600),
        0.05,
        [
          [1, 1],
          [1.62, 0.8],
          [2.41, 0.6]
        ],
        0.3
      )
      const shard = (at, g) => {
        const f = 1900 * pow(3.1, s.r())
        s.ring(at, g, f, s.rnd(0.012, 0.07))
        s.ring(at, g * 0.6, f * s.rnd(1.3, 1.8), s.rnd(0.01, 0.04))
      }
      for (let i = 0; i < 34; i++) shard(0.16 * pow(s.r(), 2), s.rnd(0.12, 0.4))
      for (let i = 0; i < 40; i++) {
        const t = pow(s.r(), 1.5)
        shard(0.17 + 0.6 * t, s.rnd(0.05, 0.3) * (1 - 0.7 * t))
      }
    }
  ],
  metal: [
    3,
    1.2,
    (s, v) => {
      const f = [236, 181, 322][v],
        m = [
          [1, 0.9],
          [2.38, 0.8],
          [3.94, 0.7],
          [4.13, 0.5],
          [6.1, 0.4],
          [8.9, 0.22],
          [12.3, 0.1]
        ]
      s.struck(0, 0.6, f, 0.34, m, 0.45)
      s.struck(0.001, 0.45, f * 1.008, 0.3, m, 0.45)
      s.noise(0, 0.012, 0.6, 2800, 0.6, hit(1.5))
      s.thump(0, 0.7, 120, 80, 0.05)
      bounce(s, 0.13, 0.11, 4, (at, g) => s.struck(at, 0.22 * g, f * 1.9, 0.09, m, 0.5))
    }
  ],
  paper: [
    3,
    0.45,
    (s, v) => {
      s.rasp(
        0,
        0.3,
        2.2,
        (u) => 0.3 + 0.4 * sin(PI * u),
        (u) => hit(1.2)(u) * (0.4 + 0.6 * abs(sin(TAU * (5 + v * 2) * u)))
      )
      s.noise(0, 0.1, 0.7, 900, 0.6, hit(2))
      splinters(s, 26, 0.3, 0.4, 3800)
    }
  ],
  cloth: [
    3,
    0.5,
    (s, v) => {
      for (let i = 0; i < 3; i++) s.noise(0.03 + i * (0.075 + v * 0.012), 0.12, 1 - i * 0.28, 520, 0.6, swell, 240)
      s.thump(0, 0.5, 90, 60, 0.05)
      s.rasp(0.02, 0.35, 0.25, () => 0.2, swell, 0.12)
    }
  ],
  foliage: [
    3,
    0.7,
    (s) => {
      s.noise(0, 0.5, 0.35, 3400, 0.7, hit(1.6), 5200)
      for (let i = 0; i < 90; i++) s.ring(0.55 * pow(s.r(), 1.4), s.rnd(0.05, 0.4), s.rnd(2200, 7500), 0.003)
      splinters(s, 6, 0.12, 0.7, 1200)
      s.thump(0, 0.3, 100, 70, 0.04)
    }
  ],
  cone: [
    3,
    0.6,
    (s, v) =>
      bounce(s, 0, 0.15 + 0.02 * v, 4, (at, g, i) => {
        s.thump(at, g, 330 + 40 * i, 178 + 26 * v, 0.045)
        s.ring(at, 0.5 * g, 415 + 60 * v, 0.035)
        s.ring(at, 0.22 * g, 1130, 0.014)
        s.noise(at, 0.012, 0.4 * g, 1900, 0.8, hit(2))
      })
  ],
  car: [
    3,
    0.9,
    (s, v) => {
      // the rivals are pencils: a fat hexagon of cedar, with tin round one end
      s.thump(0, 1.2, 110, 52, 0.09)
      s.struck(
        0,
        0.9,
        [235, 290, 200][v],
        0.06,
        BAR.concat([
          [1.5, 0.6],
          [3.6, 0.5]
        ]),
        0.4
      )
      s.struck(
        0.004,
        0.32,
        430,
        0.16,
        [
          [1, 0.8],
          [2.4, 0.9],
          [4.1, 0.8],
          [6.3, 0.6]
        ],
        0.4
      )
      s.noise(0, 0.09, 0.9, 1700, 0.5, hit(2), 800)
      splinters(s, 12, 0.3, 0.35, 1500)
      bounce(s, 0.12, 0.12, 4, (at, g) => s.struck(at, 0.3 * g, 520, 0.03, BAR, 0.5))
    }
  ],
  water: [
    3,
    0.95,
    (s) => {
      s.noise(0, 0.5, 0.9, 2600, 0.5, hit(1.8), 700)
      s.noise(0.05, 0.7, 0.3, 5200, 0.6, (u) => swell(u) * hit(1)(u))
      s.thump(0, 0.6, 120, 60, 0.06)
      for (let i = 0; i < 22; i++) {
        const at = 0.08 + 0.75 * s.r(),
          f = s.rnd(380, 1500),
          { o, sr } = s
        for (let j = 0, k = (at * sr) | 0, p = 0; j < sr * 0.03 && k < o.length; j++, k++) {
          p += (f * (1 + (j / sr) * 22)) / sr
          o[k] += 0.2 * sin(TAU * p) * exp((-j / sr) * 130)
        }
      }
    }
  ],
  bell: [
    2,
    3.6,
    (s, v) => {
      // hum, prime, tierce, quint, nominal: the minor third is what makes it a church
      const f = [293.7, 220][v]
      for (const [m, g, d] of [
        [0.5, 0.35, 1.5],
        [1, 0.6, 1.1],
        [1.2, 0.5, 0.9],
        [1.5, 0.25, 0.7],
        [2, 0.8, 0.75],
        [2.51, 0.25, 0.4],
        [2.67, 0.25, 0.35],
        [3.01, 0.35, 0.3],
        [4.17, 0.3, 0.2],
        [5.43, 0.2, 0.12],
        [6.8, 0.15, 0.08]
      ]) {
        s.ring(0, g, f * m, d)
        s.ring(0, g * 0.5, f * m * 1.0024 + 0.4, d)
      }
      s.noise(0, 0.01, 0.8, 3000, 0.7, hit(2))
      s.thump(0, 0.3, 140, 90, 0.03)
    }
  ],
  fruit: [
    3,
    0.6,
    (s, v) => {
      bounce(s, 0, 0.11, 4, (at, g) => {
        s.thump(at, g, 420 + 90 * v, 105, 0.03)
        s.noise(at, 0.07, 0.6 * g, 950, 1.2, hit(1.5), 380)
      })
      s.noise(0.01, 0.14, 0.5, 700, 2.5, (u) => hit(1)(u) * (0.5 + 0.5 * sin(TAU * 9 * u)), 1700)
    }
  ],

  // drawing layers, added on top of a hit
  rip: [
    4,
    0.5,
    (s, v) => {
      const len = 0.2 + 0.07 * v
      s.rasp(
        0,
        len,
        2.4,
        (u) => 0.22 + 0.55 * u,
        (u) => min(1, u * 14) * min(1, (1 - u) * 9) * (0.45 + 0.55 * abs(sin(TAU * (7 + 9 * u) * u)))
      )
      s.noise(0, len, 0.35, 1100, 0.7, late(0.8), 2600)
      s.noise(len - 0.02, 0.05, 0.4, 2000, 0.7, hit(2))
    }
  ],
  sticks: [
    3,
    1.5,
    (s) => {
      // the pen lines land: a handful of dry sticks, each bouncing to rest
      for (let i = 0; i < 15; i++) {
        const f = s.rnd(430, 1500),
          g = s.rnd(0.35, 1)
        bounce(s, 0.03 + 0.62 * pow(s.r(), 1.3), s.rnd(0.06, 0.15), 5, (at, e) => {
          s.struck(at, 0.4 * g * e, f, 0.02, BAR, 0.6)
          s.noise(at, 0.004, 0.12 * g * e, 2600, 0.8, hit(1))
        })
      }
    }
  ],
  boom: [
    2,
    0.6,
    (s, v) => {
      s.thump(0, 1, 92 + 14 * v, 38, 0.13)
      s.noise(0, 0.12, 0.35, 260, 0.7, hit(2))
    }
  ],

  // the car
  land: [
    2,
    0.7,
    (s, v) => {
      s.thump(0, 1.1, 84, 41, 0.1)
      s.thump(0.085, 0.6, 70, 44, 0.08)
      s.noise(0, 0.09, 0.5, 420, 0.7, hit(2))
      s.struck(
        0.012,
        0.16,
        310 + 50 * v,
        0.08,
        [
          [1, 1],
          [2.7, 0.8],
          [4.4, 0.7],
          [7.1, 0.4]
        ],
        0.5
      )
      s.noise(0.03, 0.12, 0.25, 1050, 9, hit(1), 820)
    }
  ],
  clunk: [
    3,
    0.25,
    (s, v) => {
      s.thump(0, 0.9, 150, 78, 0.028)
      for (const [at, g, f] of [
        [0, 0.45, 1180],
        [0.034 + 0.004 * v, 0.6, 860 + 60 * v]
      ]) {
        s.ring(at, g, f, 0.006)
        s.ring(at, g * 0.5, f * 2.3, 0.003)
        s.noise(at, 0.004, g * 0.5, 2300, 0.9, hit(1))
      }
    }
  ], // gears: a good ballpoint, clicked, with some weight behind it
  touch: [
    3,
    0.3,
    (s, v) => {
      s.ring(0, 0.5, 240 + 20 * v, 0.012)
      s.rasp(0, 0.24, 2.4, (u) => 0.15 * pow(1 - u, 0.8) + 0.02, hit(1.3), 0.2)
      s.noise(0, 0.2, 0.25, 700, 1.2, hit(1.6), 520)
    }
  ], // the pencil comes down on the page: a slide begins
  chirp: [
    3,
    0.4,
    (s, v) => {
      const { o, sr } = s,
        f = [980, 860, 1090][v]
      for (let i = 0, p = 0; i < 0.3 * sr; i++) {
        const t = i / sr
        p += (f * (1 - 0.9 * t + 0.35 * s.rnd())) / sr
        o[i] += tanh(2.2 * sin(TAU * p)) * 0.7 * min(1, t * 90) * pow(1 - t / 0.3, 1.4)
      }
      s.noise(0, 0.25, 0.5, 1500, 0.8, hit(1.5), 900)
    }
  ],
  spray: [
    3,
    0.6,
    (s) => {
      for (let i = 0; i < 130; i++) s.ring(0.5 * pow(s.r(), 1.5), s.rnd(0.1, 0.6), s.rnd(1400, 5200), s.rnd(0.002, 0.006))
      s.noise(0, 0.4, 0.4, 2300, 0.6, hit(1.8), 1300)
    }
  ],
  swell: [
    1,
    1.6,
    (s) => {
      s.noise(0, 1.5, 0.8, 300, 0.9, late(2.2), 3800)
      for (const f of [146.8, 220, 293.7, 440])
        for (let i = 0, { o, sr } = s; i < 1.5 * sr; i++) o[i] += 0.16 * sin((TAU * f * i) / sr) * late(2)(i / sr / 1.5)
    }
  ],

  // glass, for a slide held in the gold: one struck note (A5), and a rim that sings for ever (A4, loops without a seam)
  ting: [1, 2.6, (s) => glass(s, 0, 1, 880, 0.8)],
  rim: [
    1,
    4,
    (s) => {
      const { o, sr } = s
      for (const [f, g, b, h] of [
        [440, 1, 0.25, 0.5],
        [440.5, 0.7, 0.5, 0.4],
        [880, 0.2, 0.5, 0.6],
        [880.75, 0.16, 0.25, 0.5],
        [1320.25, 0.05, 0.75, 0.6]
      ])
        for (let i = 0; i < o.length; i++) {
          const t = i / sr
          o[i] += g * sin(TAU * f * t) * (1 - h * 0.5 + h * 0.5 * sin(TAU * b * t + f))
        }
    }
  ],

  // the desk
  sharpen: [
    2,
    1.7,
    (s, v) => {
      // three turns of the sharpener, and the shavings blown off
      for (let k = 0; k < 3; k++) {
        const at = k * (0.36 + 0.02 * v),
          n = 9 + v
        for (let i = 0; i < n; i++) {
          const t = at + (0.24 * i) / n
          s.rasp(t, 0.03, 0.9 * swell((i + 0.5) / n), () => 0.13, hit(0.8), 0.22)
          s.ring(t, 0.1, 520 + 14 * i, 0.007)
        }
        s.ring(at + 0.27, 0.18, 380, 0.01)
      }
      s.noise(1.16, 0.42, 0.42, 900, 0.7, (u) => swell(pow(u, 0.6)), 520)
    }
  ],
  flip: [
    2,
    1.0,
    (s, v) => {
      for (let k = 0, t = 0; k < 7; k++) {
        const g = 0.5 + 0.07 * k
        s.noise(t, 0.1, g, 700 + 70 * k, 1.0, swell, 1500)
        s.rasp(t + 0.01, 0.08, 0.5 * g, () => 0.16, swell, 0.22)
        s.thump(t + 0.09, 0.12, 170, 110, 0.012)
        t += 0.165 * pow(0.84, k) + 0.01 * v
      }
    }
  ], // the pages go by, for the replay
  tick: [
    3,
    0.09,
    (s, v) => {
      s.struck(0, 0.8, 1850 + 160 * v, 0.008, BAR, 0.4)
      s.noise(0, 0.004, 0.6, 5000, 0.8, hit(1))
      s.ring(0, 0.3, 420, 0.012)
    }
  ],
  select: [
    1,
    0.3,
    (s) => {
      s.ring(0, 0.6, 1500, 0.006)
      s.noise(0, 0.006, 0.8, 3600, 0.9, hit(1))
      s.struck(
        0.055,
        1,
        930,
        0.014,
        [
          [1, 1],
          [2.2, 0.8],
          [3.7, 0.5]
        ],
        0.3
      )
      s.noise(0.055, 0.008, 0.9, 4200, 0.8, hit(1))
      s.room(0.18)
    }
  ],
  back: [
    1,
    0.3,
    (s) => {
      s.struck(
        0,
        0.9,
        760,
        0.014,
        [
          [1, 1],
          [2.2, 0.7],
          [3.7, 0.4]
        ],
        0.3
      )
      s.noise(0, 0.008, 0.7, 2800, 0.8, hit(1))
      s.ring(0.06, 0.5, 1080, 0.006)
      s.room(0.18)
    }
  ],
  page: [
    2,
    0.5,
    (s, v) => {
      s.noise(0, 0.34, 0.8, 1300, 0.7, (u) => sin(PI * pow(u, 0.7)) * (0.7 + 0.3 * sin(TAU * (6 + v) * u)), 4200)
      s.rasp(0.03, 0.3, 0.9, (u) => 0.25 + 0.3 * u, swell)
      s.noise(0.3, 0.1, 0.8, 700, 0.7, hit(2), 420)
      s.thump(0.31, 0.3, 150, 95, 0.025)
    }
  ],
  stamp: [
    2,
    0.8,
    (s, v) => {
      s.noise(0, 0.03, 0.25, 1800, 1, late(1))
      s.thump(0.035, 1.3, 150 - 12 * v, 66, 0.055)
      s.struck(
        0.035,
        0.5,
        240,
        0.03,
        [
          [1, 1],
          [2.4, 0.6],
          [4.3, 0.4]
        ],
        0.4
      )
      s.noise(0.035, 0.03, 0.9, 900, 0.6, hit(2))
      s.noise(0.12, 0.05, 0.2, 2200, 1.4, swell)
      s.room(0.3, 1.15)
    }
  ],
  cap: [
    1,
    0.35,
    (s) => {
      s.thump(0, 0.8, 620, 330, 0.018)
      s.noise(0, 0.01, 0.8, 3000, 0.8, hit(1.5))
      s.ring(0.001, 0.5, 1320, 0.018)
      s.room(0.2)
    }
  ],
  undo: [
    2,
    0.6,
    (s, v) => {
      for (let i = 0; i < 4; i++) {
        const at = i * (0.12 + 0.01 * v)
        s.noise(at, 0.115, 0.9 - 0.12 * i, i & 1 ? 760 : 580, 1, swell)
        s.rasp(at, 0.11, 0.35, () => 0.12, swell)
        s.noise(at + 0.07, 0.03, 0.25, 1500, 9, swell, 1900)
      }
    }
  ],
  count: [
    1,
    0.5,
    (s) => {
      s.struck(0, 0.9, 587.3, 0.05, BAR, 0.8)
      s.ring(0, 0.4, 1174.7, 0.05)
      s.noise(0, 0.005, 0.8, 4000, 0.8, hit(1))
      s.thump(0, 0.4, 170, 110, 0.03)
      s.room(0.3)
    }
  ],
  go: [1, 1.5, (s) => go(s, 349.2)],
  goM: [1, 1.5, (s) => go(s, 370)],
  lap: [
    1,
    1.4,
    (s) => {
      for (const [at, g] of [
        [0, 1],
        [0.13, 0.8]
      ])
        for (const [m, a, d] of [
          [1, 0.8, 0.3],
          [2.01, 0.4, 0.2],
          [2.76, 0.5, 0.12],
          [5.4, 0.25, 0.05]
        ]) {
          s.ring(at, a * g, 1174.7 * m, d)
          s.ring(at, a * g * 0.5, 1174.7 * m * 1.004, d)
        }
      s.noise(0, 0.004, 0.6, 6000, 0.8, hit(1))
      s.room(0.15)
    }
  ],
  star: [1, 1.5, (s) => star(s, 698.5)],
  starM: [1, 1.5, (s) => star(s, 740)],
  deny: [
    1,
    0.45,
    (s) => {
      for (const [at, f] of [
        [0, 155.6],
        [0.13, 146.8]
      ]) {
        s.thump(at, 1, f * 1.4, f, 0.045)
        s.struck(
          at,
          0.3,
          f * 2,
          0.03,
          [
            [1, 1],
            [2.1, 0.5]
          ],
          0.5
        )
        s.noise(at, 0.015, 0.4, 1000, 0.7, hit(2))
      }
      s.room(0.15)
    }
  ],
  whoosh: [
    3,
    0.55,
    (s, v) => {
      s.noise(0, 0.5, 1, 480 + 80 * v, 0.9, (u) => sin(PI * pow(u, 1.4)), 2600)
      s.rasp(0.05, 0.4, 0.35, (u) => 0.15 + 0.5 * swell(u), swell)
    }
  ],
  draw: [
    3,
    0.55,
    (s, v) => {
      const sp = (u) => 0.05 + 0.24 * pow(sin(PI * pow(u, 0.8)), 1.3)
      s.rasp(0, 0.48, 3, sp, (u) => min(1, u * 30) * min(1, (1 - u) * 12))
      s.rasp(0, 0.48, 1.4, (u) => 2.3 * sp(u), swell)
      s.ring(0, 0.25, 330 + 40 * v, 0.02)
      s.ring(0.47, 0.12, 390, 0.015)
    }
  ],
  // for word(): D5, moved by playback rate
  pluck: [
    1,
    1.0,
    (s) => {
      s.pluck(0, 0.8, 587.33, 0.8, 0.6)
      s.ring(0, 0.35, 1174.7, 0.11)
      s.ring(0, 0.16, 587.33 * 5.4, 0.02)
      s.noise(0, 0.004, 0.4, 4500, 0.8, hit(1))
    }
  ],

  // everything with a voice of its own, and what the sheets and the tools asked for
  ...VOICES,
  ...SCENES
}

export const NAMES = Object.keys(SOUNDS)
export const variants = (name) => SOUNDS[name][0]

// Nothing worth hearing above 9 kHz: these are made and kept at half the rate, which halves their memory
const DULL = new Set(
  (
    'whale roarbig waking stomp machine wingbeat snail thunder fireworks monk trumpet neon power rain glide rub splat cape tape fold quill horn hornM toot ' +
    'chime toll bell taiko meow motor barrier rim creak ting nib nibM land boom'
  ).split(' ')
)
export const rateOf = (name, sr) => (DULL.has(name) || name in SCENES ? sr / 2 : sr)
// These go round for ever: so many seconds of their end are folded into their beginning, and the seam is gone
export const LOOPS = { rim: 0, glide: 0.5, rain: 0.5, hiss: 0.5, wind: 0.5, drip: 0.5, crickets: 0.5, glitter: 0.5, polisher: 0.5 }

// sr is the rate of the result: pass rateOf(name, the rate of the machine)
export function bake(name, variant, sr) {
  const [, seconds, how] = SOUNDS[name]
  let seed = 7 + variant * 101
  for (const c of name) seed = Math.imul(seed, 31) + c.charCodeAt(0)
  const s = new Sheet(sr, seconds, dice(seed)),
    { o } = s,
    round = name in LOOPS
  how(s, variant)
  const n = o.length,
    tail = min(n, (sr * 0.02) | 0),
    over = round ? (LOOPS[name] * sr) | 0 : 0
  let peak = 1e-9,
    dc = 0
  for (let i = 0; i < n; i++) {
    dc += (o[i] - dc) * 0.002
    o[i] -= dc
    if (!round && i >= n - tail) o[i] *= (n - 1 - i) / tail
  }
  for (let i = 0; i < over; i++) o[i] = o[i] * sin((PI * i) / over / 2) + o[n - over + i] * sin((PI * (1 - i / over)) / 2)
  const out = over ? o.slice(0, n - over) : o
  for (const y of out) peak = max(peak, abs(y))
  for (let i = 0; i < out.length; i++) out[i] /= peak
  return out
}

/** Sixteen bits are enough for a noise, and take half the memory. */
export const pack = (x) => Int16Array.from(x, (y) => Math.round(y * 32767))

// The same file is its own worker, so baking never costs the game a frame.
// Asked for names it bakes them, one message for each; asked for the room or the hall of the gallery (scenes.js) it draws that, one message for each ear.
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  const PLACES = { room, hall }
  self.onmessage = ({ data: { sr, names = [], place } }) => {
    for (const name of names)
      for (let v = 0; v < variants(name); v++) {
        const rate = rateOf(name, sr),
          x = pack(bake(name, v, rate))
        self.postMessage({ name, v, x, rate }, [x.buffer])
      }
    if (place)
      for (const ear of [0, 1]) {
        const x = PLACES[place](sr, ear)
        self.postMessage({ ear, x }, [x.buffer])
      }
    self.close()
  }
}
