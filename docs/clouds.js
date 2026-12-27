// Clouds you could put your arm into. The light goes in at the top and gets tired on the way.
import * as THREE from 'three';
import { TEXT } from './glyphs.js';
import { HEAD, LEVEL, LIT, dice } from './kit.js';

// a block of weather that fits against itself on every side. r: heaps, g: wisps
let block = null;
function weather() {
  if (block) return block;
  const N = 48; const data = new Uint8Array(N * N * N * 2); const roll = dice(77);
  const grid = (n) => { const a = new Float32Array(n * n * n); for (let i = 0; i < a.length; i++) a[i] = roll(); return (x, y, z) => { const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]; const s = (f) => f * f * (3 - 2 * f); const [u, v, w] = [s(x - i), s(y - j), s(z - k)]; const g = (a1, b, c) => a[((i + a1) % n) + n * ((j + b) % n) + n * n * ((k + c) % n)]; const l = (p, q, t) => p + (q - p) * t; return l(l(l(g(0, 0, 0), g(1, 0, 0), u), l(g(0, 1, 0), g(1, 1, 0), u), v), l(l(g(0, 0, 1), g(1, 0, 1), u), l(g(0, 1, 1), g(1, 1, 1), u), v), w); }; };
  const cells = (n) => { const a = Array.from({ length: n * n * n }, () => [roll(), roll(), roll()]); return (x, y, z) => { const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]; let best = 9; for (let c = -1; c < 2; c++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) { const p = a[((i + d + n) % n) + n * ((j + b + n) % n) + n * n * ((k + c + n) % n)]; const [dx, dy, dz] = [i + d + p[0] - x, j + b + p[1] - y, k + c + p[2] - z]; best = Math.min(best, dx * dx + dy * dy + dz * dz); } return 1 - Math.min(1, Math.sqrt(best)); }; };
  const [n1, n2, n3, c1, c2, c3] = [grid(4), grid(8), grid(16), cells(4), cells(8), cells(14)];
  for (let k = 0, o = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const [x, y, z] = [i / N, j / N, k / N]; const at = (f, n) => f(x * n, y * n, z * n);
    const heap = 0.40 * at(n1, 4) + 0.18 * at(n2, 8) + 0.30 * at(c1, 4) + 0.18 * at(c2, 8); const wisp = 0.45 * at(c2, 8) + 0.35 * at(c3, 14) + 0.20 * at(n3, 16);
    data[o++] = Math.min(255, heap * 262); data[o++] = Math.min(255, wisp * 262);
  }
  block = new THREE.Data3DTexture(data, N, N, N); block.format = THREE.RGFormat; block.wrapS = block.wrapT = block.wrapR = THREE.RepeatWrapping; block.minFilter = block.magFilter = THREE.LinearFilter; block.unpackAlignment = 1; block.needsUpdate = true;
  return block;
}

const VERT = `varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const FRAG = (steps) => /* glsl */ `
precision highp sampler3D;
${TEXT}
${HEAD}
${LIT}
uniform sampler3D uAir; uniform vec4 uSlab, uHeap; uniform vec3 uWind11, uTurn11; uniform float uEase; uniform vec3 uTint11; uniform vec4 uClear, uFrom, uTo; varying vec3 vW; // uFrom, uTo: or only along a line, as thick as this at each end
// uSlab: bottom, top, how much sky is covered, how thick. uHeap: size, how flat the bottoms are, wisps, how round the edge falls.
float puff11(vec3 p, float fine) {
  float r = length(p.xz), high = (p.y - uSlab.x) / (uSlab.y - uSlab.x); if (high < 0. || high > 1. || r > .972) return 0.;
  vec3 q = p * uHeap.x + uWind11; float h = texture(uAir, q).r; float shape_ = smoothstep(0., uHeap.y, high) * smoothstep(1., .30, high); float round_ = uHeap.w > .5 ? smoothstep(1., .75, (p.y - uSlab.x) / max((uSlab.y - uSlab.x) * dome11(r), .001)) : smoothstep(.972, .86, r);
  float d = h - (1. - uSlab.z * (.35 + .65 * shape_)); if (uFrom.w > 0.) { vec3 ab = uTo.xyz - uFrom.xyz; float u = clamp(dot(p - uFrom.xyz, ab) / dot(ab, ab), 0., 1.); float near_ = 1. - length((p - uFrom.xyz - ab * u) * vec3(1., .85, 1.)) / mix(uFrom.w, uTo.w, u); if (near_ < 0.) return 0.; d = h - 1. + uSlab.z * (.25 + 1.05 * near_); } if (uClear.w > .0) { vec3 c = p - uClear.xyz, e = normalize(cameraPosition - uClear.xyz); float f = dot(c, e); d -= .60 * smoothstep(uClear.w * 1.20, uClear.w * .70, length(c - e * f)) * smoothstep(-.30, -.10, f); }
  if (d < -.02) return 0.; if (fine > .5) d -= (1. - texture(uAir, q * 3.1 + uWind11 * .4).g) * uHeap.z * (1. - .5 * clamp(d * 4., 0., 1.)); return max(d, 0.) * uSlab.w * round_;
}
void main() {
  vec3 o = cameraPosition, d = normalize(vW - o); float R = .972; vec2 dd = d.xz, oo = o.xz; float A = dot(dd, dd), B = dot(oo, dd), C = dot(oo, oo) - R * R, D = B * B - A * C; if (D < 0.) discard; D = sqrt(D);
  float t0 = max((-B - D) / A, 0.), t1 = (-B + D) / A, y0 = (uSlab.y - o.y) / d.y, y1 = (uSlab.x - o.y) / d.y; t0 = max(t0, min(y0, y1)); t1 = min(t1, max(y0, y1)); if (t1 <= t0) discard;
  float n = floor(float(${steps}) * uEase), len = (t1 - t0) / n, t = t0 + len * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); float through = 1.; vec3 sum = vec3(0.); float cosA = dot(d, uSunN), glow = .75 + .9 * pow(max(cosA * .5 + .5, 0.), 6.);
  for (int i = 0; i < ${steps}; i++) {
    if (float(i) >= n) break; vec3 p = o + d * t; float a = puff11(p, 1.);
    if (a > .001 && !hidden(p)) {
      float shade = puff11(p + uSunN * .035, 0.) * 1.0 + puff11(p + uSunN * .085, 0.) * 1.3; float lit = exp(-shade * .030) * .72 + exp(-shade * .006) * .38; float high = clamp((p.y - uSlab.x) / (uSlab.y - uSlab.x), 0., 1.);
      vec3 c = uSunC * lit * glow * (1. - .35 * exp(-a * .06)) * 1.30 + uSkyC * (.42 + .70 * high) + uFarC * .22; if (uFire.w > .001) { vec3 f = uFire.xyz - p; c += vec3(1., .5, .17) * uFire.w * .5 / (.05 + dot(f, f) * 5.); }
      c *= uTint11; float k = 1. - exp(-a * len * 1.); float dw = abs(doorway(p)); if (uWipe.x > .001) c += vec3(1., .96, .88) * exp(-dw * 40.) * 1.2; sum += through * k * c; through *= 1. - k; if (through < .02) break;
    }
    t += a > .001 || i % 2 == 1 ? len : len * 1.7; if (t > t1) break;
  }
  float al = 1. - through; if (al < .004) discard; vec2 g = gl_FragCoord.xy / vec2(9., 15.); vec2 k = text(g, vec2(1. / 9., 0.), vec2(0., 1. / 15.), 991., .16); vec3 col = film(sum / al) * (.86 + .30 * k.x); gl_FragColor = vec4(col * al * uDip * uShow11, al * uShow11);
}`;

// y0, y1: from here to there. cover: 0 a clear day, 1 no sky at all.
export function clouds(world, { y0 = 0.05, y1 = 0.35, cover = 0.7, thick = 60, size = 0.9, flat = 0.15, wisps = 0.30, domed = false, steps = 34, order = 7, from, to, tint = [1, 1, 1] } = {}) {
  const own = { uAir: { value: weather() }, uSlab: { value: new THREE.Vector4(LEVEL + y0, LEVEL + y1, cover, thick) }, uHeap: { value: new THREE.Vector4(size, flat, wisps, domed ? 1 : 0) }, uWind11: { value: new THREE.Vector3() }, uTurn11: { value: new THREE.Vector3() }, uTint11: { value: new THREE.Vector3(...tint) }, uClear: { value: new THREE.Vector4(0, 0, 0, 0) }, uFrom: { value: new THREE.Vector4(...(from ?? [0, 0, 0, 0])) }, uTo: { value: new THREE.Vector4(...(to ?? [0, 0, 0, 0])) } };
  const g = new THREE.CylinderGeometry(0.974, 0.974, y1 - y0, 72, 1).translate(0, LEVEL + (y0 + y1) / 2, 0);
  const m = new THREE.Mesh(g, world.shader(VERT, FRAG(world.kit.small ? Math.round(steps * 0.6) : steps), own, { side: THREE.FrontSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  m.isVolume = true;
  world.put(m, order, false);
  m.own = own;
  return m;
}
