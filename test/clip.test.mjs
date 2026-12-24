// The mp4 writer: pictures and sound that ffmpeg made, taken apart and written again by us, must come out the same. (Skipped where there is no ffmpeg.) That an encoder in a browser gets this far is checked by tools/clip.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Mp4, mp4 } from '../src/race/film/mp4.js'
const has = (() => {
    try {
      execFileSync('ffprobe', ['-version'], { stdio: 'ignore' })
      return true
    } catch {
      return false
    }
  })(),
  dir = has ? mkdtempSync(join(tmpdir(), 'clip-')) : '',
  ff = (...a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a], { stdio: ['ignore', 'pipe', 'pipe'] }),
  at = (n) => join(dir, n),
  probe = (f, ...a) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-of', 'json', ...a, f]).toString())
const md5 = (f, s) =>
  execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-map', s, '-f', 'framemd5', '-'])
    .toString()
    .split('\n')
    .filter((l) => l && l[0] !== '#')
    .map((l) => l.split(',').pop().trim())
test.after(() => dir && rmSync(dir, { recursive: true }))
/** Read an mp4 the way an encoder would have handed it over: samples in decoding order, each with the time it is shown, and the header apart. */
function apart(file, stream) {
  const P = probe(file, '-select_streams', stream, '-show_packets', '-show_streams').packets,
    d = readFileSync(file)
  return P.map((p) => ({
    data: new Uint8Array(d.subarray(+p.pos, +p.pos + +p.size)),
    t: Math.round(+p.pts_time * 1e6),
    d: Math.round(+p.duration_time * 1e6),
    key: p.flags[0] === 'K'
  }))
}
const inside = (file, name, skip = 0) => {
    const d = readFileSync(file),
      i = d.indexOf(name)
    return new Uint8Array(d.subarray(i + 4 + skip, i - 4 + d.readUInt32BE(i - 4)))
  },
  save = async (n, blob) => {
    writeFileSync(at(n), Buffer.from(await blob.arrayBuffer()))
    return at(n)
  }
test('H.264 with pictures out of order, and AAC', { skip: !has }, async () => {
  ff(
    '-f',
    'lavfi',
    '-i',
    'testsrc2=s=320x240:r=30:d=2',
    '-f',
    'lavfi',
    '-i',
    'sine=f=440:d=2:r=48000',
    '-ac',
    '2',
    '-c:v',
    'libx264',
    '-bf',
    '3',
    '-g',
    '30',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    at('a.mp4')
  )
  const src = at('a.mp4'),
    v = apart(src, 'v'),
    a = apart(src, 'a'),
    t0 = Math.min(...v.map((s) => s.t))
  assert.ok(
    v.some((s, i) => i && s.t < v[i - 1].t),
    'some pictures come out of order'
  )
  const f = await save(
      'b.mp4',
      mp4(
        {
          samples: v.map((s) => ({ ...s, t: s.t - t0 })),
          codec: 'avc1.640028',
          info: {
            description: inside(src, 'avcC'),
            colorSpace: { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false }
          },
          W: 320,
          H: 240,
          fps: 30
        },
        { samples: a, codec: 'mp4a.40.2', info: {}, rate: 48000 }
      )
    ),
    q = probe(f, '-show_streams', '-show_format', '-show_frames', '-select_streams', 'v')
  assert.deepEqual(md5(f, '0:v'), md5(src, '0:v'), 'every picture is the same')
  assert.deepEqual(
    q.frames.map((x) => Math.round(+x.best_effort_timestamp_time * 30)),
    q.frames.map((_, i) => i),
    'and shown on time'
  )
  const s = probe(f, '-show_streams').streams
  assert.equal(s[0].codec_name, 'h264')
  assert.equal(s[0].color_space, 'bt709')
  assert.equal(s[1].codec_name, 'aac')
  assert.equal(+s[1].sample_rate, 48000)
  assert.equal(s[1].channels, 2)
  assert.equal(+s[1].nb_frames, a.length)
  assert.ok(Math.abs(+q.format.duration - 2) < 0.1)
  const m = readFileSync(f)
  assert.ok(m.indexOf('moov') < m.indexOf('mdat'), 'the index comes first')
})
test('raw sound in a QuickTime file, for iPhones that can write no other', { skip: !has }, async () => {
  ff('-f', 'lavfi', '-i', 'testsrc2=s=160x120:r=60:d=1.5', '-c:v', 'libx264', '-bf', '0', '-pix_fmt', 'yuv420p', at('c.mp4'))
  const n = 72000,
    raw = new Uint8Array(n * 4),
    d = new DataView(raw.buffer)
  for (let i = 0; i < n; i++) {
    d.setInt16(i * 4, Math.sin(i * 0.05) * 9000, true)
    d.setInt16(i * 4 + 2, Math.cos(i * 0.05) * 9000, true)
  }
  const b = mp4(
    { samples: apart(at('c.mp4'), 'v'), codec: 'avc1.64002a', info: { description: inside(at('c.mp4'), 'avcC') }, W: 160, H: 120, fps: 60 },
    { raw, codec: 'pcm', info: {}, rate: 48000 }
  )
  assert.equal(b.type, 'video/quicktime')
  const f = await save('d.mov', b),
    s = probe(f, '-show_streams').streams
  assert.equal(s[1].codec_name, 'pcm_s16le')
  assert.equal(+s[1].duration_ts, n)
  assert.equal(s[0].r_frame_rate, '60/1')
  assert.deepEqual(new Uint8Array(ff('-i', f, '-map', '0:a', '-f', 's16le', '-')), raw, 'every number is the same')
  assert.deepEqual(md5(f, '0:v'), md5(at('c.mp4'), '0:v'))
})
test('VP9 and Opus', { skip: !has }, async () => {
  ff(
    '-f',
    'lavfi',
    '-i',
    'testsrc2=s=160x120:r=30:d=1',
    '-f',
    'lavfi',
    '-i',
    'sine=f=300:d=1:r=48000',
    '-ac',
    '2',
    '-c:v',
    'libvpx-vp9',
    '-deadline',
    'realtime',
    '-lag-in-frames',
    '0',
    '-auto-alt-ref',
    '0',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'libopus',
    '-strict',
    '-2',
    at('e.mp4')
  )
  const v = apart(at('e.mp4'), 'v'),
    a = apart(at('e.mp4'), 'a')
  const f = await save(
      'g.mp4',
      mp4({ samples: v, codec: 'vp09.00.10.08', info: {}, W: 160, H: 120, fps: 30 }, { samples: a, codec: 'opus', info: {}, rate: 48000 })
    ),
    s = probe(f, '-show_streams').streams
  assert.equal(s[0].codec_name, 'vp9')
  assert.equal(s[1].codec_name, 'opus')
  assert.deepEqual(md5(f, '0:v'), md5(at('e.mp4'), '0:v'))
})
test('a picture header with its first byte written twice is put right', () => {
  const sps = [0x67, 0x64, 0, 0x28, 1, 2, 3],
    pps = [0x68, 9, 8],
    bad = Uint8Array.from([1, 0x64, 0, 0x28, 3, 1, 0, 8, 0x67, ...sps, 1, 0, 4, 0x68, ...pps]),
    good = [1, 0x64, 0, 0x28, 3, 1, 0, 7, ...sps, 1, 0, 3, ...pps],
    one = (description) =>
      mp4(
        { samples: [{ data: Uint8Array.of(1), t: 0, key: true }], codec: 'avc1.640028', info: { description }, W: 16, H: 16, fps: 30 },
        null
      )
        .arrayBuffer()
        .then((b) => {
          const d = Buffer.from(b),
            i = d.indexOf('avcC')
          return [...d.subarray(i + 4, i - 4 + d.readUInt32BE(i - 4))]
        })
  return Promise.all([one(bad), one(Uint8Array.from(good))]).then(([a, b]) => {
    assert.deepEqual(a, good)
    assert.deepEqual(b, good)
  })
})
test('a long film leaves memory half a second at a time, and is the same film', { skip: !has }, async () => {
  ff(
    ...['-f', 'lavfi', '-i', 'testsrc2=s=160x120:r=30:d=7.3', '-f', 'lavfi', '-i', 'sine=f=300:d=7.3:r=48000', '-ac', '2'],
    ...['-c:v', 'libx264', '-bf', '2', '-pix_fmt', 'yuv420p', '-c:a', 'aac', at('h.mp4')]
  )
  const v = apart(at('h.mp4'), 'v'),
    a = apart(at('h.mp4'), 'a'),
    t0 = Math.min(...v.map((s) => s.t)),
    info = { description: inside(at('h.mp4'), 'avcC') },
    file = new Mp4({ W: 160, H: 120, fps: 30, codec: 'avc1.640028' }, { samples: a, codec: 'mp4a.40.2', info: {}, rate: 48000 })
  let most = 0
  for (const s of v) {
    file.picture({ ...s, t: s.t - t0 })
    most = Math.max(most, file.waiting.length)
  }
  assert.ok(most < 15, `${most} pictures waiting`)
  const f = await save('i.mp4', file.finish(info)),
    s = probe(f, '-show_streams', '-show_format')
  assert.deepEqual(md5(f, '0:v'), md5(at('h.mp4'), '0:v'))
  assert.equal(+s.streams[1].nb_frames, a.length)
  assert.ok(Math.abs(+s.format.duration - 7.3) < 0.1)
  const quiet = probe(await save('j.mp4', file.finish(info, true)), '-show_streams').streams
  assert.equal(quiet.length, 1, 'the same film without its sound')
  assert.deepEqual(md5(at('j.mp4'), '0:v'), md5(at('h.mp4'), '0:v'))
})
