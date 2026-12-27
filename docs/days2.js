// The second half of the list: the canyon, the night sea, the deep, the plane, the long way down, the parachutes.
import * as THREE from 'three';
import { V, World, LEVEL, BUSH, ball, box, dice, dome, join, lathe, lerp, move, noise, paint, pipe, rod, rough, sheet, step } from './kit.js';
import { CORNERS, DOWN, PAINTED, SCROLL_VERT, between, emblem, sit, stand } from './days.js';
import { TEXT } from './glyphs.js';
import { dolphin, swim } from './dolphin.js';
import { clouds } from './clouds.js';
import { rays } from './optics.js';
import { HEAD, LIT } from './kit.js';

const TAU = Math.PI * 2;
const { sin, cos, abs, max, min, PI, floor, hypot, sqrt } = Math;
const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const mixv = mix3;

// ------------------------------------------------------------------ the gap
function bike(colour) { // nose along +x, wheels on the ground
  const [R, X] = [0.043, 0.078];
  const wheel = (x) => [paint(move(new THREE.TorusGeometry(R, 0.0095, 8, 26), [x, R + 0.009, 0]), [0.045, 0.045, 0.05], 0.05), paint(move(new THREE.TorusGeometry(R * 0.80, 0.0022, 6, 24), [x, R + 0.009, 0]), [0.75, 0.75, 0.78], 0.6), ...[0, 1, 2, 3, 4].map((i) => rod([x - R * 0.8 * cos(i * PI / 5), R + 0.009 - R * 0.8 * sin(i * PI / 5), 0], [x + R * 0.8 * cos(i * PI / 5), R + 0.009 + R * 0.8 * sin(i * PI / 5), 0], 0.0009, 0.0009, [0.8, 0.8, 0.8], 0.4, 4))];
  const y = R + 0.009;
  return join([...wheel(-X), ...wheel(X), ...[-1, 1].flatMap((e) => [rod([X, y, e * 0.013], [X - 0.034, y + 0.090, e * 0.012], 0.0040, 0.0046, [0.85, 0.68, 0.20], 0.7), rod([-X, y, e * 0.012], [-0.012, y + 0.010, e * 0.011], 0.0046, 0.0055, [0.55, 0.56, 0.60], 0.5)]), box(0.044, 0.044, 0.026, [0.006, y + 0.010, 0], [0.16, 0.16, 0.18], 0.4), box(0.030, 0.030, 0.022, [0.010, y + 0.040, 0], [0.55, 0.56, 0.6], 0.5), rod([X - 0.034, y + 0.080, 0], [-0.016, y + 0.050, 0], 0.006, 0.006, colour, 1.2),
    ball(1, [0.014, y + 0.070, 0], colour, 1.2, [0.034, 0.017, 0.015]), move(box(0.098, 0.011, 0.021, [0, 0, 0], [0.07, 0.07, 0.08], 0.15), [-0.045, y + 0.078, 0], [0, 0, 0.10]), move(box(0.070, 0.004, 0.026, [0, 0, 0], colour, 1.2), [-0.092, y + 0.090, 0], [0, 0, -0.28]), move(box(0.066, 0.003, 0.024, [0, 0, 0], colour, 1.2), [X + 0.004, y + 0.066, 0], [0, 0, -0.20]), rod([X - 0.038, y + 0.098, -0.040], [X - 0.038, y + 0.098, 0.040], 0.0030, 0.0030, [0.2, 0.2, 0.22], 0.5), box(0.004, 0.034, 0.030, [X - 0.022, y + 0.088, 0], colour, 1.2), pipe([[0.018, y + 0.020, 0.018], [-0.010, y + 0.018, 0.022], [-0.050, y + 0.050, 0.020], [-0.092, y + 0.066, 0.018]], 0.0058, [0.7, 0.7, 0.72], 0.7, 16)]);
}
export function canyon(kit) {
  const w = new World(kit);
  const roll = dice(61);
  const left = (z) => -0.20 + 0.07 * (noise(z * 5, 2) - 0.5) - 0.10 * step(0.3, 0.9, abs(z)); const right = (z) => 0.23 + 0.08 * (noise(z * 5 + 8, 4) - 0.5) + 0.12 * step(0.3, 0.9, abs(z));
  const TOP = 0.46;
  const cap = (x, z) => max(step(0.02, -0.04, x - left(z) - 0.02 * noise(z * 17, 3)), step(-0.02, 0.04, x - right(z) + 0.02 * noise(z * 17, 9)));
  const road = (z) => step(0.10, 0.05, abs(z - 0.08));
  const high = (x, z) => { const c = cap(x, z); const l = 0.03 + 0.10 * rough(x * 7, z * 4) * step(0.05, 0.15, abs(x - 0.015 - 0.05 * sin(z * 5))); return lerp(l, TOP + (0.10 * (rough(x * 3, z * 3) - 0.4) + 0.20 * step(-0.30, -0.70, z) * noise(x * 4, z * 3)) * (1 - road(z)), c); };
  w.land(high, (x, z, y, up) => { const s = noise(1, y * 46 + noise(x * 4, z * 4) * 1.6); const rock = s < 0.32 ? [0.44, 0.145, 0.065] : s < 0.62 ? [0.66, 0.275, 0.12] : s < 0.84 ? [0.80, 0.44, 0.22] : [0.86, 0.62, 0.42]; return up < 0.72 ? rock : y < 0.10 ? [0.42, 0.24, 0.13] : mix3(mix3([0.66, 0.34, 0.16], [0.78, 0.46, 0.25], rough(x * 8, z * 8)), [0.86, 0.60, 0.40], 0.55 * road(z)); }, 90, 210, 1);
  const g = (x, z) => LEVEL + high(x, z) * dome(hypot(x, z));
  const river = w.sea({ amp: 0.002, top: 0.036, flow: [0, -0.10], deep: [0.03, 0.15, 0.15], shal: [0.10, 0.34, 0.30], foam: 0.5, only: [0.02, 0, 0.46, 1.98] });
  const things = [];
  for (let i = 0; i < 22;) { const [a, r] = [roll() * TAU, 0.35 + 0.55 * roll()]; const [x, z] = [r * cos(a), r * sin(a)]; if (cap(x, z) < 0.99 || abs(z - 0.08) < 0.12) continue; i++; const s = (0.05 + 0.05 * roll()) * (0.4 + 0.6 * dome(r)); const y = g(x, z) - 0.004; const c = [0.17, 0.30, 0.12]; things.push(rod([x, y, z], [x, y + s, z], s * 0.13, s * 0.12, c, 0.05, 8), ball(s * 0.12, [x, y + s, z], c, 0.05, 1, 8)); if (roll() < 0.7) { const e = roll() < 0.5 ? -1 : 1; things.push(pipe([[x, y + s * 0.45, z], [x + e * s * 0.30, y + s * 0.50, z], [x + e * s * 0.32, y + s * 0.82, z]], s * 0.075, c, 0.05, 10, 7)); } }
  for (let i = 0; i < 26; i++) { const a = roll() * TAU; const r = 0.3 + 0.6 * roll(); const [x, z] = [r * cos(a), r * sin(a)]; if (abs(z - 0.08) < 0.10) continue; things.push(ball(0.012 + 0.022 * roll(), [x, g(x, z), z], mix3([0.45, 0.17, 0.08], [0.76, 0.42, 0.22], roll()), 0.05, [1.2, 0.8, 1], 6)); }
  // two ramps, and the sign on the side of the first
  const [L, Z] = [left(0.08) - 0.035, 0.08]; const rl = 0.24; const rh = 0.115;
  const wood = [0.52, 0.33, 0.17];
  const curve = (u) => rh * u ** 2.1;
  things.push(sheet((u, v) => [L - rl * (1 - u), g(L - rl * (1 - u), Z) + 0.006 + curve(u), Z + (v - 0.5) * 0.105], 16, 3, wood, 0.12), sheet((u, v) => [L, g(L, Z) + rh * v, Z + (u - 0.5) * 0.105], 3, 3, [0.30, 0.18, 0.09]));
  things.push(sheet((u, v) => [L - rl * (1 - u), g(L, Z) + 0.002 + (curve(u) + 0.004) * v, Z + 0.0535], 20, 5, [0.42, 0.26, 0.13], 0.1));
  const R0 = right(0.08) + 0.03;
  things.push(sheet((u, v) => [R0 + 0.30 * u, g(R0 + 0.30 * u, Z) + 0.004 + 0.060 * (1 - u) ** 1.6, Z + (v - 0.5) * 0.115], 14, 3, wood, 0.12), sheet((u, v) => [R0 + 0.30 * u, g(R0 + 0.30 * u, Z) + 0.060 * (1 - u) ** 1.6 * v, Z + 0.058], 14, 3, [0.36, 0.22, 0.11]));
  for (const x of [-0.60, -0.22]) things.push(rod([x, g(x, -0.10), -0.10], [x, TOP + 0.335, -0.10], 0.006, 0.005, [0.20, 0.20, 0.22], 0.4));
  things.push(sheet((u, v) => [-0.60 + 0.38 * u, TOP + 0.165 + 0.165 * v - 0.010 * sin(PI * u), -0.10 + 0.010 * sin(PI * 2 * u)], 16, 6, [0.97, 0.95, 0.90], 0.12, { kind: 1, wide: 2.42, tall: 1.06 }));
  w.solid(join(things));
  const bikes = [[0.95, 0.35, 0.06], [0.12, 0.45, 0.85]].map((c) => w.solid(bike(c), { order: 4, cell: 0.6 }));
  w.fast.push(...bikes);
  w.corners = () => PAINTED.map(([x, y]) => { const [u, v] = [(x / 2.42 + 1) / 2, (y / 1.06 + 1) / 2]; return V(-0.60 + 0.38 * u, TOP + 0.165 + 0.165 * v, -0.098); });
  rays(w, { y1: 0.95, colour: [1, 0.66, 0.36], much: 0.62, fall: 0.5 });
  const dust = [0, 1].map(() => clouds(w, { y0: 0.36, y1: 0.68, cover: 0.78, thick: 150, size: 2.4, flat: 0.01, wisps: 0.45, steps: 26, order: 6.8, from: [0, 0, 0, 0.03], to: [0.1, 0, 0, 0.1], tint: [1.35, 1.02, 0.76] }));
  const men = [w.hero('bike'), w.hero('bike', { shirt: [0.98, 0.72, 0.10], arms: [0.10, 0.10, 0.12], helmet: [0.95, 0.95, 0.95] })];
  w.smoke(110);
  w.weather({ sun: [-0.55, 0.46, 0.52], sunc: [1.62, 1.02, 0.60], sky: [0.28, 0.33, 0.50], far: [0.66, 0.42, 0.28], fog: [0.62, 0.36, 0.24, 0.12] });
  const deck = (x) => (x < L - rl ? g(x, Z) : x <= L ? g(x, Z) + 0.006 + curve((x - L + rl) / rl) : x < R0 ? -1 : x < R0 + 0.30 ? g(x, Z) + 0.004 + 0.060 * (1 - (x - R0) / 0.30) ** 1.6 : g(x, Z));
  const ride = (b, i) => { // b nought is the edge, one is the other side
    let x; let y; let tilt; let air = 0;
    if (b <= 0) { x = L + b * 0.80 - 0.0; y = deck(x); tilt = (deck(x + 0.02) - deck(x - 0.03)) / 0.05; tilt = Math.atan(min(1.1, max(-1, tilt))); if (x > L - 0.02) tilt = 0.75; }
    else if (b < 1) { // nothing holds them up here but the middle of the two of them, and that goes over in one clean curve
      const land = R0 + 0.07; const q = 0.128 * 1.5; const y0 = deck(L); const end = -0.20 + (i ? 0 : TAU);
      tilt = 0.75 + (end - 0.75) * (i ? b : lerp(b, step(0, 1, b), 0.35)); air = 1;
      x = lerp(L - q * sin(0.75), land + q * sin(0.20), b) + q * sin(tilt);
      y = lerp(y0 + q * cos(0.75), deck(land) + q * cos(0.20), b) + 1.10 * b * (1 - b) - q * cos(tilt);
    }
    else { x = R0 + 0.07 + (b - 1) * 0.72; y = deck(x); tilt = Math.atan((deck(x + 0.03) - deck(x - 0.03)) / 0.06); }
    return { x, y, tilt, air };
  };
  w.tick = (b, T) => {
    bikes.forEach((m, i) => {
      const u = (b - 1.0 - i * 1.45) / 1.0;
      const { x, y, tilt, air } = ride(u, i);
      const on = abs(x) < 0.93 && u > -0.95;
      m.visible = men[i].mesh.visible = on;
      { // what the back wheel throws up hangs about for a while
        const d = dust[i]; const back = max(-0.92, x - 0.11); const tail = max(-0.93, back - 0.42 * min(1, max(0, u + 1.05) * 1.6)); const calm_ = u > 0 ? Math.exp(-u * 1.6) : 1;
        const [a, c] = u <= 0 ? [back, tail] : [L - 0.04, max(-0.93, L - 0.46)]; d.visible = u > -1.0 && calm_ > 0.12;
        d.own.uFrom.value.set(a, max(0, g(a, Z)) + 0.030, Z, 0.045 + 0.05 * (1 - calm_)); d.own.uTo.value.set(c, max(0, g(c, Z)) + 0.050 + 0.05 * (1 - calm_), Z, 0.125); d.own.uWind11.value.set(0.5 * T, -0.16 * T, 0.1 * T); d.own.uSlab.value.w = 150 * calm_;
      }
      if (!on) return;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(i && air ? 0.72 * sin(PI * min(1, max(0, u))) ** 1.4 : 0, i && air ? 0.42 * sin(PI * min(1, max(0, u))) : 0, tilt, 'YZX'));   // the second one lays it flat in the air, and brings it back
      m.position.set(x, y, Z); m.quaternion.copy(q); const s = 1.50 * step(0.94, 0.80, abs(x)); m.scale.setScalar(max(0.001, s));
      const e = new THREE.Euler().setFromQuaternion(q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), PI / 2)), 'YXZ');
      const h = 0.262 * s;
      const flat = air ? sin(min(1, max(0, u)) * PI) : 0;
      const seat = V(-0.050 - 0.02 * flat, 0.088 + 0.020 * flat, 0).multiplyScalar(s).applyQuaternion(q).add(m.position);
      const local = (px, py, pz) => [pz * s / h, (py - 0.088 - 0.020 * flat) * s / h + 0.50, (px + 0.050 + 0.02 * flat) * s / h]; // from the bike to his own measure
      men[i].pose({ at: seat.clone().add(V(0, -0.50 * h, 0).applyQuaternion(q)), h: max(0.001, h), turn: [e.x, e.y, e.z], lean: 0.62 - 0.15 * flat, nod: -0.42, hands: [local(0.040, 0.150, 0.036), local(0.040, 0.150, -0.036)], feet: [local(-0.010, 0.036, 0.036).concat(0.10), local(-0.010, 0.036, -0.036).concat(0.10)], knees: [[0.62, 0.2, 1], [-0.62, 0.2, 1]], elbows: [[1, -0.1, -0.6], [-1, -0.1, -0.6]] });
      if (!air) for (let j = 0; j < 40; j++) { const l = (j * 0.618) % 1; const t = (T * (0.9 + 0.5 * l) + l) % 1; const px = x - 0.09 - 0.30 * t; if (px < L + 0.02 && x > R0 || abs(px) > 0.93) continue; w.puff(px, max(0, g(px, Z)) + 0.012 + 0.10 * t * l, Z + (l - 0.5) * 0.10 * t, 0.018 + 0.055 * t, [0.86, 0.58, 0.36], 0.42 * (1 - t) * step(0, 0.1, t), 0, l); }
    });
  };
  return w;
}

// ------------------------------------------------------------------ far beyond the shores
export function sail(kit) {
  const w = new World(kit);
  const roll = dice(71);
  const sea = w.sea({ amp: 0.0095, top: 0.048, flow: [0.075, 0.018], deep: [0.004, 0.022, 0.060], shal: [0.015, 0.115, 0.19], foam: 0.22, starry: 1 });
  // the lighthouse. Somebody left it on
  const rock = []; for (let i = 0; i < 9; i++) rock.push(ball(0.05 + 0.045 * roll(), [-0.60 + 0.13 * (roll() - 0.5), 0.040, -0.50 + 0.11 * (roll() - 0.5)], [0.17, 0.16, 0.17], 0.3, [1.3, 0.8, 1], 7));
  const [LX, LZ, LY] = [-0.60, -0.50, 0.09];
  rock.push(...[0, 1, 2, 3, 4].map((i) => lathe([[0.040 - i * 0.0036, i * 0.050], [0.0364 - i * 0.0036, (i + 1) * 0.050]], 20, i % 2 ? [0.80, 0.12, 0.08] : [0.90, 0.88, 0.84], 0.15, [LX, LY, LZ])), lathe([[0.034, 0], [0.034, 0.006], [0.020, 0.006], [0.020, 0.034]], 18, [0.12, 0.12, 0.14], 0.3, [LX, LY + 0.25, LZ]), ball(0.0135, [LX, LY + 0.272, LZ], [1, 0.86, 0.55], 2.6), lathe([[0.026, 0], [0.004, 0.026], [0.0001, 0.034]], 16, [0.75, 0.10, 0.07], 0.3, [LX, LY + 0.288, LZ]));
  w.solid(join(rock));
  const beam = w.solid(join([-1, 1].map((e) => paint(move(new THREE.ConeGeometry(0.085, 0.85, 26, 14, true).translate(0, -0.425, 0), [0, 0, 0], [0, 0, e * PI / 2]), (x) => { const k = max(0, 1 - abs(x) / 0.85) ** 1.6 * 0.42; return [k, k * 0.86, k * 0.58, 2]; }))), { order: 7, casts: false, blend: { blending: THREE.AdditiveBlending, depthWrite: false } });
  beam.position.set(LX, LY + 0.272, LZ);
  // the boat: bow along +x
  const hull = (() => { const wood = [0.36, 0.17, 0.07]; const half = (t) => 0.056 * (1 - max(0, (t - 0.45) / 0.55) ** 2.0) * (0.80 + 0.20 * step(0, 0.25, t)); const top = (t) => 0.050 + 0.030 * step(0.5, 1, t) + 0.006 * step(0.2, 0, t); return [sheet((u, v) => { const t = u; const a = (v * 2 - 1) * PI / 2; return [-0.20 + 0.42 * t + 0.03 * cos(a) * t * 0, top(t) - (top(t) + 0.022 * (1 - 0.6 * step(0.6, 1, t))) * cos(a) ** 0.8, half(t) * sin(a)]; }, 28, 18, [0.93, 0.92, 0.88], 1.2), sheet((u, v) => [-0.20 + 0.415 * u, top(u) - 0.006, half(u) * 0.97 * (v * 2 - 1)], 28, 4, wood, 0.2), sheet((u, v) => [-0.198, top(0) * v - 0.01, half(0) * (u * 2 - 1)], 6, 3, [0.90, 0.88, 0.84], 0.4), ...[-1, 1].map((e) => pipe(Array.from({ length: 10 }, (_, i) => [-0.20 + 0.417 * (i / 9), top(i / 9) + 0.001, e * half(i / 9)]), 0.0026, [0.42, 0.20, 0.08], 0.4)), box(0.090, 0.026, 0.058, [0.045, 0.062, 0], [0.90, 0.88, 0.84], 0.3), box(0.060, 0.010, 0.060, [0.045, 0.066, 0], [0.05, 0.08, 0.12], 0.9), box(0.085, 0.004, 0.066, [-0.105, 0.030, 0], [0.30, 0.17, 0.08])]; })();
  const mast = 0.52;
  const cloth = [0.96, 0.94, 0.88];
  const main = sheet((u, v) => { const k = 1 - v; const wide = 0.225 * k + 0.006; return [0.030 - wide * u, 0.105 + (mast - 0.125) * v, -0.055 * sin(PI * u) * sin(PI * (0.12 + 0.82 * v)) - 0.060 * u]; }, 16, 26, cloth, 0.12, { kind: 1, wide: 1, tall: 1 });
  { const [m, p] = [main.attributes.aMark, main.attributes.position]; for (let i = 0; i < m.count; i++) m.setXYZ(i, -(p.getX(i) + 0.043) / 0.0335, (p.getY(i) - 0.250) / 0.0335, 1); }
  { const m = main.attributes.aMark; for (let i = 0; i < m.count; i++) m.setX(i, -m.getX(i)); }
  const jib = sheet((u, v) => { const k = 1 - v; return [lerp(0.205, 0.040, v) - 0.155 * k * u, 0.085 + (mast - 0.16) * v + 0.02 * u * k, -0.045 * sin(PI * u) * sin(PI * v) - 0.040 * u * k]; }, 12, 22, [0.95, 0.44, 0.12], 0.12);
  const boat = new THREE.Group(); w.group.add(boat);
  w.solid(join([...hull, rod([0.032, 0.03, 0], [0.032, mast, 0], 0.0050, 0.0032, [0.62, 0.46, 0.26], 0.4), rod([0.030, 0.100, 0], [-0.205, 0.100, -0.060], 0.0040, 0.0034, [0.62, 0.46, 0.26], 0.4), rod([0.205, 0.080, 0], [0.034, mast - 0.03, 0], 0.0010, 0.0010, [0.8, 0.8, 0.8]), rod([-0.195, 0.055, 0], [0.032, mast, 0], 0.0008, 0.0008, [0.8, 0.8, 0.8]), main, jib, ball(0.0065, [0.032, mast + 0.004, 0], [1, 0.95, 0.8], 2.4)]), { to: boat, order: 4 });
  const him = w.hero('sail'); const mate = w.hero('sail', { shirt: [0.92, 0.36, 0.10], arms: [0.92, 0.36, 0.10] });
  const pond = w.simulate({ drift: [0.0006, 0.00015], calm: 0.988 });
  w.corners = () => PAINTED.map(([x, y]) => { const [px, py] = [x * 0.0335 - 0.043, y * 0.0335 + 0.250]; const v = (py - 0.105) / (mast - 0.125); const u = min(1, max(0, (0.030 - px) / (0.225 * (1 - v) + 0.006))); return V(px, py, -0.055 * sin(PI * u) * sin(PI * (0.12 + 0.82 * v)) - 0.060 * u + 0.004).applyMatrix4(boat.matrixWorld); });
  const pals = [0, 1, 2].map(() => w.solid(dolphin(), { order: 4, cell: 0.6 }));
  w.smoke(320);
  const stars = Array.from({ length: 170 }, () => { const [a, y] = [roll() * TAU, 0.24 + 0.72 * roll()]; const r = 0.92 * sqrt(max(0, 1 - y * y * 0.86)) * sqrt(roll()); return [r * cos(a), y, r * sin(a), roll()]; });
  w.weather({ sun: [-0.45, 0.70, 0.55], sunc: [0.86, 1.06, 1.50], sky: [0.110, 0.155, 0.300], far: [0.140, 0.180, 0.330], fog: [0.01, 0.04, 0.10, 0.16] });
  w.tick = (b, T) => {
    const [x, z] = [0.03 + 0.02 * sin(T * 0.3), 0.10];
    const head = -0.42 + 0.20 * sin(T * 0.23);
    boat.position.set(x, LEVEL + 0.046 + 0.010 * sin(T * 1.5), z); boat.rotation.set(0.15 + 0.05 * sin(T * 1.1), -head, 0.045 * sin(T * 1.5 + 0.8), 'YXZ'); boat.scale.setScalar(1.52);
    w.own.uFire.value.set(x - 0.10 * cos(head), LEVEL + 0.24, z - 0.10 * sin(head) + 0.10, 0.10); boat.updateMatrixWorld(true);
    sea.own.uWake.value.set(x - 0.14 * cos(head), z - 0.14 * sin(head), -head, 1.1);
    const q = new THREE.Quaternion().setFromRotationMatrix(boat.matrixWorld);
    const on = (px, py, pz) => V(px, py, pz).applyMatrix4(boat.matrixWorld);
    const face = (h, p, turn, hh, more) => { const e = new THREE.Euler().setFromQuaternion(q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn)), 'YXZ'); h.pose({ at: on(...p), h: hh, turn: [e.x, e.y, e.z], ...more }); };
    face(him, [-0.135, 0.030, 0.0], PI / 2 + 0.05, 0.31, stand({ hands: [[0.10, 0.60, 0.26], [-0.10, 0.60, 0.26]], look: 0.5 * sin(T * 0.4), nod: -0.10, feet: [[0.075, 0.07, -0.02, 0], [-0.075, 0.07, -0.02, 0]] }));
    face(mate, [0.115, 0.062, -0.01], PI / 2 - 0.2, 0.30, sit({ hips: [0, -0.36, -0.03], feet: [[0.075, 0.12, 0.30, 0], [-0.075, 0.12, 0.30, 0]], hands: [[0.10, 0.30, 0.26], mixv(mixv([-0.24, 0.28, -0.12], [-0.30, 0.62, 0.22], step(2.7, 3.1, b) * (1 - step(6.1, 6.5, b))), [-0.18, 0.92, 0.30], step(2.95, 3.4, b) * (1 - step(5.8, 6.25, b)))], nod: -0.35, look: 0.2 * sin(T * 0.5) }));
    beam.rotation.set(0, T * 0.75, 0);
    w.puff(LX, LY + 0.272, LZ, 0.16 + 0.05 * sin(T * 0.75 * 2), [1, 0.82, 0.48], 0.9, 1);
    for (const [sx, sy, sz, l] of stars) w.puff(sx, sy, sz, 0.004 + 0.006 * l * l, [0.86, 0.93, 1], 0.55 + 0.45 * sin(T * (1 + 2 * l) + l * 50), 1);
    for (let i = 0; i < 46; i++) { const l = (i * 0.618) % 1; const m = (i * 0.754) % 1; const t = (T * 0.40 * (0.6 + l) + m) % 1; const s = i % 2 ? 1 : -1; const d = 0.02 + 0.52 * t; const px = x - (0.16 + d) * cos(head) + s * (0.012 + 0.13 * d) * sin(head) * -1; const pz = z - (0.16 + d) * sin(head) + s * (0.012 + 0.13 * d) * cos(head); w.puff(px, LEVEL + 0.054 * dome(hypot(px, pz)), pz, 0.010 + 0.016 * l, [0.18, 0.92, 1], 0.55 * (1 - t), 1); } // it glows where you have been
    for (const [d, r, p] of [[0.27, 0.030, 0.0022], [0.10, 0.045, -0.0012], [-0.24, 0.040, 0.0014]]) pond.drop(x + d * cos(head), z + d * sin(head), r, p * (1 + 0.5 * sin(T * 6)));
    // out of one wave and into another, bent like the way they are going
    pals.forEach((m, i) => {
      const t = ((b * 0.60 + [0, 0.36, 0.70][i]) % 1 + 1) % 1; const u = t / 0.60; m.visible = u < 1; if (u >= 1) return;
      const [far, high] = [0.70, [0.270, 0.235, 0.250][i]]; const size = [0.370, 0.330, 0.345][i];
      const [cx, cz] = [x + [0.24, -0.06, 0.14][i], z + [0.39, 0.50, 0.66][i]]; const d = (u - 0.5) * far; const top = LEVEL + 0.048;
      const [px, pz] = [cx + d * cos(head), cz + d * sin(head)]; const y = top - 0.070 + (high + 0.070) * 4 * u * (1 - u);
      const pitch = Math.atan2((high + 0.070) * 4 * (1 - 2 * u), far);
      swim(m.geometry, 1.25 * sin(PI * u) ** 0.7, 0.55 * sin(T * 7 + i) * (1 - sin(PI * u)) - 0.25 * sin(PI * u));
      m.position.set(px, y, pz); m.rotation.set(0.16 * sin(T * 1.3 + i * 2), -head, pitch, 'YZX'); m.scale.setScalar(size);
      for (const e of [0.085, 0.915]) { const s = (u - e) * 2.9; const late = s > 0 ? Math.exp(-s * 3.2) : Math.exp(s * 26); if (late > 0.03) for (let j = 0; j < 9; j++) { const l = (j * 0.618) % 1; const a = j * 2.4; const q = max(0, s) * (0.6 + 0.5 * l); const r = 0.020 + 0.075 * q; w.puff(cx + (e - 0.5) * far * cos(head) + r * cos(a), top + 0.13 * q * (1 - q * 1.6) * (0.5 + l) + 0.006, cz + (e - 0.5) * far * sin(head) + r * sin(a), j % 3 ? 0.0055 : 0.020 + 0.03 * q, [0.80, 0.94, 1], (j % 3 ? 0.9 : 0.42) * late, j % 3 ? 2 : 0, l); } }
      for (const [e, side] of [[0.085, -0.415], [0.915, 0.415]]) if (u > e - 0.01 && u < e + 0.035) pond.drop(cx + side * far * cos(head), cz + side * far * sin(head), 0.036, 0.012);
    });
  };
  return w;
}

// ------------------------------------------------------------------ the deep
export function deep(kit) {
  const w = new World(kit);
  const roll = dice(81);
  const high = (x, z) => 0.028 + 0.10 * rough(x * 3 + 2, z * 3) ** 1.6 + 0.26 * step(0.42, 0.92, hypot(x, z) + 0.35 * noise(x * 2.4 + 7, z * 2.4) - 0.22 * step(-0.1, 0.7, z)) * rough(x * 5, z * 5);
  w.land(high, (x, z, y) => { const n = rough(x * 7, z * 7); const r = step(0.085, 0.16, y); return mix3(mix3([0.40, 0.42, 0.36], [0.60, 0.58, 0.46], n), mix3([0.10, 0.15, 0.20], [0.30, 0.20, 0.30], n), r); });
  const g = (x, z) => LEVEL + high(x, z) * dome(hypot(x, z));
  const reef = []; const hue = [[1.0, 0.30, 0.22], [1.0, 0.55, 0.12], [0.95, 0.25, 0.55], [0.55, 0.25, 0.85], [0.98, 0.80, 0.20], [0.20, 0.75, 0.62]];
  for (let i = 0; i < 62;) { const [a, r] = [roll() * TAU, 0.24 + 0.64 * sqrt(roll())]; const [x, z] = [r * cos(a), r * sin(a)]; if (z > 0.25 && r > 0.55 && roll() < 0.5) continue; i++; const s = (0.05 + 0.075 * roll()) * (0.45 + 0.55 * dome(r)); const c = hue[floor(roll() * 6)]; const y = g(x, z) - 0.004; const kind = roll();
    if (kind < 0.42) for (let j = 0; j < 6; j++) { const [q, l] = [roll() * TAU, 0.6 + 0.5 * roll()]; const tip = [x + s * 0.55 * l * cos(q), y + s * (0.9 + 0.5 * roll()), z + s * 0.55 * l * sin(q)]; reef.push(rod([x, y, z], [lerp(x, tip[0], 0.55), lerp(y, tip[1], 0.5), lerp(z, tip[2], 0.55)], s * 0.10, s * 0.075, c, 0.12, 6), rod([lerp(x, tip[0], 0.55), lerp(y, tip[1], 0.5), lerp(z, tip[2], 0.55)], tip, s * 0.075, s * 0.045, mix3(c, [1, 1, 1], 0.25), 0.12, 6), ball(s * 0.055, tip, mix3(c, [1, 1, 1], 0.5), 0.1, 1, 6)); }
    else if (kind < 0.70) reef.push(ball(s * 0.55, [x, y + s * 0.15, z], c, 0.1, [1.1, 0.75, 1], 14));
    else reef.push(...[0, 1, 2].map((j) => move(sheet((u, v) => { const q = (u - 0.5) * 2.0; return [s * v * sin(q), s * 1.25 * v * cos(q * 0.9), 0.10 * s * sin(q * 6) * v]; }, 12, 5, mix3(c, [0.5, 0.2, 0.6], 0.25 * j), 0.1), [x, y, z], [0.12 * j, a + j * 1.1, 0], 0.8))); }
  w.solid(join(reef), { cell: 0.7 });
  const weed = []; for (let i = 0; i < 30; i++) { const a = roll() * TAU; const r = 0.55 + 0.32 * roll(); if (sin(a) > 0.45) continue; const [x, z] = [r * cos(a), r * sin(a)]; const l = (0.22 + 0.30 * roll()) * (0.4 + 0.6 * dome(r)); weed.push(sheet((u, v) => [x + (u - 0.5) * 0.020 * (1 - v * 0.8) + 0.02 * sin(v * 9 + i), g(x, z) + l * v, z + 0.02 * cos(v * 8 + i)], 1, 14, mix3([0.10, 0.30, 0.12], [0.34, 0.46, 0.12], roll()), 0.15)); }
  w.solid(join(weed), { sway: 0.22, cell: 0.7 });
  // the water itself, standing behind everything, and the light coming down through it
  const WATER = /* glsl */ `
${TEXT}
${HEAD}
${LIT}
varying vec3 vP, vN, vW, vWN, vMark; varying vec4 vInk;
void main() { if (hidden(vW)) discard; vec2 u = vMark.xy * .5 + .5; float up = u.y, side = smoothstep(0., .20, u.x) * smoothstep(1., .80, u.x), top = smoothstep(1., .72, up);
  vec2 p = gl_FragCoord.xy / vec2(8., 13.76); vec2 t = text(p, vec2(dFdx(p.x), 0.), vec2(0., dFdy(p.y)), 1003., .2); vec3 c = mix(vec3(.004, .045, .085), vec3(.020, .200, .270), pow(up, 1.4)); float s = (u.x - .5) * 5. + (up - 1.) * 1.1; float rays = f11(vec2(s * 3.2 + uClock11 * .05, uClock11 * .12)) * f11(vec2(s * 7. - uClock11 * .08, 3. + uClock11 * .1)); c += vec3(.10, .42, .46) * smoothstep(.20, .55, rays) * up * .75 * exp(-(u.x - .5) * (u.x - .5) * 7.);
  gl_FragColor = vec4(film(edge11(c * (.72 + .55 * t.x), vW)) * uDip, uShow11 * side * top * .90); }`;
  const back = w.solid(sheet((u, v) => { const a = PI * (1.06 + 0.88 * u); const k = 0.955 * sqrt(max(0, 1 - (v * 0.62) ** 2)); return [k * cos(a), 0.02 + 0.98 * v, k * sin(a)]; }, 48, 12, [0, 0, 0], 0, { kind: 0.2, wide: 1, tall: 1 }), { order: 2.5, casts: false });
  back.material.fragmentShader = WATER; back.material.depthWrite = false;
  rays(w, { y1: 1.0, colour: [0.30, 0.86, 0.92], much: 0.50, wet: true, fall: 0.75, steps: 20 }); // and everything that swims gets in its way
  w.corners = () => CORNERS.map(([x, y]) => V(x * 0.49, 0.665 + y * 0.49 * 0.86, -0.26 - y * 0.49 * 0.50));
  w.own.uWet.value = 1;
  const him = w.hero('dive'); const pal = w.hero('dive', { fins: [0.15, 0.75, 0.95], tank: [0.85, 0.20, 0.12] });
  // a manta. She is not in a hurry
  const ray = sheet((u, v) => [(u - 0.5), 0, v - 0.5], 26, 14, (x, y, z) => [0.055, 0.080, 0.125], 0.4);
  const rayAt = ray.attributes.position; const uv = ray.attributes.uv; const manta = w.solid(ray, { order: 4 });
  const manyFish = 300;
  const fish = join([ball(1, [0, 0, 0], [1, 1, 1], 1.42, [0.0135, 0.0066, 0.0030], 8), paint(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.010, 0, 0, -0.020, 0.0065, 0, -0.020, -0.0065, 0]), 3)).setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3)), [1, 1, 1], 1.42)]);
  const school = w.many(fish, Array.from({ length: manyFish }, () => [0, -5, 0, 1, 0, mix3([1.0, 0.78, 0.38], [1.0, 0.95, 0.74], roll())]), { order: 4 });
  const seats = []; // where each of them will be, when they are the sign
  const inside = (x, y) => max(min(-0.10 - x, y + 0.43, (x + 0.10 + 0.43 - y) * 0.7071), min(x - 0.10, 0.43 - y, (y - x + 0.10 + 0.43) * 0.7071)) > 0.022;
  while (seats.length < manyFish) { const p = [(roll() - 0.5) * 2.2, (roll() - 0.5) * 0.9]; if (inside(...p) && !seats.some((q) => hypot(q[0] - p[0], (q[1] - p[1]) * 1.5) < 0.034)) seats.push(p); else if (roll() < 0.0004) seats.push([(roll() - 0.5) * 0.3 - 0.4, -0.3]); }
  const ways = seats.map(() => [roll(), roll(), roll(), roll()]);
  const wash = Array.from({ length: 6 }, () => [roll() * TAU, 0.35 + 0.35 * roll(), 0.35 + 0.35 * roll(), roll()]);
  w.smoke(190);
  w.weather({ sun: [-0.25, 0.92, 0.30], sunc: [2.0, 1.9, 1.65], sky: [0.17, 0.36, 0.46], far: [0.12, 0.30, 0.42], fog: [0.006, 0.070, 0.120, 0.55] });
  const mat = new THREE.Matrix4(); const quat = new THREE.Quaternion(); const [one, X] = [V(1, 1, 1), V(1, 0, 0)];
  w.tick = (b, T) => {
    const say = step(3.4, 4.3, b); // and nobody lets go
    const ma = -T * 0.17 + 2.2; const mc = V(0.46 * cos(ma), 0.62 + 0.05 * sin(T * 0.4) - 0.20 * say, 0.40 * sin(ma) - 0.10 + 0.12 * say);
    // she does not move over for anybody. Everybody else goes round, the way water does
    const round = (p, room) => { const d = V((p.x - mc.x) / (0.30 + room), (p.y - mc.y) / (0.15 + room), (p.z - mc.z) / (0.30 + room)); const l = Math.max(0.02, d.length()); const k = Math.cbrt(l * l * l + 1) / l; return p.set(mc.x + (p.x - mc.x) * k, mc.y + (p.y - mc.y) * k, mc.z + (p.z - mc.z) * k); };
    const swim = (h, a, r, y, hh, i) => { const at = round(V(r * cos(a), y, r * 0.72 * sin(a) + 0.08), 0.05); at.y = max(at.y, 0.20); const d = V(-sin(a), 0.10 * cos(T * 0.6 + i), 0.72 * cos(a)).normalize(); const up = V(0, 1, 0).addScaledVector(V(cos(a), 0, sin(a)), -0.35).normalize(); const y_ = d; const z_ = V().crossVectors(V().crossVectors(up, d), d).normalize(); const x_ = V().crossVectors(y_, z_); const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x_, y_, z_), 'YXZ'); const k = sin(T * 3.1 + i * 2); at.addScaledVector(d, -0.52 * hh); h.pose({ at, h: hh, turn: [e.x, e.y, e.z], lean: 0.05, nod: -0.55, feet: [[0.060, 0.07, 0.115 * k - 0.02], [-0.060, 0.07, -0.115 * k - 0.02]], point: 1.15, hands: i ? [[0.24, 0.44, 0.10], [-0.24, 0.44, 0.10]] : [[0.13, 0.98 + 0.03 * k, 0.12], [-0.22, 0.42, 0.08]] }); return { mouth: at.clone().addScaledVector(d, 0.90 * hh).addScaledVector(z_, 0.09 * hh), at }; };
    const A = 0.9 + T * 0.24;
    const one_ = swim(him, A, 0.40, 0.42 + 0.05 * sin(T * 0.5), 0.46, 0);
    const two = swim(pal, A + 2.5, 0.50, 0.25 + 0.04 * sin(T * 0.4 + 1), 0.39, 1);
    // the ray
    const md = V(sin(ma), 0, -cos(ma) * 0.87).normalize();
    for (let i = 0; i < rayAt.count; i++) { const [u, v] = [uv.getX(i) * 2 - 1, uv.getY(i)]; const au = abs(u); const front = 0.17 * (1 - au ** 1.5) + 0.02; const rear = -0.15 * (1 - au) ** 0.8 - 0.01; const flap = 0.115 * sin(T * 1.7 - au * 1.5) * au ** 1.5; const thick = 0.020 * (1 - au) ** 1.4 * sin(PI * v); rayAt.setXYZ(i, u * 0.255, flap + thick, lerp(rear, front, v) - 0.10 * au ** 1.6 - (au < 0.05 && v < 0.08 ? 0.17 : 0)); }
    rayAt.needsUpdate = true; ray.computeVertexNormals(); ray.attributes.normal.needsUpdate = true;
    manta.position.copy(mc); manta.rotation.set(0.10 * sin(T * 0.5), Math.atan2(md.x, md.z), 0.22, 'YXZ');
    // the school: round and round, and then, for two bars, a word everybody knows
    seats.forEach(([sx, sy], i) => { const [l, m, n, o] = ways[i]; const a = T * (0.55 + 0.12 * l) + l * 2.4 + (n - 0.5) * 0.9; const r = 0.52 + 0.15 * (m - 0.5) + 0.04 * sin(T + n * 9); const p = [r * cos(a), 0.50 + 0.17 * (o - 0.5) + 0.05 * sin(a * 2 + T * 0.6), r * 0.74 * sin(a) - 0.02]; const k = step(0.35 * l, 0.35 * l + 0.65, say); const size = 0.49; const q = [sx * size + 0.004 * sin(T * 3 + i), 0.665 + sy * size * 0.86, -0.26 - sy * size * 0.50 + 0.004 * cos(T * 2.6 + i)]; const at = round(V(...mixv(p, q, k)), 0.02); const way = V(...mixv([-sin(a), 0.08 * cos(a), 0.74 * cos(a)], [1, 0.05 * sin(T * 4 + i), 0], k)).normalize(); quat.setFromUnitVectors(X, way); const s = 1.05 + 0.3 * m; mat.compose(at, quat, one.clone().multiplyScalar(s)); school.setMatrixAt(i, mat); });
    school.instanceMatrix.needsUpdate = true;
    for (const { mouth } of [one_, two]) for (let i = 0; i < 20; i++) { const l = (i * 0.618) % 1; const t = (T * 0.42 + l) % 1; const puffed = step(0.35, 0.5, (T * 0.42 * 0.9 + floor(l * 3) / 3) % 1); void puffed; w.puff(mouth.x + 0.05 * sin(i * 3 + T * 2 * l) * t - 0.10 * t, mouth.y + 0.55 * t, mouth.z + 0.04 * cos(i * 5 + T) * t, 0.004 + 0.010 * l * (0.6 + t), [0.75, 0.95, 1], 0.85 * (1 - t) * step(0, 0.05, t) * step(0.99, 0.93, mouth.y + 0.55 * t), 4, l); }
    for (const [a, r, y, l] of wash) { const p = T * 0.9 + l * 9; const s = 0.030 + 0.006 * sin(p); const [jx, jy, jz] = [r * cos(a + T * 0.03), y + 0.05 * sin(T * 0.3 + l * 9) + 0.012 * sin(p), r * sin(a + T * 0.03) * 0.8 - 0.15]; w.puff(jx, jy, jz, s * 2.4, [0.85, 0.40, 1.0], 0.40, 1); w.puff(jx, jy, jz, s, [0.90, 0.62, 1.0], 0.55, 4, l); for (let j = 0; j < 7; j++) w.puff(jx + 0.014 * cos(j * 0.9), jy - 0.012 - 0.013 * j, jz + 0.010 * sin(j * 1.4 + T * 2), 0.007, [0.80, 0.50, 1], 0.50 * (1 - j / 8), 1); }
    for (let i = 0; i < 50; i++) { const l = (i * 0.618) % 1; const m = (i * 0.754) % 1; const a = i * 2.4 + T * 0.02; w.puff(0.85 * sqrt(l) * cos(a), 0.08 + 0.85 * ((m + T * 0.008) % 1), 0.85 * sqrt(l) * sin(a), 0.0022, [0.6, 0.9, 1], 0.45, 2); }
  };
  return w;
}

// ------------------------------------------------------------------ nobody makes you do this
const BELOW_FRAG = /* glsl */ `
${TEXT}
${HEAD}
${LIT}
uniform float uGone11; varying vec3 vW, vN; varying vec2 vQ;
void main() { if (hidden(vW)) discard; float g = f11(vQ * 26.); vec2 p = vQ * vec2(5.2, 4.1); p.x += .5 * floor(p.y); vec2 i = floor(p), f = fract(p), b = min(f, 1. - f) / vec2(5.2, 4.1); float k = h11(i * 1.7 + 3.); vec3 c = k < .28 ? vec3(.13, .25, .07) : k < .50 ? vec3(.33, .37, .11) : k < .66 ? vec3(.48, .37, .15) : k < .84 ? vec3(.21, .33, .10) : vec3(.09, .18, .07); c = mix(c, vec3(.05, .11, .04), smoothstep(.010, .004, min(b.x, b.y))); float sea = smoothstep(.50, .53, f11(vQ * 1.1 + 5.)); c = mix(c, vec3(.03, .17, .26), sea);
  vec2 q = vQ / vec2(.0165, .0280); vec2 t = text(q + 900., dFdx(q), dFdy(q), 1007., .16); c *= (.8 + .4 * g) * (.35 + lit11(vW, vec3(0., 1., 0.)) * .7) * (.66 + .7 * t.x); gl_FragColor = vec4(film(edge11(c, vW)) * uDip, uShow11 * smoothstep(.982, .945, length(vW.xz))); }`;
export function plane(kit) {
  const w = new World(kit);
  const g = new THREE.RingGeometry(0.0001, 0.985, 150, 64).rotateX(-PI / 2);
  const own = { uHill: { value: new THREE.Vector4(0.012, 0.0, 3.2, 1) }, uGone11: { value: 0 }, uLump: { value: 0.0 } };
  w.put(new THREE.Mesh(g, w.shader(SCROLL_VERT, BELOW_FRAG, own)), 2, false);
  const heap = clouds(w, { y0: 0.05, y1: 0.40, cover: 0.74, thick: 210, size: 0.92, flat: 0.10, wisps: 0.40, domed: true, steps: 28 });
  const [white, red] = [[0.93, 0.92, 0.88], [0.90, 0.24, 0.07]];
  const craft = new THREE.Group(); w.group.add(craft);
  // how big round it is, from the nose back: [x, half as tall, half as wide, the middle]
  const HULL = [[0.300, 0.004, 0.004, -0.012], [0.290, 0.026, 0.026, -0.012], [0.255, 0.050, 0.046, -0.010], [0.200, 0.064, 0.058, -0.004], [0.140, 0.084, 0.069, 0.004], [0.060, 0.090, 0.072, 0.006], [-0.080, 0.090, 0.072, 0.006], [-0.180, 0.082, 0.064, 0.012], [-0.280, 0.056, 0.040, 0.026], [-0.390, 0.024, 0.014, 0.044], [-0.410, 0.004, 0.003, 0.046]];
  const line = [1, 2, 3].map((k) => new THREE.CatmullRomCurve3(HULL.map((r) => V(r[0], r[k], 0)), false, 'centripetal'));
  const [DOOR, SILL] = [[-0.165, -0.055], -0.064]; // open, all the way up
  const skin = sheet((u, v) => { const [h, r, m] = line.map((c) => c.getPoint(v)); const a = u * TAU; const [s, c] = [sin(a), cos(a)]; const q = 0.72; return [h.x, m.y + h.y * Math.sign(s) * abs(s) ** q, r.y * Math.sign(c) * abs(c) ** q]; }, 60, 84, (x, y) => (x > 0.205 || (y < 0.012 && y > -0.022) ? red : white), 1.2);
  { // cut the door out
    const keep = []; const p = skin.attributes.position; const n = p.count / 3;
    for (let t = 0; t < n; t++) { const [cx, cy, cz] = ['getX', 'getY', 'getZ'].map((g) => (p[g](t * 3) + p[g](t * 3 + 1) + p[g](t * 3 + 2)) / 3); if (!(cz > 0.02 && cx > DOOR[0] && cx < DOOR[1] && cy > SILL && cy < 0.078)) keep.push(t); }
    for (const name of ['position', 'normal', 'aInk', 'aMark']) { const a = skin.attributes[name]; const z = a.itemSize * 3; const out = new Float32Array(keep.length * z); keep.forEach((t, i) => out.set(a.array.subarray(t * z, t * z + z), i * z)); skin.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize)); }
  }
  const [W0, W1] = [0.080, 0.240]; // the wing sits well forward, over the pilot
  const wing = (e, under) => sheet((u, v) => { const x = lerp(W1, W0, v) - 0.012 * u; return [x, 0.094 + 0.024 * u + (under ? -0.004 : 0.014 * sin(PI * min(1, v * 1.15)) + 0.002), e * (0.0 + 0.50 * u)]; }, 14, 8, under ? [0.80, 0.78, 0.74] : white, under ? 0.4 : 1.2);
  const parts = [skin, wing(1), wing(-1), wing(1, 1), wing(-1, 1)];
  parts.push(...[-1, 1].map((e) => emblem(0.096, [0.156, 0.1305, e * 0.300], [-PI / 2, PI / 2 - 0.42, 0], [0.02, 0.02, 0.02], 0.002)));
  parts.push(...[-1, 1].map((e) => sheet((u, v) => [-0.290 - 0.110 * v - 0.075 * u * (1 - 0.35 * v), 0.050 + 0.185 * u, e * 0.0055 * (1 - 0.6 * u)], 8, 8, red, 1.2)));
  parts.push(...[-1, 1].map((e) => emblem(0.066, [-0.391, 0.150, e > 0 ? 0.0042 : -0.0042], [0, e > 0 ? 0 : PI, 0], [0.96, 0.95, 0.92], 0.001)));
  parts.push(...[-1, 1].flatMap((e) => [sheet((u, v) => [-0.315 - 0.080 * v - 0.02 * u, 0.058, e * (0.008 + 0.155 * u)], 6, 4, white, 0.4), rod([0.120, -0.055, e * 0.055], [0.135, 0.104, e * 0.27], 0.0045, 0.0040, [0.6, 0.6, 0.62], 0.4), rod([0.130, -0.070, e * 0.035], [0.120, -0.122, e * 0.090], 0.0055, 0.0055, [0.5, 0.5, 0.52], 0.3), paint(move(new THREE.TorusGeometry(0.020, 0.011, 8, 16), [0.120, -0.126, e * 0.096]), [0.05, 0.05, 0.05], 0.1)]));
  // the windows, the floor they stand on, the dark behind them, and a rail to hold
  parts.push(ball(1, [0.168, 0.050, 0], [0.05, 0.09, 0.14], 1.0, [0.050, 0.040, 0.060], 18), ...[-1, 1].flatMap((e) => [0.055, 0.005].map((x) => box(0.034, 0.030, 0.003, [x, 0.046, e * 0.0715], [0.05, 0.09, 0.14], 1.0))));
  parts.push(box(0.30, 0.004, 0.118, [-0.060, SILL - 0.002, 0], [0.30, 0.30, 0.32], 0.2), box(0.26, 0.150, 0.004, [-0.060, 0.010, -0.052], [0.12, 0.11, 0.12]), box(0.004, 0.150, 0.110, [-0.180, 0.012, -0.002], [0.14, 0.13, 0.14]), box(DOOR[1] - DOOR[0] + 0.012, 0.005, 0.016, [(DOOR[0] + DOOR[1]) / 2, SILL - 0.001, 0.074], [0.95, 0.72, 0.10], 0.3), rod([DOOR[0] - 0.004, 0.080, 0.068], [DOOR[1] + 0.004, 0.080, 0.068], 0.003, 0.003, [0.95, 0.72, 0.10], 0.4), ball(0.010, [-0.110, 0.074, 0.010], [1, 0.62, 0.30], 2.2));
  w.solid(join(parts), { to: craft, order: 4 });
  const prop = w.solid(join([0, 1, 2].map((i) => move(box(0.004, 0.125, 0.014, [0, 0.0625, 0], [0.12, 0.12, 0.13], 0.4), [0, 0, 0], [i * TAU / 3, 0, 0])).concat(ball(0.016, [0.004, 0, 0], red, 0.7, [1.4, 1, 1], 12))), { to: craft, order: 4 }); prop.position.set(0.303, -0.012, 0);
  w.fast.push(prop);
  const flat_ = new THREE.Euler(-PI / 2, PI / 2 - 0.42, 0, 'YXZ'); w.corners = () => CORNERS.map(([x, y]) => V(x * 0.096, y * 0.096, 0.002).applyEuler(flat_).add(V(0.156, 0.1305, 0.300)).applyMatrix4(craft.matrixWorld));
  const men = [[0.10, 0.50, 0.90], [0.20, 0.72, 0.35], [0.92, 0.20, 0.10], [0.95, 0.62, 0.08]].map((c) => w.hero('sky', { shirt: c, legs: c }));
  w.smoke(140);
  w.tick = (b, T) => {
    own.uGone11.value = T * 0.34;
    heap.own.uWind11.value.set(DOWN[0], 0, DOWN[1]).multiplyScalar(T * 0.34 * 0.82);
    const set = step(0, 8, b);
    w.weather({ sun: [-0.60, lerp(0.40, 0.26, set), 0.52], sunc: mix3([1.75, 1.28, 0.86], [1.85, 1.02, 0.55], set), sky: mix3([0.24, 0.31, 0.50], [0.23, 0.22, 0.44], set), far: mix3([0.50, 0.42, 0.40], [0.62, 0.34, 0.26], set), fog: [0.74, 0.46, 0.38, 0.14] });
    const lurch = step(7.5, 7.9, b);
    craft.position.set(0.02 + 0.03 * sin(T * 0.4), 0.555 + 0.018 * sin(T * 0.9), -0.10); craft.rotation.set(-0.05 + 0.04 * sin(T * 0.7), -0.66 + 0.06 * sin(T * 0.25), 0.03 + 0.025 * sin(T * 0.8), 'YXZ'); craft.scale.setScalar(1.50); craft.updateMatrixWorld(true);
    prop.rotation.x = T * 31;
    const q = new THREE.Quaternion().setFromRotationMatrix(craft.matrixWorld);
    const mid = (DOOR[0] + DOOR[1]) / 2;
    // up from the bench, hands on the frame, a look down. And then nothing but air
    men.forEach((h, i) => {
      const go = b - [2.3, 3.7, 5.1, 6.5][i];
      const step_ = step(-1.25, -0.55, go); const ready = step(-0.55, -0.12, go); const air = max(0, go);
      const hh = 0.238; const queue = 0.075 + 0.050 * (i - 1.5) * 0.4;
      const inside_ = V(lerp(queue, mid, step_), SILL + 0.001, lerp(-0.020, 0.052, step_) + 0.018 * ready);
      const yaw = lerp(-PI / 2, 0, step(0.35, 1, step_));                      // they walk aft, and turn to the door
      const stoop = { ...stand({ hands: [[0.17, 0.44, 0.10], [-0.17, 0.44, 0.10]] }), hips: [0, -0.085, -0.02], lean: 0.30, nod: -0.16, feet: [[0.055, 0.070 + 0.03 * max(0, sin(go * 16)) * (1 - step_), 0.03, 0], [-0.055, 0.070 + 0.03 * max(0, -sin(go * 16)) * (1 - step_), -0.03, 0]] };
      const edge = { hips: [0, -0.115, 0.02], lean: 0.42, nod: 0.05, feet: [[0.060, 0.070, 0.075, 0], [-0.060, 0.070, -0.035, 0]], hands: [[0.27, 0.70, 0.07], [-0.27, 0.70, 0.07]], elbows: [[1, -0.2, -0.6], [-1, -0.2, -0.6]] };
      const [f1, f2] = [0.012 * sin(T * 17 + i), 0.012 * sin(T * 19 + i)];
      const flat = { hips: [0, 0, 0.03], tilt: -0.10, lean: -0.28, nod: -0.45, hands: [[0.315, 0.985 + f1, -0.075], [-0.315, 0.985 + f2, -0.075]], elbows: [[1, -0.55, -0.25], [-1, -0.55, -0.25]], feet: [[0.185, 0.235 + f2, -0.215], [-0.185, 0.235 + f1, -0.215]], knees: [[0.75, -1, 0.35], [-0.75, -1, 0.35]], point: 0.85 };
      const open_ = step(0.02, 0.42, air);
      const at = inside_.applyMatrix4(craft.matrixWorld);
      const e0 = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw)); // on his feet
      const e1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2 - 0.42, -0.35 + 0.5 * air, 0.10 * sin(T * 1.7 + i), 'YXZ')); // on his front, coming towards you
      const out = V(sin(-0.66), 0, cos(0.66));
      if (air > 0) { const u = air; at.addScaledVector(out, 0.30 * (1 - Math.exp(-u * 2.4))).add(V(-0.10 * u * u, 0, -0.03 * u)); at.y += 0.05 * u - 0.30 * u * u; }
      const e = new THREE.Euler().setFromQuaternion(e0.slerp(e1, step(0, 0.55, air)), 'YXZ');
      const pose = between(between(stoop, edge, ready), flat, open_);
      h.fade = air > 0 ? 1 - step(1.15, 1.35, air) : 1; h.mesh.visible = h.fade > 0.02;
      h.pose({ at, h: hh, turn: [e.x, e.y, e.z], about: mixv([0, 0, 0], [0, 0.5, 0], step(0, 0.2, air)), ...pose });
    });
  };
  return w;
}

// ------------------------------------------------------------------ the second drop
const country = (w, near) => { // the ground, from a long way up
  const coast = (x, z) => z + 0.42 * sin(x * 2.3 + 0.7) * near - 0.36 + 0.10 * noise(x * 6, z * 6);
  const high = (x, z) => { const c = coast(x, z); return c > 0 ? 0.018 : 0.030 + 0.14 * near * rough(x * 3.2, z * 3.2) ** 2 * step(0, -0.4, c); };
  return w.land(high, (x, z, y) => { const c = coast(x, z); if (c > 0) return mix3([0.03, 0.27, 0.34], [0.015, 0.13, 0.27], step(0, 0.25, c)).concat(0.8); if (c > -0.035) return [0.62, 0.53, 0.36, 0]; return [0.11, 0.21, 0.08, -0.1 - step(0.055, 0.12, y)]; }, 84, 190);
};
export function fall(kit) {
  const w = new World(kit);
  const roll = dice(91);
  country(w, 0.7);
  const colours = [[0.95, 0.62, 0.08], [0.92, 0.20, 0.10], [0.10, 0.50, 0.90], [0.20, 0.72, 0.35], [0.95, 0.95, 0.92], [0.70, 0.25, 0.80]];
  const men = colours.map((c) => w.hero('sky', { shirt: c, legs: c }));
  // twelve arms, six lines: smoke, so that it can be read from the ground
  const line = () => paint(new THREE.CylinderGeometry(0.0130, 0.0130, 1, 8, 1).translate(0, 0.5, 0), [1, 0.25, 0.02], 2.25);   // smoke, the colour you can see against a cloud
  const lines = [0, 1, 2, 3, 4, 5].map(() => w.solid(line(), { order: 5, casts: false }));
  const pairs = [[0, 1], [1, 2], [2, 0], [3, 4], [4, 5], [5, 3]];
  w.smoke(150);
  w.weather({ sun: [-0.52, 0.58, 0.58], sunc: [1.70, 1.34, 0.94], sky: [0.30, 0.42, 0.66], far: [0.60, 0.56, 0.54], fog: [0.46, 0.55, 0.70, 0.24] });
  const rush = clouds(w, { y0: 0.04, y1: 0.97, cover: 0.63, thick: 120, size: 0.86, flat: 0.10, wisps: 0.40, steps: 34, order: 3.5 }); // the clouds are standing still. It is everybody else
  void roll;
  let place = [];
  w.corners = () => place;
  const ours = { value: 1 };
  for (const m of [...men.map((h) => h.mesh), ...lines]) m.material.uniforms.uSide = ours;   // they are not behind the door. They are the door. But only on the way out
  w.tick = (b, T, k) => {
    ours.value = w.own.uSide.value > 0 ? 1 : 0;
    rush.own.uWind11.value.set(0.02 * T, -T * 0.40, 0.01 * T); rush.own.uClear.value.set(0, 0.58, 0.02, 0.56);
    const grow = w.door && b > 7 ? w.door.grow : 0;
    const come = step(1.0, 3.4, b);           // they find each other
    const lock = step(3.2, 4.0, b);           // on the bar, everybody has somebody's hand
    const wheel = 0.10 * sin(T * 0.5) * (1 - lock) + 0.05 * sin(T * 0.6);
    const S = 0.52;
    place = CORNERS.map(([x, y], i) => { const l = (i * 0.618) % 1; const far = 1 - come; const [px, py] = [x * S, y * S * 1.02]; const a = i * 1.05 + 0.6; const solo = i === 1; const wx = lerp(solo ? 0.02 : 0.55 * cos(a), px, solo ? come : come); const wy = lerp(solo ? 0.02 : 0.30 * sin(a) + 0.10, py, come); return V(wx * cos(wheel) + 0.0, 0.565 + wy * 0.80 + 0.015 * sin(T * 2.1 + i * 1.7) * (1 - 0.5 * lock) + 0.02 * k, 0.04 - wy * 0.62 + wx * sin(wheel) + 0.10 * far * (l - 0.5)); });
    const mid = [V().add(place[0]).add(place[1]).add(place[2]).divideScalar(3), V().add(place[3]).add(place[4]).add(place[5]).divideScalar(3)];
    men.forEach((h, i) => {
      const m = mid[i < 3 ? 0 : 1];
      const p = place[i];
      const solo = i === 1 ? 1 - come : 0;
      const hh = lerp(0.285, 0.56, solo);
      const show = i === 1 ? 1 : step(0.3 + 0.12 * i, 1.2 + 0.12 * i, b);
      // belly down, tipped towards us, head to the middle of his own three
      const to = m.clone().sub(p); const aim = Math.atan2(to.x, to.z) * lock;
      const wob = 0.10 * sin(T * 2.3 + i * 2);
      const spinA = solo * TAU * step(0, 1.6, b) * 1 + aim;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.66, 0, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), spinA)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2 - 0.30 + wob * 0.4, 0, wob * 0.6)));
      const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
      const at = p.clone().multiplyScalar(1 + 1.6 * grow).add(V(0, 0.75 * (1 - show) - 0.9 * grow, -0.2 * (1 - show))).sub(V(0, 0.52 * hh, 0)); // and out they go, with the corners
      h.fade = 1 - step(0.05, 0.35, grow);
      h.mesh.visible = show > 0.02 && at.y < 0.95 && h.fade > 0.02;
      const fl = 0.03 * sin(T * 13 + i * 2);
// flat on the air: hips first, elbows square, knees apart, shins up behind him
      const [f1, f2] = [0.012 * sin(T * 17 + i * 2), 0.012 * sin(T * 19 + i * 3)]; const steer = 0.05 * sin(T * 1.9 + i * 1.3);
      h.pose({ at, h: hh * (0.4 + 0.6 * show), turn: [e.x, e.y, e.z], about: [0, 0.52, 0], hips: [0, 0, 0.03], tilt: -0.10, lean: -0.30, side: steer, nod: -0.50, look: solo * 0.35 * sin(T * 1.1) + 1.2 * steer,
        hands: [mixv([0.315, 0.985 + f1 - steer, -0.075], [0.24, 1.10, 0.02], lock), mixv([-0.315, 0.985 + f2 + steer, -0.075], [-0.24, 1.10, 0.02], lock)], elbows: [[1, -0.55, -0.25], [-1, -0.55, -0.25]],
        feet: [[0.185, 0.235 + f2, -0.215], [-0.185, 0.235 + f1, -0.215]], knees: [[0.75, -1, 0.35], [-0.75, -1, 0.35]], point: 0.85 });
    });
    lines.forEach((m, i) => { const [a, c] = pairs[i].map((j) => place[j]); const on = step(3.6 + i * 0.08, 4.2 + i * 0.08, b); m.visible = on > 0.01 && grow < 0.01; m.position.copy(a); m.quaternion.setFromUnitVectors(V(0, 1, 0), c.clone().sub(a).normalize()); m.scale.set(1 + 0.5 * k, max(0.001, a.distanceTo(c) * on), 1 + 0.5 * k); });
    if (b > 3.6 && grow < 0.01) place.forEach((p) => w.puff(p.x, p.y, p.z, 0.070 + 0.02 * k, [1, 0.36, 0.06], 0.42 * lock, 1));
    for (let i = 0; i < 40; i++) { const l = (i * 0.618) % 1; const m = (i * 0.754) % 1; const y = (m + T * 1.5) % 1; const a = i * 2.4; w.puff(0.8 * sqrt(l) * cos(a), 0.08 + 0.9 * y, 0.8 * sqrt(l) * sin(a), 0.0035, [1, 1, 1], 0.6 * step(0, 0.1, y) * step(1, 0.9, y), 2); }
  };
  return w;
}

// ------------------------------------------------------------------ and then it is quiet
export function chute(kit) {
  const w = new World(kit);
  country(w, 1.0);
  const wing = (c, c2) => { const [W, D, R] = [0.44, 0.145, 0.27]; const cells = 11; const span = W / R; const pt = (u, v, in_) => { const a = (u - 0.5) * span; const puff_ = 0.010 * abs(sin(u * cells * PI)); const r = R + (in_ ? -0.020 * sin(PI * min(1, v * 1.3 + 0.15)) : 0.020 * sin(PI * min(1, v * 1.25 + 0.10)) + puff_); return [r * sin(a), r * cos(a) - R, (0.5 - v) * D * (1 - 0.18 * abs(u - 0.5) * 2)]; };
    const up = sheet((u, v) => pt(u, v, false), 66, 10, c, 0.16, { kind: 1, wide: 1, tall: 1 }); { const [m, p] = [up.attributes.aMark, up.attributes.position]; for (let i = 0; i < m.count; i++) { const a = Math.atan2(p.getX(i), p.getY(i) + R) * R; m.setXYZ(i, a / 0.0560, -p.getZ(i) / 0.0560, 1); } }
    const lines = []; for (const e of [-1, 1]) for (let i = 0; i < 5; i++) for (const v of [0.12, 0.80]) { const u = 0.5 + e * (0.05 + 0.108 * i); const q = pt(u, v, true); lines.push(rod([e * 0.018, -0.275, 0.004], q, 0.0007, 0.0007, [0.92, 0.92, 0.92], 0.1, 4)); }
    return join([up, sheet((u, v) => pt(u, v, true), 66, 8, c2, 0.1), ...[0, 1].map((k) => sheet((u, v) => { const [a, b] = [pt(u, k, false), pt(u, k, true)]; return mixv(a, b, v); }, 66, 1, c2, 0.05)), ...lines]); };
  const suits = [[[0.97, 0.95, 0.90], [0.95, 0.45, 0.08], [0.95, 0.62, 0.08]], [[0.98, 0.74, 0.10], [0.85, 0.40, 0.05], [0.92, 0.20, 0.10]], [[0.62, 0.86, 0.96], [0.10, 0.45, 0.85], [0.10, 0.50, 0.90]]];
  const crew = suits.map(([a, b, c]) => ({ wing: w.solid(wing(a, b), { order: 4 }), man: w.hero('sky', { shirt: c, legs: c }) }));
  w.corners = () => PAINTED.map(([x, y]) => { const a = (x * 0.0560) / 0.27; return V(0.292 * sin(a), 0.292 * cos(a) - 0.27, -y * 0.0560).applyMatrix4(crew[0].wing.matrix); });
  const low = clouds(w, { y0: 0.10, y1: 0.36, cover: 0.58, thick: 170, size: 1.0, flat: 0.22, wisps: 0.38, steps: 22, order: 3.5 });
  low.own.uClear.value.set(0, 0.2, 0.25, 0.50);
  w.smoke(60);
  w.weather({ sun: [-0.58, 0.42, 0.52], sunc: [1.62, 1.06, 0.62], sky: [0.27, 0.34, 0.54], far: [0.62, 0.44, 0.34], fog: [0.62, 0.46, 0.40, 0.18] });
  w.tick = (b, T) => {
    crew.forEach(({ wing: m, man }, i) => {
      const pop = step(i * 0.10, 0.30 + i * 0.10, b);            // on the beat
      const a = T * 0.42 + i * (TAU / 3) + 0.9;
      const r = i ? 0.44 : 0.20;
      const y = (i ? 0.50 : 0.60) - 0.030 * b - 0.05 * i + 0.012 * sin(T + i) + 0.10 * (1 - pop);
      const c = V(r * cos(a), y, r * 0.62 * sin(a) + (i ? -0.10 : 0.16));
      const head = Math.atan2(-sin(a), 0.62 * cos(a));
      const swing = 0.16 * sin(T * 1.3 + i) * Math.exp(-b * 0.4) - 0.20;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05, head, swing, 'YXZ'));
      const s = i ? 0.98 : 1.32;
      m.position.copy(c).add(V(0, 0.275 * s, 0).applyQuaternion(q)); m.quaternion.copy(q); m.scale.set(s * (0.12 + 0.88 * pop) * (1 + 0.12 * sin(pop * PI)), s * (0.3 + 0.7 * pop), s * (0.35 + 0.65 * pop)); m.updateMatrix();
      const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
      const h = 0.31 * (i ? 0.86 : 1.0);
      man.pose({ at: c.clone().sub(V(0, 0.86 * h, 0).applyQuaternion(q)), h, turn: [e.x, e.y, e.z], tilt: -0.10, lean: -0.05, nod: 0.12, look: 0.3 * sin(T * 0.6 + i), hands: [[0.13, 1.09, 0.03], [-0.13, 1.09, 0.03]], feet: [[0.075, 0.13, 0.17 + 0.05 * sin(T * 2 + i)], [-0.075, 0.13, 0.17 - 0.05 * sin(T * 2 + i)]], point: 0.4 });
    });
    low.own.uWind11.value.set(T * 0.035, 0, T * 0.02);
  };
  return w;
}
