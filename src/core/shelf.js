import * as THREE from 'three'
import { hashStr } from './math.js'

/**
 * Shaders that have been translated once stay translated. three.js throws a program away as soon as no material uses it any more, and a sheet that is closed takes all its materials with it; in some browsers the next visit would then cost the same five to ten seconds again.
 * So a bare copy of every material (the text only, no pictures, nothing to draw) is put on this shelf. There is room for so many sheets; the one that was not opened for the longest time makes way.
 */
export class Shelf {
  constructor(gl, room = 5) {
    this.gl = gl
    this.room = room
    this.sheets = new Map() // name: { what it needs: a material }
    this.shape = new THREE.BufferGeometry()
    this.eye = new THREE.Camera()
  }
  /** name: the sheet, scenes: everything it draws. */
  keep(name, scenes) {
    if (!this.gl.compile) return
    const had = this.sheets.get(name) || new Map(),
      fresh = new THREE.Scene()
    this.sheets.delete(name)
    this.sheets.set(name, had) // the last one in the row is the latest
    for (const s of scenes)
      s.traverse((o) => {
        for (const m of [o.material].flat()) {
          if (!m?.isShaderMaterial) continue
          const { vertexShader, fragmentShader, defines, glslVersion } = m,
            text = hashStr(vertexShader) + '.' + hashStr(fragmentShader) + JSON.stringify(defines)
          if (had.has(text)) continue
          const copy = new m.constructor({ vertexShader, fragmentShader, defines, glslVersion })
          had.set(text, copy)
          fresh.add(new THREE.Mesh(this.shape, copy))
        }
      })
    if (fresh.children.length) this.gl.compile(fresh, this.eye)
    while (this.sheets.size > this.room) {
      const [old, all] = this.sheets.entries().next().value
      for (const m of all.values()) m.dispose()
      this.sheets.delete(old)
    }
  }
}
