// Storm. Gusts lean the hatching and carry off whatever is loose, and lightning turns the page into its own negative for a moment. One jagged stroke stays in the sky and fades; the thunder comes later, the farther away it was.
import * as THREE from 'three'
import { rng, smooth } from '../core/math.js'
import { lag } from './forecast.js'
import { drop, loose, many } from './loose.js'

export const uniforms = (V3, V4) => ({
  uFlash: { value: new V4(0, 0, 0, 0) } // how negative the page is; how brightly every lamp of the place burns, because something was struck; light in the sky
})
const head = /* glsl */ `
uniform vec4 uFlash;
`
/** A gust runs over the page like over a field: the hatching leans away from it and comes back. (gAt: where this is in the world.) */
const drawn = /* glsl */ `
  if (uWet.w > .02) {
    float way = dot(gAt, vec3(uGale.x, .5, uGale.y));
    uv.x += (sin(way * 1.15 - uTime * 7.) * .5 + sin(way * .31 - uTime * 3.) * .8) * .16 * uWet.w;
  }
`
/** On a blueprint the clouds are scribbled on in white, and the paper behind them has been gone over once more. */
const skyEnd = /* glsl */ `
#if MEDIUM == 2
{
  float much = clamp(uWet.z + uWet.w * .4, 0., 1.), turn_ = az * 6.2831853;
  if (much > .01 && el > -.05) {
    vec2 at = vec2(turn_ * .23 + uTime * .0045, el * .62 - uTime * .002);
    float cl = texture(uNoise, at).a * .55 + texture(uNoise, at * 2.7 + .3).r * .45, body = smoothstep(.36, .60, cl + el * .18) * much, v = cl * 9., lw = fwidth(v) + 1e-4;
    col = mix(col, col * .56, body);
    ink = max(ink * (1. - body), smoothstep(1.5 * uPx, .3, abs(fract(v) - .5) / lw) * smoothstep(.40, .55, cl + el * .18) * smoothstep(.5, .2, lw) * .42 * much);
    ink = max(ink, body * ruled(vec2(turn_, el) * 60., .8, 9., .7, .5, .2) * .22);
    col += uFlash.z * mix(vec3(.55, .62, .75), vec3(0.), body * .5) * .5;
  }
}
#endif
`
/** Whatever has a lamp in it lights up when the lightning has gone in. */
const fillEnd = /* glsl */ `
  if (uFlash.y > .01 && (mat > .5 && mat < 1.5 || mat > 4.5 && mat < 5.5)) {
    o.rgb = mix(o.rgb, mix(uGlow, vec3(1.), .4), uFlash.y);
    o.a *= 1. - uFlash.y * .8;
  }
`
const pageEnd = /* glsl */ `
  if (uFlash.x > .001) col = mix(col, clamp(vec3(1.) - col * vec3(.92, .96, 1.), 0., 1.), uFlash.x);
`
export const storm = { head, drawn, skyEnd, fillEnd, pageEnd }

/** How negative the page is so many seconds after a flash: twice, very briefly, and never more. A quarter of a second later it is over. */
const blink = (a) => (a < 0 || a > 0.3 ? 0 : a < 0.06 ? 1 : a < 0.11 ? 0 : (0.72 * (0.3 - a)) / 0.19)
const PARTS = 46

/** Lightning. When it strikes is worked out by the forecast; where, is written down when it happens, in front of whoever drives. */
export class Lightning {
  /** mood.rod: [x, y, z] the top of something that attracts it: then one flash in three goes in there, if it is not too far off, and every lamp of the place burns for a moment. It is looked up when it is needed, so it may walk about. */
  constructor(S, sky, mood) {
    this.S = S
    this.sky = sky
    this.rod = mood.rod
    this.log = []
    this.shown = null
    const a = (this.a = new THREE.InstancedBufferAttribute(new Float32Array(PARTS * 4), 4).setUsage(THREE.DynamicDrawUsage)),
      b = (this.b = new THREE.InstancedBufferAttribute(new Float32Array(PARTS * 4), 4).setUsage(THREE.DynamicDrawUsage))
    this.u = { uBolt: { value: new THREE.Vector4() } }
    this.mesh = loose(S, { count: PARTS, vs: BOLT_VS, fs: BOLT_FS, order: 58, uniforms: this.u })
    this.mesh.geometry.setAttribute('iA', a)
    this.mesh.geometry.setAttribute('iB', b)
    this.mesh.visible = false
  }
  step(t) {
    const was = this.was ?? t,
      S = this.S
    this.was = t
    if (!(t > was && t - was < 0.2)) return
    const f = this.sky.flash(was, t)
    if (f) this._strike(f)
    for (const e of this.log) if (was < e.t + e.late && t >= e.t + e.late) S.audio?.hit('thunder', e.loud, 0)
  }
  _strike(f) {
    const S = this.S,
      c = S.car,
      rod = this.rod,
      near = rod && Math.hypot(rod[0] - c.x, rod[2] - c.z) < 330 && f.seed % 3 === 1,
      a = c.yaw + f.side * 0.62
    const e = {
      ...f,
      x: near ? rod[0] : c.x + Math.sin(a) * f.far,
      y: near ? rod[1] : S.ground.land(c.x, c.z) - 4,
      z: near ? rod[2] : c.z + Math.cos(a) * f.far,
      hit: !!near
    }
    e.far = Math.hypot(e.x - c.x, e.z - c.z)
    e.late = lag(e.far)
    e.loud = 1 - 0.75 * smooth(150, 1500, e.far)
    this.log.push(e)
    S.tape?._sound(5, 'thunder', 0, e.loud, e.late, e.x, e.y, e.z)
    if (near) {
      S.page.soak(e.x, e.z, 34, 1, 1.6)
      S._colour(e.x, e.z, 34)
      S.movers?.fire?.('struck', e.t) // a map can have a cue of that name: something of it notices
    }
  }
  /** The stroke itself: from the cloud down, always the same one for the same flash. */
  _draw(e) {
    const r = rng(e.seed + 5),
      A = this.a.array.fill(0),
      B = this.b.array.fill(0),
      high = 150 + e.far * 0.55,
      wide = high * 0.055
    let n = 0
    const go = (x, y, z, to, steps, w, tail) => {
      const x0 = x,
        y0 = y,
        z0 = z
      for (let i = 1; i <= steps && n < PARTS; i++) {
        const k = i / steps,
          j = i < steps || tail ? wide : 0,
          nx = x0 + (to[0] - x0) * k + (r() - 0.5) * 2 * j,
          ny = y0 + (to[1] - y0) * k + (r() - 0.5) * j * 0.5,
          nz = z0 + (to[2] - z0) * k + (r() - 0.5) * 2 * j,
          w1 = tail ? w * (1 - k * 0.8) : w
        A.set([x, y, z, w1], n * 4)
        B.set([nx, ny, nz, r()], n * 4)
        n++
        if (!tail && i > 3 && i < steps - 1 && r() < 0.3) {
          const a = r() * 6.28,
            l = high * (0.1 + 0.16 * r())
          go(nx, ny, nz, [nx + Math.sin(a) * l, ny - l * 0.9, nz + Math.cos(a) * l], 4, w * 0.45, true)
        }
        x = nx
        y = ny
        z = nz
      }
    }
    go(e.x + (r() - 0.5) * high * 0.5, e.y + high, e.z + (r() - 0.5) * high * 0.5, [e.x, e.y, e.z], 17, 1, false)
    this.a.needsUpdate = this.b.needsUpdate = true
  }
  frame(camera, t) {
    const S = this.S,
      U = S.page.u.uFlash.value,
      calm = !S.chase?.rough
    let i = this.log.length - 1
    while (i >= 0 && this.log[i].t > t) i--
    const e = this.log[i],
      age = e ? t - e.t : 99
    // whoever has switched the shaking off is spared the flash; the stroke is still there
    U.set(
      calm ? 0 : blink(age),
      e?.hit ? Math.max(0, 1 - age / 2.4) * (0.75 + (calm ? 0 : 0.25 * Math.sin(age * 31))) : 0,
      calm ? 0 : Math.max(0, 1 - age / 0.7) * 0.7,
      0
    )
    this.mesh.visible = age < 1.5
    if (!this.mesh.visible) return
    if (e !== this.shown) {
      this.shown = e
      this._draw(e)
    }
    this.u.uBolt.value.set(1 - smooth(0.25, 1.5, age), age, e.far, 0)
  }
  rewind(t) {
    while (this.log.length && this.log[this.log.length - 1].t > t) this.log.pop()
    this.was = t
  }
  reset() {
    this.log.length = 0
    this.was = undefined
  }
  dispose() {
    drop(this.S, this.mesh)
  }
}
const BOLT_VS = /* glsl */ `
in vec3 position;
in vec4 iA, iB;
uniform vec2 uOut;
out vec3 q;
flat out float vz;
void main() {
  vec4 a = viewMatrix * vec4(iA.xyz, 1.), b = viewMatrix * vec4(iB.xyz, 1.);
  gl_Position = vec4(2., 2., 2., 1.);
  if (iA.w <= 0. || a.z > -1. || b.z > -1.) return;
  vec4 ca = projectionMatrix * a, cb = projectionMatrix * b;
  vec2 sa = ca.xy / ca.w * uOut * .5, sb = cb.xy / cb.w * uOut * .5, d = sb - sa;
  float len = max(length(d), 1e-3), w = (1.4 + 4.6 * iA.w) * uOut.y / 720.;
  d /= len;
  vec2 at = mix(sa, sb, position.x * .5 + .5) + d * position.x * w * .4 + vec2(-d.y, d.x) * position.y * (w * .5 + 1.5);
  q = vec3(position.y * (w * .5 + 1.5), w * .5, (position.x * .5 + .5) * len + iB.w * 300.);
  vz = -mix(a.z, b.z, .5);
  gl_Position = vec4(at / uOut * 2., 0., 1.);
}
`
const BOLT_FS = /* glsl */ `
in vec3 q;
flat in float vz;
uniform vec4 uBolt;
out vec4 o;
void main() {
  vec2 s = fract(gl_FragCoord.xy / uOut);
  float z = texture(uDepth, s).r;
  if (z < .99999 && away(z) < vz - 3.) discard;
  float grain = texture(uNoise, gl_FragCoord.xy / 190.).g, a = smoothstep(q.y + .8, q.y - .8, abs(q.x) + (grain - .5) * 1.6);
  a *= smoothstep(1. - uBolt.x - .1, 1.1 - uBolt.x, grain * .8 + .25); // it fades like chalk being rubbed off: the bumps of the paper last
#if MEDIUM == 2
  vec3 c = vec3(1.);
#else
  vec3 c = mix(uPaper, vec3(1., 1., .94), .6);
#endif
  if (a < .02) discard;
  o = vec4(mix(c, vec3(1.) - c * .9, uFlash.x), a);
}
`

/** Sheets of paper, and leaves: off they go, low over the ground, tumbling. */
export class Litter {
  constructor(S) {
    this.S = S
    this.most = many(S.page, [24, 46, 80])
    this.mesh = loose(S, { count: this.most, vs: PAPER_VS, fs: PAPER_FS, order: 59 })
  }
  frame() {
    const blow = this.S.page.u.uWet.value.w
    this.mesh.visible = blow > 0.25
    this.mesh.geometry.instanceCount = Math.ceil(this.most * Math.min(1, blow))
  }
  dispose() {
    drop(this.S, this.mesh)
  }
}
const PAPER_VS = /* glsl */ `
in vec3 position;
out vec2 q;
out vec3 vW;
flat out vec3 c;
void main() {
  float i = float(gl_InstanceID), kind = one(i + .15), fast = 7. + 6. * one(i + .4);
  const float R = 62.;
  vec3 ahead = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  vec2 mid = cameraPosition.xz + normalize(ahead.xz + 1e-4) * 20., p = vec2(one(i), one(i + .21)) * R + uGale * fast * uTime + vec2(-uGale.y, uGale.x) * sin(uTime * .7 + i) * 2.5;
  p = mid + (fract((p - mid) / R) - .5) * R;
  float leap = abs(sin(uTime * (.6 + .5 * one(i + .7)) + i * 2.)), y = landY(p) + .25 + leap * leap * (1. + 4.5 * one(i + .5)), size = kind < .62 ? .30 : .10 + .06 * kind;
  vec3 e = position * vec3(kind < .62 ? .72 : .6, 1., 1.) * size, ax = normalize(vec3(one(i + .8) - .5, one(i + .9) - .5, .4));
  e.z += (position.x * position.x - .3) * size * .35; // never quite flat
  e = turn(turn(e, ax, uTime * (3. + 4. * one(i + .33)) + i), vec3(0., 1., 0.), i);
  vW = vec3(p.x, y, p.y) + e;
  q = position.xy;
  c = vec3(kind, one(i + .61), 0.);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}
`
const PAPER_FS = /* glsl */ `
in vec2 q;
in vec3 vW;
flat in vec3 c;
out vec4 o;
void main() {
  if (away(texture(uDepth, fract(gl_FragCoord.xy / uOut)).r) < away(gl_FragCoord.z) - .05) discard;
  vec2 w = fwidth(q) + 1e-4;
  float line;
  vec3 col;
  if (c.x < .62) { // a drawing that somebody had not finished
    vec2 e = (1. - abs(q)) / w;
    float y = q.y * 4.5 + c.y * 3., rule = smoothstep(1.2, .3, abs(fract(y) - .5) / (w.y * 4.5)) * step(abs(q.x), .72) * step(.3, fract(floor(y) * .37 + c.y));
    line = max(smoothstep(1.8, .5, min(e.x, e.y)), rule * .7 * smoothstep(.5, .1, w.y));
#if MEDIUM == 2
    col = uPaper * 1.7;
#else
    col = uPaper;
#endif
  } else { // a leaf
    float r = abs(q.x) - .62 * (1. - q.y * q.y) * (.75 + .25 * q.y);
    if (r > 0.) discard;
    line = max(smoothstep(1.6, .4, -r / w.x), smoothstep(1.2, .3, abs(q.x) / w.x));
#if MEDIUM == 2
    col = uPaper * 1.4;
#else
    col = uPaper * mix(vec3(.86, .62, .30), vec3(.70, .68, .36), c.y);
#endif
  }
  col = mix(col, uInk, line * .85);
#ifdef NIGHT
  col = dusk(col, vW);
#endif
  o = vec4(mix(col, vec3(1.) - col, uFlash.x), 1.);
}
`
