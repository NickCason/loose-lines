import { Game } from './game.js'
import { UI } from './ui/index.js'
import { invited } from './ui/draw.js'
import { GameAudio } from './audio/index.js'
const first = document.getElementById('first') // what index.html says until somebody else can
if (first?.className === 'lost') throw new Error(first.textContent) // the styles have not come, and it has said so
const Q = new URLSearchParams(location.search),
  audio = Q.has('mute') ? null : new GameAudio(),
  ui = new UI(document.getElementById('ui'))
first?.remove()
let game
try {
  game = new Game(document.getElementById('page'), ui, audio)
} catch (e) {
  ui.show('torn', { never: true }) // nothing can be drawn here at all: then somebody has to say so
  throw e
}
window.game = game
if (audio) {
  const wake = () => audio.unlock().then(() => game.save())
  for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true, capture: true }) // before a menu keeps the key to itself
}
// Apple forgets the leave to feel the tilt of the phone as soon as the game is closed, and gives it only during a touch
addEventListener(
  'touchend',
  () => {
    if (game.set.tilt)
      window.DeviceOrientationEvent?.requestPermission?.()
        .then((a) => a === 'granted' || game.save({ tilt: false }))
        .catch(() => {})
  },
  { once: true, passive: true, capture: true }
)
game.start()
if (Q.has('bot')) game.autopilot = true
if (Q.has('map') || Q.has('little')) {
  await game.open(Q.get('map') || 'fridge', Q.get('mode') || 'race', {
    mood: Q.get('mood'),
    little: Q.has('little'),
    two: Q.has('two') && (Q.get('two') ? { layout: Q.get('two') } : true)
  })
  if (Q.has('skip')) game.session.skip = true
} else if (!ui.invite(invited())) await ui.begin(game) // unless somebody sent a drawing, or a lap
audio?.ahead()
// Now that the first picture is up: install, and fetch the big files behind the player's back
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const S = navigator.serviceWorker
  /** A newer version may be here in full already. If nobody has touched anything yet, show it now; otherwise it is there at the next start. */
  const renew = async () => {
    if (!S.controller) return
    let newest = null,
      at = 0
    for (const n of await caches.keys()) {
      const since = +((await (await caches.match('./whole/' + n, { cacheName: 'loose-slips' }))?.text()) || 0) // see sw.js
      if (since > at) [newest, at] = [n, since]
    }
    if (!newest || (await caches.match(import.meta.url, { cacheName: newest }))) return // this is the one
    if (!ui.untouched || sessionStorage.getItem('renewed') === newest) return
    sessionStorage.setItem('renewed', newest) // once for every version is enough, whatever happens
    location.reload()
  }
  // Phones drive the light models, computers the fine ones. And whoever has asked their browser to save data gets nothing they have not opened.
  const not = matchMedia('(pointer: coarse)').matches ? /\/car\/[a-z]+\.glb/ : /_lo\.glb/,
    rest = (w) => navigator.connection?.saveData || w?.postMessage({ rest: true, not, from: import.meta.url })
  // A new worker takes over as soon as everything of it is here. It may have done so before this line
  S.addEventListener('controllerchange', () => {
    rest(S.controller)
    renew().catch(() => {})
  })
  S.register('./sw.js')
    .then((r) => {
      r.waiting?.postMessage({ go: true })
      r.update().catch(() => {}) // the browser would look by itself, but it takes its time
      return renew()
    })
    .catch(() => {})
  S.ready.then((r) => rest(r.active))
}
