import { clamp } from '../core/math.js'
import { NAME } from '../ui/name.js'

/**
 * "Keep this bit": eight seconds of the flip-book as a film. Every picture is drawn for its own moment and handed to the encoder, however long that takes, so the film is steady on a slow machine too; nothing is recorded from the screen.
 *
 *   const film = await game.clip({ shape: 'square', seconds: 8 })     a Blob, or null if it was called off. The flip-book must be open; the film is what it shows: this moment (a little past the middle), its camera, its speed.
 *     shape     'square' 1080 x 1080, 'wide' 1920 x 1080, 'tall' 1080 x 1920
 *     fps       30 or 60 (60, or 30 on a phone)
 *   events      'clip' { k: 0..1 } while it works; 'clip' { done: true, k: 1, type, sound, seconds, fps } at the end; 'clip' { error }
 *   game.clip(false)                                                   call it off
 * A share sheet needs a fresh tap: wait for the film, then let a second tap call navigator.share({ files: [new File([film], 'name.mp4', { type: film.type })] }).
 *
 * How: WebCodecs and the small mp4 writer at the bottom (Chrome, Edge, Safari from 16.4, Firefox). H.264 where there is an encoder for it, else VP9 or AV1. Where WebCodecs is missing, or fails twice: MediaRecorder on the canvas, in real time.
 * Sound: the engine, the tyres, the crashes and the music are played again by a second GameAudio into a file instead of the loudspeaker. AAC; Opus where there is no AAC (Linux); on iPhones older than iOS 26, which can write neither, uncompressed in a .mov. Firefox cannot stop halfway through such a file to be told what comes next: its films are silent (sound: false).
 */
const SIZE = { square: [1080, 1080], wide: [1920, 1080], tall: [1080, 1920] },
  HZ = 48000,
  LEAD = 0.62,
  wait = (ms) => new Promise((ok) => setTimeout(ok, ms))

export async function film(game, { shape = 'square', seconds = 8, fps = 0 } = {}) {
  const S = game.session,
    F = S?.flip
  if (!F || game.filming) return null
  const [W, H] = SIZE[shape] || SIZE.square,
    job = (game.filming = { off: false }),
    say = (d) => S.emit('clip', d),
    held = F.held,
    was = F.t,
    phone = matchMedia('(pointer: coarse)').matches
  fps = fps || (phone ? 30 : 60)
  let out = null
  try {
    say({ k: 0 })
    F.held = true
    F.direct.work()
    const plan = moments(F, seconds, fps),
      video = await chooseVideo(W, H, fps)
    if (video) {
      const sound = await playAgain(S, F, plan, fps, W / H).catch((e) => {
        console.warn('the film will be silent:', e.message)
        return null
      })
      for (let go = 0; go < 2 && !out && !job.off; go++)
        try {
          out = await write(game, F, plan, video, sound, { W, H, fps, job, say })
        } catch (e) {
          console.warn('the encoder gave up:', e.message)
        }
    } // a busy graphics card can drop a picture; the second time it usually goes through
    if (!out && !job.off) out = await record(game, F, plan, { W, H, fps, job, say, seconds })
    if (out && !job.off) say({ done: true, k: 1, type: out.type, sound: !!out.sound, seconds: plan.length / fps, fps })
  } catch (e) {
    say({ error: e.message })
    throw e
  } finally {
    game.filming = null
    F.held = held
    if (game.session === S && S.flip === F) {
      F.t = was
      game.resize()
      if (job.shut) game.flipbook(false)
      else F.show(game.aspect)
    }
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

// ---- pictures
async function chooseVideo(W, H, fps) {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null
  const blocks = Math.ceil(W / 16) * Math.ceil(H / 16),
    lv = blocks * fps <= 245760 ? '28' : blocks * fps <= 522240 ? '2a' : '33',
    bitrate = Math.round(clamp(W * H * fps * (fps > 40 ? 0.13 : 0.2), 5e6, 18e6))
  for (const codec of [`avc1.6400${lv}`, `avc1.4d00${lv}`, `avc1.4200${lv}`, 'vp09.00.41.08', 'av01.0.09M.08']) {
    const c = {
      codec,
      width: W,
      height: H,
      bitrate,
      framerate: fps,
      latencyMode: 'quality',
      ...(codec.startsWith('avc1') ? { avc: { format: 'avc' } } : {})
    }
    try {
      if ((await VideoEncoder.isConfigSupported(c)).supported) return c
    } catch {
      /* not this one */
    }
  }
  return null
}
/** Point the renderer at the size of the film, and freeze the boil to the film's own clock. Returns a function that draws picture i on a 2D canvas with the title block. */
function studio(game, F, plan, W, H, fps) {
  const S = game.session,
    gl = game.gl,
    P = S.page,
    k = game.sheetK < 0.9 ? 0.85 : 1,
    c = document.createElement('canvas'),
    x = c.getContext('2d', { alpha: false }),
    boil = P.u.uBoil
  c.width = W
  c.height = H
  gl.setPixelRatio(1)
  gl.setSize(W, H, false)
  P.setSize(W * k, H * k, W, H)
  game.canvas.style.objectFit = 'contain'
  let beat = 0,
    take = null,
    from = 0
  Object.defineProperty(boil, 'value', {
    configurable: true,
    get: () => beat,
    set() {
      /* the page would take it from the wall clock */
    }
  })
  const block = titleBlock(S.map, W, H)
  return {
    canvas: c,
    cut: true,
    draw(i) {
      beat = P.freeze ? 0 : Math.floor((i / fps) * 8) % 5
      F.t = plan[i]
      F.show(W / H)
      const D = F.direct,
        a = D._span(plan[i]).a
      this.cut = D.take !== take || a !== from
      take = D.take
      from = a
      x.drawImage(gl.domElement, 0, 0, W, H)
      x.drawImage(block.c, block.x, block.y)
      return c
    },
    close() {
      Object.defineProperty(boil, 'value', { configurable: true, writable: true, enumerable: true, value: 0 })
      game.canvas.style.objectFit = ''
    }
  }
}
const fonts = () => Promise.all(['40px MarkA', '40px Hand'].map((f) => document.fonts?.load(f))).catch(() => {}) // a canvas does not wait for its lettering
/** The title block: a corner of a drawing sheet with its name on it. */
function titleBlock(map, W, H) {
  const T = map.theme || {},
    hex = (h) => '#' + h.toString(16).padStart(6, '0'),
    ink = hex(T.ink ?? 0x2b2730),
    paper = hex(T.paper ?? 0xf6efdf),
    u = Math.min(W, H) / 1080,
    c = document.createElement('canvas'),
    x = c.getContext('2d'),
    name = map.name.toUpperCase(),
    big = 46 * u,
    small = 25 * u
  const wide = (font, t) => {
      x.font = font
      return x.measureText(t).width
    },
    F1 = `${big}px MarkA, sans-serif`,
    F2 = `${small}px MarkA, sans-serif`,
    F3 = `${small * 0.86}px Hand, sans-serif`,
    w = Math.max(wide(F1, name), wide(F2, 'NOT TO SCALE') + 34 * u + wide(F3, NAME.join(' '))) + 52 * u,
    h = 128 * u,
    pad = 14 * u
  c.width = Math.ceil(w + pad * 2)
  c.height = Math.ceil(h + pad * 2)
  x.translate(pad, pad)
  let s = 7
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 2,
    line = (x0, y0, x1, y1, lw) => {
      const o = 7 * u,
        d = Math.hypot(x1 - x0, y1 - y0),
        dx = (x1 - x0) / d,
        dy = (y1 - y0) / d
      x.lineWidth = lw * u
      x.beginPath()
      x.moveTo(x0 - dx * o + r() * u, y0 - dy * o + r() * u)
      x.quadraticCurveTo((x0 + x1) / 2 + dy * r() * 2 * u, (y0 + y1) / 2 + dx * r() * 2 * u, x1 + dx * o + r() * u, y1 + dy * o + r() * u)
      x.stroke()
    }
  x.globalAlpha = 0.86
  x.fillStyle = paper
  x.fillRect(0, 0, w, h)
  x.globalAlpha = 1
  x.strokeStyle = x.fillStyle = ink
  x.lineCap = 'round'
  line(0, 0, w, 0, 3.4)
  line(w, 0, w, h, 3.4)
  line(w, h, 0, h, 3.4)
  line(0, h, 0, 0, 3.4)
  line(0, h * 0.62, w, h * 0.62, 2)
  x.textBaseline = 'alphabetic'
  x.font = F1
  x.fillText(name, 26 * u, h * 0.62 - 21 * u)
  x.font = F2
  x.fillText('NOT TO SCALE', 26 * u, h - 15 * u)
  x.font = F3
  x.textAlign = 'right'
  x.globalAlpha = 0.8
  x.fillText(NAME.join(' '), w - 22 * u, h - 15 * u)
  const m = 26 * u
  return { c, x: W - c.width - m + pad, y: H - c.height - m + pad }
}
async function write(game, F, plan, config, sound, { W, H, fps, job, say }) {
  await fonts()
  const G = studio(game, F, plan, W, H, fps),
    V = [],
    N = plan.length
  let info = null,
    bad = null
  const enc = new VideoEncoder({
    output: (c, m) => {
      if (m?.decoderConfig) info = m.decoderConfig
      const data = new Uint8Array(c.byteLength)
      c.copyTo(data)
      V.push({ data, t: c.timestamp, key: c.type === 'key' })
    },
    error: (e) => {
      bad = e
    }
  })
  try {
    enc.configure(config)
    let last = performance.now(),
      key = 0
    for (let i = 0; i < N && !job.off && !bad; i++) {
      const f = new VideoFrame(G.draw(i), { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) })
      if (G.cut || i - key >= fps * 2) key = i
      enc.encode(f, { keyFrame: i === key })
      f.close() // a cut is a new picture altogether: patched up from the old one it would be blotchy for a quarter of a second
      while (enc.encodeQueueSize > 3 && !bad) await wait(2) // never more than a few pictures ahead of the encoder: a phone has little memory
      if (performance.now() - last > 60) {
        last = performance.now()
        say({ k: (i / N) * 0.97 })
        await wait(0)
      }
    }
    if (bad) throw bad
    if (job.off) return null
    await enc.flush()
    if (bad) throw bad
  } finally {
    if (enc.state !== 'closed') enc.close()
    G.close()
  }
  const v = { samples: V, codec: config.codec, info: info || {}, W, H, fps }
  for (const a of sound ? [sound, null] : [null]) {
    const blob = mp4(v, a)
    blob.sound = !!a
    if (await plays(blob)) return blob
    console.warn('this browser cannot play the film', a ? 'with its sound; trying without' : 'it just wrote')
  }
  const blob = mp4(v, null)
  blob.sound = false
  return blob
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

// ---- sound
/** Play the same moments again, as fast as the machine can, into a buffer: a second GameAudio with the first one's sounds, told the same things at the same times. Then squeeze it. Returns { samples, info, codec, rate } for the mp4 writer, or null. */
async function playAgain(S, F, plan, fps, aspect) {
  const live = S.audio
  if (!live?.ctx || !(live.vol.master > 0) || typeof OfflineAudioContext === 'undefined' || !OfflineAudioContext.prototype.suspend)
    return null
  const secs = plan.length / fps,
    how = await chooseSound()
  if (!how) return null
  const ctx = new OfflineAudioContext(2, Math.ceil(secs * HZ), HZ),
    A = new live.constructor({ base: live.base, context: ctx })
  A.bank = live.bank
  A.bakeAll = A.wake = A.sleep = () => {}
  A.setVolumes(live.vol)
  const keep = F.ears()
  let was = plan[0] - 1e-4 // it borrows the baked sounds, and is not to be woken or put to sleep by the page
  try {
    await A.unlock()
    if (!A.car) return null
    if (live.playing) {
      A.pieces = { ...live.pieces }
      await A.music(live.playing.id)
    }
    const STEP = 128 * 6,
      hear = () => {
        const f = clamp(ctx.currentTime * fps, 0, plan.length - 1),
          n = Math.floor(f),
          t = plan[n] + ((plan[n + 1] ?? plan[n]) - plan[n]) * (f - n)
        F.glance(t, aspect)
        F.listen(STEP / HZ, was, t, Math.abs(F.speed) * F.direct.pace(t), A)
        was = t
      }
    hear()
    for (let q = STEP; q < secs * HZ - 128; q += STEP)
      ctx.suspend(q / HZ).then(() => {
        hear()
        ctx.resume()
      })
    const buf = await ctx.startRendering(),
      L = buf.getChannelData(0),
      R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L,
      n = L.length,
      IN = HZ * 0.05,
      OUT = HZ * 0.45
    let top = 1e-4,
      sum = 1e-9
    for (let k = 0; k < n; k++) {
      top = Math.max(top, Math.abs(L[k]), Math.abs(R[k]))
      sum += L[k] * L[k] + R[k] * R[k]
    }
    const up = clamp(Math.min(0.9 / top, 0.125 / Math.sqrt(sum / n / 2)), 0.5, 4) // as loud as films on a phone usually are, and never clipped
    for (let k = 0; k < n; k++) {
      const g = up * Math.min(1, k / IN, (n - k) / OUT)
      L[k] *= g
      if (R !== L) R[k] *= g
    }
    return await squeeze(L, R, how)
  } finally {
    F.ears(keep)
    A.dispose()
  }
}
async function chooseSound() {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined')
    return /apple/i.test(navigator.vendor || '') ? { codec: 'pcm' } : null
  for (const codec of ['mp4a.40.2', 'opus']) {
    const c = { codec, sampleRate: HZ, numberOfChannels: 2, bitrate: 160000 }
    try {
      if ((await AudioEncoder.isConfigSupported(c)).supported) return c
    } catch {
      /* not this one */
    }
  }
  return null
}
async function squeeze(L, R, config) {
  const n = L.length
  if (config.codec === 'pcm') {
    const d = new DataView(new ArrayBuffer(n * 4))
    for (let i = 0; i < n; i++) {
      d.setInt16(i * 4, clamp(L[i], -1, 1) * 32767, true)
      d.setInt16(i * 4 + 2, clamp(R[i], -1, 1) * 32767, true)
    }
    return { codec: 'pcm', raw: new Uint8Array(d.buffer), info: {}, rate: HZ }
  }
  const out = []
  let info = null,
    bad = null
  const enc = new AudioEncoder({
    output: (c, m) => {
      if (m?.decoderConfig) info = m.decoderConfig
      const data = new Uint8Array(c.byteLength)
      c.copyTo(data)
      out.push({ data, t: c.timestamp, d: c.duration })
    },
    error: (e) => {
      bad = e
    }
  })
  enc.configure(config)
  const B = 4096
  for (let i = 0; i < n; i += B) {
    const m = Math.min(B, n - i),
      q = new Float32Array(m * 2)
    q.set(L.subarray(i, i + m))
    q.set(R.subarray(i, i + m), m)
    const a = new AudioData({
      format: 'f32-planar',
      sampleRate: HZ,
      numberOfFrames: m,
      numberOfChannels: 2,
      timestamp: Math.round((i * 1e6) / HZ),
      data: q
    })
    enc.encode(a)
    a.close()
  }
  await enc.flush()
  enc.close()
  if (bad) throw bad
  return out.length ? { samples: out, codec: config.codec, info: info || {}, rate: HZ } : null
}

// ---- without WebCodecs: play it once, in real time, and let the browser record the canvas (and what comes out of the loudspeaker)
async function record(game, F, plan, { W, H, fps, job, say, seconds }) {
  W = (W * 2) / 3
  H = (H * 2) / 3
  fps = Math.min(fps, 30)
  const every = plan.length / (seconds * fps) // it has to keep up with the clock, so it is smaller
  const type = [
    'video/mp4;codecs=avc1.640028,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm'
  ].find((t) => globalThis.MediaRecorder?.isTypeSupported?.(t))
  if (!type) throw new Error('this browser can write no film')
  await fonts()
  const S = game.session,
    A = S.audio,
    G = studio(game, F, plan, W, H, fps * every),
    stream = G.canvas.captureStream(fps),
    bits = []
  let to = null
  if (A?.ctx?.state === 'running' && A.out && A.ctx.createMediaStreamDestination) {
    to = A.ctx.createMediaStreamDestination()
    A.out.connect(to)
    for (const t of to.stream.getAudioTracks()) stream.addTrack(t)
  }
  try {
    G.draw(0)
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6 }),
      done = new Promise((ok, no) => {
        rec.onstop = ok
        rec.onerror = (e) => no(e.error || new Error('recording failed'))
      })
    rec.ondataavailable = (e) => {
      if (e.data.size) bits.push(e.data)
    }
    rec.start(500)
    const t0 = performance.now()
    let was = 0
    while (!job.off) {
      const s = (performance.now() - t0) / 1000,
        i = Math.min(plan.length - 1, Math.floor(s * fps * every))
      G.draw(i)
      F.listen(Math.max(1e-3, (i - was) / fps / every), plan[was], plan[i], F.speed * F.direct.pace(plan[i]))
      was = i
      say({ k: Math.min(0.98, s / seconds) })
      if (i >= plan.length - 1 || s > seconds + 1) break
      await new Promise(requestAnimationFrame)
    }
    await wait(350)
    rec.stop()
    await done
  } finally {
    G.close()
    if (to) A.out.disconnect(to)
    for (const t of stream.getTracks()) t.stop()
  }
  if (job.off) return null
  const blob = new Blob(bits, { type: type.split(';')[0] })
  blob.sound = !!to
  return blob
}

// ---- a small mp4 writer: one track of pictures, perhaps one of sound, the index first so that it starts at once
const u8 = (...a) => Uint8Array.from(a),
  u16 = (...a) => {
    const v = new DataView(new ArrayBuffer(a.length * 2))
    a.forEach((x, i) => v.setUint16(i * 2, x))
    return new Uint8Array(v.buffer)
  },
  u32 = (...a) => {
    const v = new DataView(new ArrayBuffer(a.length * 4))
    a.forEach((x, i) => v.setUint32(i * 4, x))
    return new Uint8Array(v.buffer)
  },
  str = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0))
const join = (list) => {
    let n = 0
    for (const b of list) n += b.length
    const o = new Uint8Array(n)
    n = 0
    for (const b of list) {
      o.set(b, n)
      n += b.length
    }
    return o
  },
  box = (name, ...body) => {
    const b = join(body)
    return join([u32(b.length + 8), str(name), b])
  },
  full = (name, version, flags, ...body) => box(name, u32((version << 24) | flags), ...body)
const EYE = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000),
  bytes = (d) => (d ? (ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d)) : null)
/** v: { samples: [{ data, t (microseconds, as shown), key }] in decoding order, codec, info (the encoder's decoderConfig), W, H, fps }. a: null or { samples: [{ data, d }], codec, info, rate } or { raw, codec: 'pcm', rate }. */
export function mp4(v, a) {
  const mov = a?.codec === 'pcm',
    VS = v.fps * 1000,
    delta = 1000,
    n = v.samples.length,
    pts = v.samples.map((s) => Math.round((s.t * v.fps) / 1e6)),
    base = Math.min(...pts),
    shift = Math.max(0, ...pts.map((p, i) => i - (p - base))),
    ctts = pts.map((p, i) => (p - base - i + shift) * delta),
    tracks = [
      {
        id: 1,
        scale: VS,
        dur: n * delta,
        sizes: v.samples.map((s) => s.data.length),
        data: v.samples.map((s) => s.data),
        times: v.samples.map(() => delta),
        picture: true
      }
    ]
  if (a) {
    const pcm = a.codec === 'pcm',
      data = pcm ? [] : a.samples.map((s) => s.data),
      PIECE = a.rate / 2,
      times = pcm ? [] : a.samples.map((s) => Math.round(((s.d || (a.codec === 'opus' ? 20000 : 1024e6 / a.rate)) * a.rate) / 1e6))
    if (pcm)
      for (let i = 0; i < a.raw.length; i += PIECE * 4) {
        data.push(a.raw.subarray(i, i + PIECE * 4))
        times.push(data[data.length - 1].length / 4)
      }
    tracks.push({ id: 2, scale: a.rate, dur: times.reduce((x, y) => x + y, 0), sizes: data.map((d) => d.length), data, times, pcm })
  }
  // half a second of pictures, half a second of sound, and so on: where each run begins, counted from the start of the data
  let pos = 0
  const order = [],
    at = tracks.map(() => ({ i: 0, t: 0 }))
  for (const t of tracks) {
    t.runs = []
    t.per = []
  } // per: how many samples in each run (of raw sound every frame is one)
  for (let go = true, edge = 0.5; go; edge += 0.5) {
    go = false
    tracks.forEach((t, k) => {
      const q = at[k]
      let m = 0
      const p0 = pos
      while (q.i < t.data.length && (q.t / t.scale < edge || !m)) {
        order.push(t.data[q.i])
        pos += t.sizes[q.i]
        q.t += t.times[q.i++]
        m++
        if (q.t / t.scale >= edge) break
      }
      if (m) {
        t.runs.push(p0)
        t.per.push(t.pcm ? (pos - p0) / 4 : m)
      }
      if (q.i < t.data.length) go = true
    })
  }
  const runs = (L) => {
      const o = []
      for (const x of L) o.length && o[o.length - 1][1] === x ? o[o.length - 1][0]++ : o.push([1, x])
      return o
    },
    MS = 1000,
    total = Math.max(...tracks.map((t) => Math.round((t.dur / t.scale) * MS)))
  const build = (off) => {
    const trak = tracks.map((t) => {
      const ms = Math.round((t.dur / t.scale) * MS),
        st = runs(t.times),
        sc = []
      t.per.forEach((m, i) => {
        if (!sc.length || sc[sc.length - 1][1] !== m) sc.push([i + 1, m])
      })
      const stbl = box(
        'stbl',
        full('stsd', 0, 0, u32(1), t.picture ? picture(v) : sound(a)),
        t.pcm ? full('stts', 0, 0, u32(1, t.dur, 1)) : full('stts', 0, 0, u32(st.length, ...st.flat())),
        ...(t.picture && shift
          ? [
              (() => {
                const c = runs(ctts)
                return full('ctts', 0, 0, u32(c.length, ...c.flat()))
              })()
            ]
          : []),
        ...(t.picture
          ? [
              (() => {
                const k = v.samples.map((s, i) => (s.key ? i + 1 : 0)).filter(Boolean)
                return full('stss', 0, 0, u32(k.length, ...k))
              })()
            ]
          : []),
        full('stsc', 0, 0, u32(sc.length, ...sc.flatMap(([i, m]) => [i, m, 1]))),
        t.pcm ? full('stsz', 0, 0, u32(4, t.dur)) : full('stsz', 0, 0, u32(0, t.sizes.length, ...t.sizes)),
        full('stco', 0, 0, u32(t.runs.length, ...t.runs.map((r) => r + off)))
      )
      return box(
        'trak',
        full(
          'tkhd',
          0,
          7,
          u32(0, 0, t.id, 0, ms, 0, 0),
          u16(0, t.picture ? 0 : 1, t.picture ? 0 : 0x100, 0),
          EYE,
          u32(t.picture ? v.W << 16 : 0, t.picture ? v.H << 16 : 0)
        ),
        ...(t.picture && shift ? [box('edts', full('elst', 0, 0, u32(1, ms, shift * delta, 0x10000)))] : []),
        box(
          'mdia',
          full('mdhd', 0, 0, u32(0, 0, t.scale, t.dur), u16(0x55c4, 0)),
          full(
            'hdlr',
            0,
            0,
            mov ? str('mhlr') : u32(0),
            str(t.picture ? 'vide' : 'soun'),
            u32(0, 0, 0),
            mov ? join([u8(5), str(t.picture ? 'Image' : 'Sound')]) : str(t.picture ? 'Pictures\0' : 'Sound\0')
          ),
          box(
            'minf',
            t.picture ? full('vmhd', 0, 1, u32(0, 0)) : full('smhd', 0, 0, u32(0)),
            box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
            stbl
          )
        )
      )
    })
    return box(
      'moov',
      full('mvhd', 0, 0, u32(0, 0, MS, total, 0x10000), u16(0x100, 0), u32(0, 0), EYE, u32(0, 0, 0, 0, 0, 0, tracks.length + 1)),
      ...trak
    )
  }
  const head = mov
      ? box('ftyp', str('qt  '), u32(0x200), str('qt  '))
      : box('ftyp', str('isom'), u32(0x200), str('isomiso2mp41'), v.codec.startsWith('avc1') ? str('avc1') : str('iso6')),
    first = head.length + build(0).length + 8
  return new Blob([head, build(first), u32(pos + 8), str('mdat'), ...order], { type: mov ? 'video/quicktime' : 'video/mp4' })
}
const NCLX = {
  p: { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 },
  t: { bt709: 1, smpte170m: 6, linear: 8, 'iec61966-2-1': 13, pq: 16, hlg: 18 },
  m: { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 }
}
function picture({ codec, info, W, H }) {
  const c = info.colorSpace || {},
    P = NCLX.p[c.primaries] || 1,
    X = NCLX.t[c.transfer] || 1,
    M = NCLX.m[c.matrix] ?? 1,
    full_ = c.fullRange ? 1 : 0,
    d = bytes(info.description),
    k = codec.slice(0, 4),
    q = codec.split('.')
  let own
  if (k === 'avc1') {
    if (!d) throw new Error('the encoder kept the H.264 header to itself')
    own = box('avcC', tidy(d))
  } else if (k === 'vp09') own = full('vpcC', 1, 0, u8(+q[1], +q[2], (+q[3] << 4) | (1 << 1) | full_, P, X, M, 0, 0))
  else own = box('av1C', d && d[0] === 0x81 ? d : u8(0x81, (+q[1] << 5) | parseInt(q[2]), (q[2].endsWith('H') ? 0x80 : 0) | 0x0c, 0))
  return box(
    k,
    u32(0),
    u16(0, 1, 0, 0),
    u32(0, 0, 0),
    u16(W, H),
    u32(0x480000, 0x480000, 0),
    u16(1),
    new Uint8Array(32),
    u16(0x18, 0xffff),
    own,
    box('colr', str('nclx'), u16(P, X, M), u8(full_ << 7)),
    box('pasp', u32(1, 1))
  )
}
/** Firefox writes the first byte of the picture headers twice (seen in 132). Decoders on phones do not forgive that, so take one away again. */
function tidy(d) {
  const o = [d.subarray(0, 6)]
  let p = 6
  for (const kind of [7, 8]) {
    let n = kind === 7 ? d[5] & 31 : d[p]
    if (kind === 8) o.push(d.subarray(p, ++p))
    while (n-- > 0) {
      const l = (d[p] << 8) | d[p + 1],
        h = d.subarray(p + 2, p + 2 + l),
        twice = (h[0] & 31) === kind && h[1] === h[0] && (kind === 8 || h[2] === d[1]) ? 1 : 0
      o.push(u16(l - twice), h.subarray(twice))
      p += 2 + l
    }
  }
  o.push(d.subarray(p))
  return join(o)
}
function sound({ codec, info, rate }) {
  const d = bytes(info.description),
    entry = (name, ...own) => box(name, u32(0), u16(0, 1), u32(0, 0), u16(2, 16, 0, 0), u32((rate << 16) >>> 0), ...own)
  if (codec === 'pcm') return entry('sowt')
  if (codec === 'opus') {
    const v = d && d.length >= 19 ? new DataView(d.buffer, d.byteOffset, d.length) : null
    return entry(
      'Opus',
      box(
        'dOps',
        u8(0, 2),
        u16(v ? v.getUint16(10, true) : 312),
        u32(v ? v.getUint32(12, true) : rate),
        u16(v ? v.getUint16(16, true) : 0),
        u8(0)
      )
    )
  }
  const asc = d && d[0] !== 3 && d.length < 60 ? d : u8(0x11, 0x90),
    tag = (t, ...b) => {
      const x = join(b)
      return join([u8(t, 0x80, 0x80, 0x80, x.length), x])
    }
  return entry(
    'mp4a',
    full('esds', 0, 0, tag(3, u16(2), u8(0), tag(4, u8(0x40, 0x15, 0, 0, 0), u32(192000, 160000), tag(5, asc)), tag(6, u8(2))))
  )
}
