// node tools/sheets.mjs porto sumi works [--spot hero] [--only deep]     the pictures of the list and the museum: public/sheets/<id>.webp painted, <id>-ink.webp not,
// and <id>-deep.webp: on its left half how far away everything in the picture is, on its right half where there is water (src/ink/picture.js looks into the picture with it). Run again when a map changes.
// node tools/sheets.mjs porto:night sumi:snow     the same place in another sky: public/sheets/<id>-<mood>.webp. After a colon also so many seconds into the drive: works:storm:75
import { chromium } from 'playwright'
import fs from 'fs'
import { execFileSync } from 'child_process'
const A = process.argv.slice(2),
  k = A.indexOf('--spot'),
  spot = k < 0 ? 'hero' : A.splice(k, 2)[1],
  only = A.includes('--only') && A.splice(A.indexOf('--only'), 2)[1] === 'deep',
  ids = A.length ? A : ['porto', 'sumi'],
  W = 1200,
  H = 840,
  PORT = process.env.PORT || 5310,
  tmp = 'shots/ui'
setTimeout(() => process.exit(3), 165000).unref()
fs.mkdirSync('public/sheets', { recursive: true })
fs.mkdirSync(tmp, { recursive: true })
const b = await chromium.launch({
    channel: 'chromium',
    env: {
      ...process.env,
      ...(process.env.INTEL ? {} : { __EGL_VENDOR_LIBRARY_FILENAMES: '/usr/share/glvnd/egl_vendor.d/10_nvidia.json' })
    },
    args: ['--headless=new', '--use-angle=gl-egl', '--enable-gpu', '--ignore-gpu-blocklist', '--no-sandbox', '--mute-audio']
  }),
  p = await b.newPage({ viewport: { width: W, height: H } })
p.on('pageerror', (e) => console.log('PAGEERROR', String(e.stack || e).slice(0, 400)))
/** In the page: draw the sheet once more with its depth instead of its colours, and look up what lies there. Black is close, white is the sky. */
const deep = () => {
  const { page, cam, data, time } = window.dev,
    m = page.matPage,
    was = m.fragmentShader,
    gl = page.gl.getContext(),
    W = gl.drawingBufferWidth,
    H = gl.drawingBufferHeight,
    px = new Uint8Array(W * H * 4),
    w = 190,
    h = 133,
    c = document.createElement('canvas')
  m.fragmentShader = `
precision highp float;
in vec2 v;
out vec4 o;
uniform sampler2D uDepth;
void main() {
  float d = texture(uDepth, v).r;
  o = d > .99999 ? vec4(1.) : vec4(fract(d * vec3(1., 255., 65025.)) - fract(d * vec3(255., 65025., 65025.)) * vec3(1. / 255., 1. / 255., 0.), 1.);
}
`
  m.needsUpdate = true
  page.draw(cam, time, 0)
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px)
  m.fragmentShader = was
  m.needsUpdate = true
  c.width = w * 2
  c.height = h
  const x = c.getContext('2d'),
    img = x.createImageData(w * 2, h),
    V = cam.position.clone(),
    all = [],
    put = (i, j, k) => {
      const q = (j * w * 2 + i) * 4
      img.data[q] = img.data[q + 1] = img.data[q + 2] = Math.round(k * 255)
      img.data[q + 3] = 255
    }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const q = (Math.floor(((h - 1 - j + 0.5) / h) * H) * W + Math.floor(((i + 0.5) / w) * W)) * 4,
        d = px[q] / 255 + px[q + 1] / 65025 + px[q + 2] / 16581375,
        far = d > 1
      V.set(((i + 0.5) / w) * 2 - 1, 1 - ((j + 0.5) / h) * 2, d * 2 - 1).unproject(cam)
      const a = Math.round((V.x - data.x0) / 2),
        b = Math.round((V.z - data.z0) / 2),
        k = b * data.hw + a,
        wet = !far && a >= 0 && b >= 0 && a < data.hw && b < data.hh && data.surf[k] === 5 && Math.abs(V.y - data.h[k]) < 0.8
      all.push(far ? 1e9 : V.distanceTo(cam.position))
      put(w + i, j, wet ? 1 : 0)
    }
  const near = [...all].sort((a, b) => a - b)[Math.floor(all.length * 0.02)]
  all.forEach((d, q) => put(q % w, Math.floor(q / w), d > 1e8 ? 1 : Math.min(0.94, Math.max(0, 1 - near / d))))
  x.putImageData(img, 0, 0)
  return c.toDataURL('image/webp', 0.8)
}
/** The museum is photographed from the inside, as it is in its first moment (src/maps/gallery/door.js lays this picture over it until it is there): the car has not come yet, nor have the labels. */
async function museum() {
  await p.goto(`http://127.0.0.1:${PORT}/?map=gallery&mode=hub&mute&fixed&q=2`, { waitUntil: 'load', timeout: 60000 })
  await p.waitForFunction('window.game?.session?.settled', null, { timeout: 90000, polling: 200 })
  await p.evaluate(async () => {
    Object.getPrototypeOf(window.game.session).letter = () => {}
    const S = await window.game.open('gallery', 'hub', { quiet: true }),
      { from, to, fov } = S.data.spots.hero
    window.game.paused = true
    document.getElementById('ui').style.display = 'none'
    S.hero.pose = S.hero.render = () => {}
    S.hero.show(false)
    S.cam.position.set(...from)
    S.cam.lookAt(...to)
    Object.assign(S.cam, { fov, aspect: innerWidth / innerHeight })
    S.cam.updateProjectionMatrix()
    S.cam.updateMatrixWorld()
    S.drawing.p.x = -26 // the hand is elsewhere, and has left no line
    S.marks.rewind(0)
    S.pictures.frame(0, S.cam)
    S.draw(0)
  })
  const f = `${tmp}/sheet_gallery.png`
  await p.screenshot({ path: f })
  press(f, 'gallery', 72, 960)
}
/** A picture from the browser, as small as it may be. */
function press(png, name, quality, wide) {
  const o = `public/sheets/${name}.webp`
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    png,
    '-vf',
    `scale=${wide}:-1:flags=lanczos`,
    '-c:v',
    'libwebp',
    '-quality',
    String(quality),
    '-compression_level',
    '6',
    o
  ])
  fs.unlinkSync(png)
  console.log(o, (fs.statSync(o).size / 1000).toFixed(0) + ' kB')
}
/** The weather lives in the session, so this one is photographed in the game: painted from edge to edge, as behind a title, and nobody on the road. */
async function inSky(id, mood, secs) {
  await p.goto(`http://127.0.0.1:${PORT}/?map=${id}&mode=show&mood=${mood}&mute&fixed&q=2`, { waitUntil: 'load', timeout: 60000 })
  await p.waitForFunction(`window.game?.session?.map.mood?.id === '${mood}' && game.session.hero.ready`, null, {
    timeout: 90000,
    polling: 200
  })
  await p.evaluate(
    async ([spot, secs]) => {
      const g = window.game,
        S = g.session,
        { from, to, fov } = S.data.spots[spot]
      document.getElementById('ui').style.display = 'none'
      g.tick = () => {}
      for (let i = 0; S.time < 100 + secs && i < secs * 60; i++) {
        S.frame(1 / 30, {}, g.aspect)
        if (i % 20 === 0) {
          S.draw(1 / 30)
          await new Promise((ok) => setTimeout(ok, 0))
        }
      }
      S.hero.render = () => {}
      S.puffs.mesh.visible = false
      const look = () => {
        S.cam.position.set(...from)
        S.cam.lookAt(...to)
        Object.assign(S.cam, { fov, aspect: innerWidth / innerHeight })
        S.cam.updateProjectionMatrix()
        S.cam.updateMatrixWorld()
      }
      S.page.u.uReveal.value.z = 1e6
      look()
      S.draw(0)
      look()
      S.draw(0)
    },
    [spot, secs]
  )
  const f = `${tmp}/sheet_${id}_${mood}.png`
  await p.screenshot({ path: f })
  press(f, `${id}-${mood}`, 72, 760)
}
for (const what of ids) {
  const [id, mood, secs] = what.split(':')
  if (mood) {
    await inSky(id, mood, +(secs || 12))
    continue
  }
  if (id === 'gallery') {
    await museum()
    continue
  }
  for (const wash of only ? [0] : [1, 0]) {
    await p.goto(`http://127.0.0.1:${PORT}/dev.html?map=${id}&dpr=1&wash=${wash}&q=2`, { waitUntil: 'load', timeout: 60000 })
    await p.waitForFunction('window.dev && window.dev.frames > 4', null, { timeout: 60000, polling: 200 })
    await p.evaluate(`dev.view({ spot: '${spot}' })`)
    await p.waitForTimeout(700)
    if (only) continue
    const f = `${tmp}/sheet_${id}_${wash}.png`
    await p.screenshot({ path: f })
    press(f, id + (wash ? '' : '-ink'), wash ? 74 : 66, 760)
  }
  const o = `public/sheets/${id}-deep.webp`
  fs.writeFileSync(o, Buffer.from((await p.evaluate(deep)).split(',')[1], 'base64'))
  console.log(o, (fs.statSync(o).size / 1000).toFixed(0) + ' kB')
}
await Promise.race([b.close(), new Promise((r) => setTimeout(r, 3000))])
process.exit(0)
