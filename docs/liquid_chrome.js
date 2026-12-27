// Somebody left the record on the heater.
// s is seconds since the needle dropped, bye is seconds since the last note.
// This is the real code. It is running right now, up there.
import { ease } from './night_drive.js';

const TAU = Math.PI * 2;
export const LAND = 1.2;                // the needle finds the groove
export const TURN = 10.08;              // one turn, sixteen beats
export const ROUND = 38;                // seconds to read this page
export const spin = (s) => (TAU * s) / TURN;


// Round and soft. It leans in, it does not hit.
export function kick(song, seconds) {
  const beats = ((seconds - song.kick) * song.bpm) / 60;
  if (beats < 0) return 0;
  const since = ((beats % 1) * 60) / song.bpm;
  const quiet = seconds < song.drums || song.rests.some(([a, b]) => seconds > a && seconds < b);
  return (quiet ? 0.25 : 1) * ease(0, 0.09, since) * Math.exp(-3.6 * since);
}


// The vinyl gives way under the needle, and sets again at the end.
export const melted = (s, bye) => ease(1.5, 4.6, s) * (1 - ease(1.5, 3.7, bye));


// THE SHOW. Sixteen beats each, and never the same thing twice.
// What stands there, which world it mirrors, and what the floor is doing.
export const FORMS = ['column', 'drop', 'halo', 'braid', 'school', 'disco', 'pyramid', 'skyline', 'bloom', 'knot', 'gyro', 'heart', 'crown', 'helmet'];
export const FLOORS = ['mirror', 'stars', 'rings', 'grid', 'tiles', 'spots'];
export const SHOW = [
  // the pads. Something wakes up
  ['drop', 'night', 'mirror'], ['helmet', 'night', 'stars'], ['bloom', 'dawn', 'mirror'], ['gyro', 'dawn', 'stars'], ['heart', 'rose', 'rings'],
  // the drums
  ['helmet', 'violet', 'tiles'], ['disco', 'violet', 'grid'], ['knot', 'gold', 'rings'], ['skyline', 'gold', 'tiles'],
  ['school', 'ice', 'stars'],                                                   // a breath
  ['helmet', 'ice', 'tiles'], ['column', 'rose', 'rings'], ['braid', 'rose', 'grid'], ['disco', 'gold', 'spots'],
  ['halo', 'emerald', 'mirror'], ['bloom', 'emerald', 'stars'], ['drop', 'violet', 'spots'], // a long breath
  ['helmet', 'night', 'grid'], ['knot', 'night', 'tiles'], ['pyramid', 'rose', 'rings'], ['crown', 'gold', 'spots'],
  ['heart', 'dawn', 'mirror'], ['gyro', 'ice', 'stars'],                        // another
  ['helmet', 'rose', 'spots'], ['column', 'emerald', 'grid'], ['skyline', 'ice', 'rings'], ['braid', 'gold', 'tiles'],
  ['pyramid', 'night', 'grid'], ['knot', 'violet', 'spots'], ['crown', 'rose', 'tiles'],
  ['school', 'emerald', 'stars'], ['bloom', 'violet', 'mirror'],                // the last one
  ['helmet', 'night', 'tiles'], ['disco', 'rose', 'rings'], ['skyline', 'violet', 'spots'], ['helmet', 'gold', 'grid'],
];
const beatsIn = (song, seconds) => ((seconds - song.kick) * song.bpm) / 60;
export function becoming(song, seconds) {
  const at = Math.max(0, beatsIn(song, seconds)) / 16;
  const n = Math.min(SHOW.length - 1, Math.floor(at));
  const [was, is] = [SHOW[Math.max(0, n - 1)], SHOW[n]];
  const beats = (at - n) * 16;
  return { n, was, is, from: FORMS.indexOf(was[0]), to: FORMS.indexOf(is[0]), mix: n ? ease(0, 1.6, beats) : 1, tide: n ? ease(0, 5, beats) : 1 };
}


// ONE HEAD AT A TIME. Silver has the first eight beats, then it melts, and what sets again is gold.
// mood: 0 the lamps dance, 1 they say something, 2 a heart.
export function helmet(n, beats, kick) {
  const b = beats - n * 16;                                   // how long this has been going on
  const way = { 1: 0, 5: 1, 10: 2, 17: 3, 23: 4, 32: 1, 35: 5 }[n] ?? 1;
  const who = b < 8 ? 0 : 1;
  const solid = b < 8 ? 1 - ease(7.3, 8, b) : ease(8, 8.9, b); // the change
  const c = b - who * 8;
  const nod = Math.cos(beats * Math.PI);                      // down on one, up on two
  const p = { who, solid, y: 0.74 + 0.018 * Math.sin(beats * Math.PI / 4), yaw: 0.10 * Math.sin(b * Math.PI / 8), pitch: -0.14 + 0.09 * nod, roll: 0, awake: 0.85 + 0.35 * kick, mood: 0 };
  if (way === 0) {                                            // somebody is waking up
    const look = who ? 1 : ease(2.5, 5, b);
    Object.assign(p, { yaw: -0.95 * (1 - look), pitch: 0.24 - 0.38 * look + 0.03 * nod, awake: who ? 1 : ease(4, 5.4, b), mood: 1 });
  } else if (way === 2) {                                     // both sides of it, please
    Object.assign(p, { yaw: 1.05 * Math.sin(c * Math.PI / 4) * (who ? -1 : 1), pitch: -0.12 + 0.06 * nod });
  } else if (way === 3) {                                     // all the way round
    Object.assign(p, { yaw: Math.PI * 2 * ease(1, 7, c) * (who ? -1 : 1), pitch: -0.13 + 0.05 * nod });
  } else if (way === 4) {                                     // one to the left, one to the right
    const s = Math.sin(beats * Math.PI / 2);
    Object.assign(p, { yaw: 0.34 * s, roll: -0.15 * s, pitch: -0.14 + 0.05 * nod });
  } else if (way === 5) {                                     // the last one says it plainly
    Object.assign(p, { mood: who ? 2 : 1, pitch: -0.14 + 0.05 * nod });
  }
  return p;
}


// Eight beats in, the metal stands up. When the drums leave or come back
// it ducks into the pool, and something else gets up.
// After a pause it starts from cold vinyl again.
const spring = (t) => (t < 0 ? 0 : 1 - Math.exp(-3.1 * t) * Math.cos(5.6 * t));
export function standing(song, seconds, bye, resumed = null) {
  const beat = 60 / song.bpm;
  let up = spring(seconds - Math.max(song.kick + 8 * beat, (resumed ?? -9) + 6 * beat));
  for (const t of [song.drums, ...song.rests.flat()]) if (seconds > t - beat) up *= 1 - ease(t - beat, t, seconds) + spring(seconds - t);
  return up * (1 - ease(0.1, 1.9, bye));
}


// WORLDS. Everything chrome knows about colour, it gets from the sky.
// dark, bright, left, right, the low sun, the ground behind it.
export const WORLDS = {
  night: [[0.10, 0.13, 0.42], [0.90, 0.94, 1.00], [0.62, 0.20, 0.72], [0.18, 0.74, 0.82], [1.00, 0.66, 0.18], [0.70, 0.22, 0.21]],
  dawn: [[0.42, 0.20, 0.40], [1.00, 0.88, 0.78], [1.00, 0.46, 0.40], [0.50, 0.60, 1.00], [1.00, 0.80, 0.36], [0.90, 0.40, 0.26]],
  rose: [[0.40, 0.04, 0.24], [1.00, 0.76, 0.88], [1.00, 0.16, 0.42], [0.66, 0.24, 1.00], [1.00, 0.52, 0.62], [0.74, 0.10, 0.30]],
  violet: [[0.17, 0.04, 0.46], [0.84, 0.78, 1.00], [1.00, 0.10, 0.80], [0.20, 0.38, 1.00], [0.98, 0.36, 1.00], [0.42, 0.08, 0.60]],
  gold: [[0.34, 0.15, 0.03], [1.00, 0.92, 0.70], [1.00, 0.46, 0.08], [1.00, 0.78, 0.22], [1.00, 0.90, 0.52], [0.72, 0.30, 0.06]],
  ice: [[0.03, 0.22, 0.38], [0.88, 1.00, 1.00], [0.20, 0.62, 1.00], [0.40, 1.00, 0.94], [0.76, 0.96, 1.00], [0.10, 0.36, 0.56]],
  emerald: [[0.02, 0.24, 0.20], [0.84, 1.00, 0.90], [0.10, 0.90, 0.52], [0.10, 0.56, 0.90], [0.92, 1.00, 0.46], [0.08, 0.42, 0.34]],
};


// The colour in the pool drifts all the way round, slowly.
export const TINTS = [
  [0.62, 0.96, 0.95], [0.80, 0.88, 1.00], [0.97, 0.80, 1.00],
  [1.00, 0.86, 0.90], [1.00, 0.95, 0.76], [0.80, 1.00, 0.86],
];
export function tint(seconds) {
  const at = Math.max(0, seconds) / 13;
  const a = TINTS[Math.floor(at) % TINTS.length];
  const b = TINTS[(Math.floor(at) + 1) % TINTS.length];
  const k = ease(0, 1, at % 1);
  return a.map((v, i) => v + (b[i] - v) * k);
}


export const GOODNIGHT = 4;             // seconds from last note to cold vinyl


// How far is this point from the metal? The graphics card asks
// that about forty times for every dot of chrome you can see.
export const METAL = `
float melt(float a, float b, float k) {       // touching things become one thing
  float h = max(k - abs(a - b), 0.) / k;
  return min(a, b) - h * h * k * .25;
}
vec2 turned(vec2 p, float a) {
  return vec2(cos(a) * p.x - sin(a) * p.y, sin(a) * p.x + cos(a) * p.y);
}

float column(vec3 p, float t, float beat) {   // wrung out like a cloth
  vec2 q = abs(turned(p.xz, 2.7 * p.y + .9 * t + .4 * sin(t)));
  float wide = (.150 + .022 * beat) * (1.22 - .40 * p.y);
  vec2 d = q - wide;
  float side = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .030;
  return -melt(-side, .70 - abs(p.y - .52), .10) * .62;
}

float drop(vec3 p, float t, float beat) {     // one big one, thinking
  p.y -= .90 + .035 * sin(1.6 * t);
  float skin = sin(6.2 * p.x + 1.8 * t) * sin(5.4 * p.y - 1.2 * t) * sin(6. * p.z + 2.1 * t);
  return (length(p) - .335 - .030 * beat - .060 * skin) * .74;
}

float halo(vec3 p, float t, float beat) {     // tips one way, then the other
  p.y -= .93;
  p.yz = turned(p.yz, .55 + .55 * sin(.55 * t));
  p.xy = turned(p.xy, .22 * sin(.8 * t));
  float a = atan(p.z, p.x);
  float fat = .092 + .032 * sin(3. * a - 2.1 * t) + .016 * sin(5. * a + 3. * t) + .020 * beat;
  return (length(vec2(length(p.xz) - .405, p.y)) - fat) * .76;
}

float braid(vec3 p, float t, float beat) {    // two strands, one staircase
  float d = 9.;
  for (int i = 0; i < 2; i++) {
    float a = 4.4 * p.y - 2.2 * t + float(i) * 3.14159;
    vec2 at = .200 * smoothstep(-.25, .30, p.y) * vec2(cos(a), sin(a));
    d = melt(d, length(p.xz - at) * .74 - .064 - .012 * beat, .05);
  }
  return -melt(-d, 1.33 + .03 * sin(3. * t) - p.y, .13) * .82;
}

float school(vec3 p, float t, float beat) {   // drops that keep changing friends
  float d = 9.;
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    float a = 1.047 * k + .62 * t + .5 * sin(.7 * t + k);
    vec3 at = vec3((.27 + .15 * sin(.9 * t + 2. * k)) * cos(a), .90 + .34 * sin(.75 * t + 2.4 * k), .36 * sin(a));
    d = melt(d, length(p - at) - .122 - .038 * sin(3.1 * k + .6 * t) - .018 * beat, .24);
  }
  return d * .86;
}

float disco(vec3 p, float t, float beat) {    // you know what this is
  return length(p - vec3(0., .94, 0.)) - .400 - .012 * beat;
}

float pyramid(vec3 p, float t, float beat) {  // six floors, and none of them agree
  float d = 9., at = clamp(floor(p.y / .215), 0., 5.), next = clamp(at + sign(fract(p.y / .215) - .5), 0., 5.);
  for (int i = 0; i < 2; i++) {
    float f = i == 0 ? at : next, w = .56 * (1. - (f + .35) / 6.4);
    vec3 q = vec3(abs(turned(p.xz, .32 * sin(.8 * t + .55 * f) + .15 * t)) - w - .014 * beat, abs(p.y - (f + .5) * .215) - .088);
    d = min(d, length(max(q, 0.)) + min(max(max(q.x, q.y), q.z), 0.) - .012);
  }
  return d * .80;
}

float skyline(vec3 p, float t, float beat) {  // a city that is really a record
  vec2 mid = clamp(floor(p.xz / .2 + .5), -2., 2.), way = sign(p.xz - mid * .2); float d = 9.;
  for (int i = 0; i < 4; i++) {               // this house, and the ones you might bump into
    vec2 g = clamp(mid + way * vec2(i & 1, i >> 1), -2., 2.); float k = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453);
    float h = max(.20 + (1.02 - .15 * dot(g, g)) * (.42 + .34 * sin(1.7 * t + 6.28 * k) + .24 * beat), .10);
    vec3 q = vec3(abs(p.xz - g * .2) - .064, p.y - h);
    d = min(d, length(max(q, 0.)) + min(max(max(q.x, q.y), q.z), 0.) - .020);
  }
  return d * .68;
}

float bloom(vec3 p, float t, float beat) {    // opens, thinks better of it, opens
  p.y -= .52; float d = length(p - vec3(0., .16, 0.)) - .150 - .02 * beat;
  float stem = max(length(p.xz) - .045, p.y);
  for (int k = 0; k < 2; k++) {
    float n = k == 0 ? 6. : 5., a = atan(p.z, p.x) + float(k) * .52 + .25 * t, s = 6.28318 / n;
    a = mod(a + s * .5, s) - s * .5; float r = length(p.xz); vec3 q = vec3(r * cos(a), p.y, r * sin(a));
    float open = (k == 0 ? .95 : .50) + .28 * sin(.75 * t) + .06 * beat;
    q.xy = turned(q.xy, open - 1.5708); q.y -= .27;
    vec3 e = q / vec3(.055, .30, .150); float m = length(e); d = melt(d, (m - 1.) * .055 * min(1. + m, 3.), .05);
  }
  return melt(d, stem, .06) * .60;
}

float knot(vec3 p, float t, float beat) {     // follow it with your finger
  p.y -= .94; p.yz = turned(p.yz, 1.25 + .25 * sin(.5 * t)); p.xz = turned(p.xz, .5 * t);
  float a = atan(p.z, p.x); vec2 q = turned(vec2(length(p.xz) - .345, p.y), 1.5 * a);
  q.x = abs(q.x) - .125;
  return (length(q) - .070 - .012 * beat) * .60;
}

float gyro(vec3 p, float t, float beat) {     // three rings and a small sun
  p.y -= .94; float d = length(p) - .095 - .025 * beat;
  p.xy = turned(p.xy, .8 * t); d = min(d, length(vec2(length(p.xz) - .235, p.y)) - .030);
  p.yz = turned(p.yz, 1.1 * t); d = min(d, length(vec2(length(p.xz) - .355, p.y)) - .034);
  p.xy = turned(p.xy, -.6 * t); d = min(d, length(vec2(length(p.xz) - .485, p.y)) - .038);
  return d * .92;
}

float heart(vec3 p, float t, float beat) {    // it does what hearts do
  p.y -= .92; p.xz = turned(p.xz, .55 * t); p /= .0385 * (1. + .07 * beat);
  p.y = 4. + 1.2 * p.y - abs(p.x) * sqrt(max((20. - abs(p.x)) / 15., 0.)); p.z *= 2. - p.y / 15.;
  return (length(p) - 10.) * .0385 * .42;
}

float helmet(vec3 p, float t, float beat) {   // the metal runs together here, and then it is a helmet
  return (length(p - vec3(0., uHead.x, .02)) - uHead.y) * .9;
}

float crown(vec3 p, float t, float beat) {    // the moment after a drop lands
  float s = 6.28318 / 9., a0 = atan(p.z, p.x) + .22 * t, id = floor(a0 / s + .5), a = a0 - id * s, r = length(p.xz);
  float h = .62 + .22 * sin(1.9 * t + 2.4 * id) + .14 * beat; vec3 q = vec3(r * cos(a), p.y, r * sin(a));
  float lean = .30 + .20 * q.y * q.y; float jet = length(vec2(q.x - lean, q.z)) - .050 + .022 * q.y;
  float d = max(jet, q.y - h); d = melt(d, length(q - vec3(.30 + .20 * h * h, h + .05, 0.)) - .068, .07);
  return melt(d, length(vec2(r - .30, p.y - .06)) - .075, .16) * .66;
}
`;
