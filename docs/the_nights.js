// The nights that never die. Somebody promised his father he would live.
// Counted in bars, from the first drop. Every door from one day into the next has the same shape.
import { clamp, ease } from './night_drive.js';

const TAU = Math.PI * 2;
export const LAND = 1.2;                // the needle finds the groove
export const ROUND = 34;                // seconds to read this page
export const BEAT = 60 / 130.64;
export const BAR = BEAT * 4;
export const DROP = 45.68;              // the first drop. He jumps
export const TURN = BAR * 8;
export const spin = (s) => (TAU * s) / TURN;
export const bar = (time) => (time - DROP) / BAR;
export const at = (b) => DROP + b * BAR;

// THE LIST. From one bar to another, and which moment of it to begin with, for the ones we have seen before.
export const DAYS = [
  { day: 'camp', from: -26, to: -16 },    // a fire, a tent, a father and a son
  { day: 'balloon', from: -16, to: -8 },  // up, with the sun
  { day: 'cliff', from: -8, to: 4 },      // and off the edge, on the drop
  { day: 'wave', from: 4, to: 8 },
  { day: 'snow', from: 8, to: 12 },
  { day: 'canyon', from: 12, to: 16 },
  { day: 'sail', from: 16, to: 24 },      // far beyond the shores
  { day: 'deep', from: 24, to: 32 },
  { day: 'plane', from: 32, to: 40 },     // nobody makes you do this
  { day: 'fall', from: 40, to: 48 },      // the second drop
  { day: 'chute', from: 48, to: 52 },     // and the door is the one they made themselves
  { day: 'wave', from: 52, to: 53, skip: 1.6 }, // all of it again, a bar each
  { day: 'snow', from: 53, to: 54, skip: 2.0 },
  { day: 'canyon', from: 54, to: 55, skip: 1.15 },
  { day: 'cliff', from: 55, to: 56, skip: 8.1 },
  { day: 'deep', from: 56, to: 57, skip: 5.0 },
  { day: 'balloon', from: 57, to: 58, skip: 5.0 },
  { day: 'home', from: 58, to: 90 },      // the same fire. Everybody came, and nobody sits down
];

// THE DOOR. Two triangles: they appear half a bar early, wait for the beat, and open.
const back = (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;
export function door(b, from, short) {
  const early = short ? 0.20 : 0.5;
  const x = b - (from - early);
  if (x <= 0) return null;
  if (short) { // no time to wait at the door: it is opening from the moment you see it
    const p = clamp(x / (early + 0.16)); const k = clamp((p - 0.18) / 0.82) ** 2.6;
    const w = 0.34 * ease(0, 0.30, p);
    return { size: Math.max(0.001, w + 4.6 * k), gap: 0.23 * w * (1 - k) ** 2, open: p, fill: ease(0, 0.30, p), grow: k };
  }
  const wait = 0.36 * back(clamp(x / (early * 0.55)));
  const k = clamp((b - from) / 0.30);
  return { size: Math.max(0.001, wait + 4.6 * k ** 2.4), gap: 0.23 * wait * (1 - k) ** 1.5, open: k, fill: ease(0, 0.85, x / early), grow: k ** 2.2 };
}

export function today(time) {
  const b = Math.max(DAYS[0].from + 0.01, bar(time));
  const i = DAYS.findIndex((d) => b < d.to);
  const now = DAYS[i < 0 ? DAYS.length - 1 : i];
  const tell = (d) => ({ day: d.day, b: b - d.from + (d.skip ?? 0), long: d.to - d.from, quick: !!d.skip });
  const short = (d) => d.to - d.from < 2;
  const n = DAYS.indexOf(now);
  const old = DAYS[n - 1];
  const opening = old && door(b, now.from, short(now) || short(old));
  if (opening && opening.open < 1) return { was: tell(old), is: tell(now), door: opening };
  const next = DAYS[n + 1];
  const coming = next && door(b, next.from, short(next) || short(now));
  if (coming) return { was: tell(now), is: tell(next), door: coming };
  return { was: null, is: tell(now), door: null };
}

export function kick(song, time) {
  const b = bar(time);
  if (!((b >= 0 && b < 16) || (b >= 40 && b < 58))) return 0;
  const since = ((((b * 4) % 1) + 1) % 1) * BEAT;
  return (Math.floor(b * 4) % 2 ? 0.55 : 0.8) * ease(0, 0.03, since) * Math.exp(-5 * since);
}

// The people go first, still dancing. Then the fire, then the ground.
// What stays is the sign, and it is made of stars. (Those times are in days.js, where the campfire is.)
export const clearing = (time) => ease(165.7, 168.4, time);
export const laid = (s, bye) => ease(1.3, 3.9, s) * (1 - ease(3.4, 4.8, bye));
export const GOODNIGHT = 5;
