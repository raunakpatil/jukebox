// The long drive. Two cars, one road, and the place where it stops being one road.
import { clamp, ease } from './night_drive.js';

const TAU = Math.PI * 2;
export const LAND = 1.2;                // the needle finds the groove
export const ROUND = 40;                // seconds to read this page
export const TURN = 24;                 // once round, for the vinyl. The road has its own ideas
export const spin = (s) => (TAU * s) / TURN;

export const BEAT = 60 / 79.77;
export const DROP = 44.99;              // the first time the drums come in, on the one
export const beat = (t) => (t - DROP) / BEAT;
// Oh, oh, oh, ohhh. One beat before the bar, one bar before the drums. This is where the road goes two ways.
export const SPLIT = DROP + 52.75 * 4 * BEAT;

const DRUMS = [[DROP, 81.8], [108.07, 178.2], [204.4, 231]];
export function kick(song, t) {
  if (!DRUMS.some(([a, b]) => t >= a && t < b)) return 0;
  const b = beat(t);
  const since = (((b % 2) + 2) % 2) * BEAT;
  return 0.55 * ease(0, 0.04, since) * Math.exp(-3.6 * since);
}

const slope = (...p) => (t) => { // from one mark to the next, with the corners taken off
  if (t <= p[0]) return p[1];
  for (let i = 2; i < p.length; i += 2) if (t < p[i]) return p[i - 1] + (p[i + 1] - p[i - 1]) * ease(p[i - 2], p[i], t);
  return p.at(-1);
};

// THE DRIVE, in seconds.
const pace = slope(0, 0.50, 14, 0.56, 43, 0.62, 47, 0.92, 78, 0.92, 86, 0.64, 104, 0.66, 109.5, 0.98, 166, 0.98, 180, 0.62, 196, 0.56, 204, 0.56, 232, 0.60); // how fast
export const zoom = slope(0, 0.60, 10, 0.72, 26, 1.20, 42, 1.36, 47, 0.98, 58, 0.80, 72, 1.12, 84, 0.70, 98, 0.86, 107, 1.28, 112, 0.92, 128, 0.78, 140, 0.90, 156, 0.72, 170, 1.0, 188, 1.40, 199, 1.32, 205, 1.10, 213, 0.74, 224, 0.58, 232, 0.50); // how low the drone is
export const orbit = slope(0, -0.50, 14, -0.62, 32, 0.42, 45, 0.10, 58, 0.95, 72, -0.15, 86, -0.95, 100, -0.60, 109, 0.05, 124, 1.05, 141, -0.85, 156, 0.45, 170, 0.10, 186, -0.45, 200, -0.04, 205, 0, 232, 0); // and how far round to one side
export const sun = slope(0, 0.46, 60, 0.52, 150, 0.40, 203, 0.30, 232, 0.15); // how high, in radians
export const dusk = slope(196, 0, 226, 1);                                  // the last of the light
export const lamps = slope(205, 0, 217, 1);                                 // so somebody turns theirs on, and so does the other
export const haze = slope(0, 1, 16, 0.25, 40, 0.1, 176, 0.1, 196, 0.35, 232, 0.5);

// The two of them. ahead: how far in front of the drone. lane: which side of the line.
export const ONE = {                    // he sets off alone, in the big grey one
  ahead: slope(0, 0, 45, 0, 52, -0.20, 60, 0.28, 68, -0.06, 76, 0, 111, 0, 119, -0.26, 132, -0.22, 144, 0.30, 153, 0.30, 162, 0, 232, 0),
  lane: slope(0, 0.09, 122.5, 0.09, 126, -0.09, 147, -0.09, 151, 0.09, 232, 0.09),
};
export const OTHER = {                  // the green one catches up with the first words
  ahead: slope(9, -3.4, 30, -0.34, 41, 0, 45, 0, 52, 0.30, 60, -0.16, 68, 0.24, 76, 0, 111, 0, 119, 0.34, 132, 0.30, 144, -0.28, 153, -0.26, 162, 0, 232, 0),
  lane: slope(0, -0.09, 121.5, -0.09, 125, 0.09, 148, 0.09, 152, -0.09, 232, -0.09),
};

// How far they have come.
const STEP = 0.1;
const FROM = 7;
const LOG = [FROM];
for (let i = 1; i < 2450; i++) LOG.push(LOG[i - 1] + STEP * pace((i - 0.5) * STEP));
export function gone(t) {
  const x = clamp(t / STEP, 0, LOG.length - 1.001);
  const i = Math.floor(x);
  return LOG[i] + (LOG[i + 1] - LOG[i]) * (x - i);
}
export const FORK = gone(SPLIT);        // and this is the place

// THE ROAD. Everything about it is known by how far along it you are: u.
export const LONG = LOG.at(-1) + 9;
export const MANY = 4096;
const { sin, cos, exp, abs, max, min } = Math;
const near = (u, a, b, soft = 1.2) => ease(a - soft, a + soft, u) * (1 - ease(b - soft, b + soft, u));
const [LAKE, BRIDGE] = [[gone(80), gone(106)], gone(140.6)];
const bends = (u) => {                  // how hard it turns. To the left is more than nothing
  const wander = 0.40 * sin(u * 0.47 + 0.6) + 0.20 * sin(u * 0.83 + 2.1) + 0.10 * sin(u * 0.21);
  const calm = 1 - 0.75 * near(u, BRIDGE - 1, BRIDGE + 1, 1.8);
  return wander * calm * (1 - ease(FORK - 6, FORK - 2.4, u)) - 0.035 * ease(FORK + 1, FORK + 6, u);
};
const RISES = [0, 0, 1.0, 0.16, 2.2, 0.50, 4.2, 0.98, 7, 1.26, 11.4, 1.66, 14.6, 3.1, 17.5, 5.4, 26, 14];
const parting = (u) => { // the second road: how far to the left of the first
  const x = u - FORK + 0.10;
  if (x <= 0) return 0;
  for (let i = 2; i < RISES.length; i += 2) if (x < RISES[i]) { // through every mark, and never with a corner
    const [x0, y0, x1, y1] = [RISES[i - 2], RISES[i - 1], RISES[i], RISES[i + 1]];
    const m = (k) => (k <= 0 || k >= RISES.length / 2 - 1 ? 0 : 0.5 * ((RISES[k * 2 + 1] - RISES[k * 2 - 1]) / (RISES[k * 2] - RISES[k * 2 - 2]) + (RISES[k * 2 + 3] - RISES[k * 2 + 1]) / (RISES[k * 2 + 2] - RISES[k * 2])));
    const h = x1 - x0;
    const s = (x - x0) / h;
    return -((2 * s ** 3 - 3 * s * s + 1) * y0 + (s ** 3 - 2 * s * s + s) * h * m(i / 2 - 1) + (3 * s * s - 2 * s ** 3) * y1 + (s ** 3 - s * s) * h * m(i / 2));
  }
  return -RISES.at(-1);
};

export const ROAD = (() => {
  const rows = [0, 1, 2].map(() => new Float32Array(MANY * 4));
  const du = LONG / (MANY - 1);
  let [x, y, a] = [0, 0, Math.PI / 2];
  for (let i = 0; i < MANY; i++) {
    const u = i * du;
    const k = bends(u);
    const lake = near(u, ...LAKE);
    const bridge = near(u, BRIDGE - 0.42, BRIDGE + 0.42, 0.10);
    const gorge = near(u, BRIDGE - 0.8, BRIDGE + 0.8, 1.0);
    const late = ease(FORK - 4, FORK - 1, u);
    const up = 0.115 + 0.030 * sin(u * 0.61) + 0.018 * sin(u * 1.13 + 1) - 0.035 * lake + 0.035 * gorge;
    let right = 0.05 + 0.17 * sin(u * 0.37 + 2.2) + 0.07 * sin(u * 0.9);
    let left = 0.09 + 0.15 * sin(u * 0.33 + 5.1) + 0.06 * sin(u * 1.02 + 1);
    right += (-0.26 - right) * lake; left += (0.24 - left) * lake;
    right += (-0.02 - right) * gorge; left += (-0.02 - left) * gorge;
    right += (0.15 - right) * late; left += (0.12 - left) * late;
    rows[0].set([x, y, a, up], i * 4);
    rows[1].set([k, parting(u), right, left], i * 4);
    rows[2].set([clamp(0.80 + 0.22 * sin(u * 0.55 + 1) + 0.16 * late - 0.25 * lake), lake, bridge, gorge], i * 4);
    const mid = a + (k * du) / 2;
    x += cos(mid) * du; y += sin(mid) * du; a += k * du;
  }
  return { rows, du };
})();
export function at(u) { // where that is on the map, which way it points, and the rest of it
  const x = clamp(u / ROAD.du, 0, MANY - 1.001);
  const i = Math.floor(x);
  const f = x - i;
  const get = (r, c) => ROAD.rows[r][i * 4 + c] + (ROAD.rows[r][i * 4 + 4 + c] - ROAD.rows[r][i * 4 + c]) * f;
  return { x: get(0, 0), y: get(0, 1), a: get(0, 2), up: get(0, 3), bend: get(1, 0), left: get(1, 1), bridge: get(2, 2) };
}
// The drone does not copy every twitch of the wheel.
export function facing(u) {
  let [sum, all] = [0, 0];
  for (let k = -8; k <= 8; k++) { const w = 1 - (k / 9) ** 2; sum += w * at(max(0, u + k * 0.24)).a; all += w; }
  return sum / all;
}
export const spot = (u, d) => { const p = at(u); return [p.x + sin(p.a) * d, p.y - cos(p.a) * d]; };

// Where everybody is, now.
export function drive(t) {
  const u = gone(t);
  const cars = [ONE, OTHER].map((who, i) => {
    const v = u + who.ahead(t);
    const p = at(v);
    const speed = (gone(t + 0.1) - gone(t - 0.1) + who.ahead(t + 0.1) - who.ahead(t - 0.1)) / 0.2;
    const steer = (who.lane(t + 0.1) - who.lane(t - 0.1)) / 0.2 / max(speed, 0.1);
    const off = i ? p.left : 0;
    const veer = i ? (at(v + 0.03).left - at(v - 0.03).left) / 0.06 : 0; // d grows to the right, turning left is more
    const d = off + who.lane(t);
    const [x, y] = spot(v, d);
    return { u: v, d, lane: who.lane(t), x, y, a: p.a - Math.atan(steer + veer / max(0.2, 1 + p.bend * d)), up: p.up, climb: (at(v + 0.05).up - at(v - 0.05).up) / 0.1, roll: p.bend * speed, speed, run: v };
  });
  const aside = (0.13 / zoom(t)) * ease(204, 210, t) * (1 - ease(222, 230, t)); // or the arm would be in front of the grey one
  const mid = 0.5 * (cars[0].d + cars[1].d) * ease(FORK - 0.6, FORK + 1.6, u) + aside;
  const lead = 0.10;
  const [x, y] = spot(u + lead, mid);
  return { u, cars, drone: { x, y, a: facing(u + lead) + orbit(t), zoom: zoom(t) } };
}

export const laid = (s, bye) => ease(1.4, 4.8, s) * (1 - ease(2.2, 4.8, bye));
export const GOODNIGHT = 5.2;
