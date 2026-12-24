// Every drawing needs a title. If nobody gives it one, it gets one of these: from what the line does, said the way galleries say it.
import { rng } from '../../core/math.js'

const ANY = [
    'Somebody’s Shoelace',
    'A Knot in the Handkerchief',
    'Directions from a Cousin',
    'The Scenic Mistake',
    'It Looked Shorter on Paper',
    'Where the Pencil Slipped',
    'An Argument with a Compass',
    'Map of a Daydream',
    'Road by Committee',
    'What the Cat Did to the Wool',
    'Left, Left, Other Left',
    'Signature of a Nervous Man',
    'A Short History of Corners',
    'The Plumber’s Diagram',
    'Straight On, Roughly',
    'Untitled, with Tyres',
    'Study for a Detour',
    'The Dog Walked Me',
    'Spaghetti, al Dente',
    'Notes on Getting Lost',
    'As the Dizzy Crow Flies',
    'The Long Way to the Kitchen',
    'Doodle, Load-Bearing',
    'Found on a Napkin',
    'Phone Call, Forty Minutes',
    'Second Thoughts, in Ink'
  ],
  NONE = [
    'Not a Bridge in Sight',
    'Once Around the Subject',
    'Home Again, Eventually',
    'No Shortcuts, Officially',
    'A Circle, if You Squint',
    'Round and Round We Went'
  ],
  ONE = ['Over, and Also Under', 'One Bridge Too Few', 'We Have Been Here Before', 'Mind Your Own Head', 'Crossing Myself'],
  MANY = [
    'Two Bridges and a Grudge',
    'Over and Over and Under',
    'The Knitting Pattern',
    'Untie Before Use',
    'Whose Road Is This Anyway',
    'It Made Sense at the Time'
  ],
  LONG = ['Bring Sandwiches', 'The Long and the Short of It', 'Are We There Yet'],
  BENDY = ['Mostly Elbows', 'Corners, Assorted', 'The Wriggle Room', 'Nothing Is Straight Here']
/** plan: the plan of the line (line.js). turn: any whole number; the same number gives the same title, and the next one another. */
export function title(plan, turn) {
  const r = rng(11),
    n = plan.X.length,
    long = plan.d * plan.P.length,
    pool = [
      ...ANY,
      ...(n === 0 ? NONE : n === 1 ? ONE : MANY),
      ...(long > 1430 ? LONG : []),
      ...(plan.X.length === 0 && long > 1200 ? BENDY : [])
    ]
  // always shuffled the same way: so counting through it brings every title once before any comes back
  for (let i = pool.length - 1; i > 0; i--) {
    const j = r.int(0, i)
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool[((turn % pool.length) + pool.length) % pool.length]
}
