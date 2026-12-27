// A life, on a record. Every day is a small world of its own; this opens the door from one into the next.
// What happens, and when, is in the_nights.js.
import * as THREE from 'three';
import { TEXT } from './glyphs.js';
import * as script from './the_nights.js';
import { clamp } from './night_drive.js';
import { HEAD, LEVEL, LIT, V, World } from './kit.js';
import { Hero, load } from './hero.js';
import { Cascades, Mirror, Pond, Shutter, stone } from './optics.js';
import { balloon, camp, cliff, snow } from './days.js';
import { wave } from './barrel.js';
import { canyon, chute, deep, fall, plane, sail } from './days2.js';

const DAYS = { camp, home: (kit) => camp(kit, true), balloon, cliff, wave, snow, canyon, sail, deep, plane, fall, chute };
const PLAIN_VERT = 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const RECORD_FRAG = /* glsl */ `
${TEXT}
${HEAD}
uniform float uSpin11; varying vec3 vW;
vec2 turn(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec2 along(vec2 p, vec2 dx, vec2 dy, float rowH, float charW, float seed, float wordy) { float r = length(p), row = floor(r / rowH), mid = (row + .5) * rowH, n = max(3., floor(TAU * mid / charW)); vec2 tang = vec2(-p.y, p.x) / max(r * r, 1e-4) / TAU * n, rad = p / max(r, 1e-3) / rowH; return text(vec2(fract(atan(p.y, p.x) / TAU) * n, row + 1. - fract(r / rowH)), vec2(dot(tang, dx), dot(rad, dx)), vec2(dot(tang, dy), dot(rad, dy)), seed, wordy); }
void main() {
  vec2 w = vec2(vW.x, -vW.z), wx = dFdx(w), wy = dFdy(w); if (length(w) < .90 && uLaid11 > .999) discard; vec2 p = turn(w, -uSpin11), px = turn(wx, -uSpin11), py = turn(wy, -uSpin11); float r = length(w), th = atan(w.y, w.x); vec2 t = along(p, px, py, .0435, .0245, 1011., .34);
  float groove = 1. - .7 * smoothstep(.72, 1., abs(fract(r / .0435) - .5) * 2.), sheen = pow(abs(cos(th - 1.05)), 16.) + .8 * pow(abs(cos(th + .72)), 20.); vec3 c = vec3(.030, .030, .050) * groove * (1. + 1.4 * sheen) + (.10 + t.x) * mix(vec3(.95, .50, .16), vec3(.26, .36, .80), step(0., w.x)) * sheen * .55 * groove + t.x * vec3(.13, .13, .22) * (.7 + .5 * t.y);
  if (r < .24) { vec2 q = along(p, px, py, .034, .022, 1013., .5); float e = length(wx) + length(wy), d = sigil(p, .092, .021); vec3 s = mix(vec3(.96, .94, .89), vec3(.02), smoothstep(-e, e, d)); s = mix(s, vec3(.02), smoothstep(.004 + e, .004, abs(r - .214))); s = mix(s, vec3(.02), smoothstep(.013, .010, r)); c = mix(c, s * (.55 + .60 * q.x), smoothstep(.232, .226, r)); }
  c += light(vec3(w.x, .01, -w.y), vec3(0., 1., 0.)) * .05; gl_FragColor = vec4(c * uDip, uShow11);
}`;

export class Wild {
  constructor(S) {
    this.S = S;
    this.small = Math.min(screen.width, screen.height) < 700;
    this.u = { uShow11: { value: 0 }, uLaid11: { value: 0 }, uClock11: { value: 0 }, uNeedle11: { value: new THREE.Vector2(0.5, -0.3) }, uWipe: { value: new THREE.Vector2(0, 0) }, uCut: { value: Array.from({ length: 6 }, () => new THREE.Vector2()) }, uThump: { value: 0 }, uSpin11: { value: 0 }, uUnder: { value: -9 }, uEase: { value: 1 } };
    this.group = new THREE.Group();
    this.group.visible = false;
    S.scene.add(this.group);
    this.shades = [0, 1].map(() => new Cascades(this.small));
    this.mirror = new Mirror(S.gl);
    this.shutter = new Shutter(S.gl);
    this.stone = stone;
    this.level = this.small ? 1 : 0;   // 0 everything, 1 without the light shafts and the shutter, 2 without the reflections too
    this.slow = 0;
    S.darkroom_ = (frame) => this.develop(frame);
    const plate = new THREE.Mesh(new THREE.CircleGeometry(0.985, 128).rotateX(-Math.PI / 2).translate(0, LEVEL - 0.0004, 0), new THREE.ShaderMaterial({ transparent: true, uniforms: { ...S.shared, ...this.u, uSide: { value: 1 }, uSunN: { value: V(0, 1, 0) }, uSunC: { value: V(0, 0, 0) }, uSkyC: { value: V(0, 0, 0) }, uFarC: { value: V(0, 0, 0) }, uFire: { value: new THREE.Vector4() }, uFog11: { value: new THREE.Vector4() }, uWet: { value: 0 }, uMapN: { value: null }, uMatN: { value: [0, 1, 2].map(() => new THREE.Matrix4()) } }, vertexShader: PLAIN_VERT, fragmentShader: RECORD_FRAG }));
    plate.renderOrder = 1; plate.frustumCulled = false;
    this.group.add(plate);
    this.days = {};
    this.made = [];
  }

  pond(o) { return new Pond(this.S.gl, o); }

  hero(world, outfit) { return new Hero(this.him, (v, f, own, more) => world.shader(v, f, own, more), HEAD, LIT, outfit); }

  // He gets out of bed when the record is picked. The days are built one after the other, so nobody has to wait for all of them.
  fetch() {
    return (this.ready ??= load().then(async (him) => {
      this.him = him;
      for (const { day } of script.DAYS) { if (this.days[day]) continue; await this.make(day); await new Promise((r) => setTimeout(r, 30)); }
    }).catch((e) => console.warn('Nobody is going anywhere tonight.', e)));
  }

  make(day) {
    const w = this.days[day] ??= Object.assign(DAYS[day](this), { day });
    if (!w.warm) {
      w.group.visible = true;
      try { w.begin(); w.tick(1, 1, 0); w.end(); } catch (e) { console.error(day, e); }
      w.own.uMapN.value = this.shades[0].map.depthTexture;
      w.warm = Promise.all([this.S.gl.compileAsync(w.group, this.S.camera, this.S.scene), this.S.gl.compileAsync(w.dark, this.shades[0].eye)]).catch(() => {});
      w.group.visible = false;
    }
    return w.warm;
  }

  warm() { return this.S.gl.compileAsync(this.group, this.S.camera, this.S.scene).catch(() => {}); }

  resize() {}

  step({ dt, on, s, bye, time, away, show, turn, needle, kick }) {
    const { u, S } = this;
    this.group.visible = show > 0.002;
    if (!this.group.visible) return;
    if (on) {
      this.fetch();
      const real = time + bye;
      const off = real - (this.clock ?? -99);
      if (Math.abs(off) > 0.5) this.clock = real;
      else if (real === this.heard) this.clock += off * Math.min(1, dt * 3);
      else this.clock += dt * (1 + clamp(off * 0.8, -0.05, 0.05));
      this.heard = real;
      this.laid = script.laid(s, bye);
    }
    const T = this.clock ?? 0;
    this.watch(dt, on);
    this.active = [];
    const gone = away * away * (3 - 2 * away);
    const laid = (this.laid ?? 0) * (1 - gone) * (1 - script.clearing(T));
    this.here = show * clamp(laid * 1.6 - 0.4);
    u.uShow11.value = show; u.uLaid11.value = laid; u.uClock11.value = T; u.uSpin11.value = turn; u.uThump.value = kick; u.uNeedle11.value.set(...needle);
    const now = script.today(T);
    let list = [now.was && [now.was, -1], [now.is, 1]].filter(Boolean);
    u.uWipe.value.set(now.door ? 1 : 0, 0);
    if (now.door) { const { size: h, gap: g } = now.door; [[-g - 2 * h, -h], [-g, -h], [-g, h], [g, h], [g + 2 * h, h], [g, -h]].forEach((c, i) => u.uCut.value[i].set(...c)); }
    if (this.at_ !== now.is.day || !now.door) { this.at_ = now.is.day; this.away_ = undefined; }
    if (now.door && !this.days[now.is.day]) { list = [[now.was, 1]]; u.uWipe.value.set(0, 0); }
    for (const k in this.days) this.days[k].group.visible = false;
    const last = script.clearing(T) > 0; // only the stars
    if (!(this.here > 0.005) && !last) return;
    list.forEach(([{ day, b }, side], i) => {
      const w = this.days[day];
      if (!w) return;
      w.group.visible = true;
      w.own.uSide.value = side;
      w.dim = 1 - gone; w.door = now.door;
      for (const h of w.heroes) h.clock = T;
      w.begin(); w.tick(b, T, kick); w.end();
      if (now.door && w.corners && side < 0) this.through(w.corners(), now.door); // there is already one here: that is the door
      w.pond?.step(T);
      w.group.children.forEach((m) => { if (m.isExtra) m.visible = this.level < 1; });
      this.active.push(w);
      for (const h of w.heroes) { h.own.uShow11.value = show; h.own.uHere.value = h.fade; if (h.fade < 0.02) h.mesh.visible = false; else if (w.day === 'home') h.mesh.visible = true; }
      this.cast(w, this.shades[i]);
    });
  }

  // The door, where six people are holding it open. It starts in the middle of each of their triangles.
  through(six, { fill, grow }) {
    const cam = this.S.camera.position; const F = V(0, 0.5402, 0.8415); const U = V(0, 0.8415, -0.5402); const C = V(0, 0.17, 0);
    const flat = six.map((p) => { const d = p.clone().sub(cam); const q = cam.clone().addScaledVector(d, C.clone().sub(cam).dot(F) / d.dot(F)).sub(C); return [q.x, q.dot(U)]; });
    const area = (a, b, c) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
    this.away_ ??= six.length < 6 || area(...flat.slice(0, 3)) < 0.0006 || area(...flat.slice(3)) < 0.0006;
    if (this.away_) return; // turned away: the usual one, then. And no changing your mind halfway
    for (const t of [0, 3]) {
      const m = [0, 1].map((k) => (flat[t][k] + flat[t + 1][k] + flat[t + 2][k]) / 3);
      for (let i = t; i < t + 3; i++) { const p = [0, 1].map((k) => m[k] + (flat[i][k] - m[k]) * fill); const far = [[-9.2, -4.6], [0, -4.6], [0, 4.6], [0, 4.6], [9.2, 4.6], [0, -4.6]][i]; this.u.uCut.value[i].set(p[0] + (far[0] - p[0]) * grow, p[1] + (far[1] - p[1]) * grow); }
    }
  }

  // Three looks from where the sun is.
  cast(w, shade) {
    const o = w.own;
    const him = w.heroes.find((h) => h.mesh.visible);
    if (him && !w.look) { const e = him.mesh.matrix.elements; w.focus.set(e[12] + e[4] * 0.4, e[13] + e[5] * 0.4, e[14] + e[6] * 0.4); }
    w.group.updateMatrixWorld(true);
    w.group.traverse((m) => { if (!m.twin) return; m.twin.visible = m.visible && !(m.material.uniforms.uHere?.value < 0.5); m.twin.matrixWorld.copy(m.matrixWorld); m.twin.matrix.copy(m.matrixWorld); });
    o.uMapN.value = null; // it cannot look at the picture while it is being painted
    shade.draw(this.S.gl, w.dark, o.uSunN.value, w.focus, o.uMatN.value, this.level > 1);
    o.uMapN.value = shade.map.depthTexture;
  }

  // Once the camera is where it will be: what is upside down in the water.
  reflect() {
    if (!this.group.visible) return;
    for (const w of this.active ?? []) {
      const p = w.pool;
      if (!p) continue;
      const on = this.level < 2 && w === this.active[this.active.length - 1];
      p.own.uReflOn.value = on ? 1 : 0;
      if (!on) continue;
      p.own.uRefl.value = null;
      this.mirror.draw(w, this.S.camera, p.level, this.u, this.level > 0);
      p.own.uRefl.value = this.mirror.map.texture; p.own.uReflM.value.copy(this.mirror.matrix);
    }
  }

  // After the picture is taken: whatever was in a hurry.
  develop(frame) {
    this.n = (this.n ?? 0) + 1;
    if (!this.group.visible || this.level > 0 || !this.active?.length || !(this.here > 0.005)) return frame;
    const movers = [];
    for (const w of this.active) { for (const h of w.heroes) if (h.mesh.visible && h.fade > 0.5) movers.push(h.mesh); for (const m of w.fast) if (m.visible) movers.push(m); }
    return this.shutter.render(frame, this.S.camera, movers, this.n);
  }

  // If this computer is having a hard time, do less. It is better to be on the beat than to be pretty.
  watch(dt, on) {
    if (!on || !(dt > 0) || dt > 0.2 || Object.keys(this.days).length < 12) return;
    this.pace = (this.pace ?? 1 / 60) + (dt - (this.pace ?? 1 / 60)) * 0.02;
    this.slow = this.pace > 1 / 47 ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow > 1.6 && this.level < 2) { this.level++; this.slow = 0; this.pace = 1 / 60; this.u.uEase.value = this.level > 1 ? 0.6 : 0.8; }
  }
}
void World;
