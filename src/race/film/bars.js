import { clamp } from '../../core/math.js'

/**
 * A piece of music, as somebody hears it who cuts a film to it: where its bars begin, and where it hits hardest.
 * info is the entry of the piece in music.json: { bpm, introBars, loopLength, cuts: [[seconds, strength 1 to 3], ...] }, counted from the first moment of the file. A piece without cuts gets one every four bars.
 */
export function pulse(info) {
  const bar = 240 / (info?.bpm || 112),
    intro = (info?.introBars || 0) * bar,
    round = info?.loopLength || 16 * bar,
    own = info?.cuts?.length ? info.cuts : Array.from({ length: 5 }, (_, i) => [i * 4 * bar, i % 2 ? 2 : 3])
  // it goes round: whatever comes after the introduction comes again
  const strong = [...own]
  for (const [t, k] of own) if (t >= intro - 0.01 && !strong.some(([u]) => Math.abs(u - t - round) < 0.05)) strong.push([t + round, k])
  return { bar, beat: bar / 4, strong: strong.sort((a, b) => a[0] - b[0]) }
}

/** Whole bars that take about so many seconds. */
const bars = (secs, bar, most = 9) => clamp(Math.round(secs / bar), 1, most) * bar

/**
 * Which part of the piece the film is laid on, and where its chapters begin. All in seconds of the film, but for `from`, the second of the piece it begins with.
 *   drop      the opening is over, off we go: a hard beat
 *   breath    everything slows down
 *   run       [seconds, ...]: a few hits in quick succession that run up to the peak, one picture each. Most pieces have three; the others get two, on the bar
 *   peak      the biggest thing: the hardest beat there is
 *   last      the finish
 *   rise      up and away
 *   card      the finished drawing
 *   end
 * strong: every strong beat in between, [[second, strength], ...]. want: seconds, about.
 */
export function chapters(info, want = 27) {
  const { bar, beat, strong } = pulse(info)
  let best = null
  for (const [a, ka] of strong) {
    const from = Math.max(0, a - Math.round(3.3 / beat / 2) * beat * 2)
    if (ka < 2 || a - from < 2.3 || a - from > 4.6) continue
    for (const [b, kb] of strong) {
      if (kb < 2 || b - a < 7.5 || b - a > 19) continue
      const run = strong.filter(([t, k]) => k > 1 && t > b - 2.2 && t < b - 0.1).map(([t]) => t),
        up = run.length > 1 ? run : [b - bar, b - bar / 2],
        breath = up[0] - bars(2.5, bar, 2),
        // after the peak everything stands on the bars again
        on = (t) => Math.round(t / bar - 0.02) * bar,
        last = on(b + bars(4.5, bar, 4)),
        rise = last + bars(1.9, bar, 2),
        card = rise + bars(2.2, bar, 2),
        end = card + bars(3, bar, 3),
        long = end - from
      if (long > 31) continue
      if (breath - a < 3) continue
      const s = ka * 1.2 + kb * 2 + (run.length > 1 ? 1.5 : 0) - Math.abs(long - want) * 0.28 - from * 0.01
      if (!best || s > best.s) best = { s, from, drop: a, breath, run: up, peak: b, last, rise, card, end }
    }
  }
  if (!best) {
    // a piece with nowhere to go: straight on, on the bars
    let t = 0
    const on = (secs) => (t += Math.max(1, Math.round(secs / bar)) * bar)
    best = {
      from: 0,
      drop: on(3),
      breath: on(8),
      run: [on(2.4), t + bar / 2],
      peak: on(1.2),
      last: on(4.4),
      rise: on(1.9),
      card: on(2.2),
      end: on(3)
    }
  }
  const { from } = best,
    o = { bar, beat, from, strong: strong.filter(([t]) => t > from + 0.2 && t < best.end - 0.2).map(([t, k]) => [t - from, k]) }
  for (const k of ['drop', 'breath', 'peak', 'last', 'rise', 'card', 'end']) o[k] = best[k] - from
  o.run = best.run.map((t) => t - from)
  return o
}

/**
 * Where to cut between seconds a and b of the film. The shots get shorter as it goes on, but every cut is on a beat, best on the first or the third of the bar, and none of the strong ones is missed if it can be helped. most: so many shots at the most.
 * long and short: how many seconds the first and the last of them take, about.
 */
export function cutsBetween(C, a, b, { most = 12, long = 1.9, short = 0.6 } = {}) {
  const P = [{ t: a, w: 0 }],
    // counted from the drop: that is where the bars of this stretch are felt from
    step = C.bar > 1.6 ? C.beat : C.beat * 2,
    n = Math.round((b - a) / step)
  for (let i = 1; i < n; i++) {
    const q = Math.round((i * step) / C.beat) % 4
    P.push({ t: a + (i * (b - a)) / n, w: q === 0 ? 0 : q === 2 ? 0.25 : 0.45 })
  }
  for (const [t, k] of C.strong) {
    if (t < a + 0.3 || t > b - 0.3) continue
    const p = P.reduce((q, r) => (Math.abs(r.t - t) < Math.abs(q.t - t) ? r : q))
    if (Math.abs(p.t - t) < 0.09) p.w = Math.min(p.w, 0) - 0.5 * k
    else P.push({ t, w: -0.5 * k })
  }
  P.push({ t: b, w: 0 })
  P.sort((p, q) => p.t - q.t)
  // the cheapest way from a to b: cost[i][k] with k shots so far
  const N = P.length,
    cost = P.map(() => []),
    came = P.map(() => [])
  cost[0][0] = 0
  for (let i = 1; i < N; i++)
    for (let j = 0; j < i; j++) {
      const l = P[i].t - P[j].t
      if (l < 0.45 || l > 5) continue
      const at = ((P[i].t + P[j].t) / 2 - a) / (b - a),
        want = long * (short / long) ** (at ** 0.8),
        c = Math.log(l / want) ** 2 * 1.6 + P[i].w
      cost[j].forEach((q, k) => {
        if (k + 1 > most || q === undefined) return
        if (!(cost[i][k + 1] <= q + c)) {
          cost[i][k + 1] = q + c
          came[i][k + 1] = j
        }
      })
    }
  const last = cost[N - 1]
  let k = -1
  last.forEach((q, i) => {
    if (q !== undefined && (k < 0 || q < last[k])) k = i
  })
  if (k < 0) return [a, b]
  const out = [b]
  for (let i = N - 1; k > 0; k--) {
    i = came[i][k]
    out.unshift(P[i].t)
  }
  return out
}
