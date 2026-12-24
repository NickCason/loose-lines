/**
 * Weather is a style laid over a style (docs/INK.md): each kind brings pieces of shader for the same marks, and they are put behind those of the sheet.
 * A sheet with a style of its own may answer for itself: `weather: { rain: { …pieces }, snow: null }` in its module replaces a kind, or refuses it.
 */
const BEHIND = [
    'head',
    'vertex',
    'hatch',
    'fillVertex',
    'fillVertexEnd',
    'fillEnd',
    'lineVertex',
    'lineWidth',
    'linePress',
    'line',
    'lineEnd',
    'groundEnd',
    'roadEnd',
    'skyEnd',
    'pageWash',
    'pageEnd',
    'mirror'
  ],
  /** Colour is watered down before the sheet's own style gets hold of it: that one may leave early. */
  BEFORE = ['drawn'],
  /** These change a finished material, one after the other. */
  HANDS = ['marks', 'puffs', 'splinters', 'words']

/** base: the style of the sheet, if it has one. kinds: { night: { …pieces }, … }. more: defines, uniforms(), frame(page, camera) before the sheet is drawn, wash(page, camera) before the page is, mirrored(). */
export function overlay(base, kinds, more) {
  const own = Object.entries(kinds)
      .map(([k, pieces]) => (base?.weather && k in base.weather ? base.weather[k] : pieces))
      .filter(Boolean),
    out = { ...base }
  // what a style brings as `last` is not covered by any weather: black ink on fresh snow
  for (const k of BEHIND)
    out[k] = [base?.last?.[k] ? '' : base?.[k], ...own.map((p) => p[k]), base?.last?.[k]].filter(Boolean).join('\n') || undefined
  for (const k of BEFORE) out[k] = [...own.map((p) => p[k]), base?.[k]].filter(Boolean).join('\n') || undefined
  for (const k of HANDS) {
    const all = [base?.[k], ...own.map((p) => p[k])].filter(Boolean)
    if (all.length) out[k] = (mat, page) => all.forEach((f) => f(mat, page))
  }
  out.defines = { ...base?.defines, ...more.defines }
  out.uniforms = (...a) => ({ ...base?.uniforms?.(...a), ...more.uniforms(...a) })
  out.mirrored = (...a) => {
    base?.mirrored?.(...a)
    more.mirrored(...a)
  }
  out.wash = (page, camera) => {
    base?.wash?.(page, camera)
    more.wash(page, camera)
  }
  out.frame = (page, camera) => {
    base?.frame?.(page, camera)
    more.frame(page, camera)
  }
  return out
}
