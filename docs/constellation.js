// The lake, the cat, and what the cat is made of.
import * as THREE from 'three';
import { TEXT } from './glyphs.js';
import { Rig, loadPanther } from './rig.js';
import { Water, Mirror } from './water.js';
import * as cat from './star_panther.js';

const LEVEL = 0.0085;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GIANT = { tall: 0.66, at: [-0.06, 0.30], floats: 0.17 }; // where, and how far its paws stay off the water
const GOLD = [1, 0.76, 0.3];
const PASS = 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

const SKINNED = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
attribute float aEye;
varying vec3 vW, vN, vRest; varying vec2 vUv2; varying float vEye;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.);
  vN = mat3(modelMatrix) * objectNormal; vRest = position; vUv2 = uv; vEye = aEye;
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// Cut, not shaded: black, a few greens that are nearly black, and hard bright edges where light catches it.
const COAT = /* glsl */ `
${TEXT}
uniform sampler2D uPicture;
uniform float uSolid, uCellPx, uGlow6;
varying vec3 vW, vN, vRest; varying vec2 vUv2; varying float vEye;
void main() {
  // it comes and goes in little pieces
  if (hash(floor(vRest.xy * 70.) + floor(vRest.z * 70.) * 7.) > uSolid * 1.02) discard;
  vec3 d = normalize(vW - cameraPosition), n = normalize(vN);
  if (dot(n, d) > 0.) n = normalize(n - 1.02 * dot(n, d) * d);
  vec3 paint = texture2D(uPicture, vUv2).rgb;
  if (vEye > .5) {
    float lit = smoothstep(.06, .26, max(paint.r, paint.g));
    gl_FragColor = vec4(mix(vec3(.004), mix(paint * 2.2, vec3(1., .76, .18), .65) * 1.25, lit) * uDip, 1.);
    return;
  }
  // the painter put the muscles in; this only says where they turn
  float fur = paint.g, bump = clamp((fur - .22) * 2.2, -.4, .6);
  float edge = 1. - max(dot(n, -d), 0.), top = dot(n, normalize(vec3(-.38, .82, .22))), front = dot(n, normalize(vec3(-.80, .52, .30))), lamp = dot(n, normalize(uMoon - vW));
  vec2 q = gl_FragCoord.xy / (uCellPx * vec2(1., 1.72));
  vec2 ink = text(q, vec2(dFdx(q.x), 0.), vec2(0., dFdy(q.y)), 231., .3);
  float print_ = .82 + .36 * ink.x, clear = .45 + .55 * shade(vW, n);
  vec3 c = vec3(.006, .010, .0095) + ink.x * vec3(.006, .014, .012);
  // painted muscle, brought up where it faces us
  float facing = max(dot(n, normalize(vec3(-.35, .30, .88))), 0.), brawn = smoothstep(.13, .42, fur);
  c += brawn * (.35 + .65 * facing) * vec3(.034, .056, .052) * print_;
  c = mix(c, vec3(.080, .126, .116) * print_, smoothstep(.62, .74, brawn * (.40 + .72 * facing)) * .8);
  c = mix(c, vec3(.19, .285, .26) * print_, smoothstep(.40, .47, fur) * smoothstep(.15, .5, facing) * .7);
  float plane = top + .55 * bump;
  c = mix(c, vec3(.022, .038, .036) * print_ * (.6 + fur), smoothstep(.30, .40, plane) * clear);
  c = mix(c, vec3(.058, .092, .086) * print_ * (.6 + fur), smoothstep(.74, .82, plane) * clear);
  // a glint along each muscle
  float streak = dot(reflect(d, n), normalize(vec3(-.42, .72, .48))) + .16 * bump;
  c = mix(c, vec3(.20, .30, .275) * print_, smoothstep(.968, .990, streak) * .55 * clear);
  c = mix(c, vec3(.05, .36, .27) * print_, smoothstep(1.04, 1.10, edge + .42 * max(-n.y, 0.) + .16 * max(n.x, 0.)));
  c = mix(c, vec3(.66, .86, .79) * print_, smoothstep(1.06, 1.12, edge + .50 * max(top, .92 * front) + .10 * bump) * (.35 + .65 * clear));
  c = mix(c, vec3(1., .76, .32) * print_, smoothstep(1.14, 1.20, edge + .50 * lamp));
  c += vec3(.34, .52, .54) * exp(-sq((vW.y - ${LEVEL.toFixed(4)}) / .0036)) * .80;                      // a thin bright line where the water climbs up the leg
  if (!gl_FrontFacing) c = vec3(.004, .010, .009); // looking in through a hole
  else c += uGlow6 * pow(edge, 1.6) * mix(vec3(.10, .78, .74), vec3(.46, .50, 1.), smoothstep(-.6, .6, vW.x + .25)) * .9; // the colours it is about to have
  gl_FragColor = vec4(c * uDip, 1.);
}`;

// The big one is mostly not there: an edge, some mist, and a great many stars.
const GHOST = /* glsl */ `
precision highp float;
uniform sampler2D uPicture;
uniform float uGiant, uShow6, uDip, uKick, uTime;
varying vec3 vW, vN, vRest; varying vec2 vUv2; varying float vEye;
float dice(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p) {
  vec3 c = floor(p), f = p - c; f = f * f * (3. - 2. * f);
  return mix(mix(mix(dice(c), dice(c + vec3(1., 0., 0.)), f.x), mix(dice(c + vec3(0., 1., 0.)), dice(c + vec3(1., 1., 0.)), f.x), f.y),
             mix(mix(dice(c + vec3(0., 0., 1.)), dice(c + vec3(1., 0., 1.)), f.x), mix(dice(c + vec3(0., 1., 1.)), dice(c + 1.), f.x), f.y), f.z);
}
// star dust that lives in the body, and goes where the body goes
vec3 dust(vec3 p, float size, float some) {
  vec3 x = p * size, c = floor(x), f = x - c - .5;
  float luck = dice(c + 3.), big = dice(c + 11.), wide = length(fwidth(x));
  vec3 off = (vec3(dice(c + 5.), dice(c + 7.), dice(c + 9.)) - .5) * .6;
  float core = .13 + .16 * big * big;
  float lit = smoothstep(core + min(wide, .4), 0., length(f - off)) * min(1., core / (.25 * wide + .001)) * step(luck, some);
  return mix(vec3(.70, .95, 1.), vec3(1., .86, .62), step(.6, dice(c + 13.))) * lit * (.4 + 1.3 * big) * (.7 + .3 * sin(uTime * (1. + 3. * luck) + big * 50.));
}
void main() {
  vec3 d = normalize(vW - cameraPosition), n = normalize(vN);
  float rim = pow(clamp(1. - abs(dot(n, d)), 0., 1.), 2.2);
  float mist = noise3(vRest * 5. + vec3(0., 0., uTime * .22)) * .65 + noise3(vRest * 12. - vec3(0., 0., uTime * .3)) * .35;
  vec3 tint = mix(vec3(.10, .78, .74), vec3(.46, .50, 1.), smoothstep(-.6, .6, vW.x + .5 * mist));
  vec3 c = vec3(.004, .012, .024) + tint * (.95 * rim + .34 * mist * mist);
  c += dust(vRest, 34., .34) * .62 + dust(vRest + 4., 62., .45) * .34;
  if (vEye > .5) c = vec3(1., .82, .34) * 1.3;
  float reveal = smoothstep(0., .5, uGiant - .5 * smoothstep(-1.1, 1.1, vW.x));
  // it lets some of the lake through, not all of it: a piece of night, walking about
  gl_FragColor = vec4(c * reveal * (.88 + .30 * uKick) * uDip * uShow6, .60 * reveal * uShow6);
}`;

const LAKE_FRAG = /* glsl */ `
${TEXT}
#define TAU 6.2831853
uniform float uShow6, uSpin6, uFlood6, uSolid, uStars, uGiant;
uniform vec2 uNeedle6;
uniform sampler2D uWater, uMirror6;
uniform mat4 uMirrorM;
uniform float uWaterPx, uCalm6;
varying vec3 vW;
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec2 along(vec2 p, vec2 dx, vec2 dy, float rowH, float charW, float seed, float wordy) {
  float r = length(p), row = floor(r / rowH), mid = (row + .5) * rowH;
  float n = max(3., floor(TAU * mid / charW));
  vec2 tang = vec2(-p.y, p.x) / max(r * r, 1e-4) / TAU * n, rad = p / max(r, 1e-3) / rowH;
  float a = fract(atan(p.y, p.x) / TAU);
  return text(vec2(a * n, row + 1. - fract(r / rowH)), vec2(dot(tang, dx), dot(rad, dx)), vec2(dot(tang, dy), dot(rad, dy)), seed, wordy);
}
// how the surface leans: what the paws did, and a breath of wind over all of it
float high(vec2 p) { p *= min(1., .962 / max(length(p), 1e-3)); return texture2D(uWater, p * .5 + .5).r; }
float noise(vec2 p) {
  vec2 c = floor(p), f = p - c; f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(c), hash(c + vec2(1., 0.)), f.x), mix(hash(c + vec2(0., 1.)), hash(c + 1.), f.x), f.y);
}
float breeze(vec2 p) {
  float t = uTime * uCalm6;
  vec2 q = p + .05 * vec2(noise(p * 3. + t * .21), noise(p * 3. - t * .17 + 9.));
  return .0125 * noise(q * 3.6 + vec2(t * .40, t * .16)) + .0046 * noise(q * 11. - vec2(t * .42, -t * .60)) + .0015 * noise(q * 23. + vec2(-t * .75, t * .66)) + .0006 * noise(q * 47. + vec2(t * 1.1, t * .8));
}
float swell(vec2 p) { float t = uTime * uCalm6; return .0125 * noise(p * 2.7 + vec2(t * .30, t * .12)) + .0050 * noise(p * 5.6 - vec2(t * .22, -t * .31)); }
// The sky over the lake. There is no ceiling when you look down.
float cloud(vec2 p) { float a = 0., w = .5; for (int i = 0; i < 4; i++) { a += w * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; w *= .5; } return a / .9375; }
vec3 pinpoints(vec2 p, float size, float some, float seed) {
  vec2 c = floor(p * size), f = fract(p * size) - .5;
  float luck = hash(c + seed), big = hash(c + seed + 2.);
  vec2 off = (vec2(hash(c + seed + 5.), hash(c + seed + 9.)) - .5) * .8;
  vec2 fw = fwidth(p * size); float d = length(f - off), wide = max(fw.x, fw.y), core = (.030 + .055 * big * big) * min(1., size / 24. + .25);
  float dot_ = smoothstep(core + min(wide, .34) * .8, .0, d) * 1.5 * core / (core + .22 * min(wide, 3.)); // smeared, not multiplied
  vec3 tint = mix(vec3(.72, .92, 1.), vec3(1., .84, .60), hash(c + seed + 7.));
  return tint * dot_ * step(luck, some) * (.35 + 1.5 * big * big * big) * (.75 + .25 * sin(uTime * (1. + 3. * luck) + big * 60.));
}
vec3 galaxy(vec2 p, vec2 q) {                                             // p: where to look for the glow. q: for the stars, which bend less, so they stay points
  p = rot(p, -.62 + .0035 * uTime);                                       // the band runs corner to corner, and the night turns
  q = rot(q, -.62 + .0035 * uTime);
  float bend = .10 * sin(p.x * 1.7 + .6) + .16 * (cloud(p * 1.3 + 7.) - .5), b = p.y + bend, a = p.x;
  float heart = exp(-sq((a + .05) / .55)), wide = .30 + .12 * heart;
  float glow = exp(-sq(b / wide)), core = exp(-sq(b / (.135 + .075 * heart)));
  float puff = cloud(p * vec2(2.6, 4.2) + 2.), fine = cloud(p * vec2(7., 12.) - 4.);
  // dark rivers of dust down the middle, splitting it in two, with side streams
  float river = smoothstep(.43, .60, cloud(p * vec2(1.9, 4.8) + 11.) * .66 + fine * .38) * exp(-sq((b - .03) / (.150 + .05 * heart)));
  float dim = smoothstep(.30, .85, puff);
  vec3 c = vec3(.004, .010, .017) + glow * (.25 + 1.30 * dim) * vec3(.095, .172, .235);
  c += core * (.30 + 1.10 * fine) * mix(vec3(.24, .29, .33), vec3(.74, .56, .33), heart) * (.55 + .80 * heart);
  c += glow * smoothstep(.62, .80, cloud(p * 4.6 + 21.)) * vec3(.36, .10, .16) * .8;      // red clouds, here and there
  c += glow * smoothstep(.64, .82, cloud(p * 4.1 - 13.)) * vec3(.07, .27, .34) * .8;       // and blue ones
  c *= 1. - .90 * river;
  c = c / (1. + .85 * max(c.r, max(c.g, c.b)));                                       // bright, never burnt
  float many = .07 + .80 * glow, hid = 1. - .75 * river;
  c += pinpoints(q, 11., .10 + .16 * glow, 3.) * 3.0 + pinpoints(q, 25., many * .55, 17.) * 2.2 * hid + pinpoints(q, 48., many * .85, 41.) * 1.7 * hid + pinpoints(q, 86., many, 67.) * 1.2 * hid;
  return c;
}
// one layer of stars, a long way down
vec3 stars(vec2 p, float size, float some, float seed) {
  vec2 c = floor(p * size), f = fract(p * size) - .5;
  float luck = hash(c + seed);
  if (luck > some) return vec3(0.);
  vec2 off = (vec2(hash(c + seed + 5.), hash(c + seed + 9.)) - .5) * .7;
  float d = length(f - off), big = .5 + hash(c + seed + 2.);
  float twinkle = .62 + .38 * sin(uTime * (1. + 2. * hash(c + 3.)) + luck * 90.);
  vec3 tint = mix(vec3(.72, .95, .90), vec3(1., .80, .42), step(.55, hash(c + seed + 7.)));
  return tint * twinkle * (smoothstep(.13 * big, .02, d) + .16 * smoothstep(.42 * big, 0., d));
}
void main() {
  vec2 w = vec2(vW.x, -vW.z), wx = dFdx(w), wy = dFdy(w);
  float r = length(w), th = atan(w.y, w.x);
  vec2 p = rot(w, -uSpin6), px = rot(wx, -uSpin6), py = rot(wy, -uSpin6);
  vec2 t = along(p, px, py, .0435, .0245, 241., .34);

  // dry: green-black vinyl, and an eye on the label
  float groove = 1. - .7 * smoothstep(.72, 1., abs(fract(r / .0435) - .5) * 2.);
  float sheen = pow(abs(cos(th - 1.05)), 16.) + .8 * pow(abs(cos(th + .72)), 20.);
  vec3 vinyl = vec3(.024, .036, .032) * groove * (1. + 1.3 * sheen);
  vinyl += (.10 + t.x) * mix(vec3(.12, .46, .34), vec3(.66, .50, .22), step(0., w.x)) * sheen * .60 * groove;
  vinyl += t.x * vec3(.11, .20, .17) * (.7 + .5 * t.y);
  if (r < .24) {
    vec2 lt = along(p, px, py, .034, .022, 243., .5);
    float px1 = max(length(px), length(py)) + .0008;                                    // one pixel, so that nothing has a hard edge
    // One eye, very close. The hole in the record is the hole in the eye
    vec2 e = p + vec2(-.005, .022);
    // the lids: a heavy brow that slopes down to the nose, a round lower lid, and the wet corner
    float over = (.0661 - .507 * e.x - 2.98 * e.x * e.x - e.y) / length(vec2(1., .507 + 5.96 * e.x));
    float ball = (1. - length((e - vec2(-.002, .030)) / vec2(.137, .122))) * .125, corner = (1. - length((e - vec2(.086, -.060)) / vec2(.060, .031))) * .034;
    float open = min(over, max(ball, corner));
    // fur: short hairs, all lying away from the eye. The light comes from the left
    vec2 off = e - vec2(.015, .0), lay = normalize(off + 1e-5);
    float hair = noise(lay * 26. + length(off) * 17.) * .55 + noise(lay * 61. - length(off) * 31.) * .45;
    float lit = .16 + .95 * smoothstep(.10, -.15, e.x) * smoothstep(-.02, .05, abs(e.y - .02)) + .40 * smoothstep(-.09, -.15, e.y) * smoothstep(.12, .0, e.x);
    vec3 face = vec3(.007, .010, .015) + vec3(.125, .165, .240) * smoothstep(.34, .80, hair) * lit * (.62 + .9 * lt.x);
    face += vec3(.16, .20, .27) * exp(-sq((open + .0185) / .0055)) * (.25 + .75 * smoothstep(.06, -.12, e.x)) * (.4 + .9 * hair);   // pale skin round the lids
    face *= 1. - .94 * exp(-sq(max(-open - .003, 0.) / .0080));                         // black liner
    // the iris: amber, pleated like cloth, darker at the edge and in the shade of the brow
    vec2 in_ = e - vec2(-.0096, .004);
    vec2 way = normalize(in_ - vec2(.004, .020) + 1e-5);
    float d = length(in_ * vec2(1., 1.20)), pleat = noise(way * 15. + d * 30.) * .6 + noise(way * 34. - d * 55.) * .4;
    vec3 iris = mix(vec3(.58, .19, .02), vec3(1., .66, .17), smoothstep(.22, .74, pleat)) * mix(1.25, .80, smoothstep(.02, .11, d));
    iris *= .34 + .66 * smoothstep(.004, .046, over);
    iris = mix(iris, vec3(.010, .007, .006), smoothstep(.098, .113, d));
    // the pupil: small, a drop hanging from the lid
    vec2 u = e - vec2(-.005, .028); float drop_ = u.y / .037;
    float slit = abs(u.x) - .0155 * sqrt(max(0., 1. - drop_ * drop_)) * (.80 - .42 * drop_);
    iris = mix(iris, vec3(.003), smoothstep(.0014 + px1, -px1, slit));
    // wet: the sky under the brow, and a bright line along the lower lid
    iris += vec3(.80, .90, 1.) * exp(-sq((over - .0150) / .0075)) * smoothstep(-.100, -.070, e.x) * smoothstep(-.012, -.030, e.x) * smoothstep(.30, .62, noise(e * vec2(95., 60.))) * 1.1;
    iris += vec3(.45, .55, .68) * exp(-sq((open - .0060) / .0026)) * smoothstep(-.02, -.06, e.y) * (.18 + .7 * smoothstep(.07, .10, e.x));
    face = mix(face, iris, smoothstep(-px1, px1, open));
    face = mix(face, vec3(.92, .62, .17) * (.55 + .6 * lt.x), smoothstep(.2100 - px1, .2100 + px1, r));                 // a thin gold edge
    face = mix(face, vec3(.05, .055, .06), smoothstep(.0085, .0065, r));                                                  // the pin, black in black
    face += vec3(.55, .62, .70) * exp(-sq(length(p - vec2(-.0022, .0026)) / .0020));
    vinyl = mix(vinyl, face, smoothstep(.232, .226, r));
  }

  // wet
  float e = uWaterPx * 2.;
  float h = high(p), hx = high(p + vec2(e, 0.)), hX = high(p - vec2(e, 0.)), hy = high(p + vec2(0., e)), hY = high(p - vec2(0., e));
  vec2 lean = vec2(hx - hX, hy - hY) / (2. * e);
  float d2 = .004, b0 = breeze(p);
  vec2 wind = vec2(breeze(p + vec2(d2, 0.)) - b0, breeze(p + vec2(0., d2)) - b0) / d2;
  float rimward = smoothstep(.90, .995, r);
  vec2 slope = lean * 2.3 + wind;
  vec2 tilt = rot(slope, uSpin6) + w / max(r, 1e-3) * rimward * .30;                   // it climbs the edge a little
  vec3 n = normalize(vec3(-tilt.x, 1., tilt.y)), v = normalize(cameraPosition - vW);
  float focus = clamp(-(hx + hX + hy + hY - 4. * h) / (e * e) * .034, -.7, 1.8);          // a crest is a lens

  // down through it: grooves near the top, stars a long way below, all of it bent
  vec2 bent = slope * .055, lineof = rot(vec2(v.x, -v.z) / max(v.y, .2), -uSpin6);
  vec2 shallow = p - bent, deep = p - bent * 2.6 - lineof * .10, deeper = p - bent * 3.6 - lineof * .22;
  vec2 lt = along(shallow, px, py, .0435, .0245, 241., .34);
  float depth = smoothstep(1., .15, r);
  vec3 col = mix(vec3(.010, .052, .046), vec3(.002, .013, .015), depth);
  col += (.7 * stars(deep, 27., .20, 31.) + .5 * stars(deeper, 46., .22, 67.)) * (.30 + .55 * uStars + .20 * uKick);
  // light gathers on the bottom under every crest
  float caustic = pow(clamp(.5 + .5 * sin(26. * (breeze(p * 1.15 + 3.) - breeze(p * .9 - 5.)) * 60. + 9. * noise(p * 4. + uTime * .12)), 0., 1.), 7.);
  col += (.030 + .10 * caustic + .55 * max(focus, 0.)) * vec3(.10, .52, .42) * (.45 + .9 * lt.x) * (.55 + .45 * (1. - depth));
  col += lt.x * vec3(.012, .052, .044) * (.55 + .8 * lt.y);
  col *= 1. + .55 * focus;

  // off the top of it: the room, the lamp, whoever is walking past
  vec4 m = uMirrorM * vec4(vW, 1.);
  vec2 see = m.xy / m.w + n.xz * vec2(-.085, .125);
  vec4 room = texture2D(uMirror6, clamp(see, .002, .998));
  vec2 blur = vec2(.0016, .0030) * (1. + 14. * length(slope));
  room = .4 * room + .15 * (texture2D(uMirror6, clamp(see + blur, .002, .998)) + texture2D(uMirror6, clamp(see - blur, .002, .998)) + texture2D(uMirror6, clamp(see + vec2(blur.x, -blur.y), .002, .998)) + texture2D(uMirror6, clamp(see - vec2(blur.x, -blur.y), .002, .998)));
  // whatever is not in the way is sky
  float s0 = swell(p); vec2 roll = vec2(swell(p + vec2(.01, 0.)) - s0, swell(p + vec2(0., .01)) - s0) / .01;
  vec2 stir = rot(lean * .26 + roll * .16, uSpin6);                                      // the swell rocks it; paws break it up
  vec3 back = reflect(-v, normalize(vec3(-stir.x, 1., stir.y)));
  vec2 aloft = (back.xz / max(back.y, .12) + vec2(.05, 1.32)) * vec2(2.9, 2.5);
  vec3 still = reflect(-v, normalize(vec3(-stir.x * .22, 1., stir.y * .22)));
  vec2 fixed_ = (still.xz / max(still.y, .12) + vec2(.05, 1.32)) * vec2(2.9, 2.5);
  vec3 sky = galaxy(vec2(aloft.x, -aloft.y), vec2(fixed_.x, -fixed_.y)) * (1.0 - .28 * clamp(uStars, 0., 1.) + .08 * uKick);          // when the stars get up, there are fewer left in the lake
  float open = 1. - clamp(room.a, 0., 1.);
  float look = max(dot(n, v), 0.), skin = .36 + .64 * pow(1. - look, 3.);
  // each wave has a bright side and a dark side
  float side = dot(tilt, normalize(vec2(-.55, .83)));
  col = col * (1. - .72 * skin) + room.rgb * 2.1 * skin * (1. + clamp(side * 3.2, -.65, 1.5));
  col = mix(col, col * .42 + sky * (1. + clamp(dot(rot(lean, uSpin6), normalize(vec2(-.55, .83))) * 2.4, -.55, .55)), open);
  // the lamp breaks up into a path of glitter
  vec3 toLamp = normalize(uMoon + vec3(0., .05, 0.) - vW), half_ = normalize(toLamp + v), sharp = normalize(vec3(-tilt.x * 1.9, 1., tilt.y * 1.9));
  float glint = pow(max(dot(sharp, half_), 0.), 380.) * 2.0 + pow(max(dot(sharp, half_), 0.), 50.) * .13;
  col += glint * (uLampLight * 1.5 + vec3(.30, .30, .24));
  vec3 up = normalize(vec3(-.30, .92, -.24));                                             // and a little moonlight on every slope that faces it
  col += pow(max(dot(sharp, up), 0.), 90.) * smoothstep(.02, .30, length(slope)) * vec3(.18, .46, .40) * .8;
  col += uGiant * vec3(.24, .18, .07) * exp(-sq(length((w - vec2(0., .12)) * vec2(.9, 1.7)) / .62)) * (.12 + .5 * max(focus, 0.) + .25 * lt.x);
  col += rimward * smoothstep(1., .96, r) * vec3(.05, .15, .13) * .5;
  col += uFlash * vec3(.20, .30, .27) * (.3 + skin);

  vec2 fn = w - uNeedle6; float na = atan(fn.y, fn.x);
  float rag = .045 * sin(na * 3. + r * 6. + 4.) + .022 * sin(na * 8. - r * 11.) + .010 * sin(na * 22. + uTime);
  float gone = uFlood6 * 1.95 - length(fn) + rag * smoothstep(0., .3, uFlood6);
  col = mix(vinyl, col, smoothstep(0., .012, gone) * step(.002, uFlood6));
  col += vec3(.95, .76, .36) * exp(-sq(gone / .015)) * smoothstep(0., .05, uFlood6) * step(uFlood6, .995) * (.3 + .8 * t.x);
  gl_FragColor = vec4(col * uDip, uShow6);
}`;

// Every star knows its place on the cat, its place on the big cat, and its place in the sky.
const STAR_VERT = /* glsl */ `
attribute vec3 iRest;       // a spot on the resting cat, and the bones that carry it
attribute vec4 iJoint, iWeight;
attribute vec4 iSky;        // a place in the room, and luck
attribute vec2 iKind;       // 0 belongs to the big cat, 1 to the sky; how big
uniform highp sampler2D uSmall;
uniform float uForm, uBurst, uAwake, uTime, uKick;
varying vec2 q; varying float vLit, vLuck, vGold;
mat4 bone(highp sampler2D t, float i) {
  int s = textureSize(t, 0).x, j = int(i) * 4, x = j % s, y = j / s;
  return mat4(texelFetch(t, ivec2(x, y), 0), texelFetch(t, ivec2(x + 1, y), 0), texelFetch(t, ivec2(x + 2, y), 0), texelFetch(t, ivec2(x + 3, y), 0));
}
vec3 worn(highp sampler2D t) {
  vec4 p = vec4(iRest, 1.);
  return ((bone(t, iJoint.x) * p) * iWeight.x + (bone(t, iJoint.y) * p) * iWeight.y + (bone(t, iJoint.z) * p) * iWeight.z + (bone(t, iJoint.w) * p) * iWeight.w).xyz;
}
void main() {
  q = position.xy * 2.; vLuck = iSky.w;
  vec3 small = worn(uSmall);
  small += normalize(cameraPosition - small) * .006;
  vec3 room = iSky.xyz + .03 * vec3(sin(uTime * .3 + vLuck * 40.), sin(uTime * .23 + vLuck * 70.), cos(uTime * .27 + vLuck * 20.));
  vec3 lake = vec3(iSky.x * .55, ${LEVEL.toFixed(4)}, iSky.z * .55 + .2);
  // out of the lake, onto the cat, out into the room, and back
  float up = smoothstep(vLuck * .45, vLuck * .45 + .55, uForm), out_ = smoothstep(vLuck * .40, vLuck * .40 + .60, uBurst);
  vec3 at = mix(lake, small, up);
  at.y += .22 * sin(3.14159 * up);
  float leaves = step(.5, iKind.x);                                       // one in six goes to fill the room
  vec3 drift = vec3(sin(vLuck * 61.), .8 + .6 * sin(vLuck * 23.), cos(vLuck * 47.)) * (.10 + .16 * vLuck);
  at = mix(at, room, out_ * leaves) + drift * sin(3.14159 * out_) * mix(.22, 1., leaves);
  float twinkle = .60 + .40 * sin(uTime * (1.4 + 3. * fract(vLuck * 13.)) + vLuck * 80.);
  vGold = step(.45, fract(vLuck * 31.));
  float moving = max(out_, 1. - smoothstep(.8, 1., up));
  float atRest = mix(.55 * step(.62, fract(vLuck * 5.7)), 1., max(moving, sin(3.14159 * up)));
  vLit = uAwake * mix(1., .52, out_ * (1. - leaves)) * smoothstep(0., .1, up) * twinkle * atRest * (1. + .55 * uKick * step(.6, fract(vLuck * 17.)));
  float size = iKind.y * mix(.50, mix(1., 1.35, iKind.x), out_) * (1. + .25 * uKick);
  vec3 side = normalize(cross(cameraPosition - at, vec3(0., 1., 0.))), top = normalize(cross(side, at - cameraPosition));
  gl_Position = projectionMatrix * viewMatrix * vec4(at + (side * position.x + top * position.y) * size, vLit > .004 ? 1. : 0.);
}`;
const STAR_FRAG = /* glsl */ `
precision highp float;
uniform float uDip, uShow6;
varying vec2 q; varying float vLit, vLuck, vGold;
void main() {
  float d = length(q), a = abs(q.x * q.y);
  float cross_ = smoothstep(.030, .0, a) * smoothstep(1., .1, d);         // four points, like stars in a drawing
  float shape = smoothstep(.30, .05, d) + .55 * cross_ + .16 * smoothstep(1., 0., d);
  vec3 c = mix(vec3(.66, .97, .88), vec3(1., .78, .36), vGold);
  gl_FragColor = vec4(mix(c, vec3(1.), .45 * smoothstep(.25, 0., d)) * shape * vLit * uDip * uShow6, 1.);
}`;

// What a paw throws up. It leaves the water the instant the paw hits, and falls straight back.
const HITS = 8;
const SPLASH_VERT = /* glsl */ `
attribute vec3 iFly;        // which splash, which drop, luck
uniform vec4 uHit[${HITS}];         // where, when, how hard
uniform float uClock6;
varying vec2 q; varying float vLit;
void main() {
  vec4 hit = uHit[int(iFly.x)];
  float age = uClock6 - hit.z, a = iFly.y * 2.399 + hit.z * 7., far = .35 + .65 * fract(iFly.z * 7.);
  float up = (.30 + .42 * iFly.z) * sqrt(hit.w), y = up * age - 1.5 * age * age;
  float live = step(0., age) * step(0., y) * step(.01, hit.w);
  q = position.xy * 2.;
  vec3 at = vec3(hit.x, ${LEVEL.toFixed(4)} + y, hit.y) + vec3(cos(a), 0., sin(a)) * (.012 + .17 * far * age) * sqrt(hit.w);
  vLit = live * (.55 + .45 * iFly.z);
  vec3 side = normalize(cross(cameraPosition - at, vec3(0., 1., 0.))), top = normalize(cross(side, at - cameraPosition));
  gl_Position = projectionMatrix * viewMatrix * vec4(at + (side * position.x + top * position.y * 1.5) * (.0045 + .0060 * iFly.z) * sqrt(hit.w), live);
}`;
const SPLASH_FRAG = /* glsl */ `
precision highp float;
uniform float uDip, uShow6;
varying vec2 q; varying float vLit;
void main() { gl_FragColor = vec4(vec3(.74, .95, .96) * smoothstep(1., .15, length(q)) * vLit * uDip * uShow6, 1.); }`;

export class Constellation {
  // S: the room. It lends its light, its shadows and its lens.
  constructor(S) {
    this.S = S;
    this.small = Math.min(screen.width, screen.height) < 700;
    this.u = {
      uShow6: { value: 0 }, uSpin6: { value: 0 }, uFlood6: { value: 0 }, uNeedle6: { value: new THREE.Vector2(0.5, -0.3) }, uWater: { value: null }, uWaterPx: { value: 1 / 256 }, uMirror6: { value: null }, uMirrorM: { value: null }, uCalm6: { value: S.calm ? 0.4 : 1 },
      uSolid: { value: 0 }, uForm: { value: 0 }, uBurst: { value: 0 }, uGiant: { value: 0 }, uStars: { value: 0 }, uAwake: { value: 0 }, uGlow6: { value: 0 },
      uCellPx: { value: 8 }, uView: { value: S.camera.matrixWorldInverse }, uProj: { value: S.camera.projectionMatrix },
      uHit: { value: Array.from({ length: HITS }, () => new THREE.Vector4(0, 0, -9, 0)) }, uClock6: { value: 0 }, uPicture: { value: null }, uSmall: { value: null },
    };
    this.water = new Water(S.gl, this.small);
    this.mirror = new Mirror(S.gl, LEVEL);
    this.u.uWaterPx.value = 1 / this.water.size;
    this.u.uMirror6.value = this.mirror.target.texture;
    this.u.uMirrorM.value = this.mirror.matrix;
    this.group = new THREE.Group();
    this.group.visible = false;
    S.scene.add(this.group);
    this.lake = this.add(new THREE.Mesh(new THREE.CircleGeometry(1, 160).rotateX(-Math.PI / 2).translate(0, LEVEL, 0), new THREE.ShaderMaterial({ transparent: true, uniforms: this.uniforms, vertexShader: PASS, fragmentShader: LAKE_FRAG })), 1);
    this.ready = loadPanther().then((model) => this.build(model)).catch((e) => console.warn('No panther tonight, only the lake.', e));
  }

  get uniforms() {
    return { ...this.S.shared, ...this.u };
  }

  add(mesh, order) {
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    this.group.add(mesh);
    return mesh;
  }

  build(model) {
    const { S, u } = this;
    this.model = model;
    u.uPicture.value = model.picture;
    // one body, start to finish. The second set of bones only thinks: it is where the run is worked out
    [this.cat, this.run] = [new Rig(model), new Rig(model)];
    u.uSmall.value = this.cat.skeleton.boneTexture;
    const { uniforms } = this;
    const skinned = (rig, material, order) => {
      const m = new THREE.SkinnedMesh(model.geometry, material);
      m.bind(rig.skeleton, new THREE.Matrix4());
      return this.add(m, order);
    };
    this.body = S.cast(skinned(this.cat, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms, vertexShader: SKINNED, fragmentShader: COAT }), 3));
    // light on top of light: it adds colour, but never blocks the sky in the mirror
    const glow = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide, uniforms };
    // first only its shape, so that you never see one leg through another. Then the ghost itself
    this.shape = skinned(this.cat, new THREE.ShaderMaterial({ colorWrite: false, uniforms, vertexShader: SKINNED, fragmentShader: 'void main() { gl_FragColor = vec4(0.); }' }), 3);
    this.ghost = skinned(this.cat, new THREE.ShaderMaterial({ ...glow, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.FrontSide, vertexShader: SKINNED, fragmentShader: GHOST }), 4);

    const many = (attributes, count) => {
      const quad = new THREE.PlaneGeometry(1, 1);
      const g = new THREE.InstancedBufferGeometry();
      g.index = quad.index;
      g.attributes.position = quad.attributes.position;
      g.instanceCount = count;
      for (const [name, list, size] of attributes) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size));
      return g;
    };
    // scatter stars evenly over its skin
    let seed = 77;
    const roll = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const { position, skinIndex, skinWeight } = model.geometry.attributes;
    const index = model.geometry.index.array;
    const [a, b, c] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
    const heap = [];
    let all = 0;
    for (let i = 0; i < index.length; i += 3) {
      a.fromBufferAttribute(position, index[i]);
      b.fromBufferAttribute(position, index[i + 1]).sub(a);
      c.fromBufferAttribute(position, index[i + 2]).sub(a);
      heap.push((all += b.cross(c).length()));
    }
    const total = S.calm ? 900 : this.small ? 1900 : 3000;
    const [rests, joints, weights, skies, kinds] = [[], [], [], [], []];
    for (let i = 0; i < total; i++) {
      const want = roll() * all;
      let [lo, hi] = [0, heap.length - 1];
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (heap[mid] < want) lo = mid + 1;
        else hi = mid;
      }
      const v = index[lo * 3 + Math.floor(roll() * 3)];
      rests.push(position.getX(v), position.getY(v), position.getZ(v));
      for (let k = 0; k < 4; k++) {
        joints.push(skinIndex.getComponent(v, k));
        weights.push(skinWeight.getComponent(v, k));
      }
      skies.push((roll() - 0.5) * 3.1, 0.12 + 1.75 * roll() ** 0.9, -1.75 + 2.5 * roll(), roll());
      kinds.push(i % 6 === 0 ? 1 : 0, 0.011 + 0.028 * roll() ** 5);
    }
    this.add(new THREE.Mesh(many([['iRest', rests, 3], ['iJoint', joints, 4], ['iWeight', weights, 4], ['iSky', skies, 4], ['iKind', kinds, 2]], total), new THREE.ShaderMaterial({ ...glow, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG })), 6);
    const fly = Array.from({ length: HITS * 16 }, (_, i) => [Math.floor(i / 16), i % 16, roll()]).flat();
    this.splash = this.add(new THREE.Mesh(many([['iFly', fly, 3]], HITS * 16), new THREE.ShaderMaterial({ ...glow, vertexShader: SPLASH_VERT, fragmentShader: SPLASH_FRAG })), 5);
    this.eyes = ['Xtra01', 'Xtra01Opp'].map((name) => ({ name, near: S.halo(GOLD, 0.062, V(0, 0, 0), this.group, 0), wide: S.halo(GOLD, 0.16, V(0, 0, 0), this.group, 0) }));
  }

  resize(unit, w, h) {
    this.u.uCellPx.value = Math.max(3.6, unit * 7.5);
    this.mirror.resize(w * 0.55, h * 0.55);
  }

  // Once the camera is set for this frame: let the water move, then show it the room.
  reflect() {
    if (!this.group.visible) return;
    this.water.step(this.dt);
    this.u.uWater.value = this.water.texture;
    if (this.u.uFlood6.value > 0.01) this.mirror.draw(this.S.scene, this.S.camera, [this.lake, this.S.platter, this.S.floor, ...this.S.backdrop, ...this.S.spines.map(({ mesh }) => mesh)]);
  }

  step({ dt, s, bye, time, song, away, show, turn, kick, needle }) {
    const { S, u } = this;
    this.dt = dt;
    const on = show > 0.002;
    this.group.visible = on;
    if (!on) return;
    const here = 1 - away * away * (3 - 2 * away);
    const dip = S.shared.uDip.value;
    const form = cat.gathered(s, bye) * here;
    const burst = cat.burst(song, time) * form;
    const run = cat.running(song, time);
    const grown = cat.grown(song, time);
    const aloft = cat.aloft(song, time);
    const hush = cat.hush(song, time);
    u.uShow6.value = show;
    u.uSpin6.value = turn;
    u.uFlood6.value = cat.flooded(s, bye) * here;
    u.uNeedle6.value.set(...needle);
    u.uForm.value = form;
    u.uBurst.value = burst;
    const soft = (a, z, x) => ((k) => k * k * (3 - 2 * k))(Math.max(0, Math.min(1, (x - a) / (z - a))));
    // fur goes as the glow comes: there is never a moment with neither
    u.uSolid.value = soft(0.6, 0.97, form) * (1 - soft(0.22, 0.88, burst)) * show;
    u.uGiant.value = soft(0.08, 0.80, burst);
    u.uAwake.value = here * (1 - 0.35 * hush);
    u.uStars.value = burst - 0.5 * hush;
    u.uGlow6.value = 1.1 * soft(0.02, 0.5, burst);
    const light = burst * show;
    S.shared.uFlash.value = 0.34 * cat.landed(song, time) * form * (S.calm ? 0 : 1);
    S.shared.uWash.value.setRGB(0.12, 0.42, 0.3).multiplyScalar(0.16 * light);
    S.shared.uWash2.value.setRGB(0.95, 0.66, 0.24).multiplyScalar(0.13 * light * (0.75 + 0.4 * kick));
    if (!this.cat || !this.body) return;

    // which way is forwards: against the water
    const [x0, z0] = cat.SPOT;
    const far = Math.hypot(x0, z0);
    const way = V(-z0 / far, 0, x0 / far);
    const face = grown * 0.1 * Math.sin(time * 0.21);
    way.applyAxisAngle(V(0, 1, 0), face);
    const tall = cat.TALL + (GIANT.tall - cat.TALL) * grown;
    const spot = [x0 + (GIANT.at[0] - x0) * grown, LEVEL + GIANT.floats * aloft, z0 + (GIANT.at[1] - z0) * grown];
    this.cat.solve(cat.prowl(song, time)).settle();
    if (run > 0) this.cat.mix(this.run.solve(cat.gallop(song, time)).settle(), run);
    this.cat.place(new THREE.Matrix4().makeBasis(V(way.z, 0, -way.x), V(0, 1, 0), way).scale(V(tall, tall, tall)).setPosition(...spot));

    this.body.visible = u.uSolid.value > 0.01;
    this.ghost.visible = this.shape.visible = u.uGiant.value > 0.005;
    // eyes: small and steady, brighter when the room goes quiet
    const see = u.uSolid.value * dip;
    for (const { name, near, wide } of this.eyes) {
      const p = this.cat.point(name);
      p.add(S.camera.position.clone().sub(p).normalize().multiplyScalar(0.02));
      near.position.copy(p);
      wide.position.copy(p);
      near.material.opacity = 0.85 * see;
      wide.material.opacity = (0.13 + 0.35 * hush + 0.12 * kick) * see;
    }

    // Every paw that comes down touches the water, on the beat, right where it lands. A cat is quiet about it.
    // While it walks, nothing else does. While it floats, no paw does.
    const onto = (p) => [p.x * Math.cos(turn) + -p.z * Math.sin(turn), -p.x * Math.sin(turn) + -p.z * Math.cos(turn)];
    const live = time > 0 && Math.abs(time - (this.was ?? time)) < 0.5;
    const soak = form * (S.calm ? 0.5 : 1);
    const drop = song.choruses.some(([from]) => Math.abs(time - from) < 0.1); // the first strike of a chorus is the big one
    u.uClock6.value = time;
    cat.steps(song, time).forEach(({ foot, hind, run: running, id }) => {
      const key = `${foot}${running ? '!' : ''}`;
      const hard = aloft > 0.002 ? 0 : soak * (running ? run * (drop ? 1.3 : 0.8) : (1 - run) * (hind ? 0.17 : 0.36));
      if (this.last?.[key] !== undefined && this.last[key] !== id && live && hard > 0.04) {
        const p = this.cat.point({ LH: 'L Foot', RH: 'R Foot', LF: 'L Finger0', RF: 'R Finger0' }[foot]);
        this.water.drop(...onto(p), running ? (drop ? 0.065 : 0.045) : hind ? 0.026 : 0.032, hard);
        this.hits = ((this.hits ?? -1) + 1) % HITS;
        u.uHit.value[this.hits].set(p.x, p.z, time, hard * (running ? 1.2 : 0.7));
      }
      (this.last ??= {})[key] = id;
    });
    // and a finger, if there is one
    const k = S.finger();
    const pace = Math.hypot(k.vx, k.vy);
    if (k.w > 0.4 && pace > 0.12 && form > 0.3 && !S.calm && time - (this.dipped ?? -9) > 0.05) {
      this.dipped = time;
      this.water.drop(...onto({ x: k.x, z: -k.y }), 0.032, Math.min(0.34, 0.10 + 0.10 * pace) * soak);
    }
    if (time < (this.dipped ?? -9)) this.dipped = -9;
    // under the ghost, only the bass: it comes up through the rim, on the drums
    const { id: hit, hard: how } = cat.thump(song, time);
    if (live && hit !== this.hit) this.water.shiver = 0.095 * how * aloft * form * (S.calm ? 0.4 : 1);
    this.hit = hit;
    this.was = time;
  }
}
