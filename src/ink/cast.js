// Everything that stands on a sheet is made of two things, paper and pen strokes, and there is one program for each, whoever is drawn with it: the town, the tools, people, birds, rivals, and what flies when something breaks.
//
// Before a sheet can be shown the graphics driver has to translate its programs, on Windows one after the other. Most of that time went into these vertex shaders, and there was a pair of them for everybody.
// Now a number says who it is (uRole). Whoever it is: a piece has a middle (c), and from it go one or two directions (u: half a stroke, or the way to a corner of the paper; n: which way the paper faces). The piece is carried along,
// it may come loose and fly, and what comes out is a ribbon or a triangle like any other. How it is written down matters as much as how much it is: docs/INK.md, "Quick to translate".
import * as THREE from 'three'
import { JIG } from './crayon.js'
import { soft } from './glsl.js'

export const TOWN = 0,
  LOOSE = 1, // paper that is written anew from frame to frame: tools, tape (src/race/tools/paper.js)
  PUPPET = 2, // people, birds, props: small models with bones (src/ink/actors.js)
  RIVAL = 3, // the same, and a car
  SPLINTER = 4 // one stroke by itself (src/ink/marks.js)
export const ROLE = /* glsl */ `
const int TOWN = ${TOWN}, LOOSE = ${LOOSE}, PUPPET = ${PUPPET}, RIVAL = ${RIVAL}, SPLINTER = ${SPLINTER};
#ifdef ONLY // a program for one of them alone
const int uRole = ONLY;
#else
uniform int uRole;
#endif
`
/**
 * Numbers for the corners of a shape. Bytes and whole numbers go to the graphics card as fractions of the largest there is, and the shader multiplies:
 * for whole numbers that arrive as they are, Windows translates the whole vertex shader a second time, in the moment in which it is first used.
 */
export const share = (array, n, each = false) =>
  new (each ? THREE.InstancedBufferAttribute : THREE.BufferAttribute)(array, n, !(array instanceof Float32Array))

/**
 * A table for so many figures, each times four numbers for every one of them, one after the other. Whoever does not belong to the town is written down in one, and finds himself by his number:
 * brought along by the corners of the shapes, a house would have to carry these numbers too, and pay for it on a weak card.
 */
export function table(count, each) {
  const beside = Math.floor(1024 / each),
    rows = Math.ceil(count / beside),
    t = new THREE.DataTexture(new Float32Array(beside * each * rows * 4), beside * each, rows, THREE.RGBAFormat, THREE.FloatType)
  t.needsUpdate = true
  return { uBones: { value: t }, uBeside: { value: new THREE.Vector2(beside, each) } }
}
/** Of such a table, the figures from this one up to that one have changed: they are sent row by row. */
export function rewritten(bones, from, to) {
  const t = bones.uBones.value,
    { x: beside, y: each } = bones.uBeside.value
  if (t.updateRanges.length > 99) {
    // nobody has looked at it for a while: then all of it goes, and not a hundred times the same
    t.clearUpdateRanges()
    from = 0
    to = beside * t.image.height
  }
  for (let i = from; i < to; ) {
    const end = Math.min(to, (Math.floor(i / beside) + 1) * beside)
    t.addUpdateRange(i * each * 4, (end - i) * each * 4)
    i = end
  }
  t.needsUpdate = true
}

/**
 * How a piece falls that has come loose: a splinter; what is light (paper, cloth, leaves); what is heavy. (Numbers that are chosen while a shader runs come in from outside, or the driver tries to work out something with every one of them.)
 *   uFall: gravity; how many seconds it takes at least to lie down flat; how much it flutters
 *   uHop: after it has come down with a speed of 1, how fast it goes up again, and what comes to that; how long this one hop lasts, and what comes to that
 *   uSlide: how soon it stops sliding, and how much farther it gets (in seconds of flight); and the same for its tumbling
 *   uSpin: how fast it tumbles, from -y to x - y; how high it comes to lie on whatever lies there already, at most and at least
 *   uPush: how much of the push it takes, along the ground and upward
 */
const FALL = {
  uFall: [
    [16, 0.2, 0, 0],
    [5.5, 0.12, 0.5, 0],
    [15, 0.12, 0, 0]
  ],
  uHop: [
    [0, 1.8335, 0, 0.349],
    [0.05, 0, 0.1 / 5.5, 0],
    [0.3, 0, 0.04, 0]
  ],
  uSlide: [
    [-5.7707804, 0.12, -7.2134752, 0.08],
    [-5.0494328, 0.16, -5.7707804, 0.12],
    [-5.0494328, 0.16, -5.7707804, 0.12]
  ],
  uSpin: [
    [30, -15, 0, 0.03],
    [9, -4.5, 0.07, 0.03],
    [26, -13, 0.07, 0.03]
  ],
  uPush: [
    [1, 1, 1, 0],
    [0.6, 0.8, 0.6, 0],
    [1, 1, 1, 0]
  ]
}
export const falling = () => Object.fromEntries(Object.entries(FALL).map(([k, v]) => [k, { value: new Float32Array(v.flat()) }]))

/** What may happen to a piece, whoever it belongs to. */
export const PLAY = /* glsl */ `
/**
 * Everybody but the town is written down in a table (see table() above), and what stands there first is three times four numbers.
 *   a puppet: iA: where its feet are   iB: seconds since it came apart (-1: it is thrown, less: nothing has happened), how fast it was, x and z   iC.w: its seed. Then come its bones
 *   a rival:  the same, only iB: how far an eraser has come from the nose, and from the tail
 *   a splinter: iA: from where, and when   iB: how fast, and half its length   iC: which way it points, and its seed
 */ uniform sampler2D uBones;
uniform vec2 uBeside; // how many of them stand side by side in it, and how much room each takes
vec4 iA = vec4(0.), iB = vec4(0.), iC = vec4(0.);
vec2 gPlace = vec2(0.); // where this one stands
void findMe(float first) {
  float i = first + float(gl_InstanceID), r = floor((i + .5) / uBeside.x);
  gPlace = vec2((i - r * uBeside.x) * uBeside.y, r);
  ivec2 at = ivec2(gPlace);
  iA = texelFetch(uBones, at, 0);
  iB = texelFetch(uBones, at + ivec2(1, 0), 0);
  iC = texelFetch(uBones, at + ivec2(2, 0), 0);
}
uniform vec2 uStands; // 1 0. Or -1 and twice the height of a lake: in there everybody stands on his head
uniform vec4 uFall[3], uHop[3], uSlide[3], uSpin[3], uPush[3]; // FALL
float gLand = 0., gAge = 0., gGone = 0.; // 0 in the air, 1 lying down; seconds since it came apart; 1: nothing is left of it
vec3 gAt0 = vec3(1e5); // where the middle of the piece is now
/** v turned about a level axis (x and z of it), by an angle with this cosine and sine. */ vec3 tip(vec3 v, vec2 k, float c, float s) {
  float a = k.x * v.x + k.y * v.z;
  a -= a * c;
  return vec3(v.x * c - k.y * v.y * s + k.x * a, v.y * c + (k.y * v.x - k.x * v.z) * s, v.z * c + k.x * v.y * s + k.y * a);
}
/** c, u, n go in as they were drawn and come out as they are now. id, o0: the thing it belongs to, or b: the bone it hangs on. dice: a number for everything that is left to chance. */ void play(inout vec3 c, inout vec3 u, inout vec3 n, float seed, int id, vec4 o0, int b, float dice) {
  bool town = uRole == TOWN, thrown = uRole == PUPPET && iB.x > -2., loose;
  ivec2 at = row(id);
  vec4 k = texelFetch(uObj, at + ivec2(1, 0), 0), h = texelFetch(uObj, at + ivec2(2, 0), 0), m = texelFetch(uObj, at + ivec2(3, 0), 0); // what it is made of, how high it is; when it was hit, and where; how hard, and how far it falls before that
  // ---- carried along
  if (town ? o0.w > 1.5 : uRole != SPLINTER) {
    vec3 X, Y, Z, pv = vec3(0.), go;
    if (town) {
      vec4 q = texelFetch(uObj, at + ivec2(4, 0), 0);
      vec3 t = q.xyz + q.xyz, a = q.xyz * t, e = q.xxy * t.yzz, w = t * q.w;
      pv = vec3(o0.x, k.y * .5 + o0.z, o0.y);
      go = texelFetch(uObj, at + ivec2(5, 0), 0).xyz;
      X = vec3(1. - a.y - a.z, e.x - w.z, e.y + w.y);
      Y = vec3(e.x + w.z, 1. - a.x - a.z, e.z - w.x);
      Z = vec3(e.y - w.y, e.z + w.x, 1. - a.x - a.y);
    } else {
      ivec2 at = ivec2(float(b) * 3. + gPlace.x + 3., gPlace.y); // three rows of the matrix that says where bone b is
      vec4 x = texelFetch(uBones, at, 0), y = texelFetch(uBones, at + ivec2(1, 0), 0), z = texelFetch(uBones, at + ivec2(2, 0), 0);
      go = vec3(x.w, y.w, z.w);
      X = x.xyz;
      Y = y.xyz;
      Z = z.xyz;
    }
    c -= pv;
    c = vec3(dot(X, c), dot(Y, c), dot(Z, c)) + pv + go;
    u = vec3(dot(X, u), dot(Y, u), dot(Z, u));
#ifdef PAPER
    n = vec3(dot(X, n), dot(Y, n), dot(Z, n));
#endif
  }
  // ---- what it stood on is gone: it drops, and tilts a little
  float age = town ? uTime - h.x : uRole == SPLINTER ? uTime - iA.w : iB.x;
  loose = age > 0. && (town ? o0.w > .5 && (o0.w < 1.5 || o0.w > 2.5) : uRole != RIVAL);
  if (town && loose && m.w > 0.) {
    float tf = sqrt(m.w * .13333333), t = min(age, tf), part = t / tf, tilt = part * part * (fract(o0.x * 7.31) * .22 - .11), ct = cos(tilt), st = sin(tilt);
    vec3 pv = vec3(o0.x, o0.z, o0.y);
    float way = fract(o0.y * 3.7) - .5, l = inversesqrt(way * way + .25);
    vec2 ax = vec2(way * l, l * .5);
    c = tip(c - pv, ax, ct, st) + pv;
    c.y -= t * t * 7.5;
    u = tip(u, ax, ct, st);
    age -= tf;
    h.z -= m.w;
    loose = age > 0.;
  }
  // ---- it has come loose
  if (thrown || loose) {
    float ground = landY(c.xz);
    if (thrown) c.y = max(c.y, ground + .12);
    if (loose) {
      int kind = town ? k.x > 4.5 && k.x < 7.5 ? 1 : 2 : 0;
      vec4 r = rnd4(dice), fall = uFall[kind], hop = uHop[kind], slide = uSlide[kind], spin = uSpin[kind];
      vec3 v = iB.xyz, ax = r.yzw - .5;
      vec2 to = iB.xz * .7 + iA.xz;
      float G = fall.x, an, low;
      if (town) { // pushed by whoever hit it, and away from the place of the hit
        vec3 away = c - h.yzw;
        float d2 = dot(away, away), near = 1. / (d2 * .05 + 1.);
        v = m.xyz * ((r.w * .8 + .2) * (near * .75 + .25)) + away * ((r.x * 6. + 1.5) * near / max(sqrt(d2), .4)) + r.xyz * 2.8 - 1.4;
        v.y = mag(v.y) * .5 + r.y * near * 5. + 1.;
#ifdef PAPER
        v *= uPush[kind].xyz;
#else
        v = v * uPush[kind].xyz * 1.15; // lines fly farther than what they were drawn on
#endif
        to = v.xz * ((sqrt(max((c.y - ground) * (G + G) + v.y * v.y, .01)) + v.y) / G) + c.xz; // where it would come down on level ground: there one asks how high it is
        ax = r.xyz - vec3(.495, .49, .485);
      } else if (thrown) { // a doodle flies apart into its own lines
        float t = age / (age * .6 + 1.);
        c += (r.xyz * vec3(9.2, 6., 9.2) + vec3(iB.y * .3 - 4.6, .4, iB.z * .3 - 4.6)) * t;
        c.y -= age * age * 6.5;
        to = c.xz;
      }
      float gy = max(landY(to), -90.) + r.z * spin.z + spin.w;
      if (thrown) {
        low = 1. - ${soft(0, 0.5, 'c.y - gy')};
        c.y = max(c.y, gy);
        an = (r.x * 24. - 12.) * (age - low * age * .9);
      } else { // up, down, one bounce, and a little way along the ground
        float t1 = (sqrt(max((c.y - gy) * (G + G) + v.y * v.y, .01)) + v.y) / G, t = min(age, t1), after = max(age - t1, 0.), back = G * t1 - v.y, at = after / max(back * hop.z, fall.y);
        low = min(at, 1.);
        low = low * low * (low * -2. + 3.);
        an = ((town ? r.y : r.x) * spin.x + spin.y) * (slide.w - exp2(after * slide.z) * slide.w + t) + sin(age * 5. + seed) * fall.z;
        t += slide.y - exp2(after * slide.x) * slide.y;
        c = vec3(v.x * t + c.x, age < t1 ? age * (age * G * -.5 + v.y) + c.y : max(after * (back * hop.x + hop.y) * (1. - after / (back * hop.z + hop.w)), 0.) + gy, v.z * t + c.z);
      }
      gAge = age;
      gLand = low;
      // it tumbles, and in the end it lies flat
      float ca = cos(an), sa = sin(an);
      ax = normalize(ax);
      u = turn(u, ax, ca, sa);
#ifdef PAPER
      if (town) {
        low *= .93;
        n = normalize(mix(turn(n, ax, ca, sa), vec3(0., 1., 0.), low));
        float late = min(max(age - r.x * 5. - 3.5, 0.) * .66666667, 1.);
        gGone = r.z < .3 ? 0. : late * late * (late * -2. + 3.); // seven in ten are gone after some seconds
      } else gGone = ${soft(0.5, 1.1, 'age')};
      u -= u * gGone;
#else
      if (thrown) {
        u *= 1.5;
        gGone = ${soft(5, 8, 'age')};
      }
#endif
      u.y -= u.y * low;
    }
  }
  gAt0 = c;
}
uniform vec4 uCrest[2], uCrestK[2]; // the colour that is running down the street just now (Session._crests): where its front is, x z, and which way it goes; how high it lifts things, 1 / how long the hump behind it is, 1 / how wide (squared), how far it has come
float gLift = 0.;
/** How high whatever stands at p is thrown as it passes: one jump, and a small one after it. */ float lift(vec2 p) {
  float up = 0.;
  for (int i = 0; i < 2; i++) {
    vec4 f = uCrest[i], k = uCrestK[i];
    vec2 d = f.xy - p;
    float a = d.x * f.z + d.y * f.w, b = d.x * f.w - d.y * f.z, u = clamp(a * k.y, 0., 1.), v = clamp(a * k.y * 2. - 2., 0., 1.);
    if (k.x > 0. && a < k.w) up += ((1. - u) * u + (1. - v) * v * .2) * max(1. - b * b * k.z, 0.) * k.x * 4.;
  }
  return up;
}
/**
 * The page opens like a pop-up book. Whatever stands on it is drawn lying flat, and folds up when the drawing has gone past: every level of it stays level, the way paper mechanisms work.
 * The front of the drawing gets faster the farther out it is, so the stretch over which things rise grows with the distance, and each takes about two thirds of a second.
 * How a thing leans just now: x z: how far for every metre of height, y: how much of that metre is left, w: from which height on.
 */ vec4 popUp(int id, vec4 o0) {
  vec4 lean = vec4(0., 1., 0., 1e5);
  gLift = id > 0 ? lift(o0.xy) : 0.;
  if (id > 0 && uReveal.z < 1150.) {
    vec2 away = o0.xy - uReveal.xy;
    float d = length(away), late = fract(float(id) * .6180339), f = min(max(uReveal.z - 13. - d * (late * .12 + 1.3), 0.) / (d * 1.4 + 12.), 1.) - 1., a = f * f * (f * -4.05 - 2.55), way = sin(a) / max(d, 1.);
    lean = vec4(away.x * way, cos(a), away.y * way, ob(id, 1).z);
  }
  return lean;
}
vec3 upright(vec3 p, vec4 lean) {
  float h = max(p.y - lean.w, 0.);
  return vec3(lean.x * h + p.x, lean.y * h + min(p.y, lean.w) + gLift, lean.z * h + p.z);
}
${JIG} //:vertex
`

/** For whoever draws the paper of the town once more, exactly where it is (the lit windows at night: src/weather/lights.js). */
export const SCENERY = '#define PAPER\n#define ONLY TOWN\n' + ROLE + PLAY
/** What the rivals bring along. */
export const PENCIL = /* glsl */ `
uniform float uShy; // 1: only its lines are left when you come too close; 0: this is the car you drive yourself
uniform vec2 uScarf; // where the scarf is tied (z), and 1 if this is the one who wears it: it is the only thing here that is bent while it moves
vec3 waving(vec3 p) {
  float s = max(uScarf.x - p.z, 0.);
  return vec3(sin(s * 4.6 - uTime * 12.) * s * .15 + p.x, (sin(s * 3.9 - uTime * 9.5 + 1.) * .1 + .05) * s + p.y, p.z);
}
/** Has an eraser been here? r: metres along the car, how far it has rubbed from the nose, how much is drawn again from the tail (src/race/tools/eraser.js). */ bool rubbed(vec3 r) {
  return r.x > r.y * -6. + 3. && r.x > r.z * 6. - 3.;
}
`
/**
 * Paper. A corner of it: position, aN (which way it faces, and what it is made of), aC (colour and shade). qCtr: from there to the middle of its piece, and on which bone it is. qId: which thing it belongs to, and a number of its own.
 * The pieces of a style (docs/INK.md) are for the town alone.
 */
export const FILL_VS =
  '#define PAPER\n' +
  ROLE +
  PLAY +
  PENCIL +
  /* glsl */ `
in vec3 position;
in vec4 aN, aC, qCtr; // qCtr, for loose things: where the corner is on the thing itself, so that the shading sticks to it
in vec2 qId;
vec4 aCtr;
vec2 aId;
out vec3 vW, vN;
out vec4 vC, vM;
out float vS;
uniform vec3 uOwn; // whoever is not the town: how much colour it has from the start, a number of its own (if there is only one), how much it pales with the distance
#ifdef RIVAL_CAR
out vec3 vNl, vAt, vRub; // which way it faces on the car itself, where it is in the world, and for the eraser
#endif
void main() {
  aCtr = qCtr * 32767.;
  aId = floor(qId * 65535. + .5);
  int id = int(aId.x), bone = int(aCtr.w + .5);
  bool town = uRole == TOWN, still = town, whole = true, hidden;
  vec4 o0 = ob(id, 0);
  vec3 p = position, n = aN.xyz;
  float mat = floor(aN.w * 127. + .5), seed = aId.y, base = id > 0 ? o0.z : p.y;
  bool sky = mat > 31.5;
  float fr = sky ? 1. : 0.;
  if (sky) mat -= 32.;
  vW = p;
  if (town) {
    still = o0.w < .5;
    whole = still || o0.w > 1.5 && o0.w < 2.5; // it may be on the move, but it is in one piece
#if MEDIUM == 3
    if (bone > 15 && whole) p = jig(p, bone >> 4, id, o0); // everything is alive
#endif
    //:fillVertex
    if (still) {
      if (mat > 1.5 && mat < 2.5) p.xz += vec2(sin(uTime * 1.7 + p.x * .6 + p.z * .4), cos(uTime * 1.3 + p.z * .7)) * (max(p.y - base, 0.) * uWind * .018);
      else if (mat > 3.5 && mat < 4.5) p += sin(uTime * 3.1 + p.x * 1.4 + p.y * .8 + p.z * 1.1) * uWind * vec3(.042, .021, .07);
    }
  } else if (uRole == LOOSE) {
    vW = qCtr.xyz;
    still = true;
  } else {
    findMe(aId.x);
    vW += iC.w;
#ifdef RIVAL_CAR
    vNl = n;
    if (uScarf.y > 0. && bone == 7) {
      n = (waving(n * .05 + p) - waving(p)) * 20.;
      p = waving(p);
    }
#endif
  }
  if (!still) {
    vec3 u = qCtr.xyz * -163.835, c = p - u; // (u: from the middle of the piece to this corner)
    play(c, u, n, seed, id, o0, bone & 15, town ? float(id) * 3.17 + seed : seed * 17. + iC.w * 91.);
    p = c + u;
  }
  if (town && whole) p = upright(p, popUp(id, o0));
  else if (uRole == PUPPET) p.y += lift(iA.xz);
  vec4 v = viewMatrix * vec4(p.x, p.y * uStands.x + uStands.y, p.z, 1.);
  gl_Position = projectionMatrix * v;
  vN = n;
  vC = aC;
  float fog = rise(uFog.x, uFog.y, -v.z);
  if (town) {
    vec2 q = position.xz;
    float own = paintAt(q), an = id > 0 ? paintAt((o0.xy - q) * .7 + q) : 0., soak = max(own, an), high = position.y - base;
    soak = soak * 1.35 - min(max(high, 0.) * .03, .3) * (1. - soak);
#if MEDIUM == 3
    if (sky) soak = uSkySoak * 1.3; // sun and moon fill in with the sky
#endif
    vM = vec4(soak, mat, fract(float(id) * .6180339), sky ? fog * .34 : fog);
    vS = clamp(high * .7, 0., .9999999);
    hidden = length(q - uReveal.xy) > uReveal.z - 5. || id > 0 && torn(still ? position - qCtr.xyz * -163.835 : gAt0); // paper comes after the lines
#if MEDIUM == 3
    vM.y += 16. * float(bone & 15);
    if (sky && cameraPosition.y > 300.) hidden = true; // from above there is no sky
    if (mat > 10.5) hidden = false; // the fridge was there before there was a drawing
#endif
    if (hidden) gl_Position = vec4(2., 2., 2., 1.);
    //:fillVertexEnd
  } else {
    vM = vec4(max(paintAt(iA.xz) * 1.4, uOwn.x), mat, uRole == LOOSE ? uOwn.y : fract(iC.w), fog * uOwn.z);
    vS = uRole == LOOSE ? 1. : clamp(position.y, 0., .9999999);
#if MEDIUM == 3
    vM.y += 16. * (uRole == LOOSE ? 7. : bone > 15 ? float(bone >> 4) : floor(fract(iC.w * 7.31) * 6.99 + 1.)); // here a bone also says which crayon (x 16); 0: one of their own
#endif
    if (gGone > .98) gl_Position = vec4(2., 2., 2., 1.);
#ifdef RIVAL_CAR
    vAt = p;
    vRub = vec3(position.z + abs(fract(position.x * 1.3 + position.y) - .5) - .25, iB.xy);
    if (distance(iA.xyz + vec3(0., .6, 0.), cameraPosition) < 4.8 * uShy) gl_Position = vec4(2., 2., 2., 1.); // too close to the reader: only its lines are left
#endif
  }
}
`
const WORTH = /* glsl */ `
/** How much of a stroke is there. Fine ones go when a metre of car gets too small on the page to hold them; shading and shadow (bone 10) go with the paper when it is too close. */ float worth(int rank, int b, float z) {
  float d = distance(iA.xyz + vec3(0., .6, 0.), cameraPosition), metre = uRes.y * projectionMatrix[1][1] * .5 / max(d, 1.), room = d + 9. - uShy * 9., k = 1.;
  if (rank > 2) k = ${soft(20, 46, 'metre')};
  else if (rank > 1) k = ${soft(9, 19, 'metre')};
  if (rank > 2 || b == 10) k *= ${soft(4.5, 5.6, 'room')};
#if MEDIUM == 2
  if (b == 10) k = 0.;
#endif
  if (rubbed(vec3(z, iB.xy))) k *= .16; // what an eraser leaves of a line
  return k < .005 ? 0. : k * (${soft(3.6, 5.6, 'room')} * .78 + .22);
}
`
/**
 * Pen strokes: each is a ribbon that always faces the reader, wobbles, overshoots, tapers, and boils at 8 frames a second.
 * aQ: how far along, and on which side. aA aB: its ends. qS: weight, colour, which part of a longer line it is (from, to). qX: overshoot, wobble, rank and what else is to be known, bone. In bytes, see Line in src/kit/world.js.
 */
export const LINE_VS =
  ROLE +
  PLAY +
  PENCIL +
  WORTH +
  /* glsl */ `
in vec2 aQ, qId;
in vec3 aA, aB;
in vec4 qS, qX;
vec4 aS, aX;
vec2 aId;
out vec4 vL, vK; // vL: pixels from its middle, half its width, metres along, strength. vK: how far it has been drawn, rank, a number of its own, how far along
flat out int vKind;
uniform float uFar;
uniform bool uTint; // this is the pass for coloured strokes
uniform int uPencil; // a coloured pencil instead of a grey one: which one, times 8
// what a hand does with a pen, see hand() below
uniform vec4 uNib, uBrush, uWave, uSwing;
void main() {
  aS = qS * 255.;
  aX = qX * 255.;
  aId = floor(qId * 65535. + .5);
  if (uRole > LOOSE) findMe(aId.x);
  int id = int(aId.x), fl = int(aX.z + .5), rank = fl & 3, kc = int(aS.y + .5), bone = int(aX.w + .5);
  bool town = uRole == TOWN, br = false, whole = true, sky = (fl & 8) != 0;
  vec4 o0 = ob(id, 0), r = rnd4(town ? aId.y : iC.w);
  vec3 A = aA, B = aB;
  float seed = aId.y, t = aQ.x, T = mix(qS.z, qS.w, t), w = qS.x * 6.375, base = id > 0 ? o0.z : min(A.y, B.y), len = distance(A, B), show = 1.;
  vKind = kc;
  if (town) {
    br = o0.w > .5;
    whole = !br || o0.w > 1.5 && o0.w < 2.5;
    vec3 over = (B - A) * (qX.x * 1.275 / max(len, 1e-4));
    if (qS.z < .002) A -= over * (r.x * 1.3 + .35);
    if (qS.w > .998) B += over * (r.y * 1.3 + .35);
#if MEDIUM == 3
    for (int i = whole && bone > 15 ? 0 : 2; i < 2; i++) { // first one end, then the other
      vec3 q = jig(A, bone >> 4, id, o0);
      A = B;
      B = q;
    }
#endif
    //:lineVertex
    if (!br && (fl & 4) != 0) {
      vec2 s = vec2(sin(uTime * 1.7 + A.x * .6 + A.z * .4), cos(uTime * 1.3 + A.z * .7)) * (uWind * .018);
      A.xz += s * max(A.y - base, 0.);
      B.xz += s * max(B.y - base, 0.);
    }
  } else if (uRole == RIVAL) {
    show = worth(rank, bone & 15, mix(aA.z, aB.z, t));
    if (uScarf.y > 0. && (bone & 15) == 7) {
      A = waving(A);
      B = waving(B);
    }
  }
  vec3 c = (A + B) * .5, u = (B - A) * .5, n = vec3(0.);
  if (uRole == SPLINTER) {
    float age = uTime - iA.w;
    c = iA.xyz;
    u = normalize(iC.xyz) * iB.w;
    w = r.y * 1.6 + 1.1;
    show = age > 0. ? 1. - ${soft(7, 11, 'age')} : 0.;
  }
  if (br || !town) {
    play(c, u, n, seed, id, o0, bone & 15, town ? float(id) * 3.17 + seed : uRole == SPLINTER ? iC.w : seed * 17. + iC.w * 91.);
    A = c - u;
    B = c + u;
  }
  if (town && whole) {
    vec4 lean = popUp(id, o0);
    A = upright(A, lean);
    B = upright(B, lean);
  } else if (uRole == PUPPET) {
    float up = lift(iA.xz);
    A.y += up;
    B.y += up;
  }
  show -= show * gGone;
  // ---- from A to B, as the reader sees it
  vec4 va = viewMatrix * vec4(A.x, A.y * uStands.x + uStands.y, A.z, 1.), vb = viewMatrix * vec4(B.x, B.y * uStands.x + uStands.y, B.z, 1.);
  bool a0 = va.z > -.25, b0 = vb.z > -.25; // behind the eye
  if (town ? a0 && b0 || kc > 7 != uTint : a0 || b0 || show < .005) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  if (a0) va = mix(vb, va, (-.25 - vb.z) / (va.z - vb.z));
  if (b0) vb = mix(va, vb, (-.25 - va.z) / (vb.z - va.z));
  float dist = -mix(va.z, vb.z, t), near = 1. / (dist * uNib.x + 1.);
  vec4 vp = mix(va, vb, t);
  vp.xyz *= 1. - min(.02 / max(dist, 1.) + uBrush.w, .02);
  vec4 at = projectionMatrix * vp, ca = projectionMatrix * va, cb = projectionMatrix * vb;
  vec2 d = (cb.xy / cb.w - ca.xy / ca.w) * uRes;
  float lp = length(d) * .5;
  d = lp > .01 ? d / lp * .5 : vec2(1., 0.);
  float px = max(w * (near * uNib.z + uNib.y) * uLineK, uNib.w) * uPx * (near * uBrush.y + uBrush.x) * (gLand * uBrush.z + 1.);
#if MEDIUM == 3
  if (town) px *= ((kc & 7) == 0 ? .55 : 1.) * (1. - ${soft(300, 900, 'dist')} * .5); // number 0 is a pencil, and pencils are for grown-ups
#endif
  // ---- the hand: it wobbles, and presses harder where it begins
  float wob = qX.y * 2.55, ph = seed * .37 + uBoil * 1.7 + (town ? 0. : iC.w), far = rise(uFog.x, uFog.y, dist);
  float bend = (sin(T * 6.3 + ph) * uWave.x + sin(T * uWave.w + ph * uSwing.x) * uWave.y + sin(T * 2.2 + seed) * uWave.z) * min(max(lp / uPx * uSwing.y, uSwing.z), uSwing.w) * wob * uPx;
  float pr = 1. - T * .4, strength = (1. - far * .8) * show, along = T * 1.5 + seed;
  vK = vec4(2., 1., fract(seed * .17), T);
  if (town) {
    float fr = sky ? 1. : 0., fade = sky ? far * .3 : far;
    bend *= near * .6 + .7;
    pr = (1. - ${soft(0.55, 1, 'T')} * .55 - (1. - ${soft(0, 0.25, 'T')}) * r.z * .25) * (sin(T * 5. + seed) * .3 + .82);
#if MEDIUM == 3
    pr = sin(T * 5. + seed) * .16 + .92;
    bend *= 2.1;
#endif
    //:lineWidth
    //:linePress
    vec3 mid = (aA + aB) * .5;
    float keep = max(fr, 1. - rise(uFar - uFar * r.w * .3, uFar, dist));
    bool hidden = keep <= 0. || id > 0 && torn(br ? gAt0 : mid);
#if MEDIUM == 3
    if (sky && cameraPosition.y > 300.) hidden = true;
#endif
    if (hidden) at = vec4(2., 2., 2., 1.);
    vK = vec4(1. - r.w * .35 - (length(mid.xz - uReveal.xy) - uReveal.z) * uReveal.w, float(rank), r.w, T);
    strength = (1. - fade * .82) * keep;
    if (br && r.z >= .35) strength *= 1. - ${soft(14, 18, 'gAge')};
    along = T * max(len, .1) * 1.7 + seed;
  } else if (uRole == SPLINTER) {
    pr = 1.;
    strength = show;
    along = t * 3. + iC.w;
    vK.zw = vec2(r.z, t);
    vKind = 0;
  } else {
    vKind = uPencil;
#if MEDIUM == 3
    if (uRole == PUPPET) vKind = bone > 15 ? bone >> 4 : int(fract(iC.w * 7.31) * 6.99 + 1.);
#endif
    if (uRole == RIVAL) {
      //:rivalLine
    }
  }
  float hw = px * pr * .5, side = aQ.y * (hw + 1.);
  vec2 off = vec2(-d.y, d.x) * (side + bend);
  if (town) off += d * (t * 1.2 - .6);
  at.xy += off / uRes * at.w * 2.;
  gl_Position = at;
  vL = vec4(side, hw, along, strength);
}
`
/**
 * What a hand does with a pen, in numbers, for LINE_VS.
 *   uNib: by how much a line gets thinner with every metre, then the width of one that is far away, and what comes to it close by; and thinner than the last number it never gets
 *   uBrush: a brush is broader than a pen, and by the second number broader close by. How much broader a stroke gets that lies on the ground. How far lines are lifted off the paper
 *   uWave: how much there is of each of three waves, and how fast the second one goes. uSwing: how it follows the boiling, by how much longer lines swing more, at least, and at most
 */
export function hand(who, medium) {
  const wax = medium === 3 && who !== RIVAL && who !== SPLINTER,
    brush = medium === 1 && who !== SPLINTER,
    v = (a) => ({ value: new THREE.Vector4(...a) })
  return who === TOWN
    ? {
        uNib: v(wax ? [0.045, 2.5, 2.3, 0] : [0.045, 0.5, 1.5, 0.62]),
        uBrush: v([...(brush ? [1.55, 1.1] : [1, 0]), wax ? 0.3 : 0.5, 0.012]),
        uWave: v([0.5, 0.3, 0.9, 14.1]),
        uSwing: v([2.3, 1 / 60, 0.12, 1.6])
      }
    : {
        uNib: v(wax ? [0.05, 2.3, 2.1, 0] : [0.05, 0.4, 1.4, who === SPLINTER ? 0 : 0.55]),
        uBrush: v([...(brush ? [1.5, 0.8] : [1, 0]), 0, 0.006]),
        uWave: v([0.6, 0.35, 0, 13]),
        uSwing: v([2, 1 / 50, 0.1, 1.4])
      }
}
