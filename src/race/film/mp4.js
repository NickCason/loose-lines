/**
 * A small mp4 writer: one track of pictures, perhaps one of sound.
 *
 *   const file = new Mp4({ W, H, fps, codec }, sound)     sound: null, or all of it: { samples: [{ data, d (microseconds) }], codec, info, rate }, or uncompressed { raw, codec: 'pcm', rate }
 *   file.picture({ data, t, key })                        as they leave the encoder: in decoding order, t in microseconds as shown
 *   const blob = file.finish(info, mute)                  info: the encoder's decoderConfig. A Blob to be played, shared or kept. mute: leave the sound out of the index
 *
 * Half a second of pictures, half a second of sound, and so on, with the index in front so that a film starts at once. Every finished half second is handed to the browser as a Blob of its own, which may lie on disk: however long the film, only the last bit of it is in memory here.
 */
const u8 = (...a) => Uint8Array.from(a),
  u16 = (...a) => {
    const v = new DataView(new ArrayBuffer(a.length * 2))
    a.forEach((x, i) => v.setUint16(i * 2, x))
    return new Uint8Array(v.buffer)
  },
  /** Any number of lists and numbers, one after the other. */
  u32 = (...a) => {
    const l = a.flat(2),
      v = new DataView(new ArrayBuffer(l.length * 4))
    l.forEach((x, i) => v.setUint32(i * 4, x))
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
  bytes = (d) => (d ? (ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d)) : null),
  /** How often each number comes in a row: [[times, number], ...] */
  runs = (L) => {
    const o = []
    for (const x of L) o.length && o[o.length - 1][1] === x ? o[o.length - 1][0]++ : o.push([1, x])
    return o
  }
const MS = 1000,
  TICKS = 1000, // of the clock of the pictures, for each of them
  RUN = 0.5

export class Mp4 {
  constructor(v, a = null) {
    this.v = v
    this.a = a
    this.pcm = a?.codec === 'pcm'
    this.parts = []
    this.pos = 0
    this.edge = RUN
    this.waiting = []
    this.pts = []
    this.keys = []
    this.pictures = { sizes: [], runs: [], per: [] }
    this.sounds = { sizes: [], runs: [], per: [], times: [], i: 0, t: 0 }
  }
  picture({ data, t, key }) {
    this.pts.push(Math.round((t * this.v.fps) / 1e6))
    this.pictures.sizes.push(data.length)
    if (key) this.keys.push(this.pts.length)
    this.waiting.push(data)
    if (this.pts.length / this.v.fps >= this.edge - 1e-6) this._run()
  }
  /** Half a second is complete: away with it, and the sound of the same half second after it. */
  _run() {
    const P = this.pictures,
      W = this.waiting
    if (W.length) {
      P.runs.push(this.pos)
      P.per.push(W.length)
      this.pos += W.reduce((n, d) => n + d.length, 0)
      this.parts.push(new Blob(W))
      this.waiting = []
    }
    if (this.a) this._sound(this.edge)
    this.edge += RUN
  }
  _sound(until) {
    const { a, sounds: s } = this,
      from = this.pos,
      n0 = s.sizes.length
    if (this.pcm) {
      const end = Math.min(a.raw.length, Math.round(until * a.rate) * 4)
      if (end <= s.i) return
      this.parts.push(a.raw.subarray(s.i, end))
      this.pos += end - s.i
      s.per.push((end - s.i) / 4) // of uncompressed sound, every single moment counts as a sample
      s.runs.push(from)
      s.i = end
      s.t = end / 4
      return
    }
    while (s.i < a.samples.length && s.t / a.rate < until) {
      const { data, d } = a.samples[s.i++],
        long = Math.round(((d || (a.codec === 'opus' ? 20000 : 1024e6 / a.rate)) * a.rate) / 1e6)
      this.parts.push(data)
      s.sizes.push(data.length)
      s.times.push(long)
      s.t += long
      this.pos += data.length
    }
    if (s.sizes.length === n0) return
    s.runs.push(from)
    s.per.push(s.sizes.length - n0)
  }
  finish(info = {}, mute = false) {
    this._run()
    if (this.a) this._sound(Infinity)
    const { v, a, pts, pcm } = this,
      n = pts.length,
      base = Math.min(...pts.slice(0, 64)), // the first picture shown is among the first few that come
      /** Pictures may leave the encoder out of order. Each is shown so much later than it is decoded, and all of them `shift` later, so that this is never less than nothing. */
      shift = pts.reduce((m, p, i) => Math.max(m, i - (p - base)), 0),
      late = pts.map((p, i) => (p - base - i + shift) * TICKS),
      tracks = [
        { ...this.pictures, id: 1, scale: v.fps * TICKS, dur: n * TICKS, times: [[n, TICKS]], picture: true },
        ...(a && !mute
          ? [{ ...this.sounds, id: 2, scale: a.rate, dur: this.sounds.t, times: pcm ? [[this.sounds.t, 1]] : runs(this.sounds.times), pcm }]
          : [])
      ],
      ms = (t) => Math.round((t.dur / t.scale) * MS),
      total = Math.max(...tracks.map(ms))
    const track = (t, off) => {
      const sc = []
      t.per.forEach((m, i) => {
        if (!sc.length || sc[sc.length - 1][1] !== m) sc.push([i + 1, m, 1])
      })
      const stbl = [full('stsd', 0, 0, u32(1), t.picture ? picture(v, info) : sound(a)), full('stts', 0, 0, u32(t.times.length, t.times))]
      if (t.picture) {
        const c = runs(late)
        if (shift) stbl.push(full('ctts', 0, 0, u32(c.length, c)))
        stbl.push(full('stss', 0, 0, u32(this.keys.length, this.keys)))
      }
      stbl.push(
        full('stsc', 0, 0, u32(sc.length, sc)),
        t.pcm ? full('stsz', 0, 0, u32(4, t.dur)) : full('stsz', 0, 0, u32(0, t.sizes.length, t.sizes)),
        full(
          'stco',
          0,
          0,
          u32(
            t.runs.length,
            t.runs.map((r) => r + off)
          )
        )
      )
      return box(
        'trak',
        full(
          'tkhd',
          0,
          7,
          u32(0, 0, t.id, 0, ms(t), 0, 0),
          u16(0, t.picture ? 0 : 1, t.picture ? 0 : 0x100, 0),
          EYE,
          u32(t.picture ? v.W << 16 : 0, t.picture ? v.H << 16 : 0)
        ),
        ...(t.picture && shift ? [box('edts', full('elst', 0, 0, u32(1, ms(t), shift * TICKS, 0x10000)))] : []),
        box(
          'mdia',
          full('mdhd', 0, 0, u32(0, 0, t.scale, t.dur), u16(0x55c4, 0)),
          full(
            'hdlr',
            0,
            0,
            pcm ? str('mhlr') : u32(0),
            str(t.picture ? 'vide' : 'soun'),
            u32(0, 0, 0),
            pcm ? join([u8(5), str(t.picture ? 'Image' : 'Sound')]) : str(t.picture ? 'Pictures\0' : 'Sound\0')
          ),
          box(
            'minf',
            t.picture ? full('vmhd', 0, 1, u32(0, 0)) : full('smhd', 0, 0, u32(0)),
            box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
            box('stbl', ...stbl)
          )
        )
      )
    }
    const index = (off) =>
        box(
          'moov',
          full('mvhd', 0, 0, u32(0, 0, MS, total, 0x10000), u16(0x100, 0), u32(0, 0), EYE, u32(0, 0, 0, 0, 0, 0, tracks.length + 1)),
          ...tracks.map((t) => track(t, off))
        ),
      head = pcm
        ? box('ftyp', str('qt  '), u32(0x200), str('qt  '))
        : box('ftyp', str('isom'), u32(0x200), str('isomiso2mp41'), v.codec.startsWith('avc1') ? str('avc1') : str('iso6'))
    return new Blob([head, index(head.length + index(0).length + 8), u32(this.pos + 8), str('mdat'), ...this.parts], {
      type: pcm ? 'video/quicktime' : 'video/mp4'
    })
  }
}
/** Everything at once. v: { samples: [{ data, t, key }], codec, info, W, H, fps }; a: see above. */
export function mp4(v, a) {
  const file = new Mp4(v, a)
  for (const s of v.samples) file.picture(s)
  return file.finish(v.info)
}

// ---- what the pictures and the sound are made of
const NCLX = {
  p: { bt709: 1, bt470bg: 5, smpte170m: 6, bt2020: 9, smpte432: 12 },
  t: { bt709: 1, smpte170m: 6, linear: 8, 'iec61966-2-1': 13, pq: 16, hlg: 18 },
  m: { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6, 'bt2020-ncl': 9 }
}
function picture({ codec, W, H }, info) {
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
  const d = bytes(info?.description),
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
