import * as THREE from 'three'
import { clamp, lerp, smooth, wrapPi } from '../core/math.js'
import { file } from '../core/file.js'
import { pieceFor } from '../audio/index.js'
import { Flip } from './replay.js'
import { SIZE, phone } from './clip.js'
import { critic } from './critic.js'
import { Card } from './film/card.js'
import { cue, score } from './film/sound.js'
import { telling } from './film/story.js'
import { shoot, stage } from './film/studio.js'
import { fonts, titleBlock } from './film/titles.js'

/**
 * "The good bits": the whole run as a film of about half a minute, cut to the music of the sheet by itself.
 *
 *   const film = await game.goodBits()                    play it at once, on a canvas that is laid over the game's. After the finish, or from the flip-book, if game.canFilm. Null if there is nothing to tell
 *     film.canvas, film.seconds
 *     film.again()          from the beginning
 *     film.stop()           take the canvas away and put everything back
 *     events                'reel' { playing: true, second, seconds } four times a second; { over: true } when the last picture has come to rest, where it stays; { error }
 *
 *   const file = await game.reel({ shape: 'tall' })       the same as a file, to keep. A Blob, or null if there was too little to tell, or if it was called off
 *     shape     'tall' 1080 x 1920 (what you get on a phone), 'square' 1080 x 1080, 'wide' 1920 x 1080 (what you get elsewhere)
 *     fps       30 or 60. Left out: 60 where that does not take too long, 30 on phones and everywhere else
 *     said      what the critic says about it (critic.js), if somebody has asked already; its headline goes on the last picture
 *     events    'reel' { k: 0..1, what: 'choosing' | 'sound' | 'drawing' } while it works, and with 'drawing' also { picture, second, seconds }: the canvas with the picture that has just been drawn, to be copied at once, for instance onto a strip of film; 'reel' { done: true, k: 1, type, sound, seconds } at the end; 'reel' { error }
 *   game.reel(false)                                      call it off
 * To hand it over, see clip.js: a share sheet needs a fresh tap.
 *
 * What is told, and when, is worked out in film/story.js; how it ends, in film/card.js. The engine and the crashes are played again under the music, which keeps its time whatever the pictures do.
 */
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))

export async function reel(game, { shape = phone() ? 'tall' : 'wide', fps = 0, said = null } = {}) {
  if (!game.canFilm) return null
  const [W, H] = SIZE[shape] || SIZE.tall,
    B = curtain(game),
    { S, F, job, say } = B
  let out = null,
    T = null,
    M = null
  try {
    say({ k: 0, what: 'choosing' })
    const { story, music } = await write(B, W / H, (k) => say({ k: 0.03 * k, what: 'choosing' }))
    say({ k: 0.03, what: 'sound' })
    await wait(0)
    M = new Maker(game, F, story, W, H, said)
    const sound = job.off
      ? null
      : await score(S.audio, story.secs, M.hear(), { piece: music.id, from: story.from, steady: true, vol: LOUD }).catch((e) =>
          console.warn('the film will be silent:', e.message)
        )
    if (!job.off) {
      T = stage(game, W, H)
      M.T = T
      fps = fps || (phone() || trial(game, M, story) > 22 ? 30 : 60)
      out = await shoot(T, {
        fps,
        n: Math.round(story.secs * fps),
        sound,
        draw: M.draw(fps),
        off: () => job.off,
        say: (k) => say({ k: 0.12 + k * 0.86, what: 'drawing', picture: T.canvas, second: k * story.secs, seconds: story.secs })
      })
    }
    if (out && !job.off) say({ done: true, k: 1, type: out.type, sound: !!out.sound, seconds: story.secs })
  } catch (e) {
    say({ error: e.message })
    throw e
  } finally {
    M?.close()
    T?.close()
    B.close()
  }
  return job.off ? null : out
}

export async function play(game, { said = null } = {}) {
  if (!game.canFilm) return null
  const B = curtain(game),
    { S, F, job, say } = B,
    { width: W, height: H } = game.canvas, // as sharp as the game is just now, or it would stutter
    A = S.audio
  let T = null,
    M = null,
    loop = 0
  const stop = () => {
    if (!M) return
    cancelAnimationFrame(loop)
    M.close()
    T.close()
    M = null
    T.canvas.remove()
    if (A?.ctx) {
      delete A.spin
      A.haze.frequency.setTargetAtTime(20000, A.ctx.currentTime, 0.2)
      A.update(0.016, IDLE)
      A.setIntensity(0.35)
      A.setVolumes(A.vol)
    }
    B.close()
  }
  try {
    const { story, music } = await write(B, W / H, () => {})
    if (job.off) return B.close(), null
    M = new Maker(game, F, story, W, H, said)
    T = M.T = stage(game, W, H, game.sheetK)
    T.canvas.style.cssText =
      'position:fixed;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;background:' + M.card.paper
    T.x.fillStyle = M.card.paper
    T.x.fillRect(0, 0, W, H) // paper, not black, until the first picture is there: the music may still have to come
    game.canvas.after(T.canvas)
    if (A?.ctx && music.id && A.vol.music > 0) await A.music(music.id)
    let hear = null,
      t0 = 0,
      was = 0,
      told = -1
    const seconds = story.secs,
      last = seconds - 1e-3,
      begin = () => {
        cancelAnimationFrame(loop)
        // the band keeps its time; it neither slows down nor speeds up with the pictures
        if (A?.ctx) {
          A.spin = () => {}
          cue(A, story.from, A.ctx.currentTime + 0.05)
        }
        hear = A?.ctx ? M.hear() : null
        t0 = performance.now() + 50 + (A?.ctx?.outputLatency || 0) * 1000
        was = 0
        told = -1
        loop = requestAnimationFrame(step)
      },
      step = () => {
        const now = performance.now()
        // somebody has been away, or the machine has hiccuped: go on from there, and the band with it
        if (now - t0 - was * 1000 > 400) {
          t0 = now - was * 1000 - 16
          if (A?.ctx) cue(A, story.from + was, A.ctx.currentTime)
        }
        const f = clamp((now - t0) / 1000, 0, last),
          s = M.shot(f)
        try {
          M.picture(f, s, Math.round((f - s.H) * 60), 60)
          hear?.(A, f, Math.max(0.001, f - was))
        } catch (e) {
          stop()
          return say({ error: e.message })
        }
        was = f
        if (Math.floor(f * 4) !== told) {
          told = Math.floor(f * 4)
          say({ playing: true, second: f, seconds })
        }
        if (f < last) loop = requestAnimationFrame(step)
        else {
          A?.update?.(0.016, IDLE)
          say({ over: true })
        }
      }
    job.stop = stop
    begin()
    return { canvas: T.canvas, seconds, stop, again: () => M && begin() }
  } catch (e) {
    say({ error: e.message })
    M ? stop() : B.close()
    return null
  }
}

/** Milliseconds for a picture on this machine: three from the busiest second, and one more that does not count. */
function trial(game, M, { chapters: C }) {
  const gl = game.gl.getContext(),
    all = [0, 1, 2, 3].map((i) => {
      const t = performance.now()
      M.picture(C.peak + 0.3 + i / 30)
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)) // now it has to be finished
      return performance.now() - t
    })
  return (all[1] + all[2] + all[3]) / 3
}
/** Open the book, unless somebody has it open already. close() puts everything back the way it was. */
function curtain(game) {
  const S = game.session,
    own = !S.flip,
    F = own ? (S.flip = new Flip(S)) : S.flip,
    was = F.t,
    playing = F.playing,
    job = game.filmed()
  F.playing = false
  return {
    S,
    F,
    job,
    say: (d) => S.emit('reel', d),
    close() {
      game.filming = null
      if (game.session === S && S.flip === F) {
        F.t = was
        F.playing = playing
        if (own) {
          F.close()
          S.flip = null
        }
        game.resize()
        if (own) S.draw(0)
        else if (job.shut) game.flipbook(false)
        else F.show(game.aspect)
      }
      job.end()
    }
  }
}
/** Find places for cameras, and write the story. say(k): how far along, about. */
async function write({ S, F, job }, aspect, say) {
  while (!F.direct.work(12) && !job.off) await wait(0)
  await fonts()
  const music = await piece(S),
    story = await slowly(telling(F, music.info, aspect), (n) => !job.off && say(Math.min(1, n / 60)))
  return { music, story }
}
/** Work through a generator without holding up the screen for more than a moment at a time. */
async function slowly(G, say) {
  let t = performance.now()
  for (let n = 0; ; n++) {
    const { done, value } = G.next()
    if (done) return value
    if (performance.now() - t < 14) continue
    say(n)
    await wait(0)
    t = performance.now()
  }
}
/** The piece of this sheet, and what music.json knows about it: { id, info }. Also when nothing is playing, for the cuts are made to it all the same. */
async function piece(S) {
  const A = S.audio
  if (A?.playing) return A.playing
  try {
    const all = await (A?.index || fetch(file((import.meta.env?.BASE_URL ?? '/') + 'audio/music.json')).then((r) => r.json())),
      id = pieceFor(S.map.music || S.map.id, all)
    return { id, info: all[id] }
  } catch {
    return { info: null }
  }
}
/** Somebody who plays without sound, on a bus, still wants it in the film: whoever looks at it may be at home. */
const LOUD = { master: 1, music: 0.78, sfx: 0.72 }

/** Draws any second of a story, and says what is heard then. */
export class Maker {
  constructor(game, F, story, W, H, said = null) {
    const S = F.S,
      done = S.tape.notes.find((n) => n.e === 'finish')?.d
    this.F = F
    this.S = S
    this.R = story
    this.W = W
    this.H = H
    this.game = game
    said ||= critic(done || S.result(), S)
    this.card = new Card(game, F, W, H, { r: done, headline: said.headline, by: said.by.split(',')[0] })
    this.block = titleBlock(S.map, W, H)
    this.way = story.cameras.soft(story.shots.find((s) => s.kind === 'rise').T).a
    this.punches = S.punches
    this.noises = S.words.log.map((w) => [w, w.yaw, w.size])
    this.reveal = S.page.u.uReveal.value.clone()
    this.a = new THREE.PerspectiveCamera()
  }
  /** Which shot is on at second f? */
  shot(f) {
    const L = this.R.shots
    let i = L.length - 1
    while (i > 0 && L[i].a > f + 1e-6) i--
    return L[i]
  }
  // ---- pictures
  draw(fps) {
    let on = null
    return (i) => {
      const f = i / fps,
        s = this.shot(f + 0.5 / fps), // the cut falls on whichever picture is nearest
        cut = s !== on
      on = s
      this.picture(f, s, Math.round((f - s.H) * fps), fps)
      return cut
    }
  }
  /** Draw second f on this.T.x. since: how many pictures ago the blow of the shot fell. */
  picture(f, s = this.shot(f), since = 99, fps = 30) {
    const { T, R, S, F } = this,
      x = T.x,
      beat = ((f + R.from) / R.beat) % 1
    T.beat(Math.floor(f * 8), (1 - beat) ** 2)
    if (s !== this.on) this._begin((this.on = s))
    f = clamp(f, s.a, s.b - 1e-4)
    if (s.kind === 'open') this._open(f, s)
    else if (s.kind === 'rise') this._rise(f, s)
    else if (s.kind === 'card') this._card(f, s)
    else {
      const t = clamp(s.when(f), F.from, F.to),
        k = (f - s.a) / (s.b - s.a),
        step = Math.floor(since / (fps / 30)) // impact frames: one picture each, at thirty a second
      S.punches =
        s.ink && S.chase.rough && step >= 0 && step < 3
          ? [{ t: S.tape.t0 + t - [0.01, 0.03, 0.055][step], k: s.ink, ...this._where(s) }]
          : []
      F.through(t, (C) => this._stand(C, s, t, k))
      T.take()
    }
    if (s.kind !== 'card') {
      x.globalAlpha = s.kind === 'rise' ? 1 - smooth(0, 0.5, (f - s.a) / (s.b - s.a)) : s.kind === 'open' ? smooth(0.1, 0.4, f) : 1
      x.drawImage(this.block.c, this.block.x, this.block.y)
      x.globalAlpha = 1
    }
  }
  /** Before the first picture of a shot. */
  _begin(s) {
    const { F } = this,
      C = this.a
    this.card.calm(/rise|card/.test(s.kind))
    // The noise of a crash was put where the driver could read it. Now somebody else is looking: the letters turn to where the camera is, and those that would stand between it and the car are left out
    for (const [w, yaw, size] of this.noises) Object.assign(w, { yaw, size })
    if (!s.put) return
    const at = [0.03, 0.27, 0.5, 0.75, 1].map((k) => {
      const t = clamp(s.when(lerp(s.a, s.b, k)), F.from, F.to)
      this._stand(C, s, t, k)
      return { t: F.T.t0 + t, x: C.position.x, z: C.position.z, car: s.camera.at(t, {}) }
    })
    for (const [w] of this.noises) {
      const L = at.filter((q) => q.t > w.t && q.t < w.t + 5)
      if (!L.length) continue
      const { x, z } = L[L.length >> 1],
        half = w.text.length * 0.45 * w.size
      w.yaw = Math.atan2(x - w.x, z - w.z)
      for (const q of L) {
        const d = Math.hypot(w.x - q.x, w.z - q.z),
          far = Math.hypot(q.car.x - q.x, q.car.z - q.z),
          off = Math.abs(wrapPi(Math.atan2(w.x - q.x, w.z - q.z) - Math.atan2(q.car.x - q.x, q.car.z - q.z)))
        if (q.t < w.t + 2.2 && (d < 4 || (d < far - 1 && off < half / d + 2 / far))) w.size = 0
      }
    }
  }
  _where({ m }) {
    const v = this.F.T.point(m.t, {})
    return m.x !== undefined ? { x: m.x, y: m.y, z: m.z } : { x: v.x, y: v.y + 0.6, z: v.z }
  }
  _stand(C, s, t, k) {
    C.clearViewOffset?.()
    C.up.set(0, 1, 0)
    s.put(C, t, k)
    // whoever holds the camera jumps as well (but not for people who have switched the shaking off)
    const since = lerp(s.a, s.b, k) - s.H,
      jump = s.ink && since > 0 && this.S.chase.rough ? s.ink * 0.013 * Math.exp(-since * 7) : 0
    if (jump) {
      C.rotateX(jump * Math.sin(since * 67))
      C.rotateZ(jump * 0.6 * Math.sin(since * 51 + 1))
    }
    C.aspect = this.W / this.H
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
    return s.name
  }
  /** A car on an empty page, seen from above. The lines run out from it, the reader draws back to make room for them, the town folds up, and down one dives between the houses. */
  _open(f, s) {
    const { F, S, T } = this,
      U = S.page.u,
      k = f / s.b,
      aspect = this.W / this.H,
      tall = clamp(1.15 - aspect, 0, 0.75)
    F.through(F.from, (C) => {
      const v = F.v,
        t = 3.75 * k ** 0.86,
        a = Math.sin(v.yaw),
        o = Math.cos(v.yaw),
        high = lerp(17 + tall * 6, 50 + tall * 26, smooth(-0.12, 0.42, k)),
        dive = smooth(0.32, 0.94, k),
        fall = dive * dive * (1.6 - 0.6 * dive)
      U.uReveal.value.set(v.x, v.z, 7.83 * (Math.exp(1.15 * t) - 1), this.reveal.w)
      F.direct._chase(F.from, aspect, C)
      this.a.position.copy(C.position)
      this.a.quaternion.copy(C.quaternion)
      const near = C.fov,
        up = lerp(high, 2.4, fall),
        back = lerp(high * 0.14, 7, dive) + Math.sin(dive * Math.PI) * 9,
        side = Math.sin(dive * Math.PI) * 5,
        ahead = lerp(high * 0.1, 14, dive)
      C.position.set(v.x - a * back + o * side, v.y + up, v.z - o * back - a * side)
      C.up.set(a * (1 - dive), dive, o * (1 - dive)).normalize()
      C.lookAt(v.x + a * ahead, v.y + lerp(0, 1.2, dive), v.z + o * ahead)
      const w = smooth(0.8, 1, k)
      C.position.lerp(this.a.position, w)
      C.quaternion.slerp(this.a.quaternion, w)
      C.fov = lerp(50 + tall * 18, near, smooth(0.5, 1, k))
      C.aspect = aspect
      C.updateProjectionMatrix()
      C.updateMatrixWorld()
      return 'open'
    })
    U.uReveal.value.copy(this.reveal)
    T.take()
  }
  /** Up and away, until the whole page can be seen. */
  _rise(f, s) {
    const { F, S, T, card } = this,
      k = (f - s.a) / (s.b - s.a),
      t = Math.min(F.to, s.when(f)),
      C = S.cam
    let h = 0
    F.through(t, () => {
      h = card.climb(C, k, this.way)
      return 'heli'
    })
    if (h > 260) card.page(C)
    T.take()
    card.path(T.x, C, smooth(70, 420, h))
    card.done(C)
  }
  _card(f, s) {
    const { F, S, T, card, R } = this,
      C = S.cam
    F.seek(F.to)
    card.climb(C, 1, this.way)
    card.page(card.top)
    T.take()
    card.path(T.x, card.top, 1)
    card.done(C)
    // the page jumps when the stamp comes down
    const s1 = f - s.a - R.bar,
      jump = card.stamp && s1 > 0 ? Math.exp(-s1 * 16) * Math.cos(s1 * 60) * 9 * card.u : 0
    if (Math.abs(jump) > 0.4) T.x.drawImage(T.canvas, 0, jump)
    card.letter(T.x, f - s.a, R.beat)
  }

  // ---- sound
  hear() {
    const { F, R, S } = this,
      C = R.chapters,
      aspect = this.W / this.H,
      once = new Set(),
      /** Something of the desk: heard once, when the film gets there. */
      at = (A, f, t, name, play) => {
        if (f < t || once.has(name)) return
        once.add(name)
        play()
      }
    let on = null,
      was = 0
    F.ears()
    return (A, f, dt) => {
      const s = this.shot(f),
        mix = this._mix(f, C, s)
      if (s.kind === 'open') {
        // the band next door, a pencil, and an engine that cannot wait
        const k = f / C.drop,
          rev = smooth(0.62, 0.98, k)
        A.update(dt, {
          ...IDLE,
          rpm: 0.1 + 0.5 * rev * (0.75 + 0.25 * Math.sin(f * 21)),
          throttle: rev,
          load: rev,
          timeScale: k > 0.55 ? 1 : 0
        })
        A.setIntensity(mix.level)
        at(A, f, 0.12, 'draw', () => A.ui('draw'))
        at(A, f, C.drop * 0.3, 'fold', () => A.hit('fold', 0.9, 0))
        at(A, f, C.drop * 0.5, 'fold2', () => A.hit('fold', 0.6, 0.3))
      } else if (s.kind === 'card') {
        A.update(dt, { ...IDLE, timeScale: 0 })
        A.setIntensity(mix.level)
        at(A, f, s.a, 'page', () => A.ui('page'))
        if (this.card.stamp) at(A, f, s.a + R.bar, 'stamp', () => A.ui('stamp'))
      } else {
        const t = clamp(s.when(f), F.from, F.to),
          k = (f - s.a) / (s.b - s.a)
        if (s !== on) was = t - 1e-4
        F.glance(t, aspect, (cam) => {
          if (s.kind !== 'rise') return this._stand(cam, s, t, k)
          this.card.climb(cam, k, this.way)
          this.card.done(cam)
          return 'heli'
        })
        F.listen(dt, was, t, s.speed(f), A, mix)
        // in the race it is one sound among many; here it is what the picture is about
        if (s.m?.what === 'flood' && s.kind !== 'run') at(A, f, s.H, 'flood ' + s.a, () => A.hit('flood', 1, 0))
        was = t
      }
      on = s
      this._muffle(A, f, C, s)
      void S
    }
  }
  /** How far into the room the band has come: outside during the opening, all there from the drop on, holding its breath once, and then everything it has. near: how loud at least the car and everything round it is. (A street that is painted is looked at from far away, but one wants to hear the brush.) */
  _mix(f, C, s) {
    const mix = this._level(f, C)
    if (s.m?.what === 'flood' && s.kind !== 'run') mix.near = 0.8
    return mix
  }
  _level(f, C) {
    if (f < C.drop) return { level: 0.15, chain: 1 }
    if (f < C.breath)
      return { level: lerp(0.75, 0.95, (f - C.drop) / (C.breath - C.drop)), chain: f > C.drop + (C.breath - C.drop) / 2 ? 5 : 1 }
    if (f < C.run[0]) return { level: 0.3, chain: 1 }
    if (f < C.peak) return { level: 0.7, chain: 1 }
    return { level: f < C.card ? 1 : 0.7, chain: f < C.card ? 10 : 1 }
  }
  /** The band behind a door, and the door opens on the beat: when they are off, when time goes on, and when paint comes to a white street. */
  _muffle(A, f, C, s) {
    const now = A.ctx.currentTime,
      white = s.m?.what === 'flood' && s.kind !== 'run' && s.b - s.a > 1.5 && f < s.H - 0.02,
      shut =
        f < C.drop - 0.02 ? 620 * 2 ** (1.2 * smooth(0, C.drop, f)) : white || (f > C.breath - 0.02 && f < C.run[0] - 0.02) ? 520 : 20000
    // (slow motion packs the band in cotton wool as well: fine in a race, but not when the pictures are slow and the beat is not)
    if (shut === this.shut && A.ts === this.bent) return
    this.shut = shut
    this.bent = A.ts
    A.haze.frequency.cancelScheduledValues(now)
    A.haze.frequency.setTargetAtTime(shut, now, shut > 9000 ? 0.004 : 0.05)
  }
  close() {
    for (const [w, yaw, size] of this.noises) Object.assign(w, { yaw, size })
    this.card.calm(false)
    this.S.punches = this.punches
    this.S.page.u.uReveal.value.copy(this.reveal)
    this.card.done(this.S.cam)
  }
}
const IDLE = {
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
  cam: 0.5
}
