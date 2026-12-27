// The workshop: light, shadows, ground, water, smoke, and a pair of triangles you can climb through.
import * as THREE from 'three';
import { TEXT, SKIN } from './glyphs.js';

export const LEVEL = 0.0085;
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const lerp = (a, b, k) => a + (b - a) * k;
export const dice = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const step = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const luck = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
export const noise = (x, y) => { const [ix, iy] = [Math.floor(x), Math.floor(y)]; const s = (f) => f * f * (3 - 2 * f); const [a, b] = [s(x - ix), s(y - iy)]; return lerp(lerp(luck(ix, iy), luck(ix + 1, iy), a), lerp(luck(ix, iy + 1), luck(ix + 1, iy + 1), a), b); };
export const rough = (x, y) => 0.55 * noise(x, y) + 0.29 * noise(x * 2.1 + 5, y * 2.1) + 0.16 * noise(x * 4.3, y * 4.3 + 9);
export const dome = (r) => 1 - Math.min(r / 0.975, 1) ** 3.2; // every world comes down to the rim the same way

export const HEAD = /* glsl */ `
#define TAU 6.2831853
uniform float uShow11, uLaid11, uClock11, uSide, uThump; uniform vec2 uNeedle11, uWipe, uCut[6]; uniform vec3 uSunN, uSunC, uSkyC, uFarC; uniform vec4 uFire, uFog11; uniform float uWet; uniform highp sampler2D uMapN; uniform mat4 uMatN[3]; uniform float uUnder;
float laid11(vec2 w) { return uLaid11 * 2.3 - length(w - uNeedle11); }
// The sign. How far inside it you are; less than nothing is outside.
float sigil(vec2 p, float h, float g) { float a = min(min(-g - p.x, p.y + h), (p.x + g + h - p.y) * .7071), b = min(min(p.x - g, h - p.y), (p.y - p.x + g + h) * .7071); return max(a, b); }
// The door is two triangles: usually the sign, but any two will do.
float edge_(vec2 p, vec2 a, vec2 b, float s) { vec2 e = b - a; return s * (e.x * (p.y - a.y) - e.y * (p.x - a.x)) / max(length(e), 1e-4); }
float tri11(vec2 p, vec2 a, vec2 b, vec2 c) { vec2 e = b - a, f = c - a; float s = e.x * f.y - e.y * f.x < 0. ? -1. : 1.; return min(min(edge_(p, a, b, s), edge_(p, b, c, s)), edge_(p, c, a, s)); }
// It stands in the air between you and the record, square to your eye, whatever is behind it.
float doorway(vec3 W) { if (uWipe.x < .001) return 9. * uSide; const vec3 F = vec3(0., .5402, .8415), U = vec3(0., .8415, -.5402), C = vec3(.0, .17, .0); vec3 d = W - cameraPosition; vec3 p = cameraPosition + d * dot(C - cameraPosition, F) / dot(d, F) - C; vec2 q = vec2(p.x, dot(p, U)); return max(tri11(q, uCut[0], uCut[1], uCut[2]), tri11(q, uCut[3], uCut[4], uCut[5])); }
bool hidden(vec3 W) { return length(W.xz) > .984 || W.y < uUnder || laid11(vec2(W.x, -W.z)) < 0. || doorway(W) * uSide < 0.; }
float h11(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float n11(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h11(i), h11(i + vec2(1., 0.)), f.x), mix(h11(i + vec2(0., 1.)), h11(i + 1.), f.x), f.y); }
float f11(vec2 p) { return .56 * n11(p) + .29 * n11(p * 2.07 + 7.) + .15 * n11(p * 4.3 + 19.); }
float dome11(float r) { return 1. - pow(min(r / .975, 1.), 3.2); }`;

export const LIT = /* glsl */ `
vec3 film(vec3 c) { c = 1. - exp(-c * 1.18); return mix(vec3(dot(c, vec3(.32, .55, .13))), c, 1.02); }
// Three maps on one sheet, each closer than the last. Take the sharpest that has this place on it.
float sunny(vec3 P, vec3 N) {
  for (int c = 2; c >= 0; c--) {
    vec3 s = (uMatN[c] * vec4(P + N * (c == 0 ? .006 : c == 1 ? .0032 : .0016), 1.)).xyz; if (min(min(s.x, s.y), min(1. - s.x, 1. - s.y)) < .012) continue;
    vec2 o = c == 0 ? vec2(0.) : c == 1 ? vec2(.5, 0.) : vec2(0., .5), px = 1. / vec2(textureSize(uMapN, 0)); float sum = 0., bias = c == 0 ? .0024 : c == 1 ? .0013 : .0007; for (int i = 0; i < 9; i++) sum += step(s.z - bias, textureLod(uMapN, s.xy * .5 + o + px * 1.25 * vec2(float(i % 3) - 1., float(i / 3) - 1.), 0.).r); return sum / 9.;
  }
  return 1.;
}
float seen_(vec3 P) { vec3 s = (uMatN[0] * vec4(P, 1.)).xyz; if (min(min(s.x, s.y), min(1. - s.x, 1. - s.y)) < .01) return 1.; return step(s.z - .003, textureLod(uMapN, s.xy * .5, 0.).r); }
vec3 sky11(vec3 d) { return mix(uFarC, uSkyC, smoothstep(-.05, .6, d.y)); }
float dance(vec2 p) { float t = uClock11 * .55, c = 0.; vec2 i = p; for (int n = 0; n < 4; n++) { float k = t * (1. - 3. / float(n + 2)); i = p + vec2(cos(k - i.x) + sin(k + i.y), sin(k - i.y) + cos(k + i.x)); c += 1. / length(vec2(p.x / (sin(i.x + k) * 200.), p.y / (cos(i.y + k) * 200.))); } c = 1.17 - pow(c / 4., 1.4); return pow(abs(c), 7.); }
vec3 lit11(vec3 P, vec3 N) {
  if (uWet > .5) { vec2 q = (P.xz - uSunN.xz * P.y / uSunN.y) * 7.5; float w = clamp(dance(mod(q, TAU) - 250.), 0., 2.2), near = exp(-dot(P.xz, P.xz) * 1.3); vec3 dim = exp(-(1.05 - P.y) * vec3(1.55, .42, .26)); return dim * (uSunC * (.22 + .78 * max(dot(N, uSunN), 0.)) * mix(.42, 1., sunny(P, N)) * (.34 + 1.25 * w) * (.35 + .65 * near) + uSkyC * (.75 + .45 * N.y) + uFarC * (.35 + .35 * N.z)) + light(P, N) * .04; }
  vec3 c = uSunC * max(dot(N, uSunN), 0.) * sunny(P, N) + uSkyC * (.55 + .45 * N.y) + uFarC * .28 * (.5 + .5 * N.z);
  if (uFire.w > .001) { vec3 f = uFire.xyz - P; float d = dot(f, f); c += vec3(1., .50, .17) * uFire.w * (.25 + .75 * max(dot(N, f) / sqrt(d), 0.)) / (.05 + d * 4.2); }
  return c + light(P, N) * .07;
}
vec3 shine_(vec3 base, vec3 P, vec3 n, vec3 v, float gloss) {
  vec3 r = reflect(-v, n); float f = pow(1. - max(dot(n, v), 0.), 3.), s = sunny(P, n);
  return base * lit11(P, n) * 1.18 + (sky11(r) * (.10 + .75 * f) + uSunC * (pow(max(dot(r, uSunN), 0.), 60.) * 1.6 + pow(max(dot(r, uSunN), 0.), 8.) * .10) * s) * gloss + sky11(n) * f * .22 * (.4 + base);
}
// Paint, the expensive kind: colour, then a layer full of little mirrors, then lacquer with the whole sky in it.
vec3 coat(vec3 base, vec3 P, vec3 o, vec3 n, vec3 v) {
  vec3 q = o * 560., id = floor(q); float fine = clamp(1.6 - length(fwidth(q)) * .55, 0., 1.); vec3 h = vec3(h11(id.xy + id.z * 17.), h11(id.yz + id.x * 31.), h11(id.zx + id.y * 53.)); vec3 m = normalize(n + (h - .5) * .75);
  float s = sunny(P, n), nv = max(dot(n, v), 0.), F = .045 + .955 * pow(1. - nv, 5.); vec3 r = reflect(-v, n), rm = reflect(-v, m), L = lit11(P, n);
  vec3 metal = base * (L * .72 + sky11(rm) * .45 + uSunC * s * pow(max(dot(rm, uSunN), 0.), 6.) * .55) + mix(base, vec3(1.), .55) * uSunC * s * pow(max(dot(rm, uSunN), 0.), 26.) * step(.52, h.x) * 2.4 * fine;
  float line = smoothstep(-.10, .06, r.y); vec3 env = mix(uFarC * .22 + base * .05, sky11(r) * 1.25, line) + uFarC * .55 * exp(-r.y * r.y * 90.);
  return metal * (1. - F) + env * (F * 1.15 + .05) + uSunC * s * (pow(max(dot(r, uSunN), 0.), 520.) * 5. + pow(max(dot(r, uSunN), 0.), 48.) * .30);
}
vec3 edge11(vec3 c, vec3 W) {
  float r = length(W.xz); c = mix(c, uFog11.rgb, uFog11.a * smoothstep(.15, 1., r) * smoothstep(1.1, .0, W.y));
  float d = abs(doorway(W)); if (uWipe.x > .001) c += vec3(1., .96, .88) * (exp(-d * 90.) * 1.6 + exp(-d * 16.) * .22);
  c += vec3(1., .80, .48) * exp(-laid11(vec2(W.x, -W.z)) * 24.) * step(uLaid11, .999) * .7; return c * mix(1., .60, smoothstep(.82, .975, r));
}`;

const SOLID_VERT = /* glsl */ `
${HEAD}
attribute vec4 aInk; attribute vec3 aMark; uniform float uSway; varying vec3 vP, vN, vW, vWN, vMark; varying vec4 vInk;
#ifdef USE_INSTANCING
attribute vec3 iInk;
#endif
void main() {
  vec4 p = vec4(position, 1.); vec3 n = normal; vInk = aInk;
#ifdef USE_INSTANCING
  p = instanceMatrix * p; n = mat3(instanceMatrix) * n; vInk.rgb *= iInk;
#endif
  vec4 w = modelMatrix * p; w.xz += uSway * w.y * vec2(sin(uClock11 * 1.5 + w.x * 9. + w.z * 5.), cos(uClock11 * 1.2 + w.x * 6.)) * position.y; vP = position; vN = normal; vMark = aMark; vW = w.xyz; vWN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * w;
}`;
const SOLID_FRAG = /* glsl */ `
${TEXT}
${SKIN}
${HEAD}
${LIT}
uniform float uCell11; varying vec3 vP, vN, vW, vWN, vMark; varying vec4 vInk;
void main() {
  if (hidden(vW)) discard; vec3 n = normalize(vWN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n; vec3 c = vInk.rgb; float a = 1.;
  if (abs(vMark.z) > .5) { float d = sigil(vMark.xy, .86, .20), e = fwidth(d) * .8 + .001, on = smoothstep(-e, e, d); if (abs(vMark.z) > 1.5) { if (on < .5) discard; } c = mix(c, vMark.z > 0. ? vec3(.018) : vec3(.97), on); }
  vec2 t = skin(vP, vN, vec2(.0125, .0210) * uCell11, 961., .20);
  vec3 all = vInk.a > 1.5 ? c * (vInk.a - 1.) * (.72 + .55 * t.x) : vInk.a > 1.05 ? coat(c, vW, vP, n, v) * (.80 + .42 * t.x) : shine_(c, vW, n, v, vInk.a) * (.66 + .70 * t.x);
  gl_FragColor = vec4(film(edge11(all, vW)) * uDip, uShow11);
}`;

// Ground that does not move, or snow and cloud that does.
const LAND_VERT = /* glsl */ `
${HEAD}
attribute vec4 aInk; varying vec3 vP, vN, vW, vWN; varying vec4 vInk; void main() { vP = position; vN = normal; vInk = aInk; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vWN = normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
const LAND_FRAG = /* glsl */ `
${TEXT}
${HEAD}
${LIT}
uniform float uDeep; uniform sampler2D uRock; varying vec3 vP, vN, vW, vWN; varying vec4 vInk;
void main() {
  if (hidden(vW)) discard; vec3 n = normalize(vWN), v = normalize(cameraPosition - vW); vec2 s = abs(n.y) > .55 ? vP.xz * vec2(1., -1.) : abs(n.z) > abs(n.x) ? vP.xy : vP.zy * vec2(-sign(n.x), 1.);
  float cliff_ = uDeep * smoothstep(.80, .55, abs(n.y)), carved = 1.; vec3 bump = vec3(0.); vec2 sx = dFdx(s), sy = dFdy(s);
  if (cliff_ > .01) { // walk down into the stone until you hit it, then turn round and see if the sun can get in
    bool z = abs(n.z) > abs(n.x); vec3 X = z ? vec3(1., 0., 0.) : vec3(0., 0., -sign(n.x)), Y = vec3(0., 1., 0.), O = z ? vec3(0., 0., sign(n.z)) : vec3(sign(n.x), 0., 0.); const float K = 1.55; float D = .030 * cliff_;
    vec3 e = vec3(dot(v, X), dot(v, Y), max(dot(v, O), .28)), l = vec3(dot(uSunN, X), dot(uSunN, Y), max(dot(uSunN, O), .15)); vec2 go = -e.xy / e.z * D / 14., at = s; vec2 gx = sx * K, gy = sy * K; float down = 0., h = textureGrad(uRock, at * K, gx, gy).r, ph = h, pd = 0.;
    for (int i = 0; i < 14; i++) { if (down >= 1. - h) break; pd = down; ph = h; at += go; down += 1. / 14.; h = textureGrad(uRock, at * K, gx, gy).r; }
    float a1 = down - (1. - h), b1 = (1. - ph) - pd; at -= go * clamp(a1 / max(a1 + b1, 1e-4), 0., 1.); vec4 k = textureGrad(uRock, at * K, gx, gy); s = at;
    vec2 up_ = l.xy / l.z * D / 7.; float dark_ = 0.; for (int i = 1; i < 8; i++) dark_ = max(dark_, (textureGrad(uRock, (at + up_ * float(i)) * K, gx, gy).r - k.r - float(i) / 7. * (1. - k.r)) * 3.2); carved = (1. - clamp(dark_, 0., .72)) * (.42 + .72 * k.r); vec2 g = (k.gb - .502) * 2.; bump = (X * g.x + Y * g.y) * 1.25 * cliff_;
  }
  vec2 q = s / vec2(.0165, .0280); vec2 t = text(q + 300., sx / vec2(.0165, .0280), sy / vec2(.0165, .0280), 971., .20); float grain = f11(s * 38.);
  vec3 ink = vInk.rgb; if (vInk.a < -.02) {   // farmland: every field its own colour, ploughed its own way, with a hedge round it
    vec2 p = mat2(.94, -.342, .342, .94) * vP.xz; p += .035 * vec2(n11(p * 5.), n11(p * 5. + 40.)); vec2 g = p * vec2(6.4, 4.8); g.x += .5 * floor(g.y) + .31 * h11(vec2(floor(g.y), 3.)); vec2 i = floor(g), f = fract(g); float k = h11(i * 1.7 + 3.), m = h11(i + 21.); if (m > .5) { f.x = f.x * 2.; k = fract(k * 7.3 + step(1., f.x) * .37); f.x = fract(f.x); }
    ink = k < .24 ? vec3(.15, .27, .07) : k < .44 ? vec3(.36, .40, .11) : k < .60 ? vec3(.56, .43, .16) : k < .74 ? vec3(.23, .36, .10) : k < .88 ? vec3(.42, .27, .13) : vec3(.10, .20, .07); float a = m * 9.; vec2 e = vec2(cos(a), sin(a)); ink *= .88 + .20 * step(.5, fract(dot(p, e) * 46.)); vec2 b = min(f, 1. - f) / vec2(6.4, 4.8); float hedge = smoothstep(.0075, .0035, min(b.x, b.y) + (grain - .5) * .006); ink = mix(ink, vec3(.055, .115, .035), hedge); ink = mix(ink, vInk.rgb, clamp(vInk.a * -1. - .1, 0., 1.)); }
  vec3 c = ink * (.80 + .42 * grain); vec3 all = shine_(c, vW, normalize(n + bump + (grain - .5) * vec3(.30, .0, .25)), v, max(vInk.a, 0.)) * mix(1., carved, min(cliff_, 1.)) * (.62 + .80 * t.x); float r = length(vW.xz);
  gl_FragColor = vec4(film(edge11(all, vW)) * uDip, uShow11 * smoothstep(.982, .945, r));
}`;

// Water, lying down. amp: how high; then how much foam, how clear, how much light it keeps.
const SEA_VERT = /* glsl */ `
${HEAD}
uniform sampler2D uPond; uniform float uPondOn; uniform float uAmp, uTop; uniform vec2 uFlow; uniform vec4 uRing[3]; varying vec3 vW, vSlope; varying float vH;
void main() {
  vec2 p = position.xz + uFlow * uClock11; float r = length(position.xz), h = 0.; vec2 s = vec2(0.);
  vec2 k; float w;
  k = vec2(9., 4.); w = dot(p, k) + uClock11 * 1.5; h += .50 * sin(w); s += .50 * cos(w) * k; k = vec2(-6., 11.); w = dot(p, k) + uClock11 * 1.9; h += .32 * sin(w); s += .32 * cos(w) * k; k = vec2(17., -13.); w = dot(p, k) + uClock11 * 2.6; h += .18 * sin(w); s += .18 * cos(w) * k;
  h *= uAmp; s *= uAmp; for (int i = 0; i < 3; i++) { vec2 d = position.xz - uRing[i].xy; float l = max(length(d), .001), x = l - uRing[i].z * .34, g = uRing[i].w * exp(-uRing[i].z * .9) * exp(-x * x * 900.) * .030; h += g; s += -1800. * x * g * d / l; }
  if (uPondOn > .5) h += texture2D(uPond, position.xz * .5 + .5).r;
  vH = h; vSlope = vec3(s, 0.); vW = vec3(position.x, ${LEVEL.toFixed(4)} + (uTop + h) * dome11(r), position.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
const SEA_FRAG = /* glsl */ `
${TEXT}
${HEAD}
${LIT}
uniform sampler2D uPond, uRefl; uniform float uPondOn, uReflOn; uniform mat4 uReflM; uniform vec2 uFlow; uniform vec3 uDeep, uShal; uniform float uFoam, uStarry, uAmp; uniform vec4 uRing[3], uWake; varying vec3 vW, vSlope; varying float vH;
void main() {
  if (hidden(vW)) discard; vec2 p = vW.xz + uFlow * uClock11, q = p * 26. + uClock11 * vec2(.7, -.4); float a = f11(q), b = f11(q + vec2(.35, 0.)), d = f11(q + vec2(0., .35)); vec2 tilt = vSlope.xy; float hit = 0.; if (uPondOn > .5) { vec2 at = vW.xz * .5 + .5; const float e = 1. / 256.; hit = texture2D(uPond, at).r; tilt += 64. * vec2(texture2D(uPond, at + vec2(e, 0.)).r - texture2D(uPond, at - vec2(e, 0.)).r, texture2D(uPond, at + vec2(0., e)).r - texture2D(uPond, at - vec2(0., e)).r); }
  vec3 n = normalize(vec3(-tilt.x - (b - a) * .55, 1., -tilt.y - (d - a) * .55)), v = normalize(cameraPosition - vW), r = reflect(-v, n);
  float F = .06 + .94 * pow(1. - max(dot(n, v), 0.), 3.4); vec3 c = mix(uDeep, uShal, clamp(.5 + vH / max(uAmp, .001) * .45, 0., 1.)) * (.35 + lit11(vW, n) * .75); vec3 over = sky11(r); if (uReflOn > .01) { vec4 m = uReflM * vec4(vW.x, vW.y, vW.z, 1.); vec4 k = texture2D(uRefl, m.xy / m.w + (tilt * .55 + vec2(b - a, d - a) * .16) * vec2(.050, -.070)); over = mix(over, -log(1. - min(k.rgb, vec3(.965))) * .92, k.a * uReflOn); F = mix(F, F * .75 + .16, k.a * uReflOn); } c += over * F * 1.25 + uSunC * (pow(max(dot(r, uSunN), 0.), 90.) * 1.8 + pow(max(dot(r, uSunN), 0.), 9.) * .16) * sunny(vW, vec3(0., 1., 0.));
  vec2 g = p / vec2(.0165, -.0285); vec2 t = text(g + 500., dFdx(g), dFdy(g), 981., .18); float ink = t.x * (1. + .4 * t.y), foam = smoothstep(.62, .95, f11(p * 15. + a) + vH / max(uAmp, .001) * .16) * uFoam + smoothstep(.012, .042, hit) * .60;
  for (int i = 0; i < 3; i++) { float l = length(vW.xz - uRing[i].xy), x = l - uRing[i].z * .34; foam += uRing[i].w * (exp(-x * x * 1400.) * exp(-uRing[i].z * 1.0) + exp(-l * l * 60.) * exp(-uRing[i].z * .7) * 1.2); }
  if (uWake.w > .001) { vec2 e = vW.xz - uWake.xy; float cs = cos(uWake.z), sn = sin(uWake.z), al = e.x * cs - e.y * sn, ac = abs(e.x * sn + e.y * cs), bk = -al; foam += uWake.w * step(0., bk) * (exp(-pow((ac - bk * .22) / (.010 + .03 * bk), 2.)) + exp(-pow(ac / (.028 + .05 * bk), 2.)) * .8) * exp(-bk * 1.9); }
  c = c * (.62 + .85 * ink) + sky11(vec3(0., 1., 0.)) * ink * .10; c = mix(c, (lit11(vW, vec3(0., 1., 0.)) + .10) * vec3(.93, .97, 1.), clamp(foam * (.45 + .9 * a), 0., 1.) * (.50 + .60 * ink));
  if (uStarry > .001) { vec2 u = (vW.xz + n.xz * .05) * 34., i = floor(u), f = fract(u) - .5; float k = h11(i), l = length((f - vec2(h11(i + 3.) - .5, h11(i + 9.) - .5) * .6) * vec2(1.9, 1.)); c += uStarry * vec3(.75, .86, 1.) * step(.80, k) * exp(-l * l * 90.) * (.5 + .5 * sin(uClock11 * (1. + 3. * k) + k * 60.)) * 1.5; }
  gl_FragColor = vec4(film(edge11(c, vW)) * uDip, uShow11 * smoothstep(.982, .945, length(vW.xz)));
}`;

// Everything soft: cloud, spray, flame, bubbles, sparks, stars.
const PUFF_VERT = /* glsl */ `
${HEAD}
attribute vec4 iAt, iTint; attribute vec2 iKind; varying vec2 q; varying vec4 vTint; varying vec2 vKind; varying vec3 vW;
void main() {
  q = position.xy * 2.; vTint = iTint; vKind = iKind; vec3 f = normalize(cameraPosition - iAt.xyz), s = normalize(cross(vec3(0., 1., 0.), f)), u = cross(f, s); vW = iAt.xyz; vec3 at = iAt.xyz + (s * q.x + u * q.y * (iKind.x > 2.5 && iKind.x < 3.5 ? 1.7 : 1.)) * iAt.w;
  bool gone = iTint.a < .004 || (iKind.y > 5. ? doorway(iAt.xyz) * uSide < 0. : hidden(iAt.xyz)); vKind.y = mod(iKind.y, 10.); gl_Position = gone ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(at, 1.);
}`;
const PUFF_FRAG = /* glsl */ `
${TEXT}
${HEAD}
${LIT}
varying vec2 q; varying vec4 vTint; varying vec2 vKind; varying vec3 vW;
void main() {
  float d = length(q); if (d > 1.) discard; float k = floor(vKind.x + .5), l = vKind.y; vec3 c = vTint.rgb; float a = vTint.a, out_ = 1.;
  if (k < .5) { vec2 m = q * 1.8 + l * 40. + vec2(uClock11 * .10, uClock11 * .05); float b = f11(m), e = f11(m + vec2(-.25, .3)); a *= pow(1. - d, 1.15) * smoothstep(.20, .62, b + .15 * (1. - d)); vec3 n = normalize(vec3((b - e) * 5. + q.x * .4, .7 + q.y * .5, .5)); vec2 t = text(gl_FragCoord.xy / vec2(9., 15.), vec2(1. / 9., 0.), vec2(0., 1. / 15.), 991., .1); c = film(c * (uSunC * (.32 + .55 * max(dot(n, uSunN), 0.)) + uSkyC + uFarC * .25) * (.82 + .45 * t.x)); }   // cloud, spray, smoke
  else if (k < 1.5) { a *= exp(-d * d * 5.) * (1. - d); out_ = 0.; }                                                           // a glow
  else if (k < 2.5) { a *= smoothstep(1., .5, d); }                                                                             // a speck
  else if (k < 3.5) { vec2 p = q; p.x *= 1. + max(p.y, -.4) * 1.3; float w = f11(vec2(p.x * 2.2 + l * 9., p.y * 1.6 - uClock11 * 2.4 + l * 30.)); float f = smoothstep(.95, .10, length(p * vec2(1.15, .9)) + (w - .5) * .85); c = mix(vec3(1., .20, .03), vec3(1., .80, .34), f) * f * 1.6; a *= f; out_ = .15; }   // fire
  else { float w = abs(d - .72); a *= smoothstep(.22, .0, w) * .8 + .5 * exp(-dot(q - vec2(-.3, .35), q - vec2(-.3, .35)) * 26.); }     // a bubble
  gl_FragColor = vec4(c * a * uDip * uShow11, a * out_ * uShow11);
}`;
const SOFT = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

// ---- shapes, each with its colour. gloss over 1.5 means it shines by itself
export const paint = (g, colour, gloss = 0.1, mark) => {
  const geo = g.index ? g.toNonIndexed() : g;
  const n = geo.attributes.position.count;
  const ink = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const c = typeof colour === 'function' ? colour(geo.attributes.position.getX(i), geo.attributes.position.getY(i), geo.attributes.position.getZ(i)) : colour; ink.set([c[0], c[1], c[2], c[3] ?? gloss], i * 4); }
  geo.setAttribute('aInk', new THREE.BufferAttribute(ink, 4));
  const m = new Float32Array(n * 3);
  if (mark) for (let i = 0; i < n; i++) { const uv = geo.attributes.uv; m.set([(uv.getX(i) * 2 - 1) * (mark.wide ?? 2.1), (uv.getY(i) * 2 - 1) * (mark.tall ?? 1), mark.kind ?? 1], i * 3); }
  geo.setAttribute('aMark', new THREE.BufferAttribute(m, 3));
  return geo;
};
export const join = (list) => {
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['aInk', 4], ['aMark', 3]]) {
    const a = new Float32Array(list.reduce((s, g) => s + g.attributes.position.count, 0) * size);
    let at = 0;
    for (const g of list) { a.set(g.attributes[name].array.subarray(0, g.attributes.position.count * size), at); at += g.attributes.position.count * size; }
    out.setAttribute(name, new THREE.BufferAttribute(a, size));
  }
  return out;
};
export const move = (g, [x, y, z], [a, b, c] = [0, 0, 0], s = 1) => g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(a, b, c, 'YXZ')), Array.isArray(s) ? V(...s) : V(s, s, s)));
export const box = (w, h, d, at, colour, gloss, turn, mark) => paint(move(new THREE.BoxGeometry(w, h, d), at, turn), colour, gloss, mark);
export const ball = (r, at, colour, gloss, s, n = 14) => paint(move(new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)), at, [0, 0, 0], s), colour, gloss);
export const pipe = (points, r, colour, gloss, n = 24, sides = 7) => paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), n, r, sides), colour, gloss);
export const rod = (a, b, r0, r1, colour, gloss, sides = 9) => { const [p, q] = [V(...a), V(...b)]; const g = new THREE.CylinderGeometry(r1, r0, p.distanceTo(q), sides).translate(0, p.distanceTo(q) / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize())).translate(...a); return paint(g, colour, gloss); };
export const lathe = (pts, n, colour, gloss, at = [0, 0, 0], turn, s) => paint(move(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), n), at, turn, s), colour, gloss);
export const sheet = (f, nu, nv, colour, gloss, mark) => { // any surface: f(u, v) says where
  const g = new THREE.PlaneGeometry(1, 1, nu, nv);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...f(g.attributes.uv.getX(i), g.attributes.uv.getY(i)));
  g.computeVertexNormals();
  return paint(g, colour, gloss, mark);
};

// A round piece of the world. high(x, z) and look(x, z, height, steepness).
export function ground(high, look, nr = 64, na = 168) {
  const g = new THREE.BufferGeometry();
  const at = (r, a) => { const [x, z] = [r * Math.cos(a), r * Math.sin(a)]; return [x, LEVEL + 0.0006 + high(x, z) * dome(r), z]; };
  const [pos, nor, ink, idx] = [[], [], [], []];
  for (let i = 0; i <= nr; i++) for (let k = 0; k <= na; k++) {
    const r = 0.985 * (i / nr);
    const a = (k / na) * Math.PI * 2;
    const p = at(r, a);
    const e = 0.006;
    const f = (x, z) => LEVEL + high(x, z) * dome(Math.hypot(x, z));
    const n = V(f(p[0] - e, p[2]) - f(p[0] + e, p[2]), 2 * e, f(p[0], p[2] - e) - f(p[0], p[2] + e)).normalize();
    pos.push(...p); nor.push(n.x, n.y, n.z);
    const c = look(p[0], p[2], p[1], n.y);
    ink.push(c[0], c[1], c[2], c[3] ?? 0.04);
  }
  for (let i = 0; i < nr; i++) for (let k = 0; k < na; k++) { const a = i * (na + 1) + k; idx.push(a, a + 1, a + na + 1, a + 1, a + na + 2, a + na + 1); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('aInk', new THREE.BufferAttribute(new Float32Array(ink), 4));
  g.setIndex(idx);
  return g;
}
export const PINE = () => join([rod([0, 0, 0], [0, 0.3, 0], 0.05, 0.04, [0.20, 0.13, 0.08], 0.02, 5), ...[[0.18, 0.36, 0.42], [0.42, 0.29, 0.36], [0.64, 0.20, 0.36]].map(([y, r, h]) => paint(new THREE.ConeGeometry(r, h, 9).translate(0, y + h / 2, 0), [1, 1, 1], 0.03))]);
export const BUSH = () => { const g = new THREE.IcosahedronGeometry(1, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 0.72 + 0.5 * luck(Math.round(p.getX(i) * 5), Math.round(p.getY(i) * 5) + Math.round(p.getZ(i) * 5) * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return paint(g, [1, 1, 1], 0.03); };

// One world: its things, its light, and the shadows in it.
export class World {
  constructor(kit) {
    this.kit = kit;
    this.group = new THREE.Group();
    this.group.visible = false;
    kit.group.add(this.group);
    this.dark = new THREE.Scene();
    this.own = { uSide: { value: 1 }, uSunN: { value: V(0.3, 0.8, 0.5).normalize() }, uSunC: { value: new THREE.Color(1, 1, 1) }, uSkyC: { value: new THREE.Color(0.3, 0.3, 0.3) }, uFarC: { value: new THREE.Color(0.4, 0.4, 0.4) }, uFire: { value: new THREE.Vector4(0, 0, 0, 0) }, uFog11: { value: new THREE.Vector4(0, 0, 0, 0) }, uWet: { value: 0 }, uMapN: { value: null }, uMatN: { value: [0, 1, 2].map(() => new THREE.Matrix4()) } };
    this.fast = []; // whatever else is in a hurry
    this.focus = V(0, 0.2, 0);
    this.heroes = [];
    this.puffs = null;
  }

  weather({ sun, sunc, sky, far, fog }) {
    const o = this.own;
    if (sun) o.uSunN.value.set(...sun).normalize();
    if (sunc) o.uSunC.value.setRGB(...sunc);
    if (sky) o.uSkyC.value.setRGB(...sky);
    if (far) o.uFarC.value.setRGB(...far);
    if (fog) o.uFog11.value.set(...fog);
  }

  shader(vertexShader, fragmentShader, extra = {}, more = {}) {
    return new THREE.ShaderMaterial({ transparent: true, uniforms: { ...this.kit.S.shared, ...this.kit.u, ...this.own, ...extra }, vertexShader, fragmentShader, ...more });
  }

  put(mesh, order = 3, casts = true, to = this.group) {
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    to.add(mesh);
    if (casts) {
      const m = new THREE.ShaderMaterial({ vertexShader: mesh.material.vertexShader, uniforms: mesh.material.uniforms, fragmentShader: 'void main() { gl_FragColor = vec4(1.); }', colorWrite: false, side: THREE.DoubleSide });
      const twin = mesh.isInstancedMesh ? new THREE.InstancedMesh(mesh.geometry, m, mesh.count) : new THREE.Mesh(mesh.geometry, m);
      if (mesh.isInstancedMesh) twin.instanceMatrix = mesh.instanceMatrix;
      twin.frustumCulled = twin.matrixAutoUpdate = false;
      this.dark.add(twin);
      mesh.twin = twin;
    }
    return mesh;
  }

  solid(g, { order = 3, casts = true, cell = 1, sway = 0, to, blend } = {}) {
    return this.put(new THREE.Mesh(g, this.shader(SOLID_VERT, SOLID_FRAG, { uCell11: { value: cell }, uSway: { value: sway } }, { side: THREE.DoubleSide, ...blend })), order, casts, to);
  }

  many(g, list, { order = 3, casts = true, cell = 1, sway = 0 } = {}) { // list of [x, y, z, size, turn, [r, g, b], stretch]
    const m = new THREE.InstancedMesh(g, this.shader(SOLID_VERT, SOLID_FRAG, { uCell11: { value: cell }, uSway: { value: sway } }, { side: THREE.DoubleSide }), list.length);
    const ink = new Float32Array(list.length * 3);
    list.forEach(([x, y, z, s, a = 0, c = [1, 1, 1], tall = 1], i) => { m.setMatrixAt(i, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, 0)), V(s, s * tall, s))); ink.set(c, i * 3); });
    g.setAttribute('iInk', new THREE.InstancedBufferAttribute(ink, 3));
    return this.put(m, order, casts);
  }

  land(high, look, nr, na, deep = 0) { return this.put(new THREE.Mesh(ground(high, look, nr, na), this.shader(LAND_VERT, LAND_FRAG, { uDeep: { value: deep }, uRock: { value: deep ? this.kit.stone() : null } })), 2); }

  sea({ amp = 0.01, top = 0.03, flow = [0, 0], deep = [0.01, 0.06, 0.10], shal = [0.04, 0.24, 0.30], foam = 0.4, starry = 0, only }) { // only: where the water shows, when most of it would be under a hill
    const g = only ? new THREE.PlaneGeometry(only[2], only[3], 40, 40).rotateX(-Math.PI / 2).translate(only[0], 0, only[1]) : new THREE.RingGeometry(0.0001, 0.985, 150, this.kit.small ? 50 : 84).rotateX(-Math.PI / 2);
    const own = { uAmp: { value: amp }, uTop: { value: top }, uFlow: { value: new THREE.Vector2(...flow) }, uDeep: { value: V(...deep) }, uShal: { value: V(...shal) }, uFoam: { value: foam }, uStarry: { value: starry }, uRing: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 9, 0)) }, uWake: { value: new THREE.Vector4(0, 0, 0, 0) }, uPond: { value: null }, uPondOn: { value: 0 }, uRefl: { value: null }, uReflOn: { value: 0 }, uReflM: { value: new THREE.Matrix4() } };
    const m = this.put(new THREE.Mesh(g, this.shader(SEA_VERT, SEA_FRAG, own)), 2, false);
    m.own = own; m.level = LEVEL + top;
    this.pool ??= m;
    return m;
  }

  // Water that is really there. wall: the shore, as a middle and two radii.
  simulate(o) { this.pond = this.kit.pond(o); this.pool.own.uPond = this.pond.texture; this.pool.material.uniforms.uPond = this.pond.texture; this.pool.twin && (this.pool.twin.material.uniforms.uPond = this.pond.texture); this.pool.own.uPondOn.value = 1; return this.pond; }

  hero(outfit, more) {
    const h = this.kit.hero(this, outfit);
    if (more) h.wear(outfit, more);
    this.put(h.mesh, 4);
    this.heroes.push(h);
    return h;
  }

  smoke(max) {
    const quad = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = quad.index; g.setAttribute('position', quad.attributes.position);
    const a = [['iAt', 4], ['iTint', 4], ['iKind', 2]].map(([k, n]) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; });
    g.instanceCount = max;
    this.puffs = { a, max, n: 0, mesh: this.put(new THREE.Mesh(g, this.shader(PUFF_VERT, PUFF_FRAG, {}, SOFT)), 8, false) };
  }

  // kind: 0 cloud, 1 glow, 2 speck, 3 flame, 4 bubble
  puff(x, y, z, size, [r, g, b], a, kind = 0, luck = 0) {
    const p = this.puffs;
    if (p.n >= p.max || a < 0.004) return;
    p.a[0].array.set([x, y, z, size], p.n * 4); p.a[1].array.set([r, g, b, a], p.n * 4); p.a[2].array.set([kind, luck], p.n * 2); p.n++;
  }

  begin() { if (this.puffs) this.puffs.n = 0; }

  end() {
    const p = this.puffs;
    if (!p) return;
    for (let i = p.n; i < p.max; i++) p.a[1].array[i * 4 + 3] = 0;
    for (const a of p.a) a.needsUpdate = true;
  }
}
