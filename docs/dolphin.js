// A dolphin, from the nose back. She bends the way she is going.
import * as THREE from 'three';
import { V, ball, join, lerp, sheet, step } from './kit.js';

const { sin, cos, abs, max, min, PI, sqrt } = Math;
// along the body: x, how tall, how wide, how high the middle is
const RIBS = [[-0.500, 0.010, 0.006, 0.004], [-0.440, 0.021, 0.009, 0.003], [-0.360, 0.036, 0.018, 0.001], [-0.240, 0.060, 0.042, -0.002], [-0.090, 0.084, 0.068, -0.005], [0.060, 0.094, 0.082, -0.006], [0.180, 0.086, 0.079, -0.004], [0.270, 0.070, 0.066, 0.000], [0.335, 0.056, 0.053, 0.003], [0.378, 0.041, 0.040, 0.001], [0.402, 0.0245, 0.029, -0.010], [0.440, 0.0170, 0.023, -0.015], [0.480, 0.0130, 0.018, -0.016], [0.500, 0.0030, 0.005, -0.016]];
const rib = (() => { const at = (k) => new THREE.CatmullRomCurve3(RIBS.map((r) => V(r[0], r[k], 0)), false, 'centripetal').getPoints(200); const [a, b, c] = [at(1), at(2), at(3)]; return (x) => { let i = 1; while (i < 200 && a[i].x < x) i++; const k = min(1, max(0, (x - a[i - 1].x) / (a[i].x - a[i - 1].x || 1))); return [1, 1, 1].map((_, n) => { const q = [a, b, c][n]; return lerp(q[i - 1].y, q[i].y, k); }); }; })();
const [BACK, FLANK, BELLY] = [[0.36, 0.48, 0.63], [0.80, 0.94, 1.08], [1.5, 1.55, 1.6]];
const mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

// a blade: from its root to a tip that is swept back
const blade = (root, tip, long, thick, place, colour, sweep = 1.7) => sheet((u, v) => {
  const a = u * PI * 2; const lead = lerp(root[1], tip, v ** sweep * 0.55 + v * 0.45); const trail = lerp(root[0], tip, v ** 0.72 * 0.8 + v * 0.2); const half = max(0.0006, (lead - trail) / 2) * sqrt(max(0, 1 - v ** 7));
  return place((lead + trail) / 2 + half * cos(a), v * long, thick * (1 - 0.75 * v) * sin(a) * (0.55 + 0.45 * cos(a * 0.5) ** 2));
}, 14, 12, colour, 0.75);

export function dolphin() {
  const g = join([
    sheet((u, v) => { const x = lerp(-0.5, 0.5, v); const [h, w, y] = rib(x); const a = u * PI * 2 + PI / 2; const s = sin(a); return [x, y + h * (s > 0 ? s : s * 0.92), w * cos(a) * (1 - 0.10 * max(0, -s))]; }, 26, 54, (x, y, z) => { const [h, , m] = rib(x); const s = (y - m) / max(0.002, h); const wave = 0.16 * sin(x * 9 + 1.2); void z; return mix(mix(BELLY, FLANK, step(-0.62 + wave, -0.18 + wave, s)), BACK, step(0.02 + wave, 0.42 + wave, s + 0.35 * step(0.36, 0.42, x) * step(0.6, 0, abs(s)))); }, 0.75),
    blade([-0.085, 0.060], -0.112, 0.098, 0.0085, (x, y, z) => [x, y + 0.074 - 0.10 * max(0, -x) * 0.5, z], BACK, 1.9),
    ...[-1, 1].map((e) => blade([0.150, 0.222], 0.060, 0.150, 0.0075, (x, y, z) => [x, -0.040 - y * 0.62 + z, e * (0.058 + y * 0.80)], mix(BACK, FLANK, 0.25), 1.5)),
    ...[-1, 1].map((e) => blade([-0.525, -0.435], -0.585, 0.150, 0.0065, (x, y, z) => [x + 0.018 * step(0.03, 0, y), 0.004 + z, e * y], BACK, 1.4)),
    ...[-1, 1].map((e) => ball(0.0062, [0.338, -0.004, e * 0.0535], [0.01, 0.01, 0.012], 1.0, 1, 8)),
  ]);
  g.rest = { p: g.attributes.position.array.slice(), n: g.attributes.normal.array.slice() };
  return g;
}

// bend: how hard she is turning in the air. tail: where the stroke has got to.
export function swim(g, bend, tail) {
  const [p, n, r] = [g.attributes.position, g.attributes.normal, g.rest];
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [r.p[i * 3], r.p[i * 3 + 1]];
    const back = max(0, -x - 0.02);
    const a = -bend * x + tail * back * back * 3.2;        // which way the spine is pointing here
    const drop = -bend * x * x * 0.5 - tail * back ** 3 * 1.07;
    const [c, s] = [cos(a), sin(a)];
    p.setXYZ(i, x * (1 - bend * bend * x * x / 6) - s * y, drop + c * y, r.p[i * 3 + 2]);
    const [nx, ny] = [r.n[i * 3], r.n[i * 3 + 1]];
    n.setXYZ(i, c * nx - s * ny, s * nx + c * ny, r.n[i * 3 + 2]);
  }
  p.needsUpdate = n.needsUpdate = true;
}
