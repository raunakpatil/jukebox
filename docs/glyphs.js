// Everything in the room is made of text. This file holds the letters and the shaders that lay them on surfaces.
import * as THREE from 'three';

const CELL_W = 48;
const CELL_H = 84;
const COLS = 16;
const ROWS = 8;
const CHARS = 'abcdefghijkmnopqrstuvwxyz0123456789{}[]()<>?=+*/%$#@&|;:!~^7253';
const ROOM_WORDS = {
  night_drive: ['slow', 'night', 'drive', 'rain', 'signal', 'late', 'road', 'neon', 'glow', 'home', 'call', 'red'],
  let_it_happen: ['around', 'loop', 'current', 'drift', 'flow', 'slow', 'low', 'hum', 'again', 'round', 'tide', 'wave'],
  liquid_chrome: ['chrome', 'liquid', 'mirror', 'melt', 'disco', 'light', 'very', 'slow', 'around', 'again', 'loop', 'glow'],
  warehouse: ['bass', 'sub', 'system', 'warehouse', 'strobe', 'smoke', 'red', 'loud', 'floor', 'booth', 'wheel', 'again'],
  star_panther: ['stars', 'night', 'gold', 'prowl', 'quiet', 'paw', 'moon', 'lake', 'eyes', 'orbit', 'leap', 'dark'],
  yugas: ['karma', 'lila', 'maya', 'yuga', 'lotus', 'conch', 'arrow', 'river', 'fire', 'child', 'rama', 'dream'],
  long_drive: ['road', 'home', 'friend', 'miles', 'again', 'hills', 'gold', 'turn', 'far', 'dust', 'west', 'slow'],
  the_nights: ['live', 'wild', 'jump', 'fire', 'sky', 'wave', 'story', 'summit', 'dawn', 'father', 'young', 'fly'],
  night_crossing: ['ocean', 'night', 'letter', 'star', 'far', 'harbour', 'lantern', 'deep', 'north', 'wave', 'heart', 'still'],
  grand_prix: ['pole', 'apex', 'grid', 'pit', 'slicks', 'flag', 'lap', 'box', 'push', 'podium', 'turn', 'fast'],
  home: ['home', 'listen', 'vinyl', 'needle', 'groove', 'coffee', 'plant', 'wood', 'sunday', 'warm', 'quiet', 'record'],
};
export const WORD_ROWS = 24;
const WORD_MAX = 11;

export function makeAtlas(anisotropy) {
  const c = document.createElement('canvas');
  c.width = CELL_W * COLS;
  c.height = CELL_H * ROWS;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = '700 66px "DejaVu Sans Mono", Menlo, Consolas, monospace';
  for (let code = 33; code < 127; code++) {
    const x = (code % COLS) * CELL_W;
    const y = Math.floor(code / COLS) * CELL_H;
    g.save();
    g.beginPath();
    g.rect(x, y, CELL_W, CELL_H);
    g.clip();
    g.fillText(String.fromCharCode(code), x + CELL_W / 2, y + CELL_H * 0.75);
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.flipY = false;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = anisotropy;
  return t;
}

// One word per row, its length in column 15. The last row is the loose characters.
export function makeWords() {
  const data = new Uint8Array(64 * 32);
  for (let i = 0; i < 64; i++) data[31 * 64 + i] = CHARS.charCodeAt(i % CHARS.length);
  const t = new THREE.DataTexture(data, 64, 32, THREE.RedFormat, THREE.UnsignedByteType);
  t.unpackAlignment = 1;
  setWords(t, [], 'home');
  return t;
}

// The playing song's title and artist join the words on the walls.
// from, to: which rows to change now. Do a few at a time, and nobody sees it happen.
export function setWords(texture, extra, room, from = 0, to = WORD_ROWS) {
  const own = extra
    .join(' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^\x20-\x7e]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && w.length <= WORD_MAX && w !== 'the' && w !== 'and');
  const words = [...own, ...ROOM_WORDS[room]].slice(0, WORD_ROWS);
  const data = texture.image.data;
  for (let n = from; n < to; n++) {
    const r = (n * 7) % WORD_ROWS;
    const w = words[r % words.length];
    for (let i = 0; i < 15; i++) data[r * 64 + i] = i < w.length ? w.charCodeAt(i) : 0;
    data[r * 64 + 15] = w.length;
  }
  texture.needsUpdate = true;
}

export const TEXT = /* glsl */ `
precision highp float;
uniform sampler2D uAtlas, uWords;
uniform float uTime, uRoom, uBeat, uKick, uDip, uFidget, uHome;
uniform vec3 uMoon, uDim, uDay, uDay2, uLampLight, uAmpLight, uNeon, uKey;
uniform float uLampReach, uFlash;
uniform vec3 uWash, uWash2;
uniform vec4 uTouch, uFinger, uPing;   // a finger: on the picture, in the room, and the last time it tapped
uniform highp sampler2D uShade;
uniform mat4 uShadeM;

float sq(float x) { return x * x; }
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float glyph(float code, vec2 g, vec2 dx, vec2 dy) {
  vec2 s = vec2(1. / ${COLS}., 1. / ${ROWS}.);
  vec2 at = vec2(mod(code, ${COLS}.), floor(code / ${COLS}.));
  return textureGrad(uAtlas, (at + vec2(g.x, 1. - g.y)) * s, dx * s, dy * s).r;
}
// How awake are the letters here? They stir where the finger is, and a tap goes out in a ring.
float wake() {
  vec2 d = gl_FragCoord.xy - uTouch.xy; float wide = max(uTouch.z, 1.), m = dot(d, d) / (wide * wide), ring = sqrt(m) - uPing.z * 9.;
  return uTouch.w * exp(-m) + uPing.w * exp(-ring * ring * 2.5);
}
float loose(float r) { return floor(texelFetch(uWords, ivec2(int(r * 63.99), 31), 0).r * 255. + .5); }

// p is measured in characters. Gives (ink, is this a word).
vec2 text(vec2 p, vec2 dx, vec2 dy, float seed, float wordy) {
  vec2 c = floor(p), f = p - c;
  float shift = c.x + floor(hash(vec2(c.y, seed + 3.)) * 12.);
  float slot = floor(shift / 12.), at = shift - slot * 12.;
  float h = hash(vec2(slot * 1.7 + seed, c.y + 7.5)), up = uTouch.w + uPing.w > .003 ? wake() : 0.;
  if (h < wordy) {
    int row = int(h / wordy * ${WORD_ROWS - 0.01});
    float len = floor(texelFetch(uWords, ivec2(15, row), 0).r * 255. + .5);
    float i = at - floor(hash(vec2(slot + 9., c.y + seed)) * (12. - len));
    if (i >= 0. && i < len) {
      float code = floor(texelFetch(uWords, ivec2(int(i), row), 0).r * 255. + .5);
      return vec2(glyph(code, f, dx, dy) * (1. + 1.5 * up), 1.);
    }
  }
  float tick = floor(uTime * .55 * uFidget + hash(c + seed) * 9.);
  if (up > .02) tick += floor(uTime * 11. + hash(c + 5.) * 7.) * step(hash(c * 1.7 + seed), up);
  float r = hash(c * 1.13 + seed * 17.3 + tick * 3.1);
  float bright = .22 + .6 * hash(c * 1.31 + seed + 40.) + 1.0 * up;
  return vec2(glyph(loose(r), f, dx, dy) * bright * step(.08, hash(c + seed * 5.)), 0.);
}

// Is anything between here and the light? 1 is clear, 0 is shadow, soft at the edges.
float shade(vec3 P, vec3 N) {
  vec3 s = (uShadeM * vec4(P + N * .014, 1.)).xyz;
  if (min(min(s.x, s.y), s.z) < 0. || max(max(s.x, s.y), s.z) > 1.) return 1.;
  float a = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), clear = 0.;
  for (int i = 0; i < 9; i++) {
    float r = sqrt((float(i) + .5) / 9.) * .0075;
    clear += step(s.z - .0016, textureLod(uShade, s.xy + r * vec2(cos(a), sin(a)), 0.).r);
    a += 2.3999632;
  }
  return clear / 9.;
}

// Dusk, a lamp, and the glow of the valves. Each record brings its own colours.
vec3 light(vec3 P, vec3 N) {
  float key = max(dot(N, uKey), 0.);
  float clear = key > .02 ? shade(P, N) : 0.;
  vec3 day = mix(uDay, uDay2, smoothstep(-.75, .85, P.x));
  vec3 c = mix(uDim, day, uRoom) * (.40 + .10 * N.y + .30 * max(N.z, 0.) + 1.02 * key * clear);
  vec3 m = uMoon - P;
  float md = dot(m, m);
  float facing = .25 + .75 * max(dot(N, m) / sqrt(md), 0.);
  c += uLampLight / (1. + uLampReach * md) * facing * mix(.75, 1., uRoom) * mix(.42, 1.12, clear);
  vec3 a = vec3(-.35, .28, -1.12) - P;
  float ad = dot(a, a);
  c += uAmpLight * (.4 + .6 * max(dot(N, a) / sqrt(ad), 0.)) / (1. + 7. * ad) * (.55 + .45 * uBeat) * mix(.45, 1., uRoom);
  c += (uFlash * vec3(.95, .92, .88) + mix(uWash, uWash2, smoothstep(-.75, .75, P.x)) * 2.2) * (.35 + .65 * max(N.y, .6 * N.z)) / (1. + .35 * dot(P, P));
  if (uFinger.w > .003) { vec3 f = uFinger.xyz - P; float fd = dot(f, f); c += (uNeon * .8 + uLampLight * 1.1) * uFinger.w * (.35 + .65 * max(dot(N, f / sqrt(fd)), 0.)) / (1. + 13. * fd); }
  return c * mix(1., .34, smoothstep(2.5, 6., length(P.xz * vec2(1., .5))));
}

// Where a polished surface throws the lamp and the meters back at you.
vec3 gleam(vec3 P, vec3 N) {
  vec3 r = reflect(normalize(P - cameraPosition), N);
  vec3 c = uLampLight * pow(max(dot(r, normalize(uMoon - P)), 0.), 26.) * 1.5;
  c += uNeon * pow(max(dot(r, normalize(vec3(-.17, .05, -1.3) - P)), 0.), 30.) * .34 * (.7 + .5 * uBeat);
  return c * mix(.6, 1., uRoom);
}
`;

// Text on any solid thing: projected along whichever way the surface faces.
export const SKIN = /* glsl */ `
vec2 skin(vec3 P, vec3 N, vec2 cell, float seed, float wordy) {
  vec3 n = abs(N), X = dFdx(P), Y = dFdy(P);
  vec2 q, qx, qy;
  float face = 0.;
  if (n.y > n.x && n.y > n.z) { q = vec2(P.x, -P.z); qx = vec2(X.x, -X.z); qy = vec2(Y.x, -Y.z); face = 1.; }
  else if (n.z > n.x) { q = P.xy; qx = X.xy; qy = Y.xy; }
  else { q = vec2(-P.z * sign(N.x), P.y); qx = vec2(X.z, X.y); qy = vec2(Y.z, Y.y); face = 2.; }
  return text(q / cell + 100., qx / cell, qy / cell, seed + face * 11., wordy);
}`;

// Plain room surfaces: text is projected along whichever way the surface faces.
export const ROOM_VERT = /* glsl */ `
varying vec3 vP, vN, vW, vWN;
varying float vTint;
#ifdef TINTED
attribute float aTint;
#endif
#ifdef EQ
attribute vec3 aMid;
uniform vec3 uShelf;
#endif
#ifdef LEAF
uniform vec4 uFinger;
uniform float uRustle, uTime;
#endif
void main() {
  vP = position; vN = normal;
  vec4 w = modelMatrix * vec4(position, 1.);
  #ifdef EQ
  { float d = (aMid.x - uShelf.x) / .075; w.z += .13 * uShelf.y * exp(-d * d); }   // they lean out where you run a finger along them
  #endif
  #ifdef LEAF
  { vec3 d = w.xyz - uFinger.xyz; float m = uFinger.w * exp(-dot(d, d) * 11.), up = clamp(w.y - .05, 0., 1.);   // leaves get out of the way
    w.xyz += normalize(d + vec3(.001)) * m * .13 + uRustle * up * vec3(.035 * sin(w.y * 11. + uTime * 13. + w.x * 7.), .012 * sin(uTime * 17. + w.x * 19.), .03 * cos(w.x * 9. + uTime * 11.)); }
  #endif
  vW = w.xyz; vWN = normalize(mat3(modelMatrix) * normal);
  vTint = 1.;
  #ifdef TINTED
  vTint = aTint;
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const ROOM_FRAG = /* glsl */ `
${TEXT}
uniform vec3 uTint, uGlow;
uniform vec2 uCell;
uniform float uSeed, uWordy, uSideways, uBase, uRainbow, uGloss, uWarm;
#ifdef DESK
uniform vec4 uFoot[10];
#endif
#ifdef EQ
uniform float uBars[48], uEq;
#endif
varying vec3 vP, vN, vW, vWN;
varying float vTint;
void main() {
  vec3 n = abs(vN), X = dFdx(vP), Y = dFdy(vP);
  vec2 q, qx, qy;
  float face = 0.;
  if (n.y > n.x && n.y > n.z) { q = vec2(vP.x, -vP.z); qx = vec2(X.x, -X.z); qy = vec2(Y.x, -Y.z); face = 1.; }
  else if (n.z > n.x) { q = vP.xy; qx = X.xy; qy = Y.xy; }
  else { q = vec2(-vP.z * sign(vN.x), vP.y); qx = vec2(X.z, X.y); qy = vec2(Y.z, Y.y); face = 2.; }
  if (uSideways > .5) { q = vec2(-q.y, q.x); qx = vec2(-qx.y, qx.x); qy = vec2(-qy.y, qy.x); }
  vec2 t = text(q / uCell + 100., qx / uCell, qy / uCell, uSeed + face * 11. + floor(vTint * 53.), uWordy);
  float ink = uBase + (1.5 + .75 * t.y) * t.x;
  float pickOne = fract(vTint * 37.7);
  vec3 hue = pickOne < .24 ? vec3(1.9, .62, 1.05) : pickOne < .44 ? vec3(1.05, .72, 1.75) : pickOne < .60 ? vec3(2.25, 1.05, .42) : pickOne < .74 ? vec3(2.1, .55, .55) : pickOne < .87 ? vec3(.62, .78, 1.45) : vec3(1.7, 1.55, 1.25);
  // and in real cardboard: brick, navy, mustard, cream, bottle green, black, tan
  vec3 card = pickOne < .16 ? vec3(1.65, .56, .42) : pickOne < .31 ? vec3(.44, .62, 1.0) : pickOne < .44 ? vec3(1.70, 1.14, .40) : pickOne < .60 ? vec3(1.75, 1.60, 1.32) : pickOne < .73 ? vec3(.46, .86, .54) : pickOne < .88 ? vec3(.50, .49, .48) : vec3(1.30, .88, .56);
  hue = mix(hue, card, uHome);
  vec3 col = light(vW, normalize(vWN)) * uTint * mix(vec3(1.), hue, uRainbow) * (.35 + .65 * vTint) * ink;
  #ifdef EQ
  if (uEq > .01 && vWN.z > .5) {
    // the records play along: a column of lit blocks for every few spines
    float at = (vW.x + .66) / .1, c = floor(at), y = (vW.y - .632) / .0605, row = floor(y), f = fract(y);
    float on = step(row + .5, uBars[int(clamp(c, 0., 47.))]) * step(0., y) * uEq;
    vec3 hue = clamp(abs(mod(fract(c * .047 - uTime * .035) * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.);
    vec3 block = mix(vec3(.55), hue, .80) * (.46 + .92 * t.x + .2 * t.x * t.y) * (.72 + .28 * min(vTint, 1.2)) * (.86 + .22 * uBeat);
    col = mix(col, block, on * smoothstep(.02, .09, f) * smoothstep(1., .90, f));
  }
  #endif
  if (uGloss > 0.) col += gleam(vW, normalize(vWN)) * uGloss * (.35 + .9 * t.x);
  #ifdef DESK
  {
    // boards, their grain, and the dark that gathers under things
    float board = vW.z / .47 + 40.35, row = floor(board), across = fract(board);
    float along_ = (vW.x + 7. * hash(vec2(row, 3.))) / 2.9, plank = floor(along_);
    float w = fwidth(board) + .012, w2 = fwidth(along_) + .002;
    float seam = 1. - smoothstep(0., w, min(across, 1. - across)) * smoothstep(0., w2, min(fract(along_), 1. - fract(along_)));
    float grain = sin(vW.z * 120. + 4. * sin(vW.x * 1.7 + row * 2.) + 2. * sin(vW.x * 5.3 + plank));
    col *= (.84 + .30 * hash(vec2(row, plank))) * (1. + .07 * grain) * (1. - .62 * seam);
    float near = 1.;
    for (int i = 0; i < 10; i++) {
      vec2 d = max(abs(vW.xz - uFoot[i].xy) - uFoot[i].zw, 0.);
      near *= 1. - .50 * exp(-length(d) * 13.);
    }
    col *= near * (1. - .5 * exp(-(vW.z + 2.25) * 3.5));
  }
  #endif
  #ifdef WALL
  {
    // tall panels, darker into the corners
    float panel = vW.x / .64 + 20.2, edge = min(fract(panel), 1. - fract(panel)) * .64;
    float w = fwidth(vW.x) + .006;
    col *= .90 + .20 * hash(vec2(floor(panel), 5.));
    col *= 1. - .55 * (1. - smoothstep(.004, .004 + w, edge));
    col += col * .5 * smoothstep(.004 + w, .010 + w, edge) * (1. - smoothstep(.012 + w, .020 + w, edge));
    col *= 1. - .45 * exp(-(vW.y + .25) * 3.);
    col *= 1. - .35 * exp(-abs(vW.y - .52) * 9.) * step(-.7, vW.x);
  }
  #endif
  col += uGlow * (.42 + .95 * t.x + .22 * uBeat) * (1. + uWarm);
  gl_FragColor = vec4(col * uDip, 1.);
}`;

// The record, and the ground the city stands on when the record has melted.
export const FLOOR_VERT = /* glsl */ `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const FLOOR_FRAG = /* glsl */ `
${TEXT}
#define TAU 6.2831853
uniform float uTurn, uVinylTurn, uMelt, uHouse, uBrake;
uniform vec2 uNeedle, uRes, uGroove; // uGroove: rim, yard
uniform vec4 uCar;                   // x, y, heading
uniform float uCarOn;
uniform sampler2D uStreet, uMirror;
varying vec3 vW;

vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

// Text laid along the grooves.
vec2 ringText(vec2 p, vec2 dx, vec2 dy, float rowH, float charW, float seed, float wordy) {
  float r = length(p), row = floor(r / rowH), mid = (row + .5) * rowH;
  float n = max(3., floor(TAU * mid / charW));
  float a = atan(p.y, p.x) / TAU;
  a = fract(a);
  vec2 tang = vec2(-p.y, p.x) / max(r * r, 1e-4) / TAU * n;
  vec2 rad = p / max(r, 1e-3) / rowH;
  vec2 c = vec2(a * n, r / rowH);
  // The near half of the record reads the right way up.
  return text(vec2(c.x, row + 1. - fract(c.y)), vec2(dot(tang, dx), dot(rad, dx)), vec2(dot(tang, dy), dot(rad, dy)), seed, wordy);
}

void main() {
  vec2 w = vec2(vW.x, -vW.z), wx = dFdx(w), wy = dFdy(w);
  float r = length(w);

  // ---- the hole
  vec2 fromNeedle = w - uNeedle;
  float na = atan(fromNeedle.y, fromNeedle.x);
  float ragged = .030 * sin(na * 3. + 1.) + .020 * sin(na * 7. + 2.6) + .011 * sin(na * 17.) + .006 * sin(na * 41. + uTime);
  float hole = uMelt - length(fromNeedle) + ragged * smoothstep(.0, .7, uMelt);
  float open = smoothstep(0., .008, hole) * step(.004, uMelt);


  vec3 vinyl = vec3(0.), ground = vec3(0.);
  float grit = 0.;
  if (open < .999) {
  // ---- vinyl
  vec2 v = rot(w, -uVinylTurn), vx = rot(wx, -uVinylTurn), vy = rot(wy, -uVinylTurn);
  vec2 t = ringText(v, vx, vy, .0435, .0245, 1., .34);
  float around = atan(w.y, w.x);
  float sheen = pow(abs(cos(around + .72)), 10.) + .45 * pow(abs(cos(around - 1.12)), 16.);
  float groove = 1. - .75 * smoothstep(.72, 1., abs(fract(r / .0435) - .5) * 2.);
  vinyl = mix(vec3(.052, .062, .118), vec3(.046, .045, .045), uHome) * groove * (1. + 1.7 * sheen);
  vinyl += t.x * mix(vec3(.30, .34, .50), vec3(.33, .32, .305), uHome) * (.36 + 1.05 * sheen + .55 * t.y) * mix(1., .85, uRoom);
  vinyl += light(vW, vec3(0., 1., 0.)) * .10;
  float label = smoothstep(.232, .226, r);
  float blade = sin(3. * atan(v.y, v.x) + 4.6 * smoothstep(0., .23, r) + .4);
  float bw = .02 + 3. * length(wx) / max(r, .01);
  vec3 paper = mix(vec3(.105, .050, .200), vec3(.88, .20, .56), smoothstep(-bw, bw, blade - .05 + .3 * smoothstep(.10, .0, r)));
  vec2 lt = ringText(v, vx, vy, .038, .024, 4., .45);
  // an ordinary label: red, with a cream ring
  paper = mix(paper, mix(vec3(.60, .125, .070), vec3(.84, .75, .58), smoothstep(.146, .150, r) * smoothstep(.176, .172, r)), uHome);
  paper *= .62 + .95 * lt.x;
  vinyl = mix(vinyl, paper, label);
  vinyl = mix(vinyl, vec3(.80, .80, .84), smoothstep(.022, .017, r));

  }
  if (open > .001) {
  // ---- the ground
  vec2 p = rot(w, -uTurn), px = rot(wx, -uTurn), py = rot(wy, -uTurn);
  vec2 g = ringText(p, px, py, .030, .0185, 2., .30);
  float ink = .30 + 1.65 * g.x + .4 * g.x * g.y;
  float pa = atan(p.y, p.x);
  float d = 9., k = 0.;
  for (int i = 0; i < 3; i++) {
    // Which lap of the spiral is this point on?
    float ki = 1. - (fract((pa + TAU * .25) / TAU) + float(i)) / ${'1.5'};
    if (ki < -.004 || ki > 1.004) continue;
    float di = abs(r - mix(uGroove.x, uGroove.y, ki));
    if (di < d) { d = di; k = clamp(ki, 0., 1.); }
  }
  // The avenue home-to-rim, across the left half of town.
  float u = fract(-(pa + TAU * .25) / TAU) * 2.;
  float out_ = 9., lead = 0.;
  if (u < 1.) {
    float bend = (uGroove.y - uGroove.x) / 3.;
    float ra = uGroove.y + (uGroove.x - uGroove.y) * u * u * (3. - 2. * u) + bend * (u * (1. - u) * (1. - u) - u * u * (1. - u));
    float slope = (6. * (uGroove.x - uGroove.y) * u * (1. - u) + bend * (1. - 4. * u + 3. * u * u - 2. * u + 3. * u * u)) / (TAU * .5);
    out_ = abs(r - ra) / sqrt(1. + sq(slope / max(ra, .1)));
    lead = texture2D(uStreet, vec2(u, .5)).g;
  }
  float street = texture2D(uStreet, vec2(k, .5)).r;
  float joined = texture2D(uStreet, vec2(.99, .5)).g;
  float ends = mix(smoothstep(.0, .035, k), 1., joined);
  float lane = exp(-sq(sq(d / .062))) * ends, lane2 = exp(-sq(sq(out_ / .062)));
  float pools = .62 + .38 * cos(k * TAU * 34.);
  ground = vec3(.012, .014, .034) + vec3(.030, .032, .062) * g.x;
  ground += vec3(.016, .017, .034) * max(lane, lane2) * ink;
  float lamps = max(street * (1.02 * lane * pools + .30 * exp(-d * 11.) * ends), lead * (1.02 * lane2 * (.62 + .38 * cos(u * TAU * 9.)) + .26 * exp(-out_ * 12.)));
  ground += vec3(.86, .475, .145) * lamps * ink * (.72 + .75 * uKick + .5 * exp(-dot(p - uCar.xy, p - uCar.xy) * 24.) * uCarOn);
  // centre lines, broken where the two roads cross
  float cross_ = smoothstep(.05, .08, max(d, out_));
  ground += vec3(.60, .55, .42) * .6 * cross_ * max(street * smoothstep(.0045, .002, d) * step(.45, fract(k * 95.)), lead * smoothstep(.0045, .002, out_) * step(.45, fract(u * 34.)));
  // a warm front yard
  ground += vec3(.95, .55, .20) * uHouse * exp(-r * r * 24.) * ink * .95;
  // headlights, tail lights
  vec2 cp = rot(p - uCar.xy, -uCar.z);
  float ahead = cp.x - .07;
  float beam = smoothstep(0., .035, ahead) * exp(-max(ahead, 0.) * 5.4) * exp(-sq(cp.y / (.032 + .30 * max(ahead, 0.))));
  ground += vec3(1., .94, .78) * beam * uCarOn * ink * (.75 + 2.1 * uKick);
  float behind = length((cp + vec2(.115, 0.)) * vec2(.8, 1.));
  ground += vec3(1., .13, .06) * exp(-behind * behind * 230.) * uCarOn * (.35 + .75 * uBrake) * ink * .8;
  // wet: the city hangs upside down in it
  vec2 s = gl_FragCoord.xy / uRes;
  vec3 wet = vec3(0.);
  float jig = (hash(gl_FragCoord.xy) - .5) * .006;
  for (int i = 0; i < 5; i++) wet += texture2D(uMirror, s + vec2(jig * .4, (float(i) - 2.) * .009 + jig * 1.6)).rgb;
  ground += wet * .62 * (.20 + 1.6 * g.x);
  ground += light(vW, vec3(0., 1., 0.)) * .055 * ink;

  grit = g.x;
  }

  vec3 col = mix(vinyl, ground, open);
  // the burning edge
  float edge = exp(-sq(hole / .012)) * smoothstep(.0, .06, uMelt) * smoothstep(1.005, .99, r);
  col += vec3(.62, .32, .92) * edge * (.65 + .7 * grit);
  gl_FragColor = vec4(col * uDip, 1.);
}`;

export const CITY_VERT = /* glsl */ `
uniform float uTurn, uFlip;
uniform vec4 uFinger;
varying float vNear;
attribute vec2 iPos;
attribute vec4 iShape;  // width, depth, rotation, luck
attribute vec3 iLife;   // height, lit, kind of light
varying vec3 vW, vWN, vLife;
varying vec2 vUv2, vFace;
varying float vRoof, vLuck, vBar;
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
void main() {
  vec2 home = rot(iPos, uTurn) - vec2(uFinger.x, -uFinger.z);
  vNear = uFinger.w * exp(-dot(home, home) * 34.);
  float H = iLife.x * (1. + .42 * vNear);
  vec3 b = position * vec3(iShape.x, H, iShape.y);
  vec2 q = rot(rot(vec2(b.x, -b.z), iShape.z) + iPos, uTurn);
  vec2 nq = rot(rot(vec2(normal.x, -normal.z), iShape.z), uTurn);
  vW = vec3(q.x, b.y * uFlip, -q.y);
  vWN = vec3(nq.x, normal.y, -nq.y);
  vRoof = step(.5, normal.y);
  vBar = fract(atan(iPos.y, iPos.x) / 6.2831853 + .5) * 64.;   // which bars this building has
  vLuck = iShape.w;
  vLife = iLife;
  if (vRoof > .5) { vFace = iShape.xy; vUv2 = b.xz; }
  else if (abs(normal.x) > .5) { vFace = vec2(iShape.y, H); vUv2 = vec2(b.z * sign(normal.x) + iShape.y * .5, H - b.y); }
  else { vFace = vec2(iShape.x, H); vUv2 = vec2(b.x * sign(normal.z) + iShape.x * .5, H - b.y); }
  gl_Position = H < .002 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(vW, 1.);
}`;

export const CITY_FRAG = /* glsl */ `
${TEXT}
uniform float uFlip;
varying float vNear;
varying vec3 vW, vWN, vLife;
varying vec2 vUv2, vFace;
varying float vRoof, vLuck, vBar;
uniform sampler2D uEq9;
void main() {
  if (uFlip < 0.) {
    // Only the part of the reflection that falls on the record.
    vec3 hit = cameraPosition + (vW - cameraPosition) * cameraPosition.y / (cameraPosition.y - vW.y);
    if (length(hit.xz) > .985) discard;
  }
  float lit = vLife.y, kind = vLife.z, H = vLife.x;
  vec3 night = light(vW, normalize(vWN)) * .36 + vec3(.018, .026, .062);
  vec3 cyan = vec3(.20, .84, .90), pink = vec3(.96, .34, .76);
  vec3 col;
  float tall = smoothstep(.12, .22, H);
  if (vRoof > .5) {
    vec2 q = vUv2 / vec2(.0125, .022);
    vec2 t = text(q + 50., dFdx(q), dFdy(q), vLuck * 90., .1);
    col = night * (.55 + 1.4 * t.x);
    vec2 e = vFace * .5 - abs(vUv2);
    float edge = smoothstep(.0035, .0012, min(e.x, e.y));
    col += vec3(.50, .47, .58) * edge * (.10 + .55 * lit) * (.4 + .6 * hash(floor(vUv2 * 90.) + vLuck));
    float beacon = tall * step(.42, fract(vLuck * 7.31));
    col += vec3(1., .13, .10) * beacon * lit * exp(-dot(vUv2, vUv2) * 900.) * (.55 + .9 * uKick);
  } else {
    float cols = max(2., floor(vFace.x / .0175 + .3));
    vec2 q = vec2(vUv2.x / vFace.x * cols, vUv2.y / .0225);
    vec2 c = floor(q), f = q - c;
    vec2 qx = dFdx(vUv2) * vec2(cols / vFace.x, 1. / .0225), qy = dFdy(vUv2) * vec2(cols / vFace.x, 1. / .0225);
    vec2 id = c + vec2(vFace.x * 91., vLuck * 431.);
    // Every column of windows is one bar of the song: lit from the street up to wherever the music is.
    float rows = max(1., floor(vFace.y / .0225 + .2)), storey = rows - 1. - c.y;
    float side = step(.5, abs(dot(vWN, vec3(.37, 0., .93)))) * 5.;                      // two walls, two different sets of bars
    vec4 eq = texture2D(uEq9, vec2((mod(floor(vBar) + c.x * 3. + side + floor(vLuck * 9.), 64.) + .5) / 64., .5));
    float high = min(1.05, eq.r * mix(.75, 1., smoothstep(1., 6., rows)) + .35 * vNear);
    float shift = floor(uTime * .16 * uFidget + 9. * hash(id + 5.));
    float up = smoothstep(-.05, .30, high * (rows + .4) - storey - .35) * step(0., storey);
    float cap = step(abs(storey - floor(eq.g * (rows + .4) - .35)), .1) * (1. - up);    // the block that is left hanging where it has just been
    float pane = smoothstep(.06, .15, f.x) * smoothstep(.94, .85, f.x) * smoothstep(.08, .18, f.y) * smoothstep(.95, .84, f.y);
    float who = hash(id + 77.);
    vec3 lamp = mix(vec3(1., .90, .68), vec3(1., .77, .45), step(.74, who));
    if (kind > .33 && kind < .66 && who < .5) lamp = cyan;
    if (kind >= .66 && who < .45) lamp = pink;
    if (who > .955) lamp = vec3(.92, .94, 1.);
    float ink = glyph(loose(hash(id + 21. + shift)), vec2(f.x, 1. - f.y), qx, qy);
    col = night * (.6 + 1.1 * ink);
    // Every window jumps on the kick, some harder than others.
    float jump = .92 + uKick * (.20 + .45 * hash(id + 31.)) + .7 * vNear;
    vec3 glass = lamp * (.90 - .50 * ink) * (.72 + .28 * hash(id + 3.)) * jump;
    col += lamp * pane * lit * .022;                                                    // the rest of them are dark, but they are there
    col = mix(col, glass, max(up, cap * .55) * pane * lit);
    // A sign running down the front of the tall ones.
    float strip = step(.36, kind) * tall * step(abs(c.x - floor(cols * .5)), .1) * step(1., c.y) * step(fract(vLuck * 13.7), .74);
    vec3 neon = (kind < .66 ? cyan : pink) * (.62 + .62 * ink) * (.68 + .85 * uKick * lit);
    col = mix(col, neon, strip * mix(.10, 1., max(up, cap)) * smoothstep(.02, .1, f.x) * smoothstep(.98, .9, f.x) * mix(.22 * smoothstep(.05, .2, H), 1., lit));
    float up0 = H - vUv2.y;
    col += vec3(.95, .50, .17) * lit * exp(-up0 * 26.) * (.32 + .4 * uKick) * (.5 + .8 * ink);
    float rim = smoothstep(.004, .0015, vUv2.y) + .6 * smoothstep(.0028, .001, min(vUv2.x, vFace.x - vUv2.x));
    col += vec3(.60, .57, .66) * min(rim, 1.) * (.06 + .5 * lit) * hash(floor(vUv2 * 110.) + vLuck);
  }
  if (uFlip < 0.) col *= .75 * exp(vW.y * 3.4);
  gl_FragColor = vec4(col * uDip, 1.);
}`;
