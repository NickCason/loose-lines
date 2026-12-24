/* global __MINE__, __FILES__ */
// The service worker: the game installs itself once, and from then on it plays with no network at all.
// vite.config.js fills in the two names: __FILES__ is every file of this build, __MINE__ a mark made from what is in them.
//
// A version never mixes with the next one: code has its contents in its name, drawings, sounds and car live in a folder named after theirs (src/core/file.js),
// and what a window of an older version may still ask for stays here until that window is shut. So a new worker takes over as soon as everything of it is here.
// (If it waited instead, somebody who only ever loads the page again and never shuts it would keep the old game: Firefox does not tell the old worker that
// there is another one behind it.)
const MINE = __MINE__,
  FILES = __FILES__,
  START = './',
  SLIPS = 'loose-slips',
  // Music, cars, the finest pictures and those of every sky: worth having, not worth waiting for. (The light model of the first car comes with the game, so there is always something to drive.)
  BIG = /\.m4a|\/car\/(?!ray_lo|ray_ink)|\/sheets\/[a-z]+-(?!ink\b)[a-z]+\.webp/,
  SOON = /gallery|porto|sumi|works|\/ray/ // of those, what is needed first

/** Asks the server whether the browser's own copy is still good. Without this, a player from before the release would install old files under the new name. */
const sure = (f) => new Request(f, { cache: 'no-cache' }),
  versions = async () => (await caches.keys()).filter((n) => n.startsWith('loose-lines-'))

// For every version there are two slips of paper with the time on them: './begun/...', when it began to move in, and './whole/...', when everything of it was
// there. They lie in a cache of their own: whoever looks into one that is just being filled may have to wait until it is full.
const note = async (what, n) => (await caches.open(SLIPS)).put(`./${what}/${n}`, new Response(String(Date.now()))),
  when = async (what, n) => +((await (await caches.match(`./${what}/${n}`, { cacheName: SLIPS }))?.text()) || 0)

/** What is big comes afterwards, one after the other, and whatever is missing is tried again on every visit. not: what this device never asks for. */
async function rest(not) {
  const c = await caches.open(MINE),
    big = FILES.filter((f) => BIG.test(f) && !not?.test(f))
  for (const f of [...big.filter((f) => SOON.test(f)), ...big.filter((f) => !SOON.test(f))])
    if (!(await c.match(f))) await c.add(sure(f)).catch(() => {})
}

/** The start page: of the newest version that is here in full. The browser looks for a newer one at every start by itself. */
async function start(request) {
  let best = MINE,
    at = 0
  for (const n of await versions()) {
    const since = await when('whole', n)
    if (since > at) [best, at] = [n, since]
  }
  return (await caches.match(START, { cacheName: best })) || fetch(request)
}

/** Anything else: of this version, or of any other that is here in full, for a window of that one may be open. */
async function file(request) {
  const mine = await caches.match(request, { cacheName: MINE })
  if (mine) return mine
  for (const n of await versions()) {
    const f = n !== MINE && (await when('whole', n)) && (await caches.match(request, { cacheName: n }))
    if (f) return f
  }
  return fetch(request)
}

/** What is left of older versions goes, once a window of this one is the only window there is. (Only of older ones: a newer one may just be moving in.) from: a piece of the code of the window that asks. */
async function tidy(from) {
  if (!from || !(await caches.match(from, { cacheName: MINE }))) return
  if ((await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).length > 1) return
  const slips = await caches.open(SLIPS),
    mine = await when('begun', MINE)
  for (const n of await versions()) {
    if (n === MINE || (await when('begun', n)) >= mine) continue
    await caches.delete(n)
    for (const what of ['begun', 'whole']) await slips.delete(`./${what}/${n}`)
  }
}

self.addEventListener('install', (e) =>
  e.waitUntil(
    (async () => {
      await note('begun', MINE)
      const c = await caches.open(MINE)
      // One answer that gets lost must not undo the whole of it: what is still missing is asked for again
      for (let go = 1, missing; ; go++) {
        missing = []
        for (const f of FILES) if (!BIG.test(f) && !(await c.match(f))) missing.push(sure(f))
        try {
          await c.addAll(missing)
          break
        } catch (err) {
          if (go === 3) throw err
          await new Promise((ok) => setTimeout(ok, 1000 * go))
        }
      }
      await note('whole', MINE)
      // The versions of 23 December 2026 have no slips. They look for a worker that is waiting, and not before their first picture is up; and in Firefox they do
      // not find the new start page even then. So this one waits a little for them, and puts its start page in their way. (May go when nobody has them any more)
      let old = false
      for (const n of await versions()) {
        if (await when('begun', n)) continue
        old = true
        await (await caches.open(n)).put(START, await c.match(START))
      }
      if (old) setTimeout(() => self.skipWaiting(), 12e3)
      else self.skipWaiting()
    })()
  )
)

self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .open(MINE)
      .then(async (c) => {
        for (const f of FILES) {
          const had = BIG.test(f) && (await caches.match(f))
          if (had) await c.put(f, had).catch(() => {})
        }
      }) // same mark, same file: no need to fetch the music again
      .then(() => self.clients.claim())
  )
)

let busy = null
self.addEventListener('message', (e) => {
  if (e.data?.go) self.skipWaiting()
  if (e.data?.rest)
    e.waitUntil(
      (busy ??= tidy(e.data.from)
        .then(() => rest(e.data.not))
        .finally(() => (busy = null)))
    )
})

self.addEventListener('fetch', (e) => {
  const r = e.request,
    here = new URL(START, self.location.href),
    url = new URL(r.url)
  if (r.method !== 'GET' || url.origin !== here.origin || !url.pathname.startsWith(here.pathname)) return
  if (r.mode !== 'navigate') e.respondWith(file(r))
  else if (url.pathname === here.pathname || url.pathname === here.pathname + 'index.html') e.respondWith(start(r))
})
