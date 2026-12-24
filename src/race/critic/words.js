/**
 * What an art critic says about a drive, whatever the sheet. Plain words: whoever reads this may be nine, and may be reading it in their second language.
 *
 * WORDS: { by, topics, but, yet, closers, verdicts }. Topics are the things worth writing about. Each has
 *   id
 *   good      praise, or not
 *   if(K)     true if there is anything to say at all. K: the facts (facts.js), and the words of the sheet (sheets.js): thing { one, many, n }, star, paint, painted, blank, wet
 *   weight(K) how unusual it is
 *   seldom    true for what happens in nearly every drive: it is only mentioned now and then
 *   heads     headlines
 *   say       sentences. One that is only true sometimes is { if, say }. Every number comes from the facts, rounded so that it is never too much
 */
const FEW = 'no one two three four five six seven eight nine ten eleven twelve'.split(' '),
  NTH = ' first second third fourth fifth sixth seventh eighth'.split(' '),
  many = (n) => n > 1
/** Small numbers as words, as papers do. */
export const num = (n) => FEW[n] ?? String(n),
  cap = (t) => t[0].toUpperCase() + t.slice(1),
  some = (n, one, more = one + 's') => `${num(n)} ${n === 1 ? one : more}`,
  secs = (s) => some(Math.floor(s), 'second'),
  times = (n) => (n === 1 ? 'once' : n === 2 ? 'twice' : num(n) + ' times'),
  percent = (k) => Math.round(k * 100) + ' percent',
  nth = (n) => NTH[n] || 'somewhere'
const over = (s) => (s < 2 ? 'more than a second' : 'more than ' + secs(s))

const TOPICS = [
  // ---- sideways
  {
    id: 'gold',
    good: true,
    if: (K) => K.gold >= 2.5,
    weight: (K) => 2.6 + K.gold * 0.45,
    heads: [
      (K) => `${cap(secs(K.gold))} of gold`,
      'Sideways, and proud of it',
      'Held, and held, and held',
      'A slide worth a frame',
      'Nobody breathed',
      'It leans, and it shines',
      'I put down my tea',
      'Gold, with tyres on it'
    ],
    say: [
      (K) => `The car stayed in the gold for ${secs(K.gold)}. I own paintings that hold still for less.`,
      (K) => `One slide holds the gold for ${secs(K.gold)}. I timed it, and then I had to sit down.`,
      (K) => `There are ${secs(K.gold)} of pure gold in here. The man next to me forgot his sandwich.`,
      (K) => `${cap(secs(K.gold))} in the gold, in one go! That was my exclamation mark for this year.`,
      (K) => `I counted ${secs(K.gold)} in the gold, and I count slowly.`,
      (K) => `For ${secs(K.gold)} the car was exactly as sideways as it should be. I have waited a long time for that.`,
      (K) => `The best part is ${secs(K.gold)} long, and it is made of gold.`,
      (K) => `The artist found the gold and stayed in it for ${secs(K.gold)}, like a cat on a warm car.`,
      (K) => `In the middle of it all there are ${secs(K.gold)} of gold. I saw a guard smile. They are not allowed to.`,
      (K) => `Look for the long golden slide. It lasts ${secs(K.gold)}, and I would not cut any of it.`,
      {
        if: (K) => K.gold >= 5,
        say: (K) => `Most people look at a painting for three seconds. This slide stayed in the gold for ${secs(K.gold)}.`
      }
    ]
  },
  {
    id: 'slide',
    good: true,
    if: (K) => K.slide >= 4 && K.slide > K.gold + 1.5,
    weight: (K) => 1.6 + K.slide * 0.3,
    heads: [
      'Mostly sideways',
      'The long way round',
      'Why drive straight?',
      'A corner, and then some',
      'It leans. I like it.',
      'Sideways is a direction',
      'Crabs would clap'
    ],
    say: [
      (K) => `The longest slide takes ${secs(K.slide)}. Straight on would have been quicker, and nobody would have looked.`,
      (K) => `${cap(secs(K.slide))} sideways in one go. Crabs do this too, but with less colour.`,
      (K) => `One slide goes on for ${secs(K.slide)}. I looked at my watch, and then I looked at the slide again.`,
      (K) => `One slide lasts ${secs(K.slide)}. It has a beginning, a middle and an end, like a good story.`,
      (K) => `For ${secs(K.slide)} the driver looked out of the side window. It was the right window.`,
      (K) => `The artist takes ${secs(K.slide)} for a single slide. One should not hurry such things.`,
      (K) => `Somewhere a tyre is asking for a holiday. The longest slide takes ${secs(K.slide)}.`,
      (K) => `The car goes sideways for ${secs(K.slide)}, and the paper does not complain.`,
      (K) => `I have seen buses turn faster. This slide takes ${secs(K.slide)} because it wants to.`
    ]
  },
  {
    id: 'straight',
    if: (K) => K.slide < 1.6 && K.secs > 40 && K.mode !== 'trace',
    weight: () => 3.4,
    heads: ['Very straight', 'Forwards, again', 'I was promised a slide', 'A ruler could do this'],
    say: [
      'The car goes forwards nearly all the time. That is allowed. I only say that I noticed.',
      'I waited for a long slide. I am still waiting. Somebody has brought me a blanket.',
      'There is hardly a slide in it. The tyres look well rested.',
      'This is a very straight piece of work. I like a line that forgets where it was going.'
    ]
  },
  {
    id: 'circles',
    good: true,
    if: (K) => K.circles > 0,
    weight: (K) => 2.8 + K.circles * 0.4,
    heads: ['Once round, please', 'The car looked back', 'A circle, drawn by hand'],
    say: [
      { if: (K) => K.circles === 1, say: 'Once the car turned all the way round, to see where it had been.' },
      { if: (K) => many(K.circles), say: (K) => `The car turned all the way round ${times(K.circles)}. I felt it in my stomach.` },
      'It is very hard to draw a circle by hand. The artist did it with a car.',
      'At one point the car goes round in a circle. It is quite right. The view was good on all sides.'
    ]
  },
  // ---- what was hit
  {
    id: 'thing',
    if: (K) => K.thing,
    weight: (K) => 2.8 + Math.min(3, K.thing.n * 0.28),
    heads: [
      (K) => `Concerning the ${K.thing.many}`,
      (K) => `Who moved the ${K.thing.many}?`,
      (K) => `A bad day for ${K.thing.many}`,
      (K) => `What did the ${K.thing.many} do?`,
      (K) => `The ${K.thing.many}: a short story`,
      (K) => `${cap(num(K.thing.n))} ${K.thing.many} fewer`,
      (K) => `Mind the ${K.thing.many}`,
      (K) => `Goodbye, ${K.thing.many}`
    ],
    say: [
      { if: (K) => K.thing.n === 2, say: (K) => `The artist hit two ${K.thing.many}. One is an accident. Two is a style.` },
      {
        if: (K) => K.thing.n > 2 && K.thing.n < 13,
        say: ({ thing: t }) => `The artist hit ${num(t.n)} ${t.many}. One is an accident. Two is a style. ${cap(num(t.n))} is a hobby.`
      },
      ({ thing: t }) => `There are ${num(t.n)} fewer ${t.many} than this morning. I counted twice.`,
      ({ thing: t }) => `What is it about ${t.many}? The artist went through ${num(t.n)} of them.`,
      {
        if: (K) => K.thing.n < 13,
        say: ({ thing: t }) => `${cap(num(t.n))} ${t.many} did not survive the drawing. They had small parts, but they played them well.`
      },
      ({ thing: t }) => `Somebody will have to draw ${num(t.n)} new ${t.many}. It will not be me.`,
      ({ thing: t }) => `The artist and the ${t.many} do not get on. So far it is ${num(t.n)} to nothing.`,
      ({ thing: t }) => `Of the ${t.many} I will say only this: ${num(t.n)} of them can fly now.`,
      ({ thing: t }) => `As a rule, a drawing does not get better when one hits ${num(t.n)} ${t.many}. This one did.`,
      ({ thing: t }) => `I do not like ${t.many} much either. But I have never told ${num(t.n)} of them so clearly.`,
      { if: (K) => K.thing.n > 4, say: ({ thing: t }) => `One does not hit ${num(t.n)} ${t.many} by accident. I respect that.` }
    ]
  },
  {
    id: 'star',
    if: (K) => K.star,
    weight: () => 4.3,
    heads: [(K) => `What happened to ${K.star}?`, (K) => `In memory of ${K.star}`, 'There was only one', (K) => `Goodbye to ${K.star}`],
    say: [
      (K) => `${cap(K.star)} was hit. There is only one. There was only one.`,
      (K) => `I came to see ${K.star}. I was a little late.`,
      (K) => `${cap(K.star)} is in pieces now, and every piece is rather good.`,
      (K) => `Was that necessary, about ${K.star}? I ask because I laughed.`,
      (K) => `They told me to look out for ${K.star}. The artist did too, and hit it.`,
      (K) => `${cap(K.star)} will be swept up. It will not be forgotten.`
    ]
  },
  {
    id: 'wild',
    if: (K) => K.smashed >= 50,
    weight: (K) => 2.4 + Math.min(2.4, K.smashed / 70),
    heads: ['It was standing this morning', 'Somebody fetch a broom', 'Loud', 'Do not tell the builders'],
    say: [
      (K) => `The artist broke ${K.smashed} things. I have seen storms with better manners.`,
      (K) => `They will need a broom. The artist left ${K.smashed} things in pieces.`,
      (K) => `I counted ${K.smashed} broken things. Each of them is beautifully drawn, so I forgive it.`,
      (K) => `A critic should not count broken things. It was ${K.smashed}.`,
      (K) => `There used to be ${K.smashed} more things standing here. I did not know that I would not miss them.`
    ]
  },
  {
    id: 'tidy',
    good: true,
    if: (K) => K.smashed < 4 && K.secs > 50,
    weight: () => 3.2,
    heads: [{ if: (K) => !K.smashed, say: 'Nothing is broken' }, 'Suspiciously tidy', 'A clean pair of tyres', 'Very, very careful'],
    say: [
      { if: (K) => !K.smashed, say: 'Nothing was broken. Not a chair, not a fence. I hardly know what to write.' },
      { if: (K) => !K.smashed, say: 'Everything is still where it was. My mother would love this picture.' },
      { if: (K) => K.smashed > 0, say: (K) => `Only ${some(K.smashed, 'thing')} got broken. I looked twice.` },
      'It is all very tidy. I kicked a stone on the way out, to help.'
    ]
  },
  // ---- people
  {
    id: 'people',
    if: (K) => K.people > 0,
    weight: (K) => 2.6 + Math.min(2.4, K.people * 0.4),
    heads: ['Everybody is fine', 'Sorry, said the car', 'A little rude', 'People in the picture', 'They say it tickled'],
    say: [
      { if: (K) => K.people === 1, say: 'One person was turned into a scribble. They are fine. I asked.' },
      { if: (K) => many(K.people), say: (K) => `The artist turned ${num(K.people)} people into scribbles. They are fine. I asked.` },
      { if: (K) => K.people === 1, say: 'One person was knocked over, and says that it tickled.' },
      { if: (K) => many(K.people), say: (K) => `The artist knocked over ${num(K.people)} people. They say that it tickled.` },
      (K) => `One should greet people with a hand, not with a bumper. The artist greeted ${some(K.people, 'person', 'people')}.`,
      { if: (K) => many(K.people), say: (K) => `The artist drew over ${num(K.people)} people. One of them would like to go again.` },
      { if: (K) => K.people > 5, say: (K) => `By the end ${num(K.people)} people were lying down. It was warm. Perhaps they wanted to.` }
    ]
  },
  {
    id: 'nobody',
    good: true,
    if: (K) => !K.people && (K.jumped > 0 || K.secs > 60),
    weight: (K) => 2.7 + Math.min(1.6, K.jumped * 0.12),
    heads: ['Nobody was knocked over', 'Good manners, at speed', 'Everybody is still standing', 'Kind to people'],
    say: [
      { if: (K) => many(K.jumped), say: (K) => `Nobody was knocked over. I mention it because ${num(K.jumped)} people had to jump.` },
      {
        if: (K) => many(K.jumped),
        say: (K) => `The artist let ${num(K.jumped)} people jump out of the way, and hit none of them. That is good manners, at that speed.`
      },
      { if: (K) => K.jumped === 1, say: 'One person had to jump. Nobody was hit. We all breathed out.' },
      { if: (K) => !K.jumped, say: 'Nobody was knocked over, and nobody had to jump. What a polite drawing.' },
      'Not one person was knocked over. I had brought bandages. I took them home again.',
      'Everybody who was standing is still standing. This is rarer than you think.'
    ]
  },
  // ---- colour
  {
    id: 'white',
    if: (K) => K.white,
    weight: () => 3.4,
    heads: [
      (K) => `What about ${K.white}?`,
      (K) => `Somebody forgot ${K.white}`,
      (K) => `The ${K.blank} part`,
      'Not quite finished',
      (K) => `A word about ${K.white}`
    ],
    say: [
      (K) => `The artist left ${K.white} ${K.blank}. I like ${K.empty}. I do not like it that much.`,
      (K) => `Nobody has ${K.painted} ${K.white}. I stood there for a while, to be polite.`,
      (K) => `A good artist knows what to leave out. This one left out ${K.white}.`,
      (K) => `I looked for ${K.white} for some time. Look for the ${K.blank} part.`,
      (K) => `Hardly any ${K.paint} went to ${K.white}. Perhaps the artist is saving it for winter.`,
      (K) => `Why did ${K.white} get hardly any ${K.paint}? What did ${K.white} ever do to anybody?`,
      (K) => `The artist came past ${K.white} and left hardly any ${K.paint} there. We all noticed.`,
      (K) => `About ${K.white}, which nobody has ${K.painted}, I have one question. When?`
    ]
  },
  {
    id: 'full',
    good: true,
    if: (K) => K.full,
    weight: () => 2.8,
    heads: [(K) => `Look at ${K.full}!`, 'Right up to the edges', 'Somebody was thorough'],
    say: [
      (K) => `There is ${K.paint} on nearly all of ${K.full} now. I walked along the edges to check.`,
      (K) => `Go and stand in front of ${K.full}. That is what ${K.paint} is for.`,
      (K) => `Somebody loves ${K.full}. There is hardly a ${K.blank} spot left.`,
      (K) => `The artist did not save any ${K.paint} for later when it came to ${K.full}. Good.`
    ]
  },
  {
    id: 'colourful',
    good: true,
    if: (K) => K.colour >= 0.62,
    weight: (K) => 1.4 + K.colour * 2.6,
    heads: [(K) => `So much ${K.paint}`, 'Nearly full', 'A generous hand', (K) => `There is no more ${K.paint}`],
    say: [
      (K) => `Of every ten metres of road, ${num(Math.floor(K.colour * 10))} have ${K.paint} on them. The rest of us only talk about it.`,
      (K) => `There is ${K.paint} on ${percent(K.colour)} of this road. Rainbows do not try as hard.`,
      { if: (K) => K.colour >= 0.8, say: (K) => `So much of the road has ${K.paint} on it that I had to look for the ${K.blank} parts.` },
      (K) => `The artist did not save the ${K.paint}. It covers ${percent(K.colour)} of the road.`
    ]
  },
  {
    id: 'flood',
    good: true,
    if: (K) => K.flood >= 80,
    weight: (K) => 2.7 + K.flood / 120,
    heads: [(K) => `The ${K.paint} got away`, 'It ran ahead', 'All at once', 'Faster than the car'],
    say: [
      (K) => `At one point the ${K.paint} ran ahead of the car, ${K.flood} metres down the road. I lifted my feet just in time.`,
      (K) => `${K.flood} metres of ${K.blank} road were ${K.painted} at once. I blinked, and missed some of it.`,
      (K) => `One good chain, and ${K.flood} metres of road were ${K.painted} in one go. I know people who need a summer for that.`,
      (K) => `The ${K.paint} did not wait for the car. It ran ${K.flood} metres ahead, all by itself.`,
      (K) => `In one breath ${K.flood} metres of road were ${K.painted}. It was my breath.`
    ]
  },
  {
    id: 'pale',
    if: (K) => K.colour <= 0.25 && K.secs > 40,
    weight: () => 3,
    heads: [(K) => `Where is the ${K.paint}?`, (K) => `A lot of ${K.empty}`, 'Mostly paper', 'Very quiet'],
    say: [
      (K) => `Most of the road is still ${K.blank}. It is a brave thing to charge money for.`,
      {
        if: (K) => K.colour >= 0.03,
        say: (K) => `Only ${percent(K.colour)} of the road has ${K.paint} on it. The paper says thank you. I do not.`
      },
      {
        if: (K) => K.colour >= 0.03,
        say: (K) => `There is ${K.paint} on ${percent(K.colour)} of the road. I would like to know where the rest of it went.`
      },
      'It is a shy picture. A few more slides, and it will blush.'
    ]
  },
  // ---- off the ground
  {
    id: 'air',
    good: true,
    if: (K) => K.air >= 1.1,
    weight: (K) => 2 + K.air * 1.2,
    heads: ['All four wheels', 'It left the ground', 'A car is not a bird', 'Look, no road'],
    say: [
      (K) => `Once the car is in the air for ${over(K.air)}. The driver seemed to know. I am not sure about the car.`,
      (K) => `The car leaves the ground for ${over(K.air)}. Cars are heavy. Nobody had told this one.`,
      (K) => `There is a jump that lasts ${over(K.air)}. A bird moved over to make room.`,
      (K) => `For ${over(K.air)} the artist draws nothing at all, because the car is in the air. It is the best line in the picture.`,
      (K) => `The big jump takes ${over(K.air)}. I used the time to hold my hat.`
    ]
  },
  {
    id: 'flown',
    good: true,
    if: (K) => K.flown >= 2,
    weight: (K) => 3.6 + Math.min(1.4, K.flown * 0.15),
    heads: ['It folded itself', 'A paper plane, at last', 'The car is a plane now', 'Look up'],
    say: [
      (K) => `For ${secs(K.flown)} the car is a paper plane. I have done this job for thirty years, and nobody warned me.`,
      (K) => `The car folds itself up and flies for ${secs(K.flown)}. Then it is a car again, as if nothing had happened.`,
      (K) => `At one point the car is a paper plane, for ${secs(K.flown)}. I waved. I do not know why.`,
      (K) => `I have no notes about the ${secs(K.flown)} as a paper plane. I was busy looking up.`,
      (K) => `When the road was not good enough, the artist folded the car and flew for ${secs(K.flown)}. Quite right.`
    ]
  },
  // ---- the race
  {
    id: 'first',
    good: true,
    if: (K) => K.mode === 'race' && K.place === 1 && K.of > 1,
    weight: () => 4.4,
    heads: ['First', 'It won, by the way', 'The others were slower', 'Nobody in front'],
    say: [
      'The artist came first. In art there is no first. But well done.',
      (K) => `The artist came first, in front of ${some(K.of - 1, 'other')}. I try not to care about such things. I cheered.`,
      'It was also a race, I am told, and the artist won it.',
      'The artist won. The others are very nice people.',
      'There was nobody in front at the end. That is how one gets a good view.'
    ]
  },
  {
    id: 'middle',
    good: true,
    if: (K) => K.mode === 'race' && K.place > 1 && K.place < K.of,
    weight: () => 1.9,
    heads: [(K) => `${cap(nth(K.place))}, and very welcome`, 'In good company'],
    say: [
      (K) => `The artist came ${nth(K.place)}. Nobody looks at the winner in a gallery anyway.`,
      (K) => `It ended in ${nth(K.place)} place. I gave it a longer look than the winner.`,
      { if: (K) => K.place === 2, say: 'Second place has the best view of the winner.' }
    ]
  },
  {
    id: 'last',
    if: (K) => K.mode === 'race' && K.place > 2 && K.place === K.of,
    weight: () => 3.3,
    heads: ['Last, and in no hurry', 'Somebody has to be last', 'The others had no time to look'],
    say: [
      'The artist came last. People who stop for beauty often do.',
      (K) =>
        `The others got there first, and then they had to wait with nothing to look at. The artist came ${nth(K.place)}, which was last.`,
      'As a race it was lost. As a drawing it was only getting started. It came last.',
      'Somebody has to come last, or the others would not know where the end is. This time it was the artist.'
    ]
  },
  {
    id: 'passed',
    good: true,
    if: (K) => K.passed > 2,
    weight: (K) => 1.8 + Math.min(2, K.passed * 0.25),
    heads: ['Excuse me, said the car', 'May I pass?'],
    say: [
      (K) => `The artist overtook ${times(K.passed)}. The others got a very good look at the back of the car.`,
      (K) => `Somebody was overtaken ${times(K.passed)}. They took it well. I would not have.`
    ]
  },
  // ---- what it was drawn with
  {
    id: 'undone',
    if: (K) => K.undone > 0,
    weight: (K) => 1.8 + K.undone * 0.6,
    heads: ['I saw that', 'The eraser was here', (K) => `${cap(some(K.undone, 'mistake'))}, all gone`, 'Nothing to see here'],
    say: [
      { if: (K) => K.undone === 1, say: 'One mistake was rubbed out. I saw it, and I will say nothing.' },
      { if: (K) => many(K.undone), say: (K) => `${cap(num(K.undone))} mistakes were rubbed out. I saw them all, and I will say nothing.` },
      (K) => `The artist turned back time ${times(K.undone)}. I have tried this at home. It does not work.`,
      'There are traces of an eraser. A brave artist makes mistakes. A clever one rubs them out.',
      { if: (K) => K.undone === 3, say: 'All three UNDOs were used. That is what they are for.' }
    ]
  },
  {
    id: 'swam',
    if: (K) => K.swam > 0,
    weight: (K) => 3.7 + Math.min(1.5, K.swam * 0.4),
    heads: ['It is not a boat', 'The car went for a swim', 'Rather wet'],
    say: [
      (K) => `The car went into ${K.wet} ${times(K.swam)}. It is not a boat. Somebody should tell it.`,
      (K) => `The car had to be fished out of ${K.wet} ${times(K.swam)}. The fish have written to me about it.`,
      (K) => `One may paint ${K.wet}. One is not supposed to drive into it. The artist did, ${times(K.swam)}.`
    ]
  },
  {
    id: 'ramps',
    good: true,
    if: (K) => K.ramps > 0,
    weight: () => 2.7,
    heads: ['A road goes up if you draw it up', 'Up was missing'],
    say: [
      { if: (K) => K.ramps === 1, say: 'The artist drew a ramp where there was no ramp. More people should do that.' },
      { if: (K) => many(K.ramps), say: (K) => `The artist drew ${num(K.ramps)} ramps. One can never have too many ways up.` }
    ]
  },
  {
    id: 'ruled',
    if: (K) => K.ruled > 0,
    weight: () => 2.5,
    heads: ['Somebody brought a ruler', 'One straight line'],
    say: [(K) => `The artist used a ruler ${times(K.ruled)}. For a moment everything was straight, and I was worried.`]
  },
  {
    id: 'dropped',
    if: (K) => K.dropped > 0,
    weight: () => 2.5,
    heads: ['That is not where ink goes', 'Oops, said nobody'],
    say: [(K) => `The artist dropped ink on the road ${times(K.dropped)}. It was not an accident. I saw the smile.`]
  },
  {
    id: 'gates',
    good: true,
    if: (K) => K.gates > 0,
    weight: () => 2.8,
    heads: ['Walls are only lines', 'Where there was a wall'],
    say: [
      { if: (K) => K.gates === 1, say: 'The artist rubbed a gate into a wall. The wall is upset. The gate is very pretty.' },
      {
        if: (K) => many(K.gates),
        say: (K) => `The artist rubbed ${num(K.gates)} gates into walls that had none. Walls are only lines, after all.`
      }
    ]
  },
  {
    id: 'nibs',
    good: true,
    if: (K) => K.nibs > 0,
    weight: (K) => 1.6 + K.nibs * 0.55,
    heads: ['There is gold in it', 'Finders keepers'],
    say: [
      {
        if: (K) => K.nibs < K.hidden - 1,
        say: (K) => `The artist found ${some(K.nibs, 'gold nib')}. I know where the rest are. I am not saying.`
      },
      {
        if: (K) => K.nibs === K.hidden - 1,
        say: (K) => `The artist found ${some(K.nibs, 'gold nib')}. I know where the last one is. I am not saying.`
      },
      {
        if: (K) => K.nibs >= K.hidden && many(K.hidden),
        say: (K) => `The artist found all ${num(K.hidden)} gold nibs. I had hidden them quite well.`
      }
    ]
  },
  {
    id: 'horn',
    if: (K) => K.horn > 4,
    weight: (K) => 2.2 + Math.min(2, K.horn * 0.08),
    heads: ['We heard it', 'Toot'],
    say: [
      (K) => `The horn was used ${times(K.horn)}. I was standing next to it.`,
      (K) => `The artist used the horn ${times(K.horn)}. The birds have moved to another picture.`
    ]
  },
  {
    id: 'giant',
    good: true,
    if: (K) => K.giant,
    weight: () => 3.6,
    heads: [(K) => `And then ${K.giant} got up`, 'Something large woke up', (K) => `Nobody told me about ${K.giant}`],
    say: [
      { if: (K) => /race|trace/.test(K.mode), say: (K) => `On the last lap ${K.giant} woke up. Nobody had told me about ${K.giant}.` },
      (K) => `Then ${K.giant} got up, and for a while I forgot the car.`,
      (K) => `I must also mention ${K.giant}. It was very large, and I was very close.`,
      (K) => `Not every drawing has room for ${K.giant}. This one had to make some.`
    ]
  }
]

export const WORDS = {
  by: 'Octavia Smudge',
  topics: TOPICS,
  // from praise to blame, and back again
  but: ['There is a but.', 'Now for the other thing.', 'I have to mention something else.', 'However.', 'I was told to be honest.'],
  yet: ['And yet.', 'But I want to be fair.', 'Then again.', 'Still.', 'Now something nice.', 'I forgive it, and here is why.'],
  // last words, about nothing in particular
  closers: [
    'I stayed until they turned off the lights.',
    'My dog looked at it for a long time. He is hard to please.',
    'I have asked for a chair in front of it.',
    'I would not hang it over a sofa. I would move the sofa.',
    'Somebody clapped. It may have been me.',
    'I went home by train. It seemed slow.',
    'The lines are loose. Good. Tight lines give me a headache.',
    'I have used up a whole pencil on this review.',
    'Children liked it. Children are usually right.',
    'I bought the postcard.',
    'I shall pretend that I understood all of it.',
    'Please do not touch it. I did, and now I have a blue thumb.',
    'It made me late for lunch. I have never been late for lunch.',
    'There is a smudge in one corner. The smudge is me.',
    'A lady beside me said "oh". I could not have put it better.',
    'I took off my hat to it. It was warm, but still.',
    'I have seen neater drawings. I have forgotten all of them.',
    'Next week I review a bowl of fruit. It will seem very still.',
    'It should be seen from close up, and then from behind a wall.',
    'I had planned to say something clever here.',
    'The frame is too small. It would be, whatever the size.',
    { if: (K) => K.stamp < 2, say: 'I did not want to like it. I want that to be known.' },
    'A tyre mark is only a line that was in a hurry.',
    'I dreamed about it. In my dream it was even louder.',
    'It is better than the one next to it, which was a fire door.',
    'You can almost smell it. Bring a handkerchief.',
    'Ask the artist to sign it before it gets expensive.',
    'It will look wonderful in the rain.',
    { if: (K) => K.mode === 'free', say: 'There was no race. There was a car, a road and an afternoon.' },
    { if: (K) => K.mode === 'drift', say: 'It was never about being first. It was about being sideways.' },
    { if: (K) => K.mode === 'trace', say: 'The same line, again and again. That is called practice, and it is also called art.' },
    { if: (K) => K.mood === 'night', say: 'It is a night picture. I needed a lamp, and then I needed another one.' },
    { if: (K) => K.mood === 'rain', say: 'It was painted in the rain. I have never seen wet paint look so happy.' },
    { if: (K) => K.mood === 'snow', say: 'There is snow on it. I kept my gloves on.' }
  ],
  // by the stamp on the drawing: approved, approved as noted, revise and resubmit, rejected
  verdicts: [
    [
      'Buy it before I do.',
      'A triumph. I said it quietly.',
      'Hang it by the window.',
      'Five stars. I only had four with me.',
      'I have nothing to add. This is rare.',
      'Bring your grandmother.',
      'Better than lunch.'
    ],
    [
      'Good. Do not tell the artist.',
      'Hang it, but not too high.',
      'I would put it in the hall.',
      'Nearly a masterpiece. Nearly.',
      'Yes, with one eyebrow up.',
      'Four stars, and a biscuit.',
      'I would look at it again. I did.'
    ],
    [
      'Promising. Once more, please.',
      'Nearly. I will wait here.',
      'Take it home and finish it.',
      'Two stars, and a warm handshake.',
      'I like the artist more than the drawing.',
      'Again, with more courage.',
      'It is a sketch. Sketches grow up.'
    ],
    [
      'No. But call me tomorrow.',
      'Not this one. The next one, perhaps.',
      'One star. It is a kind star.',
      'I have seen worse. I drew it.',
      'Start again. I will bring cake.',
      'Keep it. One day you will laugh.',
      'The paper did its best.'
    ]
  ]
}
