import { KID } from './kid.js'
import { cap, num, some } from './words.js'

/**
 * What every sheet adds to the words of the critic.
 *   paper     the newspaper it is printed in
 *   places    stretches of its road that have a name: [name, from, to], from and to as shares of the way round
 *   things    what the things on it are called in plain words: { NAME: [one, many] }, or { NAME: ['the only one'] } where there is only one. What is not in here is not worth a sentence
 *   paint     what the car leaves behind (colour, light, gold leaf); painted: what one has done to a street then; blank: how it was before, and empty: what that is; wet: what one can fall into
 *   topics    more to say about the topics of words.js, and topics of its own: { id: { if, weight, good, heads, say } }
 *   closers, verdicts
 *   voice     somebody else writes about this sheet
 */
const hit = (name, n = 1) => ({ if: (K) => (K.things[name] || 0) >= n, weight: () => 4.6 }),
  of = (K, name, one, many) => some(K.things[name], one, many),
  Of = (K, name, one, many) => cap(of(K, name, one, many)),
  was = (n) => (n === 1 ? 'was' : 'were'),
  /** Many names for the same kind of thing. */
  all = (names, one, many) => Object.fromEntries(names.split(', ').map((n) => [n, [one, many]])),
  ANY = {
    paper: 'The Morning Eraser',
    paint: 'colour',
    painted: 'coloured in',
    blank: 'white',
    empty: 'white paper',
    wet: 'the water',
    things: {}
  }

const PORTO = {
    ...ANY,
    paper: 'The Crooked Harbour Post',
    places: [
      ['the quay', 0.01, 0.18],
      ['the harbour corner', 0.19, 0.28],
      ['the alleys', 0.29, 0.38],
      ['the fountain square', 0.385, 0.45],
      ['the market', 0.49, 0.56],
      ['the top of the hill', 0.64, 0.74],
      ['the long hill', 0.79, 0.855],
      ['the beach', 0.88, 0.97]
    ],
    things: {
      CASA: ['house wall', 'house walls'],
      TETTO: ['piece of roof', 'pieces of roof'],
      BALCONE: ['balcony', 'balconies'],
      MURETTO: ['garden wall', 'garden walls'],
      TENDA: ['sunshade', 'sunshades'],
      OMBRELLONE: ['sunshade', 'sunshades'],
      SEDIA: ['chair', 'chairs'],
      TAVOLINO: ['table', 'tables'],
      SDRAIO: ['deckchair', 'deckchairs'],
      COMIGNOLO: ['chimney', 'chimneys'],
      NASSA: ['fish basket', 'fish baskets'],
      VASO: ['flowerpot', 'flowerpots'],
      LIMONI: ['lemon tree', 'lemon trees'],
      ARANCE: ['orange tree', 'orange trees'],
      CIPRESSO: ['tree', 'trees'],
      ULIVO: ['tree', 'trees'],
      PINO: ['tree', 'trees'],
      PALMA: ['tree', 'trees'],
      BOTTE: ['barrel', 'barrels'],
      BOTTI: ['barrel', 'barrels'],
      CASSETTA: ['wooden box', 'wooden boxes'],
      CASSETTE: ['wooden box', 'wooden boxes'],
      FIORI: ['flower stall', 'flower stalls'],
      'BANCO FRUTTA': ['fruit stall', 'fruit stalls'],
      'PESCE FRESCO': ['fish stall', 'fish stalls'],
      CARTELLO: ['sign', 'signs'],
      STACCIONATA: ['fence', 'fences'],
      SIEPE: ['hedge', 'hedges'],
      'BALLA DI FIENO': ['hay bale', 'hay bales'],
      VESPINO: ['scooter', 'scooters'],
      LAMPIONE: ['street lamp', 'street lamps'],
      GABBIANO: ['paper seagull', 'paper seagulls'],
      'CASTELLO DI SABBIA': ['sandcastle', 'sandcastles'],
      CABINA: ['beach hut', 'beach huts'],
      PANCA: ['bench', 'benches'],
      PANCHINA: ['bench', 'benches'],
      VERNICE: ['paint pot', 'paint pots'],
      BIRILLO: ['skittle', 'skittles'],
      'FARINA 00': ['bag of flour', 'bags of flour'],
      ANFORA: ['old jar', 'old jars'],
      PALLONCINI: ['bunch of balloons', 'bunches of balloons'],
      'PILA DI PIATTI': ['pile of plates', 'piles of plates'],
      PIATTI: ['pile of plates', 'piles of plates'],
      GELATI: ['ice cream cart', 'ice cream carts'],
      CONO: ['giant ice cream', 'giant ice creams'],
      CAMPANILE: ['bell tower', 'bell towers'],
      LENZUOLO: ['bed sheet', 'bed sheets'],
      'FONTANA DEL PESCE': ['the fish fountain'],
      'IL FORNO (CALDO)': ["the baker's oven"],
      'IL CORNETTO': ['the giant croissant'],
      POLTRONA: ["the barber's chair"],
      'SOTTOMARINO DA SPIAGGIA': ['the beach submarine'],
      'IL MULINO DI GINO': ["Gino's windmill"],
      TRAMPOLINO: ['the diving board'],
      'IL CARRO DEL VINO': ['the wine cart'],
      PARMIGIANO: ['the big cheese'],
      'GELATI IN FUGA': ['the runaway ice cream'],
      'DUOMO DI SAN STORTO': ['the cathedral'],
      TRIBUNA: ['the grandstand']
    },
    topics: {
      washing: {
        ...hit('BUCATO'),
        heads: ['About the washing', 'It was nearly dry'],
        say: [
          'The washing was nearly dry. Then it met the car. Now it has to be washed again.',
          'Somebody hung out the washing. The artist took it in, all at once, with the car.'
        ]
      },
      cafe: {
        if: (K) => (K.things.SEDIA || 0) + (K.things.TAVOLINO || 0) > 2,
        weight: () => 4,
        heads: ['Standing room only', 'At the café'],
        say: [
          (K) =>
            `At the café they drink their coffee standing up now. The artist took ${num((K.things.SEDIA || 0) + (K.things.TAVOLINO || 0))} chairs and tables along.`,
          'I sat down at a café to write this. The café is gone. I am still sitting.'
        ]
      },
      bakery: {
        ...hit('IL FORNO'),
        heads: ['The bakery has a new door', 'Mind the bakery'],
        say: ['The bakery has a new door. It is exactly as wide as the car.', 'The bakery was open. Now it is very open.']
      },
      wedding: {
        ...hit('LA TORTA DEGLI SPOSI'),
        weight: () => 5.4,
        heads: ['A cake, remembered', 'There was a wedding'],
        say: [
          'There was a wedding, and there was a wedding cake. There is still a wedding.',
          'The wedding cake had three floors. I am told that it was delicious from the inside.'
        ]
      },
      roadworks: {
        ...hit('LAVORI IN CORSO (DAL 1987)'),
        heads: ['Finished at last'],
        say: ['The road works had been there since 1987. They are finished now. Somebody had to do it.']
      },
      camera: {
        ...hit('AUTOVELOX'),
        heads: ['Say cheese', 'One last picture'],
        say: [
          'The speed camera took one last picture. I would like to hang it.',
          'The speed camera saw the car coming. It is all on film, except the end.'
        ]
      },
      jury: {
        ...hit('LA GIURIA'),
        weight: () => 5,
        heads: ['The jury was hit', 'Ten points for courage'],
        say: [
          'The jury was hit. I am not in the jury. I say this quite calmly.',
          "The artist drove over the jury's table. It is one way to end a discussion."
        ]
      },
      aunt: {
        ...hit('I MUTANDONI DI ZIA PINA'),
        weight: () => 5.2,
        heads: ['Dear Aunt Pina'],
        say: ['Aunt Pina had hung out her underpants. They are very large, and they are on their way to sea.']
      },
      melons: {
        ...hit('PIRAMIDE DI ANGURIE'),
        heads: ['A summer without watermelons'],
        say: ['Somebody had piled up the watermelons very neatly. I say had.', 'The watermelons have never been so well mixed.']
      },
      piano: {
        ...hit('PIANOFORTE'),
        weight: () => 5,
        heads: ['For piano and car'],
        say: ['Somebody played the piano with a car. It was only one note, but I can still hear it.']
      },
      bells: {
        ...hit('DIN DON'),
        heads: ['Ding'],
        say: ['The church bells rang. Nobody had asked them to.']
      },
      thing: { heads: [(K) => `The harbour, now without ${K.thing.many}`] },
      white: { say: [(K) => `The fishermen asked me why nobody has coloured in ${K.white}. I had no answer.`] },
      swam: { say: ['The artist parked in the harbour. In it, I mean. The boats were very polite.'] },
      giant: { say: ['The cat got up, and the town got out of its way. I have met critics like that.'] }
    },
    closers: [
      'Nothing here is straight. I walked home in a curve.',
      'I had an ice cream in front of it. It melted. I did not notice.',
      'Somebody in the harbour is selling copies. They are not as good.',
      'The church clock stopped to look. It does that.'
    ]
  },
  SUMI = {
    ...ANY,
    paper: 'The Mountain Page',
    painted: 'painted',
    paint: 'paint',
    places: [
      ['the climb', 0.12, 0.27],
      ['the hairpins', 0.27, 0.45],
      ['the top of the pass', 0.45, 0.55],
      ['the way down', 0.56, 0.82],
      ['the village', 0.835, 0.94],
      ['the bridge', 0.95, 0.995]
    ],
    things: {
      bamboo: ['bamboo', 'bamboos'],
      'bamboo barrier': ['bamboo fence', 'bamboo fences'],
      'rope rail': ['rope fence', 'rope fences'],
      pine: ['pine tree', 'pine trees'],
      'cherry tree': ['cherry tree', 'cherry trees'],
      'sake barrel': ['barrel', 'barrels'],
      'town house': ['house', 'houses'],
      'stone lantern': ['stone lantern', 'stone lanterns'],
      parasol: ['paper umbrella', 'paper umbrellas'],
      rock: ['rock', 'rocks'],
      'garden stone': ['rock', 'rocks'],
      roof: ['roof', 'roofs'],
      eaves: ['roof', 'roofs'],
      'little torii': ['little red gate', 'little red gates'],
      'painted screen': ['painted screen', 'painted screens'],
      'tea bench': ['bench', 'benches'],
      cushion: ['cushion', 'cushions'],
      'shop sign': ['sign', 'signs'],
      banner: ['banner', 'banners'],
      'tea cup': ['tea cup', 'tea cups'],
      scroll: ['scroll', 'scrolls'],
      'bridge rail': ['piece of the bridge', 'pieces of the bridge'],
      'old gate': ['old gate', 'old gates'],
      teapot: ['the teapot'],
      'thatched roof': ['the straw roof'],
      'wash basin': ['the stone basin']
    },
    topics: {
      paperwall: {
        ...hit('paper wall'),
        heads: ['Through the wall', 'Paper, and then no paper'],
        say: [
          (K) => `The artist went through ${of(K, 'paper wall', 'paper wall', 'paper walls')}. I think that is what paper walls are for.`,
          'Somebody had made a wall out of paper. The artist wanted to see the other side.'
        ]
      },
      tea: {
        if: (K) => (K.things['tea cup'] || 0) + (K.things.teapot || 0) + (K.things['tea table'] || 0) > 0,
        weight: () => 4.6,
        heads: ['The tea was ready', 'No tea today'],
        say: ['The tea was ready. It is on the wall now.', 'They were pouring tea. The artist poured it for them, over everything.']
      },
      deer: {
        ...hit('deer scarer'),
        heads: ['Good news for deer'],
        say: ['The deer scarer was hit. The deer have sent flowers.']
      },
      feather: {
        ...hit("crane's feather"),
        heads: ['One feather'],
        say: ['A crane lost a feather here. The artist drove through it, and it went on falling.']
      },
      thing: { say: [({ thing: t }) => `One brush, one breath, and ${num(t.n)} ${t.many}.`] },
      slide: { say: ['It is one long stroke of the brush, and nobody bumped the elbow.'] },
      white: { say: [(K) => `In this kind of painting the empty part matters most. So I will be kind about ${K.white}.`] },
      giant: {
        heads: ['That was not a mountain', 'Bless you'],
        say: [
          'The mountain got up and sneezed on the road. Nobody had a handkerchief that size.',
          'A dragon flew round the whole page in one line. Then a toad sat down on it. That is what I call an ending.'
        ]
      }
    },
    closers: [
      'The ink is black, the paper is white, and I am speechless. Nearly.',
      'I looked at it until my tea was cold.',
      'There is one red in it. One is enough, if it moves like that.',
      'A frog looked at it with me. We agreed on most things.'
    ],
    verdicts: {
      0: ['One breath. No corrections.'],
      1: ['Bow, but not too low.'],
      2: ['Rinse the brush. Begin again.'],
      3: ['Even the mountain looked away.']
    }
  },
  WORKS = {
    ...ANY,
    paper: 'The Drawing Office Notice Board',
    blank: 'blue',
    empty: 'blue paper',
    places: [
      ['the quay', 0.06, 0.17],
      ['the containers', 0.31, 0.47],
      ['the long straight', 0.485, 0.595],
      ['the big bend', 0.605, 0.72],
      ['the turbine hall', 0.82, 0.92]
    ],
    things: {
      'marker light': ['little lamp', 'little lamps'],
      container: ['container', 'containers'],
      pallet: ['pallet', 'pallets'],
      'crash barrier': ['crash barrier', 'crash barriers'],
      barrel: ['barrel', 'barrels'],
      'brick wall': ['brick wall', 'brick walls'],
      crate: ['wooden box', 'wooden boxes'],
      fence: ['fence', 'fences'],
      'chevron board': ['arrow sign', 'arrow signs'],
      'angle board': ['arrow sign', 'arrow signs'],
      'gas bottle': ['gas bottle', 'gas bottles'],
      'big pipe': ['big pipe', 'big pipes'],
      'pipe spool': ['pipe', 'pipes'],
      'cable drum': ['cable drum', 'cable drums'],
      'lamp post': ['lamp post', 'lamp posts'],
      floodlight: ['lamp post', 'lamp posts'],
      'control panel': ['control panel', 'control panels'],
      'site office': ['site office', 'site offices'],
      note: ['note', 'notes'],
      notice: ['notice', 'notices'],
      'gear wheel': ['the big gear wheel'],
      'chart recorder': ['the chart recorder'],
      bench: ['the work bench'],
      propeller: ['the propeller'],
      skip: ['the rubbish skip'],
      'pencil shaving': ['the big pencil shaving']
    },
    topics: {
      wrong: {
        ...hit('the wrong valve'),
        weight: () => 5,
        heads: ['The wrong valve'],
        say: ['The artist hit the wrong valve. It says so on the valve.']
      },
      right: {
        ...hit('the right valve'),
        weight: () => 5,
        heads: ['The right valve'],
        say: ['The right valve was hit. It was the right one. I checked the label.']
      },
      estop: {
        ...hit('emergency stop'),
        weight: () => 5,
        heads: ['Stop, it said'],
        say: ['The emergency stop was hit. Nothing stopped.', 'The artist hit the emergency stop, and drove on. That is one way to use it.']
      },
      toilet: {
        ...hit('site toilet'),
        weight: () => 5,
        heads: ['Occupied?', 'A small blue house'],
        say: [
          (K) =>
            `${Of(K, 'site toilet', 'site toilet', 'site toilets')} ${was(K.things['site toilet'])} hit. It was empty. I am almost sure.`
        ]
      },
      chair: {
        ...hit("inspector's chair"),
        heads: ['Nobody sits down here'],
        say: ["The inspector's chair is gone. The inspector is standing now, and writing."]
      },
      safety: {
        ...hit('safety board'),
        heads: ['Safety, for a while'],
        say: ['The safety board was knocked over. I will not add anything to that.']
      },
      kennel: { ...hit('kennel'), heads: ['The dog was out'], say: ['The kennel was hit. The dog was out. He is always out.'] },
      urn: { ...hit('tea urn'), heads: ['No tea, no work'], say: ['The tea urn was hit. All work has stopped.'] },
      limit: { ...hit('limit switch'), heads: ['The limit'], say: ['The car has touched the limit switch. Now we know the limit.'] },
      cones: {
        ...hit('cone', 3),
        weight: () => 3.8,
        heads: ['What cones are for'],
        say: [
          (K) => `Cones show where one must not drive. The artist hit ${num(K.things.cone)} of them.`,
          (K) => `There were ${num(K.things.cone)} more cones this morning. I am told that nobody will notice.`
        ]
      },
      thing: {
        say: [({ thing: t }) => `On the drawing there are ${num(t.n)} more ${t.many} than on the site. The drawing is out of date.`]
      },
      circles: { say: ['The circle is drawn without compasses. I measured it. It is not a circle. It is better.'] }
    },
    closers: [
      'All dimensions are in millimetres. My joy was in metres.',
      'I was given a helmet. I needed it.',
      'Every line has a number. I liked number nine.',
      'It smells of oil and pencil. I have bought the perfume.'
    ],
    verdicts: {
      0: ['Build it. Exactly like this.'],
      1: ['Build it, and stand well back.'],
      2: ['See my notes. There are many notes.'],
      3: ['Do not build this. Frame it.']
    }
  },
  BLACKOUT = {
    ...ANY,
    paper: 'The Candlelight News',
    paint: 'light',
    painted: 'lit up',
    blank: 'dark',
    empty: 'darkness',
    wet: 'the soup',
    places: [
      ['the main street', 0.02, 0.09],
      ['the soup bowl', 0.095, 0.185],
      ['the night market', 0.19, 0.305],
      ['the canal', 0.345, 0.385],
      ['the tunnel', 0.39, 0.505],
      ['the spiral', 0.515, 0.61],
      ['the high road', 0.65, 0.86]
    ],
    things: {
      'crash barrier': ['crash barrier', 'crash barriers'],
      awning: ['shop roof', 'shop roofs'],
      lantern: ['lantern', 'lanterns'],
      'marker post': ['marker post', 'marker posts'],
      neon: ['neon sign', 'neon signs'],
      crate: ['wooden box', 'wooden boxes'],
      dustbin: ['dustbin', 'dustbins'],
      railing: ['railing', 'railings'],
      'street lamp': ['street lamp', 'street lamps'],
      'buns stall': ['bun stall', 'bun stalls'],
      'masks stall': ['mask stall', 'mask stalls'],
      'fruit stall': ['fruit stall', 'fruit stalls'],
      'fish stall': ['fish stall', 'fish stalls'],
      'lamps stall': ['lamp stall', 'lamp stalls'],
      taxi: ['taxi', 'taxis'],
      'bubble car': ['bubble car', 'bubble cars'],
      'shop window': ['shop window', 'shop windows'],
      pinball: ['pinball machine', 'pinball machines'],
      cone: ['cone', 'cones'],
      chain: ['chain', 'chains'],
      'arrow board': ['arrow sign', 'arrow signs'],
      ...all('plush star, plush bunny, plush whale, plush duck, plush bear, plush ghost', 'giant soft toy', 'giant soft toys'),
      // the shops are called after what they sell
      ...all(
        "candles, radio, baths, tea, dumplings, kites, noodles, socks, masks, buns, ices, mended, twine, spoons, umbrellas, pawn, fuses, keys cut, lamps, bulbs, watt's on, karaoke, open, goldfish, hats",
        'shop',
        'shops'
      ),
      'ticket office': ['the ticket office']
    },
    topics: {
      taxi: {
        ...hit('not a taxi'),
        weight: () => 5.4,
        heads: ['It was not a taxi'],
        say: ['The artist hit something that was not a taxi. It said so on the roof.']
      },
      vending: {
        ...hit('vending machine'),
        heads: ['Free drinks'],
        say: [
          (K) =>
            `${Of(K, 'vending machine', 'vending machine', 'vending machines')} ${was(K.things['vending machine'])} hit. There were drinks for everybody, for the first time ever.`
        ]
      },
      washing: {
        ...hit('washing machine'),
        heads: ['The washing is ready'],
        say: [
          (K) =>
            `${Of(K, 'washing machine', 'washing machine', 'washing machines')} ${was(K.things['washing machine'])} hit. The socks have gone in all directions, as socks do.`
        ]
      },
      arcade: {
        ...hit('arcade game'),
        heads: ['Game over'],
        say: [(K) => `The car hit ${of(K, 'arcade game', 'arcade game', 'arcade games')}. GAME OVER, it said, and it was right.`]
      },
      goldfish: {
        ...hit('goldfish stall'),
        weight: () => 5,
        heads: ['Ask the goldfish'],
        say: ['The goldfish stall was hit. The goldfish are fine. They have already forgotten it.']
      },
      transformer: {
        ...hit('transformer'),
        heads: ['Somebody else has light now'],
        say: ['The car hit a transformer. The lights came on in another town.']
      },
      dentist: {
        ...hit('dentist'),
        weight: () => 5,
        heads: ['This will not hurt'],
        say: ['The dentist has lost a wall. He said that it would only hurt a little.']
      },
      colourful: {
        say: [
          (K) =>
            `This morning there was no light here. Now ${Math.round(K.colour * 100)} percent of the road is lit. The candle makers are not happy.`
        ]
      },
      slide: { say: ['The artist goes sideways, and the street lights up. I have asked my electrician to try it.'] },
      giant: { say: ['There was an octopus in the soup. There is no nice way to say that.'] }
    },
    closers: [
      'I saw it by candlelight. My eyebrows will grow back.',
      'It is drawn on black paper, so they gave me a white pencil. I felt young.',
      'I wore my dark glasses, and then I took them off.',
      'It rained on me the whole time. It was worth the shoes.'
    ],
    verdicts: {
      0: ['Leave the lights on.'],
      1: ['Bright. Bring sunglasses.'],
      2: ['It flickers. Shake it.'],
      3: ['Somebody find the switch.']
    }
  },
  MARGINS = {
    ...ANY,
    paper: 'nailed to the abbey door',
    paint: 'gold leaf',
    painted: 'gilded',
    blank: 'bare',
    empty: 'bare paper',
    wet: 'the ink',
    places: [
      ['the foot of the page', 0.02, 0.18],
      ['the outer margin', 0.24, 0.355],
      ['the words', 0.4, 0.53],
      ['the top of the page', 0.6, 0.7],
      ['the space between the lines', 0.765, 0.88],
      ['the last corner', 0.91, 0.985]
    ],
    things: {
      HERBA: ['little plant', 'little plants'],
      ARBOR: ['tree', 'trees'],
      BEZANT: ['gold coin', 'gold coins'],
      MOLA: ['mill', 'mills'],
      MURUS: ['castle wall', 'castle walls'],
      PORTA: ['castle gate', 'castle gates'],
      SAEPES: ['fence', 'fences'],
      PIGMENTUM: ['lump of paint', 'lumps of paint'],
      MACHINA: ['war machine', 'war machines'],
      PAPILIO: ['tent', 'tents'],
      ORGANA: ['the pipe organ'],
      CAMPANILE: ['the bell tower'],
      CATHEDRA: ["the bishop's chair"],
      AURUM: ['the lump of gold']
    },
    topics: {
      letters: {
        if: (K) => (K.things.LITTERA || 0) + (K.things['LITTERA RECENS'] || 0) > 0,
        weight: (K) => 3.8 + Math.min(1.6, (K.things.LITTERA || 0) * 0.15),
        heads: ['A shorter text', 'The spelling has suffered', 'Missing letters'],
        say: [
          (K) =>
            `The artist knocked ${some((K.things.LITTERA || 0) + (K.things['LITTERA RECENS'] || 0), 'letter')} out of the text. It reads better now.`,
          (K) =>
            `A monk needed three years to write this page. The artist took ${some((K.things.LITTERA || 0) + (K.things['LITTERA RECENS'] || 0), 'letter')} out of it in three minutes.`
        ]
      },
      words: {
        ...hit('VERBUM'),
        heads: ['Lost for words'],
        say: [
          (K) =>
            `${Of(K, 'VERBUM', 'whole word', 'whole words')} ${was(K.things.VERBUM)} knocked out of the text. I know what was there. I may not print it.`
        ]
      },
      giant: { say: ['The hill got up. It was a snail. Nobody at the abbey is surprised, and that worries me.'] },
      slide: { say: ['The rabbits held up numbers after the longest slide. I could not read them. They were all very high.'] }
    },
    closers: [
      'I copied it out by hand. It took nine winters.',
      'A snail and a knight are still fighting in one corner. I bet on the snail.',
      'A rabbit asked me to leave. It had a crossbow. I left.',
      'It is all in Latin. I nodded a lot.'
    ],
    verdicts: {
      0: ['Lock it to the shelf with a chain.'],
      1: ['Gild it. Twice.'],
      2: ['Scrape it off and write again.'],
      3: ['The snail wins.']
    }
  },
  QUIET = {
    ...ANY,
    paper: 'The Two Moons Messenger',
    blank: 'empty',
    empty: 'empty paper',
    places: [
      ['the salt lake', 0.02, 0.08],
      ['the dunes', 0.18, 0.275],
      ['the canyon', 0.4, 0.565],
      ['the needles', 0.575, 0.62],
      ['the round mountain', 0.64, 0.81],
      ['the bones', 0.89, 0.965]
    ],
    things: {
      stone: ['stone', 'stones'],
      flag: ['little flag', 'little flags'],
      wall: ['old wall', 'old walls']
    },
    topics: {
      night: {
        ...hit('the night'),
        weight: () => 6,
        seldom: true,
        heads: ['It was only paper', 'Through the night'],
        say: [
          'The night turned out to be made of paper. The artist drove through it. It is day behind it.',
          'I had brought a lamp for the night part. The artist drove a hole into the night, so I took the lamp home again.',
          'There was a night here, painted on paper. Now it has a hole in it, about as wide as a car.',
          'One cannot simply drive through the night, I said. The artist can. It tore.'
        ]
      },
      thing: {
        say: [
          ({ thing: t }) =>
            `It took the wind a thousand years to place the ${t.many}. The artist needed one afternoon for ${num(t.n)} of them.`
        ]
      },
      giant: { say: ['The sand moved, and it was a whale. I had been sitting on it to write this.'] },
      slide: { say: ['There is room here to go sideways for a hundred metres. The artist needed all of it.'] },
      nobody: { say: ['Nobody was knocked over. There is hardly anybody here, I know. It still counts.'] }
    },
    closers: [
      'It is very quiet. I wrote this review in a whisper.',
      'There are two moons in it. I could not choose, so I looked at the car.',
      'I left my footprints in one corner. Nobody has complained yet.',
      'I have been told that it is a desert. I did not feel alone in it for a moment.'
    ],
    verdicts: {
      0: ['Worth the flight.'],
      1: ['One moon out of two. A big one.'],
      2: ['More sand. Less waiting.'],
      3: ['The whale did not wake up for this.']
    }
  },
  ISSUE = {
    ...ANY,
    paper: 'the letters page',
    paint: 'ink',
    painted: 'printed',
    blank: 'blank',
    empty: 'blank paper',
    places: [
      ['the bank', 0.01, 0.12],
      ['the harbour', 0.145, 0.3],
      ['the museum', 0.365, 0.465],
      ['the volcano', 0.475, 0.63],
      ['outer space', 0.66, 0.72],
      ['the rooftops', 0.735, 0.925]
    ],
    things: {
      PAGE: ['loose page', 'loose pages'],
      HOUSE: ['house', 'houses'],
      COLUMN: ['column', 'columns'],
      'LAMP POST': ['lamp post', 'lamp posts'],
      'WATER TOWER': ['water tower', 'water towers'],
      ROCK: ['rock', 'rocks'],
      PALM: ['palm tree', 'palm trees'],
      BALLOON: ['speech balloon', 'speech balloons'],
      CAPE: ['cape', 'capes'],
      LOOT: ['bag of loot', 'bags of loot'],
      CRATE: ['wooden box', 'wooden boxes'],
      'CRATE OF GLUE': ['wooden box', 'wooden boxes'],
      'CRATE OF CAPES': ['wooden box', 'wooden boxes'],
      ARMOUR: ['suit of armour', 'suits of armour'],
      STAR: ['glass star', 'glass stars'],
      CHIMNEY: ['chimney', 'chimneys'],
      BILLBOARD: ['billboard', 'billboards'],
      'CHANGING ROOM': ['changing room', 'changing rooms'],
      HYDRANT: ['fire hydrant', 'fire hydrants'],
      WAREHOUSE: ['warehouse', 'warehouses'],
      'TOY HENCHMAN': ['toy villain', 'toy villains'],
      'PIGGY BANK': ['the giant piggy bank'],
      'GLASS CASE': ['the glass case'],
      'FRONT DOOR': ['the front door of the lair'],
      DOORMAT: ['the doormat of the lair'],
      EGG: ['the famous egg']
    },
    topics: {
      vase: {
        ...hit('VASE (PRICELESS)'),
        weight: () => 5,
        heads: ['It said priceless'],
        say: [(K) => `The sign said PRICELESS. The artist hit ${of(K, 'VASE (PRICELESS)', 'vase', 'vases')}. Now there is nothing to pay.`]
      },
      noise: {
        ...hit('LOUD NOISE'),
        weight: () => 5,
        heads: ['A loud noise'],
        say: ['The artist drove into a loud noise. It made a loud noise.']
      },
      bank: {
        ...hit('THE BANK'),
        weight: () => 5,
        heads: ['How to open an account'],
        say: ['There is a car-sized hole in the bank. So that is how one opens an account.']
      },
      secret: { ...hit('SECRET'), weight: () => 5, heads: ['It was a secret'], say: ['There was a secret. There is not any more.'] },
      getaway: { ...hit('GETAWAY VEHICLE'), weight: () => 5, heads: ['It did not get away'], say: ['The getaway car did not get away.'] },
      doom: {
        ...hit('CRATE OF DOOM'),
        weight: () => 5,
        heads: ['Doom, half price'],
        say: ['A crate of doom was opened, with a car. It was mostly packing paper.']
      },
      buns: { ...hit('CRATE OF BUNS'), heads: ['Buns!'], say: ['A crate of buns was hit. For once a crash smelled wonderful.'] }
    },
    closers: [
      'It costs ten cents. I would have paid eleven.',
      'I read it under the blanket, with a torch.',
      'To be continued, I hope.',
      'The colours miss the lines. So do I, on Mondays.'
    ],
    verdicts: {
      0: ['Buy two. Read one, keep one.'],
      1: ['A strong second issue would help.'],
      2: ['To be continued. Please.'],
      3: ['Not the hero we ordered.']
    }
  },
  FRIDGE = {
    ...ANY,
    voice: KID,
    paper: 'the frij',
    places: [
      ['the cayk', 0.215, 0.36],
      ['the volcayno', 0.555, 0.7],
      ['the raynbow', 0.73, 0.825]
    ]
  }

/** A road that somebody drew with a finger: the things are those of the paper it is on, the rest is about the hand. */
const own = (sheet) => ({
  ...sheet,
  paper: sheet.voice ? sheet.paper : 'The Blank Page',
  places: undefined,
  topics: {
    ...sheet.topics,
    road: {
      good: true,
      if: () => true,
      weight: () => 3.3,
      heads: ['A road by hand', 'Drawn first, driven later', 'This was a blank page'],
      say: [
        'The road is drawn by hand as well. One can tell. I mean that kindly.',
        'First somebody drew the road, and then somebody drove it. I would have stopped after the drawing. I would have been wrong.',
        'There was no road here at all. Somebody needed one, and drew it. This is how all good things start.',
        'I have seen roads built by a hundred people that turn less nicely than this line.'
      ]
    }
  }
})

const SHEETS = { porto: PORTO, sumi: SUMI, works: WORKS, fridge: FRIDGE, blackout: BLACKOUT, margins: MARGINS, quiet: QUIET, issue: ISSUE }
/** The words for a map. */
export const wordsOf = (map) => (map.drawn ? own(SHEETS[map.drawn] || ANY) : SHEETS[map.id] || ANY)
