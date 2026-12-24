// node tools/reel.mjs <map> [--shape tall --secs 170 --mode race --who hooligan|bot --mood night --look 1 (only pictures, no film; then --shape tall,wide does both) --per 5 (pictures for each shot) --only 3,4 (these shots) --seen 7 (shot 7 through every camera that would do) --still 0.5,12 (these seconds, large) --size 0.5 (of the pictures, or of the film) --fps 30 --music 1 (hand the music in as wav: Chromium here cannot read m4a) --engine chromium --name x --port 5310]
// Drives a race fast-forward, makes "the good bits" of it and writes them to shots/reel/, with every shot as a strip of frames beside its time and its camera. Checks the film with ffprobe.
import * as pw from 'playwright'
import fs from 'fs'
import { execFileSync } from 'child_process'
const A = process.argv.slice(2),
  opt = {}
let map = 'porto'
for (let i = 0; i < A.length; i++) A[i].startsWith('--') ? (opt[A[i].slice(2)] = A[++i]) : (map = A[i])
const PORT = process.env.PORT || opt.port || 5310,
  E = opt.engine || 'chromium',
  cr = E === 'chromium',
  shape = opt.shape || 'tall',
  mode = opt.mode || 'race',
  name = opt.name || `${map}_${shape}`,
  out = 'shots/reel/' + name,
  T0 = Date.now()
fs.mkdirSync('shots/reel', { recursive: true })
setTimeout(
  () => {
    console.log('WATCHDOG')
    process.exit(3)
  },
  +(process.env.LIMIT_MS || 172000)
).unref()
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
  p = await b.newPage({ viewport: { width: +(opt.w || 960), height: +(opt.h || 540) } })
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 900)))
p.on('console', (m) => {
  if (/error|warn/.test(m.type()) && !/404|GPU stall|favicon|JavaScript Warning/.test(m.text())) console.log(m.text().slice(0, 500))
})
await p.goto(
  `http://127.0.0.1:${PORT}/?map=${map}&mode=${mode}&bot&skip&fixed${opt.mood ? '&mood=' + opt.mood : ''}${opt.query ? '&' + opt.query : ''}${opt.look ? '&mute' : ''}`,
  {
    waitUntil: 'load',
    timeout: 90000
  }
)
await p.waitForFunction('window.game?.session?.phase === "race"', null, { timeout: 90000, polling: 100 })
if (!opt.look) {
  await p.mouse.click(480, 300)
  await p.waitForTimeout(2500)
}
if (opt.music) {
  const J = JSON.parse(fs.readFileSync('public/audio/music.json'))[map],
    wavs = J.stems.map((f) =>
      execFileSync('ffmpeg', ['-v', 'error', '-i', 'public/audio/' + f, '-ar', '32000', '-f', 'wav', '-'], { maxBuffer: 1e9 }).toString(
        'base64'
      )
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
}
// ---- drive
console.log(
  await p.evaluate(
    async ({ secs, who, tools }) => {
      const g = game,
        { hooligan } = await import('/test/headless.mjs'),
        old = g.session,
        S = g.session,
        T = S.tape
      void old
      g.paused = true
      document.getElementById('ui').style.display = 'none'
      const drive = who === 'bot' ? (dt) => ({ ...S.bots[0].step(dt), boost: S.score.ink > 0.4 }) : hooligan(S),
        plan = tools ? [ [14, 'pencil'], [31, 'plane'], [52, 'ink'], [70, 'eraser'], [88, 'pencil'], [101, 'ruler'], [120, 'tape'] ] : [], // prettier-ignore
        t0 = performance.now()
      let n = 0
      while (S.time - T.t0 < secs && !(S.done && S.phaseT > 3.5) && performance.now() - t0 < 100000) {
        for (let i = 0; i < 8; i++) {
          const t = S.time - T.t0
          if (plan.length && t > plan[0][0] && S.phase === 'race') {
            if (S.tools.held !== plan[0][1]) S.tools.give(S.car, plan[0][1])
            if (S.tools.use(S.car)) plan.shift()
          }
          S.frame(1 / 60, drive(1 / 60), g.aspect)
        }
        if (++n % 6 === 0) await new Promise((r) => setTimeout(r, 0))
      }
      return `drove ${(S.time - T.t0).toFixed(0)} s in ${((performance.now() - t0) / 1000).toFixed(1)}, done ${S.done}, place ${S.place}`
    },
    { secs: +(opt.secs || 170), who: opt.who || 'hooligan', tools: opt.tools !== '0' }
  )
)
if (opt.look) {
  // ---- only pictures: look at them as strips, one shot to a row
  for (const sh of shape.split(',')) {
    const dir = 'shots/reel/' + (opt.name || `${map}_${sh}`)
    fs.rmSync(dir, { recursive: true, force: true })
    fs.mkdirSync(dir, { recursive: true })
    const n = { i: 0 }
    await p.exposeFunction('keep_' + sh, (name, data) => {
      fs.writeFileSync(`${dir}/${name}.jpg`, Buffer.from(data.split(',')[1], 'base64'))
      n.i++
    })
    const r = await p.evaluate(
      async ({ shape, per, only, still, size, seen }) => {
        const g = game,
          S = g.session,
          { Flip } = await import('/src/race/replay.js'),
          { Maker } = await import('/src/race/reel.js'),
          { tell } = await import('/src/race/film/story.js'),
          { stage } = await import('/src/race/film/studio.js'),
          { fonts } = await import('/src/race/film/titles.js'),
          J = await (await fetch('/audio/music.json')).json(),
          { pieceFor } = await import('/src/audio/index.js'),
          keep = (name, q = 0.86) => window['keep_' + shape](name, T.canvas.toDataURL('image/jpeg', q))
        g.filming = { off: false }
        const F = (S.flip = new Flip(S)),
          t0 = performance.now()
        F.playing = false
        F.direct.work()
        const t1 = performance.now(),
          [W, H] = { tall: [1080, 1920], square: [1080, 1080], wide: [1920, 1080] }[shape].map((v) => Math.round(v * size)),
          R = tell(F, J[pieceFor(S.map.music || S.map.id, J)], W / H),
          t2 = performance.now()
        await fonts()
        const M = new Maker(g, F, R, W, H),
          T = (M.T = stage(g, W, H)),
          text = []
        let ms = 0,
          q = 0
        const take = async (f, s, name) => {
          const a = performance.now()
          M.picture(f, s, Math.round((f - s.H) * 30), 30)
          ms += performance.now() - a
          q++
          await keep(name)
        }
        if (seen) {
          // shot `seen`, through every camera that would do
          const s = R.shots[seen.shot],
            { choices } = await import('/src/race/film/story.js')
          for (const [i, c] of choices(R.cameras, s, new Map(), '').entries()) {
            text.push(`${i} ${c.name} ${c.s.toFixed(2)}`)
            for (let k = 0; k < per; k++)
              await take(
                s.a + ((s.b - s.a) * (k + 0.05)) / (per - 0.8),
                { ...s, put: c.put, name: c.name },
                `${String(i).padStart(2, '0')}_${k}`
              )
          }
        } else
          for (const [i, s] of R.shots.entries()) {
            if (only && !only.includes(i)) continue
            const h = Math.min(Math.max(s.H, s.a), s.b - 0.05),
              at = Array.from({ length: per }, (_, i) => s.a + ((s.b - s.a) * (i + 0.02)) / (per - 1 + 0.1))
            // one of them is the blow itself
            if (s.H > s.a + 0.05 && s.H < s.b) at[at.reduce((b, f, i) => (Math.abs(f - h) < Math.abs(at[b] - h) ? i : b), 0)] = h + 0.034
            text.push(
              `${i} ${s.a.toFixed(2)}-${s.b.toFixed(2)} ${s.kind} ${s.name} ${s.when(s.a).toFixed(1)}..${s.when(s.b).toFixed(1)}${s.m ? ' ' + s.m.what + ' ' + s.m.text + (s.m.name ? ' ' + s.m.name : '') : ''}`
            )
            for (const [k, f] of at.entries()) await take(f, s, `${String(i).padStart(2, '0')}_${k}`)
          }
        for (const f of still) {
          M.picture(f)
          await keep('still_' + f.toFixed(2), 0.92)
        }
        M.close()
        T.close()
        F.close()
        S.flip = null
        g.filming = null
        g.resize()
        return {
          text,
          secs: R.secs,
          scout: Math.round(t1 - t0),
          tell: Math.round(t2 - t1),
          ms: +(ms / q).toFixed(1),
          marks: F.marks.map((m) => `${m.t.toFixed(1)} ${m.what} ${m.text}`)
        }
      },
      {
        shape: sh,
        per: +(opt.per || 5),
        size: +(opt.size || 0.5),
        still: (opt.still || '').split(',').filter(Boolean).map(Number),
        only: opt.only ? opt.only.split(',').map(Number) : null,
        seen: opt.seen ? { shot: +opt.seen } : null
      }
    )
    console.log(r.text.join('\n'))
    if (opt.marks) console.log('moments:', r.marks.join(' | '))
    const rows = Math.ceil((r.text.length * +(opt.per || 5)) / (+(opt.per || 5) * (sh === 'wide' ? 1 : 2)))
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-pattern_type', 'glob', '-framerate', '1', '-i', `${dir}/[0-9]*.jpg`, '-vf', `scale=${sh === 'wide' ? 380 : sh === 'square' ? 230 : 196}:-2,tile=${+(opt.per || 5) * (sh === 'wide' ? 1 : 2)}x${rows}:padding=4:color=white`, '-frames:v', '1', '-q:v', '3', dir + '.jpg']) // prettier-ignore
    console.log(
      `${r.secs.toFixed(2)} s of film; places chosen in ${r.scout} ms, told in ${r.tell} ms, ${r.ms} ms a picture, ${n.i} pictures. ${dir}.jpg, ${((Date.now() - T0) / 1000).toFixed(0)} s`
    )
  }
} else {
  const r = await p.evaluate(
    async ({ shape, fps, size }) => {
      const g = game,
        S = g.session,
        ev = [],
        E = S.emit,
        { SIZE } = await import('/src/race/clip.js')
      SIZE[shape] = SIZE[shape].map((v) => Math.round((v * size) / 2) * 2)
      let told = -1
      S.emit = (e, d) => {
        if (e === 'reel') {
          ev.push([performance.now(), d])
          const q = Math.floor((d.k || 0) * 8)
          if (q !== told || d.error)
            console.warn('at', ((performance.now() - t0) / 1000).toFixed(1), 's:', d.error || d.what || 'done', (d.k || 0).toFixed(2))
          told = q
        }
        E(e, d)
      }
      const t0 = performance.now(),
        blob = await g.reel({ shape, fps }),
        ms = performance.now() - t0
      S.emit = E
      if (!blob) return { none: true, ev }
      const u = new Uint8Array(await blob.arrayBuffer())
      let s = ''
      for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000))
      return {
        data: btoa(s),
        type: blob.type,
        ms: Math.round(ms),
        last: ev[ev.length - 1][1],
        steps: ['choosing', 'sound', 'drawing'].map((w) => w + ' ' + Math.round((ev.find((q) => q[1].what === w)?.[0] ?? 0) - t0)),
        after: [!!S.flip, !!g.filming, g.canvas.width, g.canvas.height]
      }
    },
    { shape, fps: +(opt.fps || 30), size: +(opt.size || 1) }
  )
  if (r.none) console.log('no film', JSON.stringify(r.ev))
  else {
    const f = `${out}.${/quicktime/.test(r.type) ? 'mov' : /mp4/.test(r.type) ? 'mp4' : 'webm'}`
    fs.writeFileSync(f, Buffer.from(r.data, 'base64'))
    console.log(
      `${(r.ms / 1000).toFixed(1)} s to make (${r.steps.join(', ')} ms), ${(fs.statSync(f).size / 1e6).toFixed(1)} MB`,
      JSON.stringify(r.last),
      JSON.stringify(r.after)
    )
    console.log(
      execFileSync('ffprobe', [
        '-v',
        'error',
        '-show_entries',
        'stream=codec_name,width,height,duration,nb_frames,sample_rate',
        '-of',
        'compact',
        f
      ])
        .toString()
        .trim()
    )
    const bad = execFileSync('ffmpeg', ['-v', 'warning', '-i', f, '-f', 'null', '-'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString()
    console.log(bad ? bad.slice(0, 400) : 'decodes from end to end without a complaint', f)
  }
}
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 4000))])
process.exit(0)
