// The hills, the forest and the road through them, and the two cars, as a drone sees them.
// The record keeps still. It is the world that goes by. What happens, and when, is in long_drive.js.
import * as THREE from 'three';
import { TEXT, SKIN } from './glyphs.js';
import { unpack } from './unpack.js';
import * as drive from './long_drive.js';
import { clamp, ease } from './night_drive.js';

const TAU = Math.PI * 2;
const LEVEL = 0.0085;
const CAR = 0.25;                       // how long a car is, where the road is 0.41 wide
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, k) => a + (b - a) * k;
const dome = (r) => 1 - Math.min(r / 0.975, 1) ** 3.2; // the same curve as in the drawing
const dice = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

const HEAD = /* glsl */ `
#define TAU 6.2831853
#define HALF .205
uniform highp sampler2D uRoad, uBumps; uniform highp sampler2D uSunMap; uniform mat4 uSunM;
uniform float uShow10, uLaid10, uClock10, uU, uYaw, uZoom, uDusk, uHaze10, uLamps10;
uniform vec2 uNeedle10, uAt; uniform vec3 uSun, uSunCol, uSky10, uFar;
uniform vec4 uCars[2];       // how far along, which lane, whose road, and its lights
float laid10(vec2 w) { return uLaid10 * 2.3 - length(w - uNeedle10); }
float hash1(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
vec4 road(float u, int row) { float x = clamp(u / ${drive.ROAD.du.toFixed(8)}, 0., ${(drive.MANY - 1.01).toFixed(2)}); int i = int(x); return mix(texelFetch(uRoad, ivec2(i, row), 0), texelFetch(uRoad, ivec2(i + 1, row), 0), x - float(i)); }
vec2 onmap(vec4 a, float d) { return a.xy + vec2(sin(a.z), -cos(a.z)) * d; }
vec2 inroom(vec2 p) { vec2 r = p - uAt; float c = cos(uYaw), s = sin(uYaw); return uZoom * vec2(r.x * s - r.y * c, -(r.x * c + r.y * s)); }
float rim(vec2 r) { return 1. - pow(min(length(r) / .975, 1.), 3.2); }            // the world is round: it comes down to the edge the same way everywhere
float small(vec2 r) { return smoothstep(.945, .66, length(r)); }                 // and what grows on it gets smaller on the way
// How high the ground is. Flat where the road is, and whatever it likes everywhere else.
float ground(vec4 a, vec4 b, vec4 c, vec2 p, float d) {
  float e = max(0., min(abs(d), abs(d - b.y)) - .245), between = step(b.y, d) * step(d, 0.), side = d > 0. ? b.z : mix(b.w, .15, between);
  float n = texture2D(uBumps, p * .055).r - .5, m = texture2D(uBumps, p * .19 + .3).r - .5;
  float h = a.w + smoothstep(0., .75, e) * side + smoothstep(0., .10, e) * (side > 0. ? .040 : -.028) + smoothstep(.04, .6, e) * (n * .26 + m * .085);
  h = mix(h, .012, max(c.z * smoothstep(.0, .025, e), c.w * smoothstep(.05, .5, e) * .93));
  return h;
}
const float WATER = .030;
float sunny(vec3 P, vec3 N) {
  vec4 q = uSunM * vec4(P + N * .006, 1.); vec3 s = q.xyz / q.w; if (min(min(s.x, s.y), min(1. - s.x, 1. - s.y)) < .002) return 1.;
  float o = 0.; vec2 px = 1. / vec2(textureSize(uSunMap, 0)); for (int i = 0; i < 9; i++) o += step(s.z - .0022, texture2D(uSunMap, s.xy + px * 1.15 * vec2(float(i % 3) - 1., float(i / 3) - 1.)).r); return o / 9.;
}
vec3 skylight(vec3 N) { return uSky10 * (.62 + .38 * N.y) + uFar * .30 * max(N.z * .5 + .5, 0.); }`;
// Gold, from the side; blue from above.
const LIT = /* glsl */ `
vec3 film(vec3 c) { c = 1. - exp(-c * 1.36); return mix(vec3(dot(c, vec3(.32, .55, .13))), c, .88); }   // bright things go pale before they go white
vec3 lit10(vec3 P, vec3 N, float soft) { float k = max(dot(N, uSun), 0.) * .80 + soft; return uSunCol * k * sunny(P, N) + skylight(N) + light(P, N) * .10; }`;

const LAND_VERT = /* glsl */ `
${HEAD}
uniform float uFirst; varying vec3 vW, vN; varying vec2 vP, vD; varying float vUu; varying vec4 vB, vC; varying float vA;
vec3 place(float u, float d, out vec4 a, out vec4 b, out vec4 c, out vec2 p) {
  a = road(u, 0); b = road(u, 1); c = road(u, 2); if (b.x * -d > .92) d = -.92 / b.x; p = onmap(a, d); vec2 r = inroom(p);
  float h = max(ground(a, b, c, p, d), WATER); return vec3(r.x, h, r.y);
}
void main() {
  float s = position.y, k = abs(s), d = sign(s) * (k < .42 ? k / .42 * .30 : .30 + pow((k - .42) / .58, 1.7) * 3.1), u = uFirst + position.x * .046;
  vec4 a, b, c; vec2 p; if (s < 0.) { vec4 bb = road(u, 1); d = bb.y < -.01 ? (k < .30 ? -k / .30 * .27 : k < .72 ? mix(-.27, bb.y - .27, (k - .30) / .42) : bb.y - .27 - pow((k - .72) / .28, 1.7) * 2.6) : d; }
  vec3 o = place(u, d, a, b, c, p), t; vec4 x, y, z; vec2 q; const float e = .022;
  vec3 du = place(u + e, d, x, y, z, q) - o, dd = place(u, d + e, x, y, z, q) - o; du.y *= uZoom; dd.y *= uZoom; vN = normalize(cross(du, dd)); if (vN.y < 0.) vN = -vN;
  float open = smoothstep(0., .30, laid10(vec2(o.x, -o.z))); vA = o.y; vW = vec3(o.x, ${LEVEL.toFixed(4)} + .0006 + uZoom * o.y * rim(o.xz) * open, o.z);
  float far = length(o.xz); vN = normalize(vN + vec3(o.x, 0., o.z) / max(far, .01) * step(far, .975) * 3.28 * pow(far / .975, 2.2) * o.y * uZoom * .9);
  vP = p; vD = vec2(d, d - b.y); vUu = u; vB = b; vC = c; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
const LAND_FRAG = /* glsl */ `
${TEXT}
${HEAD}
${LIT}
varying vec3 vW, vN; varying vec2 vP, vD; varying float vUu; varying vec4 vB, vC; varying float vA;
float bump(vec2 p) { return texture2D(uBumps, p).r; }
float stripe(float x, float w, float e) { return 1. - smoothstep(w - e, w + e, abs(x)); }
void main() {
  float r = length(vW.xz), l = laid10(vec2(vW.x, -vW.z)); if (r > .985 || l < 0.) discard;
  float e = fwidth(vD.x) * .8 + .0012, m = abs(vD.x), s = abs(vD.y), gap = min(m, s) - HALF, two = step(vB.y, -.012), tar = 1. - smoothstep(-e, e, gap);
  vec2 q = vec2(vUu, vD.x) / vec2(.0185, .0310), qx = dFdx(q), qy = dFdy(q); vec2 t = text(q + 200., qx, qy, 901., .16); float ink = t.x * (1. + .5 * t.y);
  float n1 = bump(vP * .11), n2 = bump(vP * .43 + .2), n3 = bump(vP * 1.7);
  // the hills: dry grass where the sun gets to, leaves and shade under the trees, earth where it is steep
  vec3 grass = mix(vec3(.440, .305, .150), vec3(.585, .435, .245), n2), wood = mix(vec3(.170, .145, .048), vec3(.330, .255, .085), n3), earth = mix(vec3(.520, .350, .205), vec3(.690, .505, .330), n3 * .6 + .4 * step(.5, fract(vA * 46. + n2 * 1.6)));
  float under = smoothstep(.34, .62, n1 * .55 + vC.x * .42) * smoothstep(.02, .30, gap), steep = smoothstep(.90, .62, vN.y) * smoothstep(.40, .0, gap - .06) + smoothstep(.055, .0, abs(gap - .035)) * .55 * n2;
  vec3 col = mix(grass, wood, under); col = mix(col, earth, clamp(steep, 0., 1.)); col = mix(col, vec3(.40, .33, .25), smoothstep(.040, .012, gap) * .85);    // gravel at the edge
  float rough = 1.;
  // the road
  if (tar > .001) {
    float wear = .5 + .5 * cos(vD.x * TAU / .09), lane = min(abs(abs(vD.x) - .09), abs(abs(vD.y) - .09));
    vec3 a = mix(vec3(.255, .222, .200), vec3(.330, .288, .255), n2 * .7 + .3 * n3) * (1. - .13 * smoothstep(.055, .02, lane)); a *= 1. - .22 * smoothstep(.62, .9, n1) ;
    float side1 = stripe(m - .183, .0048, e) * (vD.x > 0. ? 1. : 1. - two * step(s, .186)), side2 = two * stripe(s - .183, .0048, e) * (vD.y < 0. ? 1. : 1. - step(m, .186));
    float dash = smoothstep(.0, .012, abs(fract(vUu / .46) - .5) - .29), mid = stripe(vD.x, .0044, e) * dash, mid2 = two * stripe(vD.y, .0044, e) * dash * step(.19, m);
    float gore = two * step(m, .30) * step(s, .30) * step(vD.x, -.17) * step(.17, vD.y) * step(.5, fract((vUu + vD.x) * 11.)) * step(vB.y, -.36);              // hatching, where they part
    a = mix(a, vec3(.86, .80, .70), clamp(max(max(side1, side2), max(max(mid, mid2), gore * .8)), 0., 1.) * (.70 + .30 * n3)); col = mix(col, a, tar); rough = 1. - tar * .35;
  }
  float stone = vC.z * smoothstep(-.012, .004, gap) * smoothstep(.075, .055, gap); col = mix(col, vec3(.52, .45, .37) * (.8 + .3 * n3), stone);
  vec3 N = normalize(vN), lightly = lit10(vW, N, .03); float wet = smoothstep(WATER + .0045, WATER + .0008, vA);
  vec3 c = col * lightly * (.60 + .78 * ink * rough + .16 * (1. - rough)) * 1.62;
  if (wet > .001) {                       // the lake, and the river under the bridge
    vec2 w = vP * .55 + uClock10 * vec2(.010, -.007), w2 = vP * 1.3 - uClock10 * vec2(.012, .016); vec2 g = vec2(bump(w) - bump(w + vec2(.010, 0.)) + .5 * (bump(w2) - bump(w2 + vec2(.010, 0.))), bump(w) - bump(w + vec2(0., .010)) + .5 * (bump(w2) - bump(w2 + vec2(0., .010)))) * 1.5; vec3 rn = normalize(vec3(g.x, 1., g.y)), v = normalize(cameraPosition - vW), d = reflect(-v, rn);
    vec3 pool = mix(vec3(.020, .058, .066), uFar * .85 + uSky10 * .7, .16 + .55 * pow(1. - max(dot(rn, v), 0.), 2.)); pool += uSunCol * (pow(max(dot(d, uSun), 0.), 70.) * 1.6 + pow(max(dot(d, uSun), 0.), 9.) * .16) * sunny(vW, vec3(0., 1., 0.)); pool += (uFar * .5 + .06) * ink * .55;
    c = mix(c, pool + vec3(.75, .68, .55) * smoothstep(.55, .0, abs(wet - .4)) * .22 * ink, wet);
  }
  // under the cars, and in front of them
  for (int i = 0; i < 2; i++) {
    vec4 k = uCars[i]; float d = (k.z > .5 ? vD.y : vD.x) - k.y, f = vUu - k.x; vec2 o = vec2(f / ${(CAR * 0.52).toFixed(3)}, d / ${(CAR * 0.235).toFixed(3)}); c *= 1. - .72 * smoothstep(1.35, .55, length(vec2(max(abs(o.x) - .3, 0.) * 1.35, o.y)));
    float g = f - ${(CAR * 0.45).toFixed(3)}, wide = .032 + .30 * max(g, 0.); float beam = smoothstep(.0, .06, g) * exp(-g * 2.1) * (exp(-pow((d - .030) / wide, 2.)) + exp(-pow((d + .030) / wide, 2.))); c += col * vec3(1.5, 1.25, .85) * beam * k.w * 1.25 * (.6 + .8 * ink);
    float tail = smoothstep(.0, .03, -f - ${(CAR * 0.47).toFixed(3)}) * exp((f + ${(CAR * 0.47).toFixed(3)}) * 6.) * exp(-pow(d / .06, 2.)); c += vec3(1., .10, .05) * tail * k.w * .55 * (.5 + ink);
  }
  c = mix(c, (uFar * 1.1 + uSunCol * .22) * (.85 + .4 * ink), uHaze10 * smoothstep(.25, .8, bump(vP * .07 + uClock10 * .004)) * .55 * smoothstep(.20, .05, vA) );
  c += vec3(1., .66, .28) * exp(-l * 22.) * (.25 + 1.1 * ink) * smoothstep(1., .9, uLaid10);
  c *= mix(1., .62, smoothstep(.80, .97, r)); gl_FragColor = vec4(film(c) * uDip, smoothstep(0., .30, uShow10) * smoothstep(.982, .940, r));
}`;

// The forest. A tree is wherever the dice say so, and it stays there.
const TREE_VERT = /* glsl */ `
${HEAD}
attribute vec2 iCell; uniform float uFirstTree; varying vec3 vP, vN, vW; varying vec3 vC; varying float vLow;
void main() {
  vec2 id = vec2(uFirstTree + iCell.x, iCell.y); const float gapU = .066; float a1 = hash1(id + 7.), a2 = hash1(id * 1.7 + 31.), a3 = hash1(id * 2.3 + 77.), a4 = hash1(id * 3.1 + 5.);
  float u = (id.x + a1 * .92) * gapU, side = iCell.y < 0. ? -1. : 1., row = abs(iCell.y) - 1.; vec4 a = road(u, 0), b = road(u, 1), c = road(u, 2);
  float far = .268 + row * mix(.066, .098, smoothstep(6., 26., row)) + (a2 - .5) * .070, d = side * far; if (side < 0. && b.y < -.02) { float room_ = -b.y - .536; d = row < 14. ? (room_ < .03 ? 99. : -.268 - (row + a2) / 14. * room_) : b.y - .268 - (row - 14. + a2) * .074; }   // some between the roads, the rest beyond
  vec2 p = onmap(a, d), r = inroom(p); float h = ground(a, b, c, p, d), clump = texture2D(uBumps, p * .11).r, near = min(abs(d), abs(d - b.y)) - .245;
  float here = step(a3, clamp(c.x * .80 + clump * .95 - .26, 0., 1.) * smoothstep(.0, .22, near + .05 * a4)) * step(b.x * -d, .90) * step(abs(d), 90.) * step(WATER + .004, h) * step(length(r), .94) * smoothstep(.05, .30, laid10(vec2(r.x, -r.y))) * (1. - c.z);
  float big = mix(.030, .070, a4 * a4) * mix(.70, 1., smoothstep(.03, .35, near)) * mix(1., 1.25, smoothstep(-1.6, -4., b.y)), tall = mix(.85, 1.35, a2); if (a1 > .90) { tall = 2.5; big *= .60; }
  float grow = here * small(r); vec3 q = position; float lump = .66 + .62 * hash1(floor(position.xz * 3.7 + 9.) + floor(position.y * 2.9) * 7. + id); q *= lump; if (tall > 2.) q.xz *= 1. - .55 * max(q.y, 0.); float turn = a2 * TAU, cs = cos(turn), sn = sin(turn); q.xz = vec2(cs * q.x - sn * q.z, sn * q.x + cs * q.z); vec3 n = normal; n.xz = vec2(cs * n.x - sn * n.z, sn * n.x + cs * n.z);
  q.xz += .05 * sin(uClock10 * 1.3 + p.x * 3. + p.y * 2.) * max(q.y, 0.);
  vP = position * big + id.x * .13; vN = normalize(n + vec3(0., .25, 0.)); vLow = q.y;
  vW = vec3(r.x, ${LEVEL.toFixed(4)} + uZoom * h * rim(r) * smoothstep(0., .3, laid10(vec2(r.x, -r.y))), r.y) + q * vec3(1., tall, 1.) * big * uZoom * grow + vec3(0., big * tall * .62 * uZoom * grow, 0.);
  vec3 gold = vec3(.500, .345, .105), olive = vec3(.320, .285, .095), dark = vec3(.150, .185, .062), rust = vec3(.56, .300, .075); float w = fract(a4 * 5.3 + clump * .5); vC = w < .42 ? mix(olive, gold, w / .42) : w < .70 ? olive : w < .92 ? dark : rust; if (tall > 2.) vC = mix(dark, olive, .25); vC *= .78 + .5 * a3 / .8;
  gl_Position = grow < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
const TREE_FRAG = /* glsl */ `
${TEXT}
${SKIN}
${HEAD}
${LIT}
varying vec3 vP, vN, vW; varying vec3 vC; varying float vLow;
void main() {
  if (length(vW.xz) > .99) discard; vec3 n = normalize(vN), look = normalize(cameraPosition - vW); float rag = texture2D(uBumps, vP.xz * 14. + vP.y * 11.).r * .45 + texture2D(uBumps, vP.zy * 33. + vP.x * 8.).r * .55; if (dot(n, look) < .06 + .86 * smoothstep(.38, .68, rag)) discard;   // leaves do not end in a line
  vec2 t = skin(vP, n, vec2(.0135, .0225), 911., .05);
  float leaf = t.x * .62 + smoothstep(.40, .70, rag) * .62; vec3 nn = normalize(n + (rag - .5) * vec3(2.6, 1.9, -2.3) + (t.x - .3) * vec3(.3, .4, .2)); vec3 v = normalize(cameraPosition - vW); float through = pow(max(dot(-v, uSun), 0.), 3.);
  vec3 c = vC * lit10(vW, nn, .05 + .25 * through) * (.26 + 1.34 * leaf) * 1.72 * mix(.34, 1., smoothstep(-.8, .35, vLow)); c += vC * uSunCol * pow(1. - max(dot(n, v), 0.), 3.) * max(dot(n, uSun) + .3, 0.) * .5;
  c *= mix(1., .62, smoothstep(.80, .97, length(vW.xz))); gl_FragColor = vec4(film(c) * uDip, smoothstep(0., .30, uShow10));
}`;

// Two rails: one along the drop, and one for the bridge.
const RAIL_VERT = /* glsl */ `
${HEAD}
uniform float uFirst; varying vec3 vW; varying vec2 q; varying float vOn;
void main() {
  float u = uFirst + position.x * .046, side = position.z; vec4 a = road(u, 0), b = road(u, 1), c = road(u, 2); float d = side > 0. ? .226 : b.y - .226; vec2 r = inroom(onmap(a, d));
  vOn = max(smoothstep(-.015, -.05, side > 0. ? b.z : b.w), smoothstep(.02, .12, c.w)); q = vec2(u, position.y); float k = rim(r) * smoothstep(0., .3, laid10(vec2(r.x, -r.y)));
  vW = vec3(r.x, ${LEVEL.toFixed(4)} + uZoom * (a.w * k + position.y * .021 * small(r) * smoothstep(0., .3, laid10(vec2(r.x, -r.y)))), r.y); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;
const RAIL_FRAG = /* glsl */ `
${TEXT}
${HEAD}
varying vec3 vW; varying vec2 q; varying float vOn;
void main() { if (vOn < .5 || length(vW.xz) > .94 || laid10(vec2(vW.x, -vW.z)) < .12) discard; float bar = step(.52, q.y), post = step(fract(q.x / .115), .10); if (bar + post < .5) discard; vec3 c = mix(vec3(.30, .25, .20), vec3(.62, .58, .54), bar) * (skylight(vec3(0., .7, .7)) + uSunCol * .55 * sunny(vW, vec3(0., .02, 0.))); gl_FragColor = vec4(c * uDip, uShow10); }`;

const CAR_VERT = /* glsl */ `
attribute float aKind; attribute vec4 aInk; uniform vec4 uHubs[4]; uniform float uRun, uSteer; varying vec3 vP, vN, vW, vWN; varying vec4 vInk; varying float vKind;
void main() {
  vec3 p = position, n = normal; float k = floor(aKind + .5);
  if (k > 9.5) { vec4 h = uHubs[int(k) - 10]; p -= h.xyz; float a = -uRun / h.w, c = cos(a), s = sin(a); p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y); n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y); if (k < 11.5) { c = cos(uSteer); s = sin(uSteer); p.xz = vec2(c * p.x + s * p.z, -s * p.x + c * p.z); n.xz = vec2(c * n.x + s * n.z, -s * n.x + c * n.z); } p += h.xyz; }
  vP = position; vN = normal; vInk = aInk; vKind = k; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vWN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * w;
}`;
const CAR_FRAG = /* glsl */ `
${TEXT}
${SKIN}
${HEAD}
${LIT}
uniform sampler2D uSheet; uniform float uLivery, uOn10, uBrake10; varying vec3 vP, vN, vW, vWN; varying vec4 vInk; varying float vKind;
vec3 sheet(vec3 p, vec3 n) {                // the paint, photographed flat from five sides
  vec3 a = abs(n); vec2 q; float y = -p.z, w = .840; if (a.y > max(a.x, a.z) * .80) q = vec2(p.x + .5, (.21 - y) / .42 * 430.); else if (a.z > a.x * .55) q = n.z < 0. ? vec2(.5 - p.x, 430. + (.2941 - p.y) / .2941 * 301.) : vec2(p.x + .5, 731. + (.2941 - p.y) / .2941 * 301.);
  else q = n.x > 0. ? vec2((.21 + y) / .42 * .410, 1032. + (.2941 - p.y) / .2941 * 294.) : vec2(.410 + (.21 - y) / .42 * .410, 1032. + (.2941 - p.y) / .2941 * 294.);
  return texture2D(uSheet, vec2(clamp(q.x, .002, .998), 1. - q.y / 1326.)).rgb;
}
void main() {
  if (length(vW.xz) > .985 || laid10(vec2(vW.x, -vW.z)) < .1) discard; vec3 n = normalize(vWN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n; vec3 r = reflect(-v, n); float k = vKind, ao = vInk.a; vec2 t = skin(vP, vN, vec2(.0190, .0320), 921., .1);
  vec3 base = pow(vInk.rgb, vec3(1.5)); float shine = .16, metal = 0.;
  if (k < .5) { base = uLivery > .5 ? pow(sheet(vP, vN), vec3(1.7)) * 1.10 : vec3(.235, .262, .305) * (.86 + .30 * t.x); shine = uLivery > .5 ? .55 : .75; metal = uLivery > .5 ? .15 : .40; }
  else if (k < 1.5) { base = vec3(.018, .022, .028); shine = 1.; }
  else if (k < 2.5) { base = vec3(.030); shine = .38; }
  else if (k > 9.5) { base = mix(vec3(.022), vec3(.36, .36, .38), smoothstep(.22, .5, dot(vInk.rgb, vec3(.33)))); shine = .2; }
  if (uLivery < .5 && k > 6.5 && k < 7.5) { float g = dot(base, vec3(.33)); base = mix(base, vec3(.20, .215, .24), smoothstep(.30, .60, g)); }
  float rim_ = pow(1. - max(dot(n, v), 0.), 3.), sunlit = sunny(vW, n);
  // the sky and the tree tops, in the paint
  float tops = texture2D(uBumps, vec2(atan(r.x, r.z) * .35, .3) + uAt * .05).r; vec3 room = mix(uFar * .55 + vec3(.05, .035, .015), uSky10 * 2.1 + uFar * .5, smoothstep(.05 + tops * .5, .35 + tops * .5, r.y)); room += uSunCol * (pow(max(dot(r, uSun), 0.), 90.) * 3.2 + pow(max(dot(r, uSun), 0.), 10.) * .30) * sunlit;
  vec3 c = base * (uSunCol * max(dot(n, uSun), 0.) * .85 * sunlit + skylight(n) * 1.15) * (.35 + .75 * ao) * (.76 + .52 * t.x) * 1.35; c += room * mix(vec3(1.), base * 2.6, metal) * shine * (.13 + .70 * rim_) * (.4 + .6 * ao);
  if (k > 3.5 && k < 4.5) c = mix(vec3(.55, .54, .50) * (skylight(n) + uSunCol * .4 * sunlit) + room * .3, vec3(1.9, 1.7, 1.25), uOn10);
  if (k > 4.5 && k < 5.5) c = vec3(.30, .015, .012) * (.6 + uSunCol * .5 * sunlit) + vec3(1.7, .10, .05) * max(uOn10 * .85, uBrake10);
  gl_FragColor = vec4(film(c * 1.15) * uDip, smoothstep(0., .30, uShow10));
}`;

const RECORD_FRAG = /* glsl */ `
${TEXT}
${HEAD}
uniform float uSpin10; varying vec3 vW;
vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec2 along(vec2 p, vec2 dx, vec2 dy, float rowH, float charW, float seed, float wordy) { float r = length(p), row = floor(r / rowH), mid = (row + .5) * rowH, n = max(3., floor(TAU * mid / charW)); vec2 tang = vec2(-p.y, p.x) / max(r * r, 1e-4) / TAU * n, rad = p / max(r, 1e-3) / rowH; return text(vec2(fract(atan(p.y, p.x) / TAU) * n, row + 1. - fract(r / rowH)), vec2(dot(tang, dx), dot(rad, dx)), vec2(dot(tang, dy), dot(rad, dy)), seed, wordy); }
void main() {
  vec2 w = vec2(vW.x, -vW.z), wx = dFdx(w), wy = dFdy(w); if (length(w) < .90 && uLaid10 > .999) discard;
  vec2 p = turn(w, -uSpin10), px = turn(wx, -uSpin10), py = turn(wy, -uSpin10); float r = length(w), th = atan(w.y, w.x); vec2 t = along(p, px, py, .0435, .0245, 931., .34);
  float groove = 1. - .7 * smoothstep(.72, 1., abs(fract(r / .0435) - .5) * 2.), sheen = pow(abs(cos(th - 1.05)), 16.) + .8 * pow(abs(cos(th + .72)), 20.);
  vec3 c = vec3(.050, .036, .024) * groove * (1. + 1.4 * sheen) + (.10 + t.x) * mix(vec3(.90, .52, .18), vec3(.46, .30, .20), step(0., w.x)) * sheen * .60 * groove + t.x * vec3(.22, .155, .09) * (.7 + .5 * t.y);
  if (r < .24) {                            // a road, going into the sun
    vec2 q = along(p, px, py, .034, .022, 933., .5); float e = length(wx) + length(wy), y = p.y; vec3 s = mix(vec3(.98, .50, .16), vec3(.42, .13, .14), smoothstep(-.02, .20, y)); s = mix(s, vec3(1., .84, .46), smoothstep(.085 + e, .085, length(p - vec2(0., .010))));
    vec3 land = mix(vec3(.16, .075, .035), vec3(.30, .15, .05), smoothstep(0., -.2, y)); float half_ = .010 + (.012 - y) * .42, ro = smoothstep(half_ + e, half_, abs(p.x)); land = mix(land, vec3(.075, .060, .055), ro); float z = 1. / max(.020 - y, .004); land = mix(land, vec3(1., .86, .60), ro * smoothstep(.0015 + (.02 - y) * .035 + e * .5, .0010 + (.02 - y) * .03, abs(p.x)) * step(.5, fract(z * .075)));
    s = mix(s, land, smoothstep(.012 + e, .012, y)); s = mix(s, vec3(1., .72, .32), smoothstep(.004 + e, .004, abs(r - .214))); s = mix(s, vec3(.02), smoothstep(.013, .010, r)); c = mix(c, s * (.52 + .70 * q.x), smoothstep(.232, .226, r));
  }
  c += light(vec3(w.x, .01, -w.y), vec3(0., 1., 0.)) * .05; gl_FragColor = vec4(c * uDip, uShow10);
}`;
const PLAIN_VERT = 'varying vec3 vW, vP, vN; void main() { vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const SIGN_FRAG = /* glsl */ `
${TEXT}
${SKIN}
${HEAD}
varying vec3 vW, vP, vN;
void main() {                               // two arrows, one each
  if (length(vW.xz) > .97) discard; vec3 n = normalize(vN); vec2 p = vP.xy, t = skin(vP, vN, vec2(.0062, .0105), 941., .2); float e = fwidth(p.x) + fwidth(p.y), arrow = 0.;
  if (vP.z > .0015 || vP.z < -.0015) { float x = abs(p.x) - .024, y = p.y - .058; float shaft = step(abs(x + .002), .012) * step(abs(y), .0032), tip = step(abs(y), (.018 - x) * .9) * step(.006, x); arrow = max(shaft, tip); }
  vec3 c = p.y < .036 ? vec3(.30, .26, .22) : mix(vec3(1., .50, .04), vec3(.03), arrow); c *= (skylight(n) * 1.5 + uSunCol * (.30 + .5 * max(dot(n, uSun), 0.)) * sunny(vW, n)) * (.7 + .5 * t.x); gl_FragColor = vec4(c * uDip, uShow10);
}`;

const LEAF_VERT = /* glsl */ `
${HEAD}
attribute vec4 aLuck; uniform float uPx, uLeaves; varying vec3 vC; varying float vA; varying float vTurn;
void main() {
  float g = 2.5 / uZoom; vec2 p = mod(aLuck.xy * g + vec2(.16, .10) * uClock10 * (.5 + aLuck.z) - uAt, g) - g * .5 + uAt, r = inroom(p); float fall = fract(aLuck.w - uClock10 * (.06 + .05 * aLuck.z)), h = .10 + fall * .42; r += .02 * vec2(sin(uClock10 * 2. + aLuck.x * 40.), cos(uClock10 * 1.7 + aLuck.y * 40.));
  vec3 at = vec3(r.x, ${LEVEL.toFixed(4)} + h * mix(uZoom, 1., .4), r.y); vC = mix(vec3(1., .62, .14), vec3(.86, .30, .08), step(.6, aLuck.z)) * (uSunCol * .7 + uSky10 * .6); vTurn = uClock10 * (2. + 3. * aLuck.z) + aLuck.x * 30.;
  vA = uLeaves * smoothstep(.93, .70, length(r)) * smoothstep(0., .12, fall) * smoothstep(1., .85, fall) * step(.4, laid10(vec2(r.x, -r.y))); vec4 e = viewMatrix * vec4(at, 1.); gl_Position = projectionMatrix * e; gl_PointSize = vA < .01 ? 0. : uPx * (.010 + .009 * aLuck.z) * mix(uZoom, 1., .5) / -e.z;
}`;
const LEAF_FRAG = 'precision highp float; uniform float uDip, uShow10; varying vec3 vC; varying float vA, vTurn; void main() { vec2 q = gl_PointCoord * 2. - 1.; float c = cos(vTurn), s = sin(vTurn); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); q.y *= 1.4 + 1.2 * abs(sin(vTurn * .7)); if (abs(q.x) + abs(q.y) * 1.2 > .9) discard; gl_FragColor = vec4(vC * uDip, vA * uShow10); }';

function bumps() { // soft hills that meet themselves again at the edges
  const roll = dice(66);
  const n = 256;
  const out = new Uint16Array(n * n * 4);
  const layers = [[16, 0.58], [32, 0.28], [64, 0.14]].map(([k, w]) => [k, w, Float32Array.from({ length: k * k }, roll)]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0;
    for (const [k, w, g] of layers) {
      const [fx, fy] = [(x / n) * k, (y / n) * k];
      const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
      const s = (f) => f * f * (3 - 2 * f);
      const [a, b] = [s(fx - ix), s(fy - iy)];
      const at = (i, j) => g[((iy + j) % k) * k + ((ix + i) % k)];
      v += w * lerp(lerp(at(0, 0), at(1, 0), a), lerp(at(0, 1), at(1, 1), a), b);
    }
    const h = THREE.DataUtils.toHalfFloat(clamp((v - 0.5) * 1.5 + 0.5));
    out.set([h, h, h, 15360], (y * n + x) * 4);
  }
  const t = new THREE.DataTexture(out, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export class Hills {
  constructor(S) {
    this.S = S;
    this.small = Math.min(screen.width, screen.height) < 700;
    const map = new THREE.DataTexture(new Float32Array(drive.MANY * 4 * 3), drive.MANY, 3, THREE.RGBAFormat, THREE.FloatType);
    drive.ROAD.rows.forEach((r, i) => map.image.data.set(r, i * drive.MANY * 4));
    map.needsUpdate = true;
    const size = this.small ? 1024 : 1536;
    this.shade = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.eye = new THREE.OrthographicCamera(-1.05, 1.05, 0.85, -0.85, 0.1, 8);
    this.u = {
      uRoad: { value: map }, uBumps: { value: bumps() }, uSunMap: { value: this.shade.depthTexture }, uSunM: { value: new THREE.Matrix4() },
      uShow10: { value: 0 }, uLaid10: { value: 0 }, uClock10: { value: 0 }, uU: { value: 0 }, uYaw: { value: 0 }, uZoom: { value: 1 }, uDusk: { value: 0 }, uHaze10: { value: 0 }, uLamps10: { value: 0 },
      uNeedle10: { value: new THREE.Vector2(0.5, -0.3) }, uAt: { value: new THREE.Vector2() }, uSun: { value: V(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uSky10: { value: new THREE.Color() }, uFar: { value: new THREE.Color() },
      uCars: { value: [0, 1].map(() => new THREE.Vector4(-99, 0, 0, 0)) }, uFirst: { value: 0 }, uFirstTree: { value: 0 }, uPx: { value: 1000 }, uLeaves: { value: 0 }, uSpin10: { value: 0 },
    };
    this.group = new THREE.Group();
    this.group.visible = false;
    S.scene.add(this.group);
    this.dark = new THREE.Scene(); // everything again, for the sun
    this.build();
  }

  shader(vertexShader, fragmentShader, extra = {}, more = {}) {
    return new THREE.ShaderMaterial({ transparent: true, uniforms: { ...this.S.shared, ...this.u, ...extra }, vertexShader, fragmentShader, ...more });
  }

  add(mesh, order, casts = false) {
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    this.group.add(mesh);
    if (casts) { // the same shape in the same place, but only how far away it is
      const { vertexShader, uniforms } = mesh.material;
      const twin = new THREE.Mesh(mesh.geometry, new THREE.ShaderMaterial({ vertexShader, uniforms, fragmentShader: 'void main() { gl_FragColor = vec4(1.); }', colorWrite: false, side: THREE.DoubleSide }));
      twin.frustumCulled = false;
      twin.matrixAutoUpdate = false;
      twin.onBeforeRender = () => {};
      this.dark.add(twin);
      mesh.twin = twin;
    }
    return mesh;
  }

  build() {
    const small = this.small;
    this.record = this.add(new THREE.Mesh(new THREE.CircleGeometry(0.985, 128).rotateX(-Math.PI / 2).translate(0, LEVEL - 0.0004, 0), this.shader(PLAIN_VERT, RECORD_FRAG)), 1);
    // the ground is a net, tied to the road
    const [nu, nv] = [(this.nu = small ? 128 : 156), small ? 72 : 108];
    const at = [];
    const ix = [];
    for (let i = 0; i <= nu; i++) for (let k = 0; k <= nv; k++) at.push(i, (k / nv) * 2 - 1, 0);
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) { const a = i * (nv + 1) + k; ix.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1); }
    const net = new THREE.BufferGeometry();
    net.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3));
    net.setIndex(ix);
    this.land = this.add(new THREE.Mesh(net, this.shader(LAND_VERT, LAND_FRAG, {}, { side: THREE.DoubleSide })), 2, true);
    const rail = new THREE.BufferGeometry();
    const [ra, ri] = [[], []];
    for (const side of [1, -1]) for (let i = 0; i <= nu; i++) for (const y of [0, 1]) ra.push(i, y, side);
    for (let s = 0; s < 2; s++) for (let i = 0; i < nu; i++) { const a = (s * (nu + 1) + i) * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    rail.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ra), 3));
    rail.setIndex(ri);
    this.rail = this.add(new THREE.Mesh(rail, this.shader(RAIL_VERT, RAIL_FRAG, {}, { side: THREE.DoubleSide })), 3);
    // the forest
    const leafy = new THREE.IcosahedronGeometry(1, 1);
    const p = leafy.attributes.position;
    const round = new Map();
    const [pos, idx] = [[], []];
    for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); if (!round.has(key)) { round.set(key, pos.length / 3); pos.push(p.getX(i), p.getY(i), p.getZ(i)); } idx.push(round.get(key)); }
    const wood = new THREE.InstancedBufferGeometry();
    wood.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    wood.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(pos), 3));
    wood.setIndex(idx);
    const [cols, rows] = [(this.cols = small ? 60 : 98), small ? 22 : 32];
    const cells = [];
    for (let i = 0; i < cols; i++) for (let k = 1; k <= rows; k++) cells.push(i, k, i, -k);
    wood.setAttribute('iCell', new THREE.InstancedBufferAttribute(new Float32Array(cells), 2));
    wood.instanceCount = cells.length / 2;
    this.wood = this.add(new THREE.Mesh(wood, this.shader(TREE_VERT, TREE_FRAG)), 4, true);
    // where the road divides, somebody has put up a sign
    const post = new THREE.BoxGeometry(0.006, 0.040, 0.003).translate(0, 0.018, 0);
    const board = new THREE.BoxGeometry(0.104, 0.044, 0.0036).translate(0, 0.058, 0);
    this.sign = new THREE.Group();
    this.group.add(this.sign);
    const paint = this.shader(PLAIN_VERT, SIGN_FRAG);
    this.sign.parts = [post, board].map((g) => { const m = this.add(new THREE.Mesh(g, paint), 4, true); this.sign.add(m); return m; });
    const many = small ? 60 : 130;
    const roll = dice(5);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(many * 3), 3));
    g.setAttribute('aLuck', new THREE.BufferAttribute(Float32Array.from({ length: many * 4 }, roll), 4));
    this.leaves = this.add(new THREE.Points(g, this.shader(LEAF_VERT, LEAF_FRAG, {}, { depthWrite: false })), 7);
    this.glow = [0, 1].map(() => [this.S.halo([1, 0.16, 0.06], 0.10, V(0, 0, 0), this.group, 0), this.S.halo([1, 0.86, 0.55], 0.13, V(0, 0, 0), this.group, 0)]);
  }

  fetch() {
    return (this.ready ??= Promise.all([unpack('charger', 50000), unpack('eclipse', 50000), new THREE.TextureLoader().loadAsync(new URL('./models/eclipse.jpg', import.meta.url).href)]).then(([a, b, sheet]) => {
      sheet.anisotropy = 4;
      const hubs = [[[0.3143, 0.0734, -0.1683, 0.0730], [0.3143, 0.0741, 0.1682, 0.0733], [-0.2448, 0.0737, -0.1826, 0.0731], [-0.2446, 0.0736, 0.1827, 0.0732]], [[0.2855, 0.0737, -0.1693, 0.0724], [0.2854, 0.0736, 0.1693, 0.0723], [-0.2955, 0.0732, -0.1709, 0.0725], [-0.2954, 0.0731, 0.1709, 0.0724]]];
      this.cars = [a, b].map((g, i) => this.add(new THREE.Mesh(g, this.shader(CAR_VERT, CAR_FRAG, { uHubs: { value: hubs[i].map((h) => new THREE.Vector4(...h)) }, uRun: { value: 0 }, uSteer: { value: 0 }, uSheet: { value: sheet }, uLivery: { value: i }, uOn10: { value: 0 }, uBrake10: { value: 0 } }, { side: THREE.DoubleSide })), 5, true));
      return this.warm();
    }).catch((e) => console.warn('Nobody on the road tonight.', e)));
  }

  warm() { return Promise.all([this.S.gl.compileAsync(this.group, this.S.camera, this.S.scene), this.S.gl.compileAsync(this.dark, this.eye)]).catch(() => {}); }

  resize(px) { this.u.uPx.value = px * 2124; }

  step({ dt, on, s, bye, time, away, show, turn, needle }) {
    const { u, S } = this;
    this.group.visible = show > 0.002;
    if (!this.group.visible) return;
    if (on) {
      this.fetch();
      // The player tells the time in little jumps. Nobody drives in little jumps.
      const real = time + bye;
      const off = real - (this.clock ?? -99);
      if (Math.abs(off) > 0.5) this.clock = real;
      else if (real === this.heard) this.clock += off * Math.min(1, dt * 3);
      else this.clock += dt * (1 + clamp(off * 0.8, -0.05, 0.05));
      this.heard = real;
      this.laid = drive.laid(s, bye);
    }
    const T = this.clock ?? 0;
    const laid = (this.laid ?? 0) * (1 - away * away * (3 - 2 * away));
    this.here = show * clamp(laid * 1.6 - 0.4);
    const now = (this.now = drive.drive(T));
    const { drone, cars } = now;
    const set = (k, v) => (u[k].value = v);
    set('uShow10', show); set('uLaid10', laid); set('uClock10', T); set('uSpin10', turn); u.uNeedle10.value.set(...needle);
    set('uU', now.u); set('uYaw', drone.a); set('uZoom', drone.zoom); u.uAt.value.set(drone.x, drone.y);
    set('uFirst', (Math.floor(now.u / 0.046) - Math.floor(this.nu / 2)) * 0.046);
    set('uFirstTree', Math.floor(now.u / 0.066) - Math.floor(this.cols / 2));
    const dusk = drive.dusk(T);
    const lamps = drive.lamps(T);
    set('uDusk', dusk); set('uHaze10', drive.haze(T)); set('uLamps10', lamps);
    set('uLeaves', (S.calm ? 0.4 : 1) * (0.35 + 0.65 * ease(40, 46, T)) * (1 - 0.6 * dusk));
    // The sun hangs over one place on the map. When the drone turns, the shadows turn.
    const high = drive.sun(T);
    const from = drive.facing(drive.FORK) + 2.0 - 0.0016 * (T - 203); // from the left, and a little behind, when it matters
    const [e, n] = [Math.cos(from), Math.sin(from)];
    const [f, r] = [e * Math.cos(drone.a) + n * Math.sin(drone.a), e * Math.sin(drone.a) - n * Math.cos(drone.a)];
    u.uSun.value.set(r * Math.cos(high), Math.sin(high), -f * Math.cos(high)).normalize();
    const mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
    const late = ease(150, 204, T);
    u.uSunCol.value.setRGB(...mix3(mix3([2.10, 1.56, 1.02], [2.30, 1.44, 0.78], late), [2.10, 0.78, 0.36], dusk));
    u.uSky10.value.setRGB(...mix3(mix3([0.36, 0.35, 0.38], [0.33, 0.29, 0.33], late), [0.30, 0.235, 0.40], dusk));
    u.uFar.value.setRGB(...mix3(mix3([0.62, 0.50, 0.34], [0.72, 0.46, 0.24], late), [0.78, 0.36, 0.30], dusk));

    cars.forEach((c, i) => {
      const x = c.x - drone.x;
      const y = c.y - drone.y;
      const [ca, sa] = [Math.cos(drone.a), Math.sin(drone.a)];
      const [rx, rz] = [drone.zoom * (x * sa - y * ca), -drone.zoom * (x * ca + y * sa)];
      const out = Math.hypot(rx, rz);
      u.uCars.value[i].set(c.u, c.lane, i, lamps);
      const m = this.cars?.[i];
      if (!m) return;
      const lift = dome(out);
      const way = c.a - drone.a; // to the left is more
      m.visible = this.here > 0.01 && out < 1.15;
      m.position.set(rx, LEVEL + drone.zoom * c.up * lift + 0.0016, rz);
      const fall = out > 0.001 ? (3.28 * Math.min(out / 0.975, 1) ** 2.2 * drone.zoom * c.up) / out : 0; // how steep the edge of the world is, just here
      const [fx, fz] = [Math.cos(Math.PI / 2 + way), -Math.sin(Math.PI / 2 + way)];                       // which way the nose points
      const down = (rx * fx + rz * fz) * fall;
      const over = (rx * -fz + rz * fx) * fall;
      m.rotation.set(clamp(-c.roll * 0.10, -0.07, 0.07) + Math.atan(over), Math.PI / 2 + way, Math.atan(c.climb * lift - down), 'YZX');
      m.scale.setScalar(CAR * drone.zoom);
      const own = m.material.uniforms;
      own.uRun.value = (c.run / CAR) % (TAU * 40); own.uSteer.value = clamp(c.roll * 0.35, -0.3, 0.3); own.uOn10.value = lamps;
      own.uBrake10.value = 0.8 * ease(80, 82, T) * (1 - ease(85, 87, T)) + 0.8 * ease(178, 180, T) * (1 - ease(183, 185, T));
      const nose = V(0.49, 0.10, 0).applyEuler(m.rotation).multiplyScalar(CAR * drone.zoom).add(m.position);
      const tail = V(-0.50, 0.15, 0).applyEuler(m.rotation).multiplyScalar(CAR * drone.zoom).add(m.position);
      const k = lamps * this.here * lift * S.shared.uDip.value;
      this.glow[i][0].position.copy(tail); this.glow[i][0].material.opacity = 0.75 * k; this.glow[i][0].scale.setScalar(0.13 * drone.zoom + 0.03);
      this.glow[i][1].position.copy(nose); this.glow[i][1].material.opacity = 0.60 * k; this.glow[i][1].scale.setScalar(0.17 * drone.zoom + 0.03);
    });

    // the sign, in the corner between the two roads
    const su = drive.FORK + 2.05;
    const near = Math.abs(now.u - su) * drone.zoom < 1.6;
    this.sign.visible = near && this.here > 0.1;
    if (near) {
      const p = drive.at(su);
      const [x, y] = drive.spot(su, p.left / 2);
      const [dx, dy] = [x - drone.x, y - drone.y];
      const [ca, sa] = [Math.cos(drone.a), Math.sin(drone.a)];
      const [rx, rz] = [drone.zoom * (dx * sa - dy * ca), -drone.zoom * (dx * ca + dy * sa)];
      const edge = dome(Math.hypot(rx, rz));
      this.sign.position.set(rx, LEVEL + drone.zoom * (p.up + 0.02) * edge, rz);
      this.sign.rotation.y = p.a - drone.a;
      this.sign.scale.setScalar(Math.max(0.001, drone.zoom * ease(0, 0.6, edge) * 1.15));
    }
    this.cast();
  }

  // One look from where the sun is.
  cast() {
    const { S, eye, u } = this;
    if (!(this.here > 0.01)) return;
    eye.position.copy(u.uSun.value).multiplyScalar(4).add(V(0, 0.05, 0));
    eye.up.set(0, 1, 0);
    eye.lookAt(0, 0.05, 0);
    eye.updateMatrixWorld();
    u.uSunM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    this.group.updateMatrixWorld(true);
    this.group.traverse((m) => { if (m.twin) { m.twin.visible = m.visible && (m.parent === this.group || m.parent.visible); m.twin.matrixWorld.copy(m.matrixWorld); m.twin.matrix.copy(m.matrixWorld); } });
    const hold = u.uSunMap.value; // it cannot look at the picture while it is being painted
    u.uSunMap.value = null;
    S.gl.setRenderTarget(this.shade);
    S.gl.clear();
    S.gl.render(this.dark, eye);
    S.gl.setRenderTarget(null);
    u.uSunMap.value = hold;
  }
}
