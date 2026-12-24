# How the car drives

First a page about what drifting is. Then what we built, what we left out, where every number comes from, and how to change it.

## What drifting is

Push a broom sideways across a floor. The bristles bend, and the more they bend, the harder they push back. A tyre does the same to the road. When you turn the wheel, the tyre points a few degrees away from where it is really going, the rubber bends, and the bending pushes the car round the corner. Engineers call those few degrees the *slip angle*. No slip, no push: every car in every corner is sliding a little.

More angle gives more push, up to about ten degrees. After that the bristles start to let go, and the push stops growing. It does not disappear, though. The road tyre we took our numbers from still gives 94 % of its best at thirty degrees. A sliding tyre has not given up. It is pushing with everything it has, and it has nothing left in reserve.

A tyre also has only one purse. It can spend its grip on turning, on braking or on pushing the car forward, but it is the same money each time. Spend all of it on spinning the wheels, and there is nothing left to hold the car sideways.

So to make a car drift, take some grip away from the back wheels for a moment, and the tail swings wide. There are four classic ways:

- **Power.** Full throttle in the corner. The back tyres spend their grip on pushing.
- **Handbrake.** The back wheels stop turning. A tyre that skids pushes only against the way it skids, not sideways.
- **Brake.** The car leans onto its front wheels. The front bites, the back goes light, and a light tyre holds less.
- **Flick.** Steer away from the corner, then into it. The car swings like a pendulum, and the swing carries the tail past the point where it would have stopped.

Now the nose points into the corner and the car goes round it half sideways. The front tyres pull the nose along. The back tyres drag. And the engine, which now points into the corner too, pushes the car round it. In a drift you steer with your right foot as well.

Why do the front wheels point the wrong way? They do not. They point where the car is going. It is the rest of the car that points somewhere else. A real steering even does this by itself, because the wheels trail behind their steering axis like the wheels of a shopping trolley. Good drivers let the steering wheel run through their hands.

Then why is it hard? Because the balance is a ball on top of a hill, not a ball in a bowl. With a little too much angle, the car wants more. With a little too little, it goes straight. We built a careful model of a car like ours, parked it in a perfect drift, and froze the steering. Every mistake doubled in a quarter of a second. Three degrees too many, and a second and a half later the car had spun. Three degrees too few, and in less than a second it had snapped straight and was on its way round to the other side. Then we let the front wheels follow the road by themselves, and the same mistake hardly grew at all.

That is the secret. Hardly anybody is fast enough to balance a drift alone. You let the car do most of it, and you do the rest.

## What a careful model told us

Before touching the game we built the car properly, once, on paper: `tools/physics/ref.mjs`. Four wheels that can hop, a body that heaves, nods and leans on springs, dampers and anti-roll bars, measured tyres, a limited-slip differential, brakes, a handbrake. Real metres, real seconds, no help. It is far too slow for the game, but you can ask it questions (`node tools/physics/study.mjs`). Its answers:

1. **Which end lets go first is decided by the springs.** Same car, same tyres: with 35 % of the stiffness against leaning in front it ends a corner by spinning, with 65 % in front it ends by pushing straight on. The end that carries more of the lean loads one tyre heavily and one hardly at all, and that pair holds less.
2. **A drift is an unstable balance.** Parked at 33 degrees and 71 km/h it needs 27 degrees of opposite lock and 59 % throttle. Deeper angles need more of both. Hands frozen, errors double every 0.21 s. With front wheels that follow the road by themselves, they stop growing. With 35 degrees of lock there is no steady drift much beyond 40 degrees.
3. **A flick works because the car is already turning when it arrives.** After a flick the car passes 20 degrees in 1.8 s; the same corner without it takes 2.9 s. This works even in a car whose weight cannot move at all. Moving weight comes on top, and a softer car flicks harder.
4. **Brakes start a slide if the rear ones do their share.** With the usual 62 % of the braking in front, a quarter of the brake pedal in a corner only tightens the line. With half of it at the rear, and a slightly softer nose, the same pedal brings the tail round to 29 degrees in a second and a half. Lifting off alone does almost nothing, so the game exaggerates that one: its engine brakes hard, on the rear wheels.
5. **A hump takes weight away.** At 72 km/h over a hump one metre high, the tyres carry 35 % of the car on top and 181 % at the foot.

One trick lets us compare the two. The game has more gravity than the Earth (21 m/s² instead of 9.81) and tyres to match. That is the same as filming a real car and playing the film 1.46 times as fast: lengths and angles stay, times shrink, speeds grow. So 100 km/h in the game feels like 68 km/h in a real car, and a slide that builds in 0.5 s in the game takes 0.73 s in real life. `tools/physics/compare.mjs` drives both cars with the same hands and feet, side by side.

## What was wrong before

The old car (two axles, no springs) felt good, and still differed from the real thing in kind, not only in degree:

- **It held the drift for you.** Wherever you put the stick, between a sixth and full, the car went back to 35 degrees. A tenth more stick moved the angle by a third of a degree. That is a bowl, not a hill. The reason was small: the front wheels followed the road by only 84 %, and that missing bit alone gave the front tyres three quarters of their force with the stick at zero. There was nothing left for the player to say.
- **Weight did nothing.** A flick with a lift ended at 6 degrees; so did the same corner without it. Two thirds of every weight shift was switched off while the tyres gripped, or the brakes would have spun the car.
- **Lean was decoration.** Which wheel carried how much never changed what the car could do.
- **Crests, dips and landings changed nothing.** The car had full grip while it was light, and landed on a stone floor.
- **The road under the wheels was wrong on hills.** By up to 41 cm on Porto, because the search for the nearest piece of road mixed height into distance. And in every bend on a hill it came in little steps, one each metre. Smoothing hid both. Springs do not.
- **It could not repeat itself.** A number that decides grip was not saved, so after UNDO the car carried on slightly differently.

## The model in the game

`src/car/physics.js`, 120 steps a second, in this order:

1. **Hands and feet.** The stick asks for a push at the front tyres, not for an angle of the wheels. The wheels follow the road by themselves and add what the stick asks for. They never turn past 35 degrees.
2. **What each tyre can hold.** Four loads, from the springs of the step before. Twice the load gives 17 % less grip per kilo, so a car that leans on two wheels holds less than one that stands on four. Each wheel has its own ground, so two wheels in the grass hold less and drag the car that way.
3. **Front pair, rear pair.** Slip angle in, sideways push out, along one curve with a peak and a gentle slope behind it. The rear pair shares its grip between pushing and holding. The locked rear axle pushes harder on the wheel that carries more, the outer one, and that turns the car in.
4. **The body.** The tyres push at the road, the mass sits 45 cm above it, so the body leans and nods. Each spring, damper, bar and rubber stop answers. Out come four new loads and the way the body stands. The picture draws exactly that.
5. **In the air** nothing holds. The wing turns the car to meet the ground it is about to land on, and swings the tail in behind the nose. On landing, tyres and dampers take three quarters of the fall at once, the springs and stops take the rest, and the body comes up again slowly.

`src/car/ground.js` says what is under each wheel: the height of the road, how rough it is, and the kerb.

**While everything grips, the car is careful for you.** The front asks for no more than the rear can follow, and the throttle takes only what the tyres have to spare. That is why you can turn hard without thinking. Three things switch this care off: holding DRIFT, weight on the move (a flick, a lift, the brakes), and full throttle with full steering at hairpin speed. That is how a slide starts.

**The balance is a hill with a flat top.** In a real car a mistake grows. In the old one it vanished, whatever you did. Now it fades slowly, and the angle goes where the stick says: a tenth more stick is about 4 degrees more after a second and a half, a tenth less is 7 degrees less. You can stay up there with small hands, and you can fall off on both sides.

**The help** (0 to 1, in the settings; 0.2 on a computer, 0.35 on a phone) is five small hands. It lets the front wheels follow the road more exactly, calms the turning, steadies the angle a little in the gold stretch, catches the car just before it goes round, and leans gently toward the road. It mostly lets go while you hold DRIFT. It also decides how much mercy there is. Full stick in a drift, foot down: with no help you spin after 1.4 s, with 0.2 after 2.5 s, with 0.35 the car goes very deep and comes back, with 0.7 it stops at 40 degrees.

Everything the car needs to carry on is in `Car.FIELDS`. The same inputs give the same drive, to the last bit. A step makes no arrays, objects or closures; the engine underneath still boxes about fifty numbers, 0.8 KB, a quarter of what the old car left behind.

## Things that turn up

**Ramps** (`src/race/ramps.js`). `session.ramps.add({ x, z, yaw, len, w, rise })`: the middle of its foot, the way up, and its size. It grows in a quarter of a second, stands for `life` seconds and crumbles over 0.8, slowly enough for whoever stands on it to settle with it. The ground adds it to the height of every point it is asked about, so every wheel knows. A wheel can climb 12 cm from one moment to the next, which is enough for the foot of any ramp at any speed and too little for its side. That one number is why you go through the side like through paper and are never flung. All of it follows from the clock and one list, so UNDO, slow motion and the flip-book need nothing extra.

**In the air** the wing swings the tail in behind the nose, and the steering helps a little. Before, a car that left a ramp half turned kept turning, 60 degrees a second, and landed sideways.

**Paper wings** (`car.glide(seconds)`). For a few seconds the car is a paper plane. It turns because it leans, as planes do: the turning is 30 m/s² times the tangent of the lean, divided by the speed. Height is paid for with speed, 12 m/s² worth, and paid back on the way down; that is the whole trick of flying without an engine. It keeps about three metres above the road, looks one second ahead along its curve, and climbs over any roof it sees there: the ground keeps a coarse map of roofs, one height for every three metres. Hold DRIFT or the brake to climb. The farther it has strayed, the earlier it turns home. When the time is up it needs a level, dry place on or near the road without roofs, and usually finds one within a second or two. Then it floats down at less than a metre a second, unfolds, and is a car again.

**Rain and snow** (`ground.wet`, `ground.snow`, 0 to 1; whoever makes the weather sets them). Rain leaves 76 % of the grip, snow 52 %, whatever lies underneath. Tyres also get softer: they answer later, give their best at a larger angle, and lose less when they slide. The help stays as strong as it was, and against weaker tyres it counts for more. So slides are longer and slower, not harder. Real snow is meaner: on packed snow at -6 °C a car was measured at 0.35 to 0.38, a third of our road tyre, and nobody would get up the streets of Porto.

**Little hands** (`car.nanny`, 0 to 1). For somebody who is four, the stick does not turn the car. It says where on the road to drive: hold left, and it swerves over and runs along the left side with a wheel on the pavement. The car goes by itself, at the speed the next bends allow, faster with the throttle and at a crawl with the brake. DRIFT throws the tail out, and the hand that keeps the car on the road works in a slide as well: it turns the whole car along with the road, angle and all. Past 40 degrees it holds on tightly, so the car does not go round. A paper plane follows the road in the same way, with the stick choosing the side. And whatever stops the car for a second, wets it, or keeps it from the road for a few, it folds up and is carried home, and nothing can be in the way of that. Six simulated children, one of whom holds everything down at once, drove a minute each on eight sheets: all of them went round, nobody stood still for longer than 1.2 seconds, and the unluckiest was carried home five times.

## The fleet

Underneath they are all the same car with other numbers: `new Car(ground, TUNES.brick)`, from `src/car/tunes.js`. The ray is the one all the rest of this page is about.

- **Needle.** Long and low, pressed down by the air. It runs very straight and turns slowly, because its weight is spread over its length (twice the ray's resistance to turning). A quick flick hardly moves it. Half a second of flick swings it out to 43 degrees, and if you catch it too late it swings as far to the other side: a pendulum.
- **Brick.** Tall and short. It leans twice as far as the ray and slides when you lift, brake or look at it. Then its four driven wheels pull it straight: driven front wheels pull along the way they point, and in a slide they point out of it. It does not spin.
- **4H.** Never gets loose. With DRIFT held it leans on its tail for a moment, 14 degrees, and is straight again in a quarter of a second. It weighs three quarters of the others, and it is the one that gets pushed.
- **2H.** Long even arcs at a modest angle, slow to come and slow to go.
- **HB.** Does everything properly, and gets off the line like a dragster. The only pencil that spins if you overdo it.
- **2B.** Soft and large. It leans, swings wide, slides when you lift, and comes back in its own time.
- **6B.** Weighs twice as much as the others, so in a collision they move and it does not. Slow to turn, fast once it rolls.

| | ray | needle | brick | 4H | 2H | HB | 2B | 6B |
|---|---|---|---|---|---|---|---|---|
| Lean in a hard corner, degrees | 2.4 | 1.8 | 4.7 | 1.7 | 3.0 | 3.5 | 3.5 | 2.8 |
| 0 to 100 km/h, seconds | 2.0 | 1.9 | 1.8 | 2.1 | 2.0 | 1.9 | 1.9 | 2.0 |
| Top speed, km/h | 197 | 217 | 186 | 198 | 204 | 195 | 197 | 224 |
| Tightest corner at 108 km/h, metres | 27 | 28 | 28 | 27 | 30 | 27 | 27 | 29 |
| Angle after half a second of DRIFT | 26 | 18 | 30 | 14 | 20 | 26 | 27 | 25 |
| Quick flick with a lift | 38 | 15 | 47 | 5 | 21 | 42 | 38 | 35 |
| Lifting in a hard corner | 11 | 7 | 21 | 6 | 12 | 13 | 20 | 10 |
| Foot down in a hairpin | 25 | 3 | 5 | 4 | 15 | 38 | 27 | 25 |
| Caught too late: how far to the other side | 43 | 53 | 20 | 22 | 24 | 24 | 10 | 25 |
| Full stick in a slide, no help: spins after | 1.3 s | 1.3 s | never | never | never | 1.2 s | never | never |

None is better than the others. Ten laps by five bots on each of eight sheets take within 3 % of the ray's time, with four exceptions out of 56: the needle on the narrow fridge (4.4 % slower), brick and 2B on the Quiet Planet (about 5 %, one bad lap each), and the 4H there (3.3 % faster).

## What we left out, and why

- **Wheels have no weight of their own.** A real wheel hops 11 to 13 times a second. At 120 steps a second that would be noise, and nobody would see it.
- **One slip angle per axle, not per wheel.** Left and right differ by a degree or two; the loads differ by ten times and more.
- **All of the lean goes through the springs.** In a real car a part goes straight through the arms (roll centres). In the reference that part is about an eighth.
- **No temperature, no wear, no pressure, no camber, no toe.**
- **Hills pull half as hard as they fall.** It was so before, and we kept it. With the full pull the car would still climb everything, but it would be 30 km/h slower at the top of the steepest street of Porto, and as much wilder on the way down.
- **The way up from a jump is short, and landings are soft.** Honest sums threw the car 6.5 m above the street, and a rigid car that lands on one axle first is flung back into the air. We tried both.
- **The car is kinder than a real one.** The brakes never lock the rear wheels, the throttle holds back while everything grips, and turning is damped far more in a slide than any real tyre would do. A real driver feels a slide in his back before he sees it. You only have a screen, and this makes up for it.

## Before and after

Flat ground and a little help (0.25), unless the line says otherwise.

| | before | now |
|---|---|---|
| Tightest corner at 43, 72, 108, 151 km/h | 10.0, 17.5, 32.3, 70.5 m | 8.8, 16.8, 27.0, 52.9 m |
| It bites after (same speeds) | 0.13, 0.09, 0.07, 0.05 s | the same |
| DRIFT for 0.4 s: angle after half a second | 19 degrees | 21 degrees |
| Then hands off: straight again after | 1.1 s | 0.6 s |
| In a held drift, a tenth more stick: 1.5 s later | 0.3 degrees more | 4 degrees more |
| In a held drift, stick let go | grips after 1.9 s | grips after 0.7 s |
| In a held drift, full stick: 2.5 s later | 37 degrees | 83 degrees |
| DRIFT held for good, stick 0.7 | stays at 78 degrees | goes round after 2.4 s |
| Turning force while drifting | 19.9 m/s² | 20.9 m/s² |
| Flick with a lift, 97 km/h: angle after 0.75 s | 5 degrees, no slide | 36 degrees |
| Brakes on in a gentle corner, 112 km/h | swings to 70 degrees | 5 degrees |
| Saving a slide of 56 degrees with full opposite lock | 1.4 s, or 0.9 s if you lift | 1.4 s, or 1.0 s |
| 72 drifts nobody tuned for, shaky hands: misses the angle by | 7.4 degrees | 4.4 degrees |
| ... and never straightens when let go at full throttle | 45 of 72 | 5 of 72 |
| All wishes in `judge()`, 0 is perfect | 139 | 6.5 |
| Mean lap of seven bots: Porto, Sumi, Works | 35.6, 41.7, 41.5 s | 34.0, 41.6, 40.7 s |
| In the air on Porto, on Works | 0.6 to 1.1 s, 0.4 s | 0.8 s, 0.8 s |
| Height of the road under a wheel, worst error | 41 cm | 1 cm |
| Steps in it, in bends on a hill | up to 5 cm, once a metre | none |
| Cost of one step, one car, in Node | 4.2 µs | 2.1 µs |
| The same inputs give the same drive | no | yes, to the last bit |

The bots drove 21 solo runs of two laps: nobody left the road, touched a wall or spun. In three races with six cars nobody had to be put back; one car was knocked past 90 degrees for a tenth of a second, and drove on.

## The numbers

All in `TUNE` in `src/car/physics.js`. Forces are per kilo of car, in m/s². What the shorter formulas inside the step use (where one behaviour hands over to the next) is explained where it stands.

### Measured or reasoned

Leave these alone unless you know better.

| Number | Value | Why |
|---|---|---|
| `g` | 21 | The game's gravity from the start. 2.14 times real, so everything happens 1.46 times as fast |
| `zF zR xF xR` | 1.36, 1.28, 0.86, 0.87 | Where the wheels are, in metres from the middle: the car itself, [blender/car.py](../blender/car.py) |
| `rear` | 0.57 | Weight on the rear wheels. Two mid-engined two-seaters weighed by NHTSA have 55 and 58.5 % |
| `h` | 0.45 | Height of the mass. Those two carry it at 0.39 to 0.43 of their height; ours is 1.16 m tall |
| `kx2 ky2` | 0.30, 1.2 | Resistance to leaning and nodding. The same two: 0.30, and 1.17 to 1.22 |
| `hzF hzR` | 2.2, 2.3 | Springs. In real time 1.50 and 1.57 swings a second, the soft end of what race engineers quote (1.5 to 2.0, 1.5 to 2.5), so that the body moves as far as the arches allow |
| `barF barR` | 28, 21 | Anti-roll bars. Together with the springs 1.8 degrees of lean per g (quoted: 1.0 to 1.8), 48 % of it in front (quoted: the front's share of the weight, 43 %, plus 5) |
| `zeta` | 0.65 | Dampers, share of critical (quoted: 0.65 to 0.70 for racing, 0.25 for comfort). Two thirds of it in bump, one and a half times in rebound, half the slope above 0.18 m/s |
| `bump droop` | 0.04, 0.08 | How far a wheel can go up into its arch and hang out of it, from the model of the car |
| `soft stop` | 0.024, 180000 | The rubber stop begins at 24 mm; hit hard, it carries twice the wheel's load again at 40 mm |
| `sens` | 0.17 | Grip lost when the load doubles. The measured tyre: 0.172. A second one: about 0.18 |
| `over` | 2.5 | More load than this adds nothing; past 3.4 the measured formula would even turn down |
| `fallF` | 0.95 | Front tyre far past its best angle. Measured: 0.94 at 30 degrees |
| `relax` | 0.25 | Metres of rolling before a tyre answers. Quoted: 0.12 to 0.45 |
| `bias` | 0.6 | Braking in front, which is where 60 % of the weight is when the car brakes with one g |
| `lock` | 0.61 | 35 degrees in radians, all that the arches allow |

### Kept from before

| Number | Value | What it is |
|---|---|---|
| `power` | 365 | Watts per kilo. 100 km/h in 2.2 s, top speed 197 km/h |
| `push` | 14.6 | The most the engine pushes at low speed, 0.7 times the car's weight |
| `brake` | 22 | The brakes, 1.05 times its weight. From 197 km/h it stops in 59 m |
| `dragK roll` | 0.0021, 0.35 | Air and rolling, which set the top speed |
| `revMax` | 9 | 32 km/h backwards |
| `ask` | 1 | Full stick asks the front tyres for exactly their best |
| `steerRate backRate` | 13, 18 | The stick needs 1/13 of a second to full and 1/18 back, because keys are all or nothing |
| `minR` | 5.2 | The tightest circle at walking pace, in metres |
| `boost` | 1.5 | Ink gives half as much push again |

### Chosen by hand

| Number | Value | Why |
|---|---|---|
| `sink` | 1.2 | Extra gravity on the way up from a jump. By eye, on Porto and Works |
| `catch` | 0.25 | The part of a fall that is left for the springs and stops |
| `keepF` | 0.8 | Steering that is left under full braking. A real tyre that brakes with everything has none left |
| `save` | 4 | What opposite lock can still do in a deep slide, where 35 degrees of lock are not enough |
| `down downAt` | 0, 0 | How hard the air presses the car down (times speed squared) and how far behind its mass. Only for the needle and the 4H |
| `mass` | 1 | What it weighs in a collision, next to an ordinary car |
| `four` | 0 | The front wheels' share of the engine. Only the brick has driven front wheels |
| `aim` | 0.74 | The angle it likes to be held at, in radians. Only the bots look at this |
| roughness and kerb, in `ground.js` | | At 72 km/h cobbles change a wheel's load by about 14 %, planks by 10, smooth paving by 7, asphalt by 3 to 5, and a kerb by up to 50 for a moment |

### Found by the search

`tools/tune.mjs` looked for these, within the limits written in `RANGE`.

| Number | Value | Allowed | What it does |
|---|---|---|---|
| `mu` | 33 | 22 to 35 | Grip at the load of standing still, 1.57 times the car's weight. The measured road tyre has 1.05; with that, every corner would be half as wide again |
| `stick` | 0.084 | 0 to 0.45 | Extra grip before anything slides. It was 0.34, a small cliff that made up for missing physics |
| `front rearK` | 1.046, 0.924 | 0.92 to 1.05, 0.92 to 1.16 | How grip is shared: a little more in front, so the car turns in |
| `heft` | 0.46 | 0.35 to 1 | How much of a weight shift counts while everything grips |
| `peakF peakR` | 0.159, 0.143 | 0.09 to 0.16, 0.11 to 0.22 | Slip angle of best grip: 9 and 8 degrees. Measured: 10 to 11 |
| `fallR` | 0.7 | 0.55 to 0.96 | What a rear tyre has left in a full slide. Measured with wheelspin: 0.66 |
| `fallAt` | 8 | 2.5 to 8 | Where that is reached, in peak angles. Far out: a long slope, no cliff |
| `keep` | 0.49 | 0.35 to 0.85 | Sideways grip the rear keeps at full throttle. This lets you hold a drift with your foot down |
| `hand` | 0.73 | 0.45 to 0.95 | What is left of the rear's grip while DRIFT is held |
| `handIn handOut` | 2, 5.7 | 2 to 6, 1.5 to 6 | DRIFT takes half a second to work in full, and a fifth of a second to let go |
| `handDrag` | 0 | 0 to 5 | Braking by the handbrake. None: the slide itself costs enough |
| `askSlide askAt` | 0.816, 1.1 | 0.3 to 1.1, 0.35 to 1.2 | How much the stick still asks for deep in a slide, and at what angle (in radians) |
| `calm` | 5.6 | 0.8 to 9 | How much turning is damped in a slide. This turns "how far round" into "how fast round", which a thumb can handle |
| `k2` | 1.22 | 1.15 to 1.7 | Resistance to turning. The two weighed cars would give 1.62. Ours turns more eagerly |
| `scrub` | 0.63 | 0.6 to 5 | Speed a slide costs, on top of what the tyres take |
| `lsd` | 0.71 | 0.05 to 1 | How firmly the two rear wheels are locked together |
| `deep` | 0.34 | 0.25 to 0.7 | Grip the rear has left when you keep steering in past 35 degrees with your foot down and no help. The price of overdoing it |
| `coast` | 4.2 | 2 to 4.2 | Engine braking, a fifth of the brakes and three times what the reference has, so that lifting does something |
| `ebd` | 0.85 | 0.35 to 0.85 | The most of its grip the rear may use for braking, so that the brakes never lock it |
| `plant` | 0.51 | 0.2 to 0.8 | How much the front holds back when the rear is at its limit |
| `shift swingOut` | 1.19, 1.2 | 0.2 to 1.2, 1.2 to 5 | How strongly a weight shift ends that, and how fast it is forgotten: after 0.8 s at most |
| `follow followH` | 0.91, 1 | 0.78 to 1.02, 0.92 to 1.04 | How exactly the front wheels follow the road by themselves, without help and with all of it. It was 0.80 and 0.96 |

Eleven of them ended at the edge of what they were allowed: `front`, `rearK`, `peakF`, `fallAt`, `handIn`, `handDrag`, `scrub`, `coast`, `ebd`, `shift`, `swingOut`. There the limit decided, not the search, so those limits are choices of ours.

## How to tune it

1. Say what you want as a wish in `judge()` in `tools/tune.mjs`. One line each: a manoeuvre, a number, a range.
2. `node tools/tune.mjs --judge` shows which wishes the car fails, and by how much.
3. `node tools/tune.mjs 400 1` searches for 400 seconds with seed 1 and prints numbers for `TUNE`. Run two or three seeds and compare.
   For another car of the fleet add `--as brick`: it is measured by its own wishes, `WANT` in the same file. Add `--road` for a last round in which it also has to lap five sheets.
4. Look at the result with other eyes: `node tools/drift.mjs` (manoeuvres), `node tools/feel.mjs porto sumi works` (bots), `node tools/physics/torture.mjs` (try to break it), `npm test`. To compare with an older car, give the first one the path of its `physics.js`, and the others the same path after `--car`.

If you only want to turn one screw. We tried each of these; the last column is what happened.

| You want | Turn | What one notch did |
|---|---|---|
| more grip everywhere | `mu` up | 33 to 35: a corner at 100 km/h tightens from 25.1 to 24.0 m |
| drifts that are harder to hold | `calm` down | 5.6 to 4, no help: a mistake of 5 degrees no longer fades, it is 25 degrees after a second and a half |
| drifts that punish more | `deep` down | 0.34 to 0.22, no help: stick at 0.85 spins the car after 1.6 s instead of 1.8 |
| DRIFT that bites sooner | `handIn` up | 2 to 3: 19 degrees instead of 18 after a third of a second |
| slides from the throttle alone | `plant` down | Below 0.45 the car slides whenever you steer hard with your foot down. It comes all at once, so go slowly |
| bigger slides from braking | `heft` up | 0.46 to 0.65: 22 degrees instead of 18 |
| bigger slides from a flick | `shift` up | 1.19 to 1.5: 21 degrees instead of 20 |
| a tail that comes out by itself | `barR` up, `barF` down | 38 and 12: a hard corner ends at 23 degrees instead of 5. The other way round changes little |
| more lean to look at | `hzF hzR` or both bars down | Springs 1.9 and 2.0: 2.7 degrees in a hard corner instead of 2.4 |
| longer jumps | `sink` down | 1.2 to 0.6: 0.5 s in the air instead of 0.4 from the same kick |

## Sources

Read for this, and used:

- J. Edelmann, M. Eberhart, A. Steindl, M. Plöchl, *Post-critical behaviour of the powerslide motion*, Vehicle System Dynamics, 2025, [open access](https://repositum.tuwien.at/bitstream/20.500.12708/213683/1/Edelmann-2025-Vehicle%20System%20Dynamics-vor.pdf). A drift with frozen controls leaves its balance steadily, one way or the other, and ends in a flower pattern on the snow or in a small stable circle. More opposite lock goes with more torque, nearly in proportion.
- R. Y. Hindiyeh, *Dynamics and Control of Drifting in Automobiles*, PhD thesis, Stanford, 2013, [PDF](https://ddl.stanford.edu/sites/g/files/sbiybj25996/files/media/file/2013_thesis_hindiyeh_dynamics_and_control_of_drifting_in_automobiles_0.pdf). Why drift equilibria are saddle points; growth rates of 2.8 and 0.14 per second at 8 m/s on gravel; turning, not sliding, is what the driver has to control.
- E. Velenis and others, *Steady-state drifting stabilization of RWD vehicles*, Control Engineering Practice, 2011, [PDF](https://dcsl.gatech.edu/papers/cep10.pdf). A rally driver measured on dirt: 31 degrees at 8.1 m/s on a 13 m circle, 12.5 degrees of opposite lock, rear wheels turning about 1.7 times as fast as the front ones; four loads and a limited-slip differential in the sums.
- E. Velenis, P. Tsiotras, J. Lu, *Modeling Aggressive Maneuvers on Loose Surfaces: The Cases of Trail-Braking and Pendulum-Turn*, 2007, [PDF, archived](https://web.archive.org/web/2015/http://dcsl.gatech.edu/papers/ecc07a.pdf). The brake entry and the flick, step by step. "Most of vehicle steering on loose surfaces at high speeds is done by using primarily load transfer."
- Stanford Dynamic Design Lab, [Beyond the limits](https://ddl.stanford.edu/content/beyond-the-limits). A driverless car swinging between 40 degrees left and 40 right: lock to lock in about a second, turning at up to 120 degrees a second.
- F. Djeumou and others, *Autonomous Drifting with 3 Minutes of Data via Learned Tire Models*, 2023, [arXiv](https://arxiv.org/pdf/2306.06330). Load on the move matters most at the end of a change of direction.
- M. Giaraffa, OptimumG, *Springs & Dampers* one to six, [collected](https://lfs.net/attachment/32094). Ride frequencies, roll per g, damping ratios, bump against rebound, front share of roll stiffness.
- A maker of racing dampers on [ride frequency](https://www.penskeshocks.com/blog/natural-frequency-ride-frequency-cpm-in-race-suspension). 1.5 to 2.5 Hz for sports and road-race cars without wings.
- Racing Car Dynamics, [Weight transfer](https://racingcardynamics.com/weight-transfer/). The three ways load crosses a car: wheels, arms, springs.
- A tuning magazine, [Basic drift chassis setup](https://motoiq.com/basic-drift-chassis-setup-part-1/3/). Front a little stiffer than the rear, 6 to 8 cm of bump travel, 4 to 5 of droop, soft rear dampers for grip, and never touch the bump stops in the middle of a slide.
- F. Navin, M. Macnabb, C. Nicolletti, *Vehicle Traction Experiments on Snow and Ice*, SAE 960652, 1996, [abstract](https://doi.org/10.4271/960652). A midsize car on packed snow at -6 °C: 0.35 braking, 0.38 sideways, 0.20 driving off.
- G. J. Heydinger and others, *Measured Vehicle Inertial Parameters*, NHTSA, 1999, [PDF](https://www.lfs.net/attachment/44487). Weight, height of the mass and inertia of real cars, two of them mid-engined two-seaters.
- A measured 245/40 R18 tyre, [Project Chrono](https://raw.githubusercontent.com/projectchrono/chrono/main/data/vehicle/sedan/tire/Sedan_Pac02Tire.tir).
- [Tire load sensitivity](https://en.wikipedia.org/wiki/Tire_load_sensitivity) and [Relaxation length](https://en.wikipedia.org/wiki/Relaxation_length): a second tyre (1.10, 1.08 and 0.97 at 4, 6 and 8 kN) and 0.12 to 0.45 m of rolling before a tyre answers, quoted from Milliken, Pacejka and Cossalter.
- Notes after Gillespie's *Fundamentals of Vehicle Dynamics*, [ride](https://bamason2.github.io/ttc066-module/notes/Section_5.html). Wheel hop at 11 to 13 Hz.
- [How to drift](https://drifted.com/how-to-drift) and [Drifting](https://en.wikipedia.org/wiki/Drifting_(motorsport)). The entries, about 80 % throttle to hold a slide, two-way differentials, and letting the wheel spin through your hands.

How respected games do it:

- A big street-racing game, [its handling model](https://web.archive.org/web/20220725064503/https://www.ea.com/games/need-for-speed/need-for-speed-heat/news/under-the-hood-the-handling-model) (archived). Three ways in: stab the throttle, brake so that weight moves forward, or the handbrake for hairpins. The throttle sets the angle, and full throttle spins you.
- An arcade racer about nothing but drifting, [interview](https://gamingbolt.com/inertial-drift-interview-twin-stick-drifts). A second stick sets the angle directly. The four questions its maker asks of every car: how a drift starts, how it ends, how it changes sides, how you get more angle.
- Two makers of arcade racers, [a masterclass on how cars feel](https://gdcvault.com/play/1025383/Vehicle-Feel-Masterclass-Balancing-Arcade). A solid physical model first, then a lot of help on top.

Could not be opened, so nothing here rests on them: the papers of Edelmann and Plöchl (2009) and Hindiyeh and Gerdes (2009, 2014), which are behind paywalls (we used the thesis); the later trail-braking paper of Velenis (a scan without text); the books of Milliken and Pacejka (only quoted second hand); the technique pages of a well-known driving simulator (they need a browser); the video of that masterclass.
