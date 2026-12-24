// Every sheet by name. Explicit, so the page and the worker always agree.
export const MODS = {
  porto: () => import('./porto.js'),
  sumi: () => import('./sumi.js'),
  works: () => import('./works.js'),
  fridge: () => import('./fridge.js'),
  blackout: () => import('./blackout.js'),
  margins: () => import('./margins.js'),
  quiet: () => import('./quiet.js'),
  issue: () => import('./issue.js'),
  gallery: () => import('./gallery.js'),
  studio: () => import('./studio.js'),
  night: async () => {
    const m = (await import('./test.js')).default
    return {
      default: {
        ...m,
        id: 'night',
        theme: {
          medium: 2,
          sun: [0.45, 0.7, 0.55],
          paper: 0x1c4687,
          ink: 0xe9f1fb,
          dry: 0x173a74,
          haze: 0x24508f,
          glow: 0xffb347,
          skyTop: 0x123063,
          skyLow: 0x2b5a9b,
          shade: 0x0f2a57,
          hatch: [8, 0.5, 0.9, 0],
          wash: [0.42, 0.2, 0.3, 1],
          surf: { asphalt: 0x3f6fae, cobble: 0x4a78b0, grass: 0x2f6a9c, concrete: 0x4b7ab8 },
          fog: [120, 420],
          bleed: 1.2,
          edge: 0.15,
          grain: 0.12,
          vignette: 0.6,
          envTop: 0x0f2a57,
          envLow: 0x6f9bd8,
          envGround: 0x16386e
        }
      }
    }
  },
  test: () => import('./test.js'),
  sampler: () => import('./sampler.js')
}
/** A sheet by its name. Any other name is a recipe: a track that somebody drew (drawn.js). */
export const find = async (id) => (Object.hasOwn(MODS, id) ? (await MODS[id]()).default : (await import('./drawn.js')).sheet(id))
