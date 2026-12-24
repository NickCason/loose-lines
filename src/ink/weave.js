/**
 * A sheet may bring a style of its own: theme.ink, an object with pieces of shader (docs/INK.md). `//:name` marks the places in the shared shaders where a piece goes in.
 * To everybody else those marks are comments.
 */
export const weave = (source, ink) => (ink ? source.replace(/^[ \t]*\/\/:(\w+)$/gm, (_, name) => ink[name] ?? '') : source)
