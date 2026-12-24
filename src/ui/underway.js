// Something is being prepared, and somebody waits for it. What they see is a road that is drawn as far as the work has got, with their own car at the end of the line. Never a loop: a loop says nothing.
import './underway.css'
import { CATALOGUE } from '../maps/catalogue.js'
import { SECRET } from '../maps/index.js'
import { work } from '../ink/rehearsal.js'
import { brush, curve, el, hex, rnd } from './ink.js'

const NS = 'xmlns="http://www.w3.org/2000/svg"',
  /** The share of the way that goes to building the sheet. The worker does not say how far it is, so until it is done the line only creeps up to here. */
  BUILT = 0.3,
  CREEP = 1.3 // seconds in which it does two thirds of that

/** The car from above, its nose to the right, in the middle of 0 0. */
const car = (paint) =>
  `<g class="me"><g transform="rotate(90) scale(.3)"><path style="fill:${hex(paint.c)}" d="M-26 52Q-32 20-27-20Q-24-58 0-60Q24-58 27-20Q32 20 26 52Q0 60-26 52Z"/><path class="glass" d="M-18-14Q0-26 18-14L15 4Q0-2-15 4ZM-14 24Q0 30 14 24L16 38Q0 44-16 38Z"/></g></g>`

/** A road from above: all of it as a thin line, and over that as much as has been drawn. d: the line, w and h: the paper it is on. */
export const roadSoFar = (d, w, h, paint, cls = '') =>
  `<svg ${NS} class="so-far ${cls}" viewBox="-22 -22 ${(w + 44).toFixed(0)} ${(h + 44).toFixed(0)}" aria-hidden="true"><path class="back" d="${d}"/><path class="plan" d="${d}"/><path class="done" pathLength="1" d="${d}"/>${car(paint)}</svg>`

/** The road of a sheet, small. Of one that is in no catalogue, and of hers, which is to be a surprise from above, only a straight line. */
export function sheetSoFar(id, paint, cls) {
  if (!CATALOGUE[id] || id === SECRET) return lineSoFar(paint, cls)
  const n = CATALOGUE[id].way.split(' ').map((v) => v * 0.24),
    P = []
  for (let i = 0; i < n.length; i += 2) P.push([n[i], n[i + 1]])
  P.push(P[0])
  return roadSoFar(curve(P), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1])), paint, cls)
}

/** The same without a road of its own: a straight line from left to right. */
export const lineSoFar = (paint, cls = '') =>
  `<div class="so-far straight ${cls}" aria-hidden="true"><svg ${NS} class="ground" viewBox="0 0 600 12" preserveAspectRatio="none"><path class="back" d="M0 6H600"/><path class="plan" d="M0 6H600"/><path class="done" d="${brush(0, 2.5, 600, 7, rnd(19))}"/></svg><svg ${NS} class="driver" viewBox="-22 -12 44 24">${car(paint)}</svg></div>`

/**
 * Draw whatever .so-far is in there, as far as the work has got. host: where to look for it. Returns a function that ends it, with the line drawn to its end.
 * Everything that the graphics driver is asked for from now on belongs to the work (fresh: false: and what it has been asked for already). usual: so much of it there is as a rule.
 */
export function underway(host, { usual = work.usual, fresh = true } = {}) {
  const e = host.querySelector('.so-far')
  if (!e) return () => {}
  if (fresh) work.begin()
  const put = e.matches('.straight') ? straight(e) : along(e),
    t0 = performance.now()
  let k = 0,
    last = t0,
    raf = 0
  const step = () => {
    const t = performance.now(),
      dt = (t - last) / 1000,
      [done, asked] = work.far,
      aim = asked ? BUILT + (1 - BUILT) * Math.min(1, done / Math.max(asked, usual)) : BUILT * (1 - Math.exp(-(t - t0) / 1000 / CREEP))
    last = t
    // quickly to where the work is, and from there on slowly, so that a long step does not look like the end of it
    k = Math.min(0.985, Math.max(k + (aim - k) * (1 - Math.exp(-dt * 7)), k + dt * 0.006))
    put(k)
    raf = requestAnimationFrame(step)
  }
  step()
  return () => {
    cancelAnimationFrame(raf)
    put(1)
  }
}
/** Along its road. */
function along(e) {
  const line = e.querySelector('.done'),
    me = e.querySelector('.me'),
    long = line.getTotalLength()
  return (k) => {
    const a = line.getPointAtLength(Math.max(0, k * long - 3)),
      b = line.getPointAtLength(k * long + 3)
    line.style.strokeDashoffset = 1 - k
    me.setAttribute(
      'transform',
      `translate(${((a.x + b.x) / 2).toFixed(1)} ${((a.y + b.y) / 2).toFixed(1)}) rotate(${((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI).toFixed(1)})`
    )
  }
}
/** From left to right. */
function straight(e) {
  const line = e.querySelector('.done'),
    me = e.querySelector('.driver')
  return (k) => {
    line.style.transform = `scaleX(${k.toFixed(4)})`
    me.style.left = (k * 100).toFixed(2) + '%'
  }
}
