// The three on the podium. One driver, jointed by hand, in three suits.
import * as THREE from 'three';
import { TEXT, SKIN } from './glyphs.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Where the joints are, standing still, in heights. The left side; the right one is its reflection.
const AT = { waist: [0, 0.596, 0], neck: [0, 0.846, 0], shoulder: [0.097, 0.783, -0.009], elbow: [0.178, 0.636, -0.012], palm: [0.240, 0.486, 0.009], hip: [0.046, 0.486, 0], knee: [0.058, 0.271, -0.014], ankle: [0.067, 0.059, -0.023] };
const [HIPS, CHEST, HEAD, ARM, FORE, HAND, THIGH, SHIN, FOOT] = [0, 1, 2, 3, 5, 7, 9, 11, 13];
const BONES = 15;
const joint = (name, e = 1) => V(AT[name][0] * e, AT[name][1], AT[name][2]);

const VERT = /* glsl */ `
uniform mat4 uBone[${BONES}];
attribute vec4 aBone; attribute float aKind; attribute vec2 aAt;
varying vec3 vP, vN, vW, vWN; varying vec2 vAt; varying float vKind;
void main() {
  mat4 m = uBone[int(aBone.x + .5)] * (1. - aBone.z) + uBone[int(aBone.y + .5)] * aBone.z;
  vec4 w = modelMatrix * m * vec4(position, 1.);
  vP = position; vN = normal; vW = w.xyz; vWN = normalize(mat3(modelMatrix) * mat3(m) * normal); vAt = aAt; vKind = aKind;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = (sky) => /* glsl */ `
${TEXT}
${SKIN}
${sky}
uniform sampler2D uSuit; uniform vec3 uPaint, uTrim; uniform vec3 uName;
varying vec3 vP, vN, vW, vWN; varying vec2 vAt; varying float vKind;
float name(vec2 p, float w, float h) {               // three letters, across the front or the back
  vec2 g = vec2(p.x / w + 1.5, p.y / h + .5); float i = clamp(floor(g.x), 0., 2.); vec2 q = vec2(g.x - i, g.y), dx = dFdx(p) / vec2(w, h), dy = dFdy(p) / vec2(w, h);
  float on = step(0., g.x) * step(g.x, 3.) * step(0., g.y) * step(g.y, 1.);
  return glyph(i < .5 ? uName.x : i < 1.5 ? uName.y : uName.z, clamp(q, 0., 1.), dx, dy) * on;
}
void main() {
  vec3 n = normalize(vWN), v = normalize(cameraPosition - vW), c = texture2D(uSuit, vAt).rgb;
  float red = clamp((c.r - max(c.g, c.b)) / max(c.r, .02) * 1.35, 0., 1.), blue = clamp((c.b - max(c.r, c.g)) * 3., 0., 1.);
  float cloth = step(vKind, .5), hat = step(2.5, vKind) * step(vKind, 3.5), glass = step(3.5, vKind);
  vec3 grey = pow(vec3(dot(c, vec3(.3, .5, .2))), vec3(1.35));
  vec3 col = mix(grey, uPaint * (.07 + .95 * pow(c.r, 2.1)), red); col = mix(col, uTrim * .5, blue * (1. - cloth));
  if (cloth > .5) {
    float f = 0.;
    if (vN.z > .25) f = name(vec2(vP.x, vP.y - .722), .043, .066);
    else if (vN.z < -.25) f = name(vec2(-vP.x, vP.y - .690), .046, .070);
    f *= step(.60, vP.y);
    col = mix(col, dot(uPaint, vec3(.35, .55, .1)) > .55 ? vec3(.03) : vec3(.95), f);
  }
  vec2 t = skin(vP, vN, vec2(.030, .050), 787., .3);  // cloth, but it is still writing
  vec3 lit = outside(vW, n), r = reflect(-v, n); float rim = pow(1. - max(dot(n, v), 0.), 3.);
  float fold = .80 + .30 * dot(n, normalize(vec3(-.55, .35, .75))) - .25 * smoothstep(.1, -.7, n.y);
  vec3 all = col * lit * (.74 + .50 * t.x) * fold * 1.42;
  all += (uSky7 + uLamps7 * .7 + uSun7) * (col * .5 + .06) * rim * (.7 + hat);
  float strip = smoothstep(.62, .80, r.y) + .5 * smoothstep(.10, .16, r.y) * smoothstep(.34, .28, r.y); // the lamps, in the lacquer
  all += (uSky7 * .6 + uLamps7 * .8 + uSun7) * strip * (hat * .30 + (1. - cloth) * (1. - hat) * .06);
  if (glass > .5) all = vec3(.012) + (uSky7 * .5 + uLamps7 * .7 + uSun7 * .7) * (strip * .55 + rim * .5) * mix(vec3(1.), uTrim + .2, .55) + t.x * .03;
  gl_FragColor = vec4(all * uDip, uShow7);
}`;

export async function load() {
  const at = (p) => new URL(p, import.meta.url).href;
  const [file, map] = await Promise.all([
    fetch(at('./models/driver.bin')).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`driver: ${r.status}`)))),
    new THREE.TextureLoader().loadAsync(at('./models/driver.jpg')),
  ]);
  map.anisotropy = 4;
  const [count, many] = new Uint32Array(file, 0, 2);
  let p = 8;
  const take = (Kind, n) => { const a = new Kind(file.slice(p, p + n * Kind.BYTES_PER_ELEMENT)); p += n * Kind.BYTES_PER_ELEMENT; return a; };
  const place = take(Int16Array, count * 4), uv = take(Uint16Array, count * 2), normal = take(Int8Array, count * 4), bone = take(Uint8Array, count * 4), index = take(Uint16Array, many);
  const g = new THREE.BufferGeometry();
  const set = (name, n, f) => { const a = new Float32Array(count * n); for (let i = 0; i < count; i++) for (let k = 0; k < n; k++) a[i * n + k] = f(i, k); g.setAttribute(name, new THREE.BufferAttribute(a, n)); };
  set('position', 3, (i, k) => place[i * 4 + k] / 30000);
  set('aKind', 1, (i) => place[i * 4 + 3]);
  set('normal', 3, (i, k) => normal[i * 4 + k] / 127);
  set('aAt', 2, (i, k) => uv[i * 2 + k] / 65535);
  set('aBone', 4, (i, k) => (k === 2 ? bone[i * 4 + 2] / 255 : bone[i * 4 + k]));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return { g, map };
}

// A set of axes along a limb, with its knee or elbow pointing the way of the pole.
const frame = (a, b, pole) => {
  const y = b.clone().sub(a).normalize();
  const z = pole.clone().addScaledVector(y, -pole.dot(y)).normalize();
  return new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z).setPosition(a);
};
// Two bones and a hinge.
const bend = (from, to, a, b, pole) => {
  const way = to.clone().sub(from);
  const far = clamp(way.length(), 0.03, (a + b) * 0.998);
  way.normalize();
  const side = pole.clone().addScaledVector(way, -pole.dot(way)).normalize();
  const k = (a * a - b * b + far * far) / (2 * far);
  return [from.clone().addScaledVector(way, k).addScaledVector(side, Math.sqrt(Math.max(0, a * a - k * k))), from.clone().addScaledVector(way, far), side];
};
const about = (p, x, y, z) => new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, 'YXZ'))).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));

const REST = [1, -1].map((e) => {
  const [s, l, p, h, k, a] = ['shoulder', 'elbow', 'palm', 'hip', 'knee', 'ankle'].map((n) => joint(n, e));
  return { s, l, p, h, k, a, up: s.distanceTo(l), low: l.distanceTo(p), thigh: h.distanceTo(k), shin: k.distanceTo(a), arm: frame(s, l, V(0, 0, -1)).invert(), fore: frame(l, p, V(0, 0, -1)).invert(), leg: frame(h, k, V(0, 0, 1)).invert(), calf: frame(k, a, V(0, 0, 1)).invert() };
});

export class Driver {
  constructor({ g, map }, shader, sky, { paint, trim, name }) {
    this.bones = Array.from({ length: BONES }, () => new THREE.Matrix4());
    const ink = V(...[0, 1, 2].map((i) => name.charCodeAt(i)));
    this.mesh = new THREE.Mesh(g, shader(VERT, FRAG(sky), { uBone: { value: this.bones }, uSuit: { value: map }, uPaint: { value: V(...paint) }, uTrim: { value: V(...trim) }, uName: { value: ink } }));
  }

  // Hands are [left, right] from where the camera is, in heights: right, up, forward. Gives back where the palms are, in the room.
  pose({ at, h, face = 0, hands, lean = 0, sway = 0, twist = 0, crouch = 0, tuck = 0, look = 0, nod = 0, tilt = 0, wide = 0 }) {
    const { mesh, bones: B } = this;
    mesh.position.copy(at); mesh.rotation.set(0, face, 0); mesh.scale.setScalar(h); mesh.updateMatrixWorld();
    B[HIPS].makeTranslation(sway * 0.35, -crouch, -lean * 0.12);
    B[CHEST].copy(B[HIPS]).multiply(about(joint('waist'), lean, twist, -sway));
    B[HEAD].copy(B[CHEST]).multiply(about(joint('neck'), nod - lean * 0.6, look - twist * 0.6, tilt + sway * 0.6));
    const out = [];
    REST.forEach((R, i) => {
      const e = i ? -1 : 1;
      const from = R.s.clone().applyMatrix4(B[CHEST]);
      const to = V(...hands[i ? 0 : 1]);
      const high = clamp((to.y - 0.80) * 4);
      const [elbow, palm, side] = bend(from, to, R.up, R.low, V(e * (0.75 + 0.5 * high), -0.75 + 0.5 * high, -0.45));
      B[ARM + i].copy(frame(from, elbow, side)).multiply(R.arm);
      B[FORE + i].copy(frame(elbow, palm, side)).multiply(R.fore);
      B[HAND + i].copy(B[FORE + i]);
      out[i ? 0 : 1] = palm.applyMatrix4(mesh.matrixWorld);
      const hip = R.h.clone().applyMatrix4(B[HIPS]);
      const foot = R.a.clone().add(V(e * wide, tuck * (0.16 + 0.05 * e), -0.06 * tuck));
      const [knee, ankle, fore] = bend(hip, foot, R.thigh, R.shin, V(e * 0.18, 0, 1));
      B[THIGH + i].copy(frame(hip, knee, fore)).multiply(R.leg);
      B[SHIN + i].copy(frame(knee, ankle, fore)).multiply(R.calf);
      B[FOOT + i].makeTranslation(ankle.x - R.a.x, ankle.y - R.a.y, ankle.z - R.a.z);
      if (tuck > 0) B[FOOT + i].multiply(about(R.a, 0.5 * tuck, 0, 0));
    });
    return out;
  }
}
