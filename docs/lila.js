// The stage for the stories: a mandala that never holds still, and the weather. The gods themselves are in gods.js.
// What happens, and when, is in yugas.js. This only draws it.
import * as THREE from 'three';
import { TEXT } from './glyphs.js';
import * as tale from './yugas.js';
import { God, Stars, NAMES } from './gods.js';
import { clamp, ease } from './night_drive.js';

const TAU = Math.PI * 2;
const LEVEL = 0.0085;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const RINGS = 5;
// How many of each. A few petals are a blessing. Nine hundred are a mess.
const MANY = { stars: 380, spray: 230, rain: 420, petals: 130, embers: 300, clouds: 240, road: 210, army: 620, ring: 300, galaxy: 560, lamps: 186 };
const KINDS = ['none', 'stars', 'spray', 'rain', 'petals', 'embers', 'clouds', 'road', 'army', 'ring', 'galaxy', 'lamps'];
const is = (kind) => `uKind == ${KINDS.indexOf(kind)}`;

const COLOUR = /* glsl */ `
#define TAU 6.2831853
vec3 hue(float h) { return .5 + .5 * cos(TAU * (h + vec3(0., .33, .67))); }
float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }`;

// How high the ground stands here. The river has walls, when it has to.
const SWELL = /* glsl */ `
uniform float uClock8; uniform vec4 uSwell; uniform vec4 uRing8[${RINGS}];
float sq8(float x) { return x * x; }
float swell(vec2 w) {
  float r = length(w), a = atan(w.y, w.x), t = uClock8;
  float h = uSwell.x * (.55 * sin(r * 17. - t * 2.4 + 2. * a) + .40 * sin(w.x * 8. + t * 1.9) * cos(w.y * 7. - t * 1.4) + .25 * sin(r * 31. + t * 3.1 - 3. * a));
  h -= uSwell.z * .10 * exp(-r * r * 9.);
  h += uSwell.y * mix(.20, .10, step(w.y, 0.)) * smoothstep(.10, .32, abs(w.y + .02)) * (.8 + .2 * sin(w.x * 9. + t * 2.));
  h += uSwell.w * (.075 * smoothstep(.60, .34, r) + .070 * exp(-sq8((r - .57) / .075)) * (.45 + .55 * abs(cos(a * 6. + .15 * t))) + .035 * exp(-sq8((r - .76) / .07)) * abs(sin(a * 6. + .15 * t)));
  for (int i = 0; i < ${RINGS}; i++) { vec4 q = uRing8[i]; float d = length(w - q.xy) - .46 * q.z; h += q.w * smoothstep(0., .5, q.z) * .040 * cos(d * 42.) * exp(-d * d * 90.) * exp(-q.z * 1.9); }
  return h * smoothstep(1., .84, r);
}`;

const GROUND_VERT = /* glsl */ `
${SWELL}
uniform float uLaid8;
varying vec3 vW, vUp; varying float vH;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.); vec2 p = vec2(w.x, -w.z), e = vec2(.012, 0.); float up = smoothstep(.6, 1., uLaid8);
  float h = swell(p) * up; vH = h; vUp = vec3((swell(p - e.xy) - swell(p + e.xy)) * up, .024, -(swell(p - e.yx) - swell(p + e.yx)) * up); w.y += h; vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const GROUND_FRAG = /* glsl */ `
${TEXT}
${COLOUR}
uniform float uClock8, uTurn8, uSpin8, uShow8, uLaid8, uMix8, uTrip8, uShadow8;
uniform vec2 uNeedle8;
uniform vec4 uSwell;
uniform vec3 uGroundA[2], uGroundB[2], uGroundC[2];
uniform vec4 uShape[2];     // petals, flow, winding, water
varying vec3 vW, vUp; varying float vH;
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec2 along(vec2 p, vec2 dx, vec2 dy, float rowH, float charW, float seed, float wordy) {
  float r = length(p), row = floor(r / rowH), mid = (row + .5) * rowH, n = max(3., floor(TAU * mid / charW));
  vec2 tang = vec2(-p.y, p.x) / max(r * r, 1e-4) / TAU * n, rad = p / max(r, 1e-3) / rowH;
  return text(vec2(fract(atan(p.y, p.x) / TAU) * n, row + 1. - fract(r / rowH)), vec2(dot(tang, dx), dot(rad, dx)), vec2(dot(tang, dy), dot(rad, dy)), seed, wordy);
}
// Petals inside petals inside petals. It opens for as long as you look at it.
vec3 mandala(vec2 p, int k, float lift) {
  vec4 s = uShape[k];
  vec2 q = p + (.010 + .045 * s.w) * vec2(sin(p.y * 13. + uClock8 * 1.3 + 3. * sin(p.x * 5.)), cos(p.x * 11. - uClock8 * 1.1 + 2. * sin(p.y * 7.)));
  float r = length(q), deep = log(r * 1.7 + .06) * 2.3 - uClock8 * s.y;
  float a = atan(q.y, q.x) + s.z * r + .10 * sin(uClock8 * .5 + r * 5.);
  float row = floor(deep), v = fract(deep);
  float u = abs(fract(a * s.x / TAU + .5 * mod(row, 2.)) - .5) * 2.;
  float tip = 1. - .66 * u * u, inside = smoothstep(.035, -.035, v - tip), rim = exp(-sq((v - tip) / .055)), vein = exp(-sq(u / .10)) * inside;
  float h = row * .19 + .30 * u + .34 * v + uClock8 * .045;
  vec3 c = mix(uGroundA[k], uGroundB[k], .5 + .5 * cos(TAU * h));
  c += uGroundC[k] * pow(.5 + .5 * cos(TAU * (h * 1.5 + .2)), 7.) * .75;
  c = mix(uGroundA[k] * .55, c, inside) + uGroundC[k] * (rim * (.66 + .11 * uKick) + .22 * vein);
  c *= .72 + .60 * hue(h * .8 + r * .7 - uClock8 * .07);                 // oil on water
  float foam = smoothstep(.25, 1., lift);
  c = mix(c, c * (.55 + .30 * lift), s.w * .7) + (uGroundB[k] * .7 + .16) * foam * foam * s.w * .8;
  return c;
}
void main() {
  vec2 w = vec2(vW.x, -vW.z), wx = dFdx(w), wy = dFdy(w);
  float r = length(w), th = atan(w.y, w.x);
  // dry: plain vinyl, and a small lotus in the middle
  vec2 v = rot(w, -uSpin8), vx = rot(wx, -uSpin8), vy = rot(wy, -uSpin8), t = along(v, vx, vy, .0435, .0245, 801., .34);
  float groove = 1. - .7 * smoothstep(.72, 1., abs(fract(r / .0435) - .5) * 2.);
  float sheen = pow(abs(cos(th - 1.05)), 16.) + .8 * pow(abs(cos(th + .72)), 20.);
  vec3 vinyl = vec3(.040, .032, .062) * groove * (1. + 1.4 * sheen) + (.10 + t.x) * mix(vec3(.80, .42, .10), vec3(.44, .22, .80), step(0., w.x)) * sheen * .60 * groove + t.x * vec3(.17, .13, .24) * (.7 + .5 * t.y);
  if (r < .24) {
    vec2 lt = along(v, vx, vy, .034, .022, 803., .5);
    float va = atan(v.y, v.x), px = length(wx) + length(wy), lotus = 9.;
    vec3 paper = vec3(.13, .04, .22);
    for (int i = 0; i < 4; i++) {
      float R = .205 - .044 * float(i), n = 16. - 4. * float(min(i, 2)), e = abs(fract(va * n / TAU + .5 * float(i & 1)) - .5) * 2., d = r - R * (1. - .20 * e * e);
      paper = mix(paper, i == 0 ? vec3(.80, .20, .34) : i == 1 ? vec3(.95, .56, .14) : i == 2 ? vec3(.12, .42, .58) : vec3(.96, .84, .52), smoothstep(px, -px, d));
      lotus = min(lotus, abs(d));
    }
    paper = mix(paper, vec3(1., .82, .36), smoothstep(.0032 + px, .0032 - px, lotus));
    paper = mix(paper, vec3(.05), smoothstep(.016, .013, r));
    vinyl = mix(vinyl, paper * (.52 + .70 * lt.x), smoothstep(.232, .226, r));
  }
  // and then you are looking into it
  vec2 p = rot(w, -uTurn8), px2 = rot(wx, -uTurn8), py2 = rot(wy, -uTurn8), g = along(p, px2, py2, .0435, .0245, 807., .30);
  float lift = clamp(vH / max(uSwell.x + .12 * uSwell.y, .008), -1., 1.);
  { vec2 f = w - vec2(uFinger.x, -uFinger.z); float m = uFinger.w * exp(-dot(f, f) * 22.); p += rot(f, -uTurn8) * m * .9 * sin(uClock8 * 5. - length(f) * 40.) * .35; lift += m * .4; }   // it bends towards you
  // four looks at every spot, so that not even the finest petals flicker, and one floor becomes the next like a tide going out
  float tide = smoothstep(0., 1., uMix8 * 1.7 - .7 * r); vec3 c = vec3(0.);
  for (int i = 0; i < 4; i++) {
    vec2 j = vec2(i == 0 ? -.125 : i == 1 ? .375 : i == 2 ? .125 : -.375, i == 0 ? -.375 : i == 1 ? -.125 : i == 2 ? .375 : .125), at = p + px2 * j.x * 1.5 + py2 * j.y * 1.5;
    c += tide < .002 ? mandala(at, 0, lift) : tide > .998 ? mandala(at, 1, lift) : mix(mandala(at, 0, lift), mandala(at, 1, lift), tide);
  }
  c *= .25;
  c *= .62 + .92 * g.x + .25 * g.x * g.y;
  vec3 N = normalize(vUp);
  vec3 eye = normalize(cameraPosition - vW), m = reflect(-eye, N);
  c += pow(max(dot(m, normalize(uMoon - vW)), 0.), 30.) * uLampLight * 1.2 + pow(1. - max(dot(N, eye), 0.), 4.) * hue(uClock8 * .06 + r) * .35;
  c *= (.60 + .40 * smoothstep(1., .9, r)) * (1. + .25 * uFlash) * mix(1., mix(.38, 1., shade(vW, vec3(0., 1., 0.))), uShadow8);
  float rag = .035 * sin(th * 5. + r * 9.) + .014 * sin(th * 23.);
  float k = uLaid8 * 2.3 - length(w - uNeedle8) + rag;
  vec3 col = mix(vinyl, c, smoothstep(0., .012, k) * step(.002, uLaid8));
  col += hue(th * .5 + uTime * .3) * exp(-sq(k / .020)) * smoothstep(0., .05, uLaid8) * step(uLaid8, .995) * (.6 + 1.1 * g.x);
  gl_FragColor = vec4(col * uDip, uShow8);
}`;

const DUST_VERT = /* glsl */ `
attribute vec4 iSeed; uniform int uKind; uniform float uClock8, uAmt, uB, uPulse8, uTurn8, uHue8, uKick; uniform vec4 uFinger;
varying vec2 vQ; varying vec4 vC; varying float vShape, vCode;
${COLOUR.replace('float grain', 'float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nfloat grain')}
void main() {
  vec4 s = iSeed; int id = gl_InstanceID; float t = uClock8, k; vec3 P = vec3(0., -9., 0.); vec2 size = vec2(.02); float spin = 0., a = s.x * TAU; vec4 c = vec4(1.); vShape = 0.; vCode = 42.;
  if (${is('stars')}) {
    float r = .94 * sqrt(s.y); P = vec3(r * cos(a + t * .05), .05 + 1.25 * s.z * s.z, r * sin(a + t * .05)); size = vec2(.010 + .026 * s.w * s.w);
    c = vec4(mix(vec3(1., .94, .80), hue(uHue8 + s.w * .5), .55), .35 + .65 * pow(.5 + .5 * sin(t * (1. + 3. * s.w) + s.x * 90.), 2.)); vShape = 1.;
  } else if (${is('spray')}) {
    k = fract(s.y + t * (.28 + .30 * s.w)); float r = .22 + .74 * s.z; a += t * .55 + r * 3.; P = vec3(r * cos(a), .03 + (.10 + .24 * s.w) * 4. * k * (1. - k), r * sin(a)); size = vec2(.009 + .013 * s.w);
    c = vec4(mix(vec3(.80, .92, 1.), vec3(1., .74, .36), step(.72, s.w)), .60 * (1. - k));
  } else if (${is('rain')}) {
    k = fract(s.y - t * (1.4 + .5 * s.w)); float r = .90 * sqrt(s.z); P = vec3(r * cos(a) + .04 * k, 1.35 * k, r * sin(a)); size = vec2(.0035, .080); c = vec4(.62, .80, 1., .50); vShape = 2.;
  } else if (${is('petals')}) {
    k = fract(s.y - t * (.045 + .04 * s.w)); float r = .14 + .78 * sqrt(s.z); a += t * .22 + 2.2 * k; P = vec3(r * cos(a), 1.30 * k + .02, r * sin(a) * .9); size = vec2(.016, .026); spin = t * (1. + 2. * s.w) + s.x * 40.;
    c = vec4(mix(mix(vec3(1., .42, .64), vec3(1., .70, .16), step(.45, s.w)), vec3(1.), step(.86, s.w)), .95 * smoothstep(1., .92, k)); vShape = 3.;
  } else if (${is('embers')}) {
    k = fract(s.y + t * (.12 + .20 * s.w)); float r = .90 * sqrt(s.z); a += t * .12 + k * 1.4; P = vec3(r * cos(a) + .05 * sin(t * 2. + s.w * 30.), 1.25 * k, r * sin(a)); size = vec2(.008 + .018 * s.w * (1. - k));
    c = vec4(mix(vec3(1., .80, .30), vec3(1., .20, .05), k), (1. - k) * (.6 + .4 * sin(t * 13. + s.x * 60.)));
  } else if (${is('clouds')}) {
    if (id > 30) { float r = .92 * sqrt(s.z); P = vec3(r * cos(a + t * .04), .05 + 1.1 * s.y, r * sin(a + t * .04)); size = vec2(.009); c = vec4(1., .82, .5, .5 * (.5 + .5 * sin(t * 2. + s.x * 40.))); }
    else { P = vec3(.80 - 1.6 * fract(s.x + t * .055), .12 + .75 * s.y, -.50 + .5 * s.z); size = vec2(.30, .10) * (.6 + .9 * s.w); c = vec4(mix(vec3(1., .60, .36), vec3(.70, .78, 1.), s.y), .12 * smoothstep(.80, .45, abs(P.x))); }
  } else if (${is('road')}) {
    k = fract(s.x + t * (.35 + .35 * s.w)); P = vec3(.95 - 1.9 * k, .012 + .10 * s.y * s.y, -.7 + 1.35 * s.z); float in_ = step(length(P.xz), 1.);
    if (id > 24) { size = vec2(.0035, .040); c = vec4(1., .74, .36, .42 * in_); vShape = 2.; spin = 1.5708; } else { size = vec2(.10 + .12 * s.w, .05 + .05 * s.w); c = vec4(.92, .56, .28, .07 * in_); }
  } else if (${is('army')}) {
    // seven rings, wound up like a spring, marching. Every one of them is a letter
    float u = s.x * 6.4, ring_ = floor(u), r = .30 + .098 * u; a = u * TAU + t * .16 * (mod(ring_, 2.) < .5 ? 1. : -1.);
    P = vec3(r * cos(a), .034 + .016 * abs(sin(3.14159 * (uB * 6. + ring_ * .5))), r * sin(a)); vec2 f = P.xz - uFinger.xz; float m = uFinger.w * exp(-dot(f, f) * 60.); P.xz += normalize(f + .001) * m * .10; P.y += m * .09;
    size = vec2(.026, .050); c = vec4(mix(vec3(1., .34, .16), vec3(1., .80, .34), step(.62, s.w)), step(r, .97) * smoothstep(ring_ * .22, ring_ * .22 + .6, uB + .6)); vShape = 4.; vCode = floor(33. + s.y * 90.);
  } else if (${is('ring')}) {
    if (id < 48) { a = (float(id) + .5) / 48. * TAU + t * .12; float r = .735 + .012 * uKick; P = vec3(r * cos(a), .72 + r * sin(a), -.26); size = vec2(.036, .064 + .020 * sin(t * 9. + s.x * 60.) + .016 * uKick); spin = a - 1.5708; c = vec4(1., .46, .10, .85); vShape = 5.; }
    else if (id < 144) { a = float(id) / 96. * TAU - t * .12; P = vec3(.672 * cos(a), .72 + .672 * sin(a), -.26); size = vec2(.013); c = vec4(1., .74, .30, .8); }
    else if (id < 230) { a += t * .25; k = fract(s.y + t * (.5 + .6 * s.z)); float r = .70 + .26 * k; P = vec3(r * cos(a), .72 + r * sin(a), -.27); size = vec2(.016 * (1. - .7 * k)); c = vec4(mix(vec3(1., .70, .26), vec3(1., .16, .04), k), .8 * (1. - k)); }
    else { k = fract(s.y + t * .16); float r = sqrt(s.z); P = vec3(r * cos(a), 1.2 * k, r * sin(a)); size = vec2(.012); c = vec4(hue(s.x + t * .1), .7 * (1. - k)); }
  } else if (${is('galaxy')}) {
    float i = 0., n = 14.; for (; i < 7.; i++) { n = 14. + 8. * i; if (float(id) < n) break; id -= int(n); }
    if (i < 7.) { a = (float(id) + .5) / n * TAU + t * (.10 + .04 * i) * (mod(i, 2.) < .5 ? 1. : -1.); float r = (.42 + .125 * i) * (1. + .05 * sin(t * 1.3 + i) + .05 * uKick); P = vec3(r * cos(a), .74 + r * sin(a), -.34); size = vec2(.020 + .012 * mod(i, 3.)); c = vec4(hue(i * .14 - t * .10 + uHue8), .85); vShape = 1.; }
    else { float r = .12 + .90 * s.y; a += t * .5 / (r + .3) + r * 5.; P = vec3(r * cos(a), .03 + .05 * s.x, r * sin(a)); size = vec2(.013); c = vec4(hue(r - t * .12), .8); }
  } else if (${is('lamps')}) {
    float i = 0., n = 12., on = smoothstep(s.y * 4.5, s.y * 4.5 + .5, uB); for (; i < 5.; i++) { n = 12. + 7. * i; if (float(id) < n) break; id -= int(n); }
    if (i < 5.) { a = (float(id) + .5) / n * TAU + uTurn8; float r = .36 + .145 * i; P = vec3(r * cos(a), .034 + .006 * sin(t * 9. + s.z * 60.), r * sin(a)); size = vec2(.022, .036) * (.9 + .2 * sin(t * 11. + s.y * 70.)); c = vec4(1., .60, .18, .9 * on); vShape = 5.; }
    else { k = fract(s.y + t * .035); float r = .35 + .52 * s.z; a += t * .06; P = vec3(r * cos(a), .1 + 1.35 * k, -.20 - .5 * abs(sin(a))); size = vec2(.030, .040); c = vec4(1., .50, .15, .85 * on * smoothstep(0., .12, k) * smoothstep(1., .8, k)); vShape = 5.; }
  }
  c.a *= uAmt; vC = c; vQ = position.xy * 2.;
  vec4 w = vec4(P, 1.); vec3 f = cameraPosition - w.xyz, x = normalize(cross(vec3(0., 1., 0.), f)), y = vShape > 3.5 && vShape < 4.5 ? vec3(0., 1., 0.) : normalize(cross(f, x)); float cs = cos(spin), sn = sin(spin);
  vec2 o = position.xy * size * 2.; o = vec2(cs * o.x - sn * o.y, sn * o.x + cs * o.y);
  w.xyz += x * o.x + y * o.y; gl_Position = c.a < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * w;
}`;
const DUST_FRAG = /* glsl */ `
${TEXT}
uniform float uShow8; varying vec2 vQ; varying vec4 vC; varying float vShape, vCode;
void main() {
  float d = length(vQ), a; vec3 c = vC.rgb;
  if (vShape < .5) a = (1. - d) * (1. - d) * step(d, 1.) * 1.4;
  else if (vShape < 1.5) a = (smoothstep(.5, 0., d) + .7 * exp(-abs(vQ.x) * 16.) * smoothstep(1., 0., abs(vQ.y)) + .7 * exp(-abs(vQ.y) * 16.) * smoothstep(1., 0., abs(vQ.x))) * .8;
  else if (vShape < 2.5) a = smoothstep(1., .3, abs(vQ.x)) * smoothstep(1., .1, abs(vQ.y));
  else if (vShape < 3.5) { a = smoothstep(1., .82, length(vQ * vec2(1. + .5 * vQ.y, 1.))); c *= .65 + .45 * (vQ.y * .5 + .5); }
  else if (vShape < 4.5) { vec2 g = vQ * .5 + .5; a = glyph(vCode, g, dFdx(g), dFdy(g)) * 1.3; }
  else { float y = vQ.y * .5 + .5, wide = .62 * sqrt(max(y, 0.)) * (1. - y) * 2.6; a = smoothstep(wide, wide * .35, abs(vQ.x)) * step(0., y) + .30 * (1. - d) * step(d, 1.); c = mix(vec3(1., .88, .52), c, smoothstep(-.05, .34, abs(vQ.x) + y * .5 - .1)); }
  if (a < .01) discard;
  bool solid = vShape > 2.5 && vShape < 4.5;
  gl_FragColor = vec4(c * uDip * a * vC.a * uShow8, solid ? a * vC.a * uShow8 : 0.);
}`;

const AGE = 0.42; // the part of a change in which a body comes apart, and the part in which the next one comes together

export class Lila {
  constructor(S) {
    this.S = S;
    this.small = Math.min(screen.width, screen.height) < 700;
    this.u = {
      uShow8: { value: 0 }, uLaid8: { value: 0 }, uNeedle8: { value: new THREE.Vector2(0.5, -0.3) }, uClock8: { value: 0 }, uTurn8: { value: 0 }, uSpin8: { value: 0 }, uMix8: { value: 0 }, uShadow8: { value: 0 }, uTrip8: { value: 1 }, uPulse8: { value: 0 },
      uSwell: { value: new THREE.Vector4() }, uRing8: { value: Array.from({ length: RINGS }, () => new THREE.Vector4(9, 9, 9, 0)) },
      uGroundA: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uGroundB: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uGroundC: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uShape: { value: [new THREE.Vector4(8, 0, 0, 0), new THREE.Vector4(8, 0, 0, 0)] },
    };
    this.group = new THREE.Group();
    this.group.visible = false;
    S.scene.add(this.group);
    this.gods = Object.fromEntries(NAMES.map((n) => [n, new God(this, n)]));
    this.buildGround();
    this.buildDust();
    this.buildArrows();
    this.stories = tale.STORIES;
    this.stars = new Stars(this, this.small ? 60000 : 190000);
  }

  shader(vertexShader, fragmentShader, extra = {}, more = {}) {
    return new THREE.ShaderMaterial({ transparent: true, uniforms: { ...this.S.shared, ...this.u, ...extra }, vertexShader, fragmentShader, ...more });
  }

  add(mesh, order) {
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    this.group.add(mesh);
    return mesh;
  }

  buildGround() {
    const [rows, around] = this.small ? [44, 110] : [70, 168];
    const pos = [];
    const idx = [];
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= around; j++) {
        const [r, a] = [i / rows, (TAU * j) / around];
        pos.push(r * Math.cos(a), LEVEL - 0.001, r * Math.sin(a));
        if (i && j) { const k = i * (around + 1) + j; idx.push(k, k - 1, k - around - 1, k - 1, k - around - 2, k - around - 1); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    this.ground = this.add(new THREE.Mesh(g, this.shader(GROUND_VERT, GROUND_FRAG, { uFidget: { value: 0 } }, { side: THREE.DoubleSide })), 1);
  }

  // They are fetched when somebody picks the record, in the order they are needed.
  fetch() {
    if (this.asked) return this.asked;
    const who = [...new Set(tale.STORIES.flatMap((s) => Object.keys(s.cast)))];
    const next = async () => {
      while (who.length) {
        const god = this.gods[who.shift()];
        await god.load(this.small).then(() => this.S.gl.compileAsync(this.group, this.S.camera, this.S.scene)).catch((e) => console.warn(e.message));
      }
    };
    return (this.asked = Promise.all([next(), next(), next()]));
  }

  buildDust() {
    const quad = new THREE.PlaneGeometry(1, 1);
    const many = 620;
    this.share = this.S.calm ? 0.4 : this.small ? 0.6 : 1;
    let seed = 71;
    const roll = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
    const seeds = new Float32Array(Array.from({ length: many * 4 }, roll));
    const make = (order) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = quad.index;
      g.setAttribute('position', quad.attributes.position);
      g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(seeds, 4));
      g.instanceCount = many;
      const own = { uKind: { value: 0 }, uAmt: { value: 0 }, uB: { value: 0 }, uHue8: { value: 0 } };
      const mesh = this.add(new THREE.Mesh(g, this.shader(DUST_VERT, DUST_FRAG, own, { depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })), order);
      return { mesh, own };
    };
    this.dust = [make(7), make(7.1)];
    this.lamps = make(5.4);
    this.lamps.mesh.geometry.instanceCount = MANY.lamps;
  }

  buildArrows() {
    const S = this.S;
    const shaft = new THREE.MeshBasicMaterial({ color: 0xffd27a });
    this.arrows = Array.from({ length: 14 }, () => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.15, 6).rotateZ(Math.PI / 2), shaft), new THREE.Mesh(new THREE.ConeGeometry(0.010, 0.034, 8).rotateZ(-Math.PI / 2).translate(0.088, 0, 0), shaft));
      this.group.add(g);
      g.visible = false;
      const tail = S.halo([1, 0.62, 0.2], 0.16, V(0, 0, 0), this.group, 0);
      tail.renderOrder = 8;
      return { g, tail };
    });
    this.burst = S.halo([1, 0.75, 0.35], 1, V(0, 0, 0), this.group, 0);
    this.burst.renderOrder = 8;
  }

  // ---------------------------------------------------------------- one frame

  step({ dt, on, s, bye, time, away, show, turn, kick, needle }) {
    const { S, u } = this;
    this.group.visible = show > 0.002;
    if (!this.group.visible) {
      if (this.lit) S.darkroom.trip = 0;
      this.lit = false;
      return;
    }
    this.lit = true;
    if (dt < 0.099) this.pace = (this.pace ?? 0.016) * 0.97 + dt * 0.03; // how fast is this computer?
    if (on) {
      this.fetch();
      // The player tells the time in little jumps. Water does not flow in little jumps.
      const real = time + bye;
      const off = real - (this.clock ?? -99);
      if (Math.abs(off) > 0.5) this.clock = real;
      else if (real === this.heard) this.clock += off * Math.min(1, dt * 3);
      else this.clock += dt * (1 + clamp(off * 0.8, -0.05, 0.05));
      this.heard = real;
      this.laid = tale.laid(s, bye);
    }
    const T = this.clock ?? 0;
    const gone = 1 - away * away * (3 - 2 * away);
    const laid = (this.laid ?? 0) * gone;
    const here = (this.here = show * clamp(laid * 1.5 - 0.3));
    const calm = S.calm;
    const pulse = Math.max(0, (T - tale.FIRST) / tale.PULSE);
    u.uShow8.value = show;
    u.uLaid8.value = laid;
    u.uNeedle8.value.set(...needle);
    u.uClock8.value = calm ? T * 0.35 : T;
    u.uTurn8.value = tale.spin(T);
    u.uSpin8.value = turn;
    u.uPulse8.value = calm ? 0.5 : pulse % 1;
    const trip = tale.trip(T) * (calm ? 0.25 : 1);
    u.uTrip8.value = trip;
    S.darkroom.trip = calm ? 0 : trip * here;

    const now = tale.telling(T);
    const slot = [null, null];
    for (const t of now) if (!slot[t.i % 2] || slot[t.i % 2].w < t.w) slot[t.i % 2] = t;
    const swell = [0, 0, 0];
    const total = (slot[0]?.w ?? 0) + (slot[1]?.w ?? 0) || 1;
    u.uMix8.value = (slot[1]?.w ?? 0) / total;
    const sky = [[0, 0, 0], [0, 0, 0]];
    let [lamps, lampB, bed] = [0, 0, 0];
    slot.forEach((t, k) => {
      const d = this.dust[k];
      d.own.uAmt.value = 0;
      if (t) {
        const story = tale.STORIES[t.i];
        const { a, b, c, petals, flow, wind, water, wave, part = 0, bed: soft = 0 } = story.ground;
        bed += soft * t.w / total;
        u.uGroundA.value[k].set(...a);
        u.uGroundB.value[k].set(...b);
        u.uGroundC.value[k].set(...c);
        u.uShape.value[k].set(petals, flow, wind, water);
        const share = t.w / total;
        swell[0] += wave * share;
        swell[1] += part * share * ease(0, 1.6, t.b);
        swell[2] += (wind > 1 && water > 0.5 ? 1 : 0) * share;
        story.sky.forEach((c_, i) => c_.forEach((v, j) => (sky[i][j] += v * share)));
        d.own.uKind.value = KINDS.indexOf(story.dust[0]);
        d.mesh.geometry.instanceCount = Math.round(MANY[story.dust[0]] * (['ring', 'galaxy'].includes(story.dust[0]) ? 1 : this.share)); // those two are patterns: all or nothing
        d.own.uAmt.value = story.dust[1] * t.w * here;
        d.own.uB.value = t.b;
        d.own.uHue8.value = story.hue;
        if (story.lamps && t.w * story.lamps > lamps) [lamps, lampB] = [t.w * story.lamps, t.b];
      }
      d.mesh.visible = d.own.uAmt.value > 0.004;
    });
    u.uSwell.value.set(swell[0] * (calm ? 0.4 : 1), swell[1], swell[2], bed);
    this.lamps.own.uKind.value = KINDS.indexOf('lamps');
    this.lamps.own.uAmt.value = lamps * here;
    this.lamps.own.uB.value = lampB;
    this.lamps.mesh.visible = lamps * here > 0.004;

    const change = this.play(T, here);
    this.shoot(now, here);
    // rings on the water: one when somebody new is finished, and yours
    const f = S.finger();
    if (f.w > 0.5 && Math.hypot(f.vx, f.vy) > 0.25 && T - (this.dipped ?? -9) > 0.28) {
      this.dipped = T;
      this.mine = [f.x, f.y];
    }
    if (T < (this.dipped ?? 0)) this.dipped = -9;
    u.uRing8.value.forEach((v, i) => {
      if (i === 0) return v.set(...(this.mine ?? [9, 9]), clamp(T - (this.dipped ?? -9), 0, 9), this.mine ? 1 : 0);
      const since = change ? (change.way - 1) * tale.PASS * tale.BAR - (i - 1) * tale.PULSE : -1;
      return since < 0 ? v.set(9, 9, 9, 0) : v.set(0, 0, since, 1.0 / i);
    });

    // the room goes with them
    const drift = calm ? 0 : T;
    const wash = (c, k) => c.map((v, j) => v * (0.16 + 0.05 * kick + 0.05 * Math.sin(drift * 0.23 + j * 2.1 + k * 3)) * here);
    S.shared.uWash.value.setRGB(...wash(sky[0], 0));
    S.shared.uWash2.value.setRGB(...wash(sky[1], 1));
    // a soft light while they are changing, and a warm one when it is done
    const glow = change ? 0.10 * Math.sin(Math.PI * clamp(change.way)) + (change.way >= 1 ? 0.30 * ease(0, 0.14, (change.way - 1) * tale.PASS * tale.BAR) * Math.exp(-(change.way - 1) * tale.PASS * tale.BAR * 2.2) : 0) : 0;
    S.shared.uFlash.value = (calm ? 0.3 * glow : 0.45 * tale.storm(T) + glow) * here;
  }

  // Everybody who is on, where they stand, and which of them the stars are being.
  play(T, here) {
    const bar = tale.barOf(T);
    const change = tale.passage(T);
    const { STORIES } = tale;
    const way = change ? change.way : 0;
    const round = tale.turning(bar);
    const [old, next] = change ? [change.next - 1, change.next] : [STORIES.length - 1, null];
    const [c, s] = [Math.cos(round), Math.sin(round)];
    const place = ({ size, x = 0, y = 0, z = 0, turn = 0, tip = 0, nod = 0 }) => ({ size, x: x * c + z * s, y: y + LEVEL, z: z * c - x * s, turn: turn + round, tip, nod }); // the whole moment goes round together
    this.stars.step(old, next, way, here, (story, list) => Object.values(story?.cast ?? {}).forEach((at, i) => {
      const m = place(at);
      list[i].compose(new THREE.Vector3(m.x, m.y, m.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(m.nod, m.turn, m.tip, 'YXZ')), new THREE.Vector3(m.size, m.size, m.size));
    }));
    // behind the stars there is something dark in the same shape, so you do not see right through them
    const [come, gone] = [clamp((way - 1 + AGE) / AGE), clamp(way / AGE)];
    this.u.uShadow8.value = here * (come > 0 ? ease(0.32, 1, come) : 1 - ease(0, 0.68, gone)); // it comes and goes softly
    for (const [name, god] of Object.entries(this.gods)) {
      const [a, b] = [gone < 1 ? STORIES[old]?.cast[name] : null, come > 0 ? STORIES[next]?.cast[name] : null];
      if (!(a || b) || !god.ready || here < 0.004) { god.hide(); continue; }
      const story = STORIES[b ? next : old];
      god.put({ ...place(b ?? a), lit: (b ?? a).lit }, { come: Math.min(b ? come : 1, here), gone: b ? 0 : gone, hue: story.hue, still: b ? ease(0.8, 1, way) : 1 - ease(0, 0.25, way), water: 0.42 * story.ground.water * here });
    }
    return change;
  }

  // Arrows, one at a time or all at once.
  shoot(now, here) {
    let n = 0;
    let bang = 0;
    for (const { i, b, w } of now) {
      const story = tale.STORIES[i];
      for (const [t, x, y] of story.hits ?? []) {
        const hit = b < t ? 0 : 0.8 * w * Math.exp(-(b - t) * 4.5);
        if (hit > bang) { bang = hit; this.burst.position.set(x, y, 0.16); this.burst.scale.setScalar(0.75 + 0.35 * (b - t)); }
      }
      for (const [k, t] of (story.arrows ?? []).entries()) {
        const age = (b - t) / tale.FLIGHT;
        const [ox, oy, oz, aim = 0] = story.rain ? [0, 0, 0] : story.bow(t);
        let far = 0.3; // as far as the edge of the record
        while (!story.mark && far < 1.8 && Math.hypot(ox + far * Math.cos(aim), oz - far * Math.sin(aim)) < 0.88) far += 0.05;
        const mark = story.mark ?? [ox + far * Math.cos(aim), oy + 0.12, oz - far * Math.sin(aim)];
        if (age < 0 || age > 1) continue;
        for (let j = 0; j < (story.rain ? 7 : 1) && n < this.arrows.length; j++, n++) {
          const a = TAU * tale.luck(k * 7 + j * 3 + 1);
          const start = story.rain ? V(0.90 * Math.cos(a), 0.55, 0.82 * Math.sin(a) - 0.04) : V(ox, oy, oz);
          const end = V(...mark).add(story.rain ? V(0.16 * Math.cos(a), 0.10 * tale.luck(j + k), 0.1 * Math.sin(a)) : V(0, 0, 0));
          const spot = (q) => start.clone().lerp(end, q).add(V(0, (story.rain ? 0.34 : 0.07) * 4 * q * (1 - q), 0));
          const { g, tail } = this.arrows[n];
          g.position.copy(spot(age));
          g.quaternion.setFromUnitVectors(V(1, 0, 0), spot(Math.min(1, age + 0.02)).sub(spot(age - 0.02)).normalize());
          g.visible = w * here > 0.3;
          tail.position.copy(spot(Math.max(0, age - 0.06)));
          tail.scale.setScalar(0.16);
          tail.material.opacity = 0.9 * w * here;
        }
      }
    }
    for (; n < this.arrows.length; n++) {
      this.arrows[n].g.visible = false;
      this.arrows[n].tail.material.opacity = 0;
    }
    this.burst.material.opacity = Math.min(1, bang) * here;
  }

  // Get the shaders ready before anybody asks.
  warm() {
    return this.S.gl.compileAsync(this.group, this.S.camera, this.S.scene).catch(() => {});
  }
}
