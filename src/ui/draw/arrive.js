// The moment the drawing becomes a place: the reader looks straight down on the page, exactly as it lay on the table; lines run out over it, houses fold up beside the road, and the reader leans down out of the page to a spot behind the car.
import * as THREE from 'three'
import { clamp, lerp, smooth, wrapPi } from '../../core/math.js'

const _p = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _t = new THREE.Vector3(),
  FLAT = 24 // field of view up there, in degrees: so narrow that nothing leans yet
/**
 * How the reader comes in (see `arrive` in race/session.js). look(): what the window showed of the page until now, { x, z: the place in the world under the middle of the window, high: metres of ground from the top of the window to the bottom }.
 * Whoever cuts it short must call end(S): from high up the page is looked at through another lens.
 */
export function lean(look, secs = 5) {
  let fog = null,
    view = null,
    deep = 0,
    reach = 400
  const go = (S, aspect) => {
    const C = S.cam,
      c = S.car,
      U = S.page.u,
      R = U.uReveal.value,
      k = clamp(S.phaseT / secs)
    if (!fog) {
      fog = U.uFog.value.clone()
      view = look()
      deep = C.far
      const B = S.road.box
      reach = Math.max(...[0, 2].flatMap((i) => [1, 3].map((j) => Math.hypot(B[i] - c.x, B[j] - c.z)))) + 90
    }
    S.chase.snap(c)
    S.chase.step({ ...S.v[0], speed: 0, fwd: 0, slide: 0, grounded: true, ay: 0 }, 1 / 60, aspect, {})
    _p.copy(C.position)
    _q.copy(C.quaternion)
    const fov = C.fov,
      // first a look at the whole page while it is drawn, then down, ever nearer: the same share of the way in every moment
      way = smooth(0.27, 0.98, k),
      down = smooth(0.44, 0.96, k),
      f = lerp(FLAT, fov, smooth(0.38, 0.95, k)),
      high = view.high * Math.pow(9 / view.high, way),
      D = high / (2 * Math.tan((f * Math.PI) / 360)),
      // on the glass the car glides from its place in the drawing to the middle; on the ground that is less and less, the nearer one comes
      aside = (high / view.high) * (1 - smooth(0, 0.72, way)),
      pitch = lerp(Math.PI / 2, 0.24, down),
      yaw = wrapPi(c.yaw) * smooth(0.32, 0.86, k),
      sy = Math.sin(yaw),
      cy = Math.cos(yaw),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch)
    _t.set(c.x + (view.x - c.x) * aside + sy * 5 * way, c.y + 1.1 * way, c.z + (view.z - c.z) * aside + cy * 5 * way)
    C.position.set(_t.x - sy * cp * D, _t.y + sp * D, _t.z - cy * cp * D)
    C.up.set(sy * sp, cp, cy * sp)
    C.lookAt(_t)
    const w = smooth(0.84, 1, k)
    C.position.lerp(_p, w)
    C.quaternion.slerp(_q, w)
    C.fov = lerp(f, fov, w)
    C.up.set(0, 1, 0)
    // from up there the page and the road on it are a hair's breadth apart
    C.near = D > 40 ? D * 0.3 : 0.2
    C.far = Math.max(deep, D * 1.6)
    C.updateProjectionMatrix()
    C.updateMatrixWorld()
    // no haze between the reader and the page, and every line of it
    U.uFog.value.set(Math.max(fog.x, D * 1.3), Math.max(fog.y, D * 2.6), fog.z, fog.w)
    S.page.wide = D > 150
    // the lines run out from the car to the edge of the page, and what they have passed folds up
    R.z = k > 0.93 ? 1300 : lerp(reach * 1.05 * smooth(0.02, 0.46, k), 1250, smooth(0.42, 0.92, k))
    if (k >= 0.995) go.end(S)
  }
  go.secs = secs
  go.end = (S) => {
    if (!fog) return
    S.page.u.uFog.value.copy(fog)
    S.page.wide = false
    S.cam.near = 0.2
    S.cam.far = deep
    S.cam.updateProjectionMatrix()
    fog = null
  }
  return go
}
