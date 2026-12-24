/* global __MINE__, __FILES__ */
// The service worker: the game installs itself once, and from then on it plays with no network at all.
// vite.config.js fills in the two names: __FILES__ is every file of this build, __MINE__ a mark made from what is in them.
//
// A version never mixes with the next one. A new worker waits until every window of the old game is shut (so there is no skipWaiting here, on purpose),
// and drawings, sounds and car live in a folder named after their contents (src/core/file.js).
const MINE = __MINE__,
  FILES = __FILES__,
  START = './',
  // Music, cars, the finest pictures and those of every sky: worth having, not worth waiting for. (The light model of the first car comes with the game, so there is always something to drive.)
  BIG = /\.m4a|\/car\/(?!ray_lo|ray_ink)|\/sheets\/[a-z]+-(?!ink\b)[a-z]+\.webp/,
  SOON = /gallery|porto|sumi|works|\/ray/ // of those, what is needed first

/** Asks the server whether the browser's own copy is still good. Without this, a player from before the release would install old files under the new name. */
const sure = (f) => new Request(f, { cache: 'no-cache' })

/** What is big comes afterwards, one after the other, and whatever is missing is tried again on every visit. not: what this device never asks for. */
async function rest(not) {
  const c = await caches.open(MINE),
    big = FILES.filter((f) => BIG.test(f) && !not?.test(f))
  for (const f of [...big.filter((f) => SOON.test(f)), ...big.filter((f) => !SOON.test(f))])
    if (!(await c.match(f))) await c.add(sure(f)).catch(() => {})
}

/** The start page: of the newest version that is here in full. The browser looks for a newer one at every start by itself. */
async function start(request) {
  const next = self.registration.waiting && (await caches.keys()).filter((n) => n.startsWith('loose-lines-') && n !== MINE).pop()
  return (next && (await (await caches.open(next)).match(START))) || (await (await caches.open(MINE)).match(START)) || fetch(request)
}

async function file(request) {
  return (await (await caches.open(MINE)).match(request)) || (await caches.match(request)) || fetch(request)
}

self.addEventListener('install', (e) => e.waitUntil(caches.open(MINE).then((c) => c.addAll(FILES.filter((f) => !BIG.test(f)).map(sure)))))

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
      .then(() => caches.keys())
      .then((all) => Promise.all(all.filter((n) => n.startsWith('loose-lines-') && n !== MINE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  )
)

self.addEventListener('message', (e) => {
  if (e.data?.rest) e.waitUntil(rest(e.data.not))
})

self.addEventListener('fetch', (e) => {
  const r = e.request,
    here = new URL(START, self.location.href),
    url = new URL(r.url)
  if (r.method !== 'GET' || url.origin !== here.origin || !url.pathname.startsWith(here.pathname)) return
  if (r.mode !== 'navigate') e.respondWith(file(r))
  else if (url.pathname === here.pathname || url.pathname === here.pathname + 'index.html') e.respondWith(start(r))
})
