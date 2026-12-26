// Everything in the room knows where your finger is.
// A small light follows it, the letters underneath wake up, and things do what things do when they are touched.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TOP = -0.25; // the desk
const near01 = (v) => Math.min(1, Math.max(0, v));

// Push it, and it comes back. Then it overshoots, and comes back again.
class Spring {
  constructor(stiff = 170, drag = 8) {
    this.x = this.v = 0;
    this.stiff = stiff;
    this.drag = drag;
  }

  step(dt, to = 0) {
    for (let left = Math.min(dt, 0.05); left > 1e-5; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      this.v += (-this.stiff * (this.x - to) - this.drag * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

export class Touch {
  constructor(S) {
    this.S = S;
    this.eye = new THREE.Vector2(9, 9); // on the canvas, -1 to 1
    this.want = 0;
    this.here = 0; // how much of a finger there is
    this.busy = 0; // how lively it has been
    this.point = V(0, TOP, 0);
    this.glow = V(0, TOP, 0);
    this.ray = new THREE.Raycaster();
    this.things = [];
    this.over = null;
    this.ping = 9;
    this.lean = [new Spring(60, 9), new Spring(60, 9)];
    // on the record: where, how fast, and is it there at all?
    this.record = { x: 0, y: 0, vx: 0, vy: 0, w: 0 };
    this.furnish();
  }

  // One thing: where it is, how big (half), how springy, and what it does.
  // k is the spring, o is how long you have been there, from 0 to 1.
  thing(name, at, half, act, { push = 5, stiff, drag, keen = 0.5 } = {}) {
    const box = new THREE.Box3(V(...at.map((v, i) => v - half[i])), V(...at.map((v, i) => v + half[i])));
    this.things.push({ name, box, act, push, keen, spring: new Spring(stiff, drag), o: 0 });
  }

  furnish() {
    const { S } = this;
    const { cabinets, cup, tape, reels, loose, book, pen, buds, frame } = S.props;
    const abs = Math.abs;
    // the speakers jump, and so do their cones
    cabinets.forEach((g, i) => this.thing('speaker', [g.position.x, 0.16, -1.66], [0.3, 0.42, 0.26], (k, o, dt, now) => {
      g.position.y = TOP + 0.035 * Math.max(0, k);
      g.rotation.z = 0.02 * k;
      S.cones.forEach((c, n) => n >> 1 === i && (c.extra = 0.9 * k + 0.35 * o * Math.sin(now * 38)));
    }));
    // coffee, nearly over
    this.thing('cup', [-1.52, -0.1, 0.84], [0.2, 0.17, 0.2], (k, o) => {
      cup.rotation.set(0.05 * k, 0, 0.09 * k);
      S.gust = o;
    }, { stiff: 230, drag: 6 });
    // the tape winds itself on
    this.thing('tape', [1.55, -0.21, -0.02], [0.17, 0.05, 0.17], (k, o, dt) => {
      tape.position.y = TOP + 0.05 * abs(k);
      tape.rotation.y = 0.9 + 0.16 * k;
      for (const r of reels) r.rotation.y -= dt * 9 * o;
    });
    // the loose record comes out of the pile, spinning
    let turn = 0;
    this.thing('pile', [1.9, -0.17, -0.48], [0.38, 0.09, 0.38], (k, o, dt) => {
      turn += dt * 5 * o;
      loose.position.set(-0.17 - 0.09 * o, 0.145 + 0.045 * o + 0.012 * k, 0.13 + 0.05 * o);
      loose.rotation.set(0.05 * o, 0.3 + turn, 0.02 + 0.05 * o);
    }, { push: 3 });
    // the pen rolls
    this.thing('book', [1.86, -0.2, 0.52], [0.3, 0.07, 0.4], (k, o) => {
      book.position.y = TOP + 0.022 * abs(k);
      book.rotation.y = -0.24 + 0.05 * k;
      pen.position.x = 0.05 - 0.11 * k;
    }, { push: 4, stiff: 90, drag: 5 });
    // earphones, tickled
    buds.forEach((b) => {
      const [p, r] = [b.position.clone(), b.rotation.clone()];
      this.thing('bud', p.toArray(), [0.07, 0.07, 0.07], (k) => {
        b.position.y = p.y + 0.022 * abs(k);
        b.rotation.set(r.x + 0.4 * k, r.y, r.z + 0.3 * k);
      }, { stiff: 260, drag: 6, push: 8 });
    });
    // a crooked picture
    this.thing('frame', [-1.72, 0.94, -2.22], [0.34, 0.45, 0.04], (k) => (frame.rotation.z = 0.11 * k), { stiff: 42, drag: 1.7, push: 2.4 });
    // leaves
    this.thing('plant', [-1.02, 0.42, -1.45], [0.42, 0.5, 0.4], (k, o) => (S.shared.uRustle.value = 0.5 * abs(k) + 0.6 * o), { stiff: 60, drag: 2.6, keen: 1.6 });
    this.thing('pot', [-1.02, -0.07, -1.5], [0.23, 0.2, 0.23], (k) => (S.props.pot.rotation.z = 0.05 * k), { stiff: 200, drag: 5 });
    // the amp: valves flare, one at a time, and the needles come to have a look
    S.valves.forEach((v, i) => i % 2 || this.thing('valve', [v.position.x, 0.29, -1.68], [0.075, 0.14, 0.08], (k, o) => {
      v.material.uniforms.uWarm.value = 1.5 * o + 0.4 * abs(k);
      v.position.y = 0.29 + 0.012 * k;
      S.valves[i + 1].scale.setScalar(0.5 + 0.45 * o);
    }));
    this.thing('amp', [-0.12, -0.035, -1.62], [0.76, 0.22, 0.32], (k, o) => (S.peek = [o, near01((this.point.x + 0.62) / 1.02)]));
    // the lamp
    this.thing('lamp', S.shared.uMoon.value.toArray(), [0.2, 0.2, 0.2], (k, o) => {
      S.globe.uniforms.uWarm.value = 0.42 * o + 0.10 * abs(k);
    });
    // the arm: careful
    this.thing('arm', [0.95, 0.12, -0.2], [0.16, 0.13, 0.66], (k, o) => (S.nudge = [0.018 * o + 0.010 * abs(k), 0.030 * k]), { stiff: 320, drag: 9, push: 7 });
    // buttons
    this.thing('power', [-0.83, -0.02, 0.86], [0.06, 0.05, 0.06], (k, o) => {
      S.power.position.y = -0.016 * o;
      S.power.material.uniforms.uWarm.value = o;
    });
    S.knobs.forEach((m) => this.thing('knob', m.position.toArray(), [0.05, 0.05, 0.05], (k, o, dt) => {
      m.rotation.y += dt * 5 * o;
      m.position.y = -0.03 + 0.012 * abs(k);
    }));
    // the shelf: like running a finger along the spines
    const shelf = new Spring(120, 14);
    this.thing('shelf', [2.4, 1.02, -2.05], [3.0, 0.42, 0.16], (k, o, dt) => S.shared.uShelf.value.set(shelf.x + this.point.x, o, 0) && shelf.step(dt), { push: 0 });
  }

  move(x, y) {
    if (this.want) this.busy = Math.min(1.4, this.busy + 5 * Math.hypot(x - this.eye.x, y - this.eye.y));
    this.eye.set(x, y);
    this.want = 1;
    this.until = null;
  }

  leave() {
    this.want = 0;
  }

  // A tap goes through the whole room, once.
  press(x, y, finger) {
    this.move(x, y);
    this.ping = 0;
    this.jolt = true;
    this.until = finger ? 1.1 : null; // there is no hovering on glass
  }

  find() {
    const { S, ray } = this;
    ray.setFromCamera(this.eye, S.camera);
    const { origin: o, direction: d } = ray.ray;
    let [best, what] = [Infinity, null];
    const at = V(0, 0, 0);
    for (const t of this.things) {
      if (t.name === 'frame' && !S.props.frame.visible) continue;
      if (!ray.ray.intersectBox(t.box, at)) continue;
      const far = at.distanceTo(o);
      if (far < best) [best, what] = [far, t];
    }
    // and whatever is flat: the record, the deck, the desk, the wall
    const flat = (y) => (d.y < 0 ? (y - o.y) / d.y : Infinity);
    const spot = (far) => o.clone().addScaledVector(d, far);
    let name = what?.name ?? null;
    const try_ = (far, called, inside) => {
      if (far > 0 && far < best && inside(spot(far))) [best, what, name] = [far, null, called];
    };
    try_(flat(0.006), 'record', (p) => Math.hypot(p.x, p.z) < 1.03);
    try_(flat(-0.05), 'deck', (p) => Math.abs(p.x - 0.08) < 1.21 && Math.abs(p.z + 0.03) < 1.17);
    try_(flat(TOP), 'desk', (p) => p.z > -2.25);
    try_((-2.24 - o.z) / d.z, 'wall', () => true);
    return { thing: what, name, at: Number.isFinite(best) ? spot(best) : this.point };
  }

  step(dt, now) {
    const { S } = this;
    const u = S.shared;
    if (this.until !== null && this.until !== undefined && (this.until -= dt) < 0) this.leave();
    this.here += (this.want - this.here) * Math.min(1, dt * (this.want ? 9 : 4));
    this.busy *= Math.exp(-dt * 2.2);
    const was = this.point.clone();
    const { thing, name, at } = this.here > 0.01 ? this.find() : { thing: null, name: null, at: this.point };
    this.point.copy(at);
    // the light hangs a little way off whatever it is over, and takes a moment to catch up
    const hang = at.clone().addScaledVector(S.camera.position.clone().sub(at).normalize(), 0.15);
    this.glow.lerp(hang, this.here < 0.1 ? 1 : Math.min(1, dt * 16));
    u.uFinger.value.set(...this.glow.toArray(), this.here);
    const px = u.uRes.value;
    this.ping += dt;
    u.uTouch.value.set((this.eye.x * 0.5 + 0.5) * px.x, (this.eye.y * 0.5 + 0.5) * px.y, 0.115 * px.y, S.calm ? 0 : this.here * (0.45 + 0.55 * Math.min(1, this.busy)));
    u.uPing.value.set(u.uTouch.value.x, u.uTouch.value.y, this.ping, S.calm ? 0 : Math.max(0, 1 - this.ping / 1.3) ** 2);

    for (const t of this.things) {
      const on = t === thing && this.want > 0;
      if (on && !t.on && !S.calm) t.spring.v += t.push * (at.x > t.box.min.x + (t.box.max.x - t.box.min.x) / 2 ? -1 : 1);
      if (on && !S.calm) t.spring.v += t.push * t.keen * this.busy * dt * 6 * Math.sin(now * 23);
      if (on && this.jolt) t.spring.v += t.push * 1.6;
      t.on = on;
      t.o += ((on ? 1 : 0) - t.o) * Math.min(1, dt * (on ? 8 : 4));
      if (t.o < 0.001 && Math.abs(t.spring.x) + Math.abs(t.spring.v) < 0.002) {
        if (t.still) continue; // nothing has touched it for a while
        t.o = t.spring.x = t.spring.v = 0;
        t.still = true;
      } else t.still = false;
      t.act(t.spring.step(dt), t.o, dt, now);
    }
    this.jolt = false;
    this.over = name;

    // for whoever lives on the record
    const r = this.record;
    const on = name === 'record' && this.want > 0;
    r.w += ((on ? 1 : 0) - r.w) * Math.min(1, dt * (on ? 12 : 5));
    if (on) {
      const k = Math.min(1, dt * 20);
      const calm = dt > 0 && r.was ? 1 / Math.max(dt, 0.004) : 0;
      r.vx += (Math.max(-4, Math.min(4, (at.x - was.x) * calm)) - r.vx) * k;
      r.vy += (Math.max(-4, Math.min(4, -(at.z - was.z) * calm)) - r.vy) * k;
      [r.x, r.y] = [at.x, -at.z];
    } else r.vx = r.vy = 0;
    r.was = on;
    const pull = this.here * (this.want ? 1 : 0);
    r.lean = [this.lean[0].step(dt, 0.17 * pull * Math.max(-1, Math.min(1, at.x))), this.lean[1].step(dt, 0.17 * pull * Math.max(-1, Math.min(1, at.z)))];
  }
}
