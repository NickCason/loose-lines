// node tools/clip.mjs <map> [--shape square --fps 30 --cam director --at 20 --secs 34 --engine chromium --sound 1 --seconds 8 --w 1280 --h 720 --music 1 --old 1 (pretend there is no WebCodecs) --fail 1 (pretend the encoder gives up that many times)]: drive, open the flip-book, keep a bit as a film, write it to shots/flip/, and check it with ffprobe
import * as pw from 'playwright'
import fs from 'fs'
import { execFileSync } from 'child_process'
const A = process.argv.slice(2),
  opt = {}
let map = 'porto'
for (let i = 0; i < A.length; i++) A[i].startsWith('--') ? (opt[A[i].slice(2)] = A[++i]) : (map = A[i])
const PORT = process.env.PORT || 5310,
  E = opt.engine || 'chromium',
  cr = E === 'chromium'
setTimeout(() => {
  console.log('WATCHDOG')
  process.exit(3)
}, 168000).unref()
const b = await pw[E].launch(
    cr
      ? {
          channel: 'chromium',
          env: {
            ...process.env,
            ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
          },
          args: [
            '--headless=new',
            '--use-angle=gl-egl',
            '--enable-gpu',
            '--ignore-gpu-blocklist',
            '--no-sandbox',
            '--mute-audio',
            '--autoplay-policy=no-user-gesture-required'
          ]
        }
      : { firefoxUserPrefs: { 'media.autoplay.default': 0, 'webgl.force-enabled': true } }
  ),
  p = await b.newPage({ viewport: { width: +(opt.w || 1280), height: +(opt.h || 720) } })
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 900)))
p.on('console', (m) => {
  if (/error|warn/.test(m.type()) && !/404|GPU stall|favicon/.test(m.text())) console.log(m.text().slice(0, 500))
})
if (opt.old) await p.addInitScript('delete window.VideoEncoder; delete window.AudioEncoder')
if (opt.fail)
  await p.addInitScript(
    `{ let left = ${+opt.fail}; const V = window.VideoEncoder; window.VideoEncoder = class extends V { constructor(o) { super(o); if (left-- > 0) { this.n = 0; this.no = o.error } } encode(f, o) { if (this.no && ++this.n > 5) return this.no(new Error('pretend')); super.encode(f, o) } } }`
  )
await p.goto(
  `http://127.0.0.1:${PORT}/?map=${map}&mode=${opt.mode || 'race'}&bot&skip&fixed${opt.sound === '0' ? '&mute' : ''}${cr ? '' : '&dpr=0.5&q=0'}`,
  { waitUntil: 'load', timeout: 90000 }
)
await p.waitForFunction('window.game?.session?.phase === "race"', null, { timeout: 90000, polling: 100 })
await p.mouse.click(600, 300)
await p.waitForTimeout(cr ? 2500 : 1000)
if (opt.music) {
  const J = JSON.parse(fs.readFileSync('public/audio/music.json'))[map],
    wavs = J.stems.map((f) =>
      execFileSync('ffmpeg', ['-v', 'error', '-i', 'public/audio/' + f, '-t', '20', '-ar', '32000', '-f', 'wav', '-'], {
        maxBuffer: 1e9
      }).toString('base64')
    )
  console.log(
    'music',
    await p.evaluate(
      async ({ J, wavs, map }) => {
        const A = game.audio,
          buffers = []
        for (const w of wavs) {
          const s = atob(w),
            b = new Uint8Array(s.length)
          for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i)
          buffers.push(await A.ctx.decodeAudioData(b.buffer))
        }
        A.pieces[map] = Promise.resolve({ info: J, buffers })
        A.want = null
        await A.music(map)
        return A.playing?.id
      },
      { J, wavs, map }
    )
  )
} // this Chromium cannot read AAC: hand it the music as wav
const r = await p.evaluate(
  async ({ secs, at, cam, shape, fps, seconds, speed }) => {
    const g = game,
      S = g.session,
      T = S.tape
    g.paused = true
    let n = 0
    const t0 = performance.now()
    while (S.time - T.t0 < secs && performance.now() - t0 < 60000) {
      for (let i = 0; i < 8; i++) {
        const t = S.time - T.t0,
          dt = 1 / 60,
          o = { ...S.bots[0].step(dt), boost: S.score.ink > 0.4 },
          k = t % 11
        if (k > 7.6 && k < 9.2) {
          o.steer = Math.floor(t / 11) % 2 ? 1 : -1
          o.hand = k < 8.5
          o.throttle = 1
          o.brake = 0
        }
        S.frame(dt, o, g.aspect)
      }
      if (++n % 6 === 0) await new Promise((r) => setTimeout(r, 0))
    }
    const F = g.flipbook(true)
    F.playing = false
    F.camera = cam
    F.speed = speed
    const m = F.marks.filter((x) => x.what === 'smash').sort((a, b) => b.w - a.w)[0]
    F.t = at || (m ? m.t : 20)
    const ev = [],
      E = S.emit
    S.emit = (e, d) => {
      if (e === 'clip') ev.push(d)
      E(e, d)
    }
    const t1 = performance.now(),
      blob = await g.clip({ shape, fps, seconds }),
      ms = performance.now() - t1
    S.emit = E
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let s = ''
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
    return {
      t: F.t,
      audio: S.audio?.ctx?.state,
      bank: Object.keys(S.audio?.bank || {}).length,
      ms: Math.round(ms),
      type: blob.type,
      MB: +(bytes.length / 1e6).toFixed(2),
      events: ev.length,
      last: ev[ev.length - 1],
      data: btoa(s),
      size: [g.canvas.width, g.canvas.height]
    }
  },
  {
    secs: +(opt.secs || 34),
    at: +(opt.at || 0),
    cam: opt.cam || 'director',
    shape: opt.shape || 'square',
    fps: +(opt.fps || 30),
    seconds: +(opt.seconds || 8),
    speed: +(opt.speed || 1)
  }
)
const f = `shots/flip/clip_${map}_${opt.shape || 'square'}_${E}.${/quick/.test(r.type) ? 'mov' : /mp4/.test(r.type) ? 'mp4' : 'webm'}`
fs.mkdirSync('shots/flip', { recursive: true })
fs.writeFileSync(f, Buffer.from(r.data, 'base64'))
delete r.data
console.log(JSON.stringify(r))
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 4000))])
console.log(
  execFileSync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'stream=codec_name,profile,width,height,r_frame_rate,nb_frames,duration,sample_rate,channels,color_space,color_range:format=duration,bit_rate,format_name',
    '-of',
    'compact',
    f
  ])
    .toString()
    .trim()
)
const bad = (() => {
  try {
    return execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 'null', '-'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString()
  } catch (e) {
    return String(e.stderr || e)
  }
})()
console.log(bad ? 'FFMPEG SAYS ' + bad.slice(0, 600) : 'decodes from end to end without a complaint')
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  '-i',
  f,
  '-vf',
  'fps=1.5,scale=400:-1,tile=4x3',
  '-frames:v',
  '1',
  '-q:v',
  '3',
  f.replace(/\.\w+$/, '_sheet.jpg')
])
console.log(f, f.replace(/\.\w+$/, '_sheet.jpg'))
process.exit(0)
