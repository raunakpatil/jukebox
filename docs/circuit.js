// The circuit: asphalt, ten cars, the weather, a crowd, and a podium under the middle of the record.
// What happens, and when, is in grand_prix.js. This only draws it.
import * as THREE from 'three';
import { TEXT, SKIN } from './glyphs.js';
import { Mirror } from './water.js';
import * as gp from './grand_prix.js';
import { clamp, ease } from './night_drive.js';
import * as drivers from './drivers.js';

const TAU = Math.PI * 2;
const LEVEL = 0.0085;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { SIZE, LONG, WIDE, PATH, CARS, WHO, TALL, LIGHTS } = gp;
const BIG = SIZE / 0.132; // smoke and sparks to go with the cars
const FINE = PATH.step.length;
const disc = ([x, y], h = 0) => V(x, h, -y); // from the map to the room

const lerp = (a, b, k) => a + (b - a) * k;

function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// It is laid out from the needle, like paint.
const REVEAL = /* glsl */ `
uniform float uLaid7; uniform vec2 uNeedle7;
float laid(vec2 w) { return uLaid7 * 2.3 - length(w - uNeedle7); }`;
// The weather, and the lamps.
const SKY = /* glsl */ `
uniform vec3 uSun7, uSky7; uniform float uLamps7, uShow7;
vec3 outside(vec3 P, vec3 N) {
  vec3 c = uSky7 * (.62 + .38 * N.y) + uSun7 * max(dot(N, normalize(vec3(-.62, .55, .42))), 0.);
  c += uLamps7 * vec3(.92, .96, 1.) * (.26 + .86 * max(N.y, 0.) + .22 * abs(N.x)) * (.72 + .28 * cos(atan(P.x, P.z) * 8.));
  return c + light(P, N) * .35 + uFlash * vec3(.7, .8, 1.) * (.4 + .6 * N.y);
}`;

const FLAT = 'varying vec3 vW, vP; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

const GROUND_FRAG = /* glsl */ `
${TEXT}
#define TAU 6.2831853
${REVEAL}
${SKY}
uniform float uSpin7, uTurned7, uWet7;
uniform sampler2D uNear7;
uniform vec4 uOff7[6];
varying vec3 vW, vP;
float under(vec2 p, vec4 c, vec2 half_) { vec2 d = p - c.xy - vec2(.006, -.004), m = abs(vec2(dot(d, c.zw), dot(d, vec2(-c.w, c.z)))); return smoothstep(.016, -.006, max(m.x - half_.x, m.y - half_.y)); }
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec2 along(vec2 p, vec2 dx, vec2 dy, float rowH, float charW, float seed, float wordy) {
  float r = length(p), row = floor(r / rowH), mid = (row + .5) * rowH, n = max(3., floor(TAU * mid / charW));
  vec2 tang = vec2(-p.y, p.x) / max(r * r, 1e-4) / TAU * n, rad = p / max(r, 1e-3) / rowH;
  float a = fract(atan(p.y, p.x) / TAU);
  return text(vec2(a * n, row + 1. - fract(r / rowH)), vec2(dot(tang, dx), dot(rad, dx)), vec2(dot(tang, dy), dot(rad, dy)), seed, wordy);
}
void main() {
  vec2 w = vec2(vW.x, -vW.z), wx = dFdx(w), wy = dFdy(w);
  float r = length(w), th = atan(w.y, w.x);
  // dry: plain vinyl, and a chequered label
  vec2 v = rot(w, -uSpin7), vx = rot(wx, -uSpin7), vy = rot(wy, -uSpin7), t = along(v, vx, vy, .0435, .0245, 701., .34);
  float groove = 1. - .7 * smoothstep(.72, 1., abs(fract(r / .0435) - .5) * 2.);
  float sheen = pow(abs(cos(th - 1.05)), 16.) + .8 * pow(abs(cos(th + .72)), 20.);
  vec3 vinyl = vec3(.036, .038, .042) * groove * (1. + 1.4 * sheen);
  vinyl += (.10 + t.x) * mix(vec3(.62, .52, .12), vec3(.50, .54, .62), step(0., w.x)) * sheen * .60 * groove + t.x * vec3(.17, .18, .20) * (.7 + .5 * t.y);
  float px = length(wx) + length(wy);
  vec2 lt = along(v, vx, vy, .034, .022, 703., .5);
  float a = atan(v.y, v.x) / TAU, ring = floor((r - .118) / .027), box = mod(floor(a * 28.) + ring, 2.);
  vec3 label = mix(vec3(.95, .76, .06), vec3(.045), smoothstep(-px, px, r - .118) * smoothstep(px, -px, r - .2));
  label = mix(label, mix(vec3(.05), vec3(.92, .92, .90), box), smoothstep(-px, px, r - .118) * smoothstep(px, -px, r - .199));
  label = mix(label, vec3(.05), smoothstep(px, -px, abs(r - .066) - .004) + smoothstep(.016, .013, r));
  vinyl = mix(vinyl, label * (.58 + .62 * lt.x), smoothstep(.232, .226, r));

  // wet paint: grass, gravel, and where they mow
  vec2 p = rot(w, -uTurned7), ex = rot(wx, -uTurned7), ey = rot(wy, -uTurned7), g = text(p / vec2(.017, .029), ex / vec2(.017, .029), ey / vec2(.017, .029), 707., .16);
  vec4 near = texture2D(uNear7, p * .5 + .5);
  float off = near.r * .5, tight = near.g;
  float mown = step(.5, fract((p.x * .82 + p.y * .57) * 6.5));
  vec3 grass = mix(vec3(.105, .200, .095), vec3(.140, .255, .110), mown) * (.52 + 1.25 * g.x + .3 * g.x * g.y);
  vec3 sand = vec3(.44, .37, .25) * (.50 + .75 * g.x);
  float pit_ = smoothstep(.104, .110, off) * smoothstep(.205, .190, off + .012 * sin(p.x * 60.) * sin(p.y * 57.)) * smoothstep(.28, .44, tight);
  vec3 land = mix(grass, sand, pit_);
  float stripe = step(.5, fract((p.x + p.y) * 22.));
  land = mix(land, mix(vec3(.10, .11, .13), vec3(.80, .66, .07), stripe) * (.45 + .6 * g.x), smoothstep(.124, .117, off) * (1. - smoothstep(.28, .44, tight)) * .85); // painted run-off
  float dark = 0.;
  if (off > .08) for (int i = 0; i < 6; i++) dark = max(dark, under(p, uOff7[i], i == 0 ? vec2(.112, .034) : vec2(${(SIZE * 0.46).toFixed(4)}, ${(SIZE * 0.155).toFixed(4)})));
  land *= (.45 + .55 * smoothstep(1., .93, r)) * (1. - .70 * dark);
  land *= outside(vW, vec3(0., 1., 0.)) * (1. - .35 * uWet7);
  land = mix(land, label * (.35 + .5 * lt.x) * outside(vW, vec3(0., 1., 0.)), smoothstep(.232, .226, r));
  float rag = .03 * sin(th * 5. + r * 9.) + .012 * sin(th * 23.);
  float k = laid(w) + rag;
  vec3 col = mix(vinyl, land, smoothstep(0., .012, k) * step(.002, uLaid7));
  col += vec3(1., .80, .10) * exp(-sq(k / .014)) * smoothstep(0., .05, uLaid7) * step(uLaid7, .995) * (.4 + .8 * t.x);
  gl_FragColor = vec4(col * uDip, uShow7);
}`;

const ROAD_VERT = /* glsl */ `
attribute vec4 aRoad;       // how far round, how far left, where the quick line is, how tight the bend
varying vec4 vRoad; varying vec3 vW; varying vec2 vD;
void main() { vRoad = aRoad; vD = vec2(position.x, -position.z); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const ROAD_FRAG = /* glsl */ `
${TEXT}
${REVEAL}
${SKY}
uniform float uWet7, uRain7, uLane, uClock7, uSlot7[10];
uniform vec4 uCar7[11];
uniform sampler2D uMirror7; uniform mat4 uMirrorM7;
varying vec4 vRoad; varying vec3 vW; varying vec2 vD;
const float SIZE = ${SIZE.toFixed(4)}, LONG = ${LONG.toFixed(5)};
void main() {
  vec2 w = vec2(vW.x, -vW.z);
  if (laid(w) < 0.) discard;
  float s = vRoad.x, n = vRoad.y, a = abs(n), px = length(vec2(dFdx(n), dFdy(n)));
  vec2 q = vec2(s / .0150, n / .0252 + 40.), t = text(q, dFdx(q), dFdy(q), 711. + uLane, .26);
  vec3 col = vec3(.300, .302, .318) * (.50 + 1.05 * t.x + .35 * t.x * t.y);
  if (uLane < .5) {
    col *= 1. - .45 * exp(-sq((n - vRoad.z) / .0155));                                    // rubber, where everybody drives
    float line = smoothstep(px, -px, abs(a - ${WIDE.toFixed(3)}) - .0014);
    col = mix(col, vec3(.86, .86, .84), line);
    // kerbs, where it bends
    float kerb = smoothstep(1.3, 2.4, vRoad.w) * smoothstep(-px, px, a - ${WIDE.toFixed(3)} - .0020), tooth = step(.5, fract(s / .034));
    vec3 paint = mix(vec3(.90, .89, .86), vec3(.86, .05, .04), tooth) * (.62 + .5 * t.x) * (1. + .55 * uKick);
    col = mix(col, paint, kerb);
    if (kerb < .02 && a > ${WIDE.toFixed(3)} + .0035) discard;
    if (a > ${WIDE.toFixed(3)} + .0235) discard;
    // the line, and ten places to wait behind it
    float x = s > LONG * .5 ? s - LONG : s;
    if (abs(x - .008) < .0105 && a < ${WIDE.toFixed(3)} - .0005) col = mix(vec3(.05), vec3(.93), mod(floor((x + .1) / .0070) + floor((n + .1) / .0083), 2.));
    for (int i = 0; i < 10; i++) {
      float d = uSlot7[i] - x, nn = abs(n - (mod(float(i), 2.) < .5 ? -.040 : .040));
      if (abs(d) < .05) col = mix(col, vec3(.92), max(smoothstep(.0026, .0016, abs(d)) * step(nn, .0285), smoothstep(.0026, .0016, abs(nn - .0275)) * step(0., d) * step(d, .032)));
    }
  } else {
    col = mix(col * .92, vec3(.90, .72, .06), smoothstep(px, -px, abs(a - .0335) - .0014));
    if (a > .0358) discard;
  }
  // under every car, a little dark
  float dark = 0.;
  for (int i = 0; i < 11; i++) {
    vec2 d = vD - uCar7[i].xy - vec2(.006, -.004); vec2 m = abs(vec2(dot(d, uCar7[i].zw), dot(d, vec2(-uCar7[i].w, uCar7[i].z))));
    dark = max(dark, smoothstep(.014, -.006, max(m.x - SIZE * .46, m.y - SIZE * .155)));
  }
  col *= 1. - .72 * dark;
  col *= outside(vW, vec3(0., 1., 0.)) * 1.12;
  if (uWet7 > .01) {
    // standing water: it keeps a dark picture of everything above it
    float pool = smoothstep(.36, .62, .5 + .5 * sin(vD.x * 31. + sin(vD.y * 27.)) * sin(vD.y * 37. + 2. * sin(vD.x * 19.)));
    vec2 rip = vec2(0.);
    for (int i = 0; i < 2; i++) {
      vec2 g = vD * (34. + 21. * float(i)), c = floor(g); float when = uClock7 * 1.7 + hash(c + float(i) * 7.) * 9., age = fract(when);
      vec2 e = fract(g) - .5 - .5 * (vec2(hash(c + floor(when)), hash(c + floor(when) + 4.)) - .5); float r = length(e);
      rip += e / max(r, .02) * sin((r - age * .5) * 60.) * exp(-sq((r - age * .5) / .06)) * (1. - age) * uRain7;
    }
    vec4 m = uMirrorM7 * vec4(vW, 1.); vec2 uv = m.xy / m.w + rip * .010 + .004 * vec2(sin(vD.y * 90. + uClock7 * 3.), 0.);
    vec4 seen = texture2D(uMirror7, clamp(uv, .002, .998));
    float skin_ = uWet7 * mix(.42, .92, pool);
    col = mix(col, col * .34 + seen.rgb * .85 * seen.a + uSky7 * .16 + uLamps7 * vec3(.10, .12, .16) + abs(rip.x + rip.y) * .10 * (uSky7 + uLamps7 * .4), skin_);
  }
  gl_FragColor = vec4(col * uDip, uShow7);
}`;

const WALL_FRAG = /* glsl */ `
${TEXT}
${REVEAL}
${SKY}
uniform float uFlagged7; uniform vec3 uFlag7;
varying vec4 vRoad; varying vec3 vW; varying vec2 vD;
void main() {
  if (laid(vec2(vW.x, -vW.z)) < .02) discard;
  vec2 q = vec2(vRoad.x / .0088, vRoad.y / .0155), t = text(q + 60., dFdx(q), dFdy(q), 721., .75);
  float panel = floor(vRoad.x / .19), pick = hash(vec2(panel, 3.));
  vec3 paint = pick < .30 ? vec3(.92, .74, .06) : pick < .55 ? vec3(.86, .86, .84) : pick < .78 ? vec3(.10, .11, .13) : vec3(.80, .06, .05);
  vec3 ink = pick < .55 ? vec3(.05) : vec3(.92);
  vec3 col = mix(paint, ink, clamp(t.x * 1.7, 0., 1.)) * outside(vW, vec3(0., .55, .8)) * (.82 + .35 * uKick);
  col = mix(col, uFlag7 * (.35 + 1.1 * t.x), uFlagged7 * .8);                               // every board shows the flag
  gl_FragColor = vec4(col * uDip, uShow7);
}`;

const CAR_VERT = /* glsl */ `
attribute float aPart, aWheel;
attribute vec3 iAt; attribute vec4 iTurn, iRoll, iInfo; attribute vec3 iLean; attribute vec3 iPaint, iTrim;  // iRoll: wheels gone round, steering, which wheels are missing, how big
uniform vec4 uHub[4];
varying vec3 vP, vN, vW, vWN, vPaint, vTrim; varying float vPart; varying vec4 vInfo;
vec3 spin(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vec3 p = position, n = normal;
  if (aPart > 3.5 && aPart < 4.5 && iRoll.z > 15.5) p *= 0.;   // nobody in it
  if (aWheel > .5) {
    int k = int(aWheel) - 1; vec3 hub = uHub[k].xyz; p -= hub;
    if (mod(floor(iRoll.z / exp2(float(k))), 2.) > .5) p *= 0.;
    float c = cos(iRoll.x), s = sin(iRoll.x); p.yz = mat2(c, s, -s, c) * p.yz; n.yz = mat2(c, s, -s, c) * n.yz;
    if (k < 2) { c = cos(iRoll.y); s = sin(iRoll.y); p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz; }
    p += hub;
  } else {
    // leaning, nose up or down, and higher or lower: the body does, the wheels stay on the road
    float c = cos(iLean.x), s = sin(iLean.x); p.y -= .03; p.xy = mat2(c, s, -s, c) * p.xy; n.xy = mat2(c, s, -s, c) * n.xy;
    c = cos(iLean.y); s = sin(iLean.y); p.yz = mat2(c, s, -s, c) * p.yz; n.yz = mat2(c, s, -s, c) * n.yz; p.y += .03 + iLean.z;
  }
  vP = aWheel > .5 ? p : position; vN = aWheel > .5 ? n : normal; vPart = aPart; vPaint = iPaint; vTrim = iTrim; vInfo = iInfo;
  vec4 w = modelMatrix * vec4(iAt + spin(iTurn, (p - vec3(0., .05, 0.)) * iRoll.w) + vec3(0., .05 * iRoll.w, 0.), 1.);
  vW = w.xyz; vWN = normalize(mat3(modelMatrix) * spin(iTurn, n));
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const CAR_FRAG = /* glsl */ `
${TEXT}
${SKIN}
${SKY}
uniform float uWet7;
varying vec3 vP, vN, vW, vWN, vPaint, vTrim; varying float vPart; varying vec4 vInfo;  // number, brakes, tail light, how ghostly
float digit(float d, vec2 g, vec2 dx, vec2 dy) { return glyph(48. + d, clamp(g, 0., 1.), dx, dy) * step(0., g.x) * step(g.x, 1.) * step(0., g.y) * step(g.y, 1.); }
float number(float n, vec2 g, vec2 dx, vec2 dy) {
  return n < 10. ? digit(n, g - vec2(.5, 0.), dx, dy) : digit(floor(n / 10.), g, dx, dy) + digit(mod(n, 10.), g - vec2(1., 0.), dx, dy);
}
void main() {
  if (vInfo.w < .01) discard;
  vec3 n = normalize(vWN), v = normalize(cameraPosition - vW), m = reflect(-v, n);
  vec2 t = skin(vP, vN, vec2(.030, .050), 731. + vInfo.x, .30);
  float gloss = 1., part = floor(vPart + .5); vec3 base;
  float ax = abs(vP.x);
  if (part < .5) {
    // the livery: a spine, a sweep along the side, and a nose to recognise it by
    float kind = mod(vInfo.x, 3.), wing = step(vP.z, -.35) * step(.10, vP.y) + step(.38, vP.z) * step(vP.y, .055);
    float sweep = kind < .5 ? step(vP.y, .075 + .25 * (vP.z + .1)) : kind < 1.5 ? step(vP.z, -.12 - 1.2 * (vP.y - .1)) : step(fract((vP.z * 1.1 + vP.y * 1.4) * 3.2), .28);
    float spine = step(ax, .016) * step(.05, vN.y);
    base = mix(vPaint, vTrim, clamp(sweep + spine + step(.43, vP.z) + wing * .0, 0., 1.));
    base = mix(base, vTrim, wing);
    // big enough to read: on the nose, on both flanks
    vec2 g = vec2(-vP.x / .032 + 1., (vP.z - .30) / -.060 + 1.), gx = vec2(-dFdx(vP.x) / .032, -dFdx(vP.z) / .060), gy = vec2(-dFdy(vP.x) / .032, -dFdy(vP.z) / .060);
    float mark = vN.y > .5 ? number(vInfo.x, g, gx, gy) : 0.;
    float me = sign(vN.x); vec2 h = vec2(-me * (vP.z + .02) / .044 + 1., (vP.y - .052) / .066), hx = vec2(-me * dFdx(vP.z) / .044, dFdx(vP.y) / .066), hy = vec2(-me * dFdy(vP.z) / .044, dFdy(vP.y) / .066);
    if (abs(vN.x) > .5) mark = max(mark, number(vInfo.x, h, hx, hy));
    float lum = dot(base, vec3(.3, .59, .11)); base = mix(base, lum > .38 ? vec3(.03) : vec3(.96), mark * .95);
  } else if (part < 1.5) { base = vec3(.040, .041, .046); gloss = .55; }
  else if (part < 2.5) { base = vec3(.42, .42, .44); }
  else if (part < 3.5) { base = vec3(.25, .01, .01); gloss = .2; }
  else if (part < 4.5) { base = vN.z > .25 && abs(vP.y - .128) < .012 ? vec3(.02, .03, .05) : mix(vTrim, vPaint, step(.5, fract(vP.x * 16. + .25))); }
  else if (part < 5.5) { base = vec3(.030); gloss = .16; }
  else if (part < 6.5) { base = mix(vec3(.95, .78, .05), vec3(.05, .35, 1.), step(1.5, vInfo.y)); gloss = .2; }   // blue walls are for the rain
  else { base = vec3(.09, .09, .10); gloss = .8; }
  vec3 col = base * outside(vW, n) * (.72 + .62 * t.x + .2 * t.x * t.y) * 1.25;
  // it is polished: sky above, a hard edge where the light is
  float fres = pow(1. - max(dot(n, v), 0.), 4.);
  vec3 above = uSky7 * 1.1 + uLamps7 * vec3(.55, .60, .70) * smoothstep(.55, .95, abs(sin(atan(m.x, m.z) * 4.))) * smoothstep(.1, .6, m.y);
  col += gloss * (.05 + .55 * fres) * above * smoothstep(-.2, .7, m.y);
  col += gloss * (uSun7 * .9 + uLamps7 * vec3(.55) + uLampLight * .3) * (pow(max(dot(m, normalize(vec3(-.62, .55, .42))), 0.), 38.) + .5 * smoothstep(.90, .97, dot(m, normalize(vec3(.2, .92, .3)))));
  if (part > 2.5 && part < 3.5) col += vec3(1., .04, .03) * vInfo.z * 2.2;
  if (part > 6.5) col += vec3(1., .28, .04) * fract(vInfo.y) * .9;                // brakes glow
  gl_FragColor = vec4(col * uDip, uShow7 * vInfo.w);
}`;

const FOLK_VERT = /* glsl */ `
attribute float aArm; attribute vec4 iSpot; attribute vec3 iShirt;
uniform float uCheer7, uBeat7, uLaid7; uniform vec2 uNeedle7, uWave7; uniform vec4 uFinger;
varying vec3 vN, vWN, vW, vP, vShirt; varying float vSkin, vLuck;
void main() {
  vec3 p = position; float me = sign(p.x), luck = iSpot.w, keen = clamp(uCheer7 * 1.5 - luck * .5, 0., 1.);
  keen = max(keen, uWave7.y * smoothstep(.075, .015, abs(fract(atan(-iSpot.y, iSpot.x) / 6.2832 - uWave7.x + .5) - .5)));
  { vec2 me = (modelMatrix * vec4(iSpot.x, 0., iSpot.y, 1.)).xz - uFinger.xz; keen = max(keen, 1.3 * uFinger.w * exp(-dot(me, me) * 60.)); }   // hello
  if (aArm > .5) { p -= vec3(me * .16, .74, 0.); float a = keen * (2.5 + .3 * sin(uBeat7 * 3.1416 + luck * 9.)); float c = cos(a), s = sin(a); p.xy = mat2(c, me * s, -me * s, c) * p.xy; p *= smoothstep(.06, .3, keen); p += vec3(me * .16, .74, 0.); }
  float hop = keen * pow(abs(sin(3.14159 * (uBeat7 - .10 * luck))), 1.6) * .32;
  float a = iSpot.z * 6.2832, c = cos(a), s = sin(a); vec3 n = normal; p.xz = mat2(c, s, -s, c) * p.xz; n.xz = mat2(c, s, -s, c) * n.xz;
  vP = p; vN = n; vShirt = iShirt; vLuck = fract(luck * 7.7); vSkin = step(.80, position.y) * (1. - aArm);
  vec4 at = modelMatrix * vec4(iSpot.x, 0., iSpot.y, 1.);
  float up = smoothstep(0., .25, uLaid7 * 2.3 - distance(vec2(at.x, -at.z), uNeedle7));
  vec4 w = at + vec4(0., ${LEVEL.toFixed(4)} + (p.y + hop) * .0300 * up, 0., 0.) + vec4(mat3(modelMatrix) * vec3(p.x, 0., p.z) * .0300 * up, 0.);
  vW = w.xyz; vWN = normalize(mat3(modelMatrix) * n);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FOLK_FRAG = /* glsl */ `
${TEXT}
${SKY}
varying vec3 vN, vWN, vW, vP, vShirt; varying float vSkin, vLuck;
void main() {
  float grey = dot(vShirt, vec3(.3, .59, .11));
  vec3 shirt = mix(vec3(grey), vShirt, .92) + .03, top = vLuck < .42 ? shirt * 1.1 : vLuck < .80 ? vec3(.12, .08, .06) : vec3(.60, .43, .33);
  vec3 col = mix(shirt, top, vSkin) * outside(vW, normalize(vWN)) * .64;
  gl_FragColor = vec4(col * uDip, uShow7);
}`;

// Smoke, spray, cloud and sparks: soft round things, with letters in them.
const PUFF_VERT = /* glsl */ `
attribute vec4 iAt, iInk; varying vec2 q; varying vec4 vInk;
void main() {
  q = position.xy * 2.; vInk = iInk; vec4 w = modelMatrix * vec4(iAt.xyz, 1.); vec3 f = cameraPosition - w.xyz, side = normalize(cross(vec3(0., 1., 0.), f)), top = normalize(cross(f, side));
  w.xyz += (side * position.x + top * position.y) * iAt.w; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const PUFF_FRAG = /* glsl */ `
${TEXT}
uniform float uShow7, uCell7, uHere7; varying vec2 q; varying vec4 vInk;
void main() {
  float d = length(q); if (d > 1.) discard;
  vec2 c = gl_FragCoord.xy / (uCell7 * vec2(1., 1.7)), t = text(c, vec2(dFdx(c.x), 0.), vec2(0., dFdy(c.y)), 741., .1);
  float soft = (1. - d) * (1. - d) * (1. + d);
  #ifdef HOT
  gl_FragColor = vec4(vInk.rgb * (soft + 1.2 * smoothstep(.35, 0., d)) * vInk.a * uShow7 * uHere7 * uDip, 1.);
  #else
  gl_FragColor = vec4(vInk.rgb * (.72 + .75 * t.x) * uDip, soft * vInk.a * uShow7 * uHere7);
  #endif
}`;

const RAIN_VERT = /* glsl */ `
attribute vec4 iDrop; uniform float uClock7, uRain7; varying float vA;
void main() {
  float fall = fract(iDrop.y - uClock7 * (1.5 + .5 * iDrop.w)), y = fall * .86;
  vec3 at = vec3(iDrop.x + .05 * y, y, iDrop.z); vA = step(iDrop.w, uRain7) * smoothstep(0., .08, fall) * smoothstep(1., .82, fall);
  vec3 f = cameraPosition - at, side = normalize(cross(vec3(.06, 1., 0.), f));
  gl_Position = projectionMatrix * viewMatrix * vec4(at + side * position.x * .0022 + vec3(.06, 1., 0.) * position.y * .050, 1.);
}`;
const RAIN_FRAG = 'precision highp float; uniform float uDip, uShow7, uFlash; varying float vA; void main() { gl_FragColor = vec4(vec3(.55, .66, .80) * (1. + 2. * uFlash), vA * .42 * uShow7 * uDip); }';

const PAPER_VERT = /* glsl */ `
attribute vec4 iBit; uniform float uClock7, uParty7; varying vec3 vC; varying float vA;
void main() {
  float age = uClock7 - uParty7 - iBit.w * 2.4, life = 5.2 + 2. * iBit.y, u = fract(max(age, 0.) / life), a = age * (3. + 5. * iBit.y) + iBit.x * 40.;
  vec3 at = vec3(iBit.x * .95 + .05 * sin(a * .5), mix(1.05, .012, u), iBit.z * .95 + .05 * cos(a * .43));
  vec3 e = vec3(cos(a), sin(a) * .6, sin(a * .7)), f = normalize(vec3(-sin(a * .8), cos(a), .4));
  vA = step(0., age) * smoothstep(0., .06, u);
  float k = fract(iBit.w * 7.3); vC = k < .45 ? vec3(1., .72, .14) : k < .7 ? vec3(.95, .95, .92) : k < .85 ? vec3(.07) : vec3(.9, .10, .06); vC *= .55 + .75 * abs(sin(a));
  gl_Position = projectionMatrix * viewMatrix * vec4(at + (e * position.x + f * position.y * .6) * .017, vA > .01 ? 1. : 0.);
}`;
const PAPER_FRAG = 'precision highp float; uniform float uDip, uShow7, uHere7; varying vec3 vC; varying float vA; void main() { gl_FragColor = vec4(vC * uDip, vA * uShow7 * uHere7); }';

const BANG_VERT = /* glsl */ `
attribute vec4 iRay; uniform float uClock7; uniform vec4 uBang7[${gp.ROCKETS.length}]; varying vec2 q; varying vec3 vC; varying float vA;
void main() {
  vec4 b = uBang7[int(iRay.w)]; float age = uClock7 - b.w, up = age + .75;
  float luck = fract(iRay.x * 17.3 + iRay.y * 9.1), hue = fract(iRay.w * .37); q = position.xy * 2.;
  vec3 at = b.xyz + iRay.xyz * (.17 + .09 * luck) * (1. - exp(-3.2 * max(age, 0.))) - vec3(0., .085 * max(age, 0.) * max(age, 0.), 0.);
  vA = age >= 0. ? exp(-1.7 * age) * (.6 + .4 * sin(age * 40. + luck * 50.)) * step(age, 2.2) : 0.;
  if (age < 0. && up > 0.) { at = b.xyz - vec3(0., (b.y - .02) * (1. - up / .75), 0.); vA = step(luck, .06) * .7; }
  vC = hue < .34 ? vec3(1., .70, .18) : hue < .67 ? vec3(.80, .88, 1.) : vec3(1., .22, .12);
  vec3 f = cameraPosition - at, side = normalize(cross(vec3(0., 1., 0.), f)), top = normalize(cross(f, side));
  gl_Position = projectionMatrix * viewMatrix * vec4(at + (side * position.x + top * position.y) * .017, vA > .01 ? 1. : 0.);
}`;
const FIZZ_VERT = /* glsl */ `
attribute vec4 iRay; uniform float uClock7; uniform vec4 uMouth7[3], uAim7[3]; varying vec2 q; varying vec3 vC; varying float vA;
void main() {
  int k = int(iRay.w); vec4 m = uMouth7[k], d = uAim7[k]; float life = .75, t = uClock7 / life + iRay.x, age = fract(t) * life, luck = fract(sin((floor(t) + iRay.y * 91.) * 12.9898) * 43758.5453), l2 = fract(luck * 71.3);
  vec3 way = normalize(d.xyz + .30 * vec3(luck - .5, l2 - .5, fract(luck * 13.) - .5)); float hard = d.w * (.55 + .55 * l2) * (.75 + .25 * uClock7 * 0. + .25);
  vec3 at = m.xyz + way * hard * age - vec3(0., .62 * age * age, 0.); q = position.xy * 2.;
  vA = m.w * step(at.y, 2.) * step(.012, at.y) * smoothstep(life, life * .5, age) * (.35 + .65 * smoothstep(0., .16, age)); vC = mix(vec3(1., .82, .42), vec3(1.), l2) * 1.25;
  vec3 f = cameraPosition - at, side = normalize(cross(vec3(0., 1., 0.), f)), top = normalize(cross(f, side));
  gl_Position = projectionMatrix * viewMatrix * vec4(at + (side * position.x + top * position.y) * (.0052 + .0100 * luck + .030 * age), vA > .01 ? 1. : 0.);
}`;
const SPOT_FRAG = 'precision highp float; uniform float uDip, uShow7, uHere7; varying vec2 q; varying vec3 vC; varying float vA; void main() { float d = length(q); gl_FragColor = vec4(vC * (smoothstep(1., 0., d) * .55 + smoothstep(.5, .1, d)) * vA * uDip * uShow7 * uHere7, 1.); }';

// People, bottles and lightning are all made of sausages.
const LIMB_VERT = /* glsl */ `
attribute float aEnd; attribute vec4 iFrom, iTo, iTint;
varying vec3 vP, vN, vW, vWN; varying vec4 vTint;
void main() {
  vec3 y = iTo.xyz - iFrom.xyz; float l = max(length(y), 1e-5); y /= l; vec3 x = normalize(cross(y, abs(y.z) < .9 ? vec3(0., 0., 1.) : vec3(1., 0., 0.))), z = cross(x, y); float r = mix(iFrom.w, iTo.w, aEnd);
  vec3 o = position * r; o.y -= 0.; vec3 at = mix(iFrom.xyz, iTo.xyz, aEnd) + x * o.x + y * o.y + z * o.z;
  vP = vec3(position.x * r, aEnd * l + o.y, position.z * r); vN = normal; vTint = iTint; vec4 w = modelMatrix * vec4(at, 1.); vW = w.xyz; vWN = normalize(mat3(modelMatrix) * (x * normal.x + y * normal.y + z * normal.z));
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const LIMB_FRAG = /* glsl */ `
${TEXT}
${SKIN}
${SKY}
varying vec3 vP, vN, vW, vWN; varying vec4 vTint;
void main() {
  vec3 n = normalize(vWN), v = normalize(cameraPosition - vW); vec2 t = skin(vP, vN, vec2(.0062, .0105), 751., .3);
  if (vTint.a > 1.5) { gl_FragColor = vec4(vTint.rgb * uDip, uShow7); return; }
  vec3 col = vTint.rgb * outside(vW, n) * (.74 + .60 * t.x) * 1.35 + vTint.a * (uSky7 + uLamps7 * .6 + uSun7) * (.35 * pow(1. - max(dot(n, v), 0.), 3.) + .8 * pow(max(dot(reflect(-v, n), normalize(vec3(-.3, .8, .5))), 0.), 24.));
  gl_FragColor = vec4(col * uDip, uShow7);
}`;
const STEP_FRAG = /* glsl */ `
${TEXT}
${SKIN}
${SKY}
uniform float uDigit; uniform vec2 uStood7[3]; varying vec3 vP, vW;
void main() {
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))); vec2 t = skin(vP, n, vec2(.0085, .0145), 761. + uDigit, .3);
  vec3 col = mix(vec3(.90, .90, .88), vec3(.95, .74, .05), step(uDigit, 1.5));
  vec2 g = (vP.xy / ${TALL.toFixed(2)} - vec2(0., -.0285)) / vec2(.034, .050) + .5;
  if (n.z > .5) { float ink = glyph(48. + uDigit, clamp(g, 0., 1.), dFdx(vP.xy) / vec2(.034, .050) / ${TALL.toFixed(2)}, dFdy(vP.xy) / vec2(.034, .050) / ${TALL.toFixed(2)}) * step(0., g.x) * step(g.x, 1.) * step(0., g.y) * step(g.y, 1.); col = mix(col, vec3(.04), ink); }
  else col = vec3(.12, .125, .14);
  vec2 e = .063 * ${TALL.toFixed(2)} - abs(n.y > .5 ? vP.xz * vec2(1., .969) : n.z > .5 ? vP.xx : vP.zz); vec3 metal = uDigit < 1.5 ? vec3(1.25, .86, .22) : uDigit < 2.5 ? vec3(.92, .96, 1.05) : vec3(.95, .52, .26);
  if (n.y > .5) {
    float near = 1.; for (int i = 0; i < 3; i++) near = min(near, smoothstep(.006, .044, length((vW.xz - uStood7[i]) * vec2(1., 1.25)))); // they are standing on it
    col = mix(col, metal * .9, step(min(e.x, e.y), .0050)); col = mix(col, vec3(.045), step(.0090, min(e.x, e.y)) * step(min(e.x, e.y), .0105)); col *= .34 + .66 * near;
  } else { col = mix(col, metal, step(-.0085, vP.y)); col = mix(col, vec3(.05), step(vP.y, -.0085) * step(-.0105, vP.y)); }
  gl_FragColor = vec4(col * outside(vW, n) * (.62 + .62 * t.x) * 1.15 * uDip, uShow7);
}`;

const SOLID_VERT = /* glsl */ `
attribute vec4 aInk; uniform float uLaid7; uniform vec2 uNeedle7;
varying vec3 vP, vN, vW, vWN; varying vec4 vInk;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.); float up = smoothstep(0., .25, uLaid7 * 2.3 - distance(vec2(w.x, -w.z), uNeedle7));
  w.y *= up; vP = position; vN = normal; vInk = aInk; vW = w.xyz; vWN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w;
}`;
const SOLID_FRAG = /* glsl */ `
${TEXT}
${SKIN}
${SKY}
varying vec3 vP, vN, vW, vWN; varying vec4 vInk;
void main() {
  if (vW.y < .004) discard;
  vec2 t = skin(vP, vN, vec2(.0085, .0145), 771., .35);
  vec3 col = vInk.rgb * outside(vW, normalize(vWN)) * (.58 + .85 * t.x + .2 * t.x * t.y) * 1.2 + vInk.rgb * vInk.a * uLamps7 * 1.6;
  gl_FragColor = vec4(col * uDip, uShow7);
}`;
// Gold, glass and foil: things that are mostly a picture of the lamps.
const GLOSS_FRAG = /* glsl */ `
${TEXT}
${SKIN}
${SKY}
varying vec3 vP, vN, vW, vWN; varying vec4 vInk;
void main() {
  vec3 n = normalize(vWN), v = normalize(cameraPosition - vW), r = reflect(-v, n); vec2 t = skin(vP, vN, vec2(.050, .085), 791., .3);
  float rim = pow(1. - max(dot(n, v), 0.), 3.), a = atan(r.x, r.z);
  float room = .10 + .34 * smoothstep(-.2, .9, r.y) + .95 * smoothstep(.60, .74, r.y) * (.55 + .45 * cos(a * 6.)) + .55 * smoothstep(.02, .10, r.y) * smoothstep(.34, .20, r.y);
  vec3 lamp = uSky7 * .8 + uSun7 * .8 + uLamps7 * vec3(.95, .97, 1.);
  vec3 col = vInk.rgb * outside(vW, n) * (.62 + .60 * t.x) * mix(1.25, .42, vInk.a) + lamp * room * vInk.a * mix(vec3(.55), vInk.rgb * 1.7, step(.75, vInk.a)) + lamp * rim * .30 * vInk.a;
  gl_FragColor = vec4(col * uDip, uShow7);
}`;
const PANEL_FRAG = 'precision highp float; uniform sampler2D uPic; uniform float uDip, uShow7; varying vec2 q; void main() { gl_FragColor = vec4((gl_FrontFacing ? texture2D(uPic, q).rgb * 1.15 : vec3(.05, .052, .06)) * uDip, uShow7); }';
const PANEL_VERT = 'uniform float uLaid7; uniform vec2 uNeedle7; varying vec2 q; void main() { q = uv; vec4 w = modelMatrix * vec4(position, 1.); w.y *= smoothstep(0., .25, uLaid7 * 2.3 - distance(vec2(w.x, -w.z), uNeedle7)); gl_Position = projectionMatrix * viewMatrix * w; }';

// Tyre marks: they are there from the moment somebody makes them, until the rain takes them away.
const MARK_VERT = /* glsl */ `
attribute vec4 iSeg; attribute vec3 iMade; uniform float uBeat7; varying vec2 q; varying vec3 vW; varying float vA, vMud;
void main() {
  q = uv * 2. - 1.; float c = cos(iSeg.z), s = sin(iSeg.z); vec2 p = iSeg.xy + mat2(c, s, -s, c) * vec2(position.x * iSeg.w, position.y * .0105); vMud = iMade.z;
  vA = iMade.y * smoothstep(iMade.x, iMade.x + .1, uBeat7) * (iMade.x < 192. ? 1. - smoothstep(196., 232., uBeat7) : 1.);
  vec4 w = modelMatrix * vec4(p.x, ${(LEVEL + 0.0011).toFixed(5)}, -p.y, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
}`;
const MARK_FRAG = /* glsl */ `
precision highp float; ${REVEAL}
uniform float uDip, uShow7; varying vec2 q; varying vec3 vW; varying float vA, vMud;
void main() { if (vA < .01 || laid(vec2(vW.x, -vW.z)) < 0.) discard; gl_FragColor = vec4(mix(vec3(.012), vec3(.10, .065, .035), vMud) * uDip, vA * smoothstep(1., .55, abs(q.y)) * uShow7); }`;

const quad = (() => { const g = new THREE.PlaneGeometry(1, 1); return { index: g.index, position: g.attributes.position }; })();
function many(sets, count, base = quad) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  for (const [k, v] of Object.entries(base)) if (k !== 'index') g.setAttribute(k, v);
  for (const [name, size, data] of sets) g.setAttribute(name, new THREE.InstancedBufferAttribute(data ?? new Float32Array(count * size), size).setUsage(data ? THREE.StaticDrawUsage : THREE.DynamicDrawUsage));
  g.instanceCount = count;
  return g;
}

// A picture made of letters that only gets redrawn when it says something new.
class Sign {
  constructor(w, h) {
    this.c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    this.g = this.c.getContext('2d');
    this.map = new THREE.CanvasTexture(this.c);
    this.map.generateMipmaps = true;
    this.map.minFilter = THREE.LinearMipmapLinearFilter;
    this.map.anisotropy = 4;
  }
  say(key, draw) {
    if (key === this.key) return;
    this.key = key;
    const { g, c } = this;
    g.globalAlpha = 1;
    g.clearRect(0, 0, c.width, c.height);
    draw(g, c.width, c.height);
    this.map.needsUpdate = true;
  }
}
const FONT = (px, bold = 700) => `${bold} ${px}px "DejaVu Sans Mono", monospace`;
const onPaint = (i) => ([0, 2, 5, 7].includes(i) ? '#fff' : '#0a0a0a'); // what you can read on that car's colour
const css = (c, k = 1) => `rgb(${c.map((v) => Math.round(255 * clamp(v * k))).join(' ')})`;

async function loadCar() {
  const file = await fetch(new URL('./models/racer.bin', import.meta.url)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`racer: ${r.status}`))));
  const long = new DataView(file).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long)));
  let at = 4 + long;
  const take = (Kind, n) => { const a = new Kind(file.slice(at, at + n * Kind.BYTES_PER_ELEMENT)); at += n * Kind.BYTES_PER_ELEMENT; return a; };
  const position = Float32Array.from(take(Int16Array, head.count * 3), (v) => (v / 32767) * head.scale);
  const index = take(Uint16Array, head.index);
  const normal = Float32Array.from(take(Int8Array, head.count * 3), (v) => v / 127);
  const part = Float32Array.from(take(Uint8Array, head.count));
  const wheel = Float32Array.from(take(Uint8Array, head.count));
  const b = (a, n) => new THREE.BufferAttribute(a, n);
  return { index: b(index, 1), position: b(position, 3), normal: b(normal, 3), aPart: b(part, 1), aWheel: b(wheel, 1), hubs: head.wheels };
}

export class Circuit {
  constructor(S) {
    this.S = S;
    this.small = Math.min(screen.width, screen.height) < 700;
    this.clock = 0;
    this.u = {
      uShow7: { value: 0 }, uLaid7: { value: 0 }, uNeedle7: { value: new THREE.Vector2(0.5, -0.3) }, uSpin7: { value: 0 }, uTurned7: { value: 0 }, uNear7: { value: null },
      uSun7: { value: new THREE.Color() }, uSky7: { value: new THREE.Color() }, uLamps7: { value: 0 }, uWet7: { value: 0 }, uRain7: { value: 0 }, uClock7: { value: 0 }, uHere7: { value: 0 },
      uCar7: { value: Array.from({ length: 11 }, () => new THREE.Vector4(9, 9, 1, 0)) }, uSlot7: { value: gp.SLOT.map((_, k) => { const i = gp.along(-gp.LAUNCH - 0.8 * gp.ONE * k); return ((i > FINE / 2 ? i - FINE : i) / FINE) * LONG + SIZE * 0.5 + 0.007; }) }, uOff7: { value: Array.from({ length: 6 }, () => new THREE.Vector4(9, 9, 1, 0)) }, uWave7: { value: new THREE.Vector2(0, 0) }, uMirror7: { value: null }, uMirrorM7: { value: null },
      uFlag7: { value: new THREE.Color() }, uFlagged7: { value: 0 }, uCheer7: { value: 0 }, uBeat7: { value: 0 }, uCell7: { value: 6 }, uParty7: { value: gp.at(gp.FLAG) + 0.3 },
      uHub: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
      uBang7: { value: gp.ROCKETS.map((b, i) => new THREE.Vector4(0.62 * Math.sin(i * 2.4 + 0.6), 0.52 + 0.16 * ((i * 0.618) % 1), -0.35 - 0.35 * ((i * 0.37) % 1), gp.at(b))) },
      uMouth7: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uAim7: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 1, 0, 0.5)) },
    };
    this.mirror = new Mirror(S.gl, LEVEL);
    this.u.uMirror7.value = this.mirror.target.texture;
    this.u.uMirrorM7.value = this.mirror.matrix;
    this.group = new THREE.Group();
    this.world = new THREE.Group(); // this part goes round with the record
    this.group.visible = false;
    this.group.add(this.world);
    S.scene.add(this.group);
    this.u.uNear7.value = this.survey();
    this.ground = this.add(new THREE.Mesh(new THREE.CircleGeometry(1, 160).rotateX(-Math.PI / 2).translate(0, LEVEL - 0.001, 0), this.shader(FLAT, GROUND_FRAG)), 1);
    this.road = this.add(new THREE.Mesh(this.strip([-WIDE - 0.0235, -WIDE, 0, WIDE, WIDE + 0.0235], 0, FINE, 0), this.shader(ROAD_VERT, ROAD_FRAG, { uLane: { value: 0 } })), 2, this.world);
    this.lane = this.add(new THREE.Mesh(this.strip([-0.036, 0, 0.036], -152, 116, LEVEL * 0.02, (i) => gp.laneAt((i + FINE) % FINE)), this.shader(ROAD_VERT, ROAD_FRAG, { uLane: { value: 1 } })), 2, this.world);
    this.lane.position.y = -0.0004;
    this.fence();
    this.buildings();
    this.crowd();
    this.air();
    this.people();
    this.tags = CARS.map(({ name }) => this.tag(name));
    this.panels = [new Sign(256, 176), new Sign(256, 176)];
    this.fields = new Map();
    this.ready = Promise.all([
      loadCar().then((car) => this.park(car)).catch((e) => console.warn('No cars tonight.', e)),
      drivers.load().then((model) => {
        this.trio = [0, 1, 2].map((i) => new drivers.Driver(model, (v, f, u) => this.shader(v, f, u), SKY, CARS[i]));
        for (const d of this.trio) this.add(d.mesh, 5).visible = false;
      }).catch((e) => console.warn('Nobody for the podium.', e)),
    ]);
  }

  shader(vertexShader, fragmentShader, extra = {}, more = {}) {
    return new THREE.ShaderMaterial({ transparent: true, uniforms: { ...this.S.shared, ...this.u, ...extra }, vertexShader, fragmentShader, ...more });
  }

  add(mesh, order, to = this.group) {
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    to.add(mesh);
    return mesh;
  }

  // How far is it to the road from here, and how hard does it bend there?
  survey() {
    const n = 192;
    const data = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const [px, py] = [((x + 0.5) / n) * 2 - 1, ((y + 0.5) / n) * 2 - 1];
        let [best, at] = [9, 0];
        for (let i = 0; i < FINE; i += 5) {
          const d = (PATH.step[i][0] - px) ** 2 + (PATH.step[i][1] - py) ** 2;
          if (d < best) [best, at] = [d, i];
        }
        const k = (y * n + x) * 4;
        data[k] = 255 * clamp(Math.sqrt(best) / 0.5);
        data[k + 1] = 255 * clamp((Math.abs(PATH.near[at]) - 1) / 5);
        data[k + 3] = 255;
      }
    }
    const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }

  // A ribbon that follows the road: these far to the left, from here to there. up lifts it, or stands it on edge.
  strip(lefts, from, to, up = 0, shift = () => 0, wall = null) {
    const [pos, road, idx] = [[], [], []];
    const w = lefts.length;
    let row = 0;
    for (let i = from; i <= to; i += 2, row++) {
      const k = ((i % FINE) + FINE) % FINE;
      for (const l of lefts) {
        const [x, y] = gp.place(k, wall ? wall : l + shift(i));
        pos.push(x, LEVEL + up + (wall ? l : 0), -y);
        road.push((i / FINE) * LONG, l, PATH.at(PATH.best, k), Math.abs(PATH.at(PATH.near, k)));
      }
      if (i > from) for (let j = 0; j < w - 1; j++) { const a = row * w + j; idx.push(a - w, a, a - w + 1, a - w + 1, a, a + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aRoad', new THREE.Float32BufferAttribute(road, 4));
    g.setIndex(idx);
    return g;
  }

  fence() {
    const m = this.shader(ROAD_VERT, WALL_FRAG, {}, { side: THREE.DoubleSide });
    this.add(new THREE.Mesh(this.strip([0, 0.0190], 0, FINE, 0, undefined, -0.128), m), 3, this.world); // the inside is all grass, with room for mistakes
  }

  // Boxes and tubes in colour, all in one piece.
  solid(list) {
    const [pos, nor, ink, idx] = [[], [], [], []];
    for (const [g, colour, glow = 0] of list) {
      const base = pos.length / 3;
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i));
        nor.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i));
        ink.push(...colour, glow);
      }
      if (g.index) for (const i of g.index.array) idx.push(base + i);
      else for (let i = 0; i < p.count; i++) idx.push(base + i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aInk', new THREE.Float32BufferAttribute(ink, 4));
    g.setIndex(idx);
    return new THREE.Mesh(g, (this.solidPaint ??= this.shader(SOLID_VERT, SOLID_FRAG)));
  }

  buildings() {
    const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    // the pits: garages along the straight, offices on top, and a wall of screens
    const { x: X, y, wide: L, deep: D } = gp.PITS;
    const Z = -y;
    const list = [[box(L, 0.060, D, X, LEVEL + 0.030, Z), [0.50, 0.51, 0.54]], [box(L + 0.012, 0.006, D + 0.014, X, LEVEL + 0.063, Z), [0.13, 0.14, 0.16]], [box(L + 0.014, 0.004, 0.002, X, LEVEL + 0.063, Z + D / 2 + 0.008), [0.95, 0.76, 0.07], 0.3], [box(L * 0.74, 0.030, D * 0.62, X, LEVEL + 0.081, Z - 0.006), [0.10, 0.115, 0.14], 0.12]];
    for (let i = 0; i < 7; i++) {
      const x = X - L / 2 + (L / 7) * (i + 0.5);
      const c = CARS[[1, 2, 0, 4, 3, 6, 9][i]];
      list.push([box(0.049, 0.043, 0.002, x, LEVEL + 0.0215, Z + D / 2 + 0.0005), [0.045, 0.05, 0.06], 0.06], [box(0.049, 0.0090, 0.0025, x, LEVEL + 0.0515, Z + D / 2 + 0.001), c.paint, 0.25]);
    }
    // lamps on masts, all round the edge
    this.masts = Array.from({ length: 8 }, (_, i) => { const a = (TAU * (i + 0.42)) / 8; return [0.972 * Math.cos(a), 0.972 * Math.sin(a), a]; });
    for (const [x, y, a] of this.masts) {
      list.push([new THREE.CylinderGeometry(0.0018, 0.0030, 0.20, 6).translate(x, LEVEL + 0.10, -y), [0.46, 0.47, 0.50]]);
      list.push([new THREE.BoxGeometry(0.006, 0.009, 0.030).rotateZ(0.5).rotateY(a + Math.PI).translate(x * 0.992, LEVEL + 0.205, -y * 0.992), [0.30, 0.32, 0.36], 3.0]);
    }
    this.add(this.solid(list), 3, this.world);
    this.S.cast(this.world.children.at(-1));
    // the big board on the roof
    this.board = new Sign(1024, 176);
    const g = new THREE.PlaneGeometry(0.50, 0.0859).rotateX(-0.22).translate(X, LEVEL + 0.146, Z + 0.004);
    this.add(new THREE.Mesh(g, this.shader(PANEL_VERT, PANEL_FRAG, { uPic: { value: this.board.map } }, { side: THREE.DoubleSide })), 4, this.world);
    // the safety car: silver, two doors, orange lights
    const side = new THREE.Shape([[-0.50, 0.05], [-0.47, 0.13], [-0.30, 0.165], [-0.12, 0.255], [0.10, 0.262], [0.27, 0.175], [0.44, 0.135], [0.50, 0.07], [0.48, 0.03], [-0.48, 0.03]].map((p) => new THREE.Vector2(...p)));
    const body = new THREE.ExtrudeGeometry(side, { depth: 0.36, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.02, bevelSegments: 2 }).translate(0, 0, -0.18).rotateY(-Math.PI / 2);
    const wheels = [[-0.17, 0.30], [0.17, 0.30], [-0.17, -0.30], [0.17, -0.30]].map(([x, z]) => [new THREE.CylinderGeometry(0.066, 0.066, 0.06, 16).rotateZ(Math.PI / 2).translate(x, 0.066, z), [0.03, 0.03, 0.03]]);
    this.safety = this.solid([[body, [0.72, 0.74, 0.78]], [box(0.33, 0.060, 0.30, 0, 0.215, 0), [0.03, 0.04, 0.05]], ...wheels, [box(0.24, 0.020, 0.05, 0, 0.283, 0.0), [1.0, 0.55, 0.05], 0.8]]);
    this.add(this.safety, 3, this.world);
    this.safety.scale.setScalar(SIZE * 0.92);
    // and the truck: a yellow cab, a flat bed, six wheels and a crane
    const Y = [0.98, 0.72, 0.05];
    this.tow = this.solid([
      [box(0.070, 0.046, 0.050, 0, 0.037, 0.090), Y], [box(0.060, 0.020, 0.044, 0, 0.066, 0.086), Y], [box(0.062, 0.017, 0.046, 0, 0.0645, 0.0865), [0.03, 0.04, 0.05]], [box(0.052, 0.006, 0.010, 0, 0.080, 0.086), [1.0, 0.50, 0.04], 1.2],
      [box(0.074, 0.007, 0.178, 0, 0.0245, -0.0285), [0.17, 0.18, 0.20]], ...[-1, 1].flatMap((e) => [[box(0.003, 0.006, 0.178, e * 0.037, 0.0245, -0.0285), Y, 0.15], ...[0.088, -0.050, -0.086].map((z) => [new THREE.CylinderGeometry(0.0135, 0.0135, 0.012, 14).rotateZ(Math.PI / 2).translate(e * 0.031, 0.0135, z), [0.03, 0.03, 0.03]])]),
      [box(0.030, 0.012, 0.014, 0, 0.034, 0.055), Y],
    ]);
    this.add(this.tow, 3, this.world);
  }

  crowd() {
    const roll = dice(77);
    const cone = (r0, r1, h, y, n) => new THREE.CylinderGeometry(r1, r0, h, n, 1).translate(0, y + h / 2, 0);
    const parts = [[cone(0.20, 0.27, 0.80, 0, 6), 0], [new THREE.IcosahedronGeometry(0.165, 0).translate(0, 0.97, 0), 0], ...[-1, 1].map((s) => [cone(0.055, 0.055, 0.40, 0.36, 3).translate(s * 0.26, 0, 0), 1])];
    const [pos, nor, arm, idx] = [[], [], [], []];
    for (const [g, a] of parts) {
      const base = pos.length / 3;
      const f = g.index ? g : g;
      pos.push(...f.attributes.position.array); nor.push(...f.attributes.normal.array);
      for (let i = 0; i < f.attributes.position.count; i++) arm.push(a);
      if (f.index) for (const i of f.index.array) idx.push(base + i); else for (let i = 0; i < f.attributes.position.count; i++) idx.push(base + i);
    }
    const [spots, shirts] = [[], []];
    const rack = [...CARS.map((c) => c.paint), [0.9, 0.9, 0.88], [0.9, 0.9, 0.88], [0.12, 0.12, 0.14], [0.95, 0.75, 0.1], [0.95, 0.75, 0.1], [0.8, 0.1, 0.08]];
    const want = this.S.calm ? 300 : this.small ? 700 : 1300;
    for (let tries = 0; spots.length / 4 < want && tries < 30000; tries++) {
      const [r, a] = [0.30 + 0.685 * Math.sqrt(roll()), TAU * roll()];
      const [x, y] = [r * Math.cos(a), r * Math.sin(a)];
      let [near, on] = [9, 0];
      for (let i = 0; i < FINE; i += 4) { const d = Math.hypot(PATH.step[i][0] - x, PATH.step[i][1] - y); if (d < near) [near, on] = [d, i]; }
      const [ox, oy, oh] = gp.place(on, 0);
      if (near < 0.143 || near > 0.250 || (y - oy) * Math.cos(oh) - (x - ox) * Math.sin(oh) > 0) continue; // behind the fence, on the outside
      spots.push(x, -y, Math.atan2(x, -y) / TAU + 0.5, roll());
      shirts.push(...rack[Math.floor(roll() * rack.length)]);
    }
    const f = (a, n) => new THREE.Float32BufferAttribute(a, n);
    const g = many([['iSpot', 4, new Float32Array(spots)], ['iShirt', 3, new Float32Array(shirts)]], spots.length / 4, { index: new THREE.Uint16BufferAttribute(idx, 1), position: f(pos, 3), normal: f(nor, 3), aArm: f(arm, 1) });
    this.add(new THREE.Mesh(g, this.shader(FOLK_VERT, FOLK_FRAG)), 3, this.world);
  }

  // Everything that floats, falls or goes bang.
  air() {
    const HOT = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false };
    const puffs = (max, hot, to, order) => {
      const g = many([['iAt', 4], ['iInk', 4]], max);
      g.instanceCount = 0;
      const mesh = this.add(new THREE.Mesh(g, this.shader(PUFF_VERT, PUFF_FRAG, {}, { depthWrite: false, defines: hot ? { HOT: 1 } : {}, ...(hot ? HOT : {}) })), order, to);
      let n = 0;
      const [at, ink] = [g.attributes.iAt, g.attributes.iInk];
      return {
        mesh, start: () => (n = 0),
        add: (x, y, z, size, r, g_, b, a) => { if (n < max && a > 0.004) { at.array.set([x, y, z, size], n * 4); ink.array.set([r, g_, b, a], n * 4); n++; } },
        end: () => { g.instanceCount = n; at.needsUpdate = ink.needsUpdate = true; mesh.visible = n > 0; },
      };
    };
    this.smoke = puffs(this.small ? 420 : 700, false, this.world, 6);
    this.sparks = puffs(320, true, this.world, 7);
    this.cloud = puffs(170, false, this.group, 8);
    const roll = dice(5);
    const rays = (n, k) => new Float32Array(Array.from({ length: n }, () => { const [a, z] = [TAU * roll(), 2 * roll() - 1]; const r = Math.sqrt(1 - z * z); return k(r * Math.cos(a), z, r * Math.sin(a)); }).flat());
    const drops = this.S.calm ? 0 : this.small ? 420 : 760;
    this.rain = this.add(new THREE.Mesh(many([['iDrop', 4, new Float32Array(Array.from({ length: drops }, () => { const [r, a] = [0.98 * Math.sqrt(roll()), TAU * roll()]; return [r * Math.cos(a), roll(), r * Math.sin(a), roll()]; }).flat())]], drops), this.shader(RAIN_VERT, RAIN_FRAG, {}, { depthWrite: false })), 9);
    const bits = this.S.calm ? 120 : this.small ? 300 : 520;
    this.paper = this.add(new THREE.Mesh(many([['iBit', 4, new Float32Array(Array.from({ length: bits }, () => { const [r, a] = [Math.sqrt(roll()), TAU * roll()]; return [r * Math.cos(a), roll(), r * Math.sin(a), roll()]; }).flat())]], bits), this.shader(PAPER_VERT, PAPER_FRAG, {}, { side: THREE.DoubleSide })), 8);
    const each = this.S.calm ? 14 : 46;
    let k = 0;
    this.bangs = this.add(new THREE.Mesh(many([['iRay', 4, rays(gp.ROCKETS.length * each, (x, y, z) => [x, y, z, Math.floor(k++ / each)])]], gp.ROCKETS.length * each), this.shader(BANG_VERT, SPOT_FRAG, {}, HOT)), 9);
    const fizz = this.S.calm ? 120 : this.small ? 480 : 800;
    this.fizz = this.add(new THREE.Mesh(many([['iRay', 4, new Float32Array(Array.from({ length: fizz }, (_, i) => [roll(), roll(), roll(), [0, 1, 0, 2, 0][i % 5]]).flat())]], fizz), this.shader(FIZZ_VERT, SPOT_FRAG, {}, HOT)), 10);
  }

  people() {
    // three steps, and everything with arms and legs
    this.stage = new THREE.Group();
    this.group.add(this.stage);
    this.steps = [[0, 0.112, 1], [-0.128, 0.078, 2], [0.128, 0.054, 3]].map(([x, h, n]) => [x * TALL, h * TALL, n]);
    this.stood = { value: [0, 1, 2].map(() => new THREE.Vector2(9, 9)) };
    for (const [x, h, n] of this.steps) this.S.cast(this.add(new THREE.Mesh(new THREE.BoxGeometry(0.126 * TALL, 0.3 * TALL, 0.13 * TALL).translate(0, -0.15 * TALL, 0), this.shader(FLAT, STEP_FRAG, { uDigit: { value: n }, uStood7: this.stood })), 5, this.stage)).position.set(x, h, 0);
    const turned = (list, n = 40, flute = 0) => {
      const g = new THREE.LatheGeometry(new THREE.SplineCurve(list.map((p) => new THREE.Vector2(...p))).getPoints(list.length * 5), n);
      if (flute) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; const k = 1 + 0.07 * Math.max(0, Math.cos(Math.atan2(x, z) * flute)) * clamp((y - 0.46) * 9) * clamp((0.80 - y) * 9); p.setXYZ(i, x * k, y, z * k); } g.computeVertexNormals(); }
      return g;
    };
    const gloss = this.shader(SOLID_VERT, GLOSS_FRAG); gloss.uniforms.uLaid7 = { value: 9 };
    const [gold, pale] = [[1.0, 0.62, 0.13, 1], [1.0, 0.80, 0.42, 1]];
    const ear = (e) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.20, 0.56], [0.36, 0.55], [0.50, 0.68], [0.55, 0.88], [0.47, 1.00], [0.385, 0.93]].map(([x, y]) => V(x * e, y, 0))), 26, 0.026, 8);
    const metal = (g, [x, y, z, a]) => [g, [x, y, z], a];
    const band = (y, r0, h, k = 32) => new THREE.CylinderGeometry(r0, r0, h, k).translate(0, y, 0);
    this.cup = this.solid([
      [new THREE.CylinderGeometry(0.235, 0.26, 0.15, 8).translate(0, 0.075, 0), [0.035, 0.03, 0.035], 0.5], metal(new THREE.BoxGeometry(0.20, 0.075, 0.02).translate(0, 0.078, 0.236), pale), metal(band(0.158, 0.225, 0.018), pale),
      metal(turned([[0.20, 0.165], [0.19, 0.185], [0.10, 0.215], [0.052, 0.28], [0.050, 0.31], [0.094, 0.335], [0.094, 0.355], [0.050, 0.38], [0.052, 0.41], [0.105, 0.445], [0.215, 0.51], [0.292, 0.62], [0.318, 0.76], [0.316, 0.90], [0.345, 1.03], [0.352, 1.04], [0.330, 1.03], [0.296, 0.90], [0.27, 0.74], [0.02, 0.60]], 64, 16), gold),
      metal(new THREE.TorusGeometry(0.322, 0.013, 8, 48).rotateX(Math.PI / 2).translate(0, 0.825, 0), pale), metal(new THREE.TorusGeometry(0.348, 0.014, 8, 48).rotateX(Math.PI / 2).translate(0, 1.035, 0), pale),
      metal(ear(1), pale), metal(ear(-1), pale)]);
    this.cup.material = gloss;
    this.add(this.cup, 5);
    // a big one each. Heel at nought, mouth at one, and the paper goes round the front of it.
    const [glass, foil, paper] = [[0.020, 0.085, 0.040, 0.55], [1.0, 0.66, 0.17, 1], [0.92, 0.88, 0.76, 0]];
    this.bottles = [0, 1, 2].map((k) => {
      const b = this.solid([metal(turned([[0.01, 0.015], [0.10, 0.004], [0.146, 0.02], [0.152, 0.06], [0.152, 0.30], [0.150, 0.46], [0.128, 0.56], [0.080, 0.655], [0.058, 0.72], [0.052, 0.78]], 30), glass),
        metal(turned([[0.066, 0.690], [0.060, 0.74], [0.055, 0.84], [0.054, 0.90], [0.068, 0.925], [0.068, 0.955], [0.054, 0.965], [0.054, 0.998], [0.036, 1.0]], 24), foil),
        [band(0.265, 0.1555, 0.24), paper.slice(0, 3), 0], metal(band(0.392, 0.1562, 0.012), foil), metal(band(0.140, 0.1562, 0.012), foil), [band(0.265, 0.1570, 0.060), [[0.72, 0.03, 0.03], [0.03, 0.03, 0.035], [0.03, 0.10, 0.45]][k], 0],
        [band(0.585, 0.112, 0.030, 24), paper.slice(0, 3), 0]]);
      b.material = gloss;
      b.visible = false;
      return this.add(b, 5);
    });
    const round = new THREE.CapsuleGeometry(1, 1, 5, 12);
    const p = round.attributes.position;
    const end = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) { end[i] = p.getY(i) > 0 ? 1 : 0; p.setY(i, p.getY(i) + (p.getY(i) > 0 ? -0.5 : 0.5)); }
    const max = 900;
    const g = many([['iFrom', 4], ['iTo', 4], ['iTint', 4]], max, { index: round.index, position: p, normal: round.attributes.normal, aEnd: new THREE.BufferAttribute(end, 1) });
    this.limbs = this.add(new THREE.Mesh(g, this.shader(LIMB_VERT, LIMB_FRAG)), 5);
    let n = 0;
    const [from, to, tint] = [g.attributes.iFrom, g.attributes.iTo, g.attributes.iTint];
    this.limb = (a, b, r0, r1, c, shine = 0.12) => { if (n >= max) return; from.array.set([a.x, a.y, a.z, r0], n * 4); to.array.set([b.x, b.y, b.z, r1], n * 4); tint.array.set([c[0], c[1], c[2], shine], n * 4); n++; };
    this.limbs.start = () => (n = 0);
    this.limbs.end = () => { g.instanceCount = n; from.needsUpdate = to.needsUpdate = tint.needsUpdate = true; this.limbs.visible = n > 0; };
  }

  // One person. Hands are given in their own measure: right, up, forward, in heights.
  figure({ at, h, face = 0, suit, trim, skin = [0.72, 0.50, 0.37], hair = [0.07, 0.05, 0.04], cap, hands, lean = 0, crouch = 0, hop = 0, sway = 0 }) {
    const [s, c] = [Math.sin(face), Math.cos(face)];
    const base = at.clone().add(V(0, hop * h, 0));
    const P = (x, y, z) => { const [zz, yy] = [z + lean * Math.max(0, y - 0.45), y]; const xx = x + sway * y; return base.clone().add(V((xx * c + zz * s) * h, yy * h, (-xx * s + zz * c) * h)); };
    const low = 0.50 - crouch;
    const L = (a, b, r0, r1, col, shine) => this.limb(a, b, r0 * h, r1 * h, col, shine);
    for (const e of [-1, 1]) {
      const [hip, foot] = [P(e * 0.052, low, 0), P(e * 0.066, 0.030, 0)];
      const knee = P(e * 0.066, 0.03 + (low - 0.03) * 0.5, 0.02 + Math.sqrt(Math.max(0, 0.235 ** 2 - ((low - 0.03) / 2) ** 2)));
      L(hip, knee, 0.056, 0.043, suit); L(knee, foot, 0.042, 0.032, suit); L(P(e * 0.066, 0.020, -0.01), P(e * 0.072, 0.018, 0.065), 0.027, 0.024, [0.05, 0.05, 0.055]);
    }
    const up = low - 0.50;
    L(P(0, 0.52 + up, 0), P(0, 0.62 + up, 0), 0.076, 0.080, suit); L(P(0, 0.62 + up, 0), P(0, 0.745 + up, 0.004), 0.080, 0.088, trim); L(P(-0.062, 0.785 + up, 0), P(0.062, 0.785 + up, 0), 0.054, 0.054, suit);
    L(P(0, 0.80 + up, 0), P(0, 0.88 + up, 0.006), 0.032, 0.030, skin); L(P(0, 0.912 + up, 0.010), P(0, 0.945 + up, 0.010), 0.056, 0.060, skin); L(P(0, 0.945 + up, -0.008), P(0, 0.965 + up, -0.004), 0.061, 0.060, cap ?? hair);
    if (cap) L(P(-0.022, 0.958 + up, 0.060), P(0.022, 0.958 + up, 0.060), 0.020, 0.020, cap);
    return [-1, 1].map((e, i) => {
      const shoulder = P(e * 0.112, 0.790 + up, 0);
      const hand = P(...hands[i]);
      const [a, b] = [0.165 * h, 0.165 * h];
      const way = hand.clone().sub(shoulder);
      const far = clamp(way.length(), 0.02 * h, a + b - 0.002 * h);
      way.normalize();
      const pole = V((e * 0.8 * c - 0.35 * s), -0.75, (-e * 0.8 * s - 0.35 * c));
      pole.addScaledVector(way, -pole.dot(way)).normalize();
      const elbow = shoulder.clone().addScaledVector(way, far / 2).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - (far / 2) ** 2)));
      const wrist = shoulder.clone().addScaledVector(way, far);
      L(shoulder, elbow, 0.040, 0.033, suit); L(elbow, wrist, 0.032, 0.025, suit); L(wrist, wrist.clone().addScaledVector(way, 0.022 * h), 0.026, 0.024, trim);
      return wrist.addScaledVector(way, 0.03 * h);
    });
  }

  // A plate for one car: which place it is in, and whose it is.
  tag(name) {
    const sign = new Sign(256, 64);
    const who = WHO[name];
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sign.map, transparent: true, depthTest: false, depthWrite: false, opacity: 0 }));
    s.renderOrder = 12;
    s.center.set(0.5, -0.7);
    s.say = (place) => sign.say(place, (g, w, h) => {
      g.fillStyle = 'rgb(8 9 12 / .82)'; g.fillRect(0, 0, w, h);
      g.fillStyle = css(CARS[who].paint); g.fillRect(0, 0, 100, h);
      g.textBaseline = 'middle'; g.textAlign = 'center';
      g.fillStyle = onPaint(who); g.font = FONT(46); g.fillText(place, 50, h / 2 + 3, 92);
      g.fillStyle = '#fff'; g.font = FONT(50); g.fillText(name, 100 + (w - 100) / 2, h / 2 + 3);
    });
    this.world.add(s);
    return s;
  }

  park(car) {
    car.hubs.forEach((h, i) => this.u.uHub.value[i].set(...h));
    const { hubs, ...base } = car;
    const g = many([['iAt', 3], ['iTurn', 4], ['iRoll', 4], ['iInfo', 4], ['iLean', 3], ['iPaint', 3, new Float32Array(CARS.flatMap((c) => c.paint))], ['iTrim', 3, new Float32Array(CARS.flatMap((c) => c.trim))]], CARS.length, base);
    this.cars = this.add(new THREE.Mesh(g, this.shader(CAR_VERT, CAR_FRAG)), 4, this.world);
    // two black lines for everybody who earned them
    const [seg, made] = [[], []];
    const step = 0.15;
    const rear = (i, b, e) => { const p = this.car(i, b); const [f, l] = [hubs[2][2] * SIZE, e * Math.abs(hubs[2][0]) * SIZE]; return [p.x + Math.cos(p.h) * f - Math.sin(p.h) * l, p.y + Math.sin(p.h) * f + Math.cos(p.h) * l]; };
    for (const [i, from, to, dark] of gp.SKIDS) for (const e of [-1, 1]) for (let b = from; b < to; b += step) {
      const [p, q] = [rear(i, b, e), rear(i, b + step, e)];
      const far = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (far < 0.0005) continue;
      const [x, y] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const k = (b - from) / (to - from);
      seg.push(x, y, Math.atan2(q[1] - p[1], q[0] - p[0]), far * 1.06);
      made.push(b + step, dark * Math.min(1, 6 * k + 0.3, 3.5 * (1 - k)), i === 0 && b > gp.SPIN[0] + 0.7 && b < gp.SPIN[1] + 0.2 ? 1 : 0); // mud, on the grass
    }
    const base2 = { index: quad.index, position: quad.position, uv: new THREE.PlaneGeometry(1, 1).attributes.uv };
    this.marks = this.add(new THREE.Mesh(many([['iSeg', 4, new Float32Array(seg)], ['iMade', 3, new Float32Array(made)]], seg.length / 4, base2), this.shader(MARK_VERT, MARK_FRAG, {}, { depthWrite: false, side: THREE.DoubleSide })), 2.5, this.world);
  }

  // Get everything ready while nobody is looking, so that picking the record does not make the page stop and think.
  warm() {
    return this.ready.then(() => this.S.gl.compileAsync(this.group, this.S.camera, this.S.scene)).catch(() => {});
  }

  resize(px, w, h) {
    this.u.uCell7.value = Math.max(3.4, px * 6.5);
    this.mirror.resize(w * 0.42, h * 0.42);
  }

  // ---------------------------------------------------------------- where things are

  field(beat) {
    const key = Math.round(beat * 256);
    let f = this.fields.get(key);
    if (!f) {
      if (this.fields.size > 260) this.fields.clear();
      this.fields.set(key, (f = gp.field(gp.at(beat))));
    }
    return f;
  }

  // One car on the map: x, y, which way it points, how high, and how it is tumbling.
  car(i, beat) {
    return gp.pose(i, beat, (b) => this.field(b));
  }

  out(x, y, h = 0) {
    // from the map, which turns with the record, to the room, which does not
    const [c, s] = [Math.cos(this.turn), Math.sin(this.turn)];
    return V(x * c - y * s, LEVEL + h, -(x * s + y * c));
  }

  // ---------------------------------------------------------------- one frame

  step({ on, s, bye, time, away, show, turn, kick, needle, now }) {
    const { S, u } = this;
    this.group.visible = show > 0.002;
    if (!this.group.visible) return;
    if (on) this.clock = time + bye;
    if (on) this.laid = gp.laid(s, bye);
    const T = this.clock;
    const beat = gp.beatOf(T);
    const gone = 1 - away * away * (3 - 2 * away);
    const laid = (this.laid ?? 0) * gone;
    const here = (this.here = show * Math.min(1, laid * 1.4));
    this.turn = gp.turned(T);
    this.world.rotation.y = this.turn;
    const wet = gp.wet(T);
    const rain = gp.rain(T);
    const dark = gp.night(T);
    const lamps = Math.max(gp.lamps(T), 0);
    const bolt = S.calm ? 0 : gp.bolt(T);
    u.uShow7.value = show; u.uLaid7.value = laid; u.uSpin7.value = turn; u.uTurned7.value = this.turn; u.uNeedle7.value.set(...needle);
    u.uHere7.value = Math.min(1, laid * laid * 1.2); // smoke, glow and paper leave with the track
    u.uWet7.value = wet; u.uRain7.value = rain * here; u.uClock7.value = T; u.uBeat7.value = beat;
    // a low gold sun, then no sun, then lamps
    const hush = gp.hush(T);
    u.uSun7.value.setRGB(1.35, 0.88, 0.50).multiplyScalar(1.25 * (1 - dark) * (1 - 0.72 * hush));
    u.uSky7.value.setRGB(0.62, 0.61, 0.68).lerp(new THREE.Color(0.80, 0.93, 1.16), dark).multiplyScalar(1 - 0.45 * hush);
    u.uLamps7.value = lamps * (0.92 + 0.14 * kick);
    const f = gp.flag(T);
    u.uFlagged7.value = f ? Math.min(1, f.bright * 1.2) * (T < gp.at(gp.FLAG) ? 1 : 0.6) : 0;
    if (f) u.uFlag7.value.setRGB(...f.colour);
    // how loud the crowd is
    const near = (b, w) => Math.exp(-(((beat - b) / w) ** 2));
    const roar = Math.max(
      beat > 62 && beat < LIGHTS ? 0 : 0.10, 0.75 * (beat > 22.5 ? Math.exp(-(((beat - 24.5) / 2.2) ** 2)) : 0), 0.45 * ease(48, 60, beat) * (1 - ease(61.5, 62.2, beat)), beat >= LIGHTS ? 1 - ease(72, 80, beat) : 0,
      ...gp.PASSES.map(([b]) => (b < 73 ? 0 : 0.85 * (beat > b ? Math.exp(-(beat - b) / 3) : near(b, 0.8)))), near(256.5, 2), near(266, 1.5), 0.7 * ease(283.5, 285, beat) * (1 - ease(286, 292, beat)), ease(336, 345, beat));
    u.uCheer7.value = clamp(roar * (1 - 0.9 * ease(231.4, 231.6, beat) * (1 - ease(255, 256, beat))));

    u.uWave7.value.set(...gp.wave(beat));
    this.spots = CARS.map((_, i) => this.car(i, beat));
    this.drawCars({ T, beat, kick, wet, laid });
    this.drawSmoke({ T, beat, wet, lamps, rain, bolt, here });
    this.limbs.start();
    if (laid > 0.75) {
      this.drawBolts(beat);
      this.drawCrew(beat, T);
      this.drawRescue(beat, T);
      this.drawJets(beat);
    }
    this.drawPodium(beat, T, here);
    this.limbs.end();
    this.rain.visible = rain > 0.01;
    this.paper.visible = beat > gp.FLAG;
    this.bangs.visible = beat > gp.ROCKETS[0] - 2;
    this.write(beat, T);

    // the room joins in
    const c = f ? f.colour : [0, 0, 0];
    const k = f ? f.bright * here : 0;
    S.shared.uWash.value.setRGB(c[0] * k * 0.34, c[1] * k * 0.34, c[2] * k * 0.34);
    S.shared.uWash2.value.setRGB(c[0] * k * 0.26, c[1] * k * 0.26, c[2] * k * 0.26);
    const rocket = Math.max(0, ...gp.ROCKETS.map((b) => (beat >= b ? Math.exp(-(beat - b) * 2.4) : 0)));
    S.shared.uFlash.value = S.calm ? 0 : (0.62 * bolt + 0.13 * rocket) * here;
  }

  drawCars({ T, beat, kick, wet, laid }) {
    const { u } = this;
    const g = this.cars?.geometry.attributes;
    const e = new THREE.Euler(0, 0, 0, 'YXZ');
    const q = new THREE.Quaternion();
    this.feels = [];
    this.spots.forEach((p, i) => {
      const w = this.out(p.x, p.y);
      const up = ease(0, 0.25, laid * 2.3 - Math.hypot(w.x - u.uNeedle7.value.x, -w.z - u.uNeedle7.value.y));
      u.uCar7.value[i].set(p.x, p.y, Math.cos(p.h), Math.sin(p.h));
      if (up < 0.05 || p.up > 0.03) u.uCar7.value[i].x = 9;
      if (!g) return;
      const revs = beat > 52 && beat < LIGHTS ? ease(52, 62, beat) * (0.35 + 0.65 * Math.exp(-3 * (beat % 1))) : 0;
      const at = p.here === undefined || (i === WHO.BEA && beat > gp.CRASH) ? null : gp.feel(i, beat, (b) => this.field(b));
      const rattle = at ? at.kerb * Math.sin((((p.here * LONG) / FINE) * TAU) / 0.034) : 0;
      const bump = p.on > 0.01 ? 0.00035 * Math.sin(T * 47 + i * 5) + 0.0010 * rattle : 0.0006 * revs * Math.sin(T * 90 + i * 2);
      this.feels[i] = at;
      const [roll, pitch] = at ? [at.roll + 0.030 * rattle, at.pitch] : [0, 0];
      // and it nods along with the kick
      g.iLean.array.set([roll, pitch, 0.10 * Math.abs(roll) + 0.22 * Math.abs(pitch) - (at && beat > LIGHTS ? 0.012 * kick : 0) - 0.010 * revs], i * 3);
      g.iAt.array.set([p.x, LEVEL + 0.0006 + p.up + bump, -p.y], i * 3);
      e.set(p.pitch, p.h + Math.PI / 2, p.roll);
      q.setFromEuler(e);
      g.iTurn.array.set([q.x, q.y, q.z, q.w], i * 4);
      const spinning = i === 0 && beat > gp.SPIN[0] && beat < gp.SPIN[1];
      const rolled = p.lap === undefined ? 0 : (((p.lap * LONG) / (0.065 * SIZE)) % TAU) * (spinning ? 0.02 : 1);
      const lost = (i === WHO.BEA && beat > gp.WALL ? 10 : 0) + (beat > this.leaves(i) ? 16 : 0); // two of her wheels leave without her, and some of them get out
      g.iRoll.array.set([rolled, spinning ? 0.55 * Math.sin(beat * 5) : at ? at.steer : 0, lost, SIZE * up], i * 4);
      const slow = at ? clamp((-at.push - 0.012) / 0.05) : 0; // brakes
      const blue = i === 0 && beat > gp.PIT.off + 0.5; // he gambled, and he is stuck with them
      const blink = wet > 0.2 || beat < LIGHTS ? (beat % 1 < 0.5 ? 1 : 0.12) : slow * 0.8;
      g.iInfo.array.set([CARS[i].number, (blue ? 2 : 0) + 0.95 * slow, blink, up > 0.02 ? 1 : 0], i * 4);
    });
    if (g) for (const k of ['iAt', 'iTurn', 'iRoll', 'iInfo', 'iLean']) g[k].needsUpdate = true;
    // the safety car, and the truck
    const put = (mesh, o, shade) => { mesh.position.set(o.x, LEVEL, -o.y); mesh.rotation.y = o.h + Math.PI / 2; shade.set(o.x, o.y, Math.cos(o.h), Math.sin(o.h)); };
    this.safety.visible = this.tow.visible = laid > 0.05;
    put(this.safety, gp.safety(beat), u.uCar7.value[10]);
    put(this.tow, (this.truck = gp.truck(beat)), u.uOff7.value[0]);
    if (laid < 0.5) u.uCar7.value[10].x = u.uOff7.value[0].x = 9;
    [10, 0, 1, 2, WHO.BEA].forEach((i, k) => u.uOff7.value[k + 1].copy(u.uCar7.value[i])); // the only ones that are ever on the grass
  }

  // The beat on which somebody gets out of this car.
  leaves(i) {
    const G = gp.STAGE;
    return [G.first - 1, G.second - 1, G.third - 1][i] ?? (i === WHO.BEA ? gp.OUT[0] : 999);
  }

  drawSmoke({ T, beat, wet, lamps, rain, bolt, here }) {
    const { smoke, sparks, cloud } = this;
    const calm = this.S.calm;
    smoke.start(); sparks.start(); cloud.start();
    const STEP = 0.125; // a puff every eighth of a beat
    const life = 20;
    const k0 = Math.floor(beat / STEP);
    const lit = 0.45 * (1 - gp.night(T)) + 0.66 + 0.30 * lamps + 0.8 * bolt;
    for (let n = 0; n < (calm ? 0 : life); n++) {
      const b = (k0 - n) * STEP;
      if (b < 31) break;
      const age = (beat - b) / (life * STEP);
      const soak = gp.wet(gp.at(b));
      for (let i = 0; i < 10; i++) {
        if (i === WHO.BEA && b > gp.CRASH) continue;
        const off = gp.AWAY + gp.SLOT[i] * 0.4;
        const start = b >= LIGHTS && b < LIGHTS + 4 && i ? 0.55 * (1 - (b - LIGHTS) / 4) : i === 0 && b >= LIGHTS && b < LIGHTS + 8 ? 1 - ((b - LIGHTS) / 8) ** 2 : b > off && b < off + 1.5 ? 0.25 : 0;
        const lock = (i === 0 && b > 176.6 && b < 179.6) || (i === 1 && b > 177.4 && b < 178.6) || (i === 2 && b > 311 && b < 313.5) ? 0.55 : 0;
        const round = i === 0 && b > gp.SPIN[0] - 0.4 && b < gp.SPIN[1] ? 0.85 : 0;
        const peel = i === 0 && b > gp.PIT.go && b < gp.PIT.go + 1.2 ? 0.7 : 0;
        const rev = b >= 54 && b < LIGHTS && b % 1 < 0.3 ? 0.16 * ease(52, 62, b) : 0;
        const burn = Math.max(start, lock, round, peel, rev);
        const spray = soak > 0.05 && (k0 - n + i) % 2 === 0 ? soak : 0;
        if (burn < 0.02 && !spray) continue;
        const c = this.car(i, b);
        const [bx, by] = [c.x - Math.cos(c.h) * SIZE * 0.40, c.y - Math.sin(c.h) * SIZE * 0.40];
        const j = Math.sin(b * 91.7 + i * 7.3);
        const fade = (1 - age) ** 1.5;
        if (burn > 0.02) smoke.add(bx + 0.02 * j * age, LEVEL + 0.012 + 0.070 * age, -(by + 0.02 * Math.cos(b * 57 + i)), (0.050 + 0.150 * age) * BIG, 0.80 * lit, 0.80 * lit, 0.82 * lit, burn * 0.92 * fade);
        if (spray) smoke.add(bx + 0.012 * j, LEVEL + 0.014 + 0.036 * Math.sin(Math.min(1, age * 1.6) * Math.PI * 0.8), -(by + 0.012 * Math.cos(b * 57 + i)), (0.040 + 0.090 * age) * BIG, 0.62 * lit + 0.05, 0.70 * lit + 0.06, 0.80 * lit + 0.08, spray * clamp(c.on * 26) * 0.85 * fade);
      }
    }
    // what is left of a pink car
    if (beat > gp.CRASH && beat < 270) {
      const hurt = Math.max(1 - ease(240, 255, beat), 0.30) * (1 - ease(257, 264, beat)); // it is out before anybody touches it
      for (let n = 0; n < (calm ? 8 : 26); n++) {
        const life2 = 4.6;
        const b = beat - ((beat * 5.6 + n) % 26) / 26 * life2;
        if (b < gp.CRASH) continue;
        const [c, age] = [this.car(WHO.BEA, b), (beat - b) / life2];
        const j = Math.sin(Math.round((b + 40) * 50) * 1.7 + n * 3.1);
        smoke.add(c.x + 0.025 * j * age, LEVEL + c.up + 0.02 + 0.22 * age, -(c.y + 0.02 * age), (0.080 + 0.24 * age) * BIG, (0.36 + 0.5 * Math.exp(-age * 9)) * lit, (0.35 + 0.16 * Math.exp(-age * 9)) * lit, 0.36 * lit, hurt * 0.95 * (1 - age));
      }
      if (beat < 246) { const c = this.car(WHO.BEA, beat); for (let n = 0; n < 5; n++) sparks.add(c.x - 0.02 + 0.010 * n * Math.sin(T * 23 + n), LEVEL + c.up + 0.018 + 0.007 * n, -c.y, (0.045 + 0.02 * Math.sin(T * 31 + n * 2)) * BIG, 1.0, 0.38, 0.06, 0.55 * ease(gp.WALL, gp.WALL + 0.3, beat) * (1 - ease(238, 246, beat))); }
    }
    // metal on asphalt: [when, who, how many, how fast]
    const bits = [[gp.CRASH + 0.35, 9, 16, 0.5], [gp.WALL, 9, 96, 1.15], [gp.DOWN[0], 9, 60, 0.95], [gp.DOWN[1], 9, 26, 0.6], [178, 0, 26, 0.55], [347, 0, 14, 0.45], [350, 0, 20, 0.5], [352, 1, 16, 0.5]];
    const racing = (beat > 80 && beat < 190) || (beat > 286 && beat < 355);
    if (racing) for (const b of [Math.floor(beat), Math.floor(beat) - 1]) if (b % 2 === 0) bits.push([b, 1, 5, 0.32], [b + 0.0, 0, 5, 0.32]); // floors touching down, on the beat
    for (const [b, i, count, fast] of bits) {
      const age = (beat - b) * (60 / 111);
      if (age < 0 || age > 1.3) continue;
      const c = this.car(i, b);
      const [dx, dy] = [Math.cos(c.h), Math.sin(c.h)];
      const drift = i === 9 ? 0.25 : 0.30;
      for (let n = 0; n < count; n++) {
        const r = (k) => { const v = Math.sin(n * 127.1 + k * 311.7 + b * 17.3) * 43758.5453; return v - Math.floor(v); };
        const a = TAU * r(1);
        const v = fast * (0.10 + 0.32 * r(2));
        const h = 0.004 + c.up + fast * (0.10 + 0.55 * r(3)) * age - 1.15 * age * age;
        if (h < 0) continue;
        sparks.add(c.x + (dx * drift + Math.cos(a) * v) * age, LEVEL + h, -(c.y + (dy * drift + Math.sin(a) * v) * age), ((i === 9 ? 0.012 : 0.0085) + 0.010 * r(4)) * BIG, 1.0, 0.62 + 0.3 * r(5), 0.22, (1 - age / 1.3) * 1.1);
      }
    }
    for (const [b, size] of [[gp.WALL, 0.86], [gp.DOWN[0], 0.56], [gp.DOWN[1], 0.28]]) {
      const age = beat - b;
      if (age < 0 || age > 2.4 || calm) continue;
      const c = this.car(WHO.BEA, b);
      const k = Math.exp(-1.9 * age);
      sparks.add(c.x, LEVEL + c.up + 0.03, -c.y, size * (0.5 + 0.7 * ease(0, 0.7, age)), 1.0, 0.50, 0.12, 0.95 * k);
      sparks.add(c.x, LEVEL + c.up + 0.03, -c.y, size * 0.4, 1.0, 0.92, 0.70, 0.9 * k * k);
    }
    // lamps, a halo each
    if (lamps > 0.01) for (const [x, y] of this.masts) { sparks.add(x * 0.985, LEVEL + 0.205, -y * 0.985, 0.20, 0.62, 0.72, 0.95, 0.42 * lamps); sparks.add(x * 0.985, LEVEL + 0.205, -y * 0.985, 0.055, 1, 1, 1, 0.9 * lamps); }
    // off the throttle: a crackle from the exhaust
    this.feels?.forEach((f, i) => {
      if (!f || calm || f.v < 0.12 || f.push > -0.030) return;
      const k = Math.sin(Math.floor(T * 24) * 91.7 + i * 37.1);
      if (k < 0.25) return;
      const p = this.spots[i];
      const [back, hot] = [SIZE * (0.50 + 0.05 * k), clamp((-f.push - 0.030) / 0.06)];
      sparks.add(p.x - Math.cos(p.h) * back, LEVEL + 0.024, -(p.y - Math.sin(p.h) * back), (0.030 + 0.022 * k) * BIG, 1.0, 0.42, 0.08, 0.95 * hot); sparks.add(p.x - Math.cos(p.h) * back * 0.96, LEVEL + 0.024, -(p.y - Math.sin(p.h) * back * 0.96), 0.014 * BIG, 0.55, 0.70, 1.0, 0.9 * hot);
    });
    // brake lights in the rain
    if (this.spots) this.spots.forEach((p, i) => { if (wet > 0.2 && i !== 9 && beat % 1 < 0.5) sparks.add(p.x - Math.cos(p.h) * SIZE * 0.47, LEVEL + 0.014, -(p.y - Math.sin(p.h) * SIZE * 0.47), 0.034 * BIG, 1, 0.05, 0.03, 0.75 * wet); });
    // orange lights, one side and then the other
    const lights = (mesh, from_, to, h, fwd) => { if (mesh.visible && beat > from_ && beat < to) for (const e of [-1, 1]) if ((beat * 2 % 2 < 1) === (e > 0)) { const { x, z } = mesh.position; const a = mesh.rotation.y; sparks.add(x + Math.cos(a) * 0.018 * e + Math.sin(a) * fwd, LEVEL + h, z - Math.sin(a) * 0.018 * e + Math.cos(a) * fwd, 0.105, 1, 0.52, 0.04, 0.95); } };
    lights(this.safety, 240, 286, 0.052, 0);
    lights(this.tow, 243, gp.CLEAR.home + 1, 0.084, 0.086);
    // what the jets leave behind them
    if (!calm && beat > gp.JETS[0] && beat < gp.JETS[1] + 7) for (let n = 0; n < 3; n++) for (let k = 0; k < 48; k++) {
      const b = (Math.floor(beat / STEP) - k) * STEP;
      if (b < gp.JETS[0] || b > gp.JETS[1] + 0.5) continue;
      const age = (beat - b) / (48 * STEP);
      const [x, y, z] = gp.jet(n, b);
      cloud.add(x + 0.02 * Math.sin(b * 40), y + 0.01 * Math.cos(b * 23) - 0.02 * age, z, 0.095 + 0.20 * age, ...[[1.0, 0.72, 0.10], [0.95, 0.12, 0.08], [0.92, 0.92, 0.95]][n], 0.80 * (1 - age) ** 1.2);
    }
    // a small storm, just for them
    if (rain > 0.01) for (let n = 0; n < 34; n++) {
      const a = n * 2.4;
      const r = 0.72 * Math.sqrt((n + 0.5) / 34);
      cloud.add(r * 1.25 * Math.cos(a) + 0.03 * Math.sin(T * 0.3 + n), 0.90 + 0.05 * Math.sin(n * 1.7), -0.42 + 0.55 * r * Math.sin(a), 0.42 + 0.14 * Math.sin(n * 2.9), 0.27 + 0.75 * bolt, 0.30 + 0.80 * bolt, 0.36 + 0.95 * bolt, 0.42 * rain);
    }
    smoke.end(); sparks.end(); cloud.end();
  }

  drawBolts(beat) {
    if (this.S.calm) return;
    gp.BOLTS.forEach(([b, hard], n) => {
      const age = (beat - b) * (60 / 111);
      if (age < 0 || age > 0.24) return;
      const roll = dice(900 + n + Math.floor(age / 0.07) * 7);
      let p = V(-0.3 + 0.62 * n - 0.32 * (n > 1), 0.86, -0.55);
      const end = V([-0.55, 0.92, 0.10, -0.72][n], 0.012, [-0.62, -0.30, -0.80, -0.35][n]);
      const steps = 11;
      const from = p.clone();
      for (let i = 1; i <= steps; i++) {
        const q = from.clone().lerp(end, i / steps).add(V((roll() - 0.5) * 0.11, 0, (roll() - 0.5) * 0.05).multiplyScalar(i < steps ? 1 : 0));
        const w = 0.0034 * hard * (1 - age * 3);
        this.limb(p, q, w, w, [1.5, 1.6, 1.9], 2);
        if (roll() < 0.3) this.limb(q, q.clone().add(V((roll() - 0.5) * 0.2, -0.09, 0)), w * 0.5, w * 0.2, [1.1, 1.2, 1.6], 2);
        p = q;
      }
    });
  }

  drawCrew(beat, T) {
    const P = gp.PIT;
    if (beat > P.stop - 4 && beat < P.go + 3) {
      const [x, y, h] = gp.place(gp.along(gp.BOX), gp.LANE);
      const work = beat > P.stop && beat < P.go;
      const spots = [[0.32, 0.29, 0], [0.32, -0.29, 0], [-0.32, 0.29, 0], [-0.32, -0.29, 0], [0.66, 0, 1], [-0.64, 0, 2], [0.02, 0.36, 3]];
      spots.forEach(([fwd, left, job], i) => {
        // out of the garage before he is there, and back in when he has gone
        const out = ease(P.stop - 3.9 + 0.1 * i, P.stop - 2.6 + 0.1 * i, beat) * (1 - ease(P.go + 0.9 + 0.1 * i, P.go + 2.2 + 0.1 * i, beat));
        if (out < 0.02) return;
        // nobody stands where a car is about to be
        const wait = job === 1 ? 0.42 * ease(P.go - 0.6, P.go - 0.1, beat) : job === 2 ? 0.42 * (1 - ease(P.stop - 0.3, P.stop + 0.2, beat) * (1 - ease(P.go - 0.6, P.go - 0.1, beat))) : 0;
        const [a, b] = [fwd * SIZE, lerp(0.078, (left + wait) * SIZE, out)];
        const at = this.out(x + Math.cos(h) * a - Math.sin(h) * b, y + Math.sin(h) * a + Math.cos(h) * b, 0);
        const to = this.out(x + Math.cos(h) * a * (job === 1 || job === 2 ? 0 : 1), y + Math.sin(h) * a * (job === 1 || job === 2 ? 0 : 1), 0).sub(at);
        const pump = work ? 0.05 * Math.sin(beat * Math.PI * 4 + i) : 0;
        const run = out < 0.98;
        const w = Math.sin(beat * Math.PI * 2 + i);
        this.figure({ at, h: 0.053, face: Math.atan2(to.x, to.z), suit: CARS[0].paint, trim: [0.08, 0.08, 0.09], cap: [0.95, 0.94, 0.90], crouch: run ? 0 : job === 3 ? 0.02 : 0.20 * (work ? 1 : 0.3), hop: run ? 0.05 * Math.abs(w) : 0, hands: run ? [[-0.13, 0.62, 0.16 * w], [0.13, 0.62, -0.16 * w]] : job === 3 ? [[-0.14, 0.98 + pump, 0.05], [0.14, 0.60, 0.18]] : [[-0.07, 0.42 + pump, 0.30], [0.07, 0.42 - pump, 0.30]] });
      });
    }
    // the grid: everybody fussing over the cars, until it is time to run. Off to the left, all of them, between the cars.
    if (beat > 5 && beat < 31.5) CARS.forEach((c, i) => {
      const slot = gp.SLOT[i];
      const p = this.spots[i];
      const e = slot % 2 ? 1 : -1; // on the outside of their own car, not in front of anybody else's
      for (let n = 0; n < (this.small ? 1 : 2); n++) {
        const come = ease(5.5 + 0.35 * slot + 0.3 * n, 7.5 + 0.35 * slot + 0.3 * n, beat);
        const go = ease(27.8 + 0.1 * slot + 0.3 * n, 30.4 + 0.1 * slot + 0.3 * n, beat);
        const size = Math.min(ease(0, 0.12, come), 1 - ease(0.86, 1, go));
        if (size < 0.02) continue;
        const fwd = (n ? -0.30 : 0.62) * SIZE;
        const by = n ? 0.33 * e * SIZE : 0;
        // in from the grass on the left and out the same way: a road and a half from the car
        const far = 0.24 - 0.06 * (e > 0 ? 1 : 0);
        const left = lerp(lerp(by + far, by, come), by + far, go);
        const at = this.out(p.x + Math.cos(p.h) * fwd - Math.sin(p.h) * left, p.y + Math.sin(p.h) * fwd + Math.cos(p.h) * left, 0);
        const run = (come < 0.98 && come > 0) || go > 0.02;
        const to = run ? this.out(p.x - Math.sin(p.h) * (go > 0.02 ? 9 : -9), p.y + Math.cos(p.h) * (go > 0.02 ? 9 : -9)).sub(at) : this.out(p.x, p.y).sub(at);
        const w = Math.sin(beat * Math.PI * (run ? 2 : 1) + i + n);
        this.figure({ at, h: 0.053 * size, face: Math.atan2(to.x, to.z), suit: c.paint, trim: [0.08, 0.08, 0.09], cap: c.trim, crouch: run ? 0 : 0.14, hop: run ? 0.05 * Math.abs(w) : 0, hands: run ? [[-0.13, 0.62, 0.16 * w], [0.13, 0.62, -0.16 * w]] : [[-0.07, 0.46 + 0.03 * w, 0.26], [0.07, 0.46 - 0.03 * w, 0.26]] });
      }
    });
  }

  // The crash, cleared up: BEA, two marshals, ten pieces, and a crane.
  drawRescue(beat, T) {
    this.drawCrane(beat);
    if (beat < gp.WALL || beat > gp.CLEAR.home) return;
    const b = gp.bea(beat);
    if (b && b.size > 0.02) {
      const w = Math.sin(beat * Math.PI);
      const face = b.walks ? (() => { const c = gp.bea(beat + 0.2) ?? b; const d = this.out(c.x, c.y).sub(this.out(b.x, b.y)); return Math.atan2(d.x, d.z); })() : 0.1;
      this.figure({ at: this.out(b.x, b.y, b.up), h: 0.080 * b.size, face, suit: CARS[9].paint, trim: CARS[9].trim, cap: CARS[9].trim, hop: b.waves ? 0.05 * Math.abs(w) : b.walks ? 0.03 * Math.abs(w) : 0, hands: b.waves ? [[-0.30 - 0.08 * w, 1.06, 0.02], [0.30 + 0.08 * w, 1.06, 0.02]] : [[-0.13, 0.55, 0.12 * w], [0.13, 0.55, -0.12 * w]] });
    }
    for (const m of [0, 1]) {
      const p = gp.marshal(m, beat);
      if (!p || p.size < 0.02) continue;
      const w = Math.sin(beat * Math.PI * 2 + m);
      const d = this.out(p.x + Math.cos(p.way), p.y + Math.sin(p.way)).sub(this.out(p.x, p.y));
      this.figure({ at: this.out(p.x, p.y), h: 0.058 * p.size, face: Math.atan2(d.x, d.z), suit: [1.0, 0.36, 0.04], trim: [0.85, 0.95, 0.15], cap: [0.95, 0.95, 0.95], crouch: p.walks ? 0 : 0.16, lean: p.walks ? 0 : 0.5, hop: p.walks ? 0.05 * Math.abs(w) : 0, hands: p.walks ? [[-0.12, 0.60, 0.15 * w], [0.12, 0.60, -0.15 * w]] : [[-0.06, 0.24, 0.30], [0.06, 0.24, 0.30]] });
    }
    gp.SCRAP.forEach(({ to, lands, gone }, n) => {
      const up = ease(gone - 0.1, gone + 0.25, beat);
      if (up >= 1) return;
      const u = clamp((beat - gp.WALL) / (lands - gp.WALL));
      const s = (beat - gp.WALL) * (60 / 111);
      const roll = (1 - u) * 14 + n;
      const p = this.out(lerp(gp.LOOSE[0], to[0], u), lerp(gp.LOOSE[1], to[1], u), (n < 2 ? 0.012 : 0.003) + (0.16 + 0.03 * (n % 4)) * 4 * u * (1 - u) + 0.05 * up);
      const k = 1 - up;
      if (n < 2) { const a = V(Math.cos(s * 6 + n) * (1 - u), 0.3 + u, Math.sin(s * 6 + n) * (1 - u)).normalize().multiplyScalar(0.0040 * k); this.limb(p.clone().sub(a), p.clone().add(a), 0.0105 * k, 0.0105 * k, [0.05, 0.05, 0.05], 0.05); return; }
      const e = V(Math.cos(roll), u < 1 ? Math.sin(roll * 1.3) : 0, Math.sin(roll)).multiplyScalar((0.0095 + 0.003 * (n % 3)) * k);
      this.limb(p.clone().sub(e), p.clone().add(e), 0.0022 * k, 0.0022 * k, n % 3 ? [0.10, 0.10, 0.11] : CARS[9].paint, 0.3);
    });
  }

  // It swings over, takes hold, lifts, and puts it down on the back.
  drawCrane(beat) {
    const C = gp.CLEAR;
    const t = this.truck;
    const on = (fwd, h) => this.out(t.x + Math.cos(t.h) * fwd, t.y + Math.sin(t.h) * fwd, h);
    const c = this.spots[WHO.BEA];
    const busy = ease(C.there + 0.2, C.hook - 0.5, beat) * (1 - ease(C.down + 0.3, C.down + 1.6, beat));
    const tip = on(-0.095, 0.098).lerp(this.out(c.x, c.y, 0.165), busy);
    const [foot, top] = [on(0.050, 0.030), on(0.050, 0.105)];
    const steel = [0.96, 0.70, 0.06];
    this.limb(foot, top, 0.0062, 0.0052, steel, 0.3); this.limb(top, tip, 0.0050, 0.0032, steel, 0.3);
    if (busy > 0.98) {
      const reach = ease(C.hook - 0.5, C.hook, beat) * (1 - ease(C.down, C.down + 0.3, beat));
      const end = tip.clone().lerp(this.out(c.x, c.y, c.up + 0.034), reach);
      this.limb(tip, end, 0.0012, 0.0012, [0.7, 0.7, 0.72], 0.4); this.limb(end, end.clone().add(V(0, 0.004, 0)), 0.0036, 0.0036, [0.9, 0.2, 0.05], 0.4);
    }
  }

  // Three of them, in step, with coloured smoke.
  drawJets(beat) {
    if (beat < gp.JETS[0] || beat > gp.JETS[1] + 0.4) return;
    for (let n = 0; n < 3; n++) {
      const [p, q] = [V(...gp.jet(n, beat)), V(...gp.jet(n, beat + 0.05))];
      const d = q.sub(p).normalize();
      const side = V(-d.z, 0, d.x).normalize();
      const at = (f, s, u = 0) => p.clone().addScaledVector(d, f).addScaledVector(side, s).add(V(0, u, 0));
      const [grey, tint] = [[0.55, 0.57, 0.62], [[1.0, 0.70, 0.08], [0.9, 0.10, 0.06], [0.95, 0.95, 0.95]][n]];
      this.limb(at(-0.055, 0), at(0.050, 0), 0.0095, 0.0040, grey, 0.7); this.limb(at(0.050, 0), at(0.080, 0), 0.0040, 0.0010, grey, 0.7);
      for (const e of [-1, 1]) { this.limb(at(0.012, 0), at(-0.036, 0.058 * e), 0.0052, 0.0022, tint, 0.5); this.limb(at(-0.040, 0), at(-0.062, 0.026 * e), 0.0036, 0.0018, grey, 0.5); }
      this.limb(at(-0.038, 0), at(-0.062, 0, 0.026), 0.0038, 0.0018, tint, 0.5);
    }
  }

  drawPodium(beat, T, here) {
    const { STAGE: G } = gp;
    const { u } = this;
    const rise = ease(G.rise, G.up, beat) * here;
    this.stage.visible = rise > 0.001;
    this.cup.visible = false;
    u.uMouth7.value.forEach((m) => (m.w = 0));
    for (const o of [...(this.trio ?? []).map((d) => d.mesh), ...this.bottles]) o.visible = false;
    if (!this.stage.visible || !this.trio) return;
    const sink = -0.14 * TALL * (1 - rise);
    const fold = ease(0.05, 0.60, here); // when it all goes back into the record, so do they
    if (fold < 0.02) { this.stage.visible = false; return; }
    this.stage.position.y = LEVEL + sink;
    const order = [0, 1, 2]; // RON, VEX, IVY
    order.forEach((who, k) => {
      const [x, top] = this.steps[k];
      const land = [G.first, G.second, G.third][k];
      if (beat < land - 1) return;
      // one jump, from the cockpit to the step
      const fly = clamp(beat - (land - 1));
      const h = lerp(0.065, 0.172 * TALL, ease(0, 0.9, fly)) * fold;
      const car = this.spots[who];
      const at = this.out(car.x, car.y, 0.03).lerp(V(x, LEVEL + sink + top, 0.004), fly).add(V(0, 0.17 * 4 * fly * (1 - fly), 0));
      const c = CARS[who];
      const since = beat - land;
      const pulse = Math.abs(Math.sin(beat * Math.PI));
      const pop = [G.cork, G.cork + 1.25, G.cork + 2.25][k];
      const bottle = beat > G.cup + 0.9;
      const down = since > 0 ? Math.exp(-3.2 * since) * Math.cos(since * 7) : 0; // the knees take it
      const o = { at, h, face: [0, 0.34, -0.34][k], crouch: 0.012 + 0.10 * Math.max(0, down), tuck: Math.sin(Math.PI * clamp(fly)) * (fly < 1 ? 1 : 0), sway: 0.035 * Math.sin(beat * Math.PI / 2 + k), look: 0.22 * Math.sin(beat * 0.55 + k * 2.1), nod: 0.05 * Math.cos(beat * Math.PI * 2), wide: 0.012 };
      const side = Math.sin(beat * Math.PI / 2 + k * 1.3);
      let hop = 0;
      if (since < 0) o.hands = [[-0.20, 0.96, 0.04], [0.20, 0.96, 0.04]];
      else if (since < 1.6 || (k === 0 && beat < G.cup - 1.5)) { // fists, on the beat
        const up = 0.06 * pulse;
        o.hands = [[-0.17, 1.02 + up, 0.03], [0.17, 1.02 + up, 0.03]]; hop = 0.05 * pulse; o.nod = -0.18; o.lean = -0.06;
      } else if (k === 0 && !bottle) {
        const lift = ease(G.cup - 0.9, G.cup, beat);
        o.hands = [[-0.075, 0.67 + 0.40 * lift, 0.19 - 0.13 * lift], [0.075, 0.67 + 0.40 * lift, 0.19 - 0.13 * lift]];
        hop = 0.05 * pulse * lift; o.nod = lerp(0.25, -0.30, lift); o.look = 0; o.lean = -0.08 * lift;
      } else if (!bottle) { // clapping, on the beat, and looking at whoever is getting something
        const a = 0.028 + 0.060 * (1 - Math.abs(Math.cos(beat * Math.PI)) ** 0.5);
        o.hands = [[-a, 0.72, 0.20], [a, 0.72, 0.20]]; o.look = [0, 0.45, -0.45][k];
      } else {
        const shake = beat < pop ? 0.045 * Math.sin(beat * Math.PI * 4) : 0.010 * Math.sin(beat * Math.PI * 2);
        const out = ease(pop - 0.3, pop, beat);
        o.hands = [[-0.035, 0.57 + shake + 0.10 * out, 0.175 + 0.02 * out], [0.045, 0.71 + shake + 0.13 * out, 0.205 + 0.04 * out]];
        o.twist = out * (k === 0 ? 0.42 * Math.sin((beat - pop) * Math.PI / 4 + 0.9) : [0, 0.25, -0.25][k] + 0.12 * side);
        o.lean = 0.10 * (1 - out) - 0.10 * out; o.crouch += 0.035 * (1 - out) + 0.012 * pulse; o.nod = lerp(0.30, -0.12, out); o.wide = 0.03;
        hop = beat > pop ? 0.02 * pulse : 0;
        if (out > 0) { o.hands = o.hands.map(([x, y, z]) => [x * Math.cos(o.twist) + z * Math.sin(o.twist), y, z * Math.cos(o.twist) - x * Math.sin(o.twist)]); }
      }
      at.y += hop * h;
      this.trio[who].mesh.visible = true;
      this.stood.value[k].set(at.x, at.z + 0.006);
      const [lh, rh] = this.trio[who].pose(o);
      const tall = TALL * fold;
      if (k === 0 && beat > G.cup - 1.6) {
        // the cup: into his hands, over his head, then down by his feet for the important part
        const set = ease(G.cup + 0.7, G.cup + 1.1, beat);
        const held = lh.clone().add(rh).multiplyScalar(0.5).add(V(0, -0.024 * tall, 0));
        this.cup.visible = true;
        this.cup.position.copy(held.lerp(V(x + 0.040 * tall, LEVEL + sink + top, 0.042 * tall), set));
        this.cup.scale.setScalar(0.058 * tall * ease(G.cup - 1.6, G.cup - 1.1, beat));
      }
      if (bottle) {
        const dir = rh.clone().sub(lh).normalize();
        const out = ease(pop - 0.3, pop, beat);
        const aim = k === 0 ? V(Math.sin((beat - pop) * Math.PI / 4 + 0.9) * 0.95, 1.0, 0.45) : V(k === 1 ? 0.95 : -0.95, 0.95, 0.10);
        dir.lerp(aim.normalize(), 0.6 * out).normalize();
        const size = 0.070 * tall * ease(G.cup + 0.9, G.cup + 1.2, beat);
        const heel = lh.clone().addScaledVector(dir, -0.24 * size);
        const mouth = heel.clone().addScaledVector(dir, size);
        const b = this.bottles[k];
        b.visible = true; b.position.copy(heel); b.scale.setScalar(size); b.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
        const t = beat - pop;
        if (t > 0) {
          // it goes in bursts, on the beat, for as long as anybody is watching
          const push = (1 + 0.35 * Math.exp(-0.9 * t)) * Math.exp(-0.05 * t) * (0.72 + 0.28 * Math.exp(-3 * (beat % 1)));
          u.uMouth7.value[k].set(mouth.x, mouth.y, mouth.z, clamp(t * 6) * here);
          u.uAim7.value[k].set(dir.x, dir.y, dir.z, (k ? 0.72 : 0.98) * push);
          const s = t * (60 / 111);
          if (s < 1.4) { const p = mouth.clone().add(V(dir.x * 0.5 * s, 0.85 * s - 1.1 * s * s, dir.z * 0.5 * s)); if (p.y > 0) this.limb(p, p.clone().add(V(0.004 * Math.sin(s * 30), 0.004 * Math.cos(s * 30), 0)), 0.0060, 0.0060, [0.85, 0.66, 0.42]); }
        }
      }
    });
  }

  // ---------------------------------------------------------------- writing

  write(beat, T) {
    const f = this.field(Math.min(beat, gp.FLAG));
    const lap = clamp(Math.floor(f[1].lap) + 1, 1, gp.LAPS);
    const me = f[0].place;
    const order = f.map((c, i) => [c.place, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i).filter((i) => i !== WHO.BEA || beat < gp.CRASH);
    const red = gp.red(T);
    const won = beat >= gp.FLAG;
    const lined = beat >= gp.PARK && beat < LIGHTS; // the lamps
    const note = [[28, ''], [gp.DRUMS, 'CLEAR THE GRID'], [gp.PARK, 'FORMATION LAP'], [LIGHTS, ''], [LIGHTS + 4, 'GO GO GO'], [192, ''], [206, 'BOX BOX'], [gp.CRASH, ''], [244, 'YELLOW'], [274, 'SAFETY CAR'], [gp.GREEN, 'IN THIS LAP'], [287.5, 'GREEN'], [341, ''], [345, 'LAST LAP'], [gp.FLAG, ''], [999, 'RON WINS']].find(([b]) => beat < b)[1];
    const ink = ['YELLOW', 'SAFETY CAR', 'IN THIS LAP', 'CLEAR THE GRID'].includes(note) ? '#ffb400' : note === 'GREEN' || note === 'GO GO GO' ? '#3df07a' : '#ffd21f';
    const flash = note && beat % 1 > 0.5 && beat < gp.FLAG + 6 ? 1 : 0;
    this.board.say([red, lined, lap, note, flash, note ? '' : order.slice(0, 4)].join(), (g, w, h) => {
      g.fillStyle = '#07080a'; g.fillRect(0, 0, w, h);
      g.textBaseline = 'middle';
      if (lined) {
        for (let i = 0; i < 5; i++) { g.fillStyle = i < red ? '#ff1c10' : '#26090a'; g.beginPath(); g.arc(w / 2 + (i - 2) * 150, h / 2, 60, 0, TAU); g.fill(); if (i < red) { g.fillStyle = '#ff9a80'; g.beginPath(); g.arc(w / 2 + (i - 2) * 150, h / 2, 26, 0, TAU); g.fill(); } }
      } else if (note) {
        if (flash) { g.fillStyle = ink; g.fillRect(0, 0, w, h); }
        g.fillStyle = flash ? '#07080a' : ink; g.font = FONT(120); g.textAlign = 'center'; g.fillText(note, w / 2, h / 2 + 6, w - 40);
      } else {
        g.textAlign = 'left'; g.font = FONT(84);
        g.fillStyle = '#ffd21f'; g.fillText(`${lap}/${gp.LAPS}`, 24, h / 2 + 4);
        order.slice(0, 4).forEach((i, k) => { const x = 330 + k * 175; g.fillStyle = css(CARS[i].paint); g.fillRect(x - 6, 26, 158, h - 52); g.fillStyle = onPaint(i); g.font = FONT(76); g.fillText(CARS[i].name, x + 4, h / 2 + 4); });
      }
    });
    const panel = (sign, small, big, colour) => sign.say(small + big + colour, (g, w, h) => {
      g.fillStyle = '#0a0a08'; g.fillRect(0, 0, w, h);
      g.fillStyle = colour; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = FONT(38); g.fillText(small, w / 2, 34, w - 20); g.font = FONT(96); g.fillText(big, w / 2, h / 2 + 24, w - 16);
    });
    panel(this.panels[0], won ? 'WINNER' : beat < LIGHTS ? 'LAPS' : 'LAP', won ? 'RON' : beat < LIGHTS ? `${gp.LAPS}` : `${lap}/${gp.LAPS}`, '#ffd21f');
    panel(this.panels[1], won ? 'FROM' : 'RON', won ? 'P9' : `P${beat < LIGHTS ? 2 : me}`, won || me === 1 ? '#3df07a' : me <= 3 ? '#ffd21f' : '#ffffff');
    // names over the ones to watch
    const fight = gp.PASSES.filter(([b]) => b > 76 && beat > b - 2.5 && beat < b + 1.2).map(([, who]) => who);
    if ((beat > 150 && beat < 190) || (beat > 322 && beat < 357) || (beat > 50 && beat < 70)) fight.push('VEX');
    if (beat > 226 && beat < 243) fight.push('BEA');
    // point at a car and it tells you who it is
    const k = this.S.finger();
    const mine = k.w > 0.3 ? this.spots.map((p, i) => { const o = this.out(p.x, p.y); return [Math.hypot(o.x - k.x, -o.z - k.y), i]; }).sort((a, b) => a[0] - b[0])[0] : null;
    if (mine && mine[0] < 0.13 && mine[1]) fight.push(CARS[mine[1]].name);
    this.tags.forEach((tag, i) => {
      const p = this.spots[i];
      const on = i ? fight.includes(CARS[i].name) : beat > 16 && beat < 362;
      tag.material.opacity += ((on ? 0.95 : 0) * this.here - tag.material.opacity) * 0.16;
      tag.visible = tag.material.opacity > 0.01;
      tag.position.set(p.x, LEVEL + 0.052 + p.up, -p.y);
      const w = (this.small ? 0.262 : 0.196) * (i ? 0.88 : 1);
      tag.scale.set(w, w / 4, 1);
      if (tag.visible) tag.say(i === WHO.BEA && beat > gp.CRASH ? 'OUT' : `P${f[i].place}`);
      // only when somebody really is alongside: the car nearer to you has its plate below it, so that neither is covered
      const beside = (i ? [0] : fight.map((name) => WHO[name])).map((k) => this.spots[k]).filter((o) => Math.hypot(o.x - p.x, o.y - p.y) < 0.21);
      const front = beside.some((o) => this.out(p.x, p.y).z > this.out(o.x, o.y).z);
      tag.center.y += ((front ? 2.35 : -0.7) - tag.center.y) * (tag.material.opacity < 0.05 ? 1 : 0.14);
    });
  }

  reflect() {
    if (!this.group.visible || this.u.uWet7.value < 0.02) return;
    this.mirror.draw(this.S.scene, this.S.camera, [this.ground, this.road, this.lane, this.rain, this.cloud.mesh, this.S.platter, this.S.floor, ...this.tags, ...this.S.backdrop, ...this.S.spines.map(({ mesh }) => mesh)]);
  }
}
