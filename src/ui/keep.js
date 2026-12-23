// Handing a picture or a film over: the share sheet on phones, a download everywhere else.
import { NAME } from './name.js'
export async function keep(canvas, what, type = 'image/png') {
  return hand(await new Promise((k) => canvas.toBlob(k, type, 0.93)), what, type === 'image/png' ? 'png' : 'jpg')
}
/** A file into somebody's hands. True when it was taken. */
export async function hand(blob, what, ext) {
  const name = `${NAME.join('-')}-${what}.${ext}`.toLowerCase().replace(/[^a-z0-9.]+/g, '-'),
    file = new File([blob], name, { type: blob.type.split(';')[0] })
  try {
    if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ files: [file], title: NAME.join(' ') })
      return true
    }
  } catch (e) {
    if (e.name === 'AbortError') return false
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 20000)
  return true
}
/** One or two fingers, or a mouse and its wheel, on an element. on: { turn(dx, dy), zoom(factor), tap(), hold(down) } */
export function handle(e, on) {
  const P = new Map()
  let far = 0,
    moved = 0,
    t0 = 0
  e.addEventListener(
    'pointerdown',
    (v) => {
      if (v.pointerType === 'mouse' && v.button) return
      v.preventDefault()
      try {
        e.setPointerCapture(v.pointerId)
      } catch {
        /* fine */
      }
      P.set(v.pointerId, [v.clientX, v.clientY])
      if (P.size === 1) {
        moved = 0
        t0 = performance.now()
        on.hold?.(true)
      } else moved = 99
      far = spread()
    },
    { passive: false }
  )
  e.addEventListener('pointermove', (v) => {
    const q = P.get(v.pointerId)
    if (!q) return
    const dx = v.clientX - q[0],
      dy = v.clientY - q[1]
    q[0] = v.clientX
    q[1] = v.clientY
    if (P.size > 1) {
      const s = spread()
      if (far > 0 && s > 0) on.zoom(far / s)
      far = s
      on.turn(dx / 2, dy / 2)
    } else {
      moved += Math.abs(dx) + Math.abs(dy)
      on.turn(dx, dy)
    }
  })
  const up = (v) => {
      if (!P.delete(v.pointerId)) return
      far = spread()
      if (!P.size) {
        on.hold?.(false)
        if (moved < 9 && performance.now() - t0 < 400 && v.type === 'pointerup') on.tap?.(v)
      }
    },
    spread = () => {
      if (P.size < 2) return 0
      const [a, b] = [...P.values()]
      return Math.hypot(a[0] - b[0], a[1] - b[1])
    }
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, up)
  e.addEventListener(
    'wheel',
    (v) => {
      v.preventDefault()
      on.zoom(Math.exp(Math.max(-60, Math.min(60, v.deltaY)) * 0.0022))
    },
    { passive: false }
  )
  for (const n of ['touchstart', 'contextmenu'])
    e.addEventListener(
      n,
      (v) => {
        if (v.cancelable) v.preventDefault()
      },
      { passive: false }
    )
}
