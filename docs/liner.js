// The sea, the liner, the weather, and everything that floats.
// What happens, and when, is in night_crossing.js. This only draws it.
import * as THREE from 'three';
import { TEXT, SKIN } from './glyphs.js';
import { Mirror } from './water.js';
import { unpack } from './unpack.js';
import * as night from './night_crossing.js';
import { clamp, ease } from './night_drive.js';

const TAU = Math.PI * 2;
const LEVEL = 0.0200;                   // deep enough to cover the record, even between waves
const LONG = 1.30;                      // how long she is, on a record two across
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FUNNELS = [0.2070, 0.0790, -0.0485, -0.1765]; // along her, from the middle
const dice = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const HEAD = /* glsl */ `
#define TAU 6.2831853
uniform float uShow9, uLaid9, uClock9, uHead9, uWay9, uSea9, uUnder9, uDusk9, uStars9, uAurora9, uCold9, uMist9, uLamps9, uOut9, uShip9, uGone9, uRise9, uLoud9;
uniform vec2 uNeedle9; uniform vec2 uRings9[4];
float laid9(vec2 w) { return uLaid9 * 2.3 - length(w - uNeedle9); }
vec2 aboard(vec2 w) { float c = cos(uHead9), s = sin(uHead9); return vec2(c * w.x + s * w.y, -s * w.x + c * w.y); }   // from the room to the ship: along her, across her
vec2 ashore(vec2 p) { float c = cos(uHead9), s = sin(uHead9); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
float gr(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gr(i), gr(i + vec2(1., 0.)), f.x), mix(gr(i + vec2(0., 1.)), gr(i + 1.), f.x), f.y); }
float ripple(vec2 p) { return .62 * cloud(p) + .38 * cloud(p * 2.03 + 7.); }        // the same, for when nobody looks closely
float billow(vec2 p) { return .54 * cloud(p) + .28 * cloud(p * 2.03 + 7.) + .18 * cloud(p * 4.1 + 19.); }
// Waves, in water that is going past her. Height, and the slope of it.
vec3 wave(vec2 p) {
  vec3 h = vec3(0.); float t = uClock9;
  vec2 k = vec2(9., 3.5); float a = .0052, w = dot(p, k) + t * 1.05; h += vec3(a * sin(w), a * cos(w) * k);
  k = vec2(-6.5, 11.); a = .0038; w = dot(p, k) + t * 1.3; h += vec3(a * sin(w), a * cos(w) * k);
  k = vec2(19., -14.); a = .0016; w = dot(p, k) + t * 1.9; h += vec3(a * sin(w), a * cos(w) * k);
  k = vec2(-27., -21.); a = .0010; w = dot(p, k) + t * 2.4; h += vec3(a * sin(w), a * cos(w) * k);
  return h * uSea9;
}
vec3 heaven(vec3 d) {                    // what there is to reflect
  float up = clamp(d.y, 0., 1.);
  vec3 c = mix(vec3(.055, .105, .185), vec3(.010, .022, .062), smoothstep(0., .55, up));
  c = mix(c, mix(vec3(.90, .40, .20), vec3(.20, .13, .30), smoothstep(0., .5, up)) * .62, uDusk9 * .85 * smoothstep(1.1, .1, up));
  c += uAurora9 * mix(vec3(.05, .62, .40), vec3(.34, .16, .66), smoothstep(.2, .75, up)) * .55 * (.35 + .65 * billow(d.xz * 3.2 + vec2(uClock9 * .05, 0.)));
  c = mix(c, vec3(.11, .15, .20), uCold9 * .5);
  return c;
}`;
const ABOVE = /* glsl */ `
vec3 above(vec3 P, vec3 N) {             // what falls on things
  vec3 c = vec3(.10, .15, .26) * (.55 + .45 * N.y) + uStars9 * vec3(.40, .55, .86) * (.17 + .20 * max(N.y, 0.) + .10 * max(N.z, 0.));   // starlight comes from everywhere
  c += uDusk9 * (vec3(1.15, .56, .28) * max(dot(N, normalize(vec3(-.75, .32, .45))), 0.) + vec3(.20, .10, .16));
  c += uAurora9 * vec3(.10, .42, .34) * (.4 + .6 * max(N.y, 0.));
  c = mix(c, vec3(dot(c, vec3(.3, .5, .2))) * vec3(.80, 1., 1.22), uCold9 * .6);
  return c + light(P, N) * .16;
}`;

const SEA_VERT = /* glsl */ `
${HEAD}
varying vec3 vW; varying vec2 vS;
void main() {
  vec2 w = position.xz; vS = aboard(vec2(w.x, w.y)); float r = length(w);
  float h = wave(vS + vec2(uWay9, 0.)).x * smoothstep(1., .90, r);
  for (int i = 0; i < 4; i++) { float d = (r - uRings9[i].x) / .035; h += .006 * uRings9[i].y * exp(-d * d); }
  vW = vec3(w.x, mix(.0085, ${LEVEL.toFixed(4)} + h, smoothstep(.988, .940, r) * smoothstep(0., .10, laid9(vec2(w.x, -w.y)))), w.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
const SEA_FRAG = /* glsl */ `
${TEXT}
${HEAD}
${ABOVE}
uniform sampler2D uGlass; uniform mat4 uGlassM; uniform vec4 uBoat9; uniform float uSpin9;
varying vec3 vW; varying vec2 vS;
vec2 rot9(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec2 along9(vec2 p, vec2 dx, vec2 dy, float rowH, float charW, float seed, float wordy) {
  float r = length(p), row = floor(r / rowH), mid = (row + .5) * rowH, n = max(3., floor(TAU * mid / charW)); vec2 tang = vec2(-p.y, p.x) / max(r * r, 1e-4) / TAU * n, rad = p / max(r, 1e-3) / rowH;
  return text(vec2(fract(atan(p.y, p.x) / TAU) * n, row + 1. - fract(r / rowH)), vec2(dot(tang, dx), dot(rad, dx)), vec2(dot(tang, dy), dot(rad, dy)), seed, wordy);
}
// The record before the water gets to it: black vinyl, and a compass in the middle.
vec3 record(vec2 w) {
  vec2 wx = dFdx(w), wy = dFdy(w), p = rot9(w, -uSpin9), px = rot9(wx, -uSpin9), py = rot9(wy, -uSpin9); float r = length(w), th = atan(w.y, w.x);
  vec2 t = along9(p, px, py, .0435, .0245, 805., .34); float groove = 1. - .7 * smoothstep(.72, 1., abs(fract(r / .0435) - .5) * 2.), sheen = pow(abs(cos(th - 1.05)), 16.) + .8 * pow(abs(cos(th + .72)), 20.);
  vec3 c = vec3(.026, .036, .056) * groove * (1. + 1.4 * sheen) + (.10 + t.x) * mix(vec3(.62, .46, .26), vec3(.22, .42, .72), step(0., w.x)) * sheen * .55 * groove + t.x * vec3(.11, .16, .24) * (.7 + .5 * t.y);
  if (r < .24) {
    vec2 q = along9(p, px, py, .034, .022, 807., .5); float a = atan(p.y, p.x), e = length(wx) + length(wy); vec3 gold = vec3(.96, .72, .34), paper = vec3(.020, .062, .125);
    for (int i = 0; i < 2; i++) {                    // four long points over four short ones, each half in the light and half out of it
      float k = float(1 - i), turn = a + k * TAU / 8., s = mod(turn + TAU / 8., TAU / 4.) - TAU / 8., len = mix(.176, .112, k), x = r * cos(s), y = r * sin(s), wide = (len - x) * .27 * step(0., len - x);
      float star = smoothstep(e, -e, abs(y) - min(wide, x * .75)); paper = mix(paper, y > 0. ? gold : gold * vec3(.40, .34, .34), star * (1. - .25 * k));
    }
    float ring = smoothstep(.0035 + e, .0035, abs(r - .188)) + smoothstep(.0015 + e, .0015, abs(r - .200)) + smoothstep(.0050 + e, .0050, abs(r - .222)) * step(.5, fract(a / TAU * 32.));
    paper = mix(paper, gold, min(ring, 1.)); paper = mix(paper, vec3(.02), smoothstep(.013, .010, r)); c = mix(c, paper * (.50 + .72 * q.x), smoothstep(.232, .226, r));
  }
  return c + light(vec3(w.x, .01, -w.y), vec3(0., 1., 0.)) * .05;
}
float road(vec3 d, vec3 to, float across, float along) { vec2 e = vec2(d.x - to.x, d.y - to.y); return exp(-e.x * e.x / (across * across) - e.y * e.y / (along * along)); }
float beam(float x) { float b = x > .30 ? .064 * sqrt(max(0., 1. - pow((x - .30) / .335, 2.))) : x < -.42 ? .064 * sqrt(max(0., 1. - pow((x + .42) / .235, 2.) * .8)) : .067; return b; }
void main() {
  float r = length(vW.xz), l = laid9(vec2(vW.x, -vW.z)); if (r > .986) discard;
  if (uLaid9 < .999) l += (billow(vec2(vW.x, vW.z) * 6. + uClock9 * .12) - .5) * .20 * smoothstep(0., .05, uLaid9) * smoothstep(1., .85, uLaid9);                 // a wave does not have a straight front
  vec3 dry = vec3(0.); if (uLaid9 < .999) dry = record(vec2(vW.x, -vW.z)); if (l < 0.) { gl_FragColor = vec4(dry * uDip, uShow9); return; }
  vec2 p = vS + vec2(uWay9, 0.); vec3 h = wave(p);
  vec2 q = p * 34. + vec2(uClock9 * .5, -uClock9 * .3); float e = .35, c0 = ripple(q);
  vec2 fine = vec2(ripple(q + vec2(e, 0.)) - c0, ripple(q + vec2(0., e)) - c0) / e * .20 * (.25 + .75 * uSea9);
  vec2 g = ashore(h.yz + fine);
  float ring = 0.; for (int i = 0; i < 4; i++) { float d = (r - uRings9[i].x) / .022; float b = uRings9[i].y * exp(-d * d); ring += b; g -= vW.xz / max(r, .01) * d * b * .5; }
  vec3 n = normalize(vec3(-g.x, 1., -g.y)), v = normalize(cameraPosition - vW), d = reflect(-v, n);
  float F = .10 + .90 * pow(1. - max(dot(n, v), 0.), 3.2);
  vec3 sky = heaven(d);
  // everything that stands on it, upside down and pulled about
  vec4 at = uGlassM * vec4(vW.x + g.x * .10, ${LEVEL.toFixed(4)}, vW.z + g.y * .16, 1.); vec2 uv = at.xy / at.w;
  vec4 m = texture2D(uGlass, uv) * .5 + texture2D(uGlass, uv + vec2(0., .006)) * .25 + texture2D(uGlass, uv - vec2(0., .006)) * .25;
  vec3 deep = mix(vec3(.010, .042, .080), vec3(.030, .150, .195), smoothstep(-.006, .008, h.x)); deep = mix(deep, vec3(.105, .062, .098) + vec3(.10, .035, .0) * smoothstep(-.004, .008, h.x), uDusk9 * .7); deep += uAurora9 * vec3(.0, .05, .045);
  vec3 col = deep + mix(sky * 2.3, m.rgb * 1.35, clamp(m.a, 0., 1.) * .92) * (F + .14);
  vec2 c = p / vec2(.0165, .0285); vec2 t = text(c + 300., dFdx(c), dFdy(c), 811., .22);          // the sea is written too
  float ink = t.x * (1. + .5 * t.y);
  vec3 still = reflect(-v, normalize(vec3(-h.y, 1., -h.z) * vec3(.35, 1., .35))); vec2 go = vW.xz + ashore(vec2(uWay9, 0.));
  float dash = ripple(vec2(go.x * 30., go.y * 88.) + vec2(uClock9 * .25, uClock9 * .7)) * .62 + cloud(vec2(go.x * 62., go.y * 170.) - vec2(uClock9 * .5, 0.)) * .38;
  // the last of the sun
  float sunny = road(still, normalize(vec3(-.46, .60, -.66)), .20, .60), clear = 1. - .85 * clamp(m.a, 0., 1.);
  col += uDusk9 * clear * vec3(1., .50, .22) * (sunny * .20 + smoothstep(mix(.86, .50, sunny), mix(.96, .72, sunny), dash) * sunny * (.40 + .55 * ink));
  // and then the whole sky, lying on the water: a pale river of stars from one side to the other
  vec2 up = vW.xz + g * .16; float river = dot(up, vec2(.50, .87)) + .10 * sin(up.x * 3.1 + .6), cloudy = ripple(up * 5.2 + 3.), lane = cloud(up * vec2(7., 9.) + 21.);
  float milk = exp(-river * river * 13.) * (.35 + .95 * cloudy) * (1. - .75 * exp(-pow((river + .02) / .055, 2.)) * smoothstep(.35, .6, lane));
  col += uStars9 * clear * (1. - .5 * uMist9) * mix(vec3(.17, .23, .40), vec3(.36, .32, .36), cloudy) * milk * (.26 + 1.15 * ink) * .85;
  // every lit window lets a long thread down into the water, and the waves cut it up
  vec3 thread = vec3(0.); float sway = (h.y * .5 + fine.x * 1.1);
  if (uLamps9 > .001 && uOut9 < .999 || uBoat9.w > .001) for (int i = 1; i <= 8; i++) {
    float k = float(i); vec4 a2 = uGlassM * vec4(vW.x + sway * .020 * k, ${LEVEL.toFixed(4)}, vW.z - .0155 * k * (.8 + .4 * dash), 1.); vec3 c2 = texture2D(uGlass, a2.xy / a2.w).rgb;
    thread += c2 * smoothstep(.42, 1.05, c2.r) * smoothstep(.0, .25, c2.r - c2.b) * exp(-k * .27);
  }
  col += thread * vec3(1., .80, .52) * smoothstep(.30, .60, dash) * (.85 + .85 * ink) * (1. - uOut9 * .6) * step(.001, uLamps9);
  // foam: along her side, off her bow, and behind her
  float afloat = uShip9 * (1. - smoothstep(.0, .8, uGone9)), run = clamp(uUnder9 / .044, 0., 1.);
  float side = abs(vS.y), b = beam(vS.x), in_ = step(-.665, vS.x) * step(vS.x, .645), off = side - b;
  float lace = ripple(p * vec2(20., 34.)), churn = cloud(p * vec2(38., 60.) + uClock9 * .3);
  float foam = in_ * exp(-max(off, 0.) * 70.) * (.30 + .70 * run) * smoothstep(-.012, .0, off);
  float back = .640 - vS.x; float arm = side - (.012 + max(back, 0.) * .27); foam += step(0., back) * run * exp(-pow(arm / (.010 + .020 * back), 2.)) * exp(-back * 1.15) * .95;
  foam += step(0., back) * run * exp(-pow((side - .012 - back * .55) / .022, 2.)) * exp(-back * 7.) * 1.1;
  float aft = -.625 - vS.x; foam += step(0., aft) * run * exp(-pow(side / (.040 + .10 * aft), 2.)) * exp(-aft * 1.6) * .95;
  foam *= afloat; foam += smoothstep(.0068, .0100, h.x) * .35 * smoothstep(.45, .7, lace);
  float froth = clamp(foam * (.35 + 1.25 * lace) * (.5 + churn), 0., 1.2);
  vec3 lamp = above(vW, vec3(0., 1., 0.));
  col *= mix(.62, .46, uStars9) + .95 * ink; col += (vec3(.10, .19, .26) + sky * .5) * ink * mix(.42, .24, uStars9);
  col += (lamp * 1.1 + vec3(.10, .14, .18)) * froth * (.30 + 1.0 * ink);
  // her own lights, on the water beside her
  float lit = uLamps9 * (1. - uOut9) * afloat; col += vec3(1., .70, .40) * lit * in_ * exp(-max(off, 0.) * 26.) * .16 * (.25 + 1.1 * ink) * (.4 + 1.2 * dash);
  col += vec3(1., .74, .42) * ring * (.30 + 1.5 * ink) * 1.25;
  float glow = uGone9 * (1. - smoothstep(.31, .42, uRise9)); col += vec3(.40, .62, 1.) * glow * exp(-pow(length(vS * vec2(.85, 3.2)), 2.) * 2.2) * (.07 + .60 * ink);
  vec2 bo = vW.xz - uBoat9.xy; col += vec3(1., .60, .24) * uBoat9.w * exp(-dot(bo, bo) / (uBoat9.z * uBoat9.z)) * (.10 + .62 * ink);
  // mist lies on it
  float fog = uMist9 * smoothstep(.30, .80, billow(p * 3.1 + uClock9 * .03)) * .55; col = mix(col, above(vW, vec3(0., 1., 0.)) * .62 + vec3(.035, .050, .070), fog * (.55 + .45 * ink));
  // it comes in as a thin sheet with foam on the front of it
  if (uLaid9 < .999) col = mix(dry * .8 + col * .25, col, smoothstep(0., .22, l));
  float front = (1. - smoothstep(.92, 1., uLaid9)), surf = exp(-l * 30.) + .55 * exp(-pow((l - .09 - .03 * lace) / .016, 2.)); col += vec3(.62, .80, .95) * surf * front * (.18 + .75 * ink + .35 * lace);
  col *= 1. - .55 * smoothstep(.955, .986, r);
  gl_FragColor = vec4(col * uDip, uShow9);
}`;

const SHIP_VERT = /* glsl */ `
attribute vec4 aInk; attribute float aKind; uniform float uLift, uRoll, uPitch;
varying vec3 vP, vN, vW, vWN; varying vec4 vInk; varying float vKind;
void main() {
  vP = position; vN = normal; vInk = aInk; vKind = aKind; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vWN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const SHIP_FRAG = /* glsl */ `
${TEXT}
${SKIN}
${HEAD}
${ABOVE}
varying vec3 vP, vN, vW, vWN; varying vec4 vInk; varying float vKind;
float bright(float x, float y, float who) {  // is this one on? They come on from the bottom deck up, and go out from the bow
  float on = step(who * .22 + clamp((y - .018) / .085, 0., 1.) * .72, uLamps9 * 1.02), off = step((.5 - x) * .80 + who * .16, uOut9 * 1.04);
  return on * (1. - off);
}
void main() {
  if (vW.y < ${(LEVEL - 0.004).toFixed(4)}) discard;
  vec3 n = normalize(vWN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n;
  // she comes out of the mist bow first, and goes into the light the same way
  float haze = clamp(uShip9 * 1.7 - (.5 - vP.x) * .7, 0., 1.); float grainy = gr(floor(gl_FragCoord.xy) + 3.); if (haze < .02 || haze < grainy * .75) discard;
  float edge = (.5 - vP.x) + .10 * billow(vP.xy * 60. + 5.) + .05 * gr(floor(vP.xy * 700.)), gone = uGone9 * 1.22; if (uGone9 > .001 && edge < gone) discard;
  float kind = floor(vKind + .5), ao = vInk.a; vec3 col = vInk.rgb; vec2 t = skin(vP, vN, vec2(.0072, .0122), 821., .22);
  vec3 lit = above(vW, n); vec3 glow = vec3(0.); float steep = abs(vN.z);
  if (kind == 1.) {                         // black hull, with a red foot
    col = vP.y < .0030 ? vec3(.34, .055, .045) : vec3(.045, .048, .060);
    if (abs(vP.y - .0608) < .0011) col = vec3(.95, .70, .22);
    if (steep > .45) for (int i = 0; i < 4; i++) {
      float y = .0195 + float(i) * .0098, x = vP.x / .0056 + (i == 1 ? .5 : 0.), k = floor(x); vec2 g = vec2((fract(x) - .5) * .0056, vP.y - y);
      float who = gr(vec2(k, float(i) + (vP.z > 0. ? 7. : 31.))); float hole = smoothstep(.00155, .00095, length(g)) * step(.12, who) * step(abs(vP.x), .465);
      col = mix(col, vec3(.02), hole); glow += vec3(1., .70, .34) * hole * bright(vP.x, y, who) * (.95 + .5 * who);
      glow += vec3(1., .55, .20) * bright(vP.x, y, who) * exp(-length(g) * 420.) * .16 * step(.12, who) * step(abs(vP.x), .465);
    }
  } else if (kind == 2.) {                  // white paint and windows
    vec2 c = vec2((steep > .5 ? vP.x : vP.z) / .0046, (vP.y - .0615) / .0098); vec2 k = floor(c), f = fract(c); float who = gr(k + (vP.z > 0. ? 3. : 19.));
    float pane = smoothstep(.20, .30, f.x) * smoothstep(.80, .70, f.x) * smoothstep(.24, .32, f.y) * smoothstep(.80, .72, f.y) * step(.10, who) * step(k.y, 5.) * step(0., k.y);
    float on = bright(vP.x, vP.y, who); col = mix(col, vec3(.05, .06, .08), pane * .85); glow += vec3(1., .70, .32) * pane * on * (1.25 + .8 * who) * (.72 + .55 * t.x);
    glow += vec3(1., .56, .22) * on * (1. - pane) * .42 * col * (.4 + ao);
  } else if (kind == 3.) { col *= .72 + .28 * smoothstep(.10, .22, abs(fract(vP.z / .0016) - .5)); }
  else if (kind == 4.) { col = vP.y > .1385 ? vec3(.040, .040, .046) : vec3(.86, .53, .20); }
  else if (kind == 5.) col = vec3(.30, .25, .20);
  if (kind != 1. && kind != 2.) {           // lanterns along the decks
    float on = bright(vP.x, .085, .5), l = pow(.5 + .5 * cos(vP.x * TAU / .036), 6.); glow += col * vec3(1., .60, .26) * on * (.22 + .95 * l) * ao * step(vP.y, .118);
    if (kind == 4.) glow += col * vec3(1., .66, .34) * on * smoothstep(.150, .085, vP.y) * .55;
  }
  float rim = pow(1. - max(dot(n, v), 0.), 3.);
  vec3 all = col * lit * (.14 + .95 * ao * ao) * (.70 + .66 * t.x) * 1.45 + lit * rim * .12 * ao + glow;
  if (kind == 1.) all += heaven(reflect(-v, n)) * (.10 + .5 * rim) * (.6 + .7 * t.x);
  all = mix(vec3(.20, .24, .30) * (lit + .25), all, smoothstep(0., .9, haze));
  float burn = uGone9 > .001 ? exp(-(edge - gone) * 38.) : 0.; all += mix(vec3(.55, .74, 1.), vec3(1., .86, .55), clamp(burn, 0., 1.)) * burn * (1.2 + .8 * t.x);
  gl_FragColor = vec4(all * uDip, uShow9);
}`;

// The same ship, in points of light.
const GHOST_VERT = /* glsl */ `
${HEAD}
attribute vec4 aLuck, aFold; attribute vec3 aNorm; uniform float uPx, uSpread9, uHere9; uniform vec4 uFleet[FLEET], uTurned[FLEET]; varying vec3 vC; varying float vA;
void main() {
  vec3 p = position; float edge = (.5 - p.x) + .15 * aLuck.x, born = smoothstep(edge, edge + .10, uGone9 * 1.22), loose = step(.80, aLuck.y);
  float age = fract(uClock9 * (.05 + .05 * aLuck.z) + aLuck.x);                                   // one in five gets left behind, and falls
  vec3 a = p + aNorm * (.0016 + .020 * (1. - born) * aLuck.z); a += .0032 * sin(uClock9 * (1. + aLuck.zxy) * 1.3 + aLuck.xyz * 40.) * (.5 + aLuck.w);
  a.x -= loose * age * .50; a.y -= loose * age * age * .16; a.z += loose * age * (aLuck.w - .5) * .22;
  vec4 w = modelMatrix * vec4(a, 1.);
  float th = aLuck.x * TAU + uClock9 * .012, up = mix(.16, 1., sqrt(aLuck.y)); float deepn = pow(fract(aLuck.z * 7.3 + aLuck.w), .45); vec3 star = vec3(cos(th) * sqrt(max(0., 1. - up * up * .86)) * .93 * deepn, .10 + up * .88 * mix(.55, 1., deepn), sin(th) * sqrt(max(0., 1. - up * up * .86)) * .93 * deepn); // and where it will be, as a star
  // nine in ten of them come down and fold themselves into boats. The rest stay up there
  int n = int(aFold.w + .5); vec4 where = uFleet[n], how = uTurned[n]; float sky = step(.92, aLuck.w);
  float wait = .04 + .28 * how.w + .20 * aLuck.z, go = sky > .5 ? smoothstep(aLuck.z * .4, aLuck.z * .4 + .6, uSpread9) : smoothstep(wait, wait + .48, uSpread9);
  float c = cos(how.x), s = sin(how.x), k = sin(how.y), m = cos(how.y); vec3 f = aFold.xyz; f.xy = vec2(m * f.x - k * f.y, k * f.x + m * f.y); f = where.xyz + vec3(c * f.x + s * f.z, f.y, -s * f.x + c * f.z) * where.w;
  float air = sin(go * 3.1416); vec3 at = mix(w.xyz, sky > .5 ? star : f, go);
  at.y += air * (.05 + .10 * aLuck.y); float curl = aLuck.x * TAU + go * 5.; at.xz += air * (.05 + .13 * aLuck.w) * vec2(cos(curl), sin(curl));        // like snow, not like rain
  float home = smoothstep(.86, 1., go) * (1. - sky), done = home * how.z;                                                                            // how.z: the paper is there now
  float keep = 1. - done, tw = .62 + .38 * sin(uClock9 * (1.6 + 3. * aLuck.z) + aLuck.x * 60.);
  float warm = step(.62, aLuck.z); vC = mix(vec3(.60, .78, 1.), vec3(1., .74, .40), warm) * (.42 + .5 * tw) * (1. + 1.6 * pow(aLuck.w, 7.));
  float hull = smoothstep(.066, .050, p.y); vC = mix(vC, vec3(.16, .34, 1.) * (.34 + .4 * tw), hull * .6); vC *= mix(.62 + .5 * abs(aNorm.y), 1.15, go); vC = mix(vC, vec3(1., .80, .52) * (.55 + .35 * tw), home * .85);
  vA = born * keep * mix(1., (1. - age) * smoothstep(0., .06, age), loose * (1. - go)) * tw * uHere9 * step(${LEVEL.toFixed(4)}, at.y);
  vec4 e = viewMatrix * vec4(at, 1.); gl_Position = projectionMatrix * e; gl_PointSize = vA < .01 ? 0. : uPx * mix(.0034 + .0075 * pow(aLuck.w, 7.), sky > .5 ? .0058 + .012 * pow(aLuck.z, 5.) : .0042, go) * (1. + .35 * uLoud9) / -e.z;
}`;
const DOT_FRAG = 'precision highp float; uniform float uDip, uShow9; varying vec3 vC; varying float vA; void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; gl_FragColor = vec4(vC * (exp(-d * 5.) + .55 * exp(-d * 24.)) * vA * uDip * uShow9, 1.); }';
const STAR_VERT = /* glsl */ `
${HEAD}
attribute vec4 aLuck; uniform float uPx, uHere9; varying vec3 vC; varying float vA;
void main() {
  float a = aLuck.x * TAU + uClock9 * .006, u = mix(.12, 1., pow(aLuck.y, .7)), k = sqrt(max(0., 1. - u * u * .86)) * .95 * pow(fract(aLuck.x * 37.7), .4); vec3 at = vec3(cos(a) * k, .12 + u * .95, sin(a) * k);
  float tw = .55 + .45 * sin(uClock9 * (1. + 3. * aLuck.z) + aLuck.x * 90.); vC = mix(vec3(.72, .84, 1.), vec3(1., .86, .66), step(.78, aLuck.z));
  vA = smoothstep(aLuck.w * .85, aLuck.w * .85 + .15, uStars9) * tw * uHere9 * (1. - .6 * uMist9 * step(.9, uShip9 + .9));
  vec4 e = viewMatrix * vec4(at, 1.); gl_Position = projectionMatrix * e; gl_PointSize = vA < .01 ? 0. : uPx * (.0065 + .013 * pow(aLuck.w, 5.) + .003 * aLuck.z) / -e.z;
}`;

// Every star twice: once up there, and once on the water, where the waves cannot leave it alone.
const TWIN_VERT = /* glsl */ `
${HEAD}
attribute vec4 aLuck; uniform float uPx, uHere9; varying vec3 vC; varying float vA;
void main() {
  float a = aLuck.x * TAU + uClock9 * .004, r = sqrt(aLuck.y) * .965; vec2 w = vec2(cos(a), sin(a)) * r;
  float band = dot(w, vec2(.50, .87)) + .10 * sin(w.x * 3.1 + .6); if (aLuck.z > .42) { w -= vec2(.50, .87) * band * .58; r = length(w); }      // most of them belong to the river
  vec3 h = wave(aboard(w) + vec2(uWay9, 0.)); vec2 g = ashore(h.yz), at = w + g * .34; float rough = clamp(length(g) * 9., 0., 1.);
  float big = pow(aLuck.w, 9.), tw = .5 + .5 * sin(uClock9 * (1.1 + 3.4 * aLuck.z) + aLuck.x * 90.), cut = smoothstep(.15, .85, .5 + .5 * sin(dot(w, vec2(61., 97.)) + uClock9 * (1.4 + 2. * uSea9)));
  vC = mix(vec3(.66, .80, 1.), vec3(1., .82, .60), step(.80, fract(aLuck.z * 9.7))) * (.95 + 2.0 * big);
  vA = smoothstep(aLuck.w * .55, aLuck.w * .55 + .30, uStars9) * mix(1., .45 + .55 * cut, .25 + .75 * rough) * (.55 + .45 * tw) * uHere9 * (1. - .65 * uMist9) * step(r, .965) * step(.12, laid9(vec2(w.x, -w.y)));
  vec4 e = viewMatrix * vec4(at.x, ${LEVEL.toFixed(4)} + h.x + .0012, at.y, 1.); gl_Position = projectionMatrix * e; gl_PointSize = vA < .01 ? 0. : uPx * (.0100 + .034 * big + .005 * aLuck.z) / -e.z;
}`;
// pulled out long, the way a light is on water
const TWIN_FRAG = 'precision highp float; uniform float uDip, uShow9; varying vec3 vC; varying float vA; void main() { vec2 q = gl_PointCoord * 2. - 1.; q.x *= 2.3; float d = dot(q, q); if (d > 1.) discard; gl_FragColor = vec4(vC * (exp(-d * 5.) + .9 * exp(-d * 26.)) * (1. - d) * vA * uDip * uShow9, 1.); }';

// Soft things that face you: smoke, mist, and the light round a candle.
const PUFF_VERT = /* glsl */ `
${HEAD}
attribute vec4 iAt, iLook; varying vec2 q; varying vec4 vLook; varying vec3 vW;    // where and how big; how thick, which kind, luck, warmth
void main() {
  q = position.xy * 2.; vLook = iLook; vec3 f = normalize(cameraPosition - iAt.xyz), s = normalize(cross(vec3(0., 1., 0.), f)), u = cross(f, s); float flat_ = iLook.y < 1.5 && iLook.y > .5 ? .42 : 1.;
  vec3 at = iAt.xyz + (s * q.x + u * q.y * flat_) * iAt.w; if (iLook.y > 2.5) at = iAt.xyz + vec3(q.x, 0., -q.y) * iAt.w; vW = at; gl_Position = iLook.x < .004 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(at, 1.);
}`;
const PUFF_FRAG = /* glsl */ `
${TEXT}
${HEAD}
${ABOVE}
varying vec2 q; varying vec4 vLook; varying vec3 vW;
void main() {
  float d = length(q); if (d > 1.) discard; float soft = pow(1. - d, 1.4);
  if (vLook.y > 1.5) { gl_FragColor = vec4(vec3(1., .58, .22) * (vLook.y > 2.5 ? soft * soft * .5 : exp(-d * d * 7.)) * vLook.x * uDip * uShow9, 0.); return; }
  float b = billow(q * 1.9 + vLook.z * 40. + vec2(uClock9 * .12, uClock9 * .05)), b2 = billow(q * 1.9 + vLook.z * 40. + vec2(uClock9 * .12, uClock9 * .05) + vec2(-.25, .30));
  float a = soft * smoothstep(.22, .75, b) * vLook.x; vec3 n = normalize(vec3((b - b2) * 5. - .3, .9, .4));
  vec2 c = (gl_FragCoord.xy) / vec2(9., 15.); vec2 t = text(c, vec2(1. / 9., 0.), vec2(0., 1. / 15.), 831., .1);
  vec3 col = above(vW, n) * (vLook.y > .5 ? 1.05 : .62) + vec3(.03, .04, .055) + vec3(1., .52, .20) * vLook.w * .35; col *= .86 + .36 * t.x;
  gl_FragColor = vec4(col * a * uDip * uShow9, a * uShow9);
}`;

const CURTAIN_VERT = `${HEAD} attribute vec2 aAt; varying vec2 q; varying float vWho; void main() { q = uv; vWho = aAt.x; float a = aAt.y + (uv.x - .5) * 2.1 + .10 * sin(uClock9 * .10 + aAt.x * 2.), r = .80 - aAt.x * .13 + .06 * sin(uv.x * 9. + uClock9 * .22 + aAt.x * 4.) + .03 * sin(uv.x * 23. - uClock9 * .35); vec3 at = vec3(sin(a) * r, .30 + aAt.x * .06 + .05 * sin(uv.x * 7. + uClock9 * .16) + uv.y * (.46 + .10 * sin(uv.x * 11. - uClock9 * .2)), -cos(a) * r); gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); }`;
const CURTAIN_FRAG = /* glsl */ `
${TEXT}
${HEAD}
varying vec2 q; varying float vWho;
void main() {
  float ray = .45 + .55 * cloud(vec2(q.x * 46. + uClock9 * .35 * (vWho + 1.), 2.)) * (.6 + .4 * cloud(vec2(q.x * 120. - uClock9 * .8, 9.))), y = q.y;
  float a = smoothstep(0., .10, y) * pow(1. - y, 1.5) * ray * smoothstep(0., .16, q.x) * smoothstep(1., .84, q.x) * (.55 + .45 * sin(q.x * 5. + uClock9 * .3 + vWho * 2.) );
  vec3 c = mix(vec3(.10, 1., .58), vec3(.52, .24, 1.), smoothstep(.12, .80, y + .15 * sin(q.x * 6. + uClock9 * .1))); c = mix(c, vec3(1., .34, .62), smoothstep(.6, 1., y) * .5);
  vec2 g = q * vec2(170., 26.) + vec2(0., uClock9 * .25); vec2 t = text(g, dFdx(g), dFdy(g), 841. + vWho, .12);
  gl_FragColor = vec4(c * a * (.42 + 1.05 * t.x) * uAurora9 * (.75 + .55 * uLoud9) * uDip * uShow9, 0.);
}`;
const PLAIN_VERT = 'varying vec3 vP, vN, vW; void main() { vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const ICE_FRAG = /* glsl */ `
${TEXT}
${SKIN}
${HEAD}
${ABOVE}
uniform float uIce; varying vec3 vP, vN, vW;
void main() {
  if (vW.y < ${LEVEL.toFixed(4)}) discard;
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n; vec2 t = skin(vP, n, vec2(.0110, .0185), 861., .16);
  if (uIce < gr(floor(gl_FragCoord.xy)) * .9) discard;
  float low = exp(-(vW.y - ${LEVEL.toFixed(4)}) * 30.), rim = pow(1. - max(dot(n, v), 0.), 2.5);
  float cut = .40 + .75 * max(dot(n, normalize(vec3(-.55, .62, .56))), 0.) + .35 * max(n.y, 0.);   // every face its own shade
  vec3 c = above(vW, n) * vec3(.80, .95, 1.10) * 1.25 * cut * cut + vec3(.02, .11, .17) * low + vec3(.10, .20, .30) * rim; c *= .66 + .62 * t.x; c += vec3(.7, .85, 1.) * uGone9 * .35 * t.x;
  gl_FragColor = vec4(c * uDip, uShow9);
}`;
const PAPER_VERT = /* glsl */ `
${HEAD}
attribute vec4 iAt, iLook; attribute vec2 aSheet; varying vec3 vP, vN, vW; varying vec2 vSheet; varying float vFlame, vMade;
void main() { vMade = iLook.w; float c = cos(iLook.x), s = sin(iLook.x), k = sin(iLook.y), m = cos(iLook.y); vec3 p = position; p.xy = vec2(m * p.x - k * p.y, k * p.x + m * p.y); p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); vec3 n = normal; n = vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z);
  vP = position; vN = n; vSheet = aSheet; vFlame = iLook.z; vW = iAt.xyz + p * iAt.w; gl_Position = iAt.w < .001 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vW, 1.); }`;
const PAPER_FRAG = /* glsl */ `
${TEXT}
${HEAD}
${ABOVE}
varying vec3 vP, vN, vW; varying vec2 vSheet; varying float vFlame, vMade;
void main() {
  if (vMade < gr(floor(gl_FragCoord.xy) + 11.)) discard;
  vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n;
  vec2 g = vSheet * vec2(15., 9.); vec2 t = text(g + 60., dFdx(g), dFdy(g), 871., .5); float line = t.x * smoothstep(0., .1, vSheet.x) ;
  vec3 paper = vec3(.95, .90, .80) * (1. - .62 * clamp(line * 1.3, 0., 1.));
  float sail = step(abs(vP.z), .052) * step(.29, vP.y), inside = exp(-length((vP - vec3(0., .30, 0.)) * vec3(1., 1.2, 1.)) * 2.4);
  float crease = min(min(abs(vP.y - .47 - .15 * abs(vP.x)) * 3. + sail, abs(abs(vP.x) - .50 * (1. - vP.y / .47)) * 2.2 + sail + step(.47, vP.y)), 1.);
  float shade = mix(.62, 1.05, abs(dot(n, normalize(vec3(-.5, .5, .7)))));                                    // one side of a fold is always darker
  vec3 c = paper * shade * (above(vW, n) * 1.6 + vec3(.06, .065, .08)) + paper * vec3(1.15, .60, .22) * vFlame * (.10 + .80 * inside) * mix(1., 1.25, sail);
  c *= .55 + .45 * smoothstep(.0, .07, crease);
  gl_FragColor = vec4(c * uDip, uShow9);
}`;
const FALL_VERT = `${HEAD} uniform vec4 uFall; varying vec2 q; varying float vA; void main() { q = vec2(position.x + .5, position.y * 2.); float a = uFall.y * TAU, u = uFall.x; vec3 from = vec3(-.55 + .7 * uFall.z, 1.02 - .12 * uFall.z, -.45 + .3 * uFall.y), dir = normalize(vec3(.95, -.42 - .2 * uFall.y, .10)); vec3 head = from + dir * (u * 1.05), at = head - dir * (1. - q.x) * .34 * min(1., u * 4.); vec3 side = normalize(cross(dir, cameraPosition - at)); at += side * q.y * .0052 * q.x; vA = uFall.w * smoothstep(0., .1, u) * smoothstep(1., .55, u); gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.); }`;
const FALL_FRAG = 'precision highp float; uniform float uDip, uShow9; varying vec2 q; varying float vA; void main() { gl_FragColor = vec4(vec3(.85, .93, 1.) * pow(q.x, 2.4) * (1. - q.y * q.y) * vA * 1.7 * uDip * uShow9, 0.); }';

const GLOW = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

// So many points, spread evenly over her.
function dust(g, n, boat, fleet) {
  const roll = dice(1912);
  const [p, m, ix] = [g.attributes.position.array, g.attributes.normal.array, g.index.array];
  const sum = new Float32Array(ix.length / 3);
  const [a, b, c, u, w] = [V(), V(), V(), V(), V()];
  let total = 0;
  for (let t = 0; t < sum.length; t++) {
    a.fromArray(p, ix[t * 3] * 3); b.fromArray(p, ix[t * 3 + 1] * 3); c.fromArray(p, ix[t * 3 + 2] * 3);
    const area = u.subVectors(b, a).cross(w.subVectors(c, a)).length();
    sum[t] = total += (a.y + b.y + c.y) / 3 < 0.002 ? 0 : Math.sqrt(area) * 0.0009 + area * (a.y > 0.062 ? 1.5 : 1); // small things get their share: they are what makes her her
  }
  const [pos, nor, luck, fold] = [new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 4), new Float32Array(n * 4)];
  const sheet = boat.attributes.position.array; // and where each of them will be in a paper boat
  const faces = sheet.length / 9;
  const sizes = Array.from({ length: faces }, (_, t) => { a.fromArray(sheet, t * 9); b.fromArray(sheet, t * 9 + 3); c.fromArray(sheet, t * 9 + 6); return u.subVectors(b, a).cross(w.subVectors(c, a)).length(); });
  const whole = sizes.reduce((x, y) => x + y, 0);
  for (let i = 0; i < n; i++) {
    const x = ((i + roll()) / n) * total;
    let [lo, hi] = [0, sum.length - 1];
    while (lo < hi) { const mid = (lo + hi) >> 1; if (sum[mid] < x) lo = mid + 1; else hi = mid; }
    let [r, s] = [roll(), roll()];
    if (r + s > 1) [r, s] = [1 - r, 1 - s];
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = p[ix[lo * 3] * 3 + k] * (1 - r - s) + p[ix[lo * 3 + 1] * 3 + k] * r + p[ix[lo * 3 + 2] * 3 + k] * s;
      nor[i * 3 + k] = m[ix[lo * 3] * 3 + k];
    }
    luck.set([roll(), roll(), roll(), roll()], i * 4);
    let [t, left] = [0, roll() * whole];
    while (t < faces - 1 && left > sizes[t]) left -= sizes[t++];
    let [e, f] = [roll(), roll()];
    if (e + f > 1) [e, f] = [1 - e, 1 - f];
    for (let k = 0; k < 3; k++) fold[i * 4 + k] = sheet[t * 9 + k] * (1 - e - f) + sheet[t * 9 + 3 + k] * e + sheet[t * 9 + 6 + k] * f;
    fold[i * 4 + 3] = roll() < 0.05 ? 0 : Math.floor(roll() * fleet); // the big one in the middle needs more
  }
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  q.setAttribute('aNorm', new THREE.BufferAttribute(nor, 3));
  q.setAttribute('aLuck', new THREE.BufferAttribute(luck, 4));
  q.setAttribute('aFold', new THREE.BufferAttribute(fold, 4));
  return q;
}

// A sheet of paper, folded six times: two sides that lean out, two high ends, and a peak in the middle.
function paperBoat() {
  const [keel, lip, tip] = [(e) => [e * 0.50, 0, 0], (s) => [0, 0.40, s * 0.40], (e) => [e, 0.62, 0]];
  const waist = (e, s) => [e * 0.52, 0.47, s * 0.235];
  const tri = [];
  for (const s of [-1, 1]) {
    tri.push([keel(-1), keel(1), lip(s)]);
    for (const e of [-1, 1]) tri.push([keel(e), waist(e, s), lip(s)], [keel(e), tip(e), waist(e, s)]);
    tri.push([[-0.50, 0.30, s * 0.05], [0.50, 0.30, s * 0.05], [0, 1.02, 0]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(tri.flat(2)), 3));
  g.setAttribute('aSheet', new THREE.BufferAttribute(Float32Array.from(tri.flat().flatMap(([x, y, z]) => [x * 0.5 + 0.5, y + Math.abs(z)])), 2));
  g.computeVertexNormals();
  return g;
}

export class Crossing {
  constructor(S) {
    this.S = S;
    this.small = Math.min(screen.width, screen.height) < 700;
    this.u = {
      uShow9: { value: 0 }, uLaid9: { value: 0 }, uClock9: { value: 0 }, uHead9: { value: 0 }, uWay9: { value: 0 }, uSea9: { value: 0 }, uUnder9: { value: 0 }, uDusk9: { value: 0 }, uStars9: { value: 0 }, uAurora9: { value: 0 }, uCold9: { value: 0 }, uMist9: { value: 0 },
      uLamps9: { value: 0 }, uOut9: { value: 0 }, uShip9: { value: 0 }, uGone9: { value: 0 }, uRise9: { value: 0 }, uLoud9: { value: 0 }, uNeedle9: { value: new THREE.Vector2(0.5, -0.3) }, uRings9: { value: [0, 1, 2, 3].map(() => new THREE.Vector2()) },
      uPx: { value: 1000 }, uSpread9: { value: 0 }, uHere9: { value: 0 }, uFall: { value: new THREE.Vector4() }, uBoat9: { value: new THREE.Vector4(9, 9, 1, 0) },
    };
    this.mirror = new Mirror(S.gl, LEVEL);
    this.group = new THREE.Group();
    this.group.visible = false;
    S.scene.add(this.group);
    this.build();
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

  build() {
    const roll = dice(77);
    const seaShape = new THREE.RingGeometry(0.0001, 0.99, this.small ? 120 : 180, this.small ? 50 : 84).rotateX(-Math.PI / 2);
    this.sea = this.add(new THREE.Mesh(seaShape, this.shader(SEA_VERT, SEA_FRAG, { uGlass: { value: this.mirror.target.texture }, uGlassM: { value: this.mirror.matrix }, uSpin9: (this.turned = { value: 0 }) })), 1);

    // the sky, such as it is, over a record
    const many = this.small ? 420 : 900;
    const sky = new THREE.BufferGeometry();
    sky.setAttribute('position', new THREE.BufferAttribute(new Float32Array(many * 3), 3));
    sky.setAttribute('aLuck', new THREE.BufferAttribute(Float32Array.from({ length: many * 4 }, roll), 4));
    this.stars = this.add(new THREE.Points(sky, this.shader(STAR_VERT, DOT_FRAG, {}, { blending: THREE.AdditiveBlending, depthWrite: false })), 4);
    const twins = this.small ? 1000 : 2600;
    const pool = new THREE.BufferGeometry();
    pool.setAttribute('position', new THREE.BufferAttribute(new Float32Array(twins * 3), 3));
    pool.setAttribute('aLuck', new THREE.BufferAttribute(Float32Array.from({ length: twins * 4 }, roll), 4));
    this.twins = this.add(new THREE.Points(pool, this.shader(TWIN_VERT, TWIN_FRAG, {}, { blending: THREE.AdditiveBlending, depthWrite: false })), 1.5);
    const veil = [0, 1, 2].map((i) => { const g = new THREE.PlaneGeometry(1, 1, 120, 1); g.setAttribute('aAt', new THREE.BufferAttribute(Float32Array.from({ length: g.attributes.position.count * 2 }, (_, k) => (k % 2 ? [-0.25, 0.30, 0.02][i] : i)), 2)); return g; });
    this.veils = veil.map((g) => this.add(new THREE.Mesh(g, (this.veilPaint ??= this.shader(CURTAIN_VERT, CURTAIN_FRAG, {}, { ...GLOW, side: THREE.DoubleSide }))), 5));
    this.fall = this.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 24, 1), this.shader(FALL_VERT, FALL_FRAG, {}, { ...GLOW, side: THREE.DoubleSide })), 5);

    // ice. Where it stands is measured from the ship: along her, across her, how big
    this.ice = [[0.60, 0.60, 0.15], [-0.10, 0.68, 0.10], [0.74, -0.42, 0.11], [-0.62, -0.60, 0.15], [0.20, -0.72, 0.12], [-0.80, 0.30, 0.085]].map(([along, across, size], i) => {
      const g = new THREE.IcosahedronGeometry(1, 3);
      const p = g.attributes.position;
      const lump = Array.from({ length: 9 }, () => [V(roll() - 0.5, roll() * 0.8 - 0.1, roll() - 0.5).normalize(), 0.45 + 0.42 * roll()]);
      const v = V();
      for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); for (const [d, far] of lump) { const out = v.dot(d) - far; if (out > 0) v.addScaledVector(d, -out); } p.setXYZ(k, v.x * (0.9 + 0.3 * (i % 2)), v.y * (0.9 + 0.5 * roll() * 0.05) + 0.12, v.z * 0.85); }
      const m = this.add(new THREE.Mesh(g, this.shader(PLAIN_VERT, ICE_FRAG, { uIce: { value: 0 } })), 3);
      m.scale.set(size, size * 1.25, size); m.rotation.y = roll() * TAU;
      return { m, along, across, size, wait: i * 0.09 };
    });

    // letters
    const many9 = (this.fleet = this.small ? 26 : 44);
    const paper = new THREE.InstancedBufferGeometry();
    Object.entries(paperBoat().attributes).forEach(([k, a]) => paper.setAttribute(k, a));
    [this.boatAt, this.boatLook] = ['iAt', 'iLook'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(many9 * 4), 4); paper.setAttribute(k, a); return a; });
    paper.instanceCount = many9;
    this.paper = this.add(new THREE.Mesh(paper, this.shader(PAPER_VERT, PAPER_FRAG, {}, { side: THREE.DoubleSide })), 4);
    this.homes = Array.from({ length: many9 }, (_, i) => { const a = i * 2.39996 + 0.5; const r = 0.13 + 0.76 * Math.sqrt((i + 0.3) / many9); return { a, r, turn: roll() * TAU, luck: roll(), size: i ? 0.052 + 0.014 * roll() : 0.120, rank: i ? clamp((r - 0.13) / 0.76) : 0 }; });
    [this.sites, this.turns] = [0, 1].map(() => this.homes.map(() => new THREE.Vector4()));

    // smoke, mist, candlelight
    const puffs = (this.puffs = (this.small ? 34 : 60) + 26 + many9 * 2);
    const quad = new THREE.PlaneGeometry(1, 1);
    const cloud = new THREE.InstancedBufferGeometry();
    cloud.index = quad.index; cloud.setAttribute('position', quad.attributes.position);
    [this.puffAt, this.puffLook] = ['iAt', 'iLook'].map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(puffs * 4), 4); cloud.setAttribute(k, a); return a; });
    cloud.instanceCount = puffs;
    this.weather = this.add(new THREE.Mesh(cloud, this.shader(PUFF_VERT, PUFF_FRAG, {}, GLOW)), 6);
    this.drift = Array.from({ length: 26 }, () => ({ a: roll() * TAU, r: 0.25 + 0.60 * Math.sqrt(roll()), luck: roll(), size: 0.15 + 0.14 * roll() }));
  }

  fetch() {
    return (this.ready ??= unpack('liner', 50000).then((g) => {
      this.hull = this.add(new THREE.Mesh(g, this.shader(SHIP_VERT, SHIP_FRAG, {}, { side: THREE.DoubleSide })), 2);
      this.ghost = this.add(new THREE.Points(dust(g, this.small ? 9000 : 26000, paperBoat(), this.fleet), this.shader(GHOST_VERT.replaceAll('FLEET', this.fleet), DOT_FRAG, { uFleet: { value: this.sites }, uTurned: { value: this.turns } }, { blending: THREE.AdditiveBlending, depthWrite: false })), 5);
      this.hull.visible = this.ghost.visible = false;
      return this.S.gl.compileAsync(this.group, this.S.camera, this.S.scene);
    }).catch((e) => console.warn('No ship tonight.', e)));
  }

  warm() { return this.S.gl.compileAsync(this.group, this.S.camera, this.S.scene).catch(() => {}); }

  resize(px, w, h) {
    this.u.uPx.value = px * 2124;
    this.mirror.resize(w * (this.small ? 0.34 : 0.4), h * (this.small ? 0.34 : 0.4));
  }

  step({ dt, on, s, bye, time, away, show, turn: vinyl, needle }) {
    const { u, S } = this;
    this.group.visible = show > 0.002;
    if (!this.group.visible) return;
    if (on) {
      this.fetch();
      // The player tells the time in little jumps. The sea does not.
      const real = time + bye;
      const off = real - (this.clock ?? -99);
      if (Math.abs(off) > 0.5) this.clock = real;
      else if (real === this.heard) this.clock += off * Math.min(1, dt * 3);
      else this.clock += dt * (1 + clamp(off * 0.8, -0.05, 0.05));
      this.heard = real;
      this.laid = night.laid(s, bye);
    }
    const T = this.clock ?? 0;
    const laid = (this.laid ?? 0) * (1 - away * away * (3 - 2 * away));
    const here = (this.here = clamp(laid * 1.6 - 0.4) * show);
    const calm = S.calm ? 0.4 : 1;
    const turn = night.heading(T);
    const loud = night.loud(T);
    const set = (k, v) => (u[k].value = v);
    this.turned.value = vinyl;
    set('uShow9', show); set('uLaid9', laid); u.uNeedle9.value.set(...needle);
    set('uClock9', T); set('uHead9', -turn); set('uWay9', night.sailed(T)); set('uUnder9', night.way(T)); set('uLoud9', loud);
    set('uSea9', night.swell(T) * (0.55 + 0.6 * loud) * calm);
    set('uDusk9', night.dusk(T)); set('uStars9', night.stars(T)); set('uAurora9', night.aurora(T) * here); set('uCold9', night.cold(T)); set('uMist9', night.mist(T));
    set('uLamps9', night.lamps(T)); set('uOut9', night.out(T)); set('uShip9', night.ship(T)); set('uGone9', night.undone(T)); set('uRise9', night.rise(T)); set('uSpread9', night.spread(T)); set('uHere9', here);
    night.rings(T).forEach(([r, k], i) => u.uRings9.value[i].set(r, k * here));

    // her
    const sea = u.uSea9.value;
    const [ct, st] = [Math.cos(turn), Math.sin(turn)];
    const room = (along, across) => [ct * along + st * across, -st * along + ct * across]; // from the ship to the room: x, z
    if (this.hull) {
      const up = night.rise(T);
      const free = ease(196, 206, T);
      for (const m of [this.hull, this.ghost]) {
        m.position.set(0, LEVEL - 0.012 * (1 - free) + 0.0022 * sea * Math.sin(T * 0.9) + up + 0.012 * free * Math.sin(T * 0.62), 0);
        m.rotation.set(0.010 * sea * Math.sin(T * 0.71) + 0.05 * free * Math.sin(T * 0.36), turn, 0.0065 * sea * Math.sin(T * 0.93 + 1) + 0.075 * free * (1 - night.spread(T)), 'YXZ');
        m.scale.setScalar(LONG * clamp(0.2 + here * 0.8));
      }
      this.hull.visible = night.ship(T) > 0.005 && night.undone(T) < 0.999 && here > 0.02;
      this.ghost.visible = night.undone(T) > 0.001 && here > 0.02;
    }
    for (const v of this.veils) v.visible = u.uAurora9.value > 0.005;

    // a falling star for every line
    const line = night.LINES.findLast((t) => t <= T + 0.2) ?? -99;
    const since = (T + 0.2 - line) / 1.5;
    this.fall.visible = since < 1 && here > 0.5;
    if (this.fall.visible) { const k = night.LINES.indexOf(line) * 0.618; u.uFall.value.set(since, k % 1, (k * 1.7) % 1, here * u.uStars9.value); }

    // ice
    const cold = night.cold(T);
    for (const { m, along, across, size, wait } of this.ice) {
      const k = clamp((cold - wait) / 0.45) * here;
      m.visible = k > 0.01;
      const slide = 0.10 * (1 - ease(158, 182, T));
      const [x, z] = room(along + slide, across);
      m.position.set(x, LEVEL + size * (-0.30 + 0.12 * k) + 0.003 * Math.sin(T * 0.6 + wait * 30), z);
      m.material.uniforms.uIce.value = k;
    }

    this.float(T, here, room);
  }

  // Everything that floats, on the water or over it.
  float(T, here, room) {
    const { boatAt: A, boatLook: B, puffAt: P, puffLook: Q, u } = this;
    let n = 0;
    const puff = (x, y, z, size, thick, kind, luck = 0, warm = 0) => { if (n >= this.puffs) return; P.array.set([x, y, z, size], n * 4); Q.array.set([thick * here, kind, luck, warm], n * 4); n++; };
    const sea = u.uSea9.value;
    const end = night.candles(T);
    this.homes.forEach(({ a, r, turn, luck, size, rank }, i) => {
      const b = a + T * 0.012;
      const [x, z] = i ? [Math.cos(b) * r, Math.sin(b) * r] : [0, 0.02];
      const made = night.folded(T, rank);
      const flame = night.lit(T, rank) * (i ? clamp(end * 1.6 - rank * 0.5) : 1); // the one in the middle stays on
      const y = LEVEL - 0.002 + 0.0035 * (0.4 + sea) * Math.sin(T * 1.1 + luck * 40 + i);
      const face = i ? turn + 0.25 * Math.sin(T * 0.19 + i) : 0.30 + 0.22 * Math.sin(T * 0.16);
      const rock = 0.07 * Math.sin(T * 0.9 + i * 2.1);
      this.sites[i].set(x, y, z, size);
      this.turns[i].set(face, rock, made, rank);
      A.array.set([x, y, z, made > 0.01 ? size * here : 0], i * 4);
      B.array.set([face, rock, flame, made], i * 4);
      const flick = flame * (0.86 + 0.14 * Math.sin(T * 9 + i * 5) * Math.sin(T * 5.3 + i));
      if (!i) u.uBoat9.value.set(x, z, size * 2.3, flick * here);
      puff(x, y + size * 0.40, z, size * 0.9, flick * 0.24, 2);
      if (i) puff(x, LEVEL + 0.004, z, size * 2.4, flick * 0.8, 3);
    });
    // mist
    const mist = night.mist(T);
    for (const { a, r, luck, size } of this.drift) {
      const b = a + T * 0.013 * (luck > 0.5 ? 1 : -1);
      puff(Math.cos(b) * r, 0.035 + 0.06 * luck, Math.sin(b) * r, size, mist * 0.42 * (0.6 + 0.4 * Math.sin(T * 0.2 + luck * 30)), 1, luck);
    }
    // smoke, from three of the four: the last one was only ever for show
    const fires = night.ship(T) * (1 - ease(170, 180, T));
    const each = Math.floor((this.puffs - n) / 3);
    for (let f = 0; f < 3; f++) {
      for (let i = 0; i < each; i++) {
        const luck = ((i * 0.618 + f * 0.33) % 1);
        const age = (T * 0.085 + i / each + f * 0.21) % 1;
        const along = FUNNELS[f] * LONG - 0.008 - age * 0.46;
        const across = 0.035 * age * Math.sin(luck * 20 + T * 0.4 + age * 5);
        const [x, z] = room(along, across);
        const edge = clamp((0.95 - Math.hypot(x, z)) * 7);
        puff(x, LEVEL + 0.166 * LONG + 0.085 * Math.sqrt(age) + 0.05 * age, z, 0.020 + 0.080 * age, 0.62 * fires * edge * Math.min(1, age * 14) * (1 - age) ** 1.3, 0, luck, (1 - age) ** 4 * u.uLamps9.value);
      }
    }
    for (; n < this.puffs; n++) Q.array[n * 4] = 0;
    for (const a of [A, B, P, Q]) a.needsUpdate = true;
  }

  reflect() {
    if (!this.group.visible || !(this.here > 0)) return;
    const { S } = this;
    this.mirror.draw(S.scene, S.camera, [this.sea, this.weather, this.twins, S.platter, S.floor, ...S.backdrop, ...S.spines.map(({ mesh }) => mesh)]);
  }
}
