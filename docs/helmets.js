// One helmet at a time. It comes up out of the pool when the drums do, and there is nobody in it.
// Where they stand and what they are thinking is in liquid_chrome.js.
import * as THREE from 'three';
import { TEXT } from './glyphs.js';
import * as chrome from './liquid_chrome.js';

// what a visor can say, in little lamps, seven high
const SMALL = { A: '0E11111F111111', D: '1E11111111111E', E: '1F10101E10101F', F: '1F10101E101010', I: '0E04040404040E', K: '11121418141211', N: '11191513111111', O: '0E11111111110E', P: '1E11111E101010', Q: '0E11111115120D', R: '1E11111E141211', S: '0F10100E01011E', T: '1F040404040404', U: '1111111111110E', V: '1111111111 0A04'.replace(' ', ''), '<': '0A1F1F1F0E0400', ' ': '00000000000000' };
export function lamps() {
  const say = ' VERIDIS QUO  <  DAFT PUNK  < ';
  const wide = say.length * 6;
  const data = new Uint8Array(wide * 8);
  [...say].forEach((ch, i) => { for (let y = 0; y < 7; y++) { const row = parseInt(SMALL[ch].slice(y * 2, y * 2 + 2), 16); for (let x = 0; x < 5; x++) if ((row >> (4 - x)) & 1) data[(6 - y) * wide + i * 6 + x] = 255; } });
  const t = new THREE.DataTexture(data, wide, 8, THREE.RedFormat);
  t.wrapS = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

const VERT = /* glsl */ `
attribute vec4 aAt; attribute vec2 aOct; uniform float uCast, uFlip, uClock, uWho; varying vec3 vAt, vNor, vOwn; varying float vPart;
vec3 oct(vec2 e) { vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.); return normalize(n); }
void main() {
  vec3 p = aAt.xyz * .819175, n = oct(aOct); vPart = floor(aAt.w * 32767. + .5); vOwn = p;
  if (abs(mod(vPart, 2.) - uWho) > .5) { gl_Position = vec4(2., 2., 2., 1.); return; }
  // it is poured, and then it remembers what it was
  float k = smoothstep(.0, 1., uCast + .22 * sin(p.y * 7. + p.x * 4.) * uCast * (1. - uCast)); vec3 b = normalize(p + vec3(0., .02, 0.)); float w = .30 + .035 * sin(b.x * 5. + uClock * 4.) * sin(b.y * 6. - uClock * 3.) * sin(b.z * 5. + 1.);
  if (dot(n, b) < 0. && uWho < .5) n = n; p = mix(b * w, p, k); n = normalize(mix(b * sign(dot(n, b) + .0001), n, k));
  vec4 at = modelMatrix * vec4(p, 1.); vAt = at.xyz; vNor = normalize(mat3(modelMatrix) * n); if (uFlip > .5) at.y = .04 - at.y; gl_Position = projectionMatrix * viewMatrix * at;
}`;
const FRAG = (world) => /* glsl */ `
${TEXT}
${world.replace('precision highp float;', '')}
uniform float uShow, uFlip, uCast, uAwake, uMood, uCellPx, uBeats5; uniform sampler2D uSays; varying vec3 vAt, vNor, vOwn; varying float vPart;
float lum_(vec3 c) { return dot(c, vec3(.3, .55, .15)); }
vec3 hue5(float h) { return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
// one little lamp of the visor: how bright it is
vec3 lamp5(vec2 g, float cols, float rows) {
  vec2 i = floor(g), f = fract(g) - .5; float on = 0.; vec3 c = vPart > 2.5 ? hue5(fract(i.x / cols * .80 + .02)) : vec3(1., .06, .05);
  if (uMood < .5) { float q = abs(i.x + .5 - cols * .5), b = floor(uBeats5 * 2.), r = fract(uBeats5 * 2.), a = hash(vec2(floor(q / 2.), b)), o = hash(vec2(floor(q / 2.), b - 1.)), h = mix(max(a, o * .55), a * .45, r) * (.62 + .55 * uBeat3) * (1.1 - q / cols * .9); on = step(i.y + .5, h * rows) + .10; c = vPart > 2.5 ? c : mix(vec3(1., .05, .04), vec3(1., .55, .10), i.y / rows); }
  else if (uMood < 1.5) { float y = i.y - floor((rows - 7.) * .5); on = y < 0. || y > 6.5 ? 0. : texelFetch(uSays, ivec2(int(mod(i.x + floor(uBeats5 * 5.), float(textureSize(uSays, 0).x))), int(y)), 0).r; on += .05; }
  else { float z = rows > 12. ? 2. : 1.; vec2 h = floor((i - floor(vec2(cols, rows) * .5 - vec2(2.5, 2.5) * z)) / z); on = h.x < 0. || h.x > 4.5 || h.y < 0. || h.y > 6.5 ? 0. : texelFetch(uSays, ivec2(int(h.x) + 84, int(h.y)), 0).r * (.75 + .5 * uBeat3); on += .05; c = vec3(1., .10, .28); }
  return c * on * (smoothstep(.46, .22, length(f)) * 1.5 + .16);
}
void main() {
  if (vAt.y < .010) discard; vec3 eye = cameraPosition; if (uFlip > .5) eye.y = .04 - eye.y; vec3 d = normalize(vAt - eye), n = normalize(vNor); if (dot(n, d) > 0.) n = -n;
  vec3 m = reflect(d, n); float rim = 1. - max(dot(n, -d), 0.); vec3 c = around(m); bool gold = mod(vPart, 2.) > .5, visor = vPart > 1.5;
  vec3 key = normalize(vec3(-.45, .72, .53)), rimL = normalize(vec3(.8, .35, -.3)); float shine = pow(max(dot(m, key), 0.), 90.) * 2.2 + pow(max(dot(m, key), 0.), 10.) * .30 + pow(max(dot(m, rimL), 0.), 24.) * .55;
  float under = .55 + .45 * smoothstep(-.8, .35, n.y); // the floor is darker than the sky
  vec3 steel = mix(c, vec3(lum_(c)), .30) * mix(vec3(.90, .94, 1.02), vec3(1.), rim) * under + shine; float lum = dot(c, vec3(.3, .55, .15));
  vec3 brass = (mix(c, vec3(lum), .55) * mix(vec3(1.06, .60, .16), vec3(1.1, .92, .62), pow(rim, 2.)) * 1.12 + vec3(.10, .045, .008)) * under + shine * vec3(1., .82, .46);
  vec3 col = gold ? brass : steel;
  if (visor && uCast > .4) {
    float a = atan(vOwn.x, vOwn.z), lo = gold ? -.25 : -.095, hi = gold ? .22 : .062, half_ = gold ? .80 : .74, rows = gold ? 17. : 9., cols = gold ? 40. : 54.; vec2 u = vec2(a / half_ * .5 + .5, (vOwn.y - lo) / (hi - lo));
    vec3 glass = c * (.045 + .55 * pow(rim, 3.)) + shine * .55 + vec3(.006); vec3 lit = vec3(0.);
    if (u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) lit = lamp5(u * vec2(cols, rows), cols, rows) * smoothstep(0., .06, min(u.x, 1. - u.x));
    col = mix(col, glass + lit * uAwake * 1.25, smoothstep(.4, .8, uCast));
  }
  col += .10 * cos(TAU3 * (rim * 1.7 + vec3(0., .33, .67))) * smoothstep(.4, .9, rim) * (visor ? .3 : 1.);
  if (uFlip < .5) { vec2 q = gl_FragCoord.xy / (uCellPx * vec2(1., 1.72)); vec2 t = text(q, vec2(dFdx(q.x), 0.), vec2(0., dFdy(q.y)), 97., .30); float ink = visor ? .35 : 1.; col *= mix(1., .80 + .46 * t.x + .22 * t.x * t.y, ink); }
  gl_FragColor = vec4(max(col, 0.) * (uFlip > .5 ? 1. : uDip), uFlip > .5 ? 1. : uShow);
}`;

export class Helmets {
  constructor(scene, shared, world, code, show, cell) {
    this.scene = scene;
    this.world = world;
    this.two = [];
    this.mirrored = new THREE.Scene();
    const says = { value: lamps() };
    this.parts = [0, 1].map((who) => {
      const own = { uWho: { value: who }, uCast: { value: 0 }, uAwake: { value: 0 }, uMood: { value: 0 }, uBeats5: { value: 0 }, uSays: says, uCellPx: cell, uShow: show };
      const make = (flip) => new THREE.ShaderMaterial({ transparent: !flip, side: THREE.DoubleSide, uniforms: { ...shared, ...world, ...own, uFlip: { value: flip } }, vertexShader: VERT, fragmentShader: FRAG(code) });
      return { own, here: make(0), there: make(1) };
    });
  }

  fetch(compile) {
    return (this.ready ??= (async () => {
      const b = await (await fetch(new URL('./models/helmets.bin', import.meta.url))).arrayBuffer();
      const [n, count] = new Uint32Array(b, 0, 2);
      const g = new THREE.BufferGeometry();
      const mix = new THREE.InterleavedBuffer(new Int16Array(b, 8, n * 6), 6);
      g.setAttribute('aAt', new THREE.InterleavedBufferAttribute(mix, 4, 0, true));
      g.setAttribute('aOct', new THREE.InterleavedBufferAttribute(mix, 2, 4, true));
      const all = new Uint16Array(b, 8 + n * 12, count);
      const kind = new Int16Array(b, 8, n * 6);
      let cut = 0;
      while (cut < count && kind[all[cut] * 6 + 3] !== 1) cut += 3; // his ends here, and the other one's begins
      this.two = this.parts.map((p, who) => {
        const own = new THREE.BufferGeometry();
        own.attributes = g.attributes; own.setIndex(new THREE.BufferAttribute(who ? all.slice(cut) : all.slice(0, cut), 1)); own.setAttribute('position', g.attributes.aAt);
        const [a, c] = [new THREE.Mesh(own, p.here), new THREE.Mesh(own, p.there)];
        for (const m of [a, c]) { m.frustumCulled = m.matrixAutoUpdate = false; m.visible = false; }
        a.renderOrder = 5.2;
        this.scene.add(a); this.mirrored.add(c);
        return { ...p, a, c };
      });
      await compile?.(this).catch(() => {});
      this.made = true;
    })().catch((e) => console.warn('They could not make it tonight.', e)));
  }

  // cast: 0 a drop of metal, 1 a helmet.
  step({ n, beats, cast, up, fit, kick, calm }) {
    this.on = this.made && cast > 0.01 && up > 0.02;
    const p = this.on ? chrome.helmet(n, beats, calm ? 0 : kick) : null;
    const k = p ? Math.min(cast, p.solid) : 0;
    if (p) this.world.uHead.value.set(p.y, 0.30 * (1 - Math.min(1, cast * 1.5)) - 0.02);
    this.two.forEach((t, who) => {
      t.a.visible = t.c.visible = !!p && p.who === who;
      if (!t.a.visible) return;
      const size = 0.82 * (0.50 + 0.50 * Math.min(1, cast * 1.6)) * fit;
      t.a.matrix.compose(new THREE.Vector3(0, (p.y - (1 - up) * 1.75) * fit, 0.02), new THREE.Quaternion().setFromEuler(new THREE.Euler(p.pitch, p.yaw, p.roll, 'YXZ')), new THREE.Vector3(size, size, size));
      t.a.matrixWorld.copy(t.a.matrix); t.c.matrix.copy(t.a.matrix); t.c.matrixWorld.copy(t.a.matrix);
      t.own.uCast.value = k; t.own.uAwake.value = p.awake; t.own.uMood.value = p.mood; t.own.uBeats5.value = beats;
    });
  }
}
