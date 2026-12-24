// Blackout: gel pens on black paper. A city in the rain with the power out, and you are the generator.
import { BRIDGES, M, MOUTH, ROAD, START } from './blackout/road.js'
import { PAL, theme } from './blackout/look.js'
import { bowl } from './blackout/bowl.js'
import { canal } from './blackout/canal.js'
import { city } from './blackout/city.js'
import { arcade, clawMachine } from './blackout/claw.js'
import { fish } from './blackout/fish.js'
import { height, surface } from './blackout/land.js'
import { giant } from './blackout/giant.js'
import { FIGURES, life } from './blackout/life.js'
import { market } from './blackout/market.js'
import { MOVES } from './blackout/moves.js'
import { highway } from './blackout/ring.js'
import { arch, parking, socket } from './blackout/socket.js'
import { street } from './blackout/street.js'
import { traffic } from './blackout/traffic.js'
import { indoors, tunnel, yard } from './blackout/under.js'

export default {
  id: 'blackout',
  no: 5,
  name: 'Blackout',
  seed: 31,
  tagline: 'Somebody pulled the plug. You are the generator.',
  music: 'blackout',
  person: 'night owl',
  giant: { name: 'the octopus', wakes: 'IT WAS IN THE SOUP' },
  noise: {
    stone: ['KRZZT', 'BOOF', 'KRONK'],
    wood: ['KRAK', 'TOK'],
    metal: ['BZZT', 'KLONK', 'TWANG'],
    glass: ['FZZT', 'PLINK', 'TING'],
    paper: ['FFT'],
    cloth: ['FLOMP'],
    fruit: ['SPLAT'],
    water: ['SPLOSH'],
    car: ['HONK', 'BEEP']
  },
  reach: 1.35,
  burst: { r: 48, sound: 'power' }, // the first slide of every lap throws the main switch
  pal: PAL,
  theme,
  road: ROAD,
  bridges: BRIDGES,
  start: START,
  shoulder: 1.2,
  blend: 3.2,
  height,
  surface,
  movers: MOVES,
  figures: FIGURES,
  /** It rains all night, and in the tunnel one can still hear that it does. */
  hear(A, S) {
    A.loop?.('rain', indoors(S.cam.position) ? 0.14 : 0.6)
  },
  build(w) {
    street(w)
    bowl(w)
    fish(w)
    arch(w)
    socket(w)
    parking(w)
    highway(w)
    market(w)
    canal(w)
    yard(w)
    tunnel(w)
    clawMachine(w)
    arcade(w)
    traffic(w)
    life(w)
    giant(w)
    city(w)
    const on = (s, d, h) => {
      const p = w.road.at(s, d, {})
      return [p.x, p.y + h, p.z]
    }
    w.spot('hero', on(57, -5.5, 2.7), [16, 15, 152], 62)
    w.spot('menu', on(14, 3, 2.4), [2, 15, 110], 60)
    w.spot('soup', [-14, 27, 186], [46, 8, 136], 60)
    w.spot('market', on(M.market + 14, -3, 2.1), on(M.market + 58, 0, 4.6), 62)
    w.spot('claw', [97, 38, 98], [66, 23, 14], 56)
    w.spot('canal', [72, 4.4, -93], [36, 1.6, -70], 60)
    w.spot('tunnel', on(MOUTH + 12, 1.5, 2), on(MOUTH + 50, 0, 2.6), 62)
    w.spot('spiral', [-122, 14, 70], [-70, 18, 94], 66)
    w.spot('highway', on(M.ring + 40, 5, 2.2), [-2, 32, 231], 60)
    w.spot('arcade', [48, 2.6, -4], [22, 3, -13], 62)
  }
}
