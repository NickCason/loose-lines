import * as THREE from 'three'
import { HEAD, soft } from '../ink/glsl.js'
import { weave } from '../ink/weave.js'
import { CHUNK } from '../kit/world.js'

/**
 * The street in the paint: what stands round the car, drawn small on the six sides of a cube, for the lacquer to look things up in.
 *
 * One side is drawn per frame (the sky and the road count as one), so a new cube is ready every fifth frame. Two cubes are kept, and the lacquer slides from the older to the newer while the next one is being drawn: nothing ever jumps.
 * Every spot of a cube also knows how far away the thing in it is. With that the lacquer can look past the few metres the car has driven since the cube was drawn, and houses pass over the doors on every frame at the speed they really go by.
 *
 * Only for strong machines (page.q 2). Phones have ./street.js.
 */
const SIZE = 192,
  /** Which way the camera is turned for each side: the axes to its right, above it and behind it. A side has to arrive in the cube the way round the graphics card expects it, and that is upside down. */
  SIDES = ['-z -y -x', 'z -y x', 'x z -y', 'x -z y', 'x -y -z', '-x -y z'].map((axes) => {
    const v = axes
      .split(' ')
      .map((a) => new THREE.Vector3(+a.includes('x'), +a.includes('y'), +a.includes('z')).multiplyScalar(a[0] === '-' ? -1 : 1))
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(...v))
  }),
  UP = 2,
  DOWN = 3,
  TURNS = [[0], [1], [4], [5], [UP, DOWN]], // which sides are drawn in which frame
  JUMP = 7, // metres in one frame that nobody drives: the car was put somewhere else
  LIFT = 0.8, // the eye of the cube is this far above the road, about where most of the lacquer is
  NEAR = 0.3,
  FAR = 600

/** Distances as they are kept in the cube: finest close by. */
const DISTANCE = /* glsl */ `
#define HALF_WAY 9.
`

export class Mirror {
  constructor(page) {
    this.page = page
    const T = page.theme,
      ink = page.ink,
      cube = () => {
        const c = new THREE.WebGLCubeRenderTarget(SIZE, {
          depthBuffer: false,
          generateMipmaps: true,
          minFilter: THREE.LinearMipmapLinearFilter
        })
        c.texture.mipmapsAutoUpdate = false
        return c
      }
    this.flat = new THREE.WebGLRenderTarget(SIZE, SIZE, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      samples: page.rt.samples
    })
    this.flat.depthTexture = new THREE.DepthTexture(SIZE, SIZE, THREE.UnsignedIntType)
    this.flat.depthTexture.minFilter = this.flat.depthTexture.magFilter = THREE.NearestFilter
    this.old = cube()
    this.new = cube()
    this.next = cube()
    this.at = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] // where the old, the new and the next cube were drawn from
    this.others = []
    this.shown = []
    this.turn = 0
    this.fresh = true // there is only one cube yet
    this.last = new THREE.Vector3(1e9, 0, 0)
    this.move = new THREE.Vector3()
    /** for the lacquer: the two cubes, where they were drawn from, and how far the newer one has taken over */
    this.u = {
      uReal: { value: true },
      uStreetA: { value: this.old.texture },
      uStreetB: { value: this.new.texture },
      uFromA: { value: new THREE.Vector3() },
      uFromB: { value: new THREE.Vector3() },
      uNewer: { value: 1 }
    }
    this.cam = new THREE.PerspectiveCamera(90, 1, NEAR, FAR)
    this.cam.up.set(0, 1, 0)
    this.frustum = new THREE.Frustum()
    this.ball = new THREE.Sphere()
    this.m4 = new THREE.Matrix4()
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: { ...page.u, uSheet: { value: this.flat.texture }, uDepth: { value: this.flat.depthTexture } },
      defines: { MEDIUM: T.medium, ...ink?.defines },
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      vertexShader: 'in vec3 position; out vec2 v; void main() { v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: weave(HEAD + DISTANCE + DEVELOP, ink)
    })
    this.quad = new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)),
      this.mat
    )
    this.quad.frustumCulled = false
    this.scene = new THREE.Scene()
    this.scene.add(this.quad)
  }
  /** Once a frame, after the page and before the car. x y z: where the car is. */
  step(gl, x, y, z) {
    const p = _p.set(x, y + LIFT, z),
      far = p.distanceTo(this.last) > JUMP
    this.move.copy(p).sub(this.last)
    this.last.copy(p)
    const was = gl.getRenderTarget()
    this._borrow()
    if (far) {
      this.at[2].copy(p)
      for (const t of TURNS) this._draw(gl, t)
      this._swap()
      this.fresh = true
    } else {
      if (this.turn === 0) this.at[2].copy(p).addScaledVector(this.move, TURNS.length * 1.5) // from where the car will be while this cube is looked at
      this._draw(gl, TURNS[this.turn++])
      if (this.turn === TURNS.length) {
        this._swap()
        this.fresh = false
      }
    }
    this._return()
    gl.setRenderTarget(was)
    const U = this.u
    U.uStreetA.value = this.old.texture
    U.uStreetB.value = this.new.texture
    U.uFromA.value.copy(this.at[0])
    U.uFromB.value.copy(this.at[1])
    U.uNewer.value = this.fresh ? 1 : this.turn / TURNS.length
  }
  _swap() {
    const a = this.at[0]
    ;[this.old, this.new, this.next] = [this.new, this.next, this.old]
    this.at[0] = this.at[1]
    this.at[1] = this.at[2]
    this.at[2] = a
    this.turn = 0
  }
  /** The page, set up for a small square picture. _return() puts everything back. */
  _borrow() {
    const P = this.page,
      U = P.u,
      own = (this.own ||= new Set([P.matFill, P.matLine, P.matTint, P.mist, P.matGround, P.matRoad, P.matSky]))
    this.others.length = this.shown.length = 0 // whatever is neither the drawing nor the ground nor the sky
    P.scene.traverse((o) => {
      if (o.isMesh && !own.has(o.material)) {
        this.others.push(o)
        this.shown.push(o.visible)
      }
    })
    this.keep = [U.uRes.value.x, U.uRes.value.y, U.uPx.value, U.uFar.value, U.uEye.value.w]
    U.uRes.value.set(SIZE, SIZE)
    U.uPx.value = 0.62
    U.uFar.value = 110
    U.uEye.value.w = 0
  }
  _return() {
    const U = this.page.u,
      k = this.keep
    U.uRes.value.set(k[0], k[1])
    U.uPx.value = k[2]
    U.uFar.value = k[3]
    U.uEye.value.w = k[4]
    this.others.forEach((o, i) => (o.visible = this.shown[i]))
  }
  _draw(gl, sides) {
    const C = this.cam,
      last = sides === TURNS[TURNS.length - 1]
    for (const i of sides) {
      C.position.copy(this.at[2])
      C.quaternion.copy(SIDES[i])
      C.updateMatrixWorld()
      this._choose(i)
      gl.setRenderTarget(this.flat)
      gl.setClearColor(0xffffff, 0)
      gl.clear(true, true, false)
      gl.render(this.page.scene, C)
      this.next.texture.mipmapsAutoUpdate = last && i === sides[sides.length - 1]
      gl.setRenderTarget(this.next, i)
      gl.render(this.scene, C)
      this.page.ink?.mirrored?.(gl, C, this.flat) // lights that a style draws over the finished page belong in here too
    }
  }
  /** What is worth drawing this small: big things, of what is near also the smaller ones and their more important lines, and rivals who drive beside you. Nobody else: a crowd costs more than the whole street. (Whatever else should be seen in the paint says so: mesh.userData.mirror = true.) */
  _choose(side) {
    const P = this.page,
      p = this.at[2],
      see = (o) => {
        this.ball.center.copy(o.userData.c)
        this.ball.radius = o.userData.r
        return this.frustum.intersectsSphere(this.ball)
      }
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(this.cam.projectionMatrix, this.cam.matrixWorldInverse))
    for (const c of P.chunks) {
      const any = c.fill || c.near || c.tint || c.mist
      if (!any) continue
      const d = Math.max(0, Math.hypot(c.cx - p.x, c.cz - p.z) - CHUNK * 0.6),
        on = side !== DOWN && (c.c.far || d < 130) && see(any)
      for (const k of ['near', 'far', 'thin', 'tint', 'tintThin', 'mist', 'long', 'short']) if (c[k]) c[k].visible = false
      if (c.fill) {
        c.fill.visible = on
        c.fill.geometry.setDrawRange(0, c.c.fc[d < 10 ? 1 : 0])
      }
      if (c.thin) {
        const n = c.c.lc[d < 8 ? 1 : 0]
        c.thin.visible = on && n > 0 && d < 60
        c.thin.geometry.instanceCount = n
      }
      if (c.tintThin) c.tintThin.visible = on && d < 10
    }
    for (const t of P.tiles) {
      t.visible = side !== UP && see(t)
      if (t.visible) t.geometry.setIndex(P.groundLo)
    }
    for (const t of P.roadMeshes) t.visible = side !== UP && see(t)
    this.others.forEach((o, i) => (o.visible = this.shown[i] && (!!o.userData.mirror || this._beside(o))))
  }
  /** Is this a rival, close enough to be recognised, on the side that is being drawn? */
  _beside(mesh) {
    if (!mesh.userData.rival) return false
    const [x, y, z] = mesh.userData.rival
    this.ball.center.set(x, y + 0.6, z)
    this.ball.radius = 2.6
    return this.ball.center.distanceTo(this.at[2]) < 24 && this.frustum.intersectsSphere(this.ball)
  }
  dispose() {
    for (const t of [this.old, this.new, this.next, this.flat]) t.dispose()
    this.flat.depthTexture.dispose()
    this.quad.geometry.dispose()
    this.mat.dispose()
  }
}
const _p = new THREE.Vector3()

/** From sheet to light: colour and pen lines in one, with a line where one thing ends in front of another. The distance goes into the fourth number. A style whose sheet means something else says how to read it (`mirror` in docs/INK.md). */
const DEVELOP = /* glsl */ `
in vec2 v;
out vec4 o;
uniform sampler2D uSheet, uDepth;
uniform vec3 uPaper, uInk;
uniform vec3 uAcc[8];
float lin(float d) {
  return 2. * ${NEAR.toFixed(2)} * ${FAR.toFixed(1)} / (${(FAR + NEAR).toFixed(2)} - (d * 2. - 1.) * ${(FAR - NEAR).toFixed(2)});
}
vec3 developed(vec4 s) {
#if MEDIUM == 3
  float a = floor(s.a * 255. + .5), who = floor(a / 32.);
  return uPaper * mix(s.rgb, uAcc[int(who)], (a - who * 32.) / 31. * .8);
#elif MEDIUM == 2
  return mix(s.rgb, uInk, s.a);
#else
  return mix(uPaper * s.rgb, uInk, s.a);
#endif
}
void main() {
  vec4 s = MEDIUM == 3 ? texelFetch(uSheet, ivec2(gl_FragCoord.xy), 0) : texture(uSheet, v);
  vec3 c = developed(s);
  //:mirror
  float e = 1. / uRes.x, z = lin(texture(uDepth, v).r), l = lin(texture(uDepth, v - vec2(e, 0.)).r), r = lin(texture(uDepth, v + vec2(e, 0.)).r), d = lin(texture(uDepth, v - vec2(0., e)).r), u = lin(texture(uDepth, v + vec2(0., e)).r);
  c = mix(c, uInk, smoothstep(.06, .30, max(abs(l + r - 2. * z), abs(u + d - 2. * z)) / z) * .55);
  float far = z * length(vec3(v * 2. - 1., 1.));
  o = vec4(c, z > ${(FAR * 0.98).toFixed(1)} ? 0. : HALF_WAY / (HALF_WAY + far));
}
`

/** For the shader of the lacquer: what stands in the direction d from the spot vP on the car. sweep: how much that direction changes from one pixel to the next. Colour, and in a how solid it is: the open sky is the lacquer's own business until somebody has coloured it. */
export const STREET = /* glsl */ `
${DISTANCE}uniform float uSkySoak;
uniform samplerCube uStreetA, uStreetB;
uniform vec3 uFromA, uFromB;
uniform float uNewer;
/** The ray from o along d, as far as a ball of that radius round the middle of the cube. */ vec3 reach(vec3 o, vec3 d, float radius) {
  float b = dot(o, d);
  return o + d * (sqrt(max(b * b - dot(o, o) + radius * radius, .01)) - b);
}
vec4 cube(samplerCube m, vec3 from, vec3 d, float lod) {
  vec3 o = vP - from, q = reach(o, d, 12.);
  float k = textureLod(m, q, max(lod, 3.)).a;
  q = reach(o, d, HALF_WAY / max(k, .015) - HALF_WAY);
  k = textureLod(m, q, max(lod, 2.)).a;
  q = reach(o, d, HALF_WAY / max(k, .015) - HALF_WAY);
  return textureLod(m, q, lod);
}
vec4 street(vec3 d, float rough, float sweep, float dy) {
  float lod = clamp(log2(sweep * ${(SIZE / 2).toFixed(1)}), 0., 3.) + rough * 5. + .4;
  vec4 a = cube(uStreetA, uFromA, d, lod), b = cube(uStreetB, uFromB, d, lod), c = mix(a, b, uNewer);
  return vec4(c.rgb, max(${soft(0.012, 0.05, 'c.a')}, ${soft(0.15, 0.8, 'uSkySoak')} * ${soft(0.97, 0.75, 'd.y', 0.8)}));
}
`
