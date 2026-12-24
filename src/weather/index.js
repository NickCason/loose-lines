import * as THREE from 'three'
import { lerp } from '../core/math.js'
import { DEFAULT_THEME } from '../ink/page.js'
import { common, hang } from './common.js'
import { Fireflies } from './fireflies.js'
import * as FIRE from './fireworks.js'
import { Forecast, gust } from './forecast.js'
import { Glitter } from './glitter.js'
import { Lights } from './lights.js'
import * as NIGHT from './night.js'
import * as RAIN from './rain.js'
import * as SNOW from './snow.js'
import { Spray } from './spray.js'
import * as STORM from './storm.js'
import { overlay } from './style.js'
import * as WASH from './wash.js'

const V3 = (h) => new THREE.Vector3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255)
/** Which uniforms of the page are colours of the theme, for a mood that comes in slowly. */
const TINTS = {
    uPaper: 'paper',
    uInk: 'ink',
    uDry: 'dry',
    uShade: 'shade',
    uHaze: 'haze',
    uGlow: 'glow',
    uSkyTop: 'skyTop',
    uSkyLow: 'skyLow',
    uCloud: 'cloud'
  },
  /** How much nearer one stops drawing the fine lines, at the height of it. */
  DIM = { night: 0.25, rain: 0.2, snow: 0.2 },
  GROUND = ['asphalt', 'cobble', 'grass', 'wood', 'gravel', 'water', 'concrete', 'sand', 'plaza']

/** A map in its weather, before there is a session: so that its shaders can be rehearsed (src/ink/rehearsal.js). */
export const costume = (map) => ({ ...map, theme: new Weather({ map }).theme })
/**
 * The light and the weather of one session. It exists only if the sheet was opened in a mood (moods.js); then this file is fetched, and nobody else pays for it.
 *
 * Session makes it before the page, because it lays its style over that of the sheet (theme), calls begin() when everybody is there, step(t) before every physics step, rewind(t) and reset() where everybody else is told, and light(gl, camera) between the page and the car.
 * What is where at any moment follows from the clock: see Forecast.
 */
export class Weather {
  constructor(S) {
    const map = S.map,
      M = (this.mood = map.mood),
      kinds = { page: WASH.page, common }
    this.S = S
    this.sky = new Forecast(M)
    this.has = (k) => this.sky.ever(k)
    this.parts = []
    this.all = [] // everything loose (loose.js)
    this.fresh = true
    this.dark = { ...NIGHT.DARK, ...M.dark }
    this.dusk = V3(this.dark.lit)
    this.drops = { ...RAIN.DROPS, ...M.drops }
    this.drift = { ...SNOW.DRIFT, ...M.drift }
    // a street that is only wet from before glistens, but nothing runs any more
    if (this.has('rain')) kinds.rain = RAIN.rain
    else if (this.has('wet') || this.has('snow')) kinds.rain = { head: RAIN.rain.head }
    if (this.has('snow')) kinds.snow = SNOW.snow
    // a breeze moves the bunting; it takes more than that to lean the hatching
    if (this.has('lightning') || this.sky.most('wind') > 0.4) kinds.storm = STORM.storm
    else if (this.has('wind')) kinds.storm = { head: STORM.storm.head }
    // the night comes last: whatever else lies on the page is washed over with it
    if (this.has('night')) kinds.night = NIGHT.night
    if (this.has('fireworks')) kinds.fireworks = FIRE.fireworks
    kinds.settle = WASH.settle
    this.layers = Object.values(kinds)
      .map((k) => k.wash)
      .filter(Boolean)
    this.washed = this.layers.length > 1 // (the first only says what the others need to know)
    if (!this.washed) {
      delete kinds.page
      delete kinds.settle
    }
    this.theme = {
      ...map.theme,
      style: overlay(map.theme.style, kinds, {
        defines: Object.fromEntries(['night', 'rain', 'snow'].filter(this.has).map((k) => [k.toUpperCase(), 1])),
        uniforms: () => ({
          uBack: { value: new THREE.Matrix4() },
          uWet: { value: new THREE.Vector4() },
          uGale: { value: new THREE.Vector2(...(M.gale || [0.8, 0.6])).normalize() },
          uLeft: { value: null },
          uLaid: { value: null },
          uLays: { value: new THREE.Vector3() },
          ...NIGHT.uniforms(this.dark, V3, THREE.Vector4),
          ...RAIN.uniforms(this.drops, V3),
          ...SNOW.uniforms(this.drift, V3, THREE.Vector4),
          ...STORM.uniforms(V3, THREE.Vector4),
          ...FIRE.uniforms(V3, THREE.Vector4)
        }),
        frame: (page, camera) => this.frame(page, camera),
        wash: (page, camera) => this.wash?.draw(camera),
        mirrored: (...a) => this.lights?.mirrored(...a)
      })
    }
  }
  /** Everything is built: the page, the cars, the ground. */
  begin() {
    const S = this.S,
      U = S.page.u
    if (S.data.waterY !== undefined) U.uDark.value.w = S.data.waterY
    U.uAir.value = [U.uHaze.value, U.uShade.value]
    hang(S.data)
    S.page.objTex.needsUpdate = true
    if (this.mood.shadow === 0) S.page.shScene.visible = false // under a grey sky nothing throws one
    if (this.washed) this.wash = new WASH.Wash(S.page, this.layers)
    if (this.has('night')) this.parts.push((this.lights = new Lights(S, this.wash)))
    if (this.has('rain')) this.parts.push(new RAIN.Rain(S))
    if (this.has('snow')) this.parts.push(new SNOW.Snow(S, this.sky))
    if (this.has('rain') || this.has('wet') || this.has('snow')) this.parts.push(new Spray(S))
    if (this.has('wind')) this.parts.push(new STORM.Litter(S))
    if (this.has('lightning')) this.parts.push(new STORM.Lightning(S, this.sky, this.mood))
    if (this.has('fireworks')) this.parts.push(new FIRE.Fireworks(S, this.sky, this.mood))
    if (this.has('glitter')) this.parts.push(new Glitter(S, this.sky))
    if (this.has('fireflies')) this.parts.push(new Fireflies(S, this.sky))
    if (!this.sky.fixed) this._themes()
  }
  /** The colours of the sheet as it always is, and as it will be. */
  _themes() {
    const A = { ...DEFAULT_THEME, ...this.S.map.plain },
      B = this.S.page.theme,
      ink = (T) => (typeof T.ink === 'object' ? T.pen : T.ink),
      pick = (T, k) => V3(k === 'ink' ? ink(T) : T[k]),
      surf = (T, k) => V3({ ...DEFAULT_THEME.surf, ...T.surf }[k])
    this.tints = Object.entries(TINTS).map(([u, k]) => [this.S.page.u[u].value, pick(A, k), pick(B, k)])
    GROUND.forEach((k, i) => this.tints.push([this.S.page.u.uSurf.value[i], surf(A, k), surf(B, k)]))
    this.fog = [A.fog, B.fog]
    this.worn = -1
  }
  _dress(k) {
    if (!this.tints || k === this.worn) return
    this.worn = k
    for (const [to, a, b] of this.tints) to.lerpVectors(a, b, k)
    const [a, b] = this.fog
    this.S.page.u.uFog.value.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k), 0, 0)
  }
  /** Before every physics step. */
  step(t) {
    const S = this.S,
      F = this.sky
    if (S.phase === 'race' && F.t0 === Infinity) F.go(t)
    if (S.lap > 1) F.lap(S.lap, t)
    if (S.finale && S.phase === 'race') F.lap('last', t)
    // ten times a second is often enough for the road, and it only depends on the clock
    const k = Math.floor(t * 10) / 10
    if (k !== this.felt) {
      this.felt = k
      S.ground.wet = F.wet(k)
      S.ground.snow = F.at('snow', k)
    }
    for (const p of this.parts) p.step?.(t)
  }
  /** Before the sheet is drawn: what the clock says. */
  frame(page, camera) {
    const U = page.u,
      t = U.uTime.value,
      F = this.sky
    U.uBack.value.copy(camera.matrixWorld)
    this._dress(F.at('dress', t))
    U.uDark.value.x = F.at('night', t)
    U.uLit.value = Math.min(1, U.uDark.value.x * 3)
    const blow = gust(t, F.at('wind', t))
    U.uWet.value.set(F.wet(t), F.stain(t), F.at('rain', t), blow)
    U.uWind.value = 1 + blow * 3
    // what is far away goes under, in the dark, in rain and in snow, so it need not be drawn so finely (next time: this time everything is chosen already)
    page.ink.reach = 1 - Math.max(U.uDark.value.x * this.dark.pale * DIM.night, F.at('rain', t) * DIM.rain, F.at('snow', t) * DIM.snow)
    this._paint(U.uDark.value.x)
    if (this.S.ring && page.theme.medium !== 2) this.S.ring.u.uPale.value = U.uDark.value.x * this.dark.pale
    for (const p of this.parts) p.frame?.(camera, t)
    // night lifts, and nothing else; rain, fireworks and white pencil lay something on
    U.uLays.value.z = page.theme.medium === 2 || (this.has('rain') && U.uWet.value.y > 0) || U.uBursts.value > 0 ? 1 : 0
    // the very first picture is taken behind the cover: show everything once, so that a storm on lap two does not have to be compiled while somebody drives
    if (this.fresh) {
      this.fresh = false
      for (const m of this.all) {
        m.visible = true
        m.geometry.instanceCount = Math.max(1, m.geometry.instanceCount)
      }
    }
  }
  /** The car is a finished thing and has light of its own to reflect: the hour, and the lantern it is passing under. */
  _paint(night) {
    const S = this.S
    if (!this.lights) return
    ;(S.heroes ?? [S.hero]).forEach((hero, i) => {
      const H = hero?.u,
        v = S.v?.[S.seats ? S.cars.indexOf(S.seats[i].car) : 0]
      if (!H || !v) return
      if (S.page.theme.medium !== 2) H.uNight.value = night * this.dark.car
      H.uDusk.value.copy(this.dusk)
      this.lights.over(v.x, v.y, v.z, H.uLamp.value, H.uLampAt.value)
      H.uLamp.value.w *= night * 0.36
    })
  }
  /** What goes on and on. A: the sound of the game, or the one that writes into a film. */
  hear(A, t) {
    const F = this.sky,
      v = this.S.v?.[0],
      rain = F.at('rain', t),
      wet = F.wet(t),
      wind = F.at('wind', t),
      goes = {
        rain,
        snow: F.at('snow', t),
        hiss: v && v.grounded !== false ? (wet * Math.min(32, v.speed ?? Math.abs(v.fwd || 0))) / 32 : 0, // tyres on a wet road
        wind: wind * gust(t, wind), // of a breeze one hears next to nothing
        drip: this.has('rain') ? (wet - rain) * (1 - rain) : 0, // from the gutters, when it is over
        crickets: F.at('fireflies', t),
        glitter: F.at('glitter', t)
      }
    for (const k in goes) if (goes[k] > 0.02) A.loop?.(k, Math.min(1, goes[k]))
  }
  /** The page lies there, the car is not on it yet. */
  light(gl, camera) {
    for (const p of this.parts) p.draw?.(gl, camera)
  }
  rewind(t) {
    this.sky.rewind(t)
    for (const p of this.parts) p.rewind?.(t)
  }
  reset() {
    this.sky.reset()
    this.felt = NaN
    for (const p of this.parts) p.reset?.()
  }
  dispose() {
    for (const p of this.parts) p.dispose?.()
    this.wash?.dispose()
  }
}
