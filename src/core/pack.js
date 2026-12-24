/**
 * Packing things so small that they fit into an address, after the #, where no server ever sees them.
 *
 * A Pen writes numbers, a Reader reads them back in the same order; what comes out is what went in, to the last bit, because all of it is done in whole numbers.
 * Both learn as they go: every number is written in a context (any short name), and what turned up often in that context before costs less than a bit next time. So give numbers of the same sort the same context, and numbers of different sorts different ones.
 *
 *   const p = new Pen(); p.many(speeds.length); for (const v of speeds) p.near(v, 'speed'); const text = p.done()
 *   const r = new Reader(text); const n = r.many(); for (let i = 0; i < n; i++) speeds.push(r.near('speed')); if (!r.whole()) … // somebody lost a piece of the address
 *
 * (Inside is a range coder, as in most archive programs: the whole message is one enormous number, narrowed down bit by bit.)
 */
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',
  HALF = 1024, // a probability is out of 2048
  QUICK = 4 // how fast a context learns: a sixteenth of the way each time
/** How likely a 0 is in each context so far. */
class Habits {
  constructor() {
    this.p = new Map()
  }
  get(c) {
    return this.p.get(c) ?? HALF
  }
  learn(c, bit) {
    const p = this.get(c)
    this.p.set(c, bit ? p - (p >> QUICK) : p + ((2048 - p) >> QUICK))
  }
}
/** The small sentences both sides speak. Each is told once, for the one who writes and for the one who reads: bit(context, value) writes value and returns it, or reads one and returns that. */
class Tongue {
  constructor() {
    this.habits = new Habits()
    this.sum = 1
  }
  /** A yes or no. */
  yes(v, c = 'y') {
    return !!this._bit(c, v ? 1 : 0)
  }
  /** A whole number of so many bits, every value as likely as the next. */
  number(v, bits) {
    let out = 0
    for (let i = bits - 1; i >= 0; i--) out = out * 2 + this._bit(null, Math.floor((v ?? 0) / 2 ** i) % 2)
    return out
  }
  /** A whole number from 0 up, small ones more likely. */
  many(v, c = 'n') {
    let n = 0
    // how many binary digits, then the digits
    const w = (v ?? 0) + 1,
      size = 31 - Math.clz32(w)
    while (this._bit(c + n, n < size ? 1 : 0)) n++
    let out = 1
    for (let i = n - 1; i >= 0; i--) out = out * 2 + this._bit(i === n - 1 ? c + 'x' + n : null, (w >> i) & 1)
    return out - 1
  }
  /** A whole number near 0, either side of it. After a turn to the left another turn to the left is likely: give `last`, the number before this one, if there is something in that. */
  near(v, c = 'z', last = 0) {
    const h = c + (last === 0 ? 'o' : Math.abs(last) < 3 ? 's' : 'b')
    if (!this._bit(h, v ? 1 : 0)) return 0
    const minus = this._bit(c + (last < 0 ? '-' : last > 0 ? '+' : '0'), v < 0 ? 1 : 0),
      out = this.many(v === undefined ? undefined : Math.abs(v) - 1, h) + 1
    return minus ? -out : out
  }
  /** A text that is written in the 64 signs already: a piece of another address, for example. */
  signs(s) {
    let out = ''
    for (let i = 0, n = this.many(s?.length, 'signs'); i < n; i++) out += ABC[this.number(s && ABC.indexOf(s[i]), 6)]
    return out
  }
  /** A line of writing: any letters there are, plain ones five bits each. */
  text(s) {
    const L = s === undefined ? null : [...s],
      n = this.many(L?.length, 'len')
    let out = '',
      big = true // names begin with a capital
    for (let i = 0; i < n; i++) {
      const ch = L?.[i],
        low = ch?.toLowerCase(),
        at = ch === undefined ? 0 : PLAIN.indexOf(low),
        odd = ch !== undefined && (at < 0 || low.length > 1 || (ch !== low && ch !== low.toUpperCase()))
      if (this.yes(odd, 'odd')) {
        out += String.fromCodePoint(this.number(ch?.codePointAt(0), 21))
        big = false
        continue
      }
      const k = this.many(at, 'abc'),
        c = PLAIN[k] ?? ' '
      if (c.toUpperCase() !== c) {
        const up = this.yes(ch !== low, big ? 'cap' : 'mid')
        out += up ? c.toUpperCase() : c
      } else out += c
      big = c === ' '
    }
    return out
  }
}
const PLAIN = ' eatoinshrldcmu.wfgypbvk-0123456789jxqz!?&,' // by how often they are needed; and a capital is written as a small letter with a mark
/** Writes. */
export class Pen extends Tongue {
  constructor() {
    super()
    this.low = 0
    this.range = 0xffffffff
    this.held = 0
    this.wait = 0 // bytes that may still change if a carry comes along
    this.out = []
  }
  _bit(c, bit) {
    const p = c === null ? HALF : this.habits.get(c),
      cut = (this.range >>> 11) * p
    if (bit) {
      this.low += cut
      this.range -= cut
    } else this.range = cut
    if (c !== null) this.habits.learn(c, bit)
    this.sum = (this.sum * 33 + bit) % 65521
    while (this.range < 0x1000000) {
      this.range = (this.range * 256) >>> 0
      this._shift()
    }
    return bit
  }
  _shift() {
    if (this.low < 0xff000000 || this.low > 0xffffffff) {
      const carry = this.low > 0xffffffff ? 1 : 0
      this.out.push((this.held + carry) & 255)
      for (; this.wait > 0; this.wait--) this.out.push((255 + carry) & 255)
      this.held = Math.floor(this.low / 0x1000000) & 255
    } else this.wait++
    this.low = (this.low % 0x1000000) * 256
  }
  /** The finished text, safe in any address. */
  done() {
    this.number(this.sum % 64, 6) // so that a damaged address is noticed
    // of all the numbers that would do, the roundest one: its zeros at the end need not be written
    for (let k = 32; k >= 0; k--) {
      const step = 2 ** k,
        v = Math.ceil(this.low / step) * step
      if (v < this.low + this.range) {
        this.low = v
        break
      }
    }
    for (let i = 0; i < 5; i++) this._shift()
    const B = this.out.slice(1) // the first is always 0
    let s = '',
      acc = 0,
      n = 0
    for (const b of B) {
      acc = acc * 256 + b
      n += 8
      while (n >= 6) {
        n -= 6
        s += ABC[Math.floor(acc / 2 ** n)]
        acc %= 2 ** n
      }
    }
    if (n) s += ABC[acc * 2 ** (6 - n)]
    return s.replace(/A+$/, '').replace(/[-_]$/, '$&A') // many programs think that a dash at the end of an address does not belong to it
  }
}
/** Reads. After the end of the text there are only zeros. */
export class Reader extends Tongue {
  constructor(text) {
    super()
    this.bytes = []
    let acc = 0,
      n = 0
    for (const ch of text) {
      const v = ABC.indexOf(ch)
      if (v < 0) {
        this.broken = true
        break
      }
      acc = acc * 64 + v
      n += 6
      if (n >= 8) {
        n -= 8
        this.bytes.push(Math.floor(acc / 2 ** n))
        acc %= 2 ** n
      }
    }
    if (n) this.bytes.push(acc * 2 ** (8 - n))
    this.at = 0
    this.range = 0xffffffff
    this.code = 0
    for (let i = 0; i < 4; i++) this.code = this.code * 256 + this._next()
  }
  _next() {
    return this.bytes[this.at++] ?? 0
  }
  _bit(c) {
    const p = c === null ? HALF : this.habits.get(c),
      cut = (this.range >>> 11) * p,
      bit = this.code >= cut ? 1 : 0
    if (bit) {
      this.code -= cut
      this.range -= cut
    } else this.range = cut
    if (c !== null) this.habits.learn(c, bit)
    this.sum = (this.sum * 33 + bit) % 65521
    while (this.range < 0x1000000) {
      this.range = (this.range * 256) >>> 0
      this.code = this.code * 256 + this._next()
    }
    if (this.at > this.bytes.length + 64) throw new Error('read past the end')
    return bit
  }
  /** Did everything arrive as it was written? To be asked once, at the end. */
  whole() {
    const sum = this.sum % 64
    return !this.broken && this.number(undefined, 6) === sum && this.at <= this.bytes.length + 5
  }
}

// ---- a drawn track (src/maps/drawn.js)
const EDITION = 0 // if the rules for making a road out of a line ever change, old links keep theirs
/** The longest name a track can have. */
export const LETTERS = 28
/** The most steps a recipe can have. The drawing table never writes more than 120 (see trace() in src/maps/drawn/line.js). A link with more was not drawn by anybody, and working out its road could keep a phone busy for half a minute. */
export const STEPS = 128
/** A name is written by anybody, and shown to somebody else: nothing in it may be taken for a piece of a page, and nothing may be hidden in it. */
export const tidy = (title) => [...title.replace(/[<>\p{C}]/gu, '').replace(/\s+/g, ' ')].slice(0, LETTERS).join('').trim()
/**
 * { style: number, steps: [0..63, ...] the way each step of the pencil goes, title: text, mood: number of the weather, 0 for none } <-> about 70 letters.
 * unpackTrack returns null for anything that is not a track.
 */
export function packTrack({ style, steps, title = '', mood = 0 }) {
  const p = new Pen()
  p.many(EDITION, 'ed')
  p.many(style, 'st')
  p.text(tidy(title))
  p.many(steps.length, 'steps')
  track(p, steps, steps.length)
  p.many(mood, 'mood')
  return p.done()
}
export function unpackTrack(text) {
  try {
    const r = new Reader(text)
    if (r.many(undefined, 'ed') !== EDITION) return null
    const style = r.many(undefined, 'st'),
      title = tidy(r.text()),
      n = r.many(undefined, 'steps')
    if (n > STEPS || n < 1) return null
    const steps = track(r, null, n),
      mood = r.many(undefined, 'mood')
    return r.whole() ? { style, steps, title, mood } : null
  } catch {
    return null
  }
}
/** The first direction, then how much the line turns before every further step. */
function track(p, S, n) {
  const out = [p.number(S?.[0], 6)]
  let last = 0
  for (let i = 1; i < n; i++) {
    const v = S ? ((((S[i] - S[i - 1] + 32) % 64) + 64) % 64) - 32 : undefined
    last = p.near(v, 't', last)
    out.push((((out[i - 1] + last) % 64) + 64) % 64)
  }
  return out
}
