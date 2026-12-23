// "Pin it to your home screen": a quiet note on the desk. Asks the browser where it can be asked, explains the share sheet on an iPhone, and is gone once it is pinned or waved away.
import { button, el } from './ink.js'
let offer = null,
  tell = null
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  offer = e
  tell?.()
})
addEventListener('appinstalled', () => {
  offer = null
  tell?.()
})
/** iPhones, iPads, and iPads that say they are a Mac. */
export const apple = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const pinned = () =>
    matchMedia('(display-mode: standalone)').matches ||
    (matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement) ||
    navigator.standalone === true,
  SHARE =
    '<svg xmlns="http://www.w3.org/2000/svg" class="way" viewBox="0 0 24 28"><path d="M12 17 L12 2 M7 7 L12 2 L17 7 M8 11 L3 11 L3 26 L21 26 L21 11 L16 11"/></svg>'
export function pinup(ui) {
  const e = el('div', 'pinup')
  e.hidden = true
  const draw = () => {
    e.textContent = ''
    const set = ui.game?.set
    e.hidden = pinned() || set?.seen.pin || !(offer || apple())
    if (e.hidden) return
    const bye = () => {
      set.seen.pin = 1
      ui.game.save({ seen: set.seen })
      draw()
    }
    e.append(
      button(
        `<b>Pin it up</b><small>${offer ? 'keep it on your home screen. works without a signal' : `in the browser's menu: ${SHARE} Share, then Add to Home Screen`}</small>`,
        async () => {
          if (!offer) return
          const o = offer
          offer = null
          o.prompt()
          const r = await o.userChoice.catch(() => null)
          if (r?.outcome === 'accepted') bye()
          else draw()
        },
        {}
      ),
      button('<b>×</b>', bye, { kind: 'bare', cls: 'no', label: 'No thanks' })
    )
  }
  tell = () => {
    draw()
    ui.now?.fit?.()
  }
  e.draw = draw
  return e
}
