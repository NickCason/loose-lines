/**
 * What takes longest before a sheet can be shown is not drawing it but its shaders: the graphics driver has to translate some forty of them first. (tools/compile.mjs says how long each takes.)
 * They belong to the style of a sheet and to the car, not to what stands on the sheet. Two things follow from that.
 */
import * as THREE from 'three'
import { Page } from './page.js'
import { asWritten, WINDOWS } from './quick.js'
import { grain } from './textures.js'

/** What every sheet is drawn with. */
export const kit = (page) => [
  ...Object.values(page).filter((m) => m?.isMaterial),
  ...[page.shScene, page.stScene].flatMap((s) => s.children.map((o) => o.material))
]
/** Something with each of these materials on it, for handing them to the driver before anything is drawn with them. */
export function stage(materials) {
  const scene = new THREE.Scene(),
    shape = new THREE.BufferGeometry()
  for (const m of materials) scene.add(new THREE.Mesh(shape, m))
  return scene
}
/** Can this driver translate on the side, while the browser goes on moving things? */
const aside = (gl) => !!gl.extensions?.has('KHR_parallel_shader_compile')
const N = 33, // corners of one piece of land
  eye = new THREE.PerspectiveCamera(),
  breath = (ms) => new Promise((ok) => setTimeout(ok, ms)),
  LANE = [
    [4, 4],
    [28, 4],
    [28, 28],
    [4, 28]
  ],
  /** Land without anything on it but a lane that goes round in a ring. */
  nothing = () => ({
    road: { points: LANE, closed: true },
    x0: 0,
    z0: 0,
    nx: 1,
    nz: 1,
    hw: N,
    hh: N,
    h: new Float32Array(N * N),
    surf: new Uint8Array(N * N),
    edge: new Float32Array(N * N),
    rows: 1,
    tex: new Float32Array(256 * 6 * 4),
    chunks: [],
    names: [''],
    movers: [],
    shadow: new Float32Array(9),
    plates: new Uint8Array(4)
  })
/**
 * A dress rehearsal on an empty stage: while the worker is still building the sheet, an empty page in the same style hands its shaders to the driver. When the real one asks for them, they are there.
 * map: as loadMap() gives it. props(page): what else will be on the stage, if anything: { materials, dispose() }. Returns a function that ends the rehearsal: call it when the real sheet has been drawn once.
 */
export function rehearse(gl, map, quality, props) {
  if (!gl.compile) return () => {}
  const page = new Page(gl, nothing(), map.theme, { quality, draft: true }),
    more = props?.(page),
    all = [...kit(page), ...(more?.materials || [])]
  let over = false
  if (aside(gl)) gl.compile(stage(all), eye)
  else inTurn(gl, all, () => over)
  setTimeout(grain) // now that the driver has something to do
  return () => {
    over = true
    more?.dispose()
    page.dispose()
  }
}
/** The car is the same on every sheet, and its shaders are the heaviest. Somebody has to hold on to them while one sheet goes and the next one comes, or the driver starts from scratch. scene: the car. Returns a function that lets go. */
export function hold(gl, scene) {
  if (!gl.compile || !scene) return () => {}
  const own = new Set()
  scene.traverse(({ material }) => material?.isRawShaderMaterial && own.add(material))
  const copies = [...own].map(
    ({ glslVersion, vertexShader, fragmentShader, defines }) =>
      new THREE.RawShaderMaterial({ glslVersion, vertexShader, fragmentShader, defines: { ...defines } })
  )
  gl.compile(stage(copies), eye)
  return () => copies.forEach((m) => m.dispose())
}
/** What the driver has been handed since somebody began to wait, and how much of that is done: whoever waits wants to see that it gets on (src/ui/underway.js). */
export const work = {
  asked: new Set(),
  done: new Set(),
  /** Can this driver be asked how far it is while it is at it? */
  side: false,
  /** So many had to be handed over again as they are written (quick.js). */
  again: 0,
  /** So many a sheet needs as a rule. The real number is known only when the last of them has been asked for. */
  usual: WINDOWS ? 18 : 26,
  begin() {
    this.asked.clear()
    this.done.clear()
  },
  /** One of them is done. (Whatever was asked for before somebody began to wait does not count.) */
  is(done) {
    if (this.asked.has(done)) this.done.add(done)
  },
  /** [so many are done, so many have been asked for] */
  get far() {
    if (this.side) for (const program of this.asked) if (!program.program || program.isReady()) this.done.add(program)
    return [this.done.size, this.asked.size]
  }
}
/** What has been handed to the driver before this moment is finished when this comes back. (Some drivers say they are done as soon as they are asked; a fence behind the work does not lie.) */
async function finished(c, fence) {
  while (!c.isContextLost() && c.getSyncParameter(fence, c.SYNC_STATUS) !== c.SIGNALED) await breath(4)
  c.deleteSync(fence)
}
const fenced = (c) => {
  const fence = c.fenceSync(c.SYNC_GPU_COMMANDS_COMPLETE, 0)
  c.flush()
  return fence
}
let queue = Promise.resolve()
/** What the driver is at in the meantime: { the text of the program, the fence behind it }. */
const flying = []
/**
 * Firefox translates on the same thread that puts the page on the screen: handed everything at once, it stood still for two seconds and a half, whatever was moving there. So a long program is handed over when nothing else is waiting, and a short one behind it, so that there is always something to do;
 * and between them a picture comes through. over(): nobody needs them any more. Comes back when the driver has all of them.
 */
function inTurn(gl, materials, over = () => false) {
  const c = gl.getContext(),
    texts = new Map()
  for (const m of materials) if (m.isShaderMaterial) texts.set(m.vertexShader + m.fragmentShader + JSON.stringify(m.defines), m)
  const long = [...texts].sort(([a], [b]) => b.length - a.length),
    short = long.splice(Math.ceil(long.length / 2)).reverse()
  for (const [text, m] of long.flatMap((one, i) => (short[i] ? [one, short[i]] : [one]))) {
    work.asked.add(text)
    const behind = short.some(([t]) => t === text) ? 1 : 0, // so many may be before it
      next = async () => {
        while (flying.length > behind && !globalThis.document?.hidden) {
          // (where nobody is looking, nobody has to wait for a picture)
          const { text, fence } = flying.shift()
          await finished(c, fence)
          work.is(text)
        }
        const had = gl.info.programs.length
        if (!over()) gl.compile(stage([m]), eye)
        if (gl.info.programs.length > had) flying.push({ text, fence: fenced(c) })
        else work.is(text) // it was there already
      }
    queue = queue.then(next).catch(() => {}) // (one that goes wrong must not hold up the others; whoever draws with it hears about it)
  }
  return queue
}
/** Have these materials translated, and come back when the driver has really finished with them. The browser goes on moving things in the meantime. */
export async function translated(gl, materials) {
  if (!gl.compileAsync) return
  work.side = aside(gl)
  if (!work.side) await inTurn(gl, materials)
  const ready = gl.compileAsync(stage(materials), eye),
    programs = new Set(Array.from(materials, (m) => gl.properties.get(m).currentProgram).filter(Boolean))
  if (work.side) for (const program of programs) work.asked.add(program)
  await ready
  const c = gl.getContext()
  await finished(c, fenced(c))
  for (const { text } of flying) work.is(text)
  // three.js asks about every shader when it is used for the first time, and an answer may take a moment too: not all in one go
  let t = performance.now()
  for (const program of programs) {
    if (!program.program) continue // whoever it was for has driven on, and it has been thrown away
    // (now and then a driver fumbles a program when it has many in hand, and gets it right when it is asked again)
    const good = () => c.getProgramParameter(program.program, c.LINK_STATUS) || c.isContextLost()
    if (!good()) c.linkProgram(program.program)
    if (!good() && asWritten(c, program.program)) {
      work.again++
      console.warn(
        'a shader was not understood when put differently:',
        good() ? 'as it is written it is' : c.getProgramInfoLog(program.program)
      )
    }
    program.getUniforms()
    work.is(program)
    if (performance.now() - t < 12) continue
    await breath(0)
    t = performance.now()
  }
}
