// Your own wall in the museum: small copies of the drawings you have finished, newest first. A dozen at most, some thirty kilobytes each, in this browser and nowhere else.
const KEY = 'loose-lines-wall',
  ROOM = 12
export const PAGE = [288, 360]

/** What hangs there: { page: which revision, id: the sheet, mode, stamp, kept: the player asked for it, src: a small JPEG } */
export function pages() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || []
  } catch {
    return []
  }
}
/** Hang a finished drawing (a canvas). When the wall is full, the oldest one that nobody asked to keep comes down. */
export function hang(drawing, { page, id, mode, stamp, kept = false }) {
  const c = document.createElement('canvas'),
    [w, h] = PAGE
  c.width = w
  c.height = h
  const x = c.getContext('2d')
  x.imageSmoothingQuality = 'high'
  x.drawImage(drawing, 0, 0, w, h)
  const old = pages(),
    list = [
      { page, id, mode, stamp, kept: kept || !!old.find((p) => p.page === page)?.kept, src: c.toDataURL('image/jpeg', 0.8) },
      ...old.filter((p) => p.page !== page)
    ]
  while (list.length) {
    if (list.length <= ROOM)
      try {
        localStorage.setItem(KEY, JSON.stringify(list))
        return
      } catch {
        /* no room left in this browser: one picture less */
      }
    let i = list.length - 1
    while (i > 0 && list[i].kept) i--
    list.splice(i || list.length - 1, 1)
  }
}
export const clear = () => {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* nothing was kept, so there is nothing to take down */
  }
}
