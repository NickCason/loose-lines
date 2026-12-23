/* global __SEAL__ */
/**
 * The address of a file from public/. In a built game these files live in a folder named after what is in them, so that a window that is still open never mixes its
 * drawings, sounds and car with those of a newer version. (The code does not need this: Vite puts such a mark in its file names.)
 */
export const file = (path) => (typeof __SEAL__ === 'string' && __SEAL__ ? path.replace(/^(\.\/|\/)?/, (s) => s + __SEAL__ + '/') : path)
