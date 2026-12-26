// One race, and it is over when the song is.
// Everything below is counted in beats. Nothing happens in between.
// time is where the song is. This is the real code. It is running right now, up there.
import { clamp, ease } from './night_drive.js';

const TAU = Math.PI * 2;
const BEAT = 60 / 111;
export const at = (beat) => 0.1 + beat * BEAT;
export const beatOf = (time) => (time - 0.1) / BEAT;
export const LAND = 1.2;                // the needle finds the groove
export const DRUMS = 32;                // the drums come in: the formation lap
export const LIGHTS = 64;               // the whole song lifts: lights out
export const RAIN = 192;                // the drums stop
export const CRASH = 231.5;             // the biggest hit in the song
export const GREEN = 283.5;             // the drums are back
export const FLAG = 355;                // the last one: the chequered flag
export const CORK = 368.75;             // the last chord
export const LAPS = 16;
export const TURN = (at(FLAG) - at(LIGHTS)) / 6; // six turns, so the line is in front of you at both ends
export const spin = (s) => (TAU * s) / TURN;
export const turned = (time) => (TAU * (time - at(LIGHTS))) / TURN;

// WHAT HAPPENS
export const STORY = [
  [0, 'Ten cars, one record, sixteen laps.'],
  [8, 'Mechanics all over the grid.'],
  [20, 'RON starts second, in the red car.'],
  [24, 'Three jets, straight over the top.'],
  [28, 'Clear the grid!'],
  [32, 'The formation lap. Warming the tyres.'],
  [46, 'Back to their places, one by one.'],
  [56, 'One red light. Two.'],
  [60, 'Three. Four.'],
  [62, 'Five. Nobody breathes.'],
  [64, 'LIGHTS OUT! And RON has bogged down!'],
  [67, 'They are all going past him, one a beat!'],
  [72, 'Eighth into the first corner. VEX leads.'],
  [76, 'Heads down. Here comes RON.'],
  [80, 'Past FIN for seventh.'],
  [88, 'TEO next. Sixth.'],
  [96, 'Down the inside of WLF! Fifth.'],
  [112, 'TWO in one move! Third!'],
  [128, 'IVY leaves the door open. Second.'],
  [152, 'Only VEX left, and he can see him.'],
  [176, 'Side by side...'],
  [178, '...and VEX slams the door!'],
  [192, 'RAIN. RON is in the pits, on his own.'],
  [197, 'Wet tyres. Is he mad?'],
  [204, 'Ninth. But look at everybody else slide.'],
  [212, 'He is driving past them like they are parked.'],
  [228, 'Lightning, and RON is second again.'],
  [231.5, 'HUGE CRASH! BEA is into the wall!'],
  [241.25, 'Silence on the radio.'],
  [244, 'Safety car!'],
  [247.25, 'RON spins in the spray! All the way round!'],
  [255.25, 'BEA climbs out, and waves. She is fine.'],
  [260, 'Up goes the wreck, and onto the truck.'],
  [268, 'The rain is stopping. Lamps on.'],
  [278, 'The road is clear. RON is fifth.'],
  [283.5, 'GREEN! GREEN! GREEN!'],
  [292, 'Past ZED. Fourth.'],
  [300, 'KAI. Third.'],
  [312, 'IVY goes wide. Second!'],
  [328, 'Three laps ago he was facing the wrong way.'],
  [341, 'LAST LAP.'],
  [346, 'Wheel to wheel. Nobody lifts.'],
  [351, 'Out of the last corner together...'],
  [355, 'RON WINS IT! By a nose!'],
  [359.5, 'From eighth, from ninth, from backwards.'],
  [368.75, 'Champagne.'],
];
export const told = (time) => Math.max(0, STORY.findLastIndex(([beat]) => time >= at(beat)));


// THE CIRCUIT. Left to right along the front, and round to the left.
const MAP = [
  [0.16, -0.775], [0.42, -0.725], [0.645, -0.575], [0.780, -0.34], [0.800, -0.08], [0.735, 0.13], [0.655, 0.30], [0.635, 0.46],
  [0.590, 0.615], [0.455, 0.745], [0.24, 0.815], [0.00, 0.825], [-0.22, 0.785], [-0.405, 0.690], [-0.540, 0.560], [-0.650, 0.425],
  [-0.705, 0.27], [-0.680, 0.11], [-0.655, -0.04], [-0.690, -0.20], [-0.745, -0.36], [-0.720, -0.53], [-0.580, -0.665],
  [-0.36, -0.740], [-0.10, -0.775],
].map((p) => p.map((v) => v * 0.94));
export const WIDE = 0.076;              // from the middle of the road to the white line
const FINE = 900;
const loop = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
const trackAt = (() => {
  // walk it once, and write down where every step is, which way it points, and how tight it bends
  const n = MAP.length;
  const rough = Array.from({ length: n * 60 }, (_, k) => {
    const i = Math.floor(k / 60);
    const p = [0, 1, 2, 3].map((j) => MAP[(i + j - 1 + n) % n]);
    return [0, 1].map((a) => loop(p[0][a], p[1][a], p[2][a], p[3][a], (k % 60) / 60));
  });
  const far = [0];
  for (let i = 0; i < rough.length; i++) far.push(far[i] + Math.hypot(...rough[(i + 1) % rough.length].map((v, a) => v - rough[i][a])));
  const long = far.at(-1);
  let j = 0;
  const step = Array.from({ length: FINE }, (_, i) => {
    const d = (i / FINE) * long;
    while (far[j + 1] < d) j++;
    const u = (d - far[j]) / (far[j + 1] - far[j]);
    return rough[j].map((v, a) => v + (rough[(j + 1) % rough.length][a] - v) * u);
  });
  const at = (list, i) => list[((i % FINE) + FINE) % FINE];
  const way = step.map((_, i) => Math.atan2(at(step, i + 3)[1] - at(step, i - 3)[1], at(step, i + 3)[0] - at(step, i - 3)[0]));
  const around = (a) => a - TAU * Math.round(a / TAU);
  const bend = step.map((_, i) => around(at(way, i + 6) - at(way, i - 6)) / ((12 * long) / FINE));
  const soft = (list, w) => list.map((_, i) => { let [s, t] = [0, 0]; for (let k = -w; k <= w; k++) { const g = 1 - Math.abs(k) / (w + 1); s += g * at(list, i + k); t += g; } return s / t; });
  const [near, wide] = [soft(bend, 22), soft(bend, 90)];
  // out, in, out: the quickest way round
  const best = soft(near.map((b, i) => clamp(0.0180 * b - 0.0156 * wide[i], -0.052, 0.052)), 46);
  // fast where it is straight, slow where it is not
  const quick = soft(near.map((b) => 1 / Math.sqrt(1 + (Math.abs(b) / 5.6) ** 1.8)), 26);
  const clock = [0];
  for (let i = 0; i < FINE; i++) clock.push(clock[i] + 1 / quick[i]);
  return { long, step, way, near, best, quick, clock: clock.map((c) => c / clock.at(-1)), at };
})();
export const LONG = trackAt.long;       // once round
export const PATH = trackAt;
export const SIZE = 0.150;              // a car, nose to tail
export const ONE = 0.180 / LONG;        // a car and a bit of air, in laps: what every gap below is counted in

// Where on the road you are, when this much of the lap time has gone.
export function along(lap) {
  const u = lap - Math.floor(lap);
  const { clock } = trackAt;
  let [lo, hi] = [0, FINE];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (clock[mid] <= u) lo = mid;
    else hi = mid;
  }
  return lo + (u - clock[lo]) / (clock[lo + 1] - clock[lo]);
}
// ...and where that is on the record, so far to the left of the middle.
export function place(i, left = 0) {
  const { step, way, at } = trackAt;
  const k = Math.floor(i);
  const u = i - k;
  const [a, b] = [at(step, k), at(step, k + 1)];
  const turn = at(way, k + 1) - at(way, k);
  const h = at(way, k) + (turn - TAU * Math.round(turn / TAU)) * u;
  return [a[0] + (b[0] - a[0]) * u - Math.sin(h) * left, a[1] + (b[1] - a[1]) * u + Math.cos(h) * left, h];
}


// THE PACE. Sixteen beats to the lap. Slower in the rain, crawling behind the safety car, and then fourteen.
export const LAUNCH = 0.0220;                  // the first car waits this far behind the line
const pull = (t) => (t < 0 ? 0 : t < 5 ? 0.175 * t * t : 1.75 * t - 4.375); // foot down: car lengths, so many beats later
const THROUGH = [
  [72, pull(8) * ONE - LAUNCH], [74, pull(10) * ONE - LAUNCH], [84, 1], [100, 2], [180, 7], [192, 7.75], [198, 8.09], [204, 8.40], [206, 8.49], [228, 9.27], [231.5, 9.40], [236, 9.59],
  [247.25, 10.14], [255.25, 10.41], [268, 10.68], [280, 10.91], [283.5, 10.965], [285, 11], [299, 12], [341, 15], [355, 16], [358, 16.17], [364, 16.40], [380, 16.86], [440, 18.4],
];
// A curve through a list of [when, how much], that never overshoots.
function curve(keys) {
  const n = keys.length;
  const lean = keys.slice(1).map(([x, y], i) => (y - keys[i][1]) / (x - keys[i][0]));
  const m = keys.map((_, i) => {
    const [a, b] = [lean[i - 1] ?? lean[i], lean[i] ?? lean[i - 1]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (x) => {
    if (x <= keys[0][0]) return keys[0][1];
    if (x >= keys[n - 1][0]) return keys[n - 1][1];
    const i = keys.findIndex(([k]) => k > x) - 1;
    const [[x0, y0], [x1, y1]] = [keys[i], keys[i + 1]];
    const h = x1 - x0;
    const u = (x - x0) / h;
    return y0 + (y1 - y0) * u * u * (3 - 2 * u) + h * u * (1 - u) * ((1 - u) * m[i] - u * m[i + 1]);
  };
}
const later = curve(THROUGH);
const front = (beat) => (beat < 72 ? pull(beat - LIGHTS) * ONE - LAUNCH : later(beat)); // how far the leader has come, by this beat


// THE FIELD
const lerp = (a, b, k) => a + (b - a) * k;
const larger = (a, b, w) => { const k = clamp(0.5 + (0.5 * (a - b)) / w); return lerp(b, a, k) + w * k * (1 - k); }; // the larger of two, without a corner
const glide = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10); };
export const CARS = [
  { name: 'RON', number: 8, paint: [0.92, 0.03, 0.02], trim: [1.0, 0.16, 0.06] }, // ours
  { name: 'VEX', number: 1, paint: [1.0, 0.56, 0.03], trim: [0.05, 0.05, 0.06] },
  { name: 'IVY', number: 5, paint: [0.05, 0.30, 0.95], trim: [0.55, 0.92, 1.0] },
  { name: 'KAI', number: 14, paint: [0.90, 0.92, 0.96], trim: [0.05, 0.08, 0.32] },
  { name: 'ZED', number: 66, paint: [0.62, 0.95, 0.08], trim: [0.05, 0.06, 0.05] },
  { name: 'WLF', number: 22, paint: [0.02, 0.44, 0.27], trim: [0.86, 0.95, 0.55] },
  { name: 'TEO', number: 50, paint: [0.10, 0.70, 0.86], trim: [0.05, 0.12, 0.45] },
  { name: 'FIN', number: 9, paint: [0.52, 0.12, 0.80], trim: [1.0, 0.50, 0.80] },
  { name: 'ODA', number: 23, paint: [0.62, 0.80, 0.70], trim: [0.02, 0.32, 0.22] },
  { name: 'BEA', number: 90, paint: [0.98, 0.38, 0.62], trim: [0.98, 0.96, 0.95] },
];
export const WHO = Object.fromEntries(CARS.map((c, i) => [c.name, i]));

// How far behind the leader, in car lengths: [beat, gap, beat, gap...]
const RIVALS = {
  VEX: [72, 0, 341, 0, 346, 0.10, 350, 0, 353, 0, 355, 0.17, 358, 1.5, 440, 1.5],
  IVY: [72, 2.39, 96, 2.6, 128, 3.0, 136, 4.1, 176, 5.0, 192, 4.6, 204, 2.0, 220, 2.1, 228, 2.4, 233, 2.7, 247.25, 2.5, 255.25, 1.8, 283.5, 1.4, 292, 2.1, 304, 2.6, 312, 2.7, 318, 4.0, 341, 4.5, 355, 3.7],
  KAI: [72, 3.54, 80, 4.0, 96, 4.2, 114, 4.7, 122, 5.9, 176, 7.0, 192, 6.5, 204, 3.4, 220, 3.6, 228, 4.2, 247.25, 3.9, 255.25, 3.2, 283.5, 2.8, 292, 3.5, 300, 4.0, 308, 5.6, 341, 6.4, 355, 6.0],
  ZED: [72, 4.86, 80, 5.4, 96, 5.6, 112, 6.1, 120, 7.4, 176, 8.8, 192, 8.3, 204, 4.8, 218, 5.0, 228, 5.8, 247.25, 5.3, 255.25, 4.7, 283.5, 4.2, 292, 4.9, 300, 6.5, 341, 8.2, 355, 7.8],
  WLF: [72, 6.13, 88, 6.9, 96, 7.2, 104, 9.0, 176, 10.6, 192, 10.0, 204, 6.2, 216, 6.4, 228, 7.4, 247.25, 7.8, 255.25, 7.8, 283.5, 7.1, 300, 8.8, 341, 10.2, 355, 9.8],
  TEO: [72, 7.425, 88, 8.4, 96, 10.4, 128, 11.4, 176, 12.4, 192, 11.8, 204, 7.6, 212, 7.8, 228, 9.2, 255.25, 9.3, 283.5, 8.6, 300, 10.6, 341, 12.2, 355, 11.8],
  FIN: [72, 8.75, 80, 9.2, 88, 11.2, 128, 13.0, 176, 14.2, 192, 13.6, 204, 9.0, 210, 9.2, 228, 10.8, 255.25, 10.8, 283.5, 10.1, 300, 12.4, 341, 14.2, 355, 13.8],
  ODA: [72, 10.075, 73, 11.0, 74, 11.75, 75, 12.15, 76, 12.35, 88, 13.4, 128, 15.0, 176, 16.2, 192, 15.4, 204, 10.4, 208, 10.6, 228, 12.4, 255.25, 12.3, 283.5, 11.6, 300, 14.2, 341, 16.2, 355, 15.8],
  BEA: [72, 11.4, 73, 12.35, 74, 13.15, 75, 13.6, 76, 13.85, 96, 16.4, 128, 19.4, 176, 22.0, 204, 23.4, 228, 24.8, 231.5, 25.2, 255, 40, 440, 60],
};
const pairs = (list) => list.reduce((all, v, i) => (i % 2 ? all : [...all, [v, list[i + 1]]]), []);
export const SLOT = [1, 0, 2, 3, 4, 5, 6, 7, 8, 9]; // the grid: who waits where
const BLINK = [0, 0.2, 0.45, 0.65, 0.95, 1.22, 1.5, 1.8, 2.1, 2.4]; // and how long until they are off
const gap = Object.fromEntries(Object.entries(RIVALS).map(([name, list]) => {
  const [from_, slot] = [curve(pairs(list)), SLOT[WHO[name]]];
  // off the line one after another, each a blink later than the one in front
  return [name, (beat) => (beat < 72 ? 0.8 * slot + pull(beat - LIGHTS) - pull(beat - LIGHTS - BLINK[slot]) : from_(beat))];
}));
// And RON. A name means level with them, on that very beat. That is a pass.
const MINE = [
  [64, 0.8], [65, 0.955], [66, 1.38], [67, 'IVY'], [68, 'KAI'], [69, 'ZED'], [70, 'WLF'], [71, 'TEO'], [72, 'FIN'], [73, 9.75], [74, 10.45], [75, 10.8], [76, 10.85], [77.5, 10.4],
  [80, 'FIN'], [84, 'TEO', 1.25], [88, 'TEO'], [92, 'WLF', 1.25], [96, 'WLF'], [102, 'ZED', 1.4], [108, 'ZED', 1.0], [112, 'ZED'], [114, 'KAI'], [118, 4.2],
  [124, 'IVY', 1.1], [128, 'IVY'], [134, 'IVY', -1.4], [168, 1.45], [174.5, 0.35], [176, 0.06], [178, 0.30], [184, 1.7], [192, 1.5],
  [206, 'ODA', 1.35], [208, 'ODA'], [210, 'FIN'], [212, 'TEO'], [214, 'WLF', 0.6], [216, 'WLF'], [218, 'ZED'], [220, 'KAI'], [224.5, 'IVY', 0.8], [228, 'IVY'], [231.5, 1.4],
  [247.25, 1.45], [248.5, 'IVY'], [250, 'KAI'], [251.5, 'ZED'], [255.25, 'ZED', 1.55], [268, 'ZED', 1.4], [283.5, 'ZED', 1.4], [288, 'ZED', 1.0],
  [292, 'ZED'], [296, 'KAI', 0.9], [300, 'KAI'], [306, 'IVY', 1.3], [312, 'IVY'], [318, 'IVY', -1.5], [336, 1.3], [341, 1.1], [344, 0.45],
  [346, 'VEX'], [347.5, 'VEX', -0.14], [350, 'VEX'], [351.5, 'VEX', 0.30], [354, 'VEX'], [355, 0], [440, 0],
];
export const PASSES = MINE.filter(([, who, by]) => typeof who === 'string' && by === undefined);
gap.RON = curve(MINE.map(([beat, who, by = 0]) => [beat, typeof who === 'string' ? gap[who](beat) + by : who]));


// THE GAMBLE. In for wet tyres before anybody else: stopped for four beats exactly.
export const BOX = 7.985;               // where his mechanics are, and on which lap
export const PITS = { x: 0.0125, y: -0.480, wide: 0.41, deep: 0.085 }; // the garages
export const LANE = 0.152;              // the pit lane, this far left of the road
export const PIT = { in: 192, stop: 197, off: 198, on: 199, down: 200, go: 201, out: 206 };
export const laneAt = (i) => {          // how far left it is, this far round
  const k = i > FINE / 2 ? i - FINE : i;
  return LANE * ease(-152, -80, k) * (1 - ease(50, 116, k));
};
export const onLane = (i) => { const k = i > FINE / 2 ? i - FINE : i; return ease(-166, -146, k) * (1 - ease(108, 126, k)); };
// From here to there: where from, where to, how fast at both ends.
function hop(from_, to, a, b, va, vb, beat) {
  const [d, u] = [to - from_, clamp((beat - from_) / (to - from_))];
  return a + (b - a) * u * u * (3 - 2 * u) + d * u * (1 - u) * ((1 - u) * va - u * vb);
}
const speed = (free, b) => (free(b + 0.1) - free(b - 0.1)) / 0.2;
function pitted(beat, free) {
  if (beat < PIT.in || beat > PIT.out) return free(beat);
  if (beat < PIT.stop) return hop(PIT.in, PIT.stop, free(PIT.in), BOX, speed(free, PIT.in - 0.2), 0, beat);
  return beat < PIT.go ? BOX : hop(PIT.go, PIT.out, BOX, free(PIT.out), 0, speed(free, PIT.out + 0.2), beat);
}
// And when it is over, the first three turn in and stop side by side, noses to the podium: when, and where.
export const HOME = { RON: [356.5, 360.5, 0.520, -0.005], VEX: [357.8, 361.4, 0.530, -0.115], IVY: [358.3, 361.8, 0.520, -0.225] };


// THE BAD LUCK
export const WALL = 232.5;              // one beat after she loses it
export const DOWN = [235, 236, 236.75]; // right over the road, and down on the grass, and down, and down
export const SPIN = [247.25, 253.25];
// How far on, how far left, how high, and which way up, from the moment it goes wrong.
export function wreck(beat) {
  const t = beat - CRASH;
  const [a, b, c] = DOWN.map((d) => d - CRASH);
  const arc = (from_, to, high) => (t > from_ && t < to ? 4 * high * ((t - from_) / (to - from_)) * (1 - (t - from_) / (to - from_)) : 0);
  return {
    on: 0.24 * Math.min(t, 1) + 0.20 * (1 - Math.exp(-0.62 * Math.max(0, t - 1))),
    left: t < 1 ? -0.054 * t * t : -0.054 + 0.280 * ease(1, a, t) + 0.030 * ease(a, c, t),
    up: arc(1, a, 0.185) + arc(a, b, 0.045) + arc(b, c, 0.014),
    yaw: 2.5 * Math.min(t, 1) ** 1.5 + (TAU - 2.5) * ease(0.9, c + 0.4, t),
    roll: TAU * 2 * glide(1, a, t),
    pitch: 0.5 * arc(1, a, 1) + 0.25 * arc(a, b, 1),
  };
}

const from = (a, b) => (time) => ease(at(a), at(b), time);
export const wet = (time) => from(193, 202)(time) * (1 - from(272, 322)(time));
export const rain = (time) => from(192, 199)(time) * (1 - from(264, 277)(time));
export const night = (time) => from(186, 220)(time);
export const lamps = (time) => from(276, 278)(time);
export const BOLTS = [[228, 1], [231.5, 0.5], [244, 0.9], [247.25, 0.6]]; // on the hits: when, how bright
export const bolt = (time) => Math.max(0, ...BOLTS.map(([b, hard]) => (time >= at(b) ? hard * Math.exp(-(time - at(b)) * 5.5) : 0)));


// THE GRID. On the drums they set off for one slow lap, and then they stop where they started, a beat apart.
export const AWAY = 32;
export const PARK = 46;
export function warmUp(i, beat) {
  // laps still to go. Quick to get going, slow to stop
  const [a, b] = [AWAY + SLOT[i] * 0.4, PARK + SLOT[i]];
  const u = clamp((beat - a) / (b - a));
  const [p, q] = [0.14, 0.72]; // up to speed by here, braking from there
  const top = 1 / (1 - p / 2 - (1 - q) / 2);
  return 1 - top * (u < p ? (u * u) / (2 * p) : u < q ? u - p / 2 : q - p / 2 + (u - q) - (u - q) ** 2 / (2 * (1 - q)));
}
// Holding their breath: everything goes dark and still, until it does not.
export const hush = (time) => ease(at(54), at(63.5), time) * (time < at(LIGHTS) ? 1 : 0);

// WHERE EVERYBODY IS, right now: how far round, how far left of the middle, and in which place.
// The road is two cars wide. Everybody takes the quick way round, until RON is alongside: then he is on the left, and they are on the right.
const SIDE = 0.0400;
export function field(time) {
  const beat = beatOf(time);
  const lap = CARS.map(({ name }) => {
    const free = (b) => front(b) - gap[name](b) * ONE;
    return name === 'RON' && beat < PIT.out ? pitted(beat, free) : free(beat);
  });
  const rolling = lap.map((_, i) => (beat < LIGHTS ? warmUp(i, beat) : 0));
  rolling.forEach((left, i) => (lap[i] -= left));
  const order = lap.map((_, i) => i).sort((a, b) => lap[b] - lap[a] || a - b);
  const pit = beat > PIT.in && beat < PIT.out + 4 ? onLane(along(lap[0])) : 0;
  const near = lap.map((l, i) => {      // how much of a fight is it?
    const d = Math.abs(l - lap[0]) % 1;
    return i && beat > LIGHTS && beat < 360 ? (1 - ease(1.5, 2.7, Math.min(d, 1 - d) / ONE)) * (1 - ease(195, 197.5, beat) * (1 - ease(205, 207.4, beat))) * (1 - ease(357, 360, beat)) : 0;
  });
  const busy = 1 - near.reduce((calm, n) => calm * (1 - n), 1);
  const road = lap.map((l, i) => {
    const here = along(l);
    const [a, b] = [PATH.at(PATH.best, Math.floor(here)), PATH.at(PATH.best, Math.floor(here) + 1)];
    let line = a + (b - a) * (here % 1);
    line += (i ? 0.006 : 0.002) * wet(time) * (1 - ease(256, 268, beat)) * Math.sin((beat * Math.PI) / 2 + i * 4); // slithering, on the wrong tyres
    const lined = beat < LIGHTS ? 1 - ease(0.02, 0.09, rolling[i]) * ease(0.01, 0.06, 1 - rolling[i]) : 1 - ease(LIGHTS - 1.3 + 0.9 * SLOT[i], LIGHTS + SLOT[i], beat);
    line += 0.024 * Math.sin((beat * Math.PI) / 2) * (1 - lined) * (beat < LIGHTS ? 1 : 0); // weaving, all of them, to get some heat into the tyres
    line = lerp(line, i ? -SIDE : SIDE, i ? near[i] : Math.max(busy, beat < LIGHTS + 12 ? 1 - ease(LIGHTS + 9, LIGHTS + 12, beat) : 0) * (beat < LIGHTS ? 0 : 1));
    line = lerp(line, SLOT[i] % 2 ? SIDE : -SIDE, lined);
    return { here, line };
  });
  return lap.map((l, i) => {
    let { here, line } = road[i];
    if (i === 0) {
      if (pit) line = lerp(line, larger(line, laneAt(here), 0.05), pit);
      line += (0.190 - line) * glide(SPIN[0], SPIN[0] + 1.8, beat) * (1 - glide(SPIN[1] - 1, SPIN[1] + 3, beat)); // over the kerb and onto the grass
    }
    if (i < 2) line += 0.0160 * Math.exp(-(((beat - 178) / 0.8) ** 2)); // the door, slamming
    return { lap: l, here, left: line, place: order.indexOf(i) + 1 };
  });
}


const REST = (() => {
  const c = field(at(CRASH))[WHO.BEA];
  const w = wreck(440);
  const i = c.here + (w.on * FINE) / LONG;
  return { from: c, i, left: w.left, at: place(i, w.left) };
})();
const beside = (on, left) => place(REST.i + (on * FINE) / LONG, left); // somewhere near it
// HOW IT FEELS. The back steps out in the corners, a lot more in the rain, and everywhere when the lights go out.
const bendAt = (i) => { const k = Math.floor(i); return lerp(PATH.at(PATH.near, k), PATH.at(PATH.near, k + 1), i - k); };
function slide(i, beat, here, on) {
  const pace = clamp(on / 0.125 / 0.30); // 1 is racing
  const soaked = wet(at(beat)) * (1 - ease(256, 268, beat)) * (i ? 1 : 0.30); // he has the tyres for it
  let yaw = bendAt(here) * pace * pace * (0.024 + 0.042 * soaked) + 0.085 * soaked * pace * Math.sin((beat * Math.PI) / 2 + i * 4 - 0.9);
  const since = beat - LIGHTS;
  if (since > 0 && since < 9) yaw += (i ? 0.10 * Math.exp(-since / 1.5) : 0.15 * Math.exp(-since / 3.4)) * clamp(since * 2) * Math.sin(since * TAU * (i ? 0.75 : 1) + i * 2.1);
  return yaw;
}
// What the driver is doing to it: leaning, diving, squatting, steering. Forces, as everywhere: speed times speed times how tight.
export function feel(i, beat, seen = (b) => field(at(b))) {
  const D = 0.3125;
  const [a, b, c] = [-D, 0, D].map((d) => seen(beat + d)[i]);
  const far = (p, q) => { let d = q.here - p.here; if (d < -FINE / 2) d += FINE; if (d > FINE / 2) d -= FINE; return (d * LONG) / FINE; };
  const [v1, v2] = [far(a, b) / D, far(b, c) / D];
  const v = Math.max(0, (v1 + v2) / 2);
  const push = (v2 - v1) / D;            // speeding up, or slowing down
  const across = (a.left - 2 * b.left + c.left) / (D * D) + bendAt(b.here) * v * v; // sideways, to the left
  const line = bendAt(b.here) + ((a.left - 2 * b.left + c.left) / (D * D)) / Math.max(v * v, 0.02);
  const edge = clamp((Math.abs(b.left) + SIZE * 0.18 - WIDE) / 0.006) * ease(1.3, 2.4, Math.abs(bendAt(b.here))); // on the kerb?
  return {
    v, push, roll: 0.135 * Math.tanh(across / 0.26), pitch: -0.060 * Math.tanh(push / 0.075),
    steer: clamp(1.35 * Math.atan(0.63 * SIZE * line) * clamp(v / 0.05) - 1.3 * slide(i, beat, b.here, v * 0.125), -0.6, 0.6),
    kerb: edge * clamp(v / 0.2),
  };
}
// WHO LEFT BLACK LINES: who, from when, until when, how black.
export const SKIDS = [
  ...CARS.map((_, i) => [i, LIGHTS + 0.1, i ? LIGHTS + 2.6 : LIGHTS + 6.5, i ? 0.55 : 0.85]), [0, 176.6, 178.9, 0.8], [1, 177.4, 178.5, 0.6], [0, PIT.go, PIT.go + 1.3, 0.7],
  [WHO.BEA, CRASH - 0.3, CRASH + 1, 0.9], [0, SPIN[0] - 0.3, SPIN[1] + 0.6, 0.9], [1, GREEN, GREEN + 1.6, 0.45], [2, 310.9, 313.4, 0.8], [0, 346.4, 347.6, 0.6], [1, 351.2, 352.4, 0.6],
];
// ONE CAR: where on the record, and which way it points.
export function pose(i, beat, seen = (b) => field(at(b)), free = false) {
  if (i === WHO.BEA && beat > CRASH) return wrecked(beat);
  const home = HOME[CARS[i].name];
  if (home && !free && beat > home[0]) {
    // a smooth way in, from however fast he was going to nothing
    const [p, q] = [pose(i, home[0], seen, true), pose(i, home[0] - 0.2, seen, true)];
    const d = home[1] - home[0];
    const u = clamp((beat - home[0]) / d);
    const [va, vb] = [[(p.x - q.x) * 5 * d, (p.y - q.y) * 5 * d], [-0.16, 0]];
    const [f, g] = [(u_) => [0, 1].map((k) => { const [a, b] = [[p.x, p.y][k], home[k + 2]]; return a + (b - a) * u_ * u_ * (3 - 2 * u_) + u_ * (1 - u_) * ((1 - u_) * va[k] - u_ * vb[k]); }), Math.min(u, 0.985)];
    const [[x, y], [ax, ay], [bx, by]] = [f(u), f(g), f(g + 0.015)];
    return { ...p, x, y, h: Math.atan2(by - ay, bx - ax), on: Math.hypot(bx - ax, by - ay) * (u < 1 ? 8 / d : 0), here: undefined, lap: p.lap, parked: true };
  }
  const [now, was] = [seen(beat)[i], seen(beat - 0.125)[i]];
  const [x, y, h] = place(now.here, now.left);
  let on = now.here - was.here;
  if (on < -FINE / 2) on += FINE;
  on = (on * LONG) / FINE;
  const spin = i === 0 ? TAU * ease(SPIN[0], SPIN[1] - 0.5, beat) : 0;
  const yaw = slide(i, beat, now.here, on);
  return { x, y, yaw, h: h + Math.atan2(now.left - was.left, Math.max(on, 0.012)) * 0.9 + spin + yaw, up: 0, roll: 0, pitch: 0, on, lap: now.lap, place: now.place, here: now.here };
}
// THE CLEAN-UP, long before anybody races again. The truck is always there, by the pits.
export const CLEAR = { truck: 245, there: 256, hook: 258, up: 260, over: 262, down: 264, away: 266, home: 279 };
export const OUT = [255.25, 264.5, 266]; // she climbs out, she walks over, she gets in
const ROUTE = [[-0.365, -0.296], [-0.385, -0.15], [-0.365, -0.01], [-0.330, 0.160], [0.22], null, [-0.24], [0.200, 0.400], [0.300, 0.250], [0.345, 0.050], [0.295, -0.180], [0.120, -0.325], [-0.150, -0.350]];
const DRIVE = (() => {
  const list = ROUTE.map((p) => (p?.length === 2 ? p : beside(p ? p[0] : 0, REST.left + 0.118).slice(0, 2)));
  const n = list.length;
  const [all, far] = [[], [0]];
  for (let k = 0; k <= n * 24; k++) all.push([0, 1].map((a) => loop(...[-1, 0, 1, 2].map((j) => list[(Math.floor(k / 24) + j + n) % n][a]), (k % 24) / 24)));
  for (let k = 1; k < all.length; k++) far.push(far[k - 1] + Math.hypot(all[k][0] - all[k - 1][0], all[k][1] - all[k - 1][1]));
  return { all, far, half: far[ROUTE.indexOf(null) * 24] };
})();
export function truck(beat) {
  const { all, far, half } = DRIVE;
  const d = half * glide(CLEAR.truck, CLEAR.there, beat) + (far.at(-1) - half) * glide(CLEAR.away, CLEAR.home, beat);
  const spot = (s) => {
    const k = clamp(far.findIndex((f) => f > s), 1, far.length - 1);
    const u = clamp((s - far[k - 1]) / (far[k] - far[k - 1]));
    return [lerp(all[k - 1][0], all[k][0], u), lerp(all[k - 1][1], all[k][1], u)];
  };
  const [x, y] = spot(d);
  const [[ax, ay], [bx, by]] = [spot(Math.max(0, d - 0.03)), spot(Math.min(far.at(-1), d + 0.03))];
  return { x, y, h: Math.atan2(by - ay, bx - ax), gone: d };
}
export const DECK = [-0.030, 0.030];     // where a car goes on it: how far forward, how high
// Her car, from the moment it goes wrong until it is back at the pits.
export function wrecked(beat) {
  const { from: c } = REST;
  const w = wreck(Math.min(beat, CLEAR.up));
  const [x, y, h] = place(c.here + (w.on * FINE) / LONG, c.left * (1 - Math.min(1, beat - CRASH)) + w.left);
  if (beat < CLEAR.up) return { x, y, h: h + w.yaw, up: w.up, roll: w.roll, pitch: w.pitch };
  const t = truck(beat);
  const k = glide(CLEAR.up + 1, CLEAR.over + 0.9, beat);
  const turn = t.h + Math.PI - h;
  return {
    x: lerp(x, t.x + DECK[0] * Math.cos(t.h), k), y: lerp(y, t.y + DECK[0] * Math.sin(t.h), k), h: h + (turn - TAU * Math.round(turn / TAU)) * k, roll: 0, pitch: 0,
    up: lerp(0.085 * glide(CLEAR.up, CLEAR.up + 1.2, beat), DECK[1], glide(CLEAR.over + 0.8, CLEAR.down, beat)),
  };
}
// Ten pieces: two wheels and a front wing. Where they land, and on which beat they are picked up.
export const SCRAP = [[0.17, 0.180], [-0.15, 0.170], [0.24, 0.235], [-0.23, 0.225], [0.31, 0.170], [-0.31, 0.180], [0.20, 0.285], [-0.27, 0.275], [0.36, 0.245], [-0.37, 0.235]]
  .map(([on, left], n) => ({ to: beside(on, left), lands: WALL + 1.5 + 0.25 * n, gone: 257 + Math.floor(n / 2) * 1.5 + (n % 2) * 0.5 }));
export const LOOSE = SCRAP[0].lands && (() => { const w = wrecked(WALL); return [w.x, w.y]; })(); // where they come off
// And who picks them up: out of the truck, one piece after another, and back in.
export function marshal(m, beat) {
  const mine = SCRAP.filter((_, n) => n % 2 === m);
  const t = truck(CLEAR.there);
  const side = (fwd, out) => [t.x + fwd * Math.cos(t.h) + out * Math.sin(t.h), t.y + fwd * Math.sin(t.h) - out * Math.cos(t.h)]; // forward, and to the right
  const [door, round] = [side(m ? 0.075 : -0.085, 0.060), side(m ? 0.150 : -0.165, 0.025)];
  const stops = [[255.4, ...door], [256.3, ...round], ...mine.map((s) => [s.gone, s.to[0], s.to[1]]), [264.8, ...round], [265.8, ...door]];
  if (beat < stops[0][0] || beat > stops.at(-1)[0]) return null;
  const i = Math.max(1, stops.findIndex(([b]) => b > beat));
  const [a, b] = [stops[i - 1], stops[i]];
  const k = ease(a[0] + 0.15, b[0] - 0.1, beat);
  return { x: lerp(a[1], b[1], k), y: lerp(a[2], b[2], k), way: Math.atan2(b[2] - a[2], b[1] - a[1]), walks: k > 0.02 && k < 0.98, size: ease(255.4, 255.8, beat) * (1 - ease(265.4, 265.8, beat)) };
}
export function bea(beat) {
  if (beat < OUT[0] - 0.5 || beat > OUT[2]) return null;
  const w = wrecked(OUT[0]);
  const [a, b] = [beside(-0.180, REST.left + 0.030), beside(-0.100, REST.left + 0.066)];
  const [k, j] = [ease(OUT[0] - 0.5, OUT[0] + 0.5, beat), ease(OUT[1], OUT[2] - 0.2, beat)];
  return { x: lerp(lerp(w.x, a[0], k), b[0], j), y: lerp(lerp(w.y, a[1], k), b[1], j), up: 0.05 * 4 * k * (1 - k), size: ease(OUT[0] - 0.5, OUT[0], beat) * (1 - ease(OUT[2] - 0.3, OUT[2], beat)), waves: beat > OUT[0] + 0.5 && beat < OUT[1], walks: j > 0 && j < 1 };
}
// The safety car waits at the end of the pits, goes round in front of VEX, and comes back to where it was.
export const SAFE = { spot: 0.066, left: 0.225, out: 10, in: 11 };
export function safety(beat) {
  const lead = field(at(beat))[WHO.VEX].lap + 2.1 * ONE;
  const lap = -larger(-larger(lead, SAFE.out + SAFE.spot, 0.03), -(SAFE.in + SAFE.spot), 0.03);
  const u = lap - Math.floor(lap);
  const k = u > 0.5 ? u - 1 : u;
  const i = along(lap);
  const parked = lap < 10.5 ? 1 - ease(SAFE.spot, SAFE.spot + 0.028, k) : ease(SAFE.spot - 0.034, SAFE.spot, k);
  const lane = lerp(0, laneAt(i), onLane(i));
  const [x, y, h] = place(i, lerp(lane, SAFE.left, parked));
  return { x, y, h, lap };
}


// BEFORE THE RACE. The crowd does the wave, once round every eight beats, and then there are the jets.
export const wave = (beat) => [(beat / 8) % 1, ease(4, 8, beat) * (1 - ease(30, 32, beat))];
export const JETS = [21, 27];           // over the middle of the record on 24
export function jet(n, beat) {
  const u = (beat - JETS[0] - (n ? 0.22 : 0)) / (JETS[1] - JETS[0]);
  const side = [0, -0.19, 0.19][n];
  return [lerp(-1.9, 1.9, u) - Math.abs(side) * 1.2, 0.40 + 0.16 * (2 * u - 1) ** 2, lerp(-0.42, 0.42, u) + side];
}


// THE ROOM. It gets the flags too.
const FLAGS = [
  [56, 58, [1, 0.02, 0.0], 0.20], [58, 60, [1, 0.02, 0.0], 0.36], [60, 61, [1, 0.02, 0.0], 0.54], [61, 62, [1, 0.02, 0.0], 0.74], [62, 64, [1, 0.02, 0.0], 1.0], // red, a lamp at a time
  [LIGHTS, 68, [0.05, 0.9, 0.25], 0.8], [CRASH + 0.5, 255.25, [1.0, 0.72, 0.02], 0.75], [255.25, GREEN, [1.0, 0.52, 0.02], 0.8],
  [GREEN, 287.5, [0.05, 0.9, 0.25], 1.0], [FLAG, 440, [1.0, 0.70, 0.22], 0.7],
];
export function flag(time) {
  const beat = beatOf(time);
  const f = FLAGS.find(([a, b]) => beat >= a && beat < b);
  if (!f) return null;
  if (beat < LIGHTS) return { colour: f[2], bright: f[3] * (0.82 + 0.18 * Math.exp(-3 * (beat - f[0]))) };
  const slow = f[1] - f[0] > 5 && beat < FLAG; // the long ones pulse, every other beat
  return { colour: f[2], bright: f[3] * (slow ? 0.35 + 0.65 * Math.exp(-1.1 * (beat % 2)) : beat < FLAG ? Math.exp(-0.45 * (beat - f[0])) : 0.55 + 0.45 * Math.exp(-0.5 * (beat - FLAG))) };
}

export const beats = (song, seconds) => ((seconds - song.kick) * song.bpm) / 60;
const LOUD = [[DRUMS, LIGHTS - 8, 0.55], [LIGHTS, RAIN, 1], [CRASH, 241.25, 0.6], [GREEN, FLAG, 1]];
export function kick(song, seconds) {
  const b = beatOf(seconds);
  const on = LOUD.find(([from_, to]) => b >= from_ && b < to);
  if (!on) return 0;
  const since = (b % 1) * BEAT;
  return on[2] * (Math.floor(b) % 4 ? 0.72 : 1) * ease(0, 0.03, since) * Math.exp(-6.5 * since);
}

// The five lamps over the line. How many are lit?
export const RED = [56, 58, 60, 61, 62];
export const red = (time) => (time >= at(LIGHTS) ? 0 : RED.filter((b) => time >= at(b)).length);

// THE PODIUM. It comes up through the middle of the record.
export const TALL = 1.9;                // and it is a big one
export const STAGE = { rise: 357, up: 359.5, third: 363, second: 364, first: 365, cup: 367, cork: CORK };
export const ROCKETS = [355, 357, 359.5, 361, 363, 365, 367, 368.75, 370, 372, 374, 376, 378, 381, 384, 387];

// It is painted on from the needle, and at the end it is a record again.
export const laid = (s, bye) => ease(1.4, 4.0, s) * (1 - ease(7.0, 9.4, bye));
export const ROUND = 60;                // seconds to read this page
export const GOODNIGHT = 9.6;           // he is not done with that bottle
