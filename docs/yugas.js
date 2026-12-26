// The child in us. Every god is one light, and it only changes shape.
// Everything is counted in bars. b is how many bars this story has been going, p is the pulse: six to a bar.
// Nobody arrives between beats: whoever is next is finished exactly on the first beat of their story.
import { clamp, ease } from './night_drive.js';

const TAU = Math.PI * 2;
export const LAND = 1.2;                // the needle finds the groove
export const ROUND = 44;                // seconds to read this page
export const PULSE = 0.47153;           // the drum
export const BAR = PULSE * 6;
export const FIRST = 0.13;
export const at = (bar) => FIRST + bar * BAR;
export const barOf = (time) => (time - FIRST) / BAR;
export const TURN = BAR * 8;            // eight bars, once round
export const spin = (s) => (TAU * s) / TURN;

// Where the drum leans, inside one bar.
const LEAN = [0.68, 0.78, 0.59, 0.85, 1, 0.41];
export function kick(song, time) {
  const p = (time - FIRST) / PULSE;
  if (p < 0) return 0;
  const since = (p % 1) * PULSE;
  return LEAN[Math.floor(p) % 6] * ease(2, 14, time) * ease(0, 0.03, since) * Math.exp(-5 * since);
}

const { sin, cos, min, max, PI, floor, exp, atan2 } = Math;
const luck = (n) => { const v = sin(n * 12.9898) * 43758.5453; return v - floor(v); };

// Nobody moves. Each story is one moment, held still, and the world goes on round it.
// All it does is turn, and it never stops turning, not even while it is only light.
// Once round for every story, so whoever is finished on the beat is facing you on the beat.
export function turning(bar) {
  const edge = [...STORIES.map((s) => s.from), STORIES.at(-1).to];
  const pace = (i) => 1 / (edge[i + 1] - edge[i]);                                           // turns in a bar
  const at_ = (i) => (i <= 0 ? pace(0) : i >= STORIES.length ? pace(STORIES.length - 1) : (2 * pace(i - 1) * pace(i)) / (pace(i - 1) + pace(i))); // no jolt from one to the next
  if (bar <= 0) return TAU * bar * pace(0);
  const i = min(STORIES.length - 1, edge.findLastIndex((e) => e <= bar));
  const long = edge[i + 1] - edge[i];
  const u = (bar - edge[i]) / long;
  return TAU * (i + u * u * (3 - 2 * u) + long * u * (1 - u) * (at_(i) * (1 - u) - at_(i + 1) * u));
}
const ring = (i, n) => { const a = (TAU * i) / n + PI / 2; return { x: 0.64 * cos(a), z: 0.60 * sin(a), y: 0.02, turn: atan2(cos(a), sin(a)) }; }; // everybody looking out
const asleep = { size: 0.86, z: 0.08, y: 0.10, turn: 0.05, nod: 0.10 };


// THE STORIES. Who is in it, where they stand (x across, z towards you), and how big.
// ground: three colours, how many petals, how fast it flows, how much it winds up, how much of it is water, how high the waves, and a bed of petals.
export const STORIES = [
  {
    name: 'the child', from: 0, to: 5, // the world has ended. There is only water, and a child asleep on it
    ground: { a: [0.02, 0.05, 0.22], b: [0.10, 0.42, 0.62], c: [0.95, 0.62, 0.42], petals: 12, flow: 0.10, wind: 0.0, water: 0.75, wave: 0.014, bed: 1 },
    sky: [[0.10, 0.22, 0.75], [0.42, 0.10, 0.72]], hue: 0.55, dust: ['stars', 0.9],
    cast: { child: { ...asleep, turn: PI + 0.05 } }, // so that he faces us in the middle of it
  },
  {
    name: 'ganesha', from: 5, to: 10, // before anything begins, him
    ground: { a: [0.20, 0.03, 0.05], b: [0.95, 0.44, 0.08], c: [1.0, 0.82, 0.30], petals: 16, flow: 0.16, wind: 0, water: 0, wave: 0.006 },
    sky: [[1.0, 0.50, 0.10], [0.85, 0.16, 0.30]], hue: 0.08, dust: ['petals', 0.9], lamps: 0.8,
    cast: { ganesha: { size: 1.10, z: -0.02 } },
  },
  {
    name: 'the churning of the ocean', from: 10, to: 15, // one mountain, on the back of a tortoise, in an ocean of milk
    ground: { a: [0.10, 0.16, 0.42], b: [0.72, 0.84, 0.95], c: [1.0, 0.62, 0.30], petals: 16, flow: 0.24, wind: 1.5, water: 0.75, wave: 0.050 },
    sky: [[0.12, 0.42, 0.80], [0.90, 0.38, 0.16]], hue: 0.10, dust: ['spray', 1],
    cast: { kurma: { size: 1.18, z: 0.02, y: -0.03, turn: 0.55 } },
  },
  {
    name: 'airavata', from: 15, to: 20, // the first thing to come up out of the milk: a white elephant who makes the clouds
    ground: { a: [0.10, 0.14, 0.46], b: [0.62, 0.78, 1.0], c: [1.0, 0.86, 0.52], petals: 18, flow: 0.20, wind: 0.5, water: 0.55, wave: 0.016 },
    sky: [[0.30, 0.52, 1.0], [1.0, 0.78, 0.40]], hue: 0.56, dust: ['clouds', 1], storm: [0], lamps: 0.7,
    cast: { airavata: { size: 1.30, y: 0.05, turn: -0.50, lit: 0.82 } },
  },
  {
    name: 'lakshmi', from: 20, to: 25, // the chant is for her
    ground: { a: [0.22, 0.03, 0.14], b: [0.95, 0.42, 0.60], c: [1.0, 0.84, 0.44], petals: 14, flow: 0.18, wind: 0.2, water: 0.45, wave: 0.020 },
    sky: [[0.95, 0.30, 0.55], [1.0, 0.62, 0.20]], hue: 0.92, dust: ['petals', 1],
    cast: { lakshmi: { size: 1.12, y: 0.03 } },
  },
  {
    name: 'vishnu, under the serpent', from: 25, to: 33, // seven heads to keep the rain off
    ground: { a: [0.02, 0.03, 0.14], b: [0.12, 0.30, 0.66], c: [0.40, 0.92, 0.95], petals: 8, flow: 0.30, wind: 0.35, water: 1, wave: 0.040 },
    sky: [[0.10, 0.14, 0.60], [0.10, 0.50, 0.62]], hue: 0.50, dust: ['rain', 1], storm: [0, 4],
    cast: { naga: { size: 1.46, z: -0.24, lit: 1.35, nod: -0.22 }, vishnu: { size: 0.98, z: 0.20 } },
  },
  {
    name: 'hanuman', from: 33, to: 40, // he could not tell which herb it was, so he brought the mountain
    ground: { a: [0.02, 0.10, 0.26], b: [0.10, 0.52, 0.62], c: [1.0, 0.58, 0.16], petals: 14, flow: 0.18, wind: 0.2, water: 0.9, wave: 0.026 },
    sky: [[1.0, 0.42, 0.10], [0.10, 0.50, 0.80]], hue: 0.08, dust: ['clouds', 0.9],
    cast: { hanuman: { size: 0.98, y: 0.44, z: -0.10, x: 0.02, tip: 0.06 }, vanaras: { size: 1.04, z: 0.40, y: 0.012 } },
  },
  {
    name: 'ravana', from: 40, to: 48, // ten heads, twenty arms, and a city on fire
    ground: { a: [0.12, 0.02, 0.06], b: [0.70, 0.12, 0.10], c: [1.0, 0.66, 0.14], petals: 20, flow: 0.36, wind: 0.9, water: 0, wave: 0.010 },
    sky: [[1.0, 0.24, 0.08], [0.50, 0.10, 0.60]], hue: 0.98, dust: ['embers', 1], storm: [0, 4], hits: [[1, 0.24, 0.72], [2, -0.22, 0.66], [3, 0.05, 0.86], [5, 0.26, 0.62], [6, -0.2, 0.78], [7, 0, 0.7]],
    cast: { ravana: { size: 1.36, z: -0.06, lit: 1.12 } },
  },
  {
    name: 'durga', from: 48, to: 55, // nobody else could stop him
    ground: { a: [0.16, 0.01, 0.03], b: [0.85, 0.16, 0.06], c: [1.0, 0.80, 0.22], petals: 18, flow: 0.42, wind: -0.8, water: 0, wave: 0.012 },
    sky: [[0.95, 0.20, 0.10], [0.85, 0.42, 0.06]], hue: 0.02, dust: ['embers', 1], storm: [4], hits: [[4, 0.32, 0.55]],
    cast: { durga: { size: 1.02, x: -0.22, z: 0.08, turn: -0.22, y: 0.004 }, mahisha: { size: 0.92, x: 0.42, z: -0.10, lit: 1.7, turn: -0.70, tip: -0.12 } },
  },
  {
    name: 'krishna drives, arjuna shoots', from: 55, to: 62, // who's always our guide
    ground: { a: [0.10, 0.06, 0.03], b: [0.78, 0.46, 0.18], c: [0.40, 0.72, 1.0], petals: 24, flow: 0.80, wind: 0.6, water: 0, wave: 0.010 },
    sky: [[1.0, 0.62, 0.22], [0.20, 0.36, 0.90]], hue: 0.58, dust: ['clouds', 1],
    cast: { ratha: { size: 1.40, turn: 0.18 } },
  },
  {
    name: 'abhimanyu', from: 62, to: 69, // he knew the way in
    ground: { a: [0.05, 0.03, 0.08], b: [0.52, 0.14, 0.10], c: [1.0, 0.66, 0.20], petals: 7, flow: -0.5, wind: 5.2, water: 0, wave: 0.010 },
    sky: [[0.90, 0.24, 0.10], [0.50, 0.24, 0.80]], hue: 0.05, dust: ['army', 1],
    arrows: [1, 2, 3, 3.5, 4, 4.5, 5], mark: [0, 0.80, 0], rain: true,
    cast: { abhimanyu: { size: 1.16, y: 0.004 } },
  },
  {
    name: 'everything there is', from: 69, to: 77, // Arjuna asked to see him as he really is
    ground: { a: [0.08, 0.02, 0.20], b: [0.92, 0.36, 0.62], c: [0.40, 0.95, 0.90], petals: 32, flow: 0.95, wind: 0, water: 0, wave: 0.020 },
    sky: [[0.95, 0.30, 0.80], [0.20, 0.80, 0.95]], hue: 0.85, dust: ['galaxy', 1],
    cast: { vishvarupa: { size: 1.30, z: 0 } },
  },
  {
    name: 'it is the child in us', from: 77, to: 82, // sung on this very beat
    ground: { a: [0.03, 0.03, 0.18], b: [0.30, 0.40, 0.80], c: [1.0, 0.70, 0.60], petals: 12, flow: 0.10, wind: 0, water: 0.6, wave: 0.010, bed: 1 },
    sky: [[0.30, 0.28, 0.90], [1.0, 0.56, 0.40]], hue: 0.60, dust: ['stars', 1],
    cast: { child: asleep },
  },
  {
    name: 'shiva', from: 82, to: 91, // everything ends, on the beat, and starts again
    ground: { a: [0.03, 0.02, 0.12], b: [0.36, 0.12, 0.62], c: [1.0, 0.50, 0.10], petals: 36, flow: 0.55, wind: -1.8, water: 0, wave: 0.016 },
    sky: [[0.35, 0.20, 0.95], [1.0, 0.36, 0.06]], hue: 0.70, dust: ['ring', 1], storm: [0, 4, 8],
    cast: { shiva: { size: 1.24, y: 0.004 } },
  },
  {
    name: 'all of them', from: 91, to: 102, // one light, a hundred names
    ground: { a: [0.10, 0.02, 0.16], b: [0.95, 0.50, 0.20], c: [0.50, 0.90, 1.0], petals: 28, flow: 0.60, wind: 0, water: 0.2, wave: 0.012, bed: 1 },
    sky: [[1.0, 0.50, 0.20], [0.60, 0.25, 0.95]], hue: 0.12, dust: ['petals', 0.8], lamps: 1,
    cast: {
      child: { ...asleep, size: 0.62, z: 0, y: 0.30 }, // held up in the middle
      ...Object.fromEntries(['shiva', 'lakshmi', 'hanuman', 'vishnu', 'ganesha', 'durga', 'vishvarupa'].map((who, i) => [who, { size: { shiva: 0.58, vishnu: 0.58 }[who] ?? 0.49, ...ring(i, 7) }])),
    },
  },
  {
    name: 'the child', from: 102, to: 118, // and then there is only water again, and a child asleep on it
    ground: { a: [0.02, 0.04, 0.20], b: [0.22, 0.34, 0.72], c: [1.0, 0.80, 0.44], petals: 12, flow: 0.07, wind: 0, water: 0.75, wave: 0.010, bed: 1 },
    sky: [[0.20, 0.24, 0.80], [0.90, 0.54, 0.24]], hue: 0.60, dust: ['stars', 1], lamps: 0.8,
    cast: { child: asleep },
  },
];


// WHICH STORY IS IT?
export const FLIGHT = 0.20;             // how long an arrow is in the air, in bars
export const PASS = 1.5;                // a bar and a half to stop being one thing and be the next, and the last of it falls into place on the beat
const FORM = 1.5;                       // the first one starts to gather as soon as the needle is down
export function telling(time) {
  const bar = barOf(time);
  return STORIES.map((s, i) => ({ i, b: bar - s.from, w: (i ? ease(s.from - 1.3, s.from - 0.1, bar) : 1) * (1 - ease(s.to - 1.3, s.to - 0.1, bar)) })).filter(({ w }) => w > 0.001);
}
// Which change are we in, or waiting for, and how far through it: 0 still the old one, 1 completely the new one.
export function passage(time) {
  const bar = barOf(time);
  const next = STORIES.findIndex((s, i) => bar < (i ? s.from : FORM) + 1);
  if (next < 0) return null;
  const end = next ? STORIES[next].from : FORM;
  return { next, way: (bar - (end - PASS)) / PASS };
}

// Lightning, now and then. Never twice in a second.
export function storm(time) {
  let flash = 0;
  for (const { i, b } of telling(time)) for (const t of STORIES[i].storm ?? []) if (b >= t) flash = max(flash, ease(0, 0.1, (b - t) * BAR) * exp(-(b - t) * BAR * 3.6));
  return flash;
}

// How far gone we are. It starts gently.
export const trip = (time) => 0.55 + 0.45 * ease(20, 60, time) - 0.25 * ease(at(102), at(107), time);

// It is painted on from the needle, and at the end it is a record again.
export const laid = (s, bye) => ease(1.4, 4.6, s) * (1 - ease(1.6, 4.4, bye));
export const GOODNIGHT = 4.6;
export { luck };
