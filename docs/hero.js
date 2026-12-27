// One man, and everything he ever wanted to try. He has joints, and a wardrobe.
import * as THREE from 'three';
import { TEXT, SKIN } from './glyphs.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = () => new THREE.Matrix4();
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Where he bends, standing with his arms out, in heights. x is to his own left, z is where he looks.
const AT = { waist: [0, 0.60, 0.015], neck: [0, 0.845, -0.005], shoulder: [0.118, 0.795, -0.030], elbow: [0.272, 0.790, -0.042], palm: [0.478, 0.778, -0.020], hip: [0.052, 0.500, 0.010], knee: [0.054, 0.275, -0.014], ankle: [0.048, 0.070, -0.030], toe: [0.056, 0.020, 0.065] };
const [HIPS, CHEST, HEAD, ARM, FORE, HAND, THIGH, SHIN, FOOT] = [0, 1, 2, 3, 5, 7, 9, 11, 13];
export const KIND = { shirt: 0, shorts: 1, skin: 3, hair: 5, boots: 8, feet: 10, helmet: 11, goggles: 12, mask: 13, regulator: 14, tank: 15, pack: 16, fins: 17 };

// What to wear. A colour covers what is there; nothing means his own.
const own = ['shirt', 'shorts', 'skin', 'hair', 'boots'];
export const WEAR = {
  camp: { on: own },
  swim: { on: ['shirt', 'shorts', 'skin', 'hair', 'feet'], shirt: [0.70, 0.41, 0.28] },
  surf: { on: ['shirt', 'shorts', 'skin', 'hair', 'feet'], shirt: [0.05, 0.06, 0.08], shorts: [0.95, 0.42, 0.10], arms: [0.05, 0.06, 0.08] },
  snow: { on: [...own.filter((k) => k !== 'hair'), 'helmet', 'goggles'], shirt: [0.95, 0.30, 0.06], arms: [0.95, 0.30, 0.06], shorts: [0.07, 0.10, 0.20], legs: [0.07, 0.10, 0.20], hands: [0.05, 0.05, 0.06], helmet: [0.92, 0.93, 0.95], goggles: [1.0, 0.55, 0.12] },
  bike: { on: [...own.filter((k) => k !== 'hair'), 'helmet', 'goggles'], shirt: [0.95, 0.95, 0.93], arms: [0.10, 0.45, 0.85], shorts: [0.08, 0.09, 0.12], legs: [0.08, 0.09, 0.12], hands: [0.9, 0.35, 0.08], helmet: [0.10, 0.45, 0.85], goggles: [0.1, 0.1, 0.12] },
  sail: { on: own, shirt: [0.92, 0.93, 0.95], arms: [0.92, 0.93, 0.95] },
  dive: { on: ['shirt', 'shorts', 'skin', 'hair', 'fins', 'mask', 'regulator', 'tank'], shirt: [0.045, 0.05, 0.065], arms: [0.045, 0.05, 0.065], shorts: [0.045, 0.05, 0.065], legs: [0.045, 0.05, 0.065], fins: [1.0, 0.72, 0.05], tank: [0.95, 0.75, 0.08], mask: [0.04, 0.10, 0.14] },
  sky: { on: [...own.filter((k) => k !== 'hair'), 'helmet', 'goggles', 'pack'], shirt: [0.95, 0.62, 0.08], arms: [0.10, 0.12, 0.16], shorts: [0.10, 0.12, 0.16], legs: [0.95, 0.62, 0.08], hands: [0.05, 0.05, 0.06], helmet: [0.95, 0.95, 0.95], goggles: [0.08, 0.10, 0.14], pack: [0.08, 0.09, 0.12] },
};
const FIELDS = ['shirt', 'shorts', 'arms', 'legs', 'hands', 'helmet', 'goggles', 'mask', 'tank', 'pack', 'fins', 'boots'];
const USUAL = { helmet: [0.9, 0.9, 0.9], goggles: [0.1, 0.1, 0.12], mask: [0.05, 0.08, 0.1], tank: [0.9, 0.75, 0.1], pack: [0.1, 0.1, 0.12], fins: [1, 0.7, 0.05] };

export const vert = (head) => /* glsl */ `
${head}
uniform mat4 uBone[15]; uniform float uOn[18];
attribute vec4 aBone; attribute float aKind; attribute vec2 aSheet;
varying vec3 vP, vN, vW, vWN; varying vec2 vSheet; varying float vKind, vPart;
void main() {
  int a = int(aBone.x + .5), b = int(aBone.y + .5); mat4 m = uBone[a] * (1. - aBone.z) + uBone[b] * aBone.z; vec4 w = modelMatrix * m * vec4(position, 1.);
  vP = position; vN = normal; vW = w.xyz; vWN = normalize(mat3(modelMatrix) * mat3(m) * normal); vSheet = aSheet; vKind = floor(aKind + .5); float z = aBone.z > .5 ? aBone.y : aBone.x; vPart = z < 2.5 ? z : z < 6.5 ? 3. : z < 8.5 ? 4. : 5.;
  gl_Position = uOn[int(vKind)] < .5 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * w;
}`;
export const frag = (head, lit) => /* glsl */ `
${TEXT}
${SKIN}
${head}
${lit}
uniform float uHere; uniform sampler2D uSheet; uniform vec4 uWear[${FIELDS.length}]; varying vec3 vP, vN, vW, vWN; varying vec2 vSheet; varying float vKind, vPart;
void main() {
  if (hidden(vW)) discard; if (uHere < .999 && h11(floor(gl_FragCoord.xy * .5)) * .75 + .25 * n11(vP.xy * 26.) > uHere * 1.02) discard; vec3 n = normalize(vWN), v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n; float k = vKind; vec2 t = skin(vP, vN, vec2(.030, .050), 951., .15);
  vec3 c = pow(texture2D(uSheet, vSheet).rgb, vec3(1.55)); float shine = .10; vec4 w = vec4(0.);
  if (k < .5) w = uWear[0]; else if (k < 1.5) w = uWear[1]; else if (k < 3.5) { shine = .16; w = vPart > 4.5 ? uWear[3] : vPart > 3.5 ? uWear[4] : vPart > 2.5 ? uWear[2] : vP.y < .82 ? uWear[0] * step(.05, abs(vP.x)) : vec4(0.); }
  else if (k > 7.5 && k < 8.5) w = uWear[11]; else if (k > 9.5 && k < 10.5) c = vec3(.62, .34, .22);
  else if (k > 10.5) { int i = int(k) - 11; w = k < 11.5 ? uWear[5] : k < 12.5 ? uWear[6] : k < 13.5 ? uWear[7] : k < 14.5 ? vec4(.05, .05, .06, 1.) : k < 15.5 ? uWear[8] : k < 16.5 ? uWear[9] : uWear[10]; shine = k < 13.5 ? .9 : .35; if (k > 14.5 && k < 16.5 && vP.z > -.045) w.rgb = vec3(.05, .05, .06); }
  if (w.a > .5) { float g = dot(c, vec3(.33)); c = w.rgb * (k < 5.5 ? .86 + .5 * clamp(g, 0., .5) : 1.); }
  vec3 all = (k > 10.5 && k < 11.5 ? coat(c, vW, vP, n, v) : shine_(c, vW, n, v, shine)) * (.80 + .42 * t.x); all = edge11(all, vW); gl_FragColor = vec4(film(all) * uDip, uShow11);
}`;

export async function load() {
  const at = (p) => new URL(p, import.meta.url).href;
  const [file, sheet] = await Promise.all([fetch(at('./models/hero.bin')).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`hero: ${r.status}`)))), new THREE.TextureLoader().loadAsync(at('./models/hero.jpg'))]);
  sheet.anisotropy = 4;
  const [count, many] = new Uint32Array(file, 0, 2);
  let p = 8;
  const take = (Kind, n) => { const a = new Kind(file.slice(p, p + n * Kind.BYTES_PER_ELEMENT)); p += n * Kind.BYTES_PER_ELEMENT; return a; };
  const [place, uv, way, bone, index] = [take(Int16Array, count * 4), take(Uint16Array, count * 2), take(Int8Array, count * 4), take(Uint8Array, count * 4), take(Uint16Array, many)];
  const g = new THREE.BufferGeometry();
  const set = (name, n, f) => { const a = new Float32Array(count * n); for (let i = 0; i < count; i++) for (let k = 0; k < n; k++) a[i * n + k] = f(i, k); g.setAttribute(name, new THREE.BufferAttribute(a, n)); };
  set('position', 3, (i, k) => place[i * 4 + k] / 30000);
  set('aKind', 1, (i) => place[i * 4 + 3]);
  set('normal', 3, (i, k) => way[i * 4 + k] / 127);
  set('aSheet', 2, (i, k) => uv[i * 2 + k] / 65535);
  set('aBone', 4, (i, k) => (k === 2 ? bone[i * 4 + 2] / 255 : bone[i * 4 + k]));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return { g, sheet };
}

// A set of axes along a limb, with its knee or elbow pointing the way of the pole.
const frame = (a, b, pole) => {
  const y = b.clone().sub(a).normalize();
  const z = pole.clone().addScaledVector(y, -pole.dot(y));
  if (z.lengthSq() < 1e-8) z.set(0.01, 0.02, 1).addScaledVector(y, -y.z);
  z.normalize();
  return M().makeBasis(V().crossVectors(y, z), y, z).setPosition(a);
};
const hinge = (from, to, a, b, pole, was, ease_) => { // was: which way it bent a moment ago. A joint does not jump to the other side
  const way = to.clone().sub(from);
  const far = clamp(way.length(), 0.03, (a + b) * 0.999);
  way.normalize();
  const side = pole.clone().addScaledVector(way, -pole.dot(way));
  if (side.lengthSq() < 1e-8) side.set(0.01, 0, 1);
  side.normalize();
  if (was && was.lengthSq() > 0.5) {
    const p = was.clone().addScaledVector(way, -was.dot(way));
    if (p.lengthSq() > 1e-6) { p.normalize(); const turn = Math.atan2(V().crossVectors(p, side).dot(way), p.dot(side)); side.copy(p.applyAxisAngle(way, turn * ease_)); }
  }
  was?.copy(side);
  const k = (a * a - b * b + far * far) / (2 * far);
  return [from.clone().addScaledVector(way, k).addScaledVector(side, Math.sqrt(Math.max(0, a * a - k * k))), from.clone().addScaledVector(way, far), side];
};
// the way out of the bend, seen from this half of the limb. However far it folds, there is always one
const fold = (a, b, c, side) => V().crossVectors(V().crossVectors(V().copy(c).sub(a), side), V().copy(b).sub(a));
const turnAt = (p, x, y, z) => M().makeTranslation(p.x, p.y, p.z).multiply(M().makeRotationFromEuler(new THREE.Euler(x, y, z, 'YXZ'))).multiply(M().makeTranslation(-p.x, -p.y, -p.z));
const REST = [1, -1].map((e) => {
  const [s, l, p, h, k, a, t] = ['shoulder', 'elbow', 'palm', 'hip', 'knee', 'ankle', 'toe'].map((n) => V(AT[n][0] * e, AT[n][1], AT[n][2]));
  return { s, l, p, h, k, a, t, up: s.distanceTo(l), low: l.distanceTo(p), thigh: h.distanceTo(k), shin: k.distanceTo(a), arm: frame(s, l, V(0, 0, -1)).invert(), fore: frame(l, p, V(0, 0, -1)).invert(), leg: frame(h, k, V(0, 0, 1)).invert(), calf: frame(k, a, V(0, 0, 1)).invert() };
});

// Only what he is wearing. The rest stays in the cupboard.
const cupboard = new Map();
const packed = (g, on) => {
  const key = [...on].sort().join();
  if (!cupboard.has(key)) {
    const worn = new Set(on.map((k) => KIND[k]));
    const [all, kind] = [g.index.array, g.attributes.aKind.array];
    const some = [];
    for (let i = 0; i < all.length; i += 3) if (worn.has(Math.round(kind[all[i]]))) some.push(all[i], all[i + 1], all[i + 2]);
    const slim = new THREE.BufferGeometry();
    for (const n in g.attributes) slim.setAttribute(n, g.attributes[n]);
    slim.setIndex(new THREE.BufferAttribute(new Uint16Array(some), 1));
    cupboard.set(key, slim);
  }
  return cupboard.get(key);
};

export class Hero {
  constructor({ g, sheet }, shader, head, lit, outfit = 'camp') {
    this.bones = Array.from({ length: 15 }, M);
    this.own = { uBone: { value: this.bones }, uOn: { value: new Float32Array(18) }, uWear: { value: FIELDS.map(() => new THREE.Vector4()) }, uSheet: { value: sheet }, uShow11: { value: 1 }, uHere: { value: 1 } };
    this.fade = 1;
    this.whole = g;
    this.mesh = new THREE.Mesh(g, shader(vert(head), frag(head, lit), this.own, { side: THREE.DoubleSide }));
    this.mesh.matrixAutoUpdate = false;
    this.wear(outfit);
  }

  wear(outfit, more = {}) {
    const o = { ...USUAL, ...(typeof outfit === 'string' ? WEAR[outfit] : outfit), ...more };
    this.own.uOn.value.fill(0);
    for (const k of o.on) this.own.uOn.value[KIND[k]] = 1;
    FIELDS.forEach((f, i) => (o[f] ? this.own.uWear.value[i].set(...o[f], 1) : this.own.uWear.value[i].set(0, 0, 0, 0)));
    this.mesh.geometry = packed(this.whole, o.on);
    return this;
  }

  // Everything in his own heights, from between his feet. Hands and feet are [his left, his right]; x is to his left, z is forward.
  pose({ at, h, turn = [0, 0, 0], order = 'YXZ', about = [0, 0, 0], ...how }) {
    // nobody changes shape between one frame and the next: every joint leaves from where it was
    const gap = (this.clock ?? 0) - (this.then ?? -9);
    const fresh = !this.now || gap < 0 || gap > 0.25;
    this.then = this.clock ?? 0;
    const soon = fresh ? 1 : 1 - Math.exp(-gap / 0.085);
    const want = { hips: [0, 0, 0], tilt: 0, lean: 0, side: 0, twist: 0, look: 0, nod: 0, point: 0, ...how };
    want.elbows ??= [[0.55, -0.7, -0.55], [-0.55, -0.7, -0.55]];
    want.knees ??= [[0.22, 0, 1], [-0.22, 0, 1]];
    want.feet = [0, 1].map((i) => { const f = how.feet?.[i] ?? REST[i].a.toArray(); return [f[0], f[1], f[2], f[3] ?? 0, f[4] ?? 0, f.length > 3 ? 1 : 0]; }); // the last one: is it standing on something
    const go = (a, b) => (typeof b === 'number' ? a + (b - a) * soon : b.map((v, i) => go(a[i], v)));
    if (fresh) { this.now = want; this.bends = REST.map(() => [V(), V()]); } else for (const n in want) this.now[n] = go(this.now[n], want[n]);
    const { hips, tilt, lean, side, twist, look, nod, point, hands, feet, elbows, knees } = this.now;
    const bends = this.bends;
    const { mesh, bones: B } = this;
    // turned about a point of his own, so that a somersault goes round his middle and not round his boots
    mesh.matrix.makeTranslation(at.x, at.y, at.z).multiply(M().makeScale(h, h, h)).multiply(M().makeTranslation(...about)).multiply(M().makeRotationFromEuler(new THREE.Euler(...turn, order))).multiply(M().makeTranslation(...about.map((v) => -v)));
    mesh.matrixWorld.copy(mesh.matrix);
    B[HIPS].makeTranslation(...hips).multiply(turnAt(V(...AT.hip.map((v, i) => (i ? v : 0))), tilt, 0, 0));
    B[CHEST].copy(B[HIPS]).multiply(turnAt(V(...AT.waist), lean, twist, side));
    B[HEAD].copy(B[CHEST]).multiply(turnAt(V(...AT.neck), nod, look, 0));
    const out = { hands: [], feet: [] };
    REST.forEach((R, i) => {
      const from = R.s.clone().applyMatrix4(B[CHEST]);
      const to = V(...hands[i]);
      const [elbow, palm, s1] = hinge(from, to, R.up, R.low, V(...elbows[i]), bends[i][0], soon);
      const lower = V().crossVectors(V().crossVectors(V().copy(palm).sub(from), s1), V().copy(palm).sub(elbow));
      B[ARM + i].copy(frame(from, elbow, fold(from, elbow, palm, s1))).multiply(R.arm);
      B[FORE + i].copy(frame(elbow, palm, lower)).multiply(R.fore);
      B[HAND + i].copy(B[FORE + i]);
      out.hands[i] = palm.applyMatrix4(mesh.matrixWorld);
      const hip = R.h.clone().applyMatrix4(B[HIPS]);
      const [knee, ankle, s2] = hinge(hip, V(feet[i][0], feet[i][1], feet[i][2]), R.thigh, R.shin, V(...knees[i]), bends[i][1], soon);
      B[THIGH + i].copy(frame(hip, knee, fold(hip, knee, ankle, s2))).multiply(R.leg);
      B[SHIN + i].copy(frame(knee, ankle, V().crossVectors(V().crossVectors(V().copy(ankle).sub(hip), s2), V().copy(ankle).sub(knee)))).multiply(R.calf);
      const loose = new THREE.Quaternion().setFromRotationMatrix(M().copy(B[SHIN + i]).multiply(M().makeRotationX(point))); // wherever the leg goes
      const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(feet[i][3], feet[i][4], 0, 'YXZ'));                    // or flat on something
      B[FOOT + i].compose(ankle, loose.slerp(flat, feet[i][5]), V(1, 1, 1)).multiply(M().makeTranslation(-R.a.x, -R.a.y, -R.a.z));
      out.feet[i] = ankle.applyMatrix4(mesh.matrixWorld);
    });
    return out;
  }
}
