// Snow. White gouache comes down, and the snow is an eraser: where it settles the drawing is gone and the paper is clean; only undersides and dark lines are left. Whoever drives through it draws the world back: in the tracks the road shows its lines and colours again.
//
// Where anybody has been is written down (Tracks), with the time, so UNDO and the flip-book know it too, and new snow can cover old tracks.
import * as THREE from 'three'
import { clamp } from '../core/math.js'
import { ROLE } from '../ink/cast.js'
import { drop, loose, many } from './loose.js'

/** What only snow asks of a mood: mood.drift. How deep it lies on roofs and walls (metres), and what colour its shadows have. */
export const DRIFT = { cap: 0.2, shade: 0xa9b7dc }
export const uniforms = (d, V3, V4) => ({
  uSnow: { value: new V4(0, d.cap, 1, 0) }, // how much lies, how deep it lies on top of things, length of the road, seconds since GO
  uSnowC: { value: V3(d.shade) },
  uTrackR: { value: null },
  uTrackG: { value: null }
})
/** Seconds that fit into the time written into a track. */
const SPAN = 600,
  /** Metres to either side of the road's middle that its picture of the tracks covers. */
  WIDE = 13

const head = /* glsl */ `
uniform vec4 uSnow;
uniform vec3 uSnowC;
uniform sampler2D uTrackR, uTrackG;
/** How much of the snow is gone where somebody drove: t is what a track says (when, how much). New snow covers it again, slowly, and never quite. */ float swept(vec2 t) {
  float age = uSnow.w - t.x / max(t.y, .004) * ${SPAN.toFixed(1)};
  return t.y * (1. - .62 * smoothstep(20., 100., age));
}
`
const vertex = /* glsl */ `
out vec2 vCap; // metres below the top of the thing, and is that top under the open sky? (The town only.)
`
const hatch =
  ROLE +
  /* glsl */ `
in vec2 vCap;
`
const fillVertexEnd = /* glsl */ `
  vCap = id > 0 && (o0.w < .5 || abs(o0.w - 2.) < .5) ? vec2(o0.z + ob(id, 1).y - position.y, ob(id, 5).w) : vec2(9., 0.);
`
/** On paper that lies flat it covers everything; over the top edge of a wall it hangs down a little, and somebody has drawn round it. */
const fillEnd = /* glsl */ `
if (uSnow.x > .01 && (uRole != TOWN || n.y > .04 || vCap.y > .5 && vCap.x < 1.)) { // most walls have nothing to do with it
  vec4 s1 = texture(uNoise, uv * .37), s2 = texture(uNoise, uv * .09 + vM.z);
  float up = n.y - .42 + (s1.r - .5) * .4, w1 = fwidth(up) + 1e-4;
  if (uRole == TOWN) {
    float hang = uSnow.y * uSnow.x * (.35 + 1.5 * s2.a) * (.7 + .6 * s1.a) - vCap.x, w2 = fwidth(hang) + 1e-4;
    up = n.y - .46 + (s1.r - .5) * .34;
    w1 = fwidth(up) + 1e-4;
    if (abs(n.y) < .5) {
      up = vCap.y > .5 ? hang : -1.;
      w1 = w2;
    }
    up -= (1. - uSnow.x) * .5;
    w1 = min(w1, .25); // (next to a wall that was left out the card does not know how fast anything changes)
  }
  float lies = smoothstep(-w1, w1, up) * step(-.5, n.y), rim = smoothstep(1.7 * uPx, .4, abs(up) / w1) * step(-.4, n.y) * smoothstep(.12, .30, s1.g + .1) * (1. - vM.w);
  vec3 white = mix(vec3(1.), uSnowC, .34 * smoothstep(.62, .30, s2.r) * (1. - max(n.y, 0.) * .4) + .10 * vM.w);
  o.rgb = mix(o.rgb, mix(white, uHaze, vM.w * .7), lies);
  o.a = max(o.a * (1. - lies), rim * .62);
}
`
/** Pen strokes that only say what a thing is made of are the first to go under. */
const linePress = /* glsl */ `
  if (rank == 3 && id > 0) fade = max(fade, uSnow.x * smoothstep(.2, .5, r.w + uSnow.x - .5));
`
/** tracks: where to look for them. In scope: uv, metres in the world; along: metres in the direction of the road, for the streaks a wheel leaves. */
const cover = (tracks, along) => /* glsl */ `
if (uSnow.x > .01) {
  // it does not lie evenly: above 0 it covers, with a ragged edge like that of a dry brush
  vec4 s1 = texture(uNoise, uv * .041), s2 = texture(uNoise, uv * .25);
  float bare = swept(${tracks}), lie = uSnow.x * 1.62 - s1.r * .42 - s2.a * .20 - bare * 1.5, wl = fwidth(lie) + 1e-4, lies = smoothstep(0., .06 + wl, lie);
  float edge = smoothstep(1.6 * uPx, .35, abs(lie - .03) / wl) * smoothstep(.10, .30, s2.g) * smoothstep(.10, .02, wl);
  // it is not flat either: a few cool strokes in the hollows, and along whatever was pushed aside
  float hollow = smoothstep(.40, .22, s1.r) * .5 + smoothstep(.42, .10, lie) * smoothstep(0., .06, lie) * .75;
  vec3 white = hollow > .01 ? mix(vec3(1.), uSnowC, clamp(hollow * (.45 + .5 * ruled(uv, .9, 7., 1.6, .75, .2)), 0., 1.) * .62) : vec3(1.);
  // where the wheels went it is wet and dark, streaked the way they rolled
  float wheel = clamp(bare * 1.3, 0., 1.), streak = wheel > .01 ? texture(uNoise, ${along}).b : 0.;
  o.rgb = mix(o.rgb, o.rgb * mix(vec3(1.), uSnowC * .82, .55), wheel * uSnow.x);
#if MEDIUM != 2
  o.a = max(o.a, wheel * uSnow.x * smoothstep(.30, .85, streak) * .34);
#endif
  o.rgb = mix(o.rgb, white, lies * SOLID);
  o.a = max(o.a * (1. - lies * SOLID), edge * .5 * SOLID);
}
`
const roadEnd = cover(`texture(uTrackR, vec2(s / uSnow.z, d * ${(0.5 / WIDE).toFixed(5)} + .5)).rg`, 'vec2(s * .012, d * .31)').replaceAll(
  'SOLID',
  '(1. - vF)'
)
const groundEnd = cover('texture(uTrackG, (uv - uP0.xy) * uP0.zw).rg', 'uv * .11').replaceAll('SOLID', '(1. - vG.w) * land')
export const snow = { head, vertex, hatch, fillVertexEnd, fillEnd, linePress, roadEnd, groundEnd }

// ---- where everybody has been
const CAP = 24000,
  STEP = 1.1 // metres between two notes
/**
 * Every metre a car has driven, with the time. From this list two pictures are kept up to date: one of the road, as long as the road and as wide, fine enough to tell the left wheels from the right, and a coarse one of the whole map for those who leave the road.
 * A piece of track is only added to them, until the clock runs backwards; then both are drawn again from the list.
 */
export class Tracks {
  constructor(S) {
    this.S = S
    const g = (this.geo = new THREE.InstancedBufferGeometry()),
      data = (n) => new THREE.BufferAttribute(new Float32Array(CAP * 4 * n), n).setUsage(THREE.DynamicDrawUsage),
      ix = new Uint32Array(CAP * 6)
    for (let i = 0; i < CAP; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6)
    this.at = data(4) // x z, s d
    this.how = data(3) // across, when, how wide a sweep
    g.setAttribute('aAt', this.at)
    g.setAttribute('aHow', this.how)
    g.setIndex(new THREE.BufferAttribute(ix, 1))
    g.instanceCount = 1
    this.n = 0
    this.shown = 0
    this.time = -1
    this.last = S.cars.map(() => ({ x: NaN }))
    const { x0, z0, nx, nz } = S.data,
      rt = (w, h, wrap) => {
        const t = new THREE.WebGLRenderTarget(w, h, {
          format: THREE.RGFormat,
          type: THREE.UnsignedByteType,
          depthBuffer: false,
          generateMipmaps: false,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter
        })
        if (wrap) t.texture.wrapS = THREE.RepeatWrapping
        return t
      },
      fine = S.page.q > 0 ? 1 : 0.5,
      U = S.page.u,
      box = new THREE.Vector4(x0, z0, 1 / (nx * 64), 1 / (nz * 64)),
      k = 1024 / Math.max(nx, nz)
    this.road = rt(Math.min(4096, Math.round((S.L * 3.2 * fine) / 4) * 4), 96)
    this.land = rt(Math.round(nx * k * fine), Math.round(nz * k * fine))
    this.road.texture.wrapS = THREE.RepeatWrapping
    U.uTrackR.value = this.road.texture
    U.uTrackG.value = this.land.texture
    U.uSnow.value.z = S.L
    const paint = (vs, uniforms) => {
      const m = new THREE.Mesh(
          g,
          new THREE.RawShaderMaterial({
            glslVersion: THREE.GLSL3,
            uniforms: { ...uniforms },
            depthTest: false,
            depthWrite: false,
            side: THREE.DoubleSide,
            transparent: true,
            blending: THREE.CustomBlending,
            blendEquation: THREE.MaxEquation,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneFactor,
            vertexShader: 'precision highp float; in vec4 aAt; in vec3 aHow; out vec3 v; uniform vec4 uBox; ' + vs,
            fragmentShader: TRACK_FS
          })
        ),
        s = new THREE.Scene()
      m.frustumCulled = false
      s.add(m)
      return s
    }
    this.onRoad = paint(ROAD_VS, { uBox: { value: new THREE.Vector4(S.L, WIDE, 0, 0) } })
    this.onLand = paint(LAND_VS, { uBox: { value: box } })
    this.eye = new THREE.Camera()
  }
  /** Before every physics step: who has moved on? secs: since GO. */
  step(secs) {
    this.S.cars.forEach((c, i) => {
      const l = this.last[i],
        far = Math.hypot(c.x - l.x, c.z - l.z)
      if (far < STEP) return
      const wide = clamp(Math.abs(c.beta) * 1.6) * (c.slide ? 1 : 0),
        now = { x: c.x, z: c.z, yaw: c.speed > 2 ? Math.atan2(c.vx, c.vz) : c.yaw, s: c.s, d: c.d, wide, on: c.grounded }
      if (far < 8 && l.on && now.on) this._add(l, now, secs)
      this.last[i] = now
    })
  }
  _add(a, b, secs) {
    const i = this.n++ % CAP,
      A = this.at.array,
      H = this.how.array,
      L = this.S.L
    let q = i * 16,
      h = i * 12,
      ds = b.s - a.s
    if (ds > L / 2) ds -= L
    if (ds < -L / 2) ds += L
    for (const [p, s] of [
      [a, a.s],
      [b, a.s + ds]
    ])
      for (const side of [-1, 1]) {
        const w = 1.3 + 0.5 * p.wide,
          c = Math.cos(p.yaw) * w * side,
          n = -Math.sin(p.yaw) * w * side
        A[q++] = p.x + c
        A[q++] = p.z + n
        A[q++] = s
        A[q++] = p.d + w * side
        H[h++] = side
        H[h++] = secs / SPAN
        H[h++] = p.wide
      }
    this.at.addUpdateRange(i * 16, 16)
    this.how.addUpdateRange(i * 12, 12)
    this.at.needsUpdate = this.how.needsUpdate = true
  }
  _when(i) {
    return this.how.array[(i % CAP) * 12 + 1] * SPAN
  }
  /** Before the sheet is drawn. */
  frame(gl, secs) {
    let n = this.n
    const first = Math.max(0, n - CAP)
    if (secs < this.time - 0.001) this.shown = -1 // backwards: from the beginning again
    this.time = secs
    while (n > first && this._when(n - 1) > secs + 1e-3) n--
    if (this.shown < 0 || n < this.shown) {
      this._press(gl, first, n, true)
    } else if (n > this.shown) this._press(gl, Math.max(first, this.shown), n, false)
    this.shown = n
  }
  _press(gl, from, to, clean) {
    for (const [rt, scene] of [
      [this.road, this.onRoad],
      [this.land, this.onLand]
    ]) {
      gl.setRenderTarget(rt)
      if (clean) {
        gl.setClearColor(0, 0)
        gl.clear(true, false, false)
      }
      const a = from % CAP,
        k = to - from
      if (k > 0) {
        this.geo.setDrawRange(a * 6, Math.min(k, CAP - a) * 6)
        gl.render(scene, this.eye)
        if (a + k > CAP) {
          this.geo.setDrawRange(0, (a + k - CAP) * 6)
          gl.render(scene, this.eye)
        }
      }
    }
    gl.setRenderTarget(null)
  }
  rewind(secs) {
    while (this.n > 0 && this._when(this.n - 1) > secs) this.n--
    this.last.forEach((l) => (l.x = NaN))
    this.shown = -1
  }
  reset() {
    this.n = 0
    this.shown = -1
    this.time = -1
    this.last = this.S.cars.map(() => ({ x: NaN }))
  }
  dispose() {
    this.geo.dispose()
    for (const s of [this.onRoad, this.onLand]) s.children[0].material.dispose()
    this.road.dispose()
    this.land.dispose()
  }
}
/** As long as the road. Whoever crosses the line where it begins is drawn at both ends. */
const ROAD_VS =
    'void main() { v = aHow; float s = aAt.z / uBox.x; s -= s > .5 ? float(gl_InstanceID) : -float(gl_InstanceID); gl_Position = vec4(s * 2. - 1., aAt.w / uBox.y, 0., 1.); }',
  LAND_VS = 'void main() { v = aHow; gl_Position = vec4((aAt.xy - uBox.xy) * uBox.zw * 2. - 1., 0., 1.); }',
  /** Two wheels, and a wide sweep between them for whoever goes sideways. */
  TRACK_FS =
    'precision highp float; in vec3 v; out vec4 o; void main() { float x = abs(v.x), two = smoothstep(.30, .16, abs(x - .68)), all = smoothstep(1., .80, x); float k = max(two, all * mix(.30, 1., v.z)); if (k < .02) discard; o = vec4(v.y * k, k, 0., 1.); }'

/** The flakes, and the list of tracks. */
export class Snow {
  constructor(S, sky) {
    this.S = S
    this.sky = sky
    this.most = many(S.page, [260, 480, 1100])
    this.tracks = new Tracks(S)
    this.press = this.tracks.onRoad // here, because Session.scenes() looks no deeper, and all shaders are to be translated together
    this.pressLand = this.tracks.onLand
    this.u = { uDrift: { value: new THREE.Vector4() } }
    this.flakes = loose(S, { count: this.most, vs: FLAKE_VS, fs: FLAKE_FS, kind: 'snow', order: 62, uniforms: this.u })
    this.was = { t: NaN, p: new THREE.Vector3() }
    this._tops()
  }
  /** Which things have nothing standing on them? Those wear a cap. (It goes into a number of the table of objects that nobody else uses.) */
  _tops() {
    const { solids, tex, objects } = this.S.data,
      under = new Set()
    for (let i = 1; i < objects; i++) under.add(solids[i * 16 + 10])
    for (let i = 1; i < objects; i++) tex[i * 24 + 23] = under.has(i) ? 0 : 1
    this.S.page.objTex.needsUpdate = true
  }
  step(t) {
    if (this.sky.t0 < Infinity) this.tracks.step(t - this.sky.t0)
  }
  frame(camera, t) {
    const page = this.S.page,
      U = page.u,
      secs = Math.max(0, t - this.sky.t0) || 0,
      falls = this.sky.at('flakes', t),
      dt = t - this.was.t,
      V = this.u.uDrift.value
    U.uSnow.value.x = this.sky.at('snow', t)
    U.uSnow.value.w = Number.isFinite(secs) ? secs : 0
    this.tracks.frame(page.gl, U.uSnow.value.w)
    this.flakes.visible = falls > 0.01
    this.flakes.geometry.instanceCount = Math.ceil(this.most * Math.min(1, falls))
    // a flake is drawn as long as it seems to fly in a fiftieth of a second: that is how driving through snow looks. After a cut the camera has not moved
    const far = camera.position.distanceTo(this.was.p)
    if (Math.abs(dt) > 1e-4 && far < 8) V.set(...camera.position.clone().sub(this.was.p).divideScalar(dt).clampLength(0, 70).toArray(), 0)
    else if (far >= 8) V.set(0, 0, 0, 0)
    if (dt !== 0) {
      this.was.t = t
      this.was.p.copy(camera.position)
    }
  }
  rewind(t) {
    if (this.sky.t0 < Infinity) this.tracks.rewind(t - this.sky.t0)
  }
  reset() {
    this.tracks.reset()
  }
  dispose() {
    this.tracks.dispose()
    drop(this.S, this.flakes)
  }
}
const FLAKE_VS = /* glsl */ `
in vec3 position;
uniform vec4 uDrift; // how the reader moves, metres a second
uniform vec2 uOut;
out vec3 q;
flat out vec3 c;
void main() {
  float i = float(gl_InstanceID), fall = 1.0 + .9 * one(i + .3), heavy = one(i + .6);
  const vec3 BOX = vec3(30., 17., 30.);
  vec3 ahead = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), mid = cameraPosition + ahead * 11.;
  vec3 v = vec3(uGale.x * 1.6, -fall, uGale.y * 1.6), p = vec3(one(i), one(i + .11), one(i + .23)) * BOX + v * uTime;
  p.xz += vec2(sin(uTime * 1.1 + i), cos(uTime * .9 + i * 1.7)) * .5;
  p = mid + (fract((p - mid) / BOX) - .5) * BOX;
  vec4 a = viewMatrix * vec4(p, 1.), b = viewMatrix * vec4(p + (v - uDrift.xyz) * .011, 1.);
  gl_Position = vec4(2., 2., 2., 1.);
  if (a.z > -.6 || b.z > -.6) return;
  vec4 ca = projectionMatrix * a, cb = projectionMatrix * b;
  vec2 sa = ca.xy / ca.w * uOut * .5, sb = cb.xy / cb.w * uOut * .5, d = sb - sa;
  float len = length(d), z = -a.z, r = clamp((.017 + .024 * heavy * heavy) / z * projectionMatrix[1][1] * uOut.y * .5, .8 * uOut.y / 720., 13. * uOut.y / 720.), room = r + 1.5;
  d = len > .5 ? d / len : vec2(1., 0.);
  vec2 n = vec2(-d.y, d.x), at = mix(sa, sb, position.x * .5 + .5) + d * position.x * room + n * position.y * room;
  q = vec3((position.x * .5 + .5) * len + position.x * room, position.y * room, len);
  c = vec3(r, z, one(i + .9));
  gl_Position = vec4(at / uOut * 2., ca.z / ca.w, 1.);
}
`
const FLAKE_FS = /* glsl */ `
in vec3 q;
flat in vec3 c;
out vec4 o;
void main() {
  vec2 s = fract(gl_FragCoord.xy / uOut);
  if (away(texture(uDepth, s).r) < c.y) discard;
  // a dab of white, a little thicker on one side, where it throws a cool shadow on itself
  vec2 p = vec2(max(max(-q.x, q.x - q.z), 0.), q.y);
  float n = texture(uNoise, q.xy * .021 + c.z * 7.).r, r = length(p) + (n - .5) * c.x * .5, a = smoothstep(c.x + .7, c.x - .7, r), low = smoothstep(.1, -.8, (q.y * .8 - q.x * .3) / c.x) * smoothstep(c.x * .35, c.x * .9, r);
  if (a < .02) discard;
  float close = smoothstep(.6, 2.2, c.y);
  vec3 col = mix(vec3(1.), uSnowC * .86, (.70 * low + .10) * (1. - gloom(s) * .85));
#ifdef NIGHT
  col = dusk(col, (uBack * vec4(vec3((s * 2. - 1.) / uCam.zw, -1.) * c.y, 1.)).xyz);
#endif
  o = vec4(col, a * close * mix(1., .72, smoothstep(0., 60., q.z)));
}
`
