// The panther's bones. Reads the model, and turns a pose ("low, looking left, this foot there") into 46 joints.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Q = () => new THREE.Quaternion();
const clamp = (x, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, x));

export async function loadPanther() {
  const at = (file) => new URL(file, import.meta.url).href;
  const [file, picture] = await Promise.all([
    fetch(at('./models/panther.bin')).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('panther: ' + r.status)))),
    new THREE.TextureLoader().loadAsync(at('./models/panther.jpg')),
  ]);
  const long = new DataView(file).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long)));
  const part = (name, Kind) => {
    const [from, size] = head.parts[name];
    return new Kind(file.slice(4 + long + from, 4 + long + from + size));
  };
  const packed = part('position', Uint16Array);
  const position = Float32Array.from(packed, (v, i) => head.low[i % 3] + (v / 65535) * (head.high[i % 3] - head.low[i % 3]));
  const g = new THREE.BufferGeometry();
  const four = part('normal', Int8Array);
  const n = head.vertices;
  const normal = new Float32Array(n * 3);
  const eye = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) normal[i * 3 + k] = four[i * 4 + k] / 127;
    eye[i] = four[i * 4 + 3] > 0 ? 1 : 0;
  }
  const weights = part('weights', Uint8Array);
  const weight = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const sum = weights[i * 4] + weights[i * 4 + 1] + weights[i * 4 + 2] + weights[i * 4 + 3] || 1;
    for (let k = 0; k < 4; k++) weight[i * 4 + k] = weights[i * 4 + k] / sum;
  }
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(part('uv', Uint16Array), (v) => v / 65535), 2));
  g.setAttribute('aEye', new THREE.BufferAttribute(eye, 1));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(part('joints', Uint8Array)), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
  g.setIndex(new THREE.BufferAttribute(part('index', Uint16Array), 1));
  picture.flipY = false;
  picture.generateMipmaps = true;
  picture.minFilter = THREE.LinearMipmapLinearFilter;
  picture.anisotropy = 4;
  const model = { geometry: g, picture, bones: head.bones.map((b) => ({ ...b, at: V(...b.at) })), order: head.order };
  return smoothTail(model);
}

const TIP = V(-0.031, 0.02, -1.262); // the end of the tail, and of the nose
const NOSE = V(-0.024, 0.66, 0.765);
const LEFT = V(1, 0, 0);

// The model has six bones of tail, and six bones have corners. Give it a rope instead:
// many short joints, and every bit of skin hung between the two nearest.
export const TAIL = 24;
function smoothTail(model) {
  const { bones, geometry } = model;
  const id = (name) => bones.findIndex((b) => b.name === name);
  const old = [1, 2, 3, 4, 5, 6].map((k) => id(`Bone00${k}`));
  const line = new THREE.CatmullRomCurve3([...old.map((i) => bones[i].at), TIP], false, 'centripetal');
  const spots = line.getSpacedPoints(TAIL);
  const first = bones.length;
  for (let k = 0; k < TAIL; k++) bones.push({ name: `T${k}`, parent: k ? first + k - 1 : id('Pelvis'), at: spots[k].clone() });
  model.order = [...model.order, ...Array.from({ length: TAIL }, (_, k) => first + k)];
  if (!geometry) return model;
  const { position, skinIndex, skinWeight } = geometry.attributes;
  const p = V(0, 0, 0);
  const gap = V(0, 0, 0);
  for (let v = 0; v < position.count; v++) {
    const kept = [];
    let mine = 0;
    for (let c = 0; c < 4; c++) {
      const [i, w] = [skinIndex.getComponent(v, c), skinWeight.getComponent(v, c)];
      if (old.includes(i)) mine += w;
      else if (w > 0) kept.push([i, w]);
    }
    if (mine < 0.001) continue;
    p.fromBufferAttribute(position, v);
    // how far along the rope this bit of skin is
    let [best, at] = [Infinity, 0];
    for (let k = 0; k < TAIL; k++) {
      gap.copy(spots[k + 1]).sub(spots[k]);
      const u = clamp(p.clone().sub(spots[k]).dot(gap) / gap.lengthSq(), 0, 1);
      const d = p.distanceTo(spots[k].clone().addScaledVector(gap, u));
      if (d < best) [best, at] = [d, k + u];
    }
    at = clamp(at - 0.5, 0, TAIL - 1);
    const k = Math.min(TAIL - 2, Math.floor(at));
    const list = [...kept.sort((a, b) => b[1] - a[1]).slice(0, 2), [first + k, mine * (1 - (at - k))], [first + k + 1, mine * (at - k)]];
    const sum = list.reduce((a, [, w]) => a + w, 0);
    for (let c = 0; c < 4; c++) {
      skinIndex.setComponent(v, c, list[c]?.[0] ?? 0);
      skinWeight.setComponent(v, c, (list[c]?.[1] ?? 0) / sum);
    }
  }
  return model;
}
export const rope = smoothTail;
const LEGS = {
  LH: ['L Thigh', 'L Calf', 'L HorseLink', 'L Foot'],
  RH: ['R Thigh', 'R Calf', 'R HorseLink', 'R Foot'],
  LF: ['L UpperArm', 'L Forearm', 'L Hand', 'L Finger0'],
  RF: ['R UpperArm', 'R Forearm', 'R Hand', 'R Finger0'],
};

export class Rig {
  constructor({ bones, order }) {
    this.bones = bones;
    this.order = order;
    this.id = Object.fromEntries(bones.map((b, i) => [b.name, i]));
    this.p = bones.map((b) => b.at.clone());
    this.q = bones.map(Q);
    this.skeleton = new THREE.Skeleton(
      bones.map(() => Object.assign(new THREE.Bone(), { matrixAutoUpdate: false, matrixWorldAutoUpdate: false })),
      bones.map(() => new THREE.Matrix4()),
    );
    this.skeleton.computeBoneTexture();
    this.long = (a, b) => bones[this.id[a]].at.distanceTo(bones[this.id[b]].at);
  }

  // Carry a bone along with its parent.
  follow(i) {
    const { bones, p, q } = this;
    const up = bones[i].parent;
    if (up < 0) return;
    p[i].copy(bones[i].at).sub(bones[up].at).applyQuaternion(q[up]).add(p[up]);
    q[i].copy(q[up]);
  }

  // Turn a bone until the far end of it points where it should, twisting as little as possible.
  aim(i, tip, want) {
    const now = tip.clone().sub(this.bones[i].at).applyQuaternion(this.q[i]).normalize();
    this.q[i].premultiply(Q().setFromUnitVectors(now, want.clone().normalize()));
  }

  solve(pose) {
    const { bones, order, id, p, q } = this;
    const turn = (nose, yaw, roll) => Q().setFromEuler(new THREE.Euler(nose, yaw, roll, 'YXZ'));
    const hips = pose.nose + 0.34 * pose.arch;
    const chest = pose.nose - 0.34 * pose.arch;
    const back = { Spine: 0.2, Spine1: 0.45, Spine2: 0.75, Spine3: 1 };
    const neck = { Neck: 0.45, Neck1: 0.85, Neck2: 1 };
    const root = turn(hips, pose.sway, pose.roll);
    const trunk = turn(chest, -pose.sway, -pose.roll);
    const throat = turn(chest + pose.neck, -0.5 * pose.sway + 0.55 * pose.glance, 0);
    const face = turn(pose.look, pose.glance, 0);
    const limbs = {};
    p[order[0]].copy(bones[order[0]].at);
    q[order[0]].copy(root);
    for (const i of order) {
      const { name } = bones[i];
      this.follow(i);
      if (name === 'Bip001' || name === 'Pelvis') q[i].copy(root);
      else if (back[name]) q[i].copy(root).slerp(trunk, back[name]);
      else if (neck[name]) q[i].copy(trunk).slerp(throat, neck[name]);
      else if (name === 'Head') q[i].copy(face);
    }
    // the middle of the back is what stays put
    const mid = id.Spine2;
    const move = bones[mid].at.clone().add(V(0, pose.lift, 0)).sub(p[mid]);
    for (const v of p) v.add(move);

    // shoulder blades: they slide forward with the leg, and rise when it takes the weight
    for (const [leg, side] of [['LF', 'L'], ['RF', 'R']]) {
      const i = id[`${side} Clavicle`];
      const f = pose.feet[leg];
      p[i].y += 0.020 * f.load;
      const joint = bones[id[`${side} UpperArm`]].at;
      const want = joint.clone().sub(bones[i].at).applyQuaternion(q[i]).add(V(0, 0, f.slide));
      this.aim(i, joint, want);
      this.follow(id[`${side} UpperArm`]);
    }
    for (const [leg, names] of Object.entries(LEGS)) limbs[leg] = this.leg(names, pose.feet[leg], leg[1] === 'H');
    // the tail: one curve, sampled where the joints are
    const level = turn(0.35 * pose.nose, 0, 0);
    for (let k = 0; k < TAIL; k++) {
      const i = id[`T${k}`];
      this.follow(i);
      const [a, w] = [pose.tail(k / (TAIL - 1)), pose.swing(k / (TAIL - 1))];
      this.aim(i, k < TAIL - 1 ? bones[id[`T${k + 1}`]].at : TIP, V(Math.sin(w) * Math.cos(a), Math.sin(a), -Math.cos(w) * Math.cos(a)).applyQuaternion(level));
    }
    return this;
  }

  leg([top, mid, low, foot], f, hind) {
    const { bones, id, p, q } = this;
    const [a, b, c, d] = [id[top], id[mid], id[low], id[foot]];
    this.follow(a);
    const [one, two, three] = [this.long(top, mid), this.long(mid, low), this.long(low, foot)];
    const rest = bones[d].at;
    const heel = V(0, f.heel[1], f.heel[0]).normalize().multiplyScalar(three);
    // feet fall almost on one line, under the middle of the cat
    const x = -0.024 + (rest.x + 0.024) * 0.8;
    const ball = f.ball ? V(x, rest.y + f.ball[1], f.ball[0]) : V(x, p[a].y + f.reach[1], p[a].z + f.reach[0]);
    if (f.dry) {
      const h = ball.y - rest.y; // on the water, never through it
      ball.y = rest.y + 0.5 * (h + Math.hypot(h, 0.02)) - 0.004;
    }
    const ankle = ball.clone().add(heel);
    const way = ankle.clone().sub(p[a]);
    const far = clamp(way.length(), Math.abs(one - two) + 0.004, one + two - 0.002);
    way.normalize();
    const pole = V(0, 0, hind ? 1 : -1);
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    const along = (one * one - two * two + far * far) / (2 * far);
    const knee = p[a].clone().addScaledVector(way, along).addScaledVector(pole, Math.sqrt(Math.max(0, one * one - along * along)));
    const end = p[a].clone().addScaledVector(way, far);
    this.aim(a, bones[b].at, knee.clone().sub(p[a]));
    this.follow(b);
    this.aim(b, bones[c].at, end.clone().sub(p[b]));
    this.follow(c);
    this.aim(c, bones[d].at, heel.clone().negate());
    this.follow(d);
    q[d].setFromAxisAngle(LEFT, f.toes);
    for (const i of this.order) {
      let up = bones[i].parent;
      if (up === d || (up >= 0 && bones[up].parent === d)) this.follow(i);
    }
    return p[d].distanceTo(ball);
  }

  // Anything hanging off a bone that has moved since.
  settle() {
    const { bones, order, id } = this;
    const own = (this.own ??= new Set(['Bip001', 'Pelvis', 'Spine', 'Spine1', 'Spine2', 'Spine3', 'Neck', 'Neck1', 'Neck2', 'Head', 'L Clavicle', 'R Clavicle', ...Object.values(LEGS).flat(), ...Array.from({ length: TAIL }, (_, k) => `T${k}`)].map((n) => id[n])));
    for (const i of order) if (!own.has(i) && bones[i].parent >= 0) this.follow(i);
    return this;
  }

  // Part of the way from this pose to that one.
  mix(other, k) {
    this.p.forEach((v, i) => v.lerp(other.p[i], k));
    this.q.forEach((v, i) => v.slerp(other.q[i], k));
    return this;
  }

  // Stand it in the room.
  place(room) {
    const m = new THREE.Matrix4();
    const one = V(1, 1, 1);
    this.room = room;
    this.skeleton.bones.forEach((bone, i) => {
      const at = this.bones[i].at.clone().negate().applyQuaternion(this.q[i]).add(this.p[i]);
      bone.matrixWorld.multiplyMatrices(room, m.compose(at, this.q[i], one));
    });
    this.skeleton.update();
  }

  // Where some point of the resting body is now.
  point(name, rest) {
    const i = this.id[name];
    return (rest ?? this.bones[i].at).clone().sub(this.bones[i].at).applyQuaternion(this.q[i]).add(this.p[i]).applyMatrix4(this.room);
  }
  nose() {
    return this.point('Head', NOSE);
  }
  tip() {
    return this.point(`T${TAIL - 1}`, TIP);
  }
}
