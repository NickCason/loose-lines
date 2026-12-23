// The ground of The Works: one flat yard with its feet in the harbour.
export const QUAY = -13,
  HEAD = 52 // the quay wall runs along x = -13; north of z = 52 the wharf head sticks out
export const quayX = (z) => (z > HEAD ? -46 : QUAY)
export const height = (x, z) => (x < quayX(z) ? -2.6 : -0.1)
export function surface(x, z) {
  if (x < quayX(z)) return 'water'
  if (z > 44 && z < 132 && x < 138) return 'concrete' // the apron
  if (x < 32) return 'concrete'
  return 'gravel'
}
