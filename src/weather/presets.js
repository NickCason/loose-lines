/**
 * Moods for whole kinds of drawing, whatever is drawn: pen, brush, blueprint, crayon. A map takes them as they are or adds what is its own (lanterns to build, a place for the fireworks, something for the lightning to strike):
 *   import { PEN } from '../weather/presets.js'
 *   moods: { rain: PEN.rain, night: { ...PEN.night, build: lanterns } }
 * What the fields mean: moods.js and forecast.js.
 */
import { afloat, festa } from './build.js'

/** Light ink for whatever is written over a dark page. */
const PALE = { '--pen': '#fdf3dc', '--halo': '#1b2145', '--hot': '#ff9a48', '--cool': '#9fd0ff', '--gold': '#ffc53a' }

export const PEN = {
  night: {
    name: 'Night',
    line: 'Somebody left the lights on. All of them.',
    night: 1,
    wet: 0.8,
    wind: 0.2,
    fireworks: 1,
    build: festa,
    theme: { ink: 0x12101f, envTop: 0x10163a, envLow: 0x4a4c8a, envGround: 0x1c1e40, hud: PALE }
  },
  rain: {
    name: 'Rain',
    line: 'The colours run. So does everybody else.',
    // it stops for the last lap: then the page dries, lighter than it was, and keeps every edge that the water left
    plan: [
      { dress: 1, rain: 0.9, wind: 0.35 },
      { lap: 'last', at: 5, over: 14, rain: 0, wind: 0.12, dress: 0.35 }
    ],
    shadow: 0,
    theme: {
      skyTop: 0x71829f,
      skyLow: 0xc3c8d0,
      haze: 0xc9d0da,
      shade: 0x8b95c4,
      dry: 0xc9ccd6,
      fog: [36, 330],
      wash: [1, 0.36, 0.34, 0.85],
      bleed: 6.5,
      edge: 1,
      smoke: [0xdfe9f2, 0xcbdaea, 0xe9f0f5],
      envTop: 0x7f90aa,
      envLow: 0xd3d7da,
      envGround: 0x8d93a3
    }
  },
  // the same machinery as the night, with warm water in the jar: a glaze over the page, the sun where the moon was
  evening: {
    name: 'Evening',
    line: 'The shadows have further to go than you do.',
    night: 1,
    wind: 0.15,
    theme: {
      sun: [0.9, 0.3, -0.36],
      skyTop: 0x9db6dc,
      skyLow: 0xffe2bd,
      haze: 0xffe9d2,
      shade: 0x9a86c4,
      smoke: [0xffe9d0, 0xf6d6c0, 0xe9d2e0],
      envTop: 0x8d92cc,
      envLow: 0xffc290,
      envGround: 0xa98078
    },
    dark: {
      lit: 0xffdcae,
      shade: 0xa288c0,
      far: 0xf6bd9c,
      top: 0x9aa2dc,
      low: 0xffb684,
      sea: 0xc9a0bc,
      moon: 0xfff4d2,
      at: [1.95, 0.13, 0.058],
      pane: 0xffd27c,
      home: 0.14,
      stars: 0,
      spots: 0,
      car: 0.3,
      pale: 0
    }
  }
}

export const BRUSH = {
  snow: {
    name: 'First snow',
    line: 'The page is empty again. Draw it back.',
    snow: 1,
    wind: 0.25,
    shadow: 0,
    drops: { wash: 0xdfe8f5 },
    // the sky is painted grey, so that the bare paper is snow
    theme: {
      skyTop: 0x76839f,
      skyLow: 0xb3bccb,
      haze: 0xc3cad6,
      fog: [40, 330],
      smoke: [0xffffff, 0xeef2f9, 0xe2e9f4],
      stain: { kind: 'dust', colours: [0xf4f7fb, 0xdfe8f2] },
      ridgeCol: [0xd9dee7, 0xc3cbd8, 0xa9b4c6]
    }
  },
  // the first light: pale washes one over the other, and mist between the hills
  dawn: {
    name: 'Dawn',
    line: 'Nobody has said a word yet.',
    night: 1,
    wind: 0.05,
    theme: {
      sun: [-0.1, 0.3, 1],
      skyTop: 0xaebbd0,
      skyLow: 0xf6d9cb,
      haze: 0xf3e4dc,
      fog: [18, 250],
      envTop: 0x9fb0cc,
      envLow: 0xffd3bf,
      envGround: 0xb9b0b8
    },
    dark: {
      lit: 0xfff0e4,
      shade: 0xa3add0,
      far: 0xf4ddd4,
      top: 0xa7b7d6,
      low: 0xffcdb6,
      sea: 0xbcc6dc,
      moon: 0xfff3e4,
      at: [-0.1, 0.1, 1e-4], // no sun of its own: there is a red one standing in the landscape
      pane: 0xffd9a0,
      home: 0.1,
      stars: 0,
      spots: 0,
      car: 0.22,
      pale: 0
    }
  },
  night: {
    name: 'Fireflies',
    line: 'Drive softly. Somebody is blinking at somebody.',
    night: 1,
    fireflies: 1,
    wind: 0.1,
    build: afloat,
    theme: { ink: 0x0b0c14, envTop: 0x141a2c, envLow: 0x56638a, envGround: 0x1d2338, hud: PALE },
    dark: {
      lit: 0x7f8db2,
      shade: 0x2d3654,
      far: 0x5d6b92,
      top: 0x1c2338,
      low: 0x626f94,
      sea: 0x222b48,
      moon: 0xfaf6e6,
      at: [0.62, 0.3, 0.1],
      pane: 0xffcf80,
      home: 0.55
    }
  }
}

export const BLUEPRINT = {
  night: {
    name: 'Night shift',
    line: 'Nobody here but the machines. They prefer it.',
    night: 1,
    wet: 0.6,
    theme: { hud: PALE },
    dark: {
      lit: 0x9fb0e2,
      shade: 0x5566a8,
      far: 0x7280ba,
      top: 0x343f70,
      low: 0x6d7bb2,
      sea: 0x4c5c9a,
      moon: 0xf4f1dc,
      at: [-0.5, 0.4, 0.034],
      pane: 0xffcf7a,
      home: 0.6
    }
  },
  storm: {
    name: 'Storm',
    line: 'The first lap is dry. Enjoy it.',
    plan: [{ wind: 0.2 }, { at: 12, over: 24, wind: 0.6, dress: 0.4 }, { lap: 2, over: 12, dress: 1, wind: 1, rain: 1, lightning: 1 }],
    gale: [0.55, 0.83],
    drops: { wash: 0x9cc0ee, slant: 0.2 },
    theme: {
      paper: 0x112f66,
      skyTop: 0x0c2146,
      skyLow: 0x1c3f74,
      haze: 0x1a3c70,
      dry: 0x0f2850,
      fog: [60, 330],
      smoke: [0x9cc0ee, 0xc9dcf5, 0x7fa6da]
    }
  }
}

export const CRAYON = {
  glitter: {
    name: 'Glitter',
    line: 'It will be in the carpet for years.',
    glitter: 1
  }
}
