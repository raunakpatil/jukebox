// The first half of the list: the fire, the balloon, the cliff, the wave, the mountain.
// b is how many bars this day has been going. In every one of them, somewhere, there is the sign.
import * as THREE from 'three';
import { TEXT } from './glyphs.js';
import { clouds } from './clouds.js';
import { rays } from './optics.js';
import { V, World, HEAD, LIT, LEVEL, BUSH, PINE, ball, box, dice, dome, join, lathe, lerp, move, noise, paint, pipe, rod, rough, sheet, step } from './kit.js';

const TAU = Math.PI * 2;
const { sin, cos, abs, max, min, PI, floor, exp, hypot, sqrt } = Math;
const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
// the corners of the sign, laid out in the air: right and up
export const CORNERS = [[-0.96, -0.43], [-0.10, -0.43], [-0.10, 0.43], [0.10, 0.43], [0.96, 0.43], [0.10, -0.43]];
// the same, as it is painted on cloth
export const PAINTED = [[-1.92, -0.86], [-0.20, -0.86], [-0.20, 0.86], [0.20, 0.86], [1.92, 0.86], [0.20, -0.86]];
// cut out of something, and stood up against something else
export const emblem = (s, at, turn = [0, 0, 0], colour = [0.02, 0.02, 0.02], deep = 0.004, gloss = 0.1) => join([0, 3].map((k) => { const h = new THREE.Shape(CORNERS.slice(k, k + 3).map(([x, y]) => new THREE.Vector2(x * s, y * s))); return paint(move(new THREE.ExtrudeGeometry(h, { depth: deep, bevelEnabled: false }), at, turn), colour, gloss); }));
// and drawn on something that is not flat
export const drawn = (map, colour = [0.02, 0.02, 0.02], gloss = 0.1) => join([-1, 1].map((e) => sheet((u, v) => { const y = (v - 0.5) * 0.86; return map(e < 0 ? lerp(y - 0.53, -0.10, u) : lerp(0.10, y + 0.53, u), y); }, 10, 10, colour, gloss)));

export const sit = (o = {}) => ({ hips: [0, -0.30, -0.03], lean: 0.10, feet: [[0.075, 0.07, 0.27, 0], [-0.075, 0.07, 0.27, 0]], knees: [[0.25, 1, 0.5], [-0.25, 1, 0.5]], hands: [[0.10, 0.33, 0.26], [-0.10, 0.33, 0.26]], ...o });
export const stand = (o = {}) => ({ hands: [[0.17, 0.47, 0.06], [-0.17, 0.47, 0.06]], feet: [[0.060, 0.070, -0.02, 0], [-0.060, 0.070, -0.02, 0]], ...o });
// Sideways on a board, left foot first. a: how far he opens up towards the nose. low: how deep. gap: between the feet.
// The feet stay in line with the board whatever the rest of him does.
export const onBoard = ({ a = 0.6, low = 0.16, gap = 0.17, reach = 0, arms, back = 0, look = 0.35, sole = 0.055 }) => {
  const on = (s, y, out = 0) => [s * cos(a) - out * sin(a), y, s * sin(a) + out * cos(a)]; // along the board, and out over its toe edge
  const f = on(gap, sole, -0.02); const r = on(-gap * 0.92, sole, -0.02);
  return {
    hips: [0.012 * cos(a), -low, -0.045 - 0.25 * low + 0.012 * sin(a)], tilt: 0.10 + 0.9 * low, lean: 0.12 + 1.35 * low + reach, twist: 0.30, side: 0.06 - back,
    look, nod: -0.16 - 1.1 * low - reach * 0.6,
    feet: [[...f, 0, -a + 0.38], [...r, 0, -a - 0.05]],
    knees: [[0.42, 0, 1], [0.10, 0, 1]],                    // the back knee looks forward, like the front one
    elbows: [[0.5, -0.55, -0.5], [-0.35, 0.10, -1]],
    hands: arms ?? [on(0.40, 0.60 - low * 0.7, 0.16), on(-0.36, 0.66 - low * 0.55, 0.02)],
  };
};
const cheer = (k, w = 0) => stand({ hands: [[0.17 + 0.03 * w, 1.06 + 0.06 * k, 0.04], [-0.17 + 0.03 * w, 1.06 + 0.06 * k, 0.04]], hips: [0, -0.03 * (1 - k), 0], nod: -0.15 });

function tentShape() {
  const cloth = [0.90, 0.36, 0.08];
  const [W, H, L] = [0.155, 0.20, 0.36];
  const side = (e) => sheet((u, v) => [(u - 0.5) * L * (e > 0 ? 1 : -1), H * v - 0.012 * sin(PI * v) * sin(PI * u), e * W * (1 - v)], 8, 6, cloth, e > 0 ? 1.62 : 0.1, e > 0 ? { kind: 1, wide: 2.9, tall: 1.55 } : null);
  const end = (e) => paint(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([e * L / 2, 0, W, e * L / 2, 0, -W, e * L / 2, H, 0]), 3)), [0.52, 0.18, 0.05], 1.3);
  const ends = [-1, 1].map((e) => { const g = end(e); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([e, 0, 0, e, 0, 0, e, 0, 0]), 3)); return g; });
  return join([side(1), side(-1), ...ends, rod([-L / 2 - 0.03, H, 0], [L / 2 + 0.03, H, 0], 0.004, 0.004, [0.25, 0.18, 0.12]), ...[-1, 1].flatMap((e) => [-1, 1].map((f) => rod([e * L / 2, H, 0], [e * (L / 2 + 0.10), 0, f * 0.05], 0.0018, 0.0018, [0.7, 0.66, 0.55])))]);
}

// ------------------------------------------------------------------ the fire
export function camp(kit, home = false) {
  const w = new World(kit);
  const roll = dice(home ? 12 : 11);
  const FZ = 0.20;
  const lake = (x, z) => step(0.34, 0.12, hypot((x - 0.42) * 0.8, z + 0.52));
  const high = (x, z) => 0.045 + 0.05 * rough(x * 2.4 + 3, z * 2.4) * step(0.20, 0.55, hypot(x, z - 0.05)) + 0.20 * step(0.42, 0.95, -z * 0.95 + 0.22 * abs(x)) * (0.5 + rough(x * 3 + 9, z * 3)) * (1 - lake(x, z)) - 0.05 * lake(x, z);
  w.land(high, (x, z, y, up) => { const n = rough(x * 6, z * 6); const near = step(0.34, 0.12, hypot(x, z - FZ)); return mix3(mix3([0.10, 0.17, 0.075], [0.20, 0.25, 0.09], n), [0.30, 0.22, 0.14], max(near, step(0.93, 0.75, up) * 0.6)); });
  const ground = (x, z) => LEVEL + high(x, z) * dome(hypot(x, z));
  const trees = [];
  while (trees.length < 150) { const [a, r] = [roll() * TAU, 0.42 + 0.50 * roll()]; const [x, z] = [r * cos(a), r * sin(a)]; if (z > -0.18 && r < 0.70 || z > 0.35 || lake(x, z) > 0.1 || hypot(x + 0.53, z + 0.14) < 0.33 || (x < -0.5 && abs(z - 0.25) < 0.13)) continue; trees.push([x, ground(x, z) - 0.006, z, (0.13 + 0.13 * roll()) * (0.4 + 0.6 * dome(r)), roll() * TAU, mix3([0.075, 0.16, 0.085], [0.15, 0.25, 0.10], roll()), 1.15]); }
  w.many(PINE(), trees, { sway: 0.012 });
  const water = w.sea({ amp: 0.0015, top: 0.035, deep: [0.01, 0.03, 0.07], shal: [0.02, 0.07, 0.13], foam: 0, starry: 1, only: [0.42, -0.52, 0.90, 0.72] });
  const props = [move(tentShape(), [-0.53, ground(-0.53, -0.14) - 0.004, -0.14], [0, 0.46, 0], 1.42)];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; props.push(rod([0.052 * cos(a), ground(0, FZ) + 0.004, FZ + 0.052 * sin(a)], [-0.010 * cos(a), ground(0, FZ) + 0.050, FZ - 0.010 * sin(a)], 0.0085, 0.006, [0.16, 0.09, 0.05], 0.02)); }
  for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU; props.push(ball(0.013 + 0.005 * roll(), [0.080 * cos(a), ground(0, FZ) + 0.005, FZ + 0.080 * sin(a)], [0.30, 0.29, 0.28], 0.05, [1.2, 0.8, 1], 7)); }
  const log = (x, z, a, l) => props.push(rod([x - l * cos(a), ground(x, z) + 0.034, z + l * sin(a)], [x + l * cos(a), ground(x, z) + 0.034, z - l * sin(a)], 0.034, 0.031, [0.24, 0.15, 0.09], 0.03, 11));
  log(0.0, -0.09, 0, 0.26);
  if (home) { log(-0.36, 0.20, 1.35, 0.17); log(0.37, 0.18, -1.35, 0.17); }
  // his father's guitar, against the log
  const guitar = [ball(1, [0, 0, 0], [0.62, 0.30, 0.10], 0.5, [0.034, 0.030, 0.010]), ball(1, [0, 0.040, 0], [0.62, 0.30, 0.10], 0.5, [0.025, 0.024, 0.010]), rod([0, 0.05, 0], [0, 0.135, 0], 0.005, 0.0045, [0.14, 0.08, 0.05]), box(0.016, 0.022, 0.006, [0, 0.145, 0], [0.12, 0.07, 0.05]), paint(new THREE.CircleGeometry(0.010, 14).translate(0, 0.014, 0.0112), [0.05, 0.03, 0.02])];
  props.push(...guitar.map((q) => move(q, [0.215, ground(0.215, -0.02) + 0.050, -0.043], [-0.45, 0.10, -0.07], 1.55))); // on the grass, with its back against the log
  w.solid(join(props));
  const plume = clouds(w, { y0: 0.10, y1: 0.95, cover: 0.66, thick: 80, size: 1.7, flat: 0.01, wisps: 0.50, steps: 22, order: 6.8, from: [0, 0.17, FZ, 0.030], to: [0.36, 0.95, FZ - 0.22, 0.17], tint: [0.95, 0.92, 0.92] });
  let signs = [];
  w.corners = () => signs;
  w.smoke(home ? 460 : 380);
  w.weather({ sun: [-0.4, 0.75, 0.35], sunc: [0.42, 0.58, 1.02], sky: [0.13, 0.17, 0.32], far: [0.17, 0.16, 0.29], fog: [0.03, 0.05, 0.11, 0.18] });
  const people = home
    ? [['camp', {}, -0.13, -0.08, 0.1], ['camp', { shirt: [0.75, 0.12, 0.10] }, 0.12, -0.08, -0.1], ['camp', { shirt: [0.10, 0.35, 0.60], arms: [0.10, 0.35, 0.60] }, -0.37, 0.12, 1.15], ['camp', { shirt: [0.92, 0.90, 0.84] }, -0.31, 0.33, 1.9], ['camp', { shirt: [0.95, 0.60, 0.10] }, 0.38, 0.10, -1.15], ['camp', { shirt: [0.20, 0.45, 0.22], arms: [0.20, 0.45, 0.22] }, 0.32, 0.32, -1.9]]
    : [['camp', { shirt: [0.42, 0.10, 0.07], arms: [0.42, 0.10, 0.07] }, -0.046, -0.078, 0.10], ['camp', {}, 0.052, -0.060, -0.14]];
  const cast = people.map(([o, more, x, z, turn], i) => ({ hero: w.hero(o, more), x, z, turn, h: home ? 0.40 : i ? 0.29 : 0.47 }));
  const stars = Array.from({ length: 120 }, () => { const [a, y] = [roll() * TAU, 0.34 + 0.62 * roll()]; const r = 0.90 * sqrt(max(0, 1 - y * y * 0.86)) * sqrt(roll()); return [r * cos(a), y, r * sin(a) * 0.9 - 0.05, roll()]; });
  const line = []; // the sign, among the stars
  for (const [a, b] of [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]]) for (let i = 0; i < 15; i++) { const k = i / 15; const [p, q] = [CORNERS[a], CORNERS[b]]; line.push([lerp(p[0], q[0], k), lerp(p[1], q[1], k), i === 0]); }
  const lanterns = Array.from({ length: 16 }, () => [roll() * TAU, 0.28 + 0.50 * roll(), roll(), roll()]);
  const PATH = new THREE.CatmullRomCurve3([V(-0.88, 0, 0.24), V(-0.66, 0, 0.27), V(-0.44, 0, 0.235), V(-0.25, 0, 0.14), V(-0.13, 0, 0.075), V(-0.033, 0, 0.049)]);
  w.tick = (b, T, k) => {
    const end = home ? (t0, t1) => step(t0, t1, T) : () => 0;                      // they go one by one. What they were stays up there
    const sky_ = (w.dim ?? 1) * (1 - end(170.0, 171.3));
    for (const [x, y, s] of [[-0.42, 0.70, 0.40], [0.0, 0.74, 0.46], [0.42, 0.70, 0.40], [-0.2, 0.84, 0.34], [0.24, 0.84, 0.34]]) w.puff(x, y, -0.45, s, [0.05, 0.07, 0.16], 0.92 * sky_, 0, x + 11); // the night behind them
    const fire = (1 + 0.12 * sin(T * 11) * sin(T * 7.3) + 0.25 * k) * (1 - 0.94 * end(164.6, 166.6));
    w.own.uFire.value.set(0, 0.20, FZ + 0.02, 0.80 * fire);
    const y0 = ground(0, FZ);
    for (let i = 0; i < 9; i++) { const l = (i * 0.618) % 1; w.puff(0.022 * sin(i * 2.4), y0 + 0.066 + 0.040 * l + 0.012 * k, FZ + 0.018 * cos(i * 2.4), (0.048 + 0.030 * l + 0.010 * k) * (0.35 + 0.65 * min(1, fire)), [1, 1, 1], 0.95 * min(1, fire * 1.5), 3, l + i); }
    w.puff(0, y0 + 0.08, FZ, 0.36, [1, 0.42, 0.10], 0.42 * fire, 1);
    for (let i = 0; i < 30; i++) { const l = (i * 0.618) % 1; const u = (T * (0.16 + 0.12 * l) + l) % 1; w.puff(0.05 * sin(i * 7 + T * 1.7) * (0.3 + u) + 0.05 * u, y0 + 0.06 + 0.52 * u, FZ + 0.05 * cos(i * 5 + T * 1.3) * (0.3 + u), 0.0045, mix3([1, 0.75, 0.25], [1, 0.25, 0.05], u), (1 - u) ** 1.2, 1); w.puff(0.05 * sin(i * 7 + T * 1.7) * (0.3 + u) + 0.05 * u, y0 + 0.06 + 0.52 * u, FZ + 0.05 * cos(i * 5 + T * 1.3) * (0.3 + u), 0.0022, [1, 0.8, 0.4], 1 - u, 2); }
    for (const [x, y, z, l] of stars) w.puff(x, y, z, 0.004 + 0.005 * l * l, [0.85, 0.92, 1], 0.55 + 0.45 * sin(T * (1 + 2 * l) + l * 50), 1);
    const show = home ? step(1.0, 3.0, b) : step(1.6, 4.6, b);
    const size = home ? 0.46 : 0.42;
    
    signs = CORNERS.map(([x, y]) => V(x * size, 0.74 + y * size * 0.86, -0.36 - y * size * 0.5));
    plume.own.uWind11.value.set(-0.10 * T, -0.34 * T, 0.05 * T); plume.own.uSlab.value.w = 80 * min(1, fire); plume.visible = fire > 0.08;
    line.forEach(([x, y, corner], i) => { const on = step(0, 0.12, show * 1.12 - (i / line.length)); const p = [x * size, 0.74 + y * size * 0.86, -0.36 - y * size * 0.5]; w.puff(...p, (corner ? 0.060 : 0.024) * (1 + 0.25 * k), [0.70, 0.85, 1], on * (corner ? 1 : 0.85) * sky_, 1, 11); w.puff(...p, corner ? 0.0088 : 0.0042, [1, 1, 1], on * (0.8 + 0.2 * sin(T * 3 + i)) * sky_, 2, 11); });
    if (home) for (const [a, r, l, m] of lanterns) { const u = max(0, b - 0.8 - l * 2.4) * (0.085 + 0.04 * m); if (u <= 0) continue; const [x, y, z] = [r * cos(a + 0.12 * u * 6), 0.10 + u, r * sin(a + 0.12 * u * 6) * 0.8 - 0.06]; const f = step(0, 0.06, u) * step(1.0, 0.75, y); w.puff(x, y, z, 0.055, [1, 0.50, 0.14], 0.55 * f, 1); w.puff(x, y, z, 0.0145, [1, 0.72, 0.34], f, 2); }
    cast.forEach(({ hero, x, z, turn, h }, i) => {
      const y = ground(x, z);
      const s = sin(T * 1.1 + i * 2);
      if (!home) {
        const hug = step(5.05, 6.15, b);
        if (i) { // the boy. He was here first
          const p = sit({ look: -0.50 * step(3.2, 3.9, b) * (1 - step(5.0, 5.8, b)) - 0.10 * hug + 0.05 * s, nod: -0.16 * step(3.2, 3.9, b) * (1 - hug) - 0.26 * step(6.6, 7.4, b) + 0.02 * s, lean: 0.14 - 0.03 * hug, side: 0.10 * hug });
          hero.pose({ at: V(x, y, z), h, turn: [0, turn, 0], ...p });
          return;
        }
        // his father: across the grass, round the fire, down on the log, and an arm about his son
        const u = min(1, max(0, (b - 2.25) / 1.95));
        const k = u < 0.84 ? u * 1.087 : 1 - (1 - u) * (1 - u) * 3.397;          // he slows down for the last step
        const q = PATH.getPointAt(min(1, k)); const d = PATH.getTangentAt(min(1, k));
        const arrive = step(0.82, 1, u); const down = step(4.25, 4.95, b);
        const walking = stroll((k * PATH.getLength()) / h / 0.76, 1 - step(0.88, 1, u));
        walking.look = 0.22 * step(0.35, 0.7, u) * (1 - arrive); walking.nod = 0.10 + 0.10 * step(0.5, 0.9, u);
        const sat = sit({ look: 0.30 * hug * (1 - step(6.8, 7.4, b)) + 0.05 * s, nod: 0.10 * hug * (1 - step(6.8, 7.4, b)) - 0.20 * step(7.0, 7.8, b) + 0.02 * s, lean: 0.12 + 0.012 * s, side: -0.10 * hug, twist: -0.10 * hug, elbows: [[0.3, -0.5, -1], [-0.55, -0.7, -0.55]] });
        const son = cast[1];
        const there = reach([0.142, 0.462 + 0.004 * s, 0.004], { x, y, z, h, turn }, { x: son.x, y: ground(son.x, son.z), z: son.z, h: son.h, turn: son.turn }); // his far shoulder
        // off his knee, up in front, over the boy's head, and down on the far shoulder
        const way_ = new THREE.CatmullRomCurve3([V(0.10, 0.33, 0.26), V(0.235, 0.52, 0.25), V(0.325, 0.605, 0.150), V(there[0] + 0.045, there[1] + 0.13, there[2] + 0.01), V(...there)]);
        sat.hands = [way_.getPoint(hug).toArray(), [-0.10, 0.33, 0.26]];
        sat.elbows = [mixv([0.55, -0.7, -0.55], [0.16, -0.60, -1], hug), [-0.55, -0.7, -0.55]];
        const p = between(walking, sat, down);
        p.lean += 0.42 * sin(down * PI); p.hips = [p.hips[0], p.hips[1], p.hips[2] - 0.03 * sin(down * PI)];
        const way = Math.atan2(d.x, d.z); const yaw = lerp(way, turn, max(arrive, down));
        const [px, pz] = [lerp(q.x, x, down), lerp(q.z, z, down)];
        hero.pose({ at: V(px, ground(px, pz), pz), h, turn: [0, yaw, 0], ...p });
      } else {
        const up = step(0.9, 1.6, b - i * 0.06); // everybody. And nobody sits down again
        const down = sit({ look: 0.15 * s, nod: -0.22 * step(8, 9, b), hands: i % 2 ? [[0.10, 0.33, 0.26], [-0.10, 0.33, 0.26]] : [[0.12, 0.50, 0.30], [-0.10, 0.33, 0.26]] });
        const [ax, az] = i < 2 ? [x * 1.10, 0.015] : [x * 1.02 - 0.075 * Math.sign(x) * -0.2, z + 0.02]; // a step clear of the log
        const [px, pz] = [lerp(x, ax + (i < 2 ? 0 : -0.07 * Math.sign(x)), up), lerp(z, az, up)];
        hero.pose({ at: V(px, ground(px, pz) + 0.012 * up * abs(sin((b * 4 + i * 0.5) * PI)), pz), h, turn: [0, turn, 0], ...between(down, dance(i, b), up) });
        const go = end(162.4 + i * 0.34, 164.3 + i * 0.34);                       // still dancing
        hero.fade = 1 - go;
        if (go > 0 && go < 1) for (let j = 0; j < 14; j++) { const f = (j * 0.618) % 1; const to = line[(i * 15 + j * 6) % line.length]; const u = step(0, 1, min(1, max(0, go * 1.5 - 0.5 * f))); const y1 = ground(px, pz) + h * (0.15 + 0.85 * ((j * 0.382) % 1)); w.puff(lerp(px + 0.05 * sin(j * 2.4), to[0] * size, u) + 0.05 * sin(u * PI) * sin(j * 3), lerp(y1, 0.74 + to[1] * size * 0.86, u), lerp(pz, -0.36 - to[1] * size * 0.5, u), 0.0050, [1, 0.96, 0.84], sin(PI * min(1, u * 0.98 + 0.02)) * sky_, 2, 11); }
      }
    });
  };
  return w;
}
const mixv = (a, b, k) => Array.from({ length: max(a.length, b.length) }, (_, i) => lerp(a[i] ?? 0, b[i] ?? 0, k));
// halfway from one way of being into another
export const between = (a, b, k) => { const o = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) { const [p, q] = [a[n] ?? b[n], b[n] ?? a[n]]; o[n] = typeof p === 'number' ? lerp(a[n] ?? 0, b[n] ?? 0, k) : Array.isArray(p[0]) ? p.map((v, i) => mixv(v, q[i], k)) : mixv(a[n] ?? [0, 0, 0], b[n] ?? [0, 0, 0], k); } return o; };
// where a place on one of them is, as another one would measure it
const reach = (p, { x, y, z, h, turn }, o) => { const c = [cos(o.turn), sin(o.turn)]; const wd = [o.x + o.h * (p[0] * c[0] + p[2] * c[1]), o.y + o.h * p[1], o.z + o.h * (-p[0] * c[1] + p[2] * c[0])]; const [dx, dy, dz] = [wd[0] - x, wd[1] - y, wd[2] - z]; return [(dx * cos(turn) - dz * sin(turn)) / h, dy / h, (dx * sin(turn) + dz * cos(turn)) / h]; };
// Walking. went: how many paces. Each foot lands on its heel, stays where it is while he goes over it, and leaves by the toe.
const stroll = (went, on) => {
  const R = 0.62; const reach = 0.205; // how much of a pace a foot is down for, and how far in front it lands
  const foot = (o, e) => {
    const f = (((went + o) % 1) + 1) % 1; let z; let pitch; let up = 0;
    if (f < R) { z = lerp(reach, reach - 0.76 * R, f / R); pitch = f < 0.10 ? -0.30 * (1 - f / 0.10) : 0.80 * step(0.36, R + 0.03, f); }
    else { const w = (f - R) / (1 - R); const from = reach - 0.76 * R; z = lerp(from, reach, w * w * (3 - 2 * w)); pitch = w < 0.5 ? lerp(0.77, 0.05, step(0, 0.5, w)) : lerp(0.05, -0.30, step(0.5, 1, w)); up = 0.038 * sin(PI * w) ** 1.3; }
    pitch *= on;
    const heel = pitch > 0; const y = 0.070 * cos(pitch) + (heel ? 0.095 * sin(pitch) : -0.030 * sin(pitch));     // stood on the toe, or on the heel
    return [0.050 * e, y + up * on, z * on + (heel ? 0.070 * sin(pitch) + 0.095 * (1 - cos(pitch)) : 0) - 0.02, pitch];
  };
  const a = went * TAU; const hy = -0.020 - (0.010 - 0.012 * cos(2 * (a - 0.31 * TAU))) * on;
  const arm = (e) => { const t = (-0.34 * e * cos(a) + 0.07) * on + 0.03; const l = 0.347 - 0.030 * max(0, t); return [e * 0.158, 0.795 + hy - l * cos(t), -0.012 + l * sin(t)]; };
  return { hips: [0.012 * cos(a - 0.31 * TAU) * on, hy, 0], lean: 0.045, twist: 0.10 * cos(a) * on, side: -0.020 * cos(a - 0.31 * TAU) * on, look: 0, nod: 0.05, feet: [foot(0, 1), foot(0.5, -1)], hands: [arm(1), arm(-1)], knees: [[0.06, 0, 1], [-0.06, 0, 1]], elbows: [[0.25, 0, -1], [-0.25, 0, -1]] };
};
// six ways to dance, none of them taught
const dance = (i, b) => { const t = b * 4 + i * 0.5; const s = sin(t * PI); const c = cos(t * PI); const d = abs(s); const way = i % 3; const foot = (e) => [0.075 * e, 0.070 + 0.055 * max(0, s * e), 0.05 * max(0, s * e), 0]; const base = { hips: [0.022 * c, -0.045 - 0.020 * (1 - d), 0], side: 0.10 * c, twist: 0.22 * s, nod: -0.12 + 0.08 * d, look: 0.15 * c, feet: [foot(1), foot(-1)], knees: [[0.25, 0, 1], [-0.25, 0, 1]] };
  if (way === 0) return { ...base, hands: [[0.20 + 0.05 * c, 1.08 + 0.05 * d, 0.06], [-0.20 + 0.05 * c, 1.08 + 0.05 * d, 0.06]] };
  if (way === 1) return { ...base, hands: [[0.20, 0.62 + 0.10 * s, 0.24], [-0.20, 0.62 - 0.10 * s, 0.24]], lean: 0.08 };
  return { ...base, hands: [[0.16, 1.10 + 0.05 * d, 0.05], [-0.30, 0.62 + 0.05 * s, 0.10]] }; };

// ------------------------------------------------------------------ up with the sun
export function balloon(kit) {
  const w = new World(kit);
  const roll = dice(21);
  const river = (x, z) => abs(z - 0.30 * sin(x * 3.1 + 0.6) - 0.08);
  const high = (x, z) => 0.025 + 0.13 * step(0.05, 0.40, river(x, z)) * rough(x * 3.2, z * 3.2 + 4) ** 1.4;
  w.land(high, (x, z, y) => (river(x, z) < 0.035 ? [0.10, 0.20, 0.30, 1.0] : [0.14, 0.23, 0.08, -0.1 - step(0.055, 0.10, y)]));
  const g = (x, z) => LEVEL + high(x, z) * dome(hypot(x, z));
  const trees = [];
  while (trees.length < 190) { const [a, r] = [roll() * TAU, 0.92 * sqrt(roll())]; const [x, z] = [r * cos(a), r * sin(a)]; if (river(x, z) < 0.05 || noise(x * 5, z * 5) < 0.45) continue; trees.push([x, g(x, z) + 0.004, z, (0.010 + 0.010 * roll()) * (0.5 + 0.5 * dome(r)), roll() * 6, mix3([0.13, 0.22, 0.06], [0.42, 0.30, 0.08], roll() ** 2)]); }
  w.many(BUSH(), trees);
  const line = new THREE.CatmullRomCurve3([[0.15, 0], [0.40, 0.30], [0.70, 0.68], [0.92, 1.06], [1, 1.40], [0.93, 1.72], [0.70, 1.97], [0.37, 2.11], [0.0001, 2.15]].map(([x, y]) => V(x, y, 0))).getSpacedPoints(60);
  const wide = (y) => { let i = 1; while (i < 60 && line[i].y < y) i++; const [a, b] = [line[i - 1], line[i]]; return lerp(a.x, b.x, min(1, max(0, (y - a.y) / (b.y - a.y)))); };
  const bag = (r, { n = 16, c, band, crown }, fine = 22) => { // sewn from long pieces, like a real one
    const out = [];
    const cuts = band ? [0, 0.05, ...band, 0.94, 1] : [0, 0.05, 0.94, 1];
    for (let g = 0; g < n; g++) for (let i = 1; i < cuts.length; i++) {
      const [a, b] = [cuts[i - 1], cuts[i]];
      const colour = i === 1 || i === cuts.length - 1 ? crown : band && i === 3 ? [0.92, 0.90, 0.85] : c[g % c.length];
      out.push(sheet((u, v) => { const p = line[0].clone().lerp(line[0], 0); const q = lerp(a, b, v) * 60; const k = min(59, floor(q)); p.lerpVectors(line[k], line[k + 1], q - k); const t = ((g + u) / n) * TAU; const f = r * p.x * (1 + 0.030 * sin(PI * u)); return [f * sin(t), r * p.y, f * cos(t)]; }, 4, max(2, Math.round(fine * (b - a))), colour, 0.18));
    }
    return join(out);
  };
  const basket = (s) => [box(0.090 * s, 0.050 * s, 0.075 * s, [0, 0.025 * s, 0], [0.40, 0.24, 0.10], 0.05), box(0.080 * s, 0.03 * s, 0.065 * s, [0, 0.040 * s, 0], [0.10, 0.06, 0.03]), box(0.098 * s, 0.009 * s, 0.083 * s, [0, 0.050 * s, 0], [0.22, 0.12, 0.05], 0.3), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => rod([x * 0.042 * s, 0.05 * s, z * 0.034 * s], [x * 0.026 * s, 0.125 * s, z * 0.022 * s], 0.0016 * s, 0.0016 * s, [0.2, 0.16, 0.12])))];
  const R = 0.262;
  const face = (turn) => move(drawn((x, y) => { const h = 1.34 + y * 0.80; const f = R * wide(h) * 1.036; return [f * sin(x * 0.80), R * h, f * cos(x * 0.80)]; }), [0, 0, 0], [0, turn, 0]);
  const big = w.solid(join([bag(R, { n: 20, c: [[0.90, 0.24, 0.07], [0.96, 0.58, 0.10]], band: [0.40, 0.72], crown: [0.90, 0.24, 0.07] }, 34), face(0), face(PI)]), { order: 5 });
  const B = 1.85;
  const box_ = w.solid(join(basket(B)), { order: 5 });
  w.fast.push();
  w.corners = () => CORNERS.map(([x, y]) => { const h = 1.34 + y * 0.80; const f = R * wide(h) * 1.036; return V(f * sin(x * 0.80), R * h, f * cos(x * 0.80)).applyMatrix4(big.matrix); });
  rays(w, { y1: 0.95, colour: [1, 0.72, 0.42], much: 0.42, fall: 0.6 });
  const riders = [w.hero('camp'), w.hero('camp', { shirt: [0.92, 0.90, 0.84], hair: null })];
  const others = [[-0.62, 0.16, -0.40, 0.105, [[0.10, 0.45, 0.75], [0.95, 0.92, 0.85]]], [0.60, 0.40, -0.46, 0.115, [[0.98, 0.76, 0.12], [0.88, 0.16, 0.12]]], [-0.56, 0.06, 0.36, 0.085, [[0.55, 0.15, 0.45], [0.98, 0.62, 0.20]]], [0.50, 0.10, 0.40, 0.080, [[0.15, 0.55, 0.40], [0.96, 0.92, 0.80]]], [-0.18, 0.44, -0.74, 0.070, [[0.95, 0.35, 0.20], [0.98, 0.85, 0.55]]]].map(([x, y, z, r, c], i) => ({ x, y, z, r, i, m: w.solid(join([bag(r, { n: 12, c, crown: c[0] }), ...basket(r * 5.0).map((q) => move(q, [0, -r * 0.62, 0]))]), { order: 4 }) }));
  w.smoke(70);
  const mist = clouds(w, { y0: 0.07, y1: 0.33, cover: 0.57, thick: 160, size: 1.0, flat: 0.20, wisps: 0.38, steps: 22, order: 3.5 });
  mist.own.uClear.value.set(0, 0.2, 0.05, 0.46);
  w.tick = (b, T, k) => {
    const up = step(0, 9, b);
    w.weather({ sun: [-0.72, 0.26 + 0.30 * up, 0.42], sunc: mix3([2.0, 0.98, 0.46], [2.0, 1.46, 0.92], up), sky: mix3([0.32, 0.28, 0.42], [0.40, 0.48, 0.66], up), far: mix3([0.95, 0.48, 0.34], [0.86, 0.72, 0.56], up), fog: [0.62, 0.42, 0.34, 0.26 * (1 - 0.5 * up)] });
    const y = LEVEL + 0.05 + 0.14 * step(-0.5, 6, b) + 0.010 * sin(T * 0.8);
    const [x, z] = [0.03 * sin(T * 0.31), 0.06 + 0.03 * cos(T * 0.27)];
    const spin = -0.32 + 0.42 * sin(T * 0.22);
    const tip = 0.02 * sin(T * 0.7);
    big.position.set(x, y + 0.125 * B, z); big.rotation.set(0, spin, tip); big.updateMatrix();
    box_.position.set(x, y, z); box_.rotation.set(0, spin, tip * 1.6);
    const burn = max(k, (((b * 2) % 1) + 1) % 1 < 0.5 && ((b % 2) + 2) % 2 < 1 ? 0.8 + 0.2 * sin(T * 30) : 0);
    for (let i = 0; i < 4; i++) w.puff(x, y + 0.205 + 0.026 * i, z, 0.026 - 0.004 * i, [1, 1, 1], burn, 3, i * 0.3);
    w.puff(x, y + 0.25, z, 0.20, [1, 0.55, 0.18], 0.45 * burn, 1);
    w.own.uFire.value.set(x, y + 0.27, z + 0.02, 0.07 * burn);
    riders.forEach((h, i) => { const e = i ? -1 : 1; const wave = i ? step(3, 3.6, b) : step(4.4, 5, b) * 0; h.pose({ at: V(x + e * 0.040 * cos(spin), y + 0.030, z - e * 0.040 * sin(spin) + 0.012), h: 0.178, turn: [0, spin + e * 0.45, 0], ...stand({ look: e * 0.3 * sin(T * 0.6), hands: [[0.16, 0.56, 0.17], wave ? [-0.22 + 0.05 * sin(T * 9), 1.02, 0.10] : [-0.16, 0.56, 0.17]] }) }); });
    for (const { x: ox, y: oy, z: oz, r, i, m } of others) { m.position.set(ox + 0.03 * sin(T * 0.2 + i), LEVEL + r * 0.65 + (oy + 0.20 * step(-1 + i * 0.4, 8, b)) * 0.95 + 0.008 * sin(T + i * 2), oz); m.rotation.set(0, T * 0.10 + i, 0.02 * sin(T * 0.8 + i)); }
    mist.own.uWind11.value.set(T * 0.018, 0, T * 0.010);
  };
  return w;
}

// ------------------------------------------------------------------ do not look down
export function cliff(kit) {
  const w = new World(kit);
  const roll = dice(31);
  const brink = (x) => -0.24 + 0.055 * noise(x * 4 + 2, 3) * step(0.30, 0.62, abs(x + 0.30)) - 0.10 * step(0.16, 0.24, x) * step(0.50, 0.40, x) + 0.42 * step(0.62, 0.92, abs(x)) ** 1.5;
  const TOP = 0.70;
  const wall = (x, z) => step(0.045, -0.035, z - brink(x) - 0.020 * noise(x * 13, 7) - 0.012);
  const pool = (x, z) => step(0.56, 0.44, hypot(x * 0.82 - 0.06, z - 0.28));
  const high = (x, z) => { const up = wall(x, z); return lerp(lerp(0.085 + 0.09 * rough(x * 5, z * 5), 0.004, pool(x, z)), TOP + 0.05 * rough(x * 4, z * 4) - 0.05 * step(0.07, 0, abs(x - 0.33)), up); };
  w.land(high, (x, z, y, up) => {
    if (up < 0.72) { const s = noise(3, y * 34 + noise(x * 5, z * 5) * 2.2); return mix3(mix3([0.27, 0.235, 0.20], [0.50, 0.42, 0.34], s), [0.16, 0.24, 0.10], 0.45 * step(0.52, 0.75, noise(x * 9, y * 9))); }
    const n = rough(x * 7, z * 7); return pool(x, z) > 0.4 && y < 0.1 ? [0.10, 0.25, 0.25] : mix3([0.11, 0.24, 0.065], [0.26, 0.38, 0.11], n);
  }, 90, 210, 1);
  const g = (x, z) => LEVEL + high(x, z) * dome(hypot(x, z));
  const green = [];
  while (green.length < 210) { const [a, r] = [roll() * TAU, 0.93 * sqrt(roll())]; const [x, z] = [r * cos(a), r * sin(a)]; const up = wall(x, z); if (pool(x, z) > 0.02 && up < 0.5 || (up > 0.02 && up < 0.98) || (up > 0.5 && (abs(x + 0.02) < 0.20 || abs(x - 0.33) < 0.10) && z > -0.62)) continue; green.push([x, g(x, z) + 0.006, z, (0.022 + 0.030 * roll()) * (0.4 + 0.6 * dome(r)), roll() * 6, mix3([0.09, 0.24, 0.06], [0.34, 0.42, 0.10], roll()), 1 + 0.5 * roll()]); }
  w.many(BUSH(), green, { sway: 0.03 });
  const sea = w.sea({ amp: 0.0040, top: 0.044, flow: [0.0, -0.05], deep: [0.005, 0.13, 0.16], shal: [0.04, 0.46, 0.44], foam: 0.55 });
  const pond = w.simulate({ wall: [0.073, 0.28, 0.66, 0.55], calm: 0.991 });
  rays(w, { y1: 0.92, colour: [1, 0.93, 0.78], much: 0.50, fall: 0.3 });
  const cut = [-0.39, 0.40, brink(-0.39) + 0.028 + 0.050]; w.corners = () => CORNERS.map(([x, y]) => V(x * 0.29, y * 0.29, 0).applyEuler(new THREE.Euler(-0.05, 0.06, 0, 'YXZ')).add(V(...cut)));
  const rocks = []; for (let i = 0; i < 26; i++) { const a = roll() * TAU; const r = 0.44 + 0.10 * roll(); const [x, z] = [0.07 + r * 1.2 * cos(a), 0.28 + r * sin(a)]; if (z < -0.10 || hypot(x, z) > 0.88) continue; rocks.push(ball(0.018 + 0.030 * roll(), [x, 0.045, z], mix3([0.24, 0.22, 0.20], [0.42, 0.37, 0.31], roll()), 0.35, [1.2, 0.75, 1], 7)); }
  rocks.push(emblem(0.29, [-0.39, 0.40, brink(-0.39) + 0.028], [-0.05, 0.06, 0], [0.95, 0.93, 0.88], 0.050)); // it was there before anybody came
  w.solid(join(rocks));
  // the fall
  const FALL_FRAG = /* glsl */ `
${TEXT}
${HEAD}
${LIT}
varying vec3 vP, vN, vW, vWN, vMark; varying vec4 vInk;
void main() { if (hidden(vW)) discard; vec2 u = vMark.xy * .5 + .5; float d = 1. - u.y, sp = uClock11 * 1.7; float a = f11(vec2(u.x * 16., d * 3.2 - sp)), b = f11(vec2(u.x * 34. + 5., d * 7. - sp * 1.8)); float edge = smoothstep(0., .16, u.x + (a - .5) * .16) * smoothstep(1., .84, u.x + (a - .5) * .16);
  vec2 q = vec2(u.x * 13., sp * 1.9 - d * 22.); vec2 t = text(q, dFdx(q), dFdy(q), 995., .15); vec3 c = mix(vec3(.16, .46, .52), vec3(.86, .95, 1.), smoothstep(.34, .78, a * .6 + b * .5 + d * .06)) * (lit11(vW, vec3(0., .4, .9)) * .62 + .06) * (.70 + .6 * t.x); gl_FragColor = vec4(film(edge11(c, vW)) * uDip, uShow11 * edge * (.72 + .28 * b)); }`;
  const curtain = (x, wide, top, y0) => sheet((u, v) => { const d = 1 - v; const z = brink(x) - 0.06 + 0.19 * sqrt(d) + 0.02; return [x + (u - 0.5) * wide * (1 + 0.35 * d), lerp(top, y0, d ** 1.25), z]; }, 10, 26, [1, 1, 1], 0.5, { kind: 0.2, wide: 1, tall: 1 });
  const falls = w.solid(join([curtain(0.33, 0.135, TOP - 0.015, 0.04), curtain(0.60, 0.05, 0.60, 0.05)]), { order: 6, casts: false });
  falls.material.fragmentShader = FALL_FRAG; falls.material.depthWrite = false;
  const him = w.hero('swim', { shorts: [0.98, 0.22, 0.06] });
  const friends = [w.hero('swim', { shorts: [0.10, 0.45, 0.80] }), w.hero('swim', { shorts: [0.95, 0.75, 0.10] })];
  w.smoke(170);
  w.weather({ sun: [-0.42, 0.72, 0.58], sunc: [1.95, 1.62, 1.22], sky: [0.36, 0.50, 0.66], far: [0.62, 0.68, 0.62], fog: [0.55, 0.66, 0.66, 0.14] });
  const H = 0.165;
  w.tick = (b, T, k) => {
    const top = g(0.0, brink(0) - 0.055);
    const [bx, bz] = [0.0, brink(0) + 0.012];
    const splash = b - 10;
    { // the fall never stops knocking, and now and then somebody comes in
      const r = Math.random; pond.drop(0.33 + 0.11 * (r() - 0.5), brink(0.33) + 0.185 + 0.04 * (r() - 0.5), 0.030, 0.0030 * (r() - 0.35)); pond.drop(0.60 + 0.04 * (r() - 0.5), brink(0.60) + 0.185, 0.022, 0.0015 * (r() - 0.35));
      for (const [t, x, z] of [[splash, 0.12, 0.34], [splash - 2, -0.10, 0.24]]) { if (t > 0 && t < 0.075) pond.drop(x, z, 0.040, -0.0042); else if (t > 0.10 && t < 0.17) pond.drop(x, z, 0.030, 0.0040); if (t > 0.9) pond.drop(x + 0.02 * sin(T * 5), z, 0.024, 0.0006 * sin(T * 7)); }
    }
    // stand, run, jump on eight, water on ten
    const leap = (h, b, { from, edge, water, wait, before, i }) => {
      const wet = b - 10;
      let p; let at; let turn = [0, 0, 0];
      const lip = V(edge, 0, brink(edge) - 0.045); lip.y = g(lip.x, lip.z);
      const run = (u) => { const [x, z] = [lerp(from[0], lip.x, u), lerp(from[1], lip.z, u)]; return V(x, g(x, z), z); };
      const way = Math.atan2(lip.x - from[0], lip.z - from[1]);
      if (b < 6.3 && before) [p, at, turn] = before(b, run, way);
      else if (b < 6.3) { p = wait(b); at = run(0); turn = [0, 0.1, 0]; }
      else if (b < 8) { const u = (b - 6.3) / 1.7; const c = u * 6.5 * PI; const [s, q] = [sin(c), cos(c)]; const k = step(0, 0.26, u); at = run(u ** 1.35); at.y += 0.010 * abs(q) * k; turn = [0, way * (1 - u), 0]; p = between(wait(6.3), { lean: 0.22, hips: [0, -0.03, 0], hands: [[0.15, 0.58 - 0.10 * s, 0.06 - 0.20 * s], [-0.15, 0.58 + 0.10 * s, 0.06 + 0.20 * s]], feet: [[0.078, 0.072 + 0.13 * max(0, q), 0.17 * s, 0.9 * max(0, -s) + 0.3 * max(0, q)], [-0.078, 0.072 + 0.13 * max(0, -q), -0.17 * s, 0.9 * max(0, s) + 0.3 * max(0, -q)]], knees: [[0.10, 0, 1], [-0.10, 0, 1]] }, k); }
      else if (b < 10) { const u = (b - 8) / 2; const end = LEVEL + 0.030; const up = 0.66; at = V(lerp(lip.x, water[0], u), lip.y + up * u - (lip.y + up - end) * u * u, lerp(lip.z, water[1], 1 - (1 - u) ** 1.7)); const tuck = step(0.12, 0.28, u) * (1 - step(0.62, 0.80, u)); const wide = 1 - tuck; const in_ = step(0.80, 0.98, u); const kickU = 0.10 * wide * sin(b * 9) * step(0, 0.1, u); turn = [TAU * step(0.14, 0.80, u), 0, 0]; p = { lean: 0.22 * (1 - step(0, 0.1, u)) + 0.55 * tuck, tilt: -0.2 * tuck, hands: [mixv([0.40 - 0.24 * in_, 0.98 + 0.10 * in_, 0.05], [0.11, 0.42, 0.22], tuck), mixv([-0.40 + 0.24 * in_, 0.98 + 0.10 * in_, 0.05], [-0.11, 0.42, 0.22], tuck)], feet: [mixv([0.07, 0.07, -0.05 + kickU], [0.06, 0.40, 0.16], tuck), mixv([-0.07, 0.07, -0.05 - kickU], [-0.06, 0.40, 0.16], tuck)], nod: -0.2 * wide, point: 0.6 }; }
      else { const u = step(0.30, 0.85, wet); const yes = step(0.8, 1.1, wet); at = V(water[0], LEVEL + 0.040 - H * lerp(1.15, 0.60, u) + 0.004 * sin(T * 3 + i), water[1]); turn = [0, 0.15 * sin(T + i), 0]; p = { hands: [mixv([0.34, 0.66, 0.12], [0.20, 1.12 + 0.03 * sin(T * 8), 0.05], yes), [-0.36, 0.64 + 0.03 * sin(T * 4), 0.10]], feet: [[0.10, 0.10, 0.06 * sin(T * 5)], [-0.10, 0.10, -0.06 * sin(T * 5)]], nod: -0.25, look: 0.2 * sin(T * 1.3) }; }
      h.mesh.visible = b < 10.03 || wet > 0.28;
      h.pose({ at, h: H, turn, about: [0, 0.52, 0], ...p });
    };
    // HIM. Up to the edge, a good look, no thank you; back again, talk himself into it, shake it out, and go
    const ready = () => ({ hips: [0, -0.050, -0.01], lean: 0.26, nod: -0.16, feet: [[0.060, 0.070, 0.055, 0], [-0.060, 0.085, -0.115, 0.35]], hands: [[0.17, 0.52, 0.12], [-0.17, 0.52, -0.06]] });
    const paces = V(-0.05, 0, -0.50).distanceTo(V(0, 0, brink(0) - 0.045)) / H / 0.76;
    const before = (q, run, way) => {
      const there = step(0.35, 1.45, q) * (1 - step(3.05, 4.10, q));             // 0 at the back, 1 at the edge
      const go = min(1, step(0.35, 0.5, q) * step(1.45, 1.3, q) + step(3.05, 3.2, q) * step(4.10, 3.95, q));
      const about_ = step(2.75, 3.15, q) * (1 - step(4.0, 4.45, q));               // turned round
      const peek = step(1.55, 1.95, q) * (1 - step(2.45, 2.75, q));
      const shrug = step(2.35, 2.55, q) * (1 - step(2.75, 2.95, q));
      const up = step(4.35, 4.75, q) * (1 - step(5.05, 5.35, q));                 // a stretch
      const loose = step(5.10, 5.35, q) * (1 - step(5.85, 6.10, q)); const bounce = abs(sin(q * 4 * PI)) * loose;
      const set = step(5.90, 6.25, q);
      let p = between(stand({ hips: [0.010 * sin(T * 1.3), -0.012, 0], look: 0.35 * sin(T * 0.9) * (1 - peek), hands: [[0.165, 0.47, 0.05], [-0.165, 0.47, 0.05]] }), stroll((q < 2.6 ? there : 2 - there) * paces, 1), go);
      p = between(p, { hips: [0, -0.055, -0.05], lean: 0.50, nod: -0.02, look: 0.30 * sin(T * 1.8), hands: [[0.12, 0.36, 0.17], [-0.12, 0.36, 0.17]], feet: [[0.060, 0.070, 0.03, 0], [-0.060, 0.070, -0.03, 0]] }, peek);
      p = between(p, stand({ hands: [[0.27, 0.68, 0.18], [-0.27, 0.68, 0.18]], nod: 0.05, look: 0.4 * sin(T * 9), lean: -0.06 }), shrug);
      p = between(p, stand({ hands: [[0.06, 1.13, -0.01], [-0.06, 1.13, -0.01]], lean: -0.14, nod: -0.25, side: 0.14 * sin((q - 4.3) * 8) }), up);
      p = between(p, stand({ hips: [0, -0.035 * (1 - bounce), 0], hands: [[0.20, 0.50 + 0.035 * sin(T * 21), 0.10], [-0.20, 0.50 - 0.035 * sin(T * 21), 0.10]], look: 0.25 * sin(T * 5), feet: [[0.065, 0.070 + 0.02 * bounce, 0, 0.35 * bounce], [-0.065, 0.070 + 0.02 * bounce, 0, 0.35 * bounce]] }), loose);
      p = between(p, ready(), set);
      const at = run(there); at.y += 0.030 * H * bounce;
      return [p, at, [0, way * go + 0.10 * (1 - go) + about_ * PI * 0.98, 0]];
    };
    leap(him, b, { i: 0, from: [-0.05, -0.50], edge: 0.0, water: [0.12, 0.34], wait: ready, before });
    // HIS FRIENDS. One of them has an opinion about everything; the other one is filming in his head
    const clap = (i) => { const c = abs(sin((b * 4 + i * 0.5) * PI)); return stand({ hips: [0.014 * sin(b * 2 * PI + i), -0.02, 0], look: i ? 0.35 : -0.35, nod: 0.05, hands: [[0.030 + 0.085 * c, 0.74, 0.21], [-0.030 - 0.085 * c, 0.74, 0.21]] }); };
    const talk = (i) => { const s = sin(T * 3.1 + i * 2); const r = sin(T * 1.7 + i); return stand({ hips: [0.016 * sin(T * 0.9 + i), -0.014, 0], look: (i ? 0.7 : -0.7) + 0.15 * s, nod: 0.06 * sin(T * 4 + i), hands: i ? [[0.155, 0.56, 0.13], [-0.20 - 0.05 * r, 0.68 + 0.10 * s, 0.20]] : [[0.20 + 0.05 * r, 0.70 + 0.10 * s, 0.20], [-0.12, 0.55, 0.10]] }); };
    const point_ = (i) => stand({ look: i ? 0.25 : -0.25, nod: 0.30, lean: 0.16, hands: i ? [[0.13, 0.56, 0.10], [-0.10, 0.52, 0.33]] : [[0.10, 0.50, 0.34], [-0.13, 0.56, 0.10]] });
    const laugh = (i) => { const h = abs(sin(T * 9 + i)); return stand({ hips: [0, -0.03, -0.03], lean: 0.34 + 0.07 * h, nod: 0.14 - 0.15 * h, look: i ? 0.4 : -0.4, hands: [[0.085, 0.58, 0.13], [-0.085, 0.58, 0.13]] }); };
    const wave_ = (i) => { const y = abs(sin((b * 2 + i * 0.5) * PI)); let p = between(talk(i), point_(i), step(1.5 + i * 0.25, 1.9 + i * 0.25, b)); p = between(p, laugh(i), step(2.6 + i * 0.1, 2.9 + i * 0.1, b)); p = between(p, talk(i), step(3.7 - i * 0.2, 4.1 - i * 0.2, b)); p = between(p, clap(i), step(4.9 + i * 0.2, 5.2 + i * 0.2, b)); return between(p, cheer(y, sin(T * 5 + i)), step(6.8, 7.3, b)); };
    leap(friends[0], b - 2, { i: 1, from: [-0.17, -0.40], edge: -0.13, water: [-0.10, 0.24], wait: () => wave_(0) }); // well, if he can
    friends[1].pose({ at: V(0.125, g(0.125, -0.40), -0.40), h: H, turn: [0, -0.40, 0], ...wave_(1) });
    for (let i = 0; i < 46; i++) { const l = (i * 0.618) % 1; const u = (T * (0.30 + 0.2 * l) + l) % 1; const m = (i * 0.382) % 1; w.puff(0.33 + (m - 0.5) * 0.24 + 0.05 * (m - 0.5) * u, LEVEL + 0.05 + 0.17 * u, brink(0.33) + 0.17 + 0.10 * u * l, 0.045 + 0.075 * u, [0.94, 0.97, 1], 0.42 * (1 - u) * step(0, 0.15, u), 0, l); }
    for (let i = 0; i < 9; i++) { const a = PI * (0.12 + 0.76 * i / 8); void a; }
    if (splash > 0) for (let i = 0; i < 80; i++) { const l = (i * 0.618) % 1; const m = (i * 0.754) % 1; const t = splash * 1.84 * (0.75 + 0.3 * l); const a = i * 2.4; const v = 0.03 + 0.12 * m; const y = LEVEL + 0.04 + (0.22 + 0.32 * l * (1 - m * 0.6)) * t - 0.62 * t * t; if (y < 0.045) continue; w.puff(0.12 + v * cos(a) * t, y, 0.34 + v * sin(a) * t, i % 3 ? 0.0048 : 0.022, [0.95, 0.99, 1], i % 3 ? 0.95 : 0.55 * max(0, 1 - t), i % 3 ? 2 : 0, l); }
  };
  return w;
}

// ------------------------------------------------------------------ boards
export const boardShape = (l, wide, thick, colour, kind = 1, gloss = 0.7) => { // seen from above it carries the sign. Nose along +z
  const top = (y, flip) => sheet((u, v) => { const [a, z] = [u * 2 - 1, v * 2 - 1]; const half = wide * 0.5 * sqrt(max(0, 1 - abs(z) ** 2.6)) * (1 - 0.12 * z); return [a * half * flip, y + 0.10 * l * 0.5 * max(0, abs(z) - 0.55) ** 1.6, z * l * 0.5]; }, 8, 22, colour, gloss, kind ? { kind, wide: 1, tall: 1 } : null);
  const deck = top(thick / 2, 1);
  if (kind) { const m = deck.attributes.aMark; const p = deck.attributes.position; for (let i = 0; i < m.count; i++) m.setXYZ(i, (p.getZ(i) / l) * 5.6, (-p.getX(i) / l) * 5.6, kind); }
  return join([deck, top(-thick / 2, -1), box(wide * 0.06, thick * 2.6, l * 0.07, [0, -thick * 1.6, -l * 0.38], [0.05, 0.05, 0.06])]);
};
// ------------------------------------------------------------------ the mountain
export const DOWN = [0.50, 0.866];
export const SCROLL_VERT = /* glsl */ `
${HEAD}
uniform vec4 uHill; uniform float uGone11, uLump; varying vec3 vW, vN; varying vec2 vQ;   // how high, how steep; how far it has come
float land11(vec2 p) { vec2 d = vec2(${DOWN[0]}, ${DOWN[1]}); vec2 q = vec2(dot(p, d) + uGone11, dot(p, vec2(d.y, -d.x))); float h = uHill.x + uHill.y * (.5 - .5 * dot(p, d) / .975) + uLump * (f11(q * uHill.z) - .5) * smoothstep(.10, .40, abs(q.y) + uHill.w); return h * dome11(length(p)); }
void main() { vec2 p = position.xz; vec2 d = vec2(${DOWN[0]}, ${DOWN[1]}); vQ = vec2(dot(p, d) + uGone11, dot(p, vec2(d.y, -d.x))); const float e = .008; float h = land11(p); vN = normalize(vec3(land11(p - vec2(e, 0.)) - land11(p + vec2(e, 0.)), 2. * e, land11(p - vec2(0., e)) - land11(p + vec2(0., e)))); vW = vec3(p.x, ${LEVEL.toFixed(4)} + h, p.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const SNOW_FRAG = /* glsl */ `
${TEXT}
${HEAD}
${LIT}
uniform float uGone11; uniform vec2 uAirN; varying vec3 vW, vN; varying vec2 vQ;
void main() {
  if (hidden(vW)) discard; vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float g = f11(vQ * 42.), path = .150 * sin(vQ.x * 2.4), behind = smoothstep(.03, -.02, vQ.x - uGone11 - .02) * step(uAirN.x, 0.) + step(.5, uAirN.x) * smoothstep(.03, -.02, vQ.x - uAirN.y);
  float w = abs(vQ.y - path) - .010, track = smoothstep(.014, .0, w) * behind; n = normalize(n + vec3((g - .5) * .22, 0., (g - .5) * .2) + vec3(sign(vQ.y - path) * track * .8, 0., 0.)); vec2 q = vec2(vQ.x, vQ.y) / vec2(.0165, .0280); vec2 t = text(q + 700., dFdx(q), dFdy(q), 1003., .18);
  vec3 c = mix(vec3(.80, .86, .96), vec3(.56, .68, .88), track * .8); vec3 all = shine_(c, vW, n, v, .10) * (.70 + .52 * t.x); all += uSunC * step(.985, h11(floor(vQ * 240.))) * pow(max(dot(reflect(-v, normalize(n + vec3(h11(floor(vQ * 240.) + 3.) - .5, 0., h11(floor(vQ * 240.) + 7.) - .5))), uSunN), 0.), 6.) * 1.5;
  gl_FragColor = vec4(film(edge11(all, vW)) * uDip, uShow11 * smoothstep(.982, .945, length(vW.xz)));
}`;
export function snow(kit) {
  const w = new World(kit);
  const roll = dice(51);
  const g = new THREE.RingGeometry(0.0001, 0.985, 168, 74).rotateX(-PI / 2);
  const own = { uHill: { value: new THREE.Vector4(0.05, 0.50, 2.6, 0) }, uGone11: { value: 0 }, uLump: { value: 0.09 }, uAirN: { value: new THREE.Vector2(0, 0) } };
  w.put(new THREE.Mesh(g, w.shader(SCROLL_VERT, SNOW_FRAG, own)), 2);
  const V_ = 1.30; // how far in a bar
  const [dx, dz] = DOWN;
  const hill = (x, z) => LEVEL + (0.05 + 0.50 * (0.5 - (0.5 * (x * dx + z * dz)) / 0.975)) * dome(hypot(x, z));
  const spot = (along, across) => [along * dx + across * dz, along * dz - across * dx];
  const LONG = 2.6;
  const list = Array.from({ length: 84 }, () => { const e = roll() < 0.5 ? -1 : 1; return { a: roll() * LONG, l: e * (0.36 + 0.58 * roll()), s: 0.15 + 0.16 * roll(), t: roll() * TAU }; });
  const pines = w.many(PINE(), list.map(({ s, t }) => [0, -5, 0, s, t, mix3([0.10, 0.20, 0.13], [0.20, 0.30, 0.20], roll())]), {});
  const caps = w.many(join([0.30, 0.56, 0.80].map((y, i) => paint(new THREE.ConeGeometry([0.30, 0.235, 0.155][i], [0.26, 0.22, 0.24][i], 9).translate(0, y + 0.10, 0), [1, 1, 1], 0.05))), list.map(({ s, t }) => [0, -5, 0, s, t + 0.3, [0.90, 0.94, 1.0]]), {});
  // the gate, with the sign over it, and the kicker
  const gate = w.solid(join([rod([-0.30, -0.03, 0], [-0.30, 0.44, 0], 0.009, 0.007, [0.90, 0.20, 0.08]), rod([0.30, -0.03, 0], [0.30, 0.44, 0], 0.009, 0.007, [0.90, 0.20, 0.08]), sheet((u, v) => [(u - 0.5) * 0.60, 0.27 + 0.15 * v - 0.012 * sin(PI * u), 0.010 * sin(PI * 3 * u)], 18, 5, [0.97, 0.97, 0.97], 2.0, { kind: 1, wide: 4.6, tall: 1.15 })]));
  const kick = w.solid(join([sheet((u, v) => [(u - 0.5) * 0.17, 0.085 * v ** 2.0, (v - 1) * 0.26], 4, 14, [0.80, 0.88, 1.0], 0.1), sheet((u, v) => [(u - 0.5) * 0.17, 0.085 * (1 - v), 0.0], 4, 4, [0.62, 0.74, 0.94], 0.1), ...[-1, 1].map((e) => sheet((u, v) => [e * 0.085, 0.085 * (u ** 2.0) * v, (u - 1) * 0.26], 12, 3, [0.62, 0.74, 0.94], 0.1)), ...[-1, 1].map((e) => rod([e * 0.092, 0, 0], [e * 0.092, 0.20, 0], 0.003, 0.003, [1, 0.45, 0.05]))]));
  const board = w.solid(boardShape(0.270, 0.070, 0.007, [0.98, 0.72, 0.08], 1, 1.2), { order: 4, cell: 0.7 });
  w.fast.push(board);
  const him = w.hero('snow');
  w.smoke(150);
  w.weather({ sun: [-0.60, 0.48, 0.42], sunc: [1.22, 0.98, 0.74], sky: [0.23, 0.34, 0.58], far: [0.40, 0.45, 0.60], fog: [0.55, 0.66, 0.86, 0.08] });
  const mat = new THREE.Matrix4(); const quat = new THREE.Quaternion(); const eul = new THREE.Euler();
  w.tick = (b, T) => {
    const gone = (own.uGone11.value = b * V_ + 0.4);
    list.forEach(({ a, l, s, t }, i) => { const along = ((((a - gone) % LONG) + LONG) % LONG) - 1.3; const [x, z] = spot(along, l); const r = hypot(x, z); const k = r > 0.93 ? 0.0001 : s * step(0.93, 0.70, r) ; mat.compose(V(x, hill(x, z) - 0.02 * s, z), quat.setFromEuler(eul.set(0, t, 0)), V(k, k * 1.2, k)); pines.setMatrixAt(i, mat); caps.setMatrixAt(i, mat); });
    pines.instanceMatrix.needsUpdate = caps.instanceMatrix.needsUpdate = true;
    const face = Math.atan2(dx, dz);
    const stand_ = (m, along, across, y = 0) => { const [x, z] = spot(along, across); const r = hypot(x, z); m.visible = r < 0.95; m.position.set(x, hill(x, z) + y, z); m.rotation.set(0, face, 0); m.scale.setScalar(max(0.001, step(0.95, 0.72, r))); };
    const path = (q) => 0.150 * sin(q * 2.4);
    stand_(gate, 1.0 * V_ + 0.4 - gone, path(1.0 * V_ + 0.4));
    const J = 2.0; // the jump: a whole bar in the air
    const lipAt = J * V_ + 0.4;
    stand_(kick, lipAt - gone + 0.005, path(lipAt), 0.0);
    const u = b - J;
    const air = u > 0 && u < 1;
    own.uAirN.value.set(air ? 1 : 0, lipAt);
    const along = 0.0; const across = path(gone);
    const [x, z] = spot(along, across);
    const slope = 2.4 * 0.150 * cos(gone * 2.4);        // which way he is carving
    const ramp = u > -0.2 && u <= 0 ? 0.085 * ((u + 0.2) / 0.2) ** 2 : 0;
    const lift = air ? 0.085 * (1 - u) + 1.05 * u * (1 - u) : ramp;
    const head = face - Math.atan(slope) * -1 * 0 + Math.atan(slope) * 1.0;
    const spinA = air ? TAU * step(0.06, 0.94, u) : 0;
    const off = step(-0.16, 0.10, u) * (1 - step(0.90, 1.12, u));   // how much of him has left the ground
    const lean = lerp(-0.42 * Math.sign(-sin(gone * 2.4)) * abs(sin(gone * 2.4)) ** 0.7, 0.25 * sin(min(1, max(0, u)) * PI), off);
    const pitch = u < 0 ? lerp(0.29, -0.32, step(-0.34, -0.04, u)) : lerp(-0.32, 0.29, step(0.05, 0.98, u));
    const at = V(x, hill(x, z) + lift + 0.010, z);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, head + spinA, lean, 'YXZ'));
    board.position.copy(at); board.quaternion.copy(q);
    // he stands across it
    const tuck = air ? sin(u * PI) ** 0.6 : 0;
    const a = lerp(0.55, 0.30, tuck);
    const e = new THREE.Euler().setFromQuaternion(q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -PI / 2 + a)), 'YXZ');
    const on = (l, y, o) => [l * cos(a) - o * sin(a), y, l * sin(a) + o * cos(a)];
    const edge_ = abs(sin(gone * 2.4));
    const land_ = u >= 1 ? Math.exp(-(u - 1) * 5) : 0;      // and his knees take it
    const free = onBoard({ a, low: 0.075 + 0.060 * edge_ + 0.09 * land_ + (u > -0.3 && u <= 0 ? 0.08 * (1 + u / 0.3) : 0), gap: 0.140, sole: 0.072, arms: [on(0.36, 0.52 + 0.05 * sin(T * 3), 0.12), on(-0.34, 0.56 - 0.04 * sin(T * 3), 0.0)] });
    const grab = { ...onBoard({ a, low: 0.225, gap: 0.140, sole: 0.072, reach: 0.12, look: 0.5, arms: [on(0.30, 0.86, -0.12), on(-0.02, 0.095, 0.100)] }), elbows: [[0.6, 0.2, -0.6], [-0.7, 0.1, 0.4]] }; // back hand on the edge, front hand in the sky
    him.pose({ at: at.clone().add(V(0, 0.004, 0)), h: 0.36, turn: [e.x, e.y, e.z], ...between(free, grab, tuck) });
    const dig = air ? 0 : 0.4 + abs(sin(gone * 2.4));
    for (let i = 0; i < 80; i++) { const l = (i * 0.618) % 1; const m = (i * 0.754) % 1; const t = (T * (1.0 + 0.5 * l) + m) % 1; const out = Math.sign(sin(gone * 2.4)) * (0.04 + 0.14 * t) * (0.5 + l); const [px, pz] = spot(along - 0.06 - 0.34 * t, across + out); w.puff(px, hill(px, pz) + 0.012 + 0.22 * t * (1 - t) * (0.4 + l), pz, 0.016 + 0.045 * t, [0.95, 0.98, 1], 0.70 * dig * (1 - t) * step(0, 0.1, t), i % 4 ? 0 : 2, l); }
    if (u > 1 && u < 1.8) for (let i = 0; i < 26; i++) { const l = (i * 0.618) % 1; const t = (u - 1) / 0.8; const a = i * 2.4; w.puff(x + 0.20 * t * cos(a) * l - 0.25 * t * dx, hill(x, z) + 0.02 + 0.16 * t * (1 - t) * l, z + 0.20 * t * sin(a) * l - 0.25 * t * dz, 0.05 + 0.05 * t, [1, 1, 1], 0.6 * (1 - t), 0, l); }
    for (let i = 0; i < 40; i++) { const l = (i * 0.618) % 1; const m = (i * 0.754) % 1; const y = (m - T * 0.09 * (0.6 + l)) - floor(m - T * 0.09 * (0.6 + l)); const a = i * 2.4; const r = 0.85 * sqrt(l); w.puff(r * cos(a) - 0.05 * sin(T + i), 0.10 + 0.75 * y, r * sin(a), 0.0032, [1, 1, 1], 0.75 * step(0, 0.1, y) * step(1, 0.85, y), 2); }
  };
  return w;
}
