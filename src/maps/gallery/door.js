// Into the museum, in through a painting and out again: what is on the screen while one sheet is put away and the next is drawn.
import * as THREE from 'three'
import { clamp, lerp, smooth } from '../../core/math.js'
import { file } from '../../core/file.js'
import { order, Pictures } from '../../ink/picture.js'
import { rehearse } from '../../ink/rehearsal.js'
import { buildSheet, loadMap, SHEETS } from '../index.js'
import { PLACES } from './plan.js'

/** The sheet somebody is driving towards is drawn beforehand, in the sky it hangs in, so that nobody has to wait inside a painting; and where the driver can do that on the side, its shaders are translated. One sheet at a time. */
let ahead = null
export function prepare({ id, mood }, { gl, level }) {
  if (ahead?.id === id && ahead.mood === mood) return
  forget()
  const me = (ahead = { id, mood, data: buildSheet(id, mood), end() {} })
  me.data.catch(() => ahead === me && forget())
  if (gl.extensions?.has('KHR_parallel_shader_compile'))
    loadMap(id, mood)
      .then((map) => {
        if (ahead === me) me.end = rehearse(gl, map, level)
      })
      .catch(() => {})
}
/** Nobody went in after all. */
export function forget() {
  ahead?.end()
  ahead = null
}
const take = (id, mood) => {
  const it = ahead?.id === id && ahead.mood === mood ? ahead : { data: buildSheet(id, mood), end() {} }
  if (ahead === it) ahead = null
  return it
}

/** The picture of a sheet over the whole screen, exactly where the canvas has just been. It goes on moving while the machine is busy, because the browser moves it. If nobody has painted it in this mood yet, it is the one without. */
function still(id, { mood = null, inked = false, closer = 0 } = {}) {
  const e = document.createElement('div'),
    paint = (name) => `url(${file(`./sheets/${name}.webp`)}) center/cover`,
    layer = (...names) => {
      const i = document.createElement('i')
      i.style.cssText = `position:absolute;inset:0;background:${names.map(paint).join(',')}`
      e.append(i)
      return i
    }
  e.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none'
  const first = mood ? layer(`${id}-${mood}`, id) : layer(id),
    walking =
      closer &&
      first.animate([{ transform: 'none' }, { transform: `scale(${1 + closer})` }], {
        duration: 9000,
        fill: 'both',
        easing: 'cubic-bezier(.2,.6,.5,1)'
      })
  if (inked) layer(id + '-ink').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 60, fill: 'both', easing: 'ease-in-out' })
  document.getElementById('page').after(e)
  return {
    /** Stand still. Returns how much larger it has become by now. */
    halt() {
      if (!walking) return 1
      walking.pause()
      return 1 + closer * (walking.effect?.getComputedTiming().progress ?? 0)
    },
    /** What was behind it comes through. */
    async lift(ms = 420) {
      await e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'both', easing: 'ease-in-out' }).finished.catch(() => {})
      e.remove()
    }
  }
}

const SHAPE = 760 / 532,
  SECS = 2.7,
  _p = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _t = new THREE.Vector3()
/** How far the reader's eye must open to see what the picture of a sheet shows. It is a little wider than high; on any other screen it was cut to fit, and so is this view. closer: the picture has been enlarged so many times in the meantime. */
export const framed = (spot, aspect, closer = 1) =>
  (Math.atan((Math.tan((spot.fov * Math.PI) / 360) * Math.min(1, SHAPE / aspect)) / closer) * 360) / Math.PI
/** From where the picture of a sheet was painted (its spot 'hero') to the place behind the car. k: 0 to 1. */
export function walk(S, aspect, k) {
  const spot = S.data.spots.hero,
    C = S.cam,
    c = S.car,
    go = smooth(0.12, 1, k)
  S.chase.snap(c)
  S.chase.step({ ...S.v[0], speed: 0, fwd: 0, slide: 0, grounded: true, ay: 0 }, 1 / 60, aspect, {})
  _p.copy(C.position)
  _q.copy(C.quaternion)
  const fov = C.fov
  C.position.set(...spot.from)
  C.up.set(0, 1, 0)
  C.lookAt(_t.set(...spot.to))
  const far = C.position.distanceTo(_p),
    lift = Math.sin(go * Math.PI) * Math.min(6, far * 0.12)
  C.position.lerp(_p, go)
  C.position.y += lift
  C.quaternion.slerp(_q, smooth(0.25, 0.95, k))
  C.fov = lerp(framed(spot, aspect, S.closer), fov, go)
  C.updateProjectionMatrix()
  C.updateMatrixWorld()
}

/** What the interface wants to see in the hall, { sheets, skies, two }: it is asked on every way in. */
const wishes = (game) => game.ui.hall?.() || {}
/** For the rehearsal: a painting, and something flat. */
function props(page) {
  const P = new Pictures(page)
  P.window(PLACES[0])
  P.flat([], document.createElement('canvas'))
  return P
}
/** The way into a sheet that was entered through its painting, and the seconds it takes. */
const landing = Object.assign((S, aspect) => walk(S, aspect, clamp(S.phaseT / SECS)), { secs: SECS })

/**
 * Into the museum by the front door. Its own picture is on the screen at once, and moves a little, while the house is built behind it; then the reader stands in the same place and walks up to the car.
 * quiet: the interface is not told (behind a title it has work of its own). more: { sheets, skies, two }, see Hall.
 */
export async function come(game, { quiet = false, ...more } = {}) {
  if (!quiet) game.ui.leaving?.()
  const cover = still('gallery', { closer: 0.05 }),
    want = { ...wishes(game), ...more }
  for (const id of SHEETS.slice(0, 3)) order(id, want.skies?.[id])
  try {
    const S = await game.open('gallery', 'hub', { walk: !want.from, ...want, quiet: true, props })
    if (S) S.closer = cover.halt()
    if (S && !quiet) game.ui.opened?.('gallery', 'hub', S)
    return S
  } finally {
    cover.lift(600)
  }
}
/** d: what the hall said with 'portal'. A sheet that cannot be drawn gives the car back. */
export async function enter(game, { id, mode, mood = null, two = false, there }) {
  const hall = game.session,
    wish = { id, mode, mood, two: !!two, little: false },
    { data, end } = take(id, mood)
  try {
    await Promise.all([there, data])
  } catch (e) {
    console.warn('no way into', id, e.message)
    end()
    hall.refuse(id)
    if (!(await game.ui.anew?.(e, wish))) game.ui.refused?.(e)
    return
  }
  if (game.session !== hall) return end() // somebody has chosen something else in the meantime
  const cover = still(id, { mood, inked: !mood })
  game.ui.waiting?.(id) // its road in the corner, drawn as far as the work has got
  await new Promise((ok) => setTimeout(ok, 90)) // one picture for the browser to show, before the big silence
  try {
    // two people have two cameras: they come in from above, as always
    const S = await game.open(id, mode, {
      quiet: true,
      data,
      mood,
      ...(two ? { two } : { arrive: landing })
    })
    if (!S) return
    if (!two) S.page.u.uReveal.value.z = 1e6
    game.via = id
    game.ui.opened?.(id, mode, S)
  } catch (e) {
    console.error(e)
    if (await game.ui.anew?.(e, wish)) return
    await come(game) // whatever is wrong with that sheet, nobody is left standing in the dark
    game.ui.refused?.(e)
  } finally {
    end()
    game.ui.waiting?.()
    cover.lift(560)
  }
}
/** Back out of the sheet that is open now, into the hall. */
export async function leave(game) {
  const { id: from, mood } = game.session.map,
    was = mood?.id ?? null
  game.ui.leaving?.()
  const cover = still(from, { mood: was })
  game.via = null
  try {
    const S = await game.open('gallery', 'hub', { ...wishes(game), quiet: true, from, was, props })
    if (S) game.ui.opened?.('gallery', 'hub', S)
  } finally {
    cover.lift(260)
  }
}
