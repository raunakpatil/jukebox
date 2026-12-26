// Vinyl is a slow liquid. Drop something in it and see.
// s is seconds since the needle dropped, bye is seconds since the last note.
// This is the real code. It is running right now, up there.
import { ease, kick } from './night_drive.js';
export { kick };

const TAU = Math.PI * 2;
export const LAND = 1.2;                // the needle finds the groove
export const TURN = 10.25;              // one slow turn, 20 beats
export const ROUND = 34;                // seconds to read this page


// The record keeps turning. The ball stays where it is.
export const spin = (s) => (TAU * s) / TURN;
export const BALL = 0.165;              // how big
export const SPOT = [-0.23, -0.5];      // and where it floats
export const TRACK = Math.hypot(...SPOT);


// Lilac, black, lilac, black. One groove, one sentence.
export const LINE = 0.0462;
export const LILAC = [0.77, 0.64, 0.90];
export const SHADE = [0.31, 0.19, 0.46];


// The one groove that carries colour, pink at the ball,
// gold on the far side, red by the time it comes home.
export const INKS = [
  [0.00, 0.84, 0.19, 0.50],
  [0.55, 0.86, 0.14, 0.40],
  [1.30, 0.88, 0.10, 0.12],
  [2.30, 0.93, 0.36, 0.08],
  [3.50, 0.92, 0.65, 0.12],
  [4.60, 0.92, 0.42, 0.09],
  [5.40, 0.85, 0.09, 0.10],
  [6.29, 0.84, 0.12, 0.26],
];


// It goes in with the drums. When they go quiet it climbs out,
// and it waits, and it comes back in with them.
// Pause the song and it is gone. Press play, and it drops again on the beat.
export function drops(song, resumed = null) {
  const beat = 60 / song.bpm;
  let first = song.drums || song.kick + 4 * beat;
  if (resumed !== null && resumed > first - 1) first = song.kick + Math.ceil((resumed + 0.9 - song.kick) / beat) * beat;
  return [first, ...song.rests.map(([, back]) => back).filter((at) => at > first + 1)];
}


// How high the ball is. Falls hard, goes under, bobs up, floats.
const FLOAT = 0.062;
export function height(song, seconds, bye, resumed) {
  const times = drops(song, resumed);
  const last = times.findLast((at) => seconds >= at);
  const next = times.find((at) => seconds < at);
  let high = 2.4;
  if (last !== undefined) {
    const t = seconds - last;
    const swing = (BALL - FLOAT) * Math.cos(5.4 * t) - 0.46 * Math.sin(5.4 * t);
    const calm = 0.011 * Math.sin((TAU * t * song.bpm) / 240);
    high = FLOAT + Math.exp(-2.5 * t) * swing + calm * ease(1, 3, t);
  }
  if (next !== undefined) {
    const t = next - seconds;
    const climb = last === undefined ? 2.4 : 0.62 * ease(3.4, 0.9, t);
    const falling = BALL + 3.4 * t + 4 * t * t;
    high = Math.min(t < 3.4 ? Math.max(high, climb) : high, falling);
  }
  return high + 2.4 * ease(0.3, 1.9, bye) ** 2;
}


// Is it touching?
export const wet = (high) => 1 - ease(BALL * 0.55, BALL * 1.05, high);


// It leaves a whirlpool on this side, then on that side,
// two beats apart, all the way round.
export function whirl(song, seconds) {
  const step = 120 / song.bpm;
  const count = Math.floor((seconds - song.kick) / step);
  const luck = Math.abs(Math.sin(count * 12.9898) * 43758.5453) % 1;
  return { count, luck, side: count % 2 ? 1 : -1, strength: 0.15 + 0.13 * luck };
}


// A rushing groove forgets slowly. By the time it has been
// all the way round, it is nearly straight again.
export const forget = (after) => 0.03 + 1.5 * ease(4.3, 6.1, after);


// Every kick leaves a ring. The drop leaves a big one.
export const ring = (age, size) => size * Math.exp(-1.7 * age) * ease(0, 0.07, age);
export const SPREAD = 0.55;             // how fast it runs


export const GOODNIGHT = 3.4;           // seconds from last note to straight grooves
