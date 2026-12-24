/** The sheet on the fridge is reviewed by the girl who drew it. She is five and a half, writes as she hears, and has never met a drawing that she did not like. The shape is that of WORDS in words.js. */
const whole = (s) => Math.floor(s),
  more = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`,
  over = (s) => `more than ${more(whole(s), 'sekond')}`

export const KID = {
  by: 'me, 5 and a harf',
  topics: [
    {
      id: 'gold',
      good: true,
      if: (K) => K.gold >= 2.5,
      weight: (K) => 3 + K.gold * 0.4,
      heads: ['so much gold', 'it went WEEEEE', 'sidways!!'],
      say: [
        (K) => `you went sidways for ${whole(K.gold)} sekonds and it wos all gold.`,
        (K) => `i cownted ${whole(K.gold)} sekonds in the gold. i can cownt to a hundrid.`,
        (K) => `the gold bit wos ${whole(K.gold)} sekonds long. i held my breth the hole time.`,
        (K) => `${whole(K.gold)} sekonds of gold!! i only hav wun gold star.`
      ]
    },
    {
      id: 'slide',
      good: true,
      if: (K) => K.slide >= 3 && K.slide > K.gold + 1,
      weight: (K) => 2.4 + K.slide * 0.25,
      heads: ['wooosh', 'the sliding car', 'it went rownd the corner'],
      say: [
        (K) => `you did a slide for ${whole(K.slide)} sekonds. i did wun too on the kitchin flor with my soks.`,
        (K) => `yor long slide wos ${whole(K.slide)} sekonds. i went WEEEE for all of them.`,
        (K) => `you can go sidways for ${whole(K.slide)} sekonds. my bike can only go forwuds.`
      ]
    },
    {
      id: 'straight',
      if: (K) => K.slide < 1.6 && K.secs > 40,
      weight: () => 3,
      heads: ['it went strate', 'vroom'],
      say: [
        'you dint slide much. it is ok. next time i wil shake the papar.',
        'you went strate and strate and strate. you can go sidways you no.'
      ]
    },
    {
      id: 'people',
      if: (K) => K.people > 0,
      weight: () => 3.4,
      heads: ['bump', 'they are ok'],
      say: [
        (K) => `you nokd over ${more(K.people, 'person', 'peepul')}. it is only a droring so they get up agen.`,
        (K) => `you nokd over ${more(K.people, 'person', 'peepul')}. i wil dror it agen.`
      ]
    },
    {
      id: 'nobody',
      good: true,
      if: (K) => !K.people && K.secs > 40,
      weight: (K) => 2.8 + Math.min(1.4, K.jumped * 0.12),
      heads: ['a very kind car', 'nobody fell over'],
      say: [
        'you dint nok over enybody. that is very kind.',
        { if: (K) => K.jumped > 1, say: (K) => `${K.jumped} peepul had to jump. they like jumping.` },
        { if: (K) => K.jumped > 1, say: (K) => `you dint nok over enybody but ${K.jumped} peepul went EEEEK.` }
      ]
    },
    {
      id: 'white',
      if: (K) => K.white,
      weight: () => 3.3,
      heads: ['you mist a bit', 'more crayon pleese'],
      say: [
        (K) => `you forgot to culer in ${K.white}. shal i do it?`,
        (K) => `${K.white} is stil wite. i hav a crayon if you need wun.`,
        (K) => `why is ${K.white} wite? it is not a snowman.`
      ]
    },
    {
      id: 'full',
      good: true,
      if: (K) => K.full,
      weight: () => 2.8,
      heads: ['look at the culers'],
      say: [(K) => `you culerd in nerly all of ${K.full}. it lookd sad befor.`]
    },
    {
      id: 'colourful',
      good: true,
      if: (K) => K.colour >= 0.55,
      weight: () => 3.4,
      heads: ['so many culers', 'the crayon is emty'],
      say: [
        'you culerd in so much. i think the crayon is emty now.',
        'it is all culerd in and you went over the lines. i go over the lines too.'
      ]
    },
    {
      id: 'flood',
      good: true,
      if: (K) => K.flood >= 60,
      weight: () => 3.7,
      heads: ['SPLOOSH', 'it went evrywere'],
      say: [
        'the culer ran down the rode all by itself. i wil try that with joos.',
        (K) => `you culerd in ${K.flood} meeters in wun go!! my hand wood fall off.`
      ]
    },
    {
      id: 'pale',
      if: (K) => K.colour <= 0.25 && K.secs > 40,
      weight: () => 2.8,
      heads: ['where is the crayon'],
      say: ['there is not much culer. did you run owt? i can lend you blue.', 'you left lots of wite. i can dror a hors there.']
    },
    {
      id: 'air',
      good: true,
      if: (K) => K.air >= 1,
      weight: (K) => 3 + K.air * 0.6,
      heads: ['it can fly', 'up up up'],
      say: [(K) => `you went up in the air!! for ${over(K.air)}.`, (K) => `the car jumpd for ${over(K.air)}. the dog lookd up.`]
    },
    {
      id: 'flown',
      good: true,
      if: (K) => K.flown >= 1.5,
      weight: () => 4,
      heads: ['the car is a plane', 'papar plane!!'],
      say: [
        'the car wos a papar plane. i can make them too but mine go in the soop.',
        (K) => `it wos a plane for ${more(whole(K.flown), 'sekond')}. then it wos a car agen. how.`
      ]
    },
    {
      id: 'swam',
      if: (K) => K.swam > 0,
      weight: () => 4,
      heads: ['splash', 'in the pudl'],
      say: [
        (K) => `you went in the pudl ${more(K.swam, 'time')}. did you hav yor boots on?`,
        (K) => `you fell in the pudl ${more(K.swam, 'time')}. i am not aloud to do that in my gud shoos.`
      ]
    },
    {
      id: 'first',
      good: true,
      if: (K) => K.mode === 'race' && K.place === 1 && K.of > 1,
      weight: () => 4.4,
      heads: ['you wun!!', 'number 1'],
      say: ['you came first!! i told evrybody.', 'you wun. i nood you wood.']
    },
    {
      id: 'middle',
      good: true,
      if: (K) => K.mode === 'race' && K.place > 1 && K.place < K.of,
      weight: () => 2.2,
      heads: ['wel dun', 'that wos fast'],
      say: [(K) => `you came number ${K.place}. i like number ${K.place}.`]
    },
    {
      id: 'last',
      if: (K) => K.mode === 'race' && K.place > 2 && K.place === K.of,
      weight: () => 3.4,
      heads: ['last is ok'],
      say: ['you came last. that is ok. last is wen evrybody waits for you.', 'you came last but you had the most fun. i cud tell.']
    },
    {
      id: 'undone',
      if: (K) => K.undone > 0,
      weight: () => 2.8,
      heads: ['oops'],
      say: [
        (K) => `you rubd owt ${more(K.undone, 'bit')}. i do that wen i dror hands.`,
        (K) => `you went bakwuds in time ${more(K.undone, 'time')}. can i hav that for bath time.`
      ]
    },
    {
      id: 'wild',
      if: (K) => K.smashed > 29,
      weight: (K) => 2.6 + Math.min(1.6, K.smashed / 80),
      heads: ['CRASH', 'you brok it'],
      say: [
        (K) => `you brok ${K.smashed} things!! the dog is hiding.`,
        (K) => `you brok ${K.smashed} things. i am not aloud to do that.`,
        (K) => `you brok ${K.smashed} things but i hav lots of papar.`
      ]
    },
    {
      id: 'tidy',
      good: true,
      if: (K) => K.smashed < 5 && K.secs > 40,
      weight: () => 3.2,
      heads: ['so carefull'],
      say: [
        { if: (K) => !K.smashed, say: 'you dint brake enything. mum wil like you.' },
        { if: (K) => K.smashed > 0, say: (K) => `you only brok ${more(K.smashed, 'thing')}. mum wil like you.` }
      ]
    },
    {
      id: 'ramps',
      good: true,
      if: (K) => K.ramps > 0,
      weight: () => 3,
      heads: ['you drord on it'],
      say: ['you drord a ramp!! that is not cheeting. it is a gud idea.']
    },
    {
      id: 'horn',
      good: true,
      if: (K) => K.horn > 3,
      weight: () => 3,
      heads: ['beep beep'],
      say: [(K) => `you went beep ${K.horn} times. i like the beep.`]
    },
    {
      id: 'nibs',
      good: true,
      if: (K) => K.nibs > 0,
      weight: () => 3,
      heads: ['you fownd it'],
      say: [(K) => `you fownd ${more(K.nibs, 'gold nib')}. put it in a box or mum tidys it away.`]
    },
    {
      id: 'castle',
      if: (K) => K.things['my castle'],
      weight: () => 4.6,
      heads: ['my casel'],
      say: ['you droov in to my casel. it is ok. i can make a nother wun.']
    },
    {
      id: 'sock',
      good: true,
      if: (K) => K.things['my sock'],
      weight: () => 5,
      heads: ['my sock!!'],
      say: ['you fownd my sock!! it wos lost for a yeer.']
    },
    {
      id: 'rocket',
      if: (K) => K.things.rocket,
      weight: () => 4.6,
      heads: ['the rokit'],
      say: ['you hit the rokit. it wos going to the moon after tee.']
    },
    {
      id: 'cherry',
      if: (K) => K.things.cherry,
      weight: () => 3.6,
      heads: ['no more cherrys'],
      say: [(K) => `you hit ${more(K.things.cherry, 'cherry', 'cherrys')}. i wos saving that.`]
    }
  ],
  but: ['but', 'also', 'and'],
  yet: ['but', 'and', 'and guess wot'],
  joins: true, // her connecting words run on into the next sentence
  closers: [
    'gran sed it is luvly.',
    'the baby laffd.',
    'i showd it to my teddy. he sed nuthing but he likes it.',
    'can you do it agen after tee?',
    'i did the sky myself.',
    'my car is the red wun.',
    'i askd for a pony but this is gud too.',
    'dad sed wow and he put his fone away.',
    'next time i want to sit in the frunt.',
    'if it falls down use a nother magnet.',
    'the dog ate the green crayon so there is no green today.',
    'i am going to mary this car.'
  ],
  verdicts: [
    ['best wun yet', '10 owt of 10 and a star', 'a hundrid owt of ten'],
    ['so gud', '9 owt of 10 becos i am tired', 'you can hav a sticker'],
    ['i luv it', 'you can hav my red crayon', '8 owt of 10 and a hug'],
    ['i am keeping this wun', 'it is stil my favrit', '7 owt of 10. 7 is a gud number']
  ]
}
