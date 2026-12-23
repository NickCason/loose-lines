import * as THREE from 'three'
import { Sketch } from '../kit/sketch.js'
import { rng } from '../core/math.js'
import { PIVOT } from '../people/figures.js'

/** Runs a draw function through the kit and keeps the result as one small model: paper pieces and pen strokes in its own space, each knowing its bone. */
export function capture(draw, pal = {}, seed = 3) {
  const F = { p: [], n: [], c: [], k: [], b: [], i: [] },
    L = [],
    chunk = {},
    sink = {
      chunkAt: () => chunk,
      addObject: () => 1,
      closeObject() {},
      piece(ch, o, pts, tri, nrm, c, tone, ctr, sd, mat, bone) {
        const b = F.p.length / 3,
          one = typeof nrm[0] === 'number'
        pts.forEach((p, i) => {
          const n = one ? nrm : nrm[i]
          F.p.push(...p)
          F.n.push(n[0] * 127, n[1] * 127, n[2] * 127, mat)
          F.c.push(c >> 16, (c >> 8) & 255, c & 255, tone * 255)
          F.k.push(ctr[0] - p[0], ctr[1] - p[1], ctr[2] - p[2])
          F.b.push(bone, sd % 251)
        })
        for (const t of tri) F.i.push(b + t)
      },
      stroke(ch, o, A, B, s, t0, t1, sd, bone) {
        L.push([A, B, s, t0, t1, sd, bone])
      }
    }
  const g = new Sketch({ sink, rnd: rng(seed), pal })
  draw(g)
  return { F, L }
}
const TF = /* glsl */ `
in vec4 iA, iB, iC;
uniform vec3 uPiv[11];
uniform float uFlat; // iA: x y z yaw   iB: state, when it began, phase, size   iC: push x y z, seed
vec3 rx(vec3 p, vec3 o, float a) {
  float c = cos(a), s = sin(a);
  p -= o;
  return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c) + o;
}
vec3 rz(vec3 p, vec3 o, float a) {
  float c = cos(a), s = sin(a);
  p -= o;
  return vec3(p.x * c - p.y * s, p.x * s + p.y * c, p.z) + o;
}
vec3 ry(vec3 p, float a) {
  float c = cos(a), s = sin(a);
  return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
}
`
// The puppeteer: what each part of a scale figure does in each state. 0 stand 1 walk 2 wave 3 sit 4 work 5 run away 6 dive aside 7 flying, then a scribble 8 cheer
const FIGURE = /* glsl */ `
vec3 pose(vec3 p, int b, float st, float age, float ph) {
  float w = uTime * (st > 4.5 ? 15. : 6.2) + ph * 6.28, sw = sin(w), am = st == 1. ? .55 : st == 5. ? 1.15 : 0., br = sin(uTime * 1.6 + ph * 6.28);
  float aL = -sw * am * .9, aR = sw * am * .9, eL = -.15 - am * .5, eR = eL, lL = sw * am, lR = -sw * am, kL = max(0., -cos(w)) * am * 1.1, kR = max(0., cos(w)) * am * 1.1, sL = .06 + .02 * br, sR = -sL, lean = 0., head = br * .05, dy = am * abs(cos(w)) * .05;
  if (st == 2.) {
    aR = -2.5;
    sR = -.35 + sin(uTime * 9. + ph * 6.28) * .32;
    eR = -.2;
} else if (st == 8.) {
    float j = abs(sin(uTime * 7. + ph * 6.28));
    aL = aR = -2.7 + .3 * j;
    sL = .3;
    sR = -.3;
    dy = j * .16;
} else if (st == 3.) {
    lL = lR = -1.45;
    kL = kR = 1.45;
    dy = -.42;
    aL = aR = -.45;
    eL = eR = -.7;
} else if (st == 4.) {
    float k = sin(uTime * 3.4 + ph * 6.28);
    aR = -1.0 + .45 * k;
    aL = -.9 + .3 * k;
    eL = eR = -.7;
    lean = .25 + .1 * k;
} else if (st == 5.) {
    aL = -2.6 + sw * .5;
    aR = -2.6 - sw * .5;
    eL = eR = -.3;
    lean = .22;
} else if (st == 6.) {
    float k = smoothstep(0., .22, age);
    aL = aR = -2.9 * k;
    lean = 1.25 * k;
    dy = .55 * sin(min(age, .55) / .55 * 3.14) - .62 * smoothstep(.3, .6, age);
    lL = .25 * k;
    lR = -.1 * k;
} else if (st == 7.) {
    float k = age * 17. + ph * 9.;
    aL = -1.6 + sin(k) * 1.4;
    aR = -1.6 + cos(k * 1.1) * 1.4;
    sL = .8;
    sR = -.8;
    lL = sin(k * .9) * .9;
    lR = cos(k * .8) * .9;
    kL = .6 + .5 * sin(k);
    kR = .6;
  }
  if (b == 3) p = rx(p, uPiv[3], eL);
  if (b == 5 || b == 10) p = rx(p, uPiv[5], b == 10 && st < 4.5 && st != 2. ? eR * .3 : eR);
  if (b == 2 || b == 3) {
    p = rx(p, uPiv[2], aL);
    p = rz(p, uPiv[2], sL);
  }
  if (b == 4 || b == 5 || b == 10) {
    p = rx(p, uPiv[4], b == 10 && st == 0. ? 0. : aR);
    p = rz(p, uPiv[4], sR);
  }
  if (b == 7) p = rx(p, uPiv[7], kL);
  if (b == 9) p = rx(p, uPiv[9], kR);
  if (b == 6 || b == 7) p = rx(p, uPiv[6], lL);
  if (b == 8 || b == 9) p = rx(p, uPiv[8], lR);
  if (b == 1) p = rx(p, uPiv[1], head);
  if (b < 6 || b == 10) p = rx(p, uPiv[0], lean);
  if (st == 6. && b > 5 && b < 10) p = rx(p, uPiv[0], lean * .9);
  p.y += dy;
  return p;
}
`
// How a rival moves (its pose) and how its paper is shaded come from src/race/rivals/shader.js
const PLACE = /* glsl */ `
float gGone = 0.;
void place(inout vec3 a, inout vec3 b, vec3 c, int bone, float seed, bool rod) {
  float st = iB.x, age = uTime - iB.y, sc = iB.w;
  vec3 o = iA.xyz;
#ifdef RIVAL_CAR
  float pitch = iB.z;
  vec3 a0 = a;
  a = pose(a, bone, 0., 0., 0.);
  b = rod ? pose(b, bone, 0., 0., 0.) : (pose(a0 + b * .05, bone, 0., 0., 0.) - a) * 20.;
  a = rx(a, vec3(0.), pitch);
  b = rx(b, vec3(0.), pitch);
  a = ry(a, iA.w) + o;
  b = rod ? ry(b, iA.w) + o : ry(b, iA.w);
  return;
#else
  vec3 a0 = a;
  a = pose(a, bone, st, age, iB.z) * sc;
  c = pose(c, bone, st, age, iB.z) * sc;
  b = rod ? pose(b, bone, st, age, iB.z) * sc : normalize(pose(a0 + b * .05, bone, st, age, iB.z) * sc - a);
  if (st == 6.) {
    vec3 d = vec3(iC.x, 0., iC.z) * (1. - exp(-age * 3.2)) / 3.2;
    o += d;
  }
  a = ry(a, iA.w);
  c = ry(c, iA.w);
  b = ry(b, iA.w);
  if (st == 7.) { // up, over, and at the top of the arc (or on landing) it comes apart into its own lines
    float T = .55 + .35 * fract(iC.w * 7.13), t = min(age, T);
    vec3 v = iC.xyz, d = v * t - vec3(0., 9. * t * t, 0.);
    vec3 ax = normalize(vec3(v.z, .3, -v.x) + .01), pv = vec3(0., .95 * sc, 0.);
    float an = t * (7. + 5. * fract(iC.w * 3.7));
    a = turn(a - pv, ax, an) + pv + d;
    c = turn(c - pv, ax, an) + pv + d;
    b = rod ? turn(b - pv, ax, an) + pv + d : turn(b, ax, an);
    float lo = max(0., .12 - (o.y + c.y - landY(o.xz + c.xz)));
    a.y += lo;
    c.y += lo;
    if (rod) b.y += lo;
    float g = age - T;
    if (g > 0.) {
      vec4 r = rnd4(seed * 17. + iC.w * 91.);
      vec3 e = (r.xyz * 2. - 1.) * vec3(4.6, 3., 4.6) + vec3(v.x * .3, 3.4, v.z * .3);
      vec3 pc = c + e * g * (1. / (1. + g * .6)) - vec3(0., 6.5 * g * g, 0.);
      float gy = landY(o.xz + pc.xz) - o.y + .04;
      float dn = smoothstep(gy + .5, gy, pc.y);
      pc.y = max(pc.y, gy);
      vec3 ax2 = normalize(r.yzw - .5);
      float an2 = g * (r.x - .5) * 24. * (1. - dn * .9);
      vec3 ra = turn(a - c, ax2, an2);
      ra.y *= 1. - dn;
      a = pc + ra * (rod ? 1.5 : 1.);
      if (rod) {
        vec3 rb = turn(b - c, ax2, an2);
        rb.y *= 1. - dn;
        b = pc + rb * 1.5;
      }
      gGone = smoothstep(rod ? 5. : .5, rod ? 8. : 1.1, g);
      if (!rod) a = mix(a, pc, gGone);
    }
  }
  a += o;
  if (rod) b += o;
#endif
}
`
const VSF = /* glsl */ `
in vec3 position;
in vec4 aN, aC;
in vec3 aK;
in vec2 aB;
out vec3 vW, vN;
out vec4 vC, vM;
out float vS;
uniform vec3 uTintA;
#ifdef RIVAL_CAR
out vec3 vNl, vAt;
#endif
void main() {
  vec3 p = position, n = aN.xyz;
  vW = position + iC.w;
  int b = int(aB.x + .5);
#if MEDIUM == 3
  int who = b >> 4;
  b &= 15; // here a bone also says which crayon (x 16); 0: one of their own
#endif
  place(p, n, p + aK, b, aB.y, false);
  vec4 v = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * v;
  float mat = floor(aN.w * 127. + .5);
  vN = n;
  vC = aC;
  vS = clamp(position.y, 0., 1.);
  vM = vec4(max(paintAt(iA.xz) * 1.4, uFlat), mat, fract(iC.w), smoothstep(uFog.x, uFog.y, -v.z));
  if (gGone > .98) gl_Position = vec4(2., 2., 2., 1.);
#if MEDIUM == 3 && !defined(RIVAL_CAR)
  vM.y += 16. * (who > 0 ? float(who) : floor(1. + 6.99 * fract(iC.w * 7.31)));
#endif
#ifdef RIVAL_CAR
  vNl = aN.xyz;
  vAt = p;
  if (distance(iA.xyz + vec3(0., .6, 0.), cameraPosition) < 4.8) gl_Position = vec4(2., 2., 2., 1.); // too close to the reader: only its lines are left
#endif
}
`
const VSL = /* glsl */ `
in vec3 aA, aZ;
in vec4 aQ, aX;
out vec4 vL, vK;
flat out int vKind; // aQ: t, side, t0, t1. aX: weight, bone, seed, wobble
void main() {
  vec3 A = aA, B = aZ;
  int bn = int(aX.y + .5), rk = bn >> 4;
  bn &= 15;
  float show = 1.; // a rival's strokes carry their rank (bone + 16 x rank): fine ones go when a metre of car gets too small on the page to hold them; shading and shadow go with the paper when it is too close
#ifdef RIVAL_CAR
  float cd = distance(iA.xyz + vec3(0., .6, 0.), cameraPosition), ppm = uRes.y * .5 * projectionMatrix[1][1] / max(1., cd);
  show = (rk > 2 ? smoothstep(20., 46., ppm) : rk > 1 ? smoothstep(9., 19., ppm) : 1.) * (rk > 2 || bn == 10 ? smoothstep(4.5, 5.6, cd) : 1.) * (MEDIUM == 2 && bn == 10 ? 0. : 1.);
  if (show < .03) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
#endif
  place(A, B, (A + B) * .5, bn, aX.z, true);
  vec4 va = viewMatrix * vec4(A, 1.), vb = viewMatrix * vec4(B, 1.);
  if (va.z > -.25 || vb.z > -.25 || gGone > .98) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  float t = aQ.x, dist = -mix(va.z, vb.z, t);
  vec4 vp = mix(va, vb, t);
  vp.xyz *= 1. - min(.02, .006 + .02 / max(dist, 1.));
  vec4 c = projectionMatrix * vp, ca = projectionMatrix * va, cb = projectionMatrix * vb;
  vec2 d = (cb.xy / cb.w - ca.xy / ca.w) * uRes * .5;
  float lp = length(d);
  d = lp > .01 ? d / lp : vec2(1., 0.);
  vec2 nn = vec2(-d.y, d.x);
  float near = 1. / (1. + dist * .05), px = max(aX.x * (.4 + 1.4 * near) * uLineK, .55) * uPx, T = mix(aQ.z, aQ.w, t);
#if MEDIUM == 1
  px *= 1.5 + .8 * near;
#elif MEDIUM == 3 && !defined(RIVAL_CAR)
  px = aX.x * (2.3 + 2.1 * near) * uLineK * uPx;
#endif
  float ph = aX.z * .37 + uBoil * 1.7 + iC.w, bend = (sin(T * 6.3 + ph) * .6 + sin(T * 13. + ph * 2.) * .35) * aX.w * uPx * clamp(lp / (50. * uPx), .1, 1.4);
  float hw = px * .5 * (1. - .4 * T), ex = hw + 1.;
  c.xy += (nn * (aQ.y * ex + bend)) / (uRes * .5) * c.w;
  gl_Position = c;
  vK = vec4(2., 1., fract(aX.z * .17), T);
  vKind = 0;
#if MEDIUM == 3 && !defined(RIVAL_CAR)
  vKind = rk > 0 ? rk : int(1. + 6.99 * fract(iC.w * 7.31));
#endif
  vL = vec4(aQ.y * ex, hw, T * 1.5 + aX.z, (1. - smoothstep(uFog.x, uFog.y, dist) * .8) * (1. - gGone));
#ifdef RIVAL_CAR
  vL.w *= show * (.22 + .78 * smoothstep(3.6, 5.6, distance(iA.xyz + vec3(0., .6, 0.), cameraPosition)));
#endif
}
`

/** Many copies of small drawn models (people, rivals), moved entirely by the GPU from a few numbers each. rival: { piv: pivots of bones 0..10, pose, paper: GLSL, uniforms } makes it a car; critter: { piv, pose } an animal. */
export class Actors {
  constructor(page, models, { rival = false, critter = null, flat = 0 } = {}) {
    this.page = page
    this.sets = []
    const P = page,
      piv = new Float32Array(33)
    ;(critter?.piv || (rival ? rival.piv : PIVOT)).forEach((p, i) => piv.set(p, i * 3))
    const U = { ...P.u, uPiv: { value: piv }, uFlat: { value: flat }, ...rival.uniforms },
      defs = rival ? { RIVAL_CAR: 1 } : {}
    const pre = (critter?.pose || (rival ? rival.pose : FIGURE)) + PLACE
    this.u = U
    const mk = (vs, base, state) => {
      return new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: P.head + TF + pre + vs,
        fragmentShader: base.fragmentShader,
        uniforms: U,
        defines: { ...base.defines, ...defs },
        ...state
      })
    }
    this.mf = mk(VSF, rival ? { fragmentShader: P.head + rival.paper, defines: P.matFill.defines } : P.matFill, {
      blending: THREE.NoBlending,
      side: rival ? THREE.FrontSide : THREE.DoubleSide
    })
    this.ml = mk(VSL, P.matLine, { ...P.pen, side: THREE.DoubleSide })
    for (const { model, count } of models) {
      const A = ['iA', 'iB', 'iC'].map(() => new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4))
      A.forEach((a) => a.setUsage(THREE.DynamicDrawUsage))
      const { F, L } = model,
        gf = new THREE.InstancedBufferGeometry(),
        gl = new THREE.InstancedBufferGeometry()
      gf.setAttribute('position', new THREE.BufferAttribute(new Float32Array(F.p), 3))
      gf.setAttribute('aN', new THREE.BufferAttribute(new Int8Array(F.n), 4, true))
      gf.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(F.c), 4, true))
      gf.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(F.k), 3))
      gf.setAttribute('aB', new THREE.BufferAttribute(new Uint8Array(F.b), 2))
      gf.setIndex(F.i)
      const S = 2,
        V = (S + 1) * 2,
        n = L.length,
        a = new Float32Array(n * V * 3),
        z = new Float32Array(n * V * 3),
        q = new Float32Array(n * V * 4),
        x = new Float32Array(n * V * 4),
        ix = []
      L.forEach(([p0, p1, s, t0, t1, sd, bone], i) => {
        for (let j = 0; j <= S; j++)
          for (let k = 0; k < 2; k++) {
            const v = i * V + j * 2 + k
            a.set(p0, v * 3)
            z.set(p1, v * 3)
            q.set([j / S, k ? 1 : -1, t0, t1], v * 4)
            x.set([s.w, bone + (rival ? s.rank * 16 : 0), sd % 251, s.wob], v * 4)
          }
        for (let j = 0; j < S; j++) {
          const v = i * V + j * 2
          ix.push(v, v + 1, v + 2, v + 2, v + 1, v + 3)
        }
      })
      gl.setAttribute('aA', new THREE.BufferAttribute(a, 3))
      gl.setAttribute('aZ', new THREE.BufferAttribute(z, 3))
      gl.setAttribute('aQ', new THREE.BufferAttribute(q, 4))
      gl.setAttribute('aX', new THREE.BufferAttribute(x, 4))
      gl.setIndex(ix)
      for (const g of [gf, gl]) {
        g.setAttribute('iA', A[0])
        g.setAttribute('iB', A[1])
        g.setAttribute('iC', A[2])
        g.instanceCount = count
      }
      const f = new THREE.Mesh(gf, this.mf),
        l = new THREE.Mesh(gl, this.ml)
      f.frustumCulled = l.frustumCulled = false
      f.renderOrder = 1.5
      l.renderOrder = 10.5
      P.scene.add(f, l)
      this.sets.push({ A, f, l, count, tris: F.i.length / 3, lines: n })
    }
  }
  /** Set copy i of model m. a: x y z yaw, b: state when phase size, c: push x y z seed */
  set(m, i, a, b, c) {
    const A = this.sets[m].A
    if (a) A[0].array.set(a, i * 4)
    if (b) A[1].array.set(b, i * 4)
    if (c) A[2].array.set(c, i * 4)
  }
  /** How many copies of model m to draw. */
  count(m, n) {
    const s = this.sets[m]
    s.f.geometry.instanceCount = s.l.geometry.instanceCount = n
    s.f.visible = s.l.visible = n > 0
  }
  flush(m) {
    for (const a of this.sets[m].A) a.needsUpdate = true
  }
  dispose() {
    for (const s of this.sets) {
      this.page.scene.remove(s.f, s.l)
      s.f.geometry.dispose()
      s.l.geometry.dispose()
    }
    this.mf.dispose()
    this.ml.dispose()
  }
}
