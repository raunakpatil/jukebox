// Sixteen figures, each one a moment held still, and not one of them solid: they are made of stars.
// Always the same stars. When a story is over they let go, and then they are somebody else.
import * as THREE from 'three';
import { TEXT, SKIN } from './glyphs.js';

const TAU = Math.PI * 2;
export const NAMES = ['child', 'ganesha', 'kurma', 'airavata', 'lakshmi', 'vishnu', 'naga', 'hanuman', 'vanaras', 'ravana', 'durga', 'mahisha', 'shiva', 'abhimanyu', 'vishvarupa', 'ratha'];

// The order in which somebody comes apart, or comes together: from the feet up, a little ragged. The light uses it too.
const EDGE = 'float edge(vec3 p) { return clamp(.66 * p.y * uTall + .30 * (.5 + .5 * sin(p.x * 31. + 1.7 * sin(p.y * 23.)) * sin(p.y * 27. + p.z * 29. + 1.3 * sin(p.x * 19.))) + .02, 0., 1.); }';
const edge = (x, y, z, tall) => Math.min(1, Math.max(0, 0.66 * y * tall + 0.30 * (0.5 + 0.5 * Math.sin(x * 31 + 1.7 * Math.sin(y * 23)) * Math.sin(y * 27 + z * 29 + 1.3 * Math.sin(x * 19))) + 0.02));

const BODY_VERT = /* glsl */ `
attribute vec2 aUv; uniform float uBelow; varying vec3 vP, vN, vW, vWN; varying vec2 vUv8;
void main() {
  vP = position; vN = normal; vUv8 = aUv;
  vec4 w = modelMatrix * vec4(position, 1.); vWN = normalize(mat3(modelMatrix) * normal); vW = w.xyz;
  if (uBelow > .001) {
    // what the water sees, laid flat where you would see it, but still knowing what is in front of what
    vec3 d = vec3(w.x, .017 - w.y, w.z); float k = (cameraPosition.y - .012) / (cameraPosition.y - d.y), away = distance(cameraPosition, d);
    w.xyz = cameraPosition + (d - cameraPosition) * k; vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z += gl_Position.w * (.0012 * (away - 3.) - .0030); return;
  }
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const BODY_FRAG = /* glsl */ `
${TEXT}
${SKIN}
uniform sampler2D uPic; uniform float uShow8, uCome, uGone, uHue8, uBelow, uTrip8, uGain, uSize, uTall, uClock8, uGild, uSolid; uniform vec4 uHead;
varying vec3 vP, vN, vW, vWN; varying vec2 vUv8;
vec3 hue(float h) { return .5 + .5 * cos(6.2831853 * (h + vec3(0., .33, .67))); }
${EDGE}
void main() {
  if (uBelow > .001 && length(vW.xz) > .965) discard;
  float e = edge(vP), in_ = uCome * 1.10 - e, out_ = e - (uGone * 1.10 - .05); if (in_ < 0. || out_ < 0.) discard;
  vec3 c = pow(texture2D(uPic, vUv8).rgb, vec3(1.06)); c = max(mix(vec3(dot(c, vec3(.3, .55, .15))), c, 1.28), 0.) * uGain;
  vec3 n = normalize(vWN), v = normalize(cameraPosition - vW); vec2 t = skin(vP * uSize, vN, vec2(.0098, .0162), 821. + uHue8, .12);
  float key = max(dot(n, normalize(vec3(.35, .75, .62))), 0.), fill = .5 + .5 * n.y, rim = pow(1. - max(dot(n, v), 0.), 3.);
  vec3 lit = light(vW, n) * .50 + vec3(1.0, .93, .82) * (.40 * fill + .80 * key) + mix(uWash, uWash2, .5 + .5 * n.x) * .8;
  vec3 col = c * lit * (.66 + .74 * t.x) + gleam(vW, n) * c * .8;
  col += rim * mix(vec3(1., .78, .42), hue(uHue8 + vP.y * .5 - uClock8 * .06), .65 * uTrip8) * (.34 + .30 * uKick) * (.5 + .9 * t.x);
  float seam = (uCome < .999 ? exp(-in_ * 13.) : 0.) + (uGone > .001 ? exp(-out_ * 13.) : 0.);
  col = mix(col, vec3(1., .86, .56) * (.4 + .6 * t.x), .5 * clamp(seam, 0., 1.)) + vec3(1., .80, .46) * uGild * (.10 + .5 * rim);
  vec2 face = (vP.xy - uHead.xy) / uHead.zw; col *= mix(uSolid, max(uSolid, 1.0), smoothstep(1.05, .85, length(face)));   // a face you can recognise
  gl_FragColor = vec4(col * uDip, uShow8 * (uBelow > .001 ? uBelow : 1.));
}`;

// The light round them: thin skins of it, going outwards on the drum.
const AURA_VERT = /* glsl */ `
attribute vec2 aUv; uniform float uPulse8, uShells, uSize; varying float vFar; varying vec3 vP, vN, vW, vWN; varying vec2 vUv8;
void main() {
  vP = position; vN = normal; vUv8 = aUv;
  float k = float(gl_InstanceID) + (gl_InstanceID == 0 ? 0. : uPulse8); vFar = k / uShells;
  vec4 w = modelMatrix * vec4(position, 1.); vWN = normalize(mat3(modelMatrix) * normal); w.xyz += vWN * uSize * (.006 + .024 * k); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z += gl_Position.w * .0006;
}`;
const AURA_FRAG = /* glsl */ `
${TEXT}
uniform float uShow8, uCome, uGone, uHue8, uTrip8, uTall, uClock8; varying float vFar; varying vec3 vP, vN, vW, vWN; varying vec2 vUv8;
vec3 hue(float h) { return .5 + .5 * cos(6.2831853 * (h + vec3(0., .33, .67))); }
${EDGE}
void main() {
  float e = edge(vP); if (e > uCome * 1.10 || e < uGone * 1.10 - .05) discard;
  float side = 1. - abs(dot(normalize(vWN), normalize(cameraPosition - vW)));
  vec3 c = mix(vec3(1., .74, .36), hue(uHue8 + vFar * .5 - uClock8 * .08 + vP.y * .3), vFar < .01 ? .35 : .85);
  gl_FragColor = vec4(c * uDip * uShow8 * (vFar < .01 ? .20 + .22 * uKick : .085 * uTrip8 * (1. - vFar)) * side * side * (1. + wake()), 0.);
}`;

// One figure: a body, what the water sees of it, and its light.
export class God {
  constructor(lila, name) {
    this.name = name;
    this.lila = lila;
    this.u = {
      uPic: { value: null }, uCome: { value: 1 }, uGone: { value: 0 }, uHue8: { value: 0 }, uGain: { value: 1 }, uSize: { value: 1 }, uTall: { value: 1 }, uGild: { value: 0 }, uHead: { value: new THREE.Vector4(0, 9, 1, 1) },
    };
  }

  async load(small) {
    const url = (f) => new URL(`./models/yugas/${this.name}.${f}`, import.meta.url);
    const ok = (r) => (r.ok ? r : Promise.reject(new Error(`${this.name}: ${r.status}`)));
    const [file, picture] = await Promise.all([fetch(url('bin')).then(ok).then((r) => r.arrayBuffer()), fetch(url('webp')).then(ok).then((r) => r.blob())]);
    const long = new DataView(file).getUint32(0, true);
    const { vertices: n, index, head } = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long)));
    this.u.uHead.value.set(...head);
    this.head = head;
    let at = 4 + long;
    const raw = new Uint16Array(file, at, n * 3);
    at += Math.ceil((n * 6) / 4) * 4;
    const near = new Int8Array(file, at, n * 4);
    at += n * 4;
    const uv = new Uint16Array(file, at, n * 2);
    at += n * 4;
    const tri = new Uint16Array(file, at, index);
    const pos = new Float32Array(n * 3);
    let top = 0;
    for (let i = 0; i < n * 3; i++) pos[i] = (raw[i] / 65535) * 2 - (i % 3 === 1 ? 0 : 1);
    for (let i = 1; i < n * 3; i += 3) top = Math.max(top, pos[i]);
    const normal = new Int8Array(n * 3);
    for (let i = 0; i < n; i++) normal.set(near.subarray(i * 4, i * 4 + 3), i * 3);
    this.u.uTall.value = this.tall = 1 / top;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2, true));
    g.setIndex(new THREE.BufferAttribute(tri, 1));

    const size = small ? 512 : 1024;
    const bitmap = await createImageBitmap(picture, { imageOrientation: 'flipY', resizeWidth: size, resizeHeight: size, resizeQuality: 'high' });
    const map = new THREE.Texture(bitmap);
    Object.assign(map, { flipY: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4, needsUpdate: true });
    this.u.uPic.value = map;
    this.measure(pos, normal, uv, tri, bitmap);
    this.lila.S.gl.initTexture(map);

    const L = this.lila;
    this.body = L.add(new THREE.Mesh(g, L.shader(BODY_VERT, BODY_FRAG, { ...this.u, uBelow: { value: 0 }, uSolid: { value: 0.46 } }, { side: THREE.DoubleSide })), 6);
    this.below = L.add(new THREE.Mesh(g, L.shader(BODY_VERT, BODY_FRAG, { ...this.u, uBelow: { value: 0.3 }, uSolid: { value: 0.75 } }, { side: THREE.DoubleSide })), 6.5);
    const shells = small ? 1 : 2;
    const many = new THREE.InstancedBufferGeometry();
    many.index = g.index;
    for (const k of ['position', 'normal', 'aUv']) many.setAttribute(k, g.attributes[k]);
    many.instanceCount = shells;
    this.aura = L.add(new THREE.Mesh(many, L.shader(AURA_VERT, AURA_FRAG, { ...this.u, uShells: { value: shells } }, { side: THREE.BackSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })), 6.7);
    this.all = [this.body, this.below, this.aura];
    this.all.forEach((m) => { m.visible = false; m.rotation.order = 'YXZ'; });
    L.S.cast(this.body);
    this.ready = true;
  }

  // How much skin there is, so the stars can be spread evenly over it.
  measure(pos, normal, uv, tri, bitmap) {
    const n = (this.grid = 1024);
    const pen = Object.assign(document.createElement('canvas'), { width: n, height: n }).getContext('2d', { willReadFrequently: true });
    pen.drawImage(bitmap, 0, 0, n, n);
    this.ink = pen.getImageData(0, 0, n, n).data;
    const area = (this.area = new Float32Array(tri.length / 3));
    let sum = 0;
    const [a, b, d] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < area.length; i++) {
      a.fromArray(pos, tri[i * 3] * 3); b.fromArray(pos, tri[i * 3 + 1] * 3).sub(a); d.fromArray(pos, tri[i * 3 + 2] * 3).sub(a);
      const face = Math.hypot(((a.x * 3 + b.x + d.x) / 3 - this.head[0]) / this.head[2], ((a.y * 3 + b.y + d.y) / 3 - this.head[1]) / this.head[3]) < 1;
      area[i] = sum += (b.cross(d).length() / 2) * (face ? FINE : 1); // faces get more of them, and smaller
    }
    Object.assign(this, { skin: sum, pos, near: normal, uv, tri });
  }

  hide() { if (this.ready && this.on) { this.on = false; this.all.forEach((m) => (m.visible = false)); } }

  put(m, { come, gone, hue, still, water }) {
    this.on = true;
    const { u } = this;
    u.uCome.value = come;
    u.uGone.value = gone;
    u.uHue8.value = hue;
    u.uSize.value = m.size;
    u.uGain.value = m.lit ?? 1;
    u.uGild.value = 1 - still;
    for (const o of this.all) {
      o.position.set(m.x, m.y, m.z);
      o.rotation.set(m.nod, m.turn, m.tip);
      o.scale.setScalar(m.size);
      o.visible = true;
      o.updateMatrixWorld();
    }
    this.body.layers[come > 0.3 && gone < 0.7 ? 'enable' : 'disable'](1); // light has no shadow
    this.below.material.uniforms.uBelow.value = water;
    this.body.visible = this.aura.visible = come > 0.001 && gone < 0.999;
    this.below.visible = this.body.visible && water > 0.02;
  }
}

// ---------------------------------------------------------------- the stars

// Every star knows its place on this body and its place on the next. It lets go when the edge reaches it,
// goes up and round with all the others, and is on the new body just before the edge gets there.
const STAR_VERT = /* glsl */ `
attribute vec4 iA, iB, iNA, iNB, iInkA, iInkB;   // position is luck: three numbers nobody chose
uniform mat4 uFrom[9], uTo[9]; uniform vec4 uLook[2]; uniform vec2 uDot; uniform float uWay, uClock8, uKick, uHere, uPix, uShow8, uDip, uFlash; uniform vec2 uAge; uniform vec3 uWash, uWash2; uniform vec4 uFinger;
varying vec4 vC; varying vec2 vKind;
vec3 hue(float h) { return .5 + .5 * cos(6.2831853 * (h + vec3(0., .33, .67))); }
void main() {
  vec3 luck = position; int ia = int(iA.w + .5), ib = int(iB.w + .5); bool sky = ia > 7, up_ = ib > 7;
  float leave = uAge.x * (sky ? luck.x : iNA.w), land = 1. - uAge.y * (1. - (up_ ? luck.x : iNB.w)), k = clamp((uWay - leave) / (land - leave), 0., 1.), m = k * k * k * (k * (k * 6. - 15.) + 10.);
  float t = luck.x * 6.2831853, far = .12 + .75 * luck.y; vec3 off = vec3(far * cos(t), 1.4 + .8 * luck.z, far * sin(t) - .1);
  mat4 A = uFrom[sky ? 0 : ia], B = uTo[up_ ? 0 : ib];
  vec3 a = sky ? off : (A * vec4(iA.xyz / 32767., 1.)).xyz, b = up_ ? off : (B * vec4(iB.xyz / 32767., 1.)).xyz;
  vec3 na = sky ? vec3(0., 1., 0.) : normalize(mat3(A) * iNA.xyz), nb = up_ ? vec3(0., 1., 0.) : normalize(mat3(B) * iNB.xyz);
  float free = 4. * k * (1. - k), w = smoothstep(0., 1., free), fine = k < .5 ? iInkA.w : iInkB.w;
  vec3 n = normalize(mix(na, nb, step(.5, k)) + 1e-4), p = mix(a, b, m);
  // at home, but never quite still: a slow shimmer, and a few that have wandered off a little way
  float loose = step(.955, luck.z), breath = sin(uClock8 * 1.3 + luck.x * 40.) * sin(uClock8 * .9 + luck.y * 50.);
  p += n * (1. - w) * (.0022 * breath * fine + loose * fine * (.012 + .055 * luck.y * luck.y * (1. + .3 * breath)));
  // in between: three ribbons of light winding up round each other, a halo above them, and stardust
  float arm = floor(luck.x * 3.), up = fract(luck.z * 1.7 + k * .55), halo = step(.84, luck.y), dust = step(luck.y, .14);
  float ang = arm * 2.0944 + up * 7.5 - 4.4 * m - .45 * uClock8 + (fract(luck.x * 3.) - .5) * .55, r = .17 + .34 * sin(3.14159 * min(up * 1.06, 1.)) + (fract(luck.z * 7.) - .5) * .09, h = .06 + 1.18 * up;
  float round_ = t - .7 * uClock8 - 2. * m, ring = .36 + .07 * fract(luck.z * 9.); vec3 q = vec3(r * cos(ang), h, r * sin(ang) * .9 - .04);
  q = mix(q, vec3(ring * cos(round_), 1.24 + .012 * sin(round_ * 12. + uClock8 * 2.), ring * sin(round_) * .9 - .06), halo);
  q = mix(q, vec3((.15 + .70 * luck.z) * cos(round_), .1 + 1.4 * fract(luck.x * 5.), (.15 + .70 * luck.z) * sin(round_)), dust);
  p = mix(p, q, w * .90); p += .014 * free * vec3(sin(uClock8 * 1.9 + luck.x * 40.), cos(uClock8 * 1.5 + luck.y * 40.), sin(uClock8 * 1.7 + luck.z * 40.));
  vec3 f = p - uFinger.xyz; p += normalize(f + vec3(.0001)) * uFinger.w * exp(-dot(f, f) * 55.) * (.05 + .10 * luck.x);   // put a finger in, and they get out of the way

  vec3 v = normalize(cameraPosition - p); vec2 look = k < .5 ? uLook[0].xy : uLook[1].xy;
  vec3 ink = mix(iInkA.rgb, iInkB.rgb, smoothstep(.40, .80, k)); ink = pow(ink, vec3(1.15)); ink = max(mix(vec3(dot(ink, vec3(.3, .55, .15))), ink, 1.24), 0.);
  float key = max(dot(n, normalize(vec3(.35, .75, .62))), 0.), rim = pow(1. - max(dot(n, v), 0.), 3.);
  vec3 c = ink * (.86 + .24 * fract(luck.y * 13.)) * (vec3(1.05, .98, .88) * (.30 + .16 * n.y + .66 * key) + mix(uWash, uWash2, .5 + .5 * n.x) * .6 + uFlash * .5) + rim * mix(vec3(1., .78, .42), hue(look.x + p.y * .5 - uClock8 * .05), .6) * .30;
  float glint = step(.93, fract(luck.x * 91.7)) * pow(.5 + .5 * sin(uClock8 * (1.2 + 2. * luck.y) + luck.z * 60.), 6.);
  c += glint * mix(vec3(1., .88, .62), vec3(.62, .82, 1.), step(.5, luck.z)) * .9;
  vec3 gold = halo > .5 ? vec3(1., .84, .50) : arm < .5 ? vec3(1., .62, .20) : arm < 1.5 ? vec3(1., .42, .62) : vec3(.42, .70, 1.);
  c = mix(c, mix(ink * 1.2, gold, .55) * (.75 + .35 * uKick), w);
  float al = mix(mix(.92, .55, loose), .30, w);
  al *= mix(smoothstep(-.25, .05, dot(n, v)), 1., max(w, loose));                                      // not the ones on the far side
  al *= mix(mix(.34, 1., smoothstep(.5, .9, fine)), 1., w);                                          // thin over a face, so you can see who it is
  if (sky) al *= smoothstep(.02, .35, k); if (up_) al *= 1. - smoothstep(.5, .95, k);
  al *= smoothstep(0., .08, uHere * 1.1 - (k < .5 ? (sky ? 0. : iNA.w) : iNB.w));
  float size = mix(mix(uDot.x, uDot.y, m) * fine * mix(1., .7, loose), .0062 + .006 * step(.93, luck.z), w) * (.8 + .45 * luck.y) * (1. + 1.1 * glint);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  float px = size * uPix / gl_Position.w; al *= clamp(px / 1.4, .25, 1.); gl_PointSize = clamp(px, 1.4, 26.);
  gl_Position.z -= gl_Position.w * .0011;
  vC = vec4(c * uDip, al * uShow8); vKind = vec2(step(5.5, gl_PointSize), floor(33. + luck.z * 90.));
  if (al < .004) gl_Position = vec4(2., 2., 2., 1.);
}`;
const STAR_FRAG = /* glsl */ `
${TEXT}
varying vec4 vC; varying vec2 vKind;
void main() {
  vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q), a = smoothstep(1., .25, d);
  if (vKind.x > .5) { vec2 g = vec2(gl_PointCoord.x, 1. - gl_PointCoord.y); a = max(a * a * .55, glyph(vKind.y, g, dFdx(g), dFdy(g))); }   // the near ones turn out to be letters
  a *= vC.a; if (a < .01) discard;
  gl_FragColor = vec4(vC.rgb * a, a);
}`;
const BEAM_FRAG = /* glsl */ `
${TEXT}
uniform float uShow8, uBeam, uClock8; varying vec2 q; varying vec3 vN2, vV2;
void main() {
  float ray = .55 + .45 * sin(q.x * 62.8318 + uClock8 * .7 + 2. * sin(q.x * 25.13 - uClock8 * .5)), side = pow(abs(dot(normalize(vN2), normalize(vV2))), 1.6);
  vec2 cell = vec2(q.x * 96., q.y * 58. - uClock8 * 3.), t = text(cell, dFdx(cell), dFdy(cell), 877., .2);
  gl_FragColor = vec4(mix(vec3(1., .70, .30), vec3(1., .95, .82), q.y) * uBeam * side * ray * smoothstep(0., .12, q.y) * smoothstep(1., .35, q.y) * (.34 + 1.3 * t.x) * uDip * uShow8, 0.);
}`;

const PRIME = 7919;
const FINE = 4;

export class Stars {
  constructor(lila, count) {
    Object.assign(this, { lila, count });
    const b = (Kind, n, norm) => new THREE.BufferAttribute(new Kind(count * n), n, norm);
    const luck = b(Float32Array, 3);
    for (let i = 0; i < luck.array.length; i++) luck.array[i] = Math.random();
    // two of everything: where they are, and where they go next. Then the two change places.
    this.sets = [0, 1].map(() => ({ key: null, done: 0, spot: b(Int16Array, 4), way: b(Int8Array, 4, true), ink: b(Uint8Array, 4, true), dot: 0.008 }));
    const eye = () => Array.from({ length: 9 }, () => new THREE.Matrix4());
    this.u = { uFrom: { value: eye() }, uTo: { value: eye() }, uWay: { value: 0 }, uAge: { value: new THREE.Vector2(0.42, 0.42) }, uHere: { value: 1 }, uPix: { value: 900 }, uDot: { value: new THREE.Vector2(0.008, 0.008) }, uLook: { value: [new THREE.Vector4(), new THREE.Vector4()] } };
    const over = { depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
    const material = lila.shader(STAR_VERT, STAR_FRAG, this.u, over);
    this.clouds = [[0, 1], [1, 0]].map(([from, to]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', luck);
      for (const [end, s] of [['A', this.sets[from]], ['B', this.sets[to]]]) {
        g.setAttribute(`i${end}`, s.spot);
        g.setAttribute(`iN${end}`, s.way);
        g.setAttribute(`iInk${end}`, s.ink);
      }
      const cloud = lila.add(new THREE.Points(g, material), 6.8);
      cloud.visible = false;
      return cloud;
    });
    this.beam = { value: 0 };
    const light = { depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
    this.column = lila.add(new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.50, 2.3, 72, 1, true).translate(0, 1.15, -0.04), lila.shader('varying vec2 q; varying vec3 vN2, vV2; void main() { q = uv; vec4 w = modelMatrix * vec4(position, 1.); vN2 = normal; vV2 = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', BEAM_FRAG, { uBeam: this.beam }, { ...light, side: THREE.DoubleSide })), 6.75);
    this.column.visible = false;
  }

  // Give out the places for one story, some at a time so that nobody notices.
  deal(set, i, most) {
    const story = this.lila.stories[i];
    if (set.key !== i) {
      const cast = story ? Object.entries(story.cast).map(([name, at]) => ({ god: this.lila.gods[name], at })) : [];
      if (cast.some(({ god }) => !god.ready)) return false; // still on the way here
      let sum = 0;
      const share = cast.map(({ god, at }) => (sum += god.skin * at.size * at.size));
      Object.assign(set, { key: i, done: 0, cast, share: share.map((s) => s / sum), dot: 1.24 * Math.sqrt((sum || 1) / this.count) });
    }
    const { count } = this;
    if (set.done >= count) return true;
    const [first, end] = [set.done, Math.min(count, set.done + most)];
    const [spot, way, ink] = [set.spot.array, set.way.array, set.ink.array];
    for (let n = first; n < end; n++) {
      if (!set.cast.length) { spot[n * 4 + 3] = 8; ink.set([255, 220, 150, 128], n * 4); continue; }
      const place = (((n * PRIME) % count) + Math.random()) / count; // neighbours in the list are nowhere near each other
      let who = 0;
      while (who < set.share.length - 1 && place > set.share[who]) who++;
      const low = who ? set.share[who - 1] : 0;
      const { god, at } = set.cast[who];
      const { area, tri, pos, near, uv, grid } = god;
      const want = ((place - low) / (set.share[who] - low)) * god.skin;
      let [a, b] = [0, area.length - 1];
      while (a < b) { const c = (a + b) >> 1; if (area[c] < want) a = c + 1; else b = c; }
      let [r, s] = [Math.random(), Math.random()];
      if (r + s > 1) { r = 1 - r; s = 1 - s; }
      const [i0, i1, i2, q] = [tri[a * 3], tri[a * 3 + 1], tri[a * 3 + 2], 1 - r - s];
      const at3 = (list, k) => list[i0 * 3 + k] * q + list[i1 * 3 + k] * r + list[i2 * 3 + k] * s;
      const [x, y, z] = [at3(pos, 0), at3(pos, 1), at3(pos, 2)];
      spot[n * 4] = x * 32767; spot[n * 4 + 1] = Math.min(32767, y * 32767); spot[n * 4 + 2] = z * 32767; spot[n * 4 + 3] = who;
      way[n * 4] = at3(near, 0); way[n * 4 + 1] = at3(near, 1); way[n * 4 + 2] = at3(near, 2); way[n * 4 + 3] = 127 * edge(x, y, z, god.tall);
      const u = Math.min(grid - 1, ((uv[i0 * 2] * q + uv[i1 * 2] * r + uv[i2 * 2] * s) / 65535) * grid) | 0;
      const v = Math.min(grid - 1, ((uv[i0 * 2 + 1] * q + uv[i1 * 2 + 1] * r + uv[i2 * 2 + 1] * s) / 65535) * grid) | 0;
      const p = (v * grid + u) * 4;
      const lit = at.lit ?? 1;
      for (let k = 0; k < 3; k++) ink[n * 4 + k] = Math.min(255, god.ink[p + k] * lit);
      ink[n * 4 + 3] = Math.hypot((x - god.head[0]) / god.head[2], (y - god.head[1]) / god.head[3]) < 1 ? 255 / Math.sqrt(FINE) : 255;
    }
    set.done = end;
    for (const [list, size] of [[set.spot, 4], [set.way, 4], [set.ink, 4]]) { list.addUpdateRange(first * size, (end - first) * size); list.needsUpdate = true; }
    return end >= count;
  }

  // old, next: which stories. way: 0 is still the old one, 1 is all the new one.
  step(old, next, way, here, where) {
    const now = way >= 1 && next !== null ? next : old;
    let a = this.sets.find((s) => s.key === old);
    let b = next === null ? null : this.sets.find((s) => s.key === next);
    if (!a) { a = this.sets.find((s) => s !== b); if (b && way >= 1) a = null; else if (!this.deal(a, old, Infinity)) a = null; } else if (a.done < this.count) this.deal(a, old, Infinity);
    if (next !== null && !b) { b = this.sets.find((s) => s !== a); if (!this.deal(b, next, way > -0.1 ? Infinity : 5000)) b = null; } else if (b && b.done < this.count) this.deal(b, next, way > -0.1 ? Infinity : 5000);
    const { u } = this;
    let from = a ? this.sets.indexOf(a) : b ? 1 - this.sets.indexOf(b) : -1;
    u.uWay.value = clamp01(way);
    if (!b && way > 0) u.uWay.value = 0;
    if (!a) u.uWay.value = way >= 1 ? 1 : 0;
    this.clouds.forEach((c, i) => (c.visible = i === from && here > 0.004 && (a || way >= 1)));
    if (from < 0) return;
    u.uHere.value = here;
    // on a slow computer, fewer and bigger. They are in no order, so any part of them is still everybody
    const { pace = 0.016 } = this.lila;
    if (pace > 0.042) this.part = Math.max(0.3, (this.part ?? 1) - 0.004); else if (pace < 0.02) this.part = Math.min(1, (this.part ?? 1) + 0.001);
    const part = this.part ?? 1;
    this.clouds.forEach((c) => c.geometry.setDrawRange(0, Math.round(this.count * part)));
    u.uDot.value.set(a?.dot ?? 0.008, b?.dot ?? 0.008).multiplyScalar(1 / Math.sqrt(part));
    const { stories } = this.lila;
    u.uLook.value[0].x = stories[old]?.hue ?? 0.1;
    u.uLook.value[1].x = stories[next]?.hue ?? 0.1;
    where(stories[old], u.uFrom.value);
    where(stories[next], u.uTo.value);
    const gl = this.lila.S.gl;
    u.uPix.value = gl.getDrawingBufferSize(size).y * 0.5 * this.lila.S.camera.projectionMatrix.elements[5];
    this.beam.value = here * Math.sin(Math.PI * clamp01(way)) ** 1.5 * 0.8;
    this.column.visible = this.beam.value > 0.01;
    return now;
  }
}
const size = new THREE.Vector2();
const clamp01 = (v) => Math.min(1, Math.max(0, v));
export { TAU };
