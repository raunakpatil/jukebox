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


// Eight beats in, the metal stands up. When the drums leave
// it lies down in the pool. When they come back, so does it.
// After a pause it starts from cold vinyl again.
const spring = (t) => (t < 0 ? 0 : 1 - Math.exp(-3.1 * t) * Math.cos(5.6 * t));
export function standing(song, seconds, bye, resumed = null) {
  const beat = 60 / song.bpm;
  let up = spring(seconds - Math.max(song.kick + 8 * beat, (resumed ?? -9) + 6 * beat));
  for (const [away, back] of song.rests) {
    if (resumed !== null && away < resumed) continue;
    if (seconds > away) up *= 1 - ease(away, away + 2.4, seconds);
    if (seconds > back) up = spring(seconds - back);
  }
  return up * (1 - ease(0.1, 1.9, bye));
}


// It cannot decide what to be. Sixteen beats each.
export const FORMS = ['column', 'drop', 'halo', 'braid', 'school'];
export function becoming(song, seconds) {
  const beats = Math.max(0, ((seconds - song.kick) * song.bpm) / 60 - 8);
  const turn = Math.floor(beats / 16);
  return {
    from: (turn + FORMS.length - 1) % FORMS.length,
    to: turn % FORMS.length,
    mix: turn ? ease(0, 2.2, beats - turn * 16) : 1,
  };
}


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
`;
