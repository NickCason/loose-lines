// Gold nibs: five hidden on every sheet. A small row of five, the found ones in gold.
export const FIVE = 5
/** One pen nib, point down. */
export const nib = (on, cls = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" class="nibby${on ? ' got' : ''} ${cls}" viewBox="0 0 20 31" aria-hidden="true"><path class="metal" d="M10 30 Q8.6 24 3.4 15 Q1.6 9 5.8 2 L14.2 2 Q18.4 9 16.6 15 Q11.4 24 10 30Z"/><path class="shine" d="M6.6 5.4 Q4.7 9.6 5.9 13.6"/><path class="slit" d="M10 29 L10 14.6 M8.3 12.6 A1.7 1.9 0 1 0 11.7 12.6 A1.7 1.9 0 1 0 8.3 12.6 M5.2 2.2 L14.9 1.8"/></svg>`
/** have: how many of the five */
export const row = (have, of = FIVE) => Array.from({ length: of }, (_, i) => nib(i < have)).join('')
/** How many a player has on one sheet. */
export const got = (set, id) => new Set(set?.nibs?.[id]).size
