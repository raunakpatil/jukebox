// The chrome: a mirror pool where the record was, and whatever is standing in it.
// The metal is ray-marched at half size, then laid into the scene with letters over it.
import * as THREE from 'three';
import { TEXT } from './glyphs.js';
import * as chrome from './liquid_chrome.js';
import { Helmets } from './helmets.js';

const TAU = Math.PI * 2;
const POOL = 0.0085;
const BOX = [0.68, 1.62, 0.68];
// Only the two shapes this moment needs. All of them at once would keep the graphics card busy for half a minute.
const shape = (f) => { const i = chrome.METAL.indexOf(`float ${f}(`); return chrome.METAL.slice(i, chrome.METAL.indexOf('\n}', i) + 2); };
const world = (from, to) => WORLD.replace('//SHAPES', `${[...new Set([from, to])].map(shape).join('\n')}\n#define TO ${to}\n#define FROM ${from}${from === to ? '\n#define ONE' : ''}`);

const WORLD = /* glsl */ `
precision highp float;
uniform vec3 uTint3, uSky3[6];
uniform float uClock, uUp, uBeat3, uMix, uFit, uDisco;
uniform vec2 uLean;       // it is drawn to you
uniform vec2 uHead;       // how high the helmet is, and how much of it is still liquid
${chrome.METAL.slice(0, chrome.METAL.indexOf('float column'))}
//SHAPES
float map(vec3 p) {
  vec3 q = vec3(p.x, p.y / uFit + (1. - uUp) * 1.75, p.z);
  q.xz /= uFit;
  q.xz -= uLean * clamp(q.y, 0., 1.4);
  float d = TO(q, uClock, uBeat3);
#ifndef ONE
  if (uMix < .999) d = mix(FROM(q, uClock, uBeat3), d, uMix);
#endif
  d *= uFit;
  return melt(d, p.y, .15); // it drags a skirt of the pool up with it
}
vec3 slope(vec3 p) {
  vec2 e = vec2(.0035, -.0035);
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}
float soft(vec2 p) { // slow clouds
  return .5 + .25 * sin(p.x * 1.9 + 1.3 * sin(p.y * 1.4 + uClock * .23)) + .25 * sin(p.y * 2.3 - 1.1 * sin(p.x * 1.7 - uClock * .19) + 1.);
}
// what chrome sees when it looks in this direction
vec3 around(vec3 m) {
  float up = m.y;
  float cloud = smoothstep(.30, .72, soft(m.xz * 2.1 + vec2(uClock * .10, 0.)));
  vec3 sky = mix(uSky3[0], uSky3[1], cloud);
  sky = mix(sky, uSky3[2], .55 * smoothstep(.2, .9, -m.x) * (1. - cloud * .6));
  sky = mix(sky, uSky3[3], .55 * smoothstep(.2, .9, m.x) * (1. - cloud * .6));
  vec3 dusk = mix(uSky3[5] * .24, uSky3[5], smoothstep(-.52, -.04, up));
  vec3 pool = mix(uSky3[0] * .7 + .02, vec3(.68, .72, .82) * uTint3, smoothstep(.35, .7, soft(m.xz * 3.)));
  vec3 c = mix(pool, dusk, smoothstep(-.72, -.55, up));
  c = mix(c, sky, smoothstep(-.02, .10, up));
  return c + uSky3[4] * exp(-sq3((up - .035) / .040)) * .75;
}
vec3 metal(vec3 p, vec3 dir) {
  vec3 n = slope(p); float grout = 1., spark = 0.;
  if (uDisco > .01) {   // little square mirrors
    vec3 q = normalize(vec3(p.x, p.y - .94 * uFit, p.z)); float a = atan(q.z, q.x) + uClock * .55, l = asin(clamp(q.y, -1., 1.)), row = floor(l * 7.) + .5, w = max(3., floor(44. * cos(row / 7.)));
    float col = floor(a / TAU3 * w) + .5, b = col / w * TAU3 - uClock * .55; vec2 e = abs(vec2(fract(a / TAU3 * w), fract(l * 7.)) - .5);
    float lk = fract(sin(row * 12.9898 + mod(col, w) * 78.233) * 43758.5453);
    vec3 flat_ = normalize(vec3(cos(row / 7.) * cos(b), sin(row / 7.), cos(row / 7.) * sin(b)) + .10 * (vec3(lk, fract(lk * 7.), fract(lk * 13.)) - .5));
    n = normalize(mix(n, flat_, uDisco)); grout = mix(1., .16 + .84 * smoothstep(.49, .42, max(e.x, e.y)), uDisco);
    spark = uDisco * pow(max(dot(reflect(dir, flat_), normalize(vec3(.35, .75, .55))), 0.), 40.);
  }
  vec3 m = reflect(dir, n);
  float rim = 1. - max(dot(n, -dir), 0.);
  vec3 c = around(m) * grout + spark * vec3(2.2);
  // oil on the surface
  c += .20 * cos(TAU3 * (rim * 1.9 + .15 * p.y + vec3(0., .33, .67))) * smoothstep(.35, .85, rim);
  c = mix(c, uSky3[5] * .6, smoothstep(.80, .97, rim) * .75);
  c += uSky3[2] * .07 + uSky3[3] * .05 * max(n.x, 0.);
  c *= .82 + .18 * smoothstep(0., .25, p.y);
  return max(c, 0.);
}
// enter and leave the box the metal lives in
vec2 box(vec3 o, vec3 d) {
  vec3 lo = (vec3(-${BOX[0]}, 0., -${BOX[2]}) - o) / d, hi = (vec3(${BOX.join(', ')}) - o) / d;
  vec3 a = min(lo, hi), b = max(lo, hi);
  return vec2(max(max(a.x, a.y), a.z), min(min(b.x, b.y), b.z));
}
float march(vec3 o, vec3 d, int steps) {
  vec2 span = box(o, d);
  float t = max(span.x, 0.);
  if (span.y <= t) return -1.;
  for (int i = 0; i < steps; i++) {
    vec3 p = o + d * t;
    float h = map(p);
    if (h < .0022) return p.y < .016 ? -1. : t;
    t += h;
    if (t > span.y) return -1.;
  }
  return -1.;
}
`.replace('precision highp float;', 'precision highp float;\n#define TAU3 6.2831853\nfloat sq3(float x) { return x * x; }');

const PASS = 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

const POOLED = /* glsl */ `
${TEXT}
#define TAU 6.2831853
uniform sampler2D uMirror3;
uniform vec3 uTint3, uSky3[6];
uniform int uFloorA, uFloorB;
uniform vec2 uRes, uNeedle3;
uniform float uTide, uBeats3, uBeat3, uTurn3, uShow, uMelt3, uClock, uUp;
uniform vec4 uRing3[5];
varying vec3 vW;

vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec2 turnedT(vec2 p, float a) { return rot(p, a); }
vec3 hue(float h) { return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
vec2 along(vec2 p, vec2 dx, vec2 dy, float rowH, float charW, float seed, float wordy) {
  float r = length(p), row = floor(r / rowH), mid = (row + .5) * rowH;
  float n = max(3., floor(TAU * mid / charW));
  vec2 tang = vec2(-p.y, p.x) / max(r * r, 1e-4) / TAU * n, rad = p / max(r, 1e-3) / rowH;
  float a = fract(atan(p.y, p.x) / TAU);
  return text(vec2(a * n, row + 1. - fract(r / rowH)), vec2(dot(tang, dx), dot(rad, dx)), vec2(dot(tang, dy), dot(rad, dy)), seed, wordy);
}
float soft(vec2 p) {
  return .5 + .25 * sin(p.x * 1.9 + 1.3 * sin(p.y * 1.4 + uClock * .23)) + .25 * sin(p.y * 2.3 - 1.1 * sin(p.x * 1.7 - uClock * .19) + 1.);
}
// What the floor is doing. rgb is light, a is how much of the mirror is left.
vec4 floors(int k, vec2 w, vec2 fw) {
  float r = length(w), th = atan(w.y, w.x), aa = max(fw.x, fw.y);
  if (k == 1) {          // the sky fell in: stars, streaming outwards
    vec3 c = vec3(0.);
    for (int i = 0; i < 3; i++) {
      float d = log(r + .04) * 5. - uClock * (.55 + .25 * float(i)), n = 22. + 9. * float(i); vec2 g = vec2((th / TAU + .03 * uClock) * n, d), id = floor(g), f = fract(g) - .5;
      float h = hash(id + 17. * float(i)), tw = .55 + .45 * sin(uClock * 3. + h * 40.); f -= .3 * (vec2(h, fract(h * 9.)) - .5);
      c += step(.62, h) * mix(uSky3[1], h > .82 ? uSky3[2] : uSky3[3], .6) * exp(-dot(f * vec2(1., .55), f) * 90.) * tw * 1.7;
    }
    return vec4(c * smoothstep(.02, .2, r), .42);
  } else if (k == 2) {   // a rainbow, one groove at a time
    float d = r * 7. - uClock * .8, f = fract(d), id = floor(d), line = smoothstep(.0, .16, f) * smoothstep(1., .55, f);
    vec3 c = hue(fract(id * .09 + uClock * .03 + .05 * sin(th * 3. + uClock)));
    return vec4(mix(c, uSky3[2], .35) * line * (.50 + .35 * uBeat3 * exp(-sq((r - .5) * 1.4))), .45);
  } else if (k == 3) {   // the grid, and the road into it
    vec2 g = w * 5. + vec2(0., uClock * .95), e = abs(fract(g) - .5), l = smoothstep(.44 - aa * 5., .497, e); float m = max(l.x, l.y);
    vec2 g2 = abs(fract(g * .5) - .5); float glow = exp(-min(.5 - e.x, .5 - e.y) * 13.);
    return vec4(mix(uSky3[2], uSky3[3], smoothstep(-.7, .7, w.x)) * (m * 1.35 + glow * .42) * (.75 + .35 * uBeat3), .34);
  } else if (k == 4) {   // the dance floor. Somebody is standing on every one of them
    vec2 g = turnedT(w, .32) * 5.5, id = floor(g), e = abs(fract(g) - .5); float b = floor(uBeats3), f = fract(uBeats3);
    float h0 = hash(id + b * 3.7), h1 = hash(id + (b - 1.) * 3.7), on = mix(step(.58, h1), step(.58, h0), smoothstep(0., .22, f)), h = mix(h1, h0, smoothstep(0., .22, f));
    vec3 c = h < .72 ? uSky3[2] : h < .86 ? uSky3[3] : uSky3[4]; float edge_ = smoothstep(.49, .43, max(e.x, e.y));
    return vec4(c * on * edge_ * (.60 + .45 * exp(-dot(e, e) * 9.)) + edge_ * uSky3[0] * .22, .36);
  } else if (k == 5) {   // what a mirror ball does to a floor
    vec3 c = vec3(0.);
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? 1. : -1., a = th + s * uClock * .30, d = r * (6.5 - float(i)), row = floor(d) + .5, n = floor(TAU * row * .8) + 3.; vec2 f = vec2(fract(a / TAU * n + row * .37) - .5, fract(d) - .5);
      float h = hash(vec2(floor(a / TAU * n + row * .37), row + 40. * float(i)));
      c += mix(uSky3[1], h < .5 ? uSky3[2] : uSky3[3], .55) * smoothstep(.36, .16, length(f * vec2(1.1, 1.))) * (.35 + .65 * h) * (.6 + .4 * sin(uClock * 2. + h * 30.));
    }
    return vec4(c * 1.0, .50);
  }
  return vec4(0., 0., 0., 1.);
}
void main() {
  vec2 w = vec2(vW.x, -vW.z), wx = dFdx(w), wy = dFdy(w);
  float r = length(w), th = atan(w.y, w.x);
  vec2 p = rot(w, -uTurn3), px = rot(wx, -uTurn3), py = rot(wy, -uTurn3);
  vec2 t = along(p, px, py, .0435, .0245, 91., .34);

  // cold: black vinyl, lit blue from one side and pink from the other
  float groove = 1. - .7 * smoothstep(.72, 1., abs(fract(r / .0435) - .5) * 2.);
  float blue = pow(abs(cos(th - 2.55)), 14.) * step(0., -w.x) + .7 * pow(abs(cos(th - .85)), 16.) * step(0., w.x);
  float pink = pow(abs(cos(th + 2.55)), 14.) * step(0., -w.x) + .7 * pow(abs(cos(th + .60)), 18.) * step(0., w.x);
  vec3 vinyl = vec3(.030, .030, .058) * groove * (1. + 1.2 * (blue + pink));
  vinyl += (.10 + 1.0 * t.x) * (vec3(.10, .42, .56) * blue + vec3(.52, .14, .46) * pink) * groove;
  vinyl += t.x * vec3(.16, .17, .27) * (.7 + .5 * t.y);
  if (r < .24) {
    vec2 lt = along(p, px, py, .034, .022, 93., .5);
    vec3 wheel = mix(vec3(.62), hue(fract(atan(p.y, p.x) / TAU + r * .5)), .86) * (.66 + .62 * lt.x + .2 * lt.y * lt.x);
    wheel = mix(wheel, vec3(.9), smoothstep(.022, .017, r));
    vinyl = mix(vinyl, wheel, smoothstep(.232, .226, r));
  }

  // hot: a mirror. Beats run out across it.
  float lift = 0., tip = 0.;
  for (int i = 0; i < 5; i++) {
    float x = (r - uRing3[i].x) / uRing3[i].z, g = uRing3[i].y * exp(-x * x);
    lift += g;
    tip += -2. * x * g / uRing3[i].z;
  }
  // metal standing in it pulls the surface up around its foot
  tip -= uUp * .9 * exp(-sq((r - .24) / .10)) * .18;
  vec2 out_ = w / max(r, .02);
  vec2 wave = out_ * tip + .035 * vec2(cos(w.y * 7. + uClock * 1.1), sin(w.x * 6. - uClock * .9));
  vec3 v = normalize(cameraPosition - vW), n = normalize(vec3(-wave.x, 1., wave.y));
  vec3 m = reflect(-v, n);
  float mist = soft(w * 1.7 + m.xz * vec2(2.8, 1.7) + vec2(uClock * .06, 0.)) * .62 + soft(w.yx * 3.4 - m.zx * 3. + 4.) * .38;
  float cloud = smoothstep(.30, .56, mist + .07 * sin(th * 2. + uTurn3));
  vec3 pool = mix(uSky3[0] * .72 + .015, mix(vec3(.745, .785, .830) * uTint3, uSky3[1], .5) * .92, cloud);
  { vec2 fw = fwidth(w), at_ = w + wave * .05; vec4 A = uTide < .999 ? floors(uFloorA, at_, fw) : vec4(0.), B = floors(uFloorB, at_, fw); float k = smoothstep(-.12, .12, uTide * 1.3 - .12 - r); vec4 F = mix(A, B, uTide < .999 ? k : 1.);
    pool = pool * F.a + F.rgb; if (uTide < .999) pool += uSky3[4] * exp(-sq((uTide * 1.3 - .12 - r) / .035)) * .8; }   // the new floor rolls out from the middle
  pool += vec3(.40, .42, .48) * smoothstep(.06, .36, tip) - vec3(.20, .19, .16) * smoothstep(.04, .4, -tip);
  // whatever is standing here, upside down
  vec2 at = gl_FragCoord.xy / uRes + vec2(wave.x * .055, -wave.y * .085);
  vec4 seen = texture2D(uMirror3, at);
  seen += texture2D(uMirror3, at + vec2(.0014, 0.)) + texture2D(uMirror3, at - vec2(.0014, 0.)) + texture2D(uMirror3, at + vec2(0., .0018)) + texture2D(uMirror3, at - vec2(0., .0018));
  seen /= 5.;
  float body = smoothstep(.25, .75, seen.a);
  vec3 ghost = mix(uSky3[5] * .4, seen.rgb, .50) * vec3(.95, .82, 1.02);
  pool = mix(pool, ghost, body * .92);
  pool += mix(vec3(.80, .76, .90), uSky3[2], .4) * (1. - abs(seen.a * 2. - 1.)) * step(.04, seen.a) * .75;
  pool *= .66 + .62 * t.x + .28 * t.x * t.y;
  pool *= .92 + .10 * uKick;
  pool = mix(pool, pool * .55, smoothstep(.965, .995, r));

  // the melting edge, ragged and bright
  vec2 fn = w - uNeedle3;
  float na = atan(fn.y, fn.x);
  float rag = .045 * sin(na * 3. + r * 6. + 1.) + .022 * sin(na * 9. - r * 11.) + .010 * sin(na * 23. + uClock);
  float gone = uMelt3 * 1.95 - length(fn) + rag * smoothstep(0., .3, uMelt3);
  float hot = smoothstep(0., .010, gone) * step(.002, uMelt3);
  vec3 col = mix(vinyl, pool, hot);
  col += vec3(.75, .80, .92) * exp(-sq(gone / .013)) * smoothstep(.0, .05, uMelt3) * step(uMelt3, .995) * .8;
  col += light(vW, vec3(0., 1., 0.)) * .05;
  gl_FragColor = vec4(col * uDip, uShow);
}`;

const LAID = /* glsl */ `
${TEXT}
uniform sampler2D uMetal;
uniform vec2 uRes, uSmall;
uniform float uShow, uCellPx;
uniform mat4 uView, uProj;
varying vec3 vW;
void main() {
  // four neighbours by hand, so half-size metal still has smooth edges
  vec2 g = gl_FragCoord.xy / uRes * uSmall - .5;
  ivec2 b = ivec2(floor(g)), top = ivec2(uSmall) - 1;
  vec2 f = g - vec2(b);
  vec3 c = vec3(0.);
  float cover = 0., far = 0.;
  for (int i = 0; i < 4; i++) {
    ivec2 o = ivec2(i & 1, i >> 1);
    vec4 s = texelFetch(uMetal, clamp(b + o, ivec2(0), top), 0);
    float k = (o.x == 1 ? f.x : 1. - f.x) * (o.y == 1 ? f.y : 1. - f.y) * step(.01, s.a);
    c += s.rgb * k; cover += k; far = max(far, s.a);
  }
  if (cover < .04) discard;
  c /= cover;
  vec2 q = gl_FragCoord.xy / (uCellPx * vec2(1., 1.72));
  vec2 t = text(q, vec2(dFdx(q.x), 0.), vec2(0., dFdy(q.y)), 97., .30);
  c *= .80 + .46 * t.x + .22 * t.x * t.y;
  c *= .95 + .08 * uKick;
  vec3 at = cameraPosition + normalize(vW - cameraPosition) * far;
  vec4 clip = uProj * uView * vec4(at, 1.);
  gl_FragDepth = clamp(.5 + .5 * clip.z / clip.w, 0., 1.);
  gl_FragColor = vec4(c * uDip, smoothstep(.15, .85, cover) * uShow);
}`;

export class Mercury {
  constructor(gl, scene, camera, shared) {
    this.gl = gl;
    this.camera = camera;
    const target = () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    this.metal = target();
    this.mirror = target();
    this.mirror.depthBuffer = true; // two heads, and one of them is in front
    this.world = {
      uTint3: { value: new THREE.Vector3(1, 1, 1) },
      uClock: { value: 0 },
      uUp: { value: 0 },
      uBeat3: { value: 0 },
      uMix: { value: 1 },
      uFit: { value: 1 },
      uLean: { value: new THREE.Vector2(0, 0) },
      uDisco: { value: 0 },
      uHead: { value: new THREE.Vector2(0.80, 0) },
      uSky3: { value: chrome.WORLDS.night.map((c) => new THREE.Vector3(...c)) },
    };
    const box = new THREE.BoxGeometry(BOX[0] * 2, BOX[1], BOX[2] * 2).translate(0, BOX[1] / 2, 0);
    const disc = new THREE.CircleGeometry(1, 128).rotateX(-Math.PI / 2).translate(0, POOL, 0);

    // pass one: the metal itself. alpha is how far away it is.
    this.first = new THREE.Scene();
    this.first.add(
      new THREE.Mesh(box),
    );
    // pass two: the same thing as the pool sees it
    this.second = new THREE.Scene();
    this.second.add(
      new THREE.Mesh(disc),
    );
    this.moments = new Map();
    this.cast(0);
    this.first.children[0].frustumCulled = this.second.children[0].frustumCulled = false;

    const show = { value: 0 };
    this.look = new THREE.ShaderMaterial({
      transparent: true,
      vertexShader: PASS,
      fragmentShader: POOLED,
      uniforms: {
        ...shared,
        ...this.world,
        uShow: show,
        uMirror3: { value: this.mirror.texture },
        uTurn3: { value: 0 },
        uMelt3: { value: 0 },
        uTide: { value: 1 },
        uBeats3: { value: 0 },
        uFloorA: { value: 0 },
        uFloorB: { value: 0 },
        uNeedle3: { value: new THREE.Vector2(0.5, -0.3) },
        uRing3: { value: Array.from({ length: 5 }, () => new THREE.Vector4(9, 0, 1, 0)) },
      },
    });
    this.pool = new THREE.Mesh(disc, this.look);
    this.laid = new THREE.Mesh(
      box,
      new THREE.ShaderMaterial({
        transparent: true,
        vertexShader: PASS,
        fragmentShader: LAID,
        uniforms: {
          ...shared,
          uShow: show,
          uMetal: { value: this.metal.texture },
          uSmall: { value: new THREE.Vector2(4, 4) },
          uCellPx: { value: 8 },
          uView: { value: camera.matrixWorldInverse },
          uProj: { value: camera.projectionMatrix },
        },
      }),
    );
    // drops of it, thrown up on the bar, or drifting when nobody is dancing
    const many = 54;
    const ball = new THREE.IcosahedronGeometry(1, 3);
    const drops = new THREE.InstancedBufferGeometry();
    drops.index = ball.index;
    drops.setAttribute('position', ball.attributes.position);
    drops.setAttribute('iSeed', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: many * 4 }, () => Math.random())), 4));
    drops.instanceCount = many;
    this.spray = { value: new THREE.Vector4(0, 0, 0, 0) }; // seconds into this bar, how hard, how calm, which bar
    this.drops = new THREE.Mesh(drops, new THREE.ShaderMaterial({
      uniforms: { ...shared, ...this.world, uSpray: this.spray, uShow: show },
      transparent: true,
      vertexShader: `attribute vec4 iSeed; uniform vec4 uSpray; uniform float uClock; varying vec3 vN3, vAt;
        void main() {
          float a = iSeed.x * 6.28318 + uSpray.w * 2.4, t = uSpray.x - iSeed.w * .22, v = 1.5 + 1.5 * iSeed.y, r = .20 + (.16 + .34 * iSeed.z) * max(t, 0.), y = v * t - 2.9 * t * t;
          vec3 fly = vec3(r * cos(a), y, r * sin(a)); float s = (.013 + .032 * iSeed.y * iSeed.z) * uSpray.y * step(0., t) * step(0., y);
          float k = fract(iSeed.y + uClock * (.03 + .03 * iSeed.z)), b = iSeed.x * 6.28318 + uClock * .15, q = .25 + .6 * iSeed.w;
          vec3 calm = vec3(q * cos(b), 1.35 * k, q * sin(b)); float c = (.009 + .028 * iSeed.z * iSeed.z) * uSpray.z * smoothstep(0., .1, k) * smoothstep(1., .85, k);
          bool up = s > c; vec3 p = up ? fly : calm; float z = max(s, c); vN3 = position;
          vec4 w = vec4(p + position * z * vec3(1., 1. + (up ? .25 * abs(v - 5.8 * t) * .3 : .06 * sin(uClock * 2. + iSeed.x * 20.)), 1.), 1.); vAt = w.xyz;
          gl_Position = z < .0005 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `${world('disco', 'disco').replace('precision highp float;', 'precision highp float; uniform float uDip, uShow;')} varying vec3 vN3, vAt;
        void main() { vec3 n = normalize(vN3), d = normalize(vAt - cameraPosition); float rim = 1. - max(dot(n, -d), 0.);
          gl_FragColor = vec4((around(reflect(d, n)) + .2 * cos(TAU3 * (rim * 1.7 + vec3(0., .33, .67))) * smoothstep(.3, .9, rim)) * uDip, uShow); }`,
    }));
    this.drops.frustumCulled = false;
    this.drops.renderOrder = 5.5;
    this.drops.visible = false;
    scene.add(this.drops);
    this.robots = new Helmets(scene, shared, this.world, world('disco', 'disco'), show, this.laid.material.uniforms.uCellPx);
    this.washes = [shared.uWash.value, shared.uWash2.value];
    this.laid.renderOrder = 5;
    this.pool.renderOrder = 1;
    this.laid.frustumCulled = false;
    this.pool.userData.pick = { kind: 'toggle' };
    scene.add(this.pool, this.laid);
    this.pool.visible = this.laid.visible = false;
  }

  // The two passes for one moment of the show. Made before they are needed, while nobody is looking.
  cast(n) {
    if (n >= chrome.SHOW.length || this.moments.has(n)) return this.moments.get(n);
    const code = world(chrome.SHOW[Math.max(0, n - 1)][0], chrome.SHOW[n][0]);
    const make = (main) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.world, vertexShader: PASS, fragmentShader: `${code} varying vec3 vW;\n${main}` });
    const made = {
      ready: false,
      metal: make(`void main() {
        vec3 d = normalize(vW - cameraPosition);
        float t = march(cameraPosition, d, 56);
        if (t < 0.) discard;
        gl_FragColor = vec4(metal(cameraPosition + d * t, d), t);
      }`),
      mirror: make(`void main() {
        vec3 d = reflect(normalize(vW - cameraPosition), vec3(0., 1., 0.));
        vec3 o = vec3(vW.x, .02, vW.z);
        float t = march(o, d, 34);
        if (t < 0.) discard;
        gl_FragColor = vec4(metal(o + d * t, d), 1.);
      }`),
    };
    this.moments.set(n, made);
    const [a, b] = [new THREE.Scene(), new THREE.Scene()];
    a.add(new THREE.Mesh(this.first.children[0].geometry, made.metal));
    b.add(new THREE.Mesh(this.second.children[0].geometry, made.mirror));
    made.wait = (async () => {
      // for the same kind of picture they will be drawn into, or it would all have to be done again
      this.gl.setRenderTarget(this.metal);
      const jobs = [this.gl.compileAsync(a, this.camera), this.gl.compileAsync(b, this.camera)];
      this.gl.setRenderTarget(null);
      await Promise.all(jobs);
      made.ready = true;
    })().catch(() => { made.ready = true; });
    return made;
  }

  // This moment, the next one, and nothing from long ago.
  hold(n) {
    this.cast(n);
    this.cast(n + 1);
    for (const [k, m] of this.moments) if (k && (k < n - 1 || k > n + 2)) { m.metal.dispose(); m.mirror.dispose(); this.moments.delete(k); }
    const m = this.moments.get(n);
    if (m.ready && this.now !== n) {
      this.now = n;
      this.first.children[0].material = m.metal;
      this.second.children[0].material = m.mirror;
    }
    return this.now === n;
  }

  resize(w, h, unit) {
    const small = [Math.max(2, Math.round(w * 0.55)), Math.max(2, Math.round(h * 0.55))];
    this.metal.setSize(...small);
    this.mirror.setSize(Math.max(2, Math.round(w * 0.46)), Math.max(2, Math.round(h * 0.46)));
    this.laid.material.uniforms.uSmall.value.set(...small);
    this.laid.material.uniforms.uCellPx.value = Math.max(4.5, unit * 11.5);
  }

  step({ s, bye, time, song, away, show, turn, kick, needle, now, calm, resumed, fit }) {
    const on = show > 0.002;
    this.pool.visible = on;
    this.look.uniforms.uShow.value = show;
    this.drops.visible = on;
    if (!on && this.on) this.washes.forEach((w) => w.setRGB(0, 0, 0));
    this.on = on;
    const here = 1 - ease01(away);
    const up = on ? chrome.standing(song, time, bye, resumed) * here : 0;
    this.laid.visible = on && up > 0.02;
    if (!on) { if (this.robots.on) this.robots.step({ cast: 0, up: 0 }); return; }
    if (time > 0) this.robots.fetch((r) => Promise.all([...r.two.map((t) => this.gl.compileAsync(t.a, this.camera, r.scene)), this.gl.compileAsync(r.mirrored, this.camera)]));
    const w = this.world;
    const u = this.look.uniforms;
    const clock = calm ? time * 0.4 : time;
    w.uClock.value = time > 0 ? clock : now * 0.4;
    w.uUp.value = up;
    w.uFit.value = fit; // shorter when there is a TV overhead
    w.uBeat3.value = kick;
    if (!calm) w.uLean.value.set(...(this.finger?.().lean ?? [0, 0]));
    const { n: moment, was, is, mix, tide } = chrome.becoming(song, time);
    this.held = this.hold(moment);
    w.uMix.value = this.held ? mix : 1; // not made yet: the last one stays a moment longer
    w.uDisco.value = (was[0] === 'disco' ? 1 - mix : 0) + (is[0] === 'disco' ? mix : 0);
    w.uSky3.value.forEach((v, i) => v.set(...chrome.WORLDS[was[1]][i].map((c, k) => c + (chrome.WORLDS[is[1]][i][k] - c) * tide)));
    u.uFloorA.value = chrome.FLOORS.indexOf(was[2]);
    u.uFloorB.value = chrome.FLOORS.indexOf(is[2]);
    u.uTide.value = was[2] === is[2] ? 1 : tide;
    w.uTint3.value.set(...chrome.tint(time));
    u.uTurn3.value = turn;
    u.uMelt3.value = chrome.melted(s, bye) * here;
    u.uNeedle3.value.set(...needle);

    // a ring for each beat, once there are beats; one a bar before that
    const beat = 60 / song.bpm;
    const at = (time - song.kick) / beat;
    const quiet = time < song.drums || song.rests.some(([a, b]) => time > a && time < b);
    const every = quiet ? 4 : 1;
    u.uBeats3.value = Math.max(0, at);
    const cast = (is[0] === 'helmet' ? w.uMix.value : 0) + (was[0] === 'helmet' ? 1 - w.uMix.value : 0);
    const late = !this.held; // the next shape is not ready: whoever was there stays
    this.robots.step({ n: is[0] === 'helmet' && !late ? moment : moment - 1, beats: Math.max(0, at), cast: late ? (was[0] === 'helmet' ? 1 : 0) : moment ? cast : 0, up, fit, kick, calm });
    const bar = Math.max(0, Math.floor(at / 4));
    this.calmly = (this.calmly ?? 1) + ((quiet ? 1 : 0) - (this.calmly ?? 1)) * 0.03;
    this.spray.value.set((at - bar * 4) * beat, quiet || at < 0 ? 0 : up, this.calmly * up, bar);
    // the room stands in the same light
    this.washes.forEach((c, i) => { const v = w.uSky3.value[2 + i]; c.setRGB(v.x, v.y, v.z).multiplyScalar((0.21 + 0.06 * kick) * show * Math.min(1, up + 0.2)); });
    u.uRing3.value.forEach((v, i) => {
      const n = (Math.floor(at / every) - i) * every;
      const age = (at - n) * beat;
      if (n < 0 || time <= 0) return v.set(9, 0, 1, 0);
      v.set(0.05 + 0.62 * age, 0.027 * Math.exp(-1.15 * age) * Math.min(1, age * 9) * (quiet ? 1.2 : 1), 0.055 + 0.03 * age, 0);
    });
  }

  // Call once the camera is set for this frame.
  render() {
    if (!this.laid.visible || this.now === undefined) {
      this.laid.visible = false;
      if (!this.blank) {
        this.wipe(this.mirror);
        this.gl.setClearColor(0x05040a, 1);
      }
      this.blank = true;
      return;
    }
    this.blank = false;
    this.wipe(this.metal);
    this.gl.render(this.first, this.camera);
    this.wipe(this.mirror);
    this.gl.render(this.second, this.camera);
    if (this.robots.on) { this.gl.autoClear = false; this.gl.render(this.robots.mirrored, this.camera); this.gl.autoClear = true; }
    this.gl.setRenderTarget(null);
    this.gl.setClearColor(0x05040a, 1);
  }

  wipe(target) {
    this.gl.setRenderTarget(target);
    this.gl.setClearColor(0x000000, 0); // see-through where there is no metal
    this.gl.clear();
  }
}

const ease01 = (x) => x * x * (3 - 2 * x);
