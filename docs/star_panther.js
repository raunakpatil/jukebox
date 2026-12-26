// Something is walking on the water.
// s is seconds since the needle dropped, bye is seconds since the last note.
// This is the real code. It is running right now, up there.
import { clamp, ease } from './night_drive.js';

const TAU = Math.PI * 2;
export const LAND = 1.2;                // the needle finds the groove
export const TURN = 11.879;             // one turn, sixteen beats
export const ROUND = 44;                // seconds to read this page
export const spin = (s) => (TAU * s) / TURN;
export const beats = (song, seconds) => ((seconds - song.kick) * song.bpm) / 60;


// One, a little before two, three, a little before four.
const LOOP = [[0, 1], [0.75, 0.6], [2, 0.9], [2.75, 0.6]];
export function kick(song, seconds) {
  const at = beats(song, seconds) % 4;
  if (at < 0) return 0;
  let hit = 0;
  for (const [beat, hard] of LOOP) {
    const since = ((at - beat) * 60) / song.bpm;
    if (since >= 0) hit = Math.max(hit, hard * ease(0, 0.05, since) * Math.exp(-4.2 * since));
  }
  return hit * (1 - 0.55 * hush(song, seconds));
}


// How many of those hits there have been, and how hard the last one was.
export function thump(song, seconds) {
  const b = beats(song, seconds);
  const last = LOOP.findLastIndex(([beat]) => ((b % 4) + 4) % 4 >= beat);
  return { id: Math.floor(b / 4) * 4 + last, hard: LOOP[last][1] };
}


// First the lake. Then the stars in it get up.
export const flooded = (s, bye) => ease(1.5, 4.4, s) * (1 - ease(2.6, 4.4, bye));
export const gathered = (s, bye) => ease(3.4, 7, s) * (1 - ease(0.2, 2.4, bye));


// The chorus: it cannot stay one size. It never stops moving, either.
// The walk gathers itself and becomes a run. The front paws hit the water as the chorus does,
// the hind paws push off one beat later, and it does not come down again until the chorus is over.
// Up there it grows, and turns out to have been made of stars.
const glide = (a, b, x) => {             // no corners at either end, not even in how fast it speeds up
  const k = clamp((x - a) / (b - a));
  return k * k * k * (k * (k * 6 - 15) + 10);
};
const most = (list, f) => Math.max(0, ...list.map(f));
const during = (song, t, [a, b], [c, d]) => most(song.choruses, ([from, to]) => glide(from + a, from + b, t) * (1 - glide(to + c, to + d, t)));
export const crouch = (song, t) => most(song.choruses, ([from]) => glide(from - 2.2, from - 0.7, t) * (1 - glide(from - 0.7, from + 0.3, t)));
export const running = (song, t) => during(song, t, [-1.25, 0.05], [-0.1, 1.7]);
export const grown = (song, t) => during(song, t, [-0.25, 2.3], [-1.9, 1.0]);
export const aloft = (song, t) => during(song, t, [60 / song.bpm, 2.5], [-2.3, 0]);
export const burst = (song, t) => during(song, t, [0.6, 2.2], [-2.1, -0.1]);
export const landed = (song, t) => most(song.choruses, ([from]) => glide(from - 0.15, from + 0.1, t) * Math.exp(-1.8 * Math.max(0, t - from)));

// The bridge: head down, belly low, no hurry at all.
export const hush = (song, t) => most(song.hush, ([from, to]) => ease(from - 1, from + 2, t) * (1 - ease(to - 2, to, t)));


// THE CAT. Its body is a real model (see models/README.txt). These are the thoughts that move it.
// Measured on the model: nose near 0.77, hips near -0.52, shoulders near 0.33, and the ground at 0.
export const TALL = 0.43;               // one of those, in this room
export const SPOT = [-0.1, 0.47];       // where it walks. The lake moves, it does not
export const FEET = [
  { name: 'LF', hind: false, side: 1, lands: 0 },
  { name: 'RH', hind: true, side: -1, lands: 0.375 },
  { name: 'RF', hind: false, side: -1, lands: 0.5 },
  { name: 'LH', hind: true, side: 1, lands: 0.875 },
];
const UNDER = { hind: -0.5, front: 0.315 };  // where a foot is when the leg is straight down
const DOWN = 0.66;                      // a prowl: feet are down more than up

// As far as the water carries a foot in one step.
const pace = (song) => (TAU * Math.hypot(...SPOT) * 120) / (TURN * song.bpm * TALL);
const wrap = (v) => ((v % 1) + 1) % 1;

// A value that goes through its keys, round and round, without a corner anywhere.
function track(keys, at) {
  const n = keys.length;
  let i = keys.findLastIndex(([u]) => at >= u);
  if (i < 0) i = n - 1;
  const key = (k) => [keys[((k % n) + n) % n][0] + Math.floor(k / n), keys[((k % n) + n) % n]];
  const [p, q, r, z] = [key(i - 1), key(i), key(i + 1), key(i + 2)];
  const u = at < q[0] ? at + 1 : at;
  const long = r[0] - q[0];
  const k = (u - q[0]) / long;
  return q[1].slice(1).map((v, j) => {
    const to = r[1][j + 1];
    const m0 = ((to - p[1][j + 1]) / (r[0] - p[0])) * long;
    const m1 = ((z[1][j + 1] - v) / (z[0] - q[0])) * long;
    return (2 * k ** 3 - 3 * k ** 2 + 1) * v + (k ** 3 - 2 * k ** 2 + k) * m0 + (3 * k ** 2 - 2 * k ** 3) * to + (k ** 3 - k ** 2) * m1;
  });
}

// What a foot does in one step. 0 is touching down, DOWN is leaving.
// Which way the wrist or heel is from the ball of the foot, and how far the toes hang.
const FRONT = [
  [0.00, -0.40, 0.92, -0.05], // lands reaching, flat
  [0.16, -0.14, 0.99, 0.00],
  [0.36, 0.16, 0.99, 0.00],   // a pillar
  [0.56, 0.52, 0.86, 0.10],
  [0.66, 0.76, 0.65, 0.55],   // rolls over the toes
  [0.76, 0.86, 0.50, 1.55],   // curls: the paw hangs from the wrist
  [0.86, 0.50, 0.86, 1.05],
  [0.94, -0.22, 0.97, 0.20],  // and opens
];
const HIND = [
  [0.00, -0.46, 0.89, -0.03],
  [0.20, -0.40, 0.92, 0.00],
  [0.42, -0.26, 0.97, 0.00],
  [0.58, 0.04, 1.00, 0.12],   // the heel comes up
  [0.66, 0.30, 0.95, 0.50],   // pushes off the toes
  [0.76, 0.10, 0.99, 0.95],
  [0.88, -0.36, 0.93, 0.45],
];

// Where the foot is: carried back by the water, then picked up and put down in front.
// Water gives. The paw touches it on the beat, sinks in as it takes the weight, and is out again when it leaves.
const SINKS = 0.080;
function stepAt(at, reach, lift) {
  if (at < DOWN) return [reach * (0.5 - at / DOWN), -SINKS * glide(-0.02, 0.17, at) * (1 - glide(0.40, DOWN + 0.02, at))];
  const k = (at - DOWN) / (1 - DOWN);
  const m = (-reach * (1 - DOWN)) / DOWN; // already moving when it leaves, still moving when it lands
  const x = (2 * k ** 3 - 3 * k ** 2 + 1) * -0.5 * reach + (k ** 3 - 2 * k ** 2 + k) * m + (3 * k ** 2 - 2 * k ** 3) * 0.5 * reach + (k ** 3 - k ** 2) * m;
  return [x, lift * Math.sin(Math.PI * k ** 0.82) ** 1.15];
}

// The tail. k runs from the root, 0, to the tip, 1; the answer is how far it points up from straight back.
// Nobody moves a tail. The hips move, and the rest hears about it later: a wave, bigger the further it gets.
const through = (keys, k) => {           // one smooth line through a few numbers
  const at = clamp(k) * (keys.length - 1);
  const i = Math.min(keys.length - 2, Math.floor(at));
  const u = at - i;
  const [p, q, r, z] = [keys[Math.max(0, i - 1)], keys[i], keys[i + 1], keys[Math.min(keys.length - 1, i + 2)]];
  return q + 0.5 * u * (r - p + u * (2 * p - 5 * q + 4 * r - z + u * (3 * (q - r) + z - p)));
};
const HANGS = [-0.80, -0.92, -0.82, -0.52, -0.10, 0.50];
const FLIES = [-0.05, 0.12, 0.22, 0.18, 0.08, 0.16];


// It walks to the drums. A front paw on every beat, and a hind paw on the quick hit just before it.
// The weight goes from side to side. The head stays level, because it is watching something.
export function prowl(song, seconds) {
  const b = beats(song, seconds);
  const crouched = crouch(song, seconds);
  const low = Math.max(0.7 * hush(song, seconds), crouched);
  const reach = pace(song) * DOWN;
  const load = (lands) => Math.cos(TAU * (b / 2 - lands - 0.33)); // 1 when all the weight is on that leg
  const sway = Math.sin(TAU * (b / 2 + 0.11));
  const bob = Math.cos(TAU * (b - 0.67));  // it sinks a little into every beat
  // now and then it looks at you
  const glance = ease(0.62, 0.68, (b / 32) % 1) * (1 - ease(0.86, 0.92, (b / 32) % 1));
  const flick = Math.exp(-3 * ((b + 2) % 4)) * ease(0, 0.3, (b + 2) % 4);
  const feet = {};
  for (const l of FEET) {
    const at = wrap(b / 2 - l.lands);
    const [x, y] = stepAt(at, reach, (l.hind ? 0.05 : 0.095) * (1 - 0.3 * low));
    const [hz, hy, toes] = track(l.hind ? HIND : FRONT, at);
    feet[l.name] = { ball: [(l.hind ? UNDER.hind : UNDER.front) + x, y], heel: [hz, hy], toes, slide: l.hind ? 0 : 0.36 * x, load: load(l.lands) };
  }
  return {
    lift: -0.072 - 0.090 * low + 0.006 * bob,
    nose: 0.02 + 0.10 * low + 0.10 * crouched + 0.010 * bob,
    arch: 0.10 * low,
    sway: 0.055 * sway,
    roll: 0.030 * sway,
    neck: 0.50 + 0.22 * low + 0.018 * bob,
    look: 0.16 - 0.10 * low,
    glance: 0.10 + 1.05 * glance,
    feet,
    tail: (k) => through(HANGS, k) + (0.02 + 0.22 * k) * Math.sin((TAU * b) / 4 - 2.8 * k) + 0.04 * k * Math.sin(TAU * b - 3 * k) + 0.45 * flick * k * k,
    swing: (k) => (0.05 + 0.42 * k) * Math.sin((TAU * b) / 8 - 3 * k),
  };
}


// Every two beats, one whole bound. The front feet strike on one beat, the hind feet on the next.
// Front feet strike and the back arches over them; the hind legs swing through and
// land ahead; they push; and then for a moment nothing touches anything.
//       when  height  nose  arch   front paw     tail
const BOUND = [
  [0.00, -0.02,  0.20, -0.05,  0.40, -0.52,  0.75],
  [0.12, -0.05,  0.19, -0.45,  0.02, -0.56,  0.90],
  [0.25, -0.02,  0.07, -0.95, -0.40, -0.45,  0.72],
  [0.37,  0.05, -0.05, -1.00, -0.26, -0.30,  0.40],
  [0.49,  0.06, -0.15, -0.60,  0.10, -0.27,  0.12],
  [0.62,  0.06, -0.18,  0.25,  0.42, -0.26, -0.02],
  [0.76,  0.09, -0.12,  0.95,  0.60, -0.17,  0.02],
  [0.89,  0.14,  0.05,  0.80,  0.57, -0.28,  0.30],
];
// how the front paws hang: which way the heel is, and how far the toes drop
const PAWS = [
  [0.00, -0.33,  0.94,  0.00],
  [0.12,  0.14,  0.99,  0.00],
  [0.25,  0.75,  0.66,  1.10],
  [0.37,  0.90,  0.43,  1.70],
  [0.49,  0.86,  0.51,  1.60],
  [0.62,  0.43,  0.90,  0.85],
  [0.76, -0.43,  0.90,  0.20],
  [0.89, -0.54,  0.84,  0.05],
];
// The hind legs, joint by joint, in degrees, because a paw in the right place is not enough.
// The thigh, forward from straight down. The knee only folds back, the hock only folds forward,
// neither ever quite straightens, and they open together when it pushes. Then how far the toes curl.
const HINDS = [
  [0.00, -18,  70,  58,  25],   // let go of the long stretch, and fold
  [0.12,  26, 104,  86,  30],   // swing through, tucked up
  [0.25,  66, 100,  72,  20],
  [0.37,  84,  76,  42,   5],   // reach in under the belly
  [0.50,  60,  60,  40,   0],   // down
  [0.57,  34,  62,  50,   0],   // the whole cat goes over it
  [0.64,   2,  44,  34,  10],   // and push
  [0.72, -24,  38,  26,  30],   // stretched right out behind
  [0.86, -32,  42,  32,  35],
];
const BONES = [0.289, 0.197, 0.155];    // thigh, shin, foot
function hindLeg(at) {
  const [thigh, knee, hock, curl] = track(HINDS, at).map((v) => (v * Math.PI) / 180);
  const [shin, foot] = [thigh - knee, thigh - knee + hock];
  const [a, b, c] = BONES;
  return {
    reach: [a * Math.sin(thigh) + b * Math.sin(shin) + c * Math.sin(foot), -a * Math.cos(thigh) - b * Math.cos(shin) - c * Math.cos(foot)],
    heel: [-Math.sin(foot), Math.cos(foot)],
    toes: 0.17 - foot + curl,
  };
}
export const STRIKES = [
  { foot: 'LF', at: 0 }, { foot: 'RF', at: 0.02 },
  { foot: 'LH', at: 0.5 }, { foot: 'RH', at: 0.52 },
];
export function bound(at, b = 0) {
  const u = wrap(at);
  const [lift, nose, arch] = track(BOUND, u);
  const hoist = (k) => track(BOUND, wrap(u - 0.05 - 0.22 * k))[5]; // the tip finds out last
  const feet = {};
  for (const l of FEET) {
    // one side leads, a breath ahead of the other
    const when = wrap(u - (l.side < 0 ? 0.02 : 0) + 0.012);
    if (l.hind) {
      feet[l.name] = { ...hindLeg(when), slide: 0, load: 0, dry: true };
      continue;
    }
    const pose = track(BOUND, when);
    const [hz, hy, toes] = track(PAWS, when);
    feet[l.name] = { reach: [0.70 * pose[3], 0.70 * pose[4]], heel: [hz, hy], toes, slide: 0.09 * pose[3], load: 0, dry: true };
  }
  return {
    lift: 0.75 * lift, nose, arch, sway: 0, roll: 0,
    neck: 0.30 - 0.25 * nose, look: 0.10, glance: 0,
    feet,
    // two waves down one rope: a quick one from the hips, and a long slow one of its own
    tail: (k) => through(FLIES, k) + 0.34 * hoist(k) * (1 - 0.35 * k) + (0.04 + 0.44 * k) * Math.sin(TAU * u - 6 * k - 0.6) + (0.04 + 0.28 * k) * Math.sin((TAU * b) / 4 - 3.4 * k),
    swing: (k) => (0.05 + 0.50 * k) * Math.sin((TAU * b) / 4 - 4.6 * k + 1.1),
  };
}
// The chorus starts on an even beat, and so does every bound.
export const gallop = (song, seconds) => bound(beats(song, seconds) / 2, beats(song, seconds));

// Which step each foot is on. When the number changes, that paw has just hit the water.
export function steps(song, seconds) {
  const b = beats(song, seconds) / 2;
  return [
    ...FEET.map(({ name, hind, lands }) => ({ foot: name, hind, run: false, id: Math.floor(b - lands) })),
    ...STRIKES.map(({ foot, at }) => ({ foot, hind: foot[1] === 'H', run: true, id: Math.floor(b - at) })),
  ];
}

export const GOODNIGHT = 4.8;           // seconds from last note to a plain record
