import { clamp } from '../../core/math.js'
import { Mp4 } from './mp4.js'
import { squeeze } from './sound.js'

/**
 * Where films are made. Every picture is drawn for its own moment and handed to the encoder, however long that takes, so a film is steady on a slow machine too; nothing is recorded from the screen.
 *
 *   const T = stage(game, W, H, k)    the renderer draws at the size of the film now. k: how fine the sheet is, 1 is one to one. T.x: a 2D canvas for the finished picture; T.take(): copy what the renderer has just drawn to it; T.beat(boil, beat): the clocks of the drawing; T.close()
 *   const film = await shoot(T, { fps, n, draw, sound, off, say })
 *     draw(i)        draw picture i on T.x. Returns true if it has nothing to do with the one before: a cut
 *     sound          an AudioBuffer (see sound.js), or null
 *     off()          true once nobody wants the film any more; then shoot returns null
 *     say(k)         how far along, 0 to 1
 *   A Blob, with .sound true or false.
 *
 * With WebCodecs and our own mp4 writer (Chrome, Edge, Safari from 16.4, Firefox): H.264 where there is an encoder for it, else VP9 or AV1. Where WebCodecs is missing, or fails twice: MediaRecorder on the canvas, in real time.
 */
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))

/** The boil of the lines and the lights that blink to the music follow the clock of the film, not that of the wall. */
const tie = (uniform, get) => {
  const was = uniform.value
  Object.defineProperty(uniform, 'value', { configurable: true, get, set() {} })
  return () => Object.defineProperty(uniform, 'value', { configurable: true, writable: true, enumerable: true, value: was })
}
export function stage(game, W, H, k = game.sheetK < 0.9 ? 0.85 : 1) {
  const gl = game.gl,
    P = game.session.page,
    canvas = document.createElement('canvas'),
    x = canvas.getContext('2d', { alpha: false }),
    now = { boil: 0, beat: 0 },
    untie = [tie(P.u.uBoil, () => now.boil), tie(P.u.uBeat, () => now.beat)],
    size = () => {
      gl.setPixelRatio(1)
      gl.setSize(W, H, false)
      P.setSize(W * k, H * k, W, H)
    }
  canvas.width = W
  canvas.height = H
  size()
  game.canvas.style.objectFit = 'contain'
  return {
    canvas,
    x,
    W,
    H,
    size,
    take: () => x.drawImage(gl.domElement, 0, 0, W, H),
    beat(boil, beat = 0) {
      now.boil = P.freeze ? 0 : boil % 5
      now.beat = beat
    },
    close() {
      for (const f of untie) f()
      game.canvas.style.objectFit = ''
      canvas.width = canvas.height = 1
    }
  }
}

export async function shoot(T, { fps, n, draw, sound = null, off, say }) {
  const by = await encoder(T, fps)
  let film = null
  if (by) {
    const packed = await squeeze(sound).catch((e) => {
      console.warn('the film will be silent:', e.message)
      return null
    })
    for (let go = 0; go < 2 && !film && !off(); go++)
      try {
        film = await write(T, by, packed, { fps, n, draw, off, say })
      } catch (e) {
        console.warn('the encoder gave up:', e.message) // a busy graphics card can drop a picture; the second time it usually goes through
      }
  }
  if (!film && !off()) film = await record(T, sound, { fps, n, draw, off, say })
  return off() ? null : film
}

/**
 * Which encoder, and how much it may spend: { config, colorSpace (if it has to be put right) }.
 *
 * A drawing is hard to press: a thousand thin lines, and all of them move. The same amount for every second (constant), because an encoder that may spend as it likes gives everything to the first look at the town and leaves the next ten seconds in blocks.
 */
async function encoder({ W, H }, fps) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null
  const blocks = Math.ceil(W / 16) * Math.ceil(H / 16),
    lv = blocks * fps <= 245760 ? '28' : blocks * fps <= 522240 ? '2a' : '33',
    bitrate = Math.round(clamp(W * H * fps * (fps > 40 ? 0.2 : 0.3), 6e6, 24e6))
  for (const codec of [`avc1.6400${lv}`, `avc1.4d00${lv}`, `avc1.4200${lv}`, 'vp09.00.41.08', 'av01.0.09M.08'])
    for (const bitrateMode of ['constant', 'variable']) {
      const config = {
        codec,
        width: W,
        height: H,
        bitrate,
        bitrateMode,
        framerate: fps,
        latencyMode: 'quality',
        ...(codec.startsWith('avc1') ? { avc: { format: 'avc' } } : {})
      }
      try {
        if (!(await VideoEncoder.isConfigSupported(config)).supported) continue
        const { ghosts, colorSpace } = await habits(config)
        if (ghosts && /^avc1\.(64|4d)/.test(codec)) break // the plainest kind of H.264 has no such thing
        return { config, colorSpace }
      } catch {
        /* not this one */
      }
    }
  return null
}
/**
 * What an encoder does without telling, found out on a few small red pictures.
 *   ghosts       it draws only every other picture and guesses the ones in between from their neighbours (Windows, in Firefox). Of a fast car that makes a ghost. One can tell by the order in which the pictures come out
 *   colorSpace   the recipe by which it really turned colours into light and tint, if that is not the one it says (Firefox 162): reds would come out orange. One can tell by the red
 */
const HABITS = new Map()
function habits({ codec, avc, latencyMode, bitrateMode }) {
  const key = codec + bitrateMode
  if (!HABITS.has(key))
    HABITS.set(
      key,
      Promise.race([probe({ codec, avc, latencyMode, bitrateMode }), wait(4000).then(() => ({}))]).catch(() => ({}))
    )
  return HABITS.get(key)
}
async function probe(kind) {
  const canvas = document.createElement('canvas'),
    x = canvas.getContext('2d', { alpha: false, willReadFrequently: true }),
    out = []
  let info = null
  canvas.width = 320
  canvas.height = 192
  x.fillStyle = '#f00'
  x.fillRect(0, 0, 320, 192)
  const enc = new VideoEncoder({
    output: (c, m) => {
      info ||= m?.decoderConfig
      out.push(c)
    },
    error() {}
  })
  enc.configure({ ...kind, width: 320, height: 192, bitrate: 2e6, framerate: 30 })
  for (let i = 0; i < 12; i++) {
    const f = new VideoFrame(canvas, { timestamp: i * 33333 })
    enc.encode(f, { keyFrame: !i })
    f.close()
  }
  await enc.flush()
  enc.close()
  return {
    ghosts: out.some((c, i) => i && c.timestamp < out[i - 1].timestamp),
    colorSpace: await recipe(info, out[0], x).catch(() => null)
  }
}
/** Red that was made by the old recipe (601) and is read by the new one (709) comes back with some green in it. */
async function recipe(info, red, x) {
  let green = 0
  const said = info.colorSpace || {},
    dec = new VideoDecoder({
      output(f) {
        x.drawImage(f, 0, 0)
        green = x.getImageData(160, 96, 1, 1).data[1]
        f.close()
      },
      error() {}
    })
  dec.configure(info)
  dec.decode(red)
  await dec.flush()
  dec.close()
  return green > 14 && (said.matrix || 'bt709') === 'bt709' ? { ...said, matrix: 'smpte170m' } : null
}
async function write(T, { config, colorSpace }, sound, { fps, n, draw, off, say }) {
  const { W, H } = T,
    file = new Mp4({ W, H, fps, codec: config.codec }, sound)
  let info = null,
    bad = null
  const enc = new VideoEncoder({
    output: (c, m) => {
      if (m?.decoderConfig) info = colorSpace ? { ...m.decoderConfig, colorSpace } : m.decoderConfig
      const data = new Uint8Array(c.byteLength)
      c.copyTo(data)
      file.picture({ data, t: c.timestamp, key: c.type === 'key' })
    },
    error: (e) => {
      bad = e
    }
  })
  try {
    enc.configure(config)
    let last = performance.now(),
      key = 0
    for (let i = 0; i < n && !off() && !bad; i++) {
      const cut = draw(i),
        f = new VideoFrame(T.canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) })
      if (cut || i - key >= fps * 2) key = i
      enc.encode(f, { keyFrame: i === key }) // a cut is a new picture altogether: patched up from the old one it would be blotchy for a quarter of a second
      f.close()
      while (enc.encodeQueueSize > 3 && !bad) await wait(2) // never more than a few pictures ahead of the encoder: a phone has little memory
      if (performance.now() - last > 60) {
        last = performance.now()
        say(i / n)
        await wait(0)
      }
    }
    if (bad) throw bad
    if (off()) return null
    await enc.flush()
    if (bad) throw bad
  } finally {
    if (enc.state !== 'closed') enc.close()
  }
  const film = file.finish(info || {})
  film.sound = !!sound
  if (!sound || (await plays(film))) return film
  console.warn('this browser cannot play the film with its sound, so it goes without')
  return Object.assign(file.finish(info || {}, true), { sound: false })
}
/** Would this browser play it? Safari is the strict one, and it is the one that will be asked to. */
function plays(blob) {
  return new Promise((ok) => {
    const v = document.createElement('video'),
      url = URL.createObjectURL(blob),
      end = (r) => {
        clearTimeout(t)
        v.removeAttribute('src')
        v.load?.()
        URL.revokeObjectURL(url)
        ok(r)
      },
      t = setTimeout(() => end(v.readyState > 0), 5000)
    v.muted = true
    v.playsInline = true
    v.preload = 'auto'
    v.onloadeddata = () => end(v.videoWidth > 0)
    v.onerror = () => end(false)
    v.src = url
  })
}

/** Without WebCodecs: play it once, in real time, and let the browser record the canvas. It has to keep up with the clock, so at most thirty pictures a second. */
async function record(T, sound, { fps, n, draw, off, say }) {
  const type = [
    'video/mp4;codecs=avc1.640028,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm'
  ].find((t) => globalThis.MediaRecorder?.isTypeSupported?.(t))
  if (!type) throw new Error('this browser can write no film')
  const secs = n / fps,
    stream = T.canvas.captureStream(Math.min(fps, 30)),
    bits = [],
    ctx = sound ? new (globalThis.AudioContext || globalThis.webkitAudioContext)() : null,
    src = ctx?.createBufferSource()
  try {
    if (ctx) {
      const to = ctx.createMediaStreamDestination()
      src.buffer = sound
      src.connect(to)
      for (const t of to.stream.getAudioTracks()) stream.addTrack(t)
      await Promise.race([ctx.resume(), wait(600)])
    }
    draw(0)
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6 }),
      done = new Promise((ok, no) => {
        rec.onstop = ok
        rec.onerror = (e) => no(e.error || new Error('recording failed'))
      })
    rec.ondataavailable = (e) => {
      if (e.data.size) bits.push(e.data)
    }
    rec.start(500)
    src?.start()
    const t0 = performance.now()
    let was = 0
    while (!off()) {
      const s = (performance.now() - t0) / 1000,
        i = Math.min(n - 1, Math.floor(s * fps))
      if (i !== was) draw((was = i))
      say(Math.min(1, s / secs))
      if (i >= n - 1 || s > secs + 1) break
      await new Promise(requestAnimationFrame)
    }
    await wait(350)
    rec.stop()
    await done
  } finally {
    ctx?.close()
    for (const t of stream.getTracks()) t.stop()
  }
  if (off()) return null
  const blob = new Blob(bits, { type: type.split(';')[0] })
  blob.sound = !!ctx
  return blob
}
