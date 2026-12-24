import * as THREE from 'three'

const UP = new THREE.Vector3(0, 1, 0),
  start = new THREE.Vector3(),
  end = new THREE.Vector3(),
  reach = new THREE.Vector3()

/**
 * The parts of a suspension that one can see: wishbones, pushrods, track rods, drive shafts. The model holds the left-hand ones, each as a node of its own, and a list in its extras:
 *   { node, at: [x, y, z] on the body, to: [x, y, z] on the hub, hub: 'F' or 'R', turns: that end also turns with the steering, share: how much of the wheel's way up and down it follows }
 * An arm is turned about its place on the body until its other end is where the hub has taken it. The right-hand arms are the left-hand ones in a mirror. blender/shop.py (Car.travel) does the same sum to prove that nothing touches.
 */
export class Arms {
  /** hero: the car, with its wheels in place. model: the loaded scene. dress: gives a node the game's own materials. */
  constructor(hero, model, dress) {
    this.wheels = hero.wheelNodes
    this.list = []
    const mirror = new THREE.Group()
    mirror.scale.x = -1
    hero.root.add(mirror)
    for (const a of model.children[0]?.userData.arms ?? []) {
      const part = model.getObjectByName(a.node)
      if (!part) continue
      for (const wheel of this.wheels) {
        if (wheel.front !== (a.hub === 'F')) continue
        const node = dress(part.clone(true)),
          at = new THREE.Vector3(...a.at),
          to = new THREE.Vector3(...a.to),
          rest = to.clone().sub(at),
          length = rest.length()
        ;(wheel.side > 0 ? hero.root : mirror).add(node)
        this.list.push({
          name: a.node,
          node,
          wheel,
          at,
          to,
          hub: new THREE.Vector3(Math.abs(wheel.hub.position.x), wheel.y, wheel.hub.position.z),
          turns: !!a.turns,
          share: a.share ?? 1,
          rest: rest.divideScalar(length),
          length
        })
      }
    }
  }
  /** After the wheels have been placed. steer: angle of the front wheels. */
  pose(steer) {
    for (const a of this.list) {
      end.copy(a.to)
      if (a.turns)
        end
          .sub(a.hub)
          .applyAxisAngle(UP, steer * a.wheel.side)
          .add(a.hub)
      // a track rod slides in and out of the body
      start.copy(a.at)
      start.x += end.x - a.to.x
      end.y += (a.wheel.hub.position.y - a.hub.y) * a.share
      const length = reach.subVectors(end, start).length()
      a.node.position.copy(start)
      a.node.quaternion.setFromUnitVectors(a.rest, reach.divideScalar(length))
      a.node.scale.setScalar(length / a.length)
    }
  }
  /** Where the pen lines of an arm, or of what a hub carries, have to be drawn. */
  hosts(name) {
    if (/^brake/.test(name))
      return this.wheels.filter((w) => w.front === (name === 'brake_F') && w.hub.children[1]).map((w) => ({ o: w.hub.children[1] }))
    return this.list.filter((a) => a.name === name).map((a) => ({ o: a.node }))
  }
}
