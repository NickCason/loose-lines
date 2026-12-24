// The Back button of a phone, and links that arrive while the game is open.
import test from 'node:test'
import assert from 'node:assert/strict'

/** A browser's list of steps, as far as it matters here. safari: a step also answers to the address it was made with. */
function browser(address = '/', { safari = false } = {}) {
  const L = [{ state: null, url: address, first: address }],
    ears = {},
    say = (e) => (ears[e] || []).forEach((f) => f({ state: e === 'popstate' && !fresh ? L[i].state : null }))
  let i = 0,
    fresh = false
  const go = (k) => {
      if (i + k < 0) return void (B.gone = true)
      if (i + k >= L.length) return
      const was = L[i].url
      i += k
      say('popstate')
      if (L[i].url !== was) say('hashchange')
    },
    B = {
      gone: false,
      get steps() {
        return L.length
      },
      get url() {
        return L[i].url
      },
      /** Somebody opens a link in this window: the same address again takes the place of the step it is on. */
      open(url) {
        const was = L[i].url
        if (safari && url === L[i].first) L[i].url = url
        else if (url === was) L[i] = { state: null, url, first: url }
        else {
          L.splice(i + 1, Infinity, { state: null, url, first: url })
          i++
        }
        fresh = true
        say('popstate')
        fresh = false
        if (url !== was) say('hashchange')
      },
      back: () => go(-1),
      forward: () => go(1)
    }
  globalThis.addEventListener = (e, f) => (ears[e] ||= []).push(f)
  globalThis.history = {
    get state() {
      return L[i].state
    },
    pushState(state, _, url = L[i].url) {
      L.splice(i + 1, Infinity, { state, url, first: url })
      i++
    },
    replaceState(state, _, url = L[i].url) {
      Object.assign(L[i], { state, url })
    },
    back: () => go(-1)
  }
  return B
}
const { Steps } = await import('../src/ui/steps.js')
/** Screens on top of each other; the one at the bottom is the front door. */
function game() {
  const G = { pile: ['wall'], heard: [] }
  G.steps = new Steps({
    atDoor: () => G.pile.length === 1,
    back: () => G.pile.pop(),
    link: () => {
      G.heard.push(B.url)
      if (/#line/.test(B.url)) G.lay('slip')
    }
  })
  G.lay = (name) => {
    G.pile.push(name)
    G.steps.mark()
  }
  /** The button on the glass that says "not now". */
  G.off = () => G.pile.pop()
  return G
}
let B

test('Back goes one screen back, and out only from the front door', () => {
  B = browser()
  const G = game()
  G.lay('picture')
  G.lay('race')
  B.back()
  assert.deepEqual([G.pile, B.gone], [['wall', 'picture'], false])
  B.back()
  assert.deepEqual([G.pile, B.gone], [['wall'], false])
  B.back()
  assert.equal(B.gone, true, 'one press at the front door is enough')
})
test('a link is not the Back button', () => {
  for (const [under, presses] of [
    [[], 2],
    [['race', 'pause'], 4]
  ]) {
    B = browser()
    const G = game()
    for (const name of under) G.lay(name)
    B.open('/#line=abc')
    assert.deepEqual([G.pile, G.heard], [['wall', ...under, 'slip'], ['/#line=abc']], 'heard once, and nothing below it is lost')
    for (let k = 0; k < presses; k++) {
      assert.equal(B.gone, false)
      B.back()
    }
    assert.deepEqual([G.pile, B.gone, G.heard.length], [['wall'], true, 1], 'no press without an effect')
  }
})
test('the same link twice, and two links in a row', () => {
  for (const safari of [false, true])
    for (const taken of [false, true]) {
      B = browser('/', { safari })
      const G = game(),
        off = () => {
          G.off()
          if (taken) history.replaceState(history.state, '', '/') // the slip takes the link out of the address when it goes
        }
      B.open('/#line=abc')
      off()
      B.open('/#line=abc')
      assert.deepEqual([G.pile, G.heard.length], [['wall', 'slip'], 2])
      B.open('/#line=xyz')
      assert.equal(G.heard.length, 3)
      off()
      off()
      B.back()
      assert.equal(B.gone, true, 'however many steps there are: at the front door one press is enough')
    }
})
test('an address that says nothing changes nothing', () => {
  B = browser()
  const G = game()
  G.lay('race')
  B.open('/#nonsense')
  assert.deepEqual([G.pile, B.gone], [['wall', 'race'], false])
})
test('a page that was opened through a link', () => {
  B = browser('/#line=abc')
  const G = game()
  assert.deepEqual(G.heard, [], 'main.js asks for that one')
  G.lay('slip')
  history.replaceState(history.state, '', '/')
  G.off()
  B.back()
  assert.deepEqual([G.heard, B.gone], [[], true], 'and Back does not bring it up again')
})
test('Forward does nothing, and a reload loses nothing', () => {
  B = browser()
  let G = game()
  G.lay('picture')
  B.back()
  B.forward()
  assert.deepEqual([G.pile, B.gone], [['wall'], false])
  G = game() // the page is loaded again, on the step it was on
  G.lay('picture')
  assert.equal(B.steps, 2)
})
