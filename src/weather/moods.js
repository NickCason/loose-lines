/**
 * A sheet in another mood: at night, in the rain, under snow. The map lists them and game.open(id, mode, { mood: 'night' }) opens one:
 *
 *   moods: {
 *     night: {
 *       name: 'Night', line: 'One dry sentence for the menu.',
 *       theme: { … }              laid over the theme of the map (surf: colour by colour)
 *       night: 1, rain: .5 …      how much of each kind of weather there is, 0 to 1: see KEYS in forecast.js
 *       plan: [ … ]               the same, for a mood that changes while you drive: see Forecast
 *       build(w) { … }            more to draw, after the map's own build
 *       movers: { … }             and what makes it move
 *       dark, wash, drops …       colours and shapes of the kinds of weather: see the module of each kind in this folder
 *     }
 *   }
 *
 * Many can be taken from presets.js. A map may say `today: 'rain'`: then that is how it opens when nobody asks for anything (a drawn track, or the sheet of the day). A name it does not have ('plain') always gives the sheet as it is.
 * Page and worker both dress a map this way, so they agree. Without a mood the map comes back untouched, and nothing else in this folder is loaded or run.
 */
export function dress(map, name) {
  name ??= map.today
  const mood = map.moods?.[name]
  if (!mood) return map
  const { theme = {}, build, movers, ...rest } = mood,
    was = map.theme || {},
    // a sheet with a style of its own has a module for ink; then a colour can only mean the pen
    pen = typeof was.ink === 'object' && typeof theme.ink === 'number' ? { ink: was.ink, pen: theme.ink } : {}
  return {
    ...map,
    mood: { id: name, ...rest },
    // a mood that only arrives later starts from the sheet as it always is; src/weather/index.js mixes the two
    plain: was,
    theme: { ...was, ...theme, ...pen, surf: { ...was.surf, ...theme.surf }, ...(rest.plan ? { sun: was.sun } : {}) },
    movers: { ...map.movers, ...movers },
    build: build
      ? (w) => {
          map.build(w)
          build(w)
        }
      : map.build
  }
}
