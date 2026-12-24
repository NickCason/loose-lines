import { clamp } from '../core/math.js'
import { score } from './film/sound.js'
import { shoot, stage } from './film/studio.js'
import { fonts, titleBlock } from './film/titles.js'

/**
 * "Keep this bit": eight seconds of the flip-book as a film.
 *
 *   const film = await game.clip({ shape: 'square', seconds: 8 })     a Blob, or null if it was called off. The flip-book must be open; the film is what it shows: this moment (a little past the middle), its camera, its speed.
 *     shape     'square' 1080 x 1080, 'wide' 1920 x 1080, 'tall' 1080 x 1920
 *     fps       30 or 60 (60, or 30 on a phone)
 *   events      'clip' { k: 0..1 } while it works; 'clip' { done: true, k: 1, type, sound, seconds, fps } at the end; 'clip' { error }
 *   game.clip(false)                                                   call it off
 * A share sheet needs a fresh tap: wait for the film, then let a second tap call navigator.share({ files: [new File([film], 'name.mp4', { type: film.type })] }).
 *
 * The engine, the tyres, the crashes and the music are played again for it (film/sound.js), and every picture is drawn again (film/studio.js).
 */
export const SIZE = { square: [1080, 1080], wide: [1920, 1080], tall: [1080, 1920] }
export const phone = () => matchMedia('(pointer: coarse)').matches
const LEAD = 0.62

export async function film(game, { shape = 'square', seconds = 8, fps = 0 } = {}) {
  const S = game.session,
    F = S?.flip
  if (!F || game.filming) return null
  const [W, H] = SIZE[shape] || SIZE.square,
    job = game.filmed(),
    say = (d) => S.emit('clip', d),
    held = F.held,
    was = F.t
  fps = fps || (phone() ? 30 : 60)
  let out = null,
    T = null
  try {
    say({ k: 0 })
    F.held = true
    F.direct.work()
    await fonts()
    const plan = moments(F, seconds, fps),
      n = plan.length,
      sound = await score(S.audio, n / fps, hear(F, plan, fps, W / H)).catch((e) => console.warn('the film will be silent:', e.message))
    if (!job.off) {
      T = stage(game, W, H)
      out = await shoot(T, { fps, n, sound, draw: draw(F, T, plan, fps), off: () => job.off, say: (k) => say({ k: k * 0.97 }) })
    }
    if (out && !job.off) say({ done: true, k: 1, type: out.type, sound: !!out.sound, seconds: n / fps, fps })
  } catch (e) {
    say({ error: e.message })
    throw e
  } finally {
    T?.close()
    game.filming = null
    F.held = held
    if (game.session === S && S.flip === F) {
      F.t = was
      game.resize()
      if (job.shut) game.flipbook(false)
      else F.show(game.aspect)
    }
    job.end()
  }
  return job.off ? null : out
}
/** The moments to draw, one per picture, so that the moment on screen comes a little past the middle. The director's slow motion counts. */
function moments(F, seconds, fps) {
  const n = Math.round(seconds * fps),
    v = Math.abs(F.speed) || 1,
    L = [F.t],
    step = (t) => (v * F.direct.pace(t)) / fps
  for (let t = F.t; L.length < n * LEAD && t > F.from; ) {
    t = Math.max(F.from, t - step(t))
    L.unshift(t)
  }
  for (let t = F.t; L.length < n && t < F.to; ) {
    t = Math.min(F.to, t + step(t))
    L.push(t)
  }
  for (let t = L[0]; L.length < n && t > F.from; ) {
    t = Math.max(F.from, t - step(t))
    L.unshift(t)
  }
  return L
}
function draw(F, T, plan, fps) {
  const block = titleBlock(F.S.map, T.W, T.H)
  let take = null,
    from = 0
  return (i) => {
    T.beat(Math.floor((i / fps) * 8), (1 - (((i / fps) * 1.8) % 1)) ** 2)
    F.t = plan[i]
    F.show(T.W / T.H)
    T.take()
    T.x.drawImage(block.c, block.x, block.y)
    const D = F.direct,
      a = D._span(plan[i]).a,
      cut = D.take !== take || a !== from
    take = D.take
    from = a
    return cut
  }
}
/** What is heard at second s of the film. */
function hear(F, plan, fps, aspect) {
  let was = plan[0] - 1e-4
  F.ears()
  return (A, s, dt) => {
    const f = clamp(s * fps, 0, plan.length - 1),
      n = Math.floor(f),
      t = plan[n] + ((plan[n + 1] ?? plan[n]) - plan[n]) * (f - n)
    F.glance(t, aspect)
    F.listen(dt, was, t, Math.abs(F.speed) * F.direct.pace(t), A)
    was = t
  }
}
