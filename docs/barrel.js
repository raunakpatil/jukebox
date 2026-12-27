// The wave. It comes in from the back of the record and breaks towards you: smooth shoulder in front,
// the lip going over in the middle, and white water where it has already happened.
import * as THREE from 'three';
import { TEXT } from './glyphs.js';
import { HEAD, LEVEL, LIT, V, World, dome, lerp, noise, step } from './kit.js';
import { boardShape, onBoard } from './days.js';
import { clouds } from './clouds.js';

const { sin, cos, max, min, PI, hypot } = Math;
const deg = PI / 180;
const SEA = 0.046;
const [NEAR, FAR] = [V(-0.70, 0, 0.50), V(0.44, 0, -0.52)];   // where the top of it runs
const DOWN = FAR.clone().sub(NEAR).normalize();               // from you, along it
const OPEN = V(-DOWN.z, 0, DOWN.x);                           // the way it is facing: right, and at you
const tall = (s) => 0.62 * step(-0.20, 0.42, s) * (1 - 0.36 * step(0.62, 1.05, s));
const over = (s) => step(0.20, 0.74, s);                      // how far the lip has gone

// One slice. t: along the slice, from the flat water in front, up the face, over the lip, and down its back.
// First the face stands up, until it is as steep as water can be. Only then does the top go over.
const lipAt = (s, rag = 0) => { const k = over(s); const rise = min(1, k / 0.42); const fall = max(0, (k - 0.42) / 0.58); const r = lerp(1, 0.5, step(0, 1, rise)); return { rise, fall, r, end: (rise < 1 ? Math.asin(min(1, 1 / r - 1)) / deg : 90) + (96 + 13 * rag) * fall ** 0.8 }; };
const spot = (s, a) => 0.18 + 0.46 * (a + 90) / (lipAt(s).end + 90);  // how far round the slice that is: -90 the bottom, 0 the wall
export function slice(s, t, rag = 0) {
  const H = tall(s); const { rise, fall, r, end } = lipAt(s, rag);
  const [cx, rx] = [lerp(0.98, 0.17, step(0, 1, rise)) + 0.10 * fall, lerp(1.08, 0.62, step(0, 1, rise))];
  const on = (a, fat = 1) => { const past = max(0, (a - 80) / 113); return [(cx - rx * fat * cos(a * deg) + 0.24 * past ** 1.4) * H, (r + (a > 0 ? r * fat : r) * sin(a * deg) - 0.07 * past * past) * H]; }; // a: nought is the wall, 90 the top, 193 the lip
  const soft = 1 - step(0.04, 0.24, s);
  const mix = (p, q) => [lerp(p[0], q[0], soft), lerp(p[1], q[1], soft)];
  if (t < 0.18) { const v = t / 0.18; return [lerp(1.9, cx / 1, v) * H + 0.10 * (1 - v), -0.010 * sin(PI * v)]; }
  if (t < 0.64) { const u = (t - 0.18) / 0.46; return mix(on(lerp(-90, end, u)), [lerp(cx, -0.10, u) * H, H * (0.5 - 0.5 * cos(PI * u))]); }
  const v = (t - 0.64) / 0.36; const turn = min(end, 74);
  const calm = [lerp(-0.10, -2.0, v) * H, H * (0.5 + 0.5 * cos(PI * v))];
  const thick = (w) => 1 + (0.10 * min(1, w * 6) + 0.05 * w) * min(1, fall * 3);
  if (v < 0.40) { const w = v / 0.40; return mix(on(lerp(end, turn, w), thick(w)), calm); }
  const w = (v - 0.40) / 0.60; const top = on(turn, thick(1));
  return mix([lerp(top[0], -1.9 * H, w), top[1] * (0.5 + 0.5 * cos(PI * w)) ** 1.05], calm);
}
export const place = (s, t, rag) => { const [p, y] = slice(s, t, rag); const q = NEAR.clone().lerp(FAR, s).addScaledVector(OPEN, p - 0.10); q.y = LEVEL + (SEA + y) * dome(hypot(q.x, q.z)); return q; };

const VERT = /* glsl */ `
${HEAD}
attribute vec4 aQ; varying vec4 vQ; varying vec3 vW, vN;
void main() { vQ = aQ; vN = normal; float go = aQ.x * 9. + uClock11 * 1.1; float m = (n11(vec2(go, aQ.y * 5. - uClock11 * .9)) - .5) * .022 + (n11(vec2(go * 3.1, aQ.y * 13. - uClock11 * 1.7)) - .5) * .010; m += aQ.z * aQ.z * smoothstep(.8, 1., aQ.z) * (n11(vec2(go * 4., 3.)) - .5) * .05; vW = position + normal * m * smoothstep(0., .05, position.y - ${(LEVEL + SEA).toFixed(4)}); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
// aQ: how far along, how far round, how near the lip, and whether this is the back of it
const FRAG = /* glsl */ `
${TEXT}
${HEAD}
${LIT}
varying vec4 vQ; varying vec3 vW, vN;
void main() {
  if (hidden(vW)) discard; vec3 n = normalize(vN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n; float s = vQ.x, go = vQ.y, lip = vQ.z, back = vQ.w, high = max(vW.y - ${(LEVEL + SEA).toFixed(4)}, 0.);
  vec2 f = vec2(s * 8. + uClock11 * 1.1, go * 4.2 - uClock11 * .9); float a = f11(f), b = f11(f * 2.6 + 9.), a2 = f11(f + vec2(.35, 0.)), a3 = f11(f + vec2(0., .35)), pull = n11(vec2(s * 52. + a * 3. + uClock11 * 6., go * 2.2 - uClock11 * 1.6));
  n = normalize(n + vec3((a - a2) * 1.5, 0., (a - a3) * 1.5) * (.5 + .5 * back)); vec3 r = reflect(-v, n), L = lit11(vW, n); float glass = smoothstep(.40, .92, lip) * (1. - back);
  vec3 c = mix(vec3(.006, .070, .125), vec3(.012, .215, .265), smoothstep(.02, .40, high) * (1. - back * .45)) * (.40 + L * .55); c += vec3(.045, .50, .44) * uSunC * glass * (.30 + .42 * pull) + vec3(.02, .16, .15) * uSunC * smoothstep(.10, .5, high) * (1. - back) * .5;  // sun through the thin part
  c *= .90 + .20 * pull * (1. - back); float F = .04 + .80 * pow(1. - max(dot(n, v), 0.), 4.); c += sky11(r) * F * (1. - glass * .5) + uSunC * (pow(max(dot(r, uSunN), 0.), 110.) * 1.6 + pow(max(dot(r, uSunN), 0.), 14.) * .10) * sunny(vW, n);
  float web = 1. - smoothstep(.0, .055, abs(f11(f * 1.5 + a * .8) - .5)); float lace = web * smoothstep(.36, .60, b) * (1. - smoothstep(.10, .42, lip)) * smoothstep(.12, .45, s) * .75;
  float tear = smoothstep(.90, .995, lip + (b - .5) * .14 + (pull - .5) * .05) * smoothstep(.24, .42, s), spent = smoothstep(.80, 1.05, s + (a - .5) * .30), wash = back * smoothstep(.62, 1.02, lip + (b - .5) * .7 + (pull - .5) * .25) * smoothstep(.42, .75, s) * .55;
  float foam = clamp(lace + tear + spent * smoothstep(.25, .6, b + spent * .4) + wash, 0., 1.);
  vec2 g = vec2(s * 58. + uClock11 * 2.4, go * 30.) * vec2(1., 1.); vec2 k = text(g, dFdx(g), dFdy(g), 998., .18); c *= .74 + .62 * k.x; c = mix(c, (L * .66 + .24) * vec3(.93, .98, 1.) * (.62 + .60 * b), foam * (.70 + .35 * k.x));
  gl_FragColor = vec4(film(edge11(c, vW)) * uDip, uShow11 * smoothstep(.982, .945, length(vW.xz)) * smoothstep(.004, .034, high + (a - .5) * .02));
}`;

function shape(small) {
  const [ns, nt] = small ? [84, 90] : [120, 128];
  const [at, q, ix] = [[], [], []];
  for (let i = 0; i <= ns; i++) {
    const s = -0.02 + 1.10 * (i / ns); const rag = noise(s * 26, 4) - 0.5; let go = 0; let was = null;
    for (let j = 0; j <= nt; j++) {
      const t = j / nt; const p = place(s, t, rag); go += was ? p.distanceTo(was) : 0; was = p;
      const lip = t < 0.18 ? 0 : t < 0.64 ? (t - 0.18) / 0.46 : 1 - step(0, 0.75, (t - 0.64) / 0.36);
      at.push(p.x, p.y, p.z); q.push(s, go, lip, t > 0.645 ? 1 : 0);
      if (i < ns && j < nt) { const n = i * (nt + 1) + j; ix.push(n, n + 1, n + nt + 1, n + 1, n + nt + 2, n + nt + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); g.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array(q), 4)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}

export function wave(kit) {
  const w = new World(kit);
  w.sea({ amp: 0.0075, top: SEA + 0.002, flow: [0.03, -0.09], deep: [0.005, 0.060, 0.110], shal: [0.014, 0.185, 0.235], foam: 0.55 });
  w.put(new THREE.Mesh(shape(kit.small), w.shader(VERT, FRAG, {}, { side: THREE.DoubleSide })), 3);
  const board = w.solid(boardShape(0.270, 0.076, 0.007, [0.96, 0.94, 0.88], 1, 1.2), { order: 4, cell: 0.7 });
  w.fast.push(board);
  const him = w.hero('surf');
  w.smoke(230);
  const at = (s, p, y) => { const q = NEAR.clone().lerp(FAR, s).addScaledVector(OPEN, p * tall(min(1, s)) - 0.10); return [q.x, LEVEL + y, q.z]; };
  const crash = clouds(w, { y0: 0.030, y1: 0.62, cover: 0.66, thick: 190, size: 1.9, flat: 0.02, wisps: 0.42, steps: 24, from: [...at(0.60, 1.16, 0.075), 0.115], to: [...at(1.06, 0.75, 0.17), 0.30] }); // it has weight, this
  w.weather({ sun: [0.55, 0.60, 0.58], sunc: [1.90, 1.56, 1.18], sky: [0.34, 0.50, 0.72], far: [0.76, 0.64, 0.52], fog: [0.60, 0.62, 0.60, 0.10] });
  const e = 0.004;
  w.tick = (b, T) => {
    // out from under the lip, down to the bottom, up again
    const out = step(-0.3, 1.5, b);
    const beat = T * 1.45;
    const s = lerp(0.62, 0.415, out) + 0.026 * sin(beat * 0.5) * out;
    const u = spot(s, lerp(-58, -44, out) + 17 * sin(beat) * lerp(0.4, 1, out));   // where on the face
    crash.own.uWind11.value.set(-0.10 * T, -0.42 * T, -0.16 * T);
    const p = place(s, u);
    const across = place(s, u + e).sub(place(s, u - e)).normalize();                // up the face
    const along = place(s - e, u).sub(place(s + e, u)).normalize();                 // at you
    const n = V().crossVectors(across, along); if (n.dot(OPEN) * 0.6 + n.y * 0.8 < 0) n.negate(); n.normalize();
    const climb = cos(beat);
    const fwd = along.clone().addScaledVector(across, 0.62 * climb).addScaledVector(OPEN, 0.10); fwd.addScaledVector(n, -fwd.dot(n)).normalize();
    const lean = -sin(beat);                                                        // 1 in the bottom turn
    const tip = n.clone().addScaledVector(across, 0.26 * lean).addScaledVector(along, 0.18).normalize(); const f2 = fwd.clone().addScaledVector(tip, -fwd.dot(tip)).normalize(); const right = V().crossVectors(tip, f2);
    board.setRotationFromMatrix(new THREE.Matrix4().makeBasis(right, tip, f2)); board.position.copy(p).addScaledVector(n, 0.012);
    const up = tip.clone().multiplyScalar(0.55).add(V(0, 0.62, 0)).addScaledVector(across, 0.22 * lean).normalize();
    const x_ = f2.clone().addScaledVector(up, -f2.dot(up)).normalize();
    const open = 0.62 + 0.16 * lean;
    const eu = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x_, up, V().crossVectors(x_, up)).multiply(new THREE.Matrix4().makeRotationY(open)), 'YXZ');
    const on = (l, y, o) => [l * cos(open) - o * sin(open), y, l * sin(open) + o * cos(open)];
    const low = 0.125 + 0.060 * lean + 0.05 * (1 - out);
    him.pose({ at: p.clone().addScaledVector(n, 0.017), h: 0.335, turn: [eu.x, eu.y, eu.z], ...onBoard({ a: open, low, gap: 0.170, reach: 0.02, look: 0.35, arms: [on(0.37, 0.58 - low * 0.5 + 0.05 * max(0, -lean), 0.13), on(-0.31, 0.62 - low * 0.3 + 0.10 * max(0, -lean), 0.13)] }) });
    // where the lip comes down, it throws a little of itself back
    for (let i = 0; i < 90; i++) { const h = (i * 0.618) % 1; const m = (i * 0.754) % 1; const s1 = 0.55 + 0.45 * ((i * 0.382) % 1); const H = tall(s1); const u1 = (T * (0.55 + 0.4 * h) + m) % 1; const hit = at(s1, 1.05 + 0.40 * u1 * (0.3 + h), SEA + (0.35 + 0.8 * h) * H * u1 * (1.25 - u1) * 0.9); w.puff(hit[0], hit[1], hit[2] + 0.04 * (m - 0.5), i % 3 ? 0.0050 + 0.004 * h : 0.030 + 0.06 * u1, [0.92, 0.97, 1], (i % 3 ? 0.9 : 0.30) * (1 - u1) * step(0, 0.08, u1), i % 3 ? 2 : 0, h); }
    // the wind takes the top off it
    for (let i = 0; i < 70; i++) { const h = (i * 0.618) % 1; const m = (i * 0.754) % 1; const u1 = (T * (0.55 + 0.35 * h) + m) % 1; const s1 = 0.30 + 0.62 * ((i * 0.382) % 1); const q = place(s1, lerp(0.55, 0.70, h)); q.addScaledVector(OPEN, -0.26 * u1 * tall(s1)); q.y += 0.12 * u1 - 0.10 * u1 * u1 + 0.01; w.puff(q.x, q.y, q.z, i % 3 ? 0.022 + 0.055 * u1 : 0.0045, [0.95, 0.99, 1], (i % 3 ? 0.34 : 0.8) * (1 - u1) * step(0, 0.08, u1) * over(s1), i % 3 ? 0 : 2, h); }
    // what he leaves behind him
    for (let i = 0; i < 44; i++) { const h = (i * 0.618) % 1; const u1 = (T * 1.7 + h) % 1; const q = p.clone().addScaledVector(f2, -0.12 - 0.17 * u1).addScaledVector(n, 0.014 + 0.11 * u1 * (1 - 0.6 * u1) * (0.4 + h) * (0.6 + 0.6 * max(0, lean))).addScaledVector(across, 0.05 * (h - 0.6)); w.puff(q.x, q.y, q.z, 0.005 + 0.014 * u1, [1, 1, 1], 0.85 * (1 - u1), i % 2 ? 2 : 0, h); }
    void noise;
  };
  return w;
}
