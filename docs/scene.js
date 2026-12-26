// The room, the turntable, and the city in the groove.
import * as THREE from 'three';
import { Darkroom } from './develop.js';
import { makeAtlas, makeWords, setWords, WORD_ROWS, ROOM_VERT, ROOM_FRAG, FLOOR_VERT, FLOOR_FRAG, CITY_VERT, CITY_FRAG, TEXT, SKIN } from './glyphs.js';
import * as night from './night_drive.js';
import { Currents } from './currents.js';
import { Mercury } from './mercury.js';
import { Rave } from './rave.js';
import { Constellation } from './constellation.js';
import { Circuit } from './circuit.js';
import { Lila } from './lila.js';
import { Shade, KEY } from './shade.js';
import { LIGHT, REAL, LAMP, SPINE, SLOWLY, natural } from './home.js';
import { dressDesk, breathe } from './desk.js';
import { Touch } from './touch.js';

THREE.ColorManagement.enabled = false;
const { clamp, ease } = night;
const PALETTES = ['night_drive', 'let_it_happen', 'liquid_chrome', 'warehouse', 'star_panther', 'home', 'grand_prix', 'yugas']; // the order colours are listed in below
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// The shot. Measured off a 1080-wide frame: FOCAL is pixels per unit of tangent, (540, 715) the optical centre.
const FOCAL = 2124;
const EYE = V(0.147, 3.117, 4.137);
const PITCH = (-32.7 * Math.PI) / 180;

const PIVOT = V(1.083, 0.2, -0.76);
const MOON = V(1.201, 0.318, -1.22); // the lamp on its stand, behind the arm
const ARM_REST = 0;
const ARM_IN = [0.375, 0.53]; // outer groove, last groove

// The warehouse is lit red. Any colour that was not chosen for it by hand goes through here; whites stay white.
function infrared([r, g, b]) {
  const m = Math.max(r, g, b);
  const l = 0.3 * r + 0.5 * g + 0.2 * b;
  const vivid = (m - Math.min(r, g, b)) / (m || 1);
  if (vivid < 0.15) return [r, g, b];
  const k = clamp((vivid - 0.5) / 0.3);
  return [1.25 * l + (1.02 * m - 1.25 * l) * k, 0.86 * l + (0.13 * m - 0.86 * l) * k, 0.84 * l + (0.08 * m - 0.84 * l) * k];
}

// Midnight green, and gold for anything that was bright.
function moonlit([r, g, b]) {
  const m = Math.max(r, g, b);
  const l = 0.3 * r + 0.5 * g + 0.2 * b;
  const vivid = (m - Math.min(r, g, b)) / (m || 1);
  if (vivid < 0.15) return [r, g, b];
  const k = clamp((vivid - 0.5) / 0.3);
  return [0.62 * l + (0.98 * m - 0.62 * l) * k, 1.06 * l + (0.7 * m - 1.06 * l) * k, 0.9 * l + (0.2 * m - 0.9 * l) * k];
}
// Race day: carbon and aluminium, and anything that was bright is safety yellow.
function carbon([r, g, b]) {
  const m = Math.max(r, g, b);
  const l = 0.3 * r + 0.5 * g + 0.2 * b;
  const vivid = (m - Math.min(r, g, b)) / (m || 1);
  if (vivid < 0.15) return [r, g, b];
  const k = clamp((vivid - 0.5) / 0.3);
  return [0.93 * l + (1.0 * m - 0.93 * l) * k, 0.97 * l + (0.76 * m - 0.97 * l) * k, 1.08 * l + (0.07 * m - 1.08 * l) * k];
}
// The stories: a night that is all violet, and lamps that are all gold.
function dreaming([r, g, b]) {
  const m = Math.max(r, g, b);
  const l = 0.3 * r + 0.5 * g + 0.2 * b;
  const vivid = (m - Math.min(r, g, b)) / (m || 1);
  if (vivid < 0.15) return [r, g, b];
  const k = clamp((vivid - 0.5) / 0.3);
  return [0.98 * l + (1.0 * m - 0.98 * l) * k, 0.66 * l + (0.56 * m - 0.66 * l) * k, 1.42 * l + (0.20 * m - 1.42 * l) * k];
}
const GRADE = { yugas: dreaming, warehouse: infrared, star_panther: moonlit, home: natural, grand_prix: carbon };
const HOME = PALETTES.indexOf('home');
const SPINES = {
  warehouse: { back: ['#4a120c'], small: '#ffbea0', edge: '#240805' },
  star_panther: { back: ['#0c3226'], small: '#ffe2a0', edge: '#05160f' },
  grand_prix: { back: ['#262a31'], small: '#ffe27a', edge: '#101216' },
  yugas: { back: ['#3a1660'], small: '#ffd9a0', edge: '#1a0930' },
  home: { back: SPINE, small: '#fff0d8', edge: '#2a1c12' },
  usual: { back: ['#2a1a55'], small: '#d6c4ff', edge: '#140b2b' },
};
// the same colour under every record, and its real one at home
const same = (c, real = natural(c)) => [c, c, c, c, c, real];

// A small repeatable dice.
function dice(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Many boxes, one mesh. Each box: size, centre, tint, lean.
function boxes(list) {
  const pos = [];
  const nor = [];
  const tint = [];
  const mid = [];
  const idx = [];
  const m = new THREE.Matrix4();
  for (const b of list) {
    const g = new THREE.BoxGeometry(...b.size);
    m.makeRotationFromEuler(new THREE.Euler(b.pitch ?? 0, b.yaw ?? 0, b.lean ?? 0)).setPosition(...b.at);
    g.applyMatrix4(m);
    const base = pos.length / 3;
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) tint.push(b.tint ?? 1), mid.push(...b.at);
    for (const i of g.index.array) idx.push(base + i);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('aTint', new THREE.Float32BufferAttribute(tint, 1));
  out.setAttribute('aMid', new THREE.Float32BufferAttribute(mid, 3));
  out.setIndex(idx);
  return out;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.2, 'rgba(255,255,255,.42)');
  r.addColorStop(0.5, 'rgba(255,255,255,.1)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export class Scene {
  constructor(canvas, { calm = false } = {}) {
    this.canvas = canvas;
    this.calm = calm;
    const gl = (this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }));
    gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    gl.setClearColor(0x05040a, 1);

    // Every colour that changes with the record: [the live colour, by night, by lamplight]
    this.tones = [];
    this.mood = 0;
    this.heat = 0;
    this.hall = 0;
    this.wild = 0;
    this.race = 0;
    this.dream = 0;
    this.palette = HOME; // whose colours are up
    this.fade = 1;
    this.pace = 0.9; // how fast they change
    this.rest = 1; // 1 is nobody has picked anything
    this.shelves = [SPINES.home, SPINES.home];
    this.painted = 1;
    this.current = -1;
    this.bars = { value: new Float32Array(48).fill(1) };
    this.shade = new Shade(gl, Math.min(screen.width, screen.height) < 700 ? 1024 : 2048);
    this.feet = Array.from({ length: 10 }, () => new THREE.Vector4(99, 99, 0, 0));
    this.shared = {
      uDim: this.tone([0.112, 0.092, 0.186], [0.29, 0.165, 0.36], [0.13, 0.33, 0.57], [0.125, 0.062, 0.06], [0.05, 0.098, 0.088], LIGHT.left, [0.105, 0.110, 0.126], [0.105, 0.060, 0.170]),
      uDay: this.tone([0.225, 0.14, 0.355], [0.29, 0.165, 0.36], [0.13, 0.33, 0.57], [0.33, 0.085, 0.07], [0.075, 0.2, 0.165], LIGHT.left, [0.205, 0.212, 0.238], [0.190, 0.100, 0.300]),
      uLampLight: this.tone([0.5, 0.5, 0.74], [0.6, 0.31, 0.14], [0.46, 0.28, 0.48], [0.6, 0.5, 0.46], [0.6, 0.54, 0.4], LIGHT.bulb, [0.62, 0.60, 0.54], [0.72, 0.46, 0.24]),
      uAmpLight: this.tone([0.62, 0.05, 0.34], [0.5, 0.27, 0.07], [0.05, 0.4, 0.48], [0.68, 0.07, 0.035], [0.58, 0.38, 0.09], LIGHT.valves, [0.60, 0.44, 0.04], [0.66, 0.26, 0.42]),
      uSlim: this.slide(0, 1, 0.6, 0.35, 0.6, 0.6, 0.5),
      uHome: this.slide(0, 0, 0, 0, 0, 1), // is this just a room?
      uNeon: this.tone([0.88, 0.2, 0.56], [0.86, 0.73, 0.17], [0.16, 0.74, 0.8], [0.95, 0.15, 0.08], [0.95, 0.7, 0.22], LIGHT.dials, [1.0, 0.78, 0.08], [1.0, 0.60, 0.20]),
      uLampReach: this.slide(9, 4.5, 7, 9, 8, 7, 8, 6),
      uDay2: this.tone([0.225, 0.14, 0.355], [0.29, 0.165, 0.36], [0.5, 0.17, 0.54], [0.22, 0.1, 0.095], [0.085, 0.165, 0.12], LIGHT.right, [0.215, 0.205, 0.195], [0.260, 0.120, 0.180]),
      uFlash: { value: 0 },
      uWash: { value: new THREE.Color(0, 0, 0) }, // from the left
      uWash2: { value: new THREE.Color(0, 0, 0) }, // and from the right
      uShade: { value: this.shade.map.depthTexture },
      uShadeM: { value: this.shade.matrix },
      uKey: { value: KEY },
      uAtlas: { value: makeAtlas(gl.capabilities.getMaxAnisotropy()) },
      uWords: { value: makeWords() },
      uTime: { value: 0 },
      uRoom: { value: 0 },
      uBeat: { value: 0 },
      uKick: { value: 0 },
      uDip: { value: 1 },
      uFidget: { value: calm ? 0 : 1 },
      uMoon: { value: MOON },
      uTurn: { value: 0 },
      uRes: { value: new THREE.Vector2(1, 1) },
      uTouch: { value: new THREE.Vector4(0, 0, 1, 0) },
      uFinger: { value: new THREE.Vector4(0, -9, 0, 0) },
      uPing: { value: new THREE.Vector4(0, 0, 9, 0) },
      uShelf: { value: new THREE.Vector3(0, 0, 0) },
      uRustle: { value: 0 },
    };
    this.spineGold = this.slide(0, 0, 0, 0, 0.62, 0, 0.55, 0.40);
    this.spineHot = this.slide(0.25, 0.25, 0.25, -0.48, -0.35, 0.25, -0.5, -0.2); // how much blue the playing record's spine gains
    this.glow = glowTexture();
    this.scene = new THREE.Scene();
    this.mirrorScene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera();
    this.camera.position.copy(EYE);
    this.camera.rotation.set(PITCH, 0, 0);
    this.lens = { l: -1, r: 1, t: 1, b: -1 };
    this.sway = new THREE.Vector2();
    this.swayTo = new THREE.Vector2();
    this.spines = [];
    this.pickable = [];
    this.ray = new THREE.Raycaster();

    this.buildRoom();
    this.buildAmp();
    this.buildDeck();
    this.buildLamp();
    this.buildArm();
    this.platter = new THREE.Group();
    this.scene.add(this.platter);
    this.buildFloor();
    this.buildCity(1);
    this.buildLamps();
    this.buildHouse();
    this.buildCar();
    this.buildRain();
    this.buildDetails();
    dressDesk(this, boxes).forEach((f, i) => this.feet[i].set(...f));
    this.currents = new Currents(gl, this.scene, this.shared);
    this.mercury = new Mercury(gl, this.scene, this.camera, this.shared);
    this.finger = () => this.touch.record; // where it is on the record, for whoever lives there
    this.currents.finger = this.mercury.finger = this.finger;
    this.rave = new Rave(this);
    this.panther = new Constellation(this);
    this.circuit = new Circuit(this);
    this.lila = new Lila(this);
    this.touch = new Touch(this);
    this.meters.forEach((m, i) => (m.uniforms.uPanel.value = this.circuit.panels[i].map));
    this.buildPost();
    for (const t of this.tones) t.set(1, HOME); // the first thing you see is just a room
  }

  // ---------------------------------------------------------------- materials

  // One colour (or number) per record. Whatever is left out stays as it is at night.
  tone(...looks) {
    const live = new THREE.Color(...looks[0]);
    this.blend(live, looks);
    return { value: live };
  }

  slide(...looks) {
    const u = { value: looks[0] };
    let from = looks[0];
    this.tones.push({ mark: () => (from = u.value), set: (k, i) => (u.value = from + ((looks[i] ?? looks[0]) - from) * k) });
    return u;
  }

  blend(live, looks) {
    const to = PALETTES.map((_, i) => new THREE.Color(...(looks[i] ?? GRADE[PALETTES[i]]?.(looks[0]) ?? looks[0])));
    if (to.every((c) => c.equals(to[0]))) return;
    const from = live.clone();
    this.tones.push({ mark: () => from.copy(live), set: (k, i) => live.lerpColors(from, to[i], k) });
  }

  // Things that throw a shadow.
  cast(mesh) {
    mesh.layers.enable(1);
    return mesh;
  }

  // Light catching the edges of a box.
  trim(parent, [w, h, d], [x, y, z], material, t = 0.0055) {
    const X = w / 2;
    const Y = h / 2;
    const Z = d / 2;
    this.add(
      boxes([
        { size: [w, t, t], at: [x, y + Y, z + Z] },
        { size: [t, t, d], at: [x - X, y + Y, z] },
        { size: [t, t, d], at: [x + X, y + Y, z] },
        { size: [t, h, t], at: [x - X, y, z + Z] },
        { size: [t, h, t], at: [x + X, y, z + Z] },
      ]),
      material,
      parent,
    );
  }

  room({ tint = [1, 1, 1], tint2, tint3, real, glow = [0, 0, 0], glow2, glow3, realGlow, rainbow = 0, gloss = 0, define = {}, cell = [0.034, 0.062], seed = 0, wordy = 0.16, sideways = false, base = 0.46, tinted = false, side = THREE.FrontSide } = {}) {
    return new THREE.ShaderMaterial({
      vertexShader: ROOM_VERT,
      fragmentShader: ROOM_FRAG,
      side,
      defines: { ...(tinted ? { TINTED: 1 } : {}), ...define },
      uniforms: {
        ...this.shared,
        uTint: this.tone(tint, tint2, tint3, undefined, undefined, real),
        uGlow: this.tone(glow, glow2, glow3, undefined, undefined, realGlow),
        uRainbow: rainbow ? this.slide(0, rainbow, 0, 0, 0, 1) : { value: 0 },
        uGloss: { value: gloss },
        uWarm: { value: 0 },
        ...(define.DESK ? { uFoot: { value: this.feet } } : {}),
        ...(define.EQ ? { uBars: this.bars, uEq: this.slide(0, 0, 1) } : {}),
        uCell: { value: new THREE.Vector2(...cell) },
        uSeed: { value: seed },
        uWordy: { value: wordy },
        uSideways: { value: sideways ? 1 : 0 },
        uBase: { value: base },
      },
    });
  }

  add(geometry, material, parent = this.scene) {
    const m = new THREE.Mesh(geometry, material);
    parent.add(m);
    return m;
  }

  plain(...looks) {
    const m = new THREE.MeshBasicMaterial();
    m.color.setRGB(...looks[0]);
    this.blend(m.color, looks);
    return m;
  }

  halo(color, size, at, parent = this.scene, opacity = 1, color2, color3, real) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.glow, color: new THREE.Color(...color), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity }),
    );
    s.scale.setScalar(size);
    s.position.copy(at);
    this.blend(s.material.color, [color, color2, color3, undefined, undefined, real]);
    parent.add(s);
    return s;
  }

  // ---------------------------------------------------------------- the room

  buildRoom() {
    const roll = dice(7);
    const wall = new THREE.PlaneGeometry(22, 8).translate(0, 2.6, -2.25);
    const shell = (m) => (this.backdrop.push(m), m); // what the sky replaces when you look down into the water
    this.backdrop = [];
    shell(this.add(wall, this.room({ tint2: [1.02, 0.9, 1], real: REAL.wall, seed: 1, wordy: 0.2, define: { WALL: 1 } })));
    const table = new THREE.PlaneGeometry(22, 10).rotateX(-Math.PI / 2).translate(0, -0.25, 1.2);
    shell(this.add(table, this.room({ tint: [1.12, 1.08, 1.2], tint2: [1.42, 1.08, 0.48], tint3: [1.15, 1.15, 1.15], real: REAL.desk, seed: 2, cell: [0.027, 0.056], gloss: 0.8, define: { DESK: 1 } })));

    // The shelf, and more records than anyone needs.
    const L = -0.66;
    const R = 5.4;
    const wide = R - L;
    const mid = (L + R) / 2;
    shell(this.cast(this.add(
      boxes([
        { size: [wide, 0.42, 0.3], at: [mid, 1.61, -2.08] },
        { size: [wide, 0.05, 0.36], at: [mid, 0.6, -2.05] },
        { size: [0.045, 1.4, 0.34], at: [L - 0.02, 1.12, -2.07] },
        { size: [0.045, 0.85, 0.34], at: [2.55, 1.0, -2.07] },
      ]),
      this.room({ tint: [0.95, 0.92, 1], tint2: [1.7, 1.2, 0.56], real: REAL.shelf, seed: 3, cell: [0.03, 0.05], tinted: true }),
    )));
    shell(this.add(new THREE.PlaneGeometry(wide, 0.8).translate(mid, 1.02, -2.24), new THREE.MeshBasicMaterial({ color: 0x06030d })));
    const spines = [];
    for (let x = L + 0.03; x < R; ) {
      const w = 0.018 + 0.02 * roll();
      const h = 0.66 + 0.09 * roll();
      if (roll() > 0.045) {
        spines.push({
          size: [w * 0.9, h, 0.24],
          at: [x + w / 2, 0.625 + h / 2, -2.06 + 0.035 * roll()],
          tint: 0.35 + 1.25 * roll(),
          lean: roll() < 0.12 ? -0.035 * roll() : 0,
        });
      }
      x += w;
    }
    shell(this.add(boxes(spines), this.room({ tint: [1.12, 1.1, 1.3], tint2: [1.35, 1.5, 1.2], tint3: [0.8, 0.8, 0.9], rainbow: 1, define: { EQ: 1 }, real: REAL.spines, seed: 5, cell: [0.026, 0.0185], sideways: true, wordy: 0.42, tinted: true, base: 0.5 })));

    // A plant that has seen things.
    const pot = new THREE.LatheGeometry([V(0.001, -0.25, 0), V(0.15, -0.25, 0), V(0.2, 0.06, 0), V(0.225, 0.06, 0), V(0.228, 0.12, 0), V(0.205, 0.12, 0), V(0.2, 0.08, 0), V(0.001, 0.08, 0)].map((p) => new THREE.Vector2(p.x, p.y)), 40);
    const potMesh = this.cast(this.add(pot, this.room({ tint: [1.05, 1, 1.15], tint2: [2.0, 1.55, 0.72], real: REAL.pot, seed: 8 })));
    potMesh.position.set(-1.02, 0, -1.5);
    this.props = { pot: potMesh };
    const leafPos = [];
    const leafNor = [];
    const leafTint = [];
    const leafIdx = [];
    for (let i = 0; i < 46; i++) {
      const yaw = roll() * Math.PI * 2;
      const reachOut = 0.1 + 0.26 * roll();
      const up = 0.22 + 0.62 * roll();
      const w = 0.045 + 0.045 * roll();
      const len = 0.16 + 0.12 * roll();
      const base = leafPos.length / 3;
      const dir = V(Math.cos(yaw), 0, Math.sin(yaw));
      const side = V(-dir.z, 0, dir.x);
      const n = V(dir.x * 0.4, 1, dir.z * 0.4 + 0.6).normalize();
      const tintHere = 0.25 + 0.7 * roll();
      for (let s = 0; s <= 5; s++) {
        const f = s / 5;
        const along = reachOut + len * f;
        const y = 0.08 + up + 0.1 * f - 0.24 * f * f;
        const half = w * Math.sin(Math.PI * Math.min(0.98, 0.08 + 0.9 * f));
        for (const e of [-1, 1]) {
          leafPos.push(-1.02 + dir.x * along * 0.8 + side.x * half * e, y, -1.5 + dir.z * along * 0.6 + side.z * half * e);
          leafNor.push(n.x, n.y, n.z);
          leafTint.push(tintHere);
        }
        if (s < 5) leafIdx.push(base + s * 2, base + s * 2 + 1, base + s * 2 + 2, base + s * 2 + 1, base + s * 2 + 3, base + s * 2 + 2);
      }
    }
    const leaves = new THREE.BufferGeometry();
    leaves.setAttribute('position', new THREE.Float32BufferAttribute(leafPos, 3));
    leaves.setAttribute('normal', new THREE.Float32BufferAttribute(leafNor, 3));
    leaves.setAttribute('aTint', new THREE.Float32BufferAttribute(leafTint, 1));
    leaves.setIndex(leafIdx);
    this.cast(this.add(leaves, this.room({ tint: [1.15, 1.2, 1.6], tint2: [0.85, 2.9, 1.6], tint3: [1, 1.15, 1.2], real: REAL.leaves, seed: 9, cell: [0.024, 0.04], tinted: true, side: THREE.DoubleSide, base: 0.42, define: { LEAF: 1 } })));
  }

  buildAmp() {
    this.cast(this.add(
      boxes([
        { size: [1.5, 0.43, 0.62], at: [-0.12, -0.035, -1.62] },
        { size: [0.36, 0.3, 0.34], at: [0.36, 0.33, -1.72], tint: 0.6 },
      ]),
      this.room({ tint: [0.9, 0.86, 1], tint2: [0.98, 0.86, 1.02], real: REAL.amp, seed: 12, tinted: true }),
    ));
    // three valves
    this.valves = [];
    for (const x of [-0.3, -0.13, 0.045]) {
      const v = this.add(new THREE.CapsuleGeometry(0.05, 0.15, 6, 18), this.room({ tint: [0.5, 0.2, 0.4], tint2: [0.5, 0.42, 0.2], glow: [0.86, 0.17, 0.55], glow2: [0.84, 0.69, 0.13], tint3: [0.2, 0.5, 0.5], glow3: [0.13, 0.7, 0.77], seed: 14 + x, wordy: 0, cell: [0.031, 0.055] }));
      this.cast(v).position.set(x, 0.29, -1.68);
      this.valves.push(v, this.halo([0.9, 0.12, 0.5], 0.5, V(x, 0.29, -1.6), this.scene, 0.22, [0.85, 0.55, 0.1], [0.08, 0.6, 0.72]));
    }
    // two meters
    this.meters = [-0.375, 0.02].map((x, i) => {
      const m = new THREE.ShaderMaterial({
        uniforms: { ...this.shared, uSwing: { value: 0 }, uSeed: { value: 30 + i }, uPanel: { value: null }, uRace: { value: 0 } },
        vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `${TEXT}
          uniform float uSwing, uSeed, uRace; uniform sampler2D uPanel; varying vec2 q;
          void main() {
            vec2 c = q * vec2(9., 3.4);
            vec2 t = text(c + 30., dFdx(c), dFdy(c), uSeed, .12);
            vec3 col = uNeon * (.52 + .95 * t.x + .3 * t.x * t.y) * (.84 + .24 * uBeat);
            vec2 n = (q - vec2(.5, -.35)) * vec2(1.35, 1.);
            float a = uSwing * 1.05 - .52;
            float off = abs(n.x * cos(a) - n.y * sin(a));
            col *= mix(.16, 1., smoothstep(.012, .03, off));
            if (uRace > 0.) col = mix(col, texture2D(uPanel, q).rgb * (.86 + .40 * t.x) + .012, uRace);  // on race day they show the race
            vec2 e = min(q, 1. - q) * vec2(1.35, 1.);
            col *= smoothstep(.0, .03, min(e.x, e.y));
            gl_FragColor = vec4(col * uDip, 1.);
          }`,
      });
      this.add(new THREE.PlaneGeometry(0.345, 0.235).translate(x, 0.035, -1.305), m);
      return m;
    });
    this.add(new THREE.PlaneGeometry(1.5, 0.008).translate(-0.12, 0.178, -1.305), this.plain([0.33, 0.25, 0.54], [0.5, 0.36, 0.34], [0.36, 0.4, 0.62]));
    this.meterHalo = this.halo([0.85, 0.1, 0.48], 1.7, V(-0.17, 0.05, -1.25), this.scene, 0.2, [0.8, 0.45, 0.08], [0.06, 0.5, 0.62]);
    const ring = this.room({ tint: [2.3, 2.1, 2.8], tint2: [2.5, 1.9, 0.75], tint3: [2, 2, 2.3], real: REAL.ring, seed: 16, base: 0.9 });
    this.add(new THREE.TorusGeometry(0.06, 0.007, 8, 40).translate(0.36, 0.36, -1.54), ring);
    for (const x of [0.33, 0.5]) this.add(new THREE.TorusGeometry(0.052, 0.006, 8, 36).translate(x, 0.04, -1.3), ring);
  }

  // ---------------------------------------------------------------- the turntable

  buildDeck() {
    this.cast(this.add(boxes([{ size: [2.42, 0.15, 2.34], at: [0.08, -0.125, -0.03] }]), this.room({ tint: [0.95, 0.92, 1.05], tint2: [1.02, 0.88, 1.3], real: REAL.plinth, seed: 20, cell: [0.027, 0.052], gloss: 0.55, tinted: true })));
    this.add(new THREE.PlaneGeometry(2.42, 0.008).translate(0.08, -0.052, 1.141), this.plain([0.227, 0.169, 0.4], [0.45, 0.2, 0.22], [0.24, 0.24, 0.5]));

    // strobe dots around the rim, lit pink by the amp and white by the moon
    const dots = new THREE.ShaderMaterial({
      uniforms: { ...this.shared, uFar: this.tone([0.8, 0.8, 0.85], [0.86, 0.73, 0.17]), uHues: this.slide(0, 0, 1) },
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `${TEXT}
        varying vec3 vP; uniform vec3 uFar; uniform float uSlim, uHues;
        void main() {
          float a = atan(-vP.z, vP.x) / 6.2831853;
          float n = a * 112.;
          vec2 f = vec2(fract(n), (vP.y + .052) / .058);
          float dot_ = smoothstep(.12 + .17 * uSlim, .24 + .17 * uSlim, f.x) * smoothstep(.88 - .17 * uSlim, .76 - .17 * uSlim, f.x) * smoothstep(.12, .26, f.y) * smoothstep(.95, .8, f.y);
          float g = glyph(loose(hash(vec2(floor(n), 4.))), f, vec2(dFdx(vP.x) * 18., 0.), vec2(0., .3));
          float moon = smoothstep(-.170, -.165, a) * step(a, .25);
          vec3 c = mix(uNeon, uFar, moon);
          c = mix(c, .82 * mix(vec3(.4), clamp(abs(mod(fract(a - uTime * .05) * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.), .85), uHues);
          vec3 col = mix(vec3(.05, .035, .1), vec3(.05, .046, .042), uHome) + c * dot_ * (.62 + .5 * g + .12 * uBeat);
          gl_FragColor = vec4(col * uDip, 1.);
        }`,
    });
    this.cast(this.add(new THREE.CylinderGeometry(1.04, 1.045, 0.058, 160, 1, true).translate(0, -0.023, 0), dots));
    this.add(new THREE.RingGeometry(0.998, 1.04, 160).rotateX(-Math.PI / 2).translate(0, 0.0055, 0), this.room({ tint: [1.15, 0.95, 1.7], tint2: [1.35, 1.1, 1.7], real: REAL.rim, seed: 21, cell: [0.02, 0.03], base: 0.5 }));

    // power, two knobs, pitch slider
    this.power = this.add(new THREE.CylinderGeometry(0.048, 0.052, 0.045, 28).translate(-0.83, -0.03, 0.86), this.room({ tint: [0.6, 0.2, 0.4], tint2: [0.5, 0.4, 0.2], glow: [0.85, 0.12, 0.42], glow2: [0.84, 0.66, 0.12], tint3: [0.2, 0.4, 0.5], glow3: [0.12, 0.62, 0.7], seed: 22, cell: [0.02, 0.034], wordy: 0 }));
    this.halo([0.9, 0.1, 0.4], 0.34, V(-0.83, 0.02, 0.88), this.scene, 0.3, [0.85, 0.55, 0.1], [0.06, 0.55, 0.65]);
    const knob = this.room({ tint: [1.5, 1.4, 1.9], real: REAL.knob, seed: 23, cell: [0.018, 0.03] });
    this.knobs = [[-0.64, 0.96], [-0.53, 0.99]].map(([x, z]) => {
      const k = this.add(new THREE.CylinderGeometry(0.034, 0.038, 0.05, 24), knob);
      k.position.set(x, -0.03, z);
      return k;
    });
    const slider = [{ size: [0.012, 0.004, 0.42], at: [1.13, -0.048, 0.72], tint: 0.4 }];
    for (let i = 0; i < 9; i++) slider.push({ size: [i % 4 ? 0.035 : 0.055, 0.003, 0.006], at: [1.19, -0.048, 0.54 + i * 0.045], tint: 1.4 });
    slider.push({ size: [0.075, 0.035, 0.04], at: [1.13, -0.03, 0.66], tint: 1.2 });
    this.add(boxes(slider), this.room({ tint: [1.6, 1.5, 2], real: REAL.knob, seed: 24, cell: [0.02, 0.032], tinted: true, base: 0.6 }));
  }

  // Polished metal: it mirrors the room, with the lamp's glow and a hard sheen from above.
  get shine() {
    return (this.shineTone ??= this.tone([0.9, 0.9, 1], [1, 0.82, 0.36], [1, 0.8, 1]));
  }

  metal({ tint = [1, 1, 1], cell = [0.013, 0.021], seed = 40, streaks = 0, type = 0.5 } = {}) {
    return new THREE.ShaderMaterial({
      vertexShader: ROOM_VERT,
      side: THREE.DoubleSide,
      uniforms: { ...this.shared, uTint: this.tone(...same(tint)), uCell: { value: new THREE.Vector2(...cell) }, uSeed: { value: seed }, uStreaks: { value: streaks }, uType: { value: type }, uShine: this.shine, uLow: (this.lowTone ??= this.tone([0.105, 0.078, 0.18])), uHigh: (this.highTone ??= this.tone([0.56, 0.5, 0.76], undefined, undefined, [0.62, 0.53, 0.52], [0.5, 0.56, 0.5])), uGlint: (this.glintTone ??= this.tone([0.8, 0.1, 0.45], [0.8, 0.1, 0.45], [0.8, 0.1, 0.45], [0.8, 0.12, 0.08], [0.7, 0.5, 0.14])) },
      fragmentShader: `${TEXT}
        ${SKIN}
        uniform vec3 uTint, uShine, uLow, uHigh, uGlint; uniform vec2 uCell; uniform float uSeed, uStreaks, uType;
        varying vec3 vP, vN, vW, vWN;
        void main() {
          vec3 n = normalize(vWN) * (gl_FrontFacing ? 1. : -1.);
          vec3 v = normalize(cameraPosition - vW), m = reflect(-v, n);
          vec3 lamp = uMoon - vW; float far = length(lamp);
          float dusk = mix(.62, 1., uRoom);
          vec3 c = mix(uLow, uHigh, smoothstep(-.35, .9, m.y)) * dusk;
          c += vec3(.95, .92, 1.) * smoothstep(.86, .985, dot(m, normalize(vec3(-.35, .86, .36)))) * .62;
          c += uShine * pow(max(dot(m, lamp / far), 0.), 5.) * .85 / (1. + 5. * far * far);
          c += uGlint * pow(max(dot(m, normalize(vec3(-1.4, .2, -.5) - vW * .3)), 0.), 6.) * .22;
          if (uStreaks > 0.) {
            // a curved mirror smears the room into upright bands
            float a = atan(n.x, n.z);
            float band = .5 + .5 * sin(a * 9. + 1.2) * sin(a * 4.3 - .6);
            band = mix(smoothstep(.30, .74, band), band, .25);
            c = mix(c, c * (.38 + 2.1 * band) + vec3(.21, .20, .25) * band, uStreaks);
          }
          vec2 t = skin(vP, vN, uCell, uSeed, .12);
          c *= uTint * (1. - .38 * uType + (1.05 + .5 * t.y) * uType * t.x);
          gl_FragColor = vec4(c * uDip, 1.);
        }`,
    });
  }

  buildLamp() {
    // The globe: a flat white disc of big letters. The type is the texture.
    const globe = (this.globe = new THREE.ShaderMaterial({
      uniforms: {
        ...this.shared,
        uWarm: { value: 0 },
        uDisc: this.tone([0.56, 0.555, 0.535], [0.58, 0.53, 0.18], [0.56, 0.47, 0.56], undefined, undefined, LAMP.glass),
        uType1: this.tone([0.945, 0.94, 0.915], [0.9, 0.845, 0.45], [0.95, 0.87, 0.95], undefined, undefined, LAMP.ink),
        uType2: this.tone([1, 1, 0.98], [0.99, 0.965, 0.76], undefined, undefined, undefined, LAMP.word),
      },
      vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `${TEXT}
        varying vec3 vN;
        uniform vec3 uDisc, uType1, uType2;
        uniform float uWarm;
        const float HEAVY[14] = float[14](64., 103., 100., 56., 48., 64., 101., 110., 53., 57., 38., 97., 107., 64.);
        void main() {
          vec2 p = normalize(vN).xy; float z = clamp(vN.z, 0., 1.);
          vec2 q = p * vec2(5.3, 4.05) + vec2(40.3, 60.05), dx = dFdx(q), dy = dFdy(q);
          vec2 c = floor(q);
          vec2 t = text(q, dx, dy, 23., .46);
          if (t.y < .5) {
            float r = hash(c * 1.7 + 3. + floor(uTime * .22 * uFidget + hash(c) * 5.) * 2.3);
            t.x = glyph(HEAVY[int(r * 13.99)], q - c, dx, dy) * (.62 + .38 * hash(c + 9.));
          }
          vec3 disc = uDisc;
          vec3 col = mix(disc, mix(uType1, uType2, t.y), clamp(t.x * 1.15, 0., 1.));
          col *= .80 + .20 * pow(z, .6);
          col *= mix(.90, 1., uRoom) * (.95 + .09 * uKick) * (1. + uWarm);
          gl_FragColor = vec4(col * uDip, 1.);
        }`,
    }));
    this.cast(this.add(new THREE.SphereGeometry(0.1955, 64, 40).translate(MOON.x, MOON.y, MOON.z), globe));
    this.halo([0.62, 0.6, 0.78], 1.05, V(MOON.x, MOON.y, MOON.z - 0.12), this.scene, 0.15, [0.95, 0.68, 0.24], [0.8, 0.5, 0.8]);

    // The stand it rests in: wide, tapered, and glowing where the light falls on it.
    const w0 = 0.262;
    const w1 = 0.212;
    const h = 0.222;
    const c = 0.026;
    const shape = new THREE.Shape();
    shape.moveTo(-w0 + c, 0);
    shape.lineTo(w0 - c, 0);
    shape.quadraticCurveTo(w0, 0, w0 - 0.005, c);
    shape.lineTo(w1 + 0.005, h - c);
    shape.quadraticCurveTo(w1, h, w1 - c, h);
    shape.lineTo(-w1 + c, h);
    shape.quadraticCurveTo(-w1, h, -w1 - 0.005, h - c);
    shape.lineTo(-w0 + 0.005, c);
    shape.quadraticCurveTo(-w0, 0, -w0 + c, 0);
    const block = new THREE.ExtrudeGeometry(shape, { depth: 0.19, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 6 });
    const stand = new THREE.ShaderMaterial({
      uniforms: {
        ...this.shared,
        uWood1: this.tone([0.15, 0.105, 0.27], [0.3, 0.125, 0.1], [0.26, 0.08, 0.27], undefined, undefined, LAMP.wood),
        uWood2: this.tone([0.34, 0.29, 0.52], [0.62, 0.315, 0.165], [0.56, 0.23, 0.55], undefined, undefined, LAMP.woodLit),
        uType1: this.tone([0.38, 0.31, 0.6], [0.62, 0.33, 0.24], [0.6, 0.28, 0.6], undefined, undefined, LAMP.grain),
        uType2: this.tone([0.74, 0.7, 0.92], [0.98, 0.62, 0.36], [0.92, 0.6, 0.9], undefined, undefined, LAMP.grainLit),
        uType3: this.tone([0.95, 0.94, 1], [1, 0.9, 0.74], undefined, undefined, undefined, LAMP.grainWord),
      },
      vertexShader: ROOM_VERT,
      fragmentShader: `${TEXT}
        ${SKIN}
        uniform vec3 uWood1, uWood2, uType1, uType2, uType3;
        varying vec3 vP, vN, vW, vWN;
        void main() {
          vec2 t = skin(vP, vN, vec2(.0385, .060), 47., .42);
          vec3 d = vW - uMoon;
          float near = exp(-dot(d, d) * 6.5);
          float glow = (.62 + .85 * near) * mix(.70, 1., uRoom) * (.95 + .12 * uKick);
          vec3 wood = mix(uWood1, uWood2, near);
          vec3 type = mix(uType1, uType2, near);
          vec3 col = mix(wood, mix(type, uType3, .75 * t.y), clamp(t.x * 1.45, 0., 1.)) * glow;
          col *= .62 + .38 * max(vWN.z, vWN.y);
          col += light(vW, normalize(vWN)) * .12;
          gl_FragColor = vec4(col * uDip, 1.);
        }`,
    });
    this.cast(this.add(block.translate(MOON.x + 0.004, -0.05, -1.335), stand));
  }

  buildArm() {
    const { x, z } = PIVOT;
    const silver = this.metal({ tint: [1.32, 1.24, 1.36], seed: 40, type: 0.35 });
    const lilac = this.metal({ tint: [1.12, 1.05, 1.3], cell: [0.016, 0.026], seed: 41, type: 0.55 });

    // A low chrome drum, bright at the rim.
    const lathe = (points, material, parent) => this.cast(this.add(new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a, b)), 72), material, parent));
    lathe([[0.182, -0.05], [0.182, -0.036], [0.172, -0.026], [0.166, 0.06], [0.16, 0.07]], this.metal({ tint: [0.95, 0.9, 1.02], cell: [0.03, 0.05], seed: 42, streaks: 1, type: 0.6 })).position.set(x, 0, z);
    const top = new THREE.ShaderMaterial({
      uniforms: { ...this.shared, uCatch: this.tone([0.74, 0.73, 0.82], [0.84, 0.8, 0.46]) },
      vertexShader: ROOM_VERT,
      fragmentShader: `${TEXT}
        ${SKIN}
        uniform vec3 uCatch;
        varying vec3 vP, vN, vW, vWN;
        void main() {
          vec2 d = (vW.xz - vec2(${x.toFixed(3)}, ${z.toFixed(3)})) / .161;
          vec2 t = skin(vP, vN, vec2(.030, .046), 43., .3);
          // upright smears, as on the side
          float band = .5 + .5 * sin(d.x * 7.5 + .9) * cos(d.x * 3.1 - .5);
          vec3 lit = mix(uCatch, mix(vec3(.60, .57, .70), vec3(.62, .60, .56), uHome), smoothstep(-.7, .8, d.y));
          float edge = smoothstep(.35, 1., abs(d.x)) * .55 + smoothstep(.1, -1., d.y) * .6;
          vec3 c = mix(mix(vec3(.085, .060, .135), vec3(.085, .078, .070), uHome), lit, clamp(edge + .55 * smoothstep(.42, .88, band), 0., 1.));
          c *= .62 + .95 * t.x + .35 * t.x * t.y;
          c *= 1. - .55 * smoothstep(.42, .30, length(d)); // the shade under the post
          gl_FragColor = vec4(c * mix(.66, 1., uRoom) * uDip, 1.);
        }`,
    });
    this.add(new THREE.CircleGeometry(0.161, 64).rotateX(-Math.PI / 2).translate(x, 0.07, z), top);
    const bright = new THREE.ShaderMaterial({
      uniforms: { ...this.shared },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${TEXT}
        varying vec3 vW;
        void main() {
          float a = atan(vW.x - ${x.toFixed(3)}, vW.z - (${z.toFixed(3)}));
          float shine = .34 + .86 * pow(.5 + .5 * cos(a - .35), 2.) + .5 * pow(.5 + .5 * cos(a - 2.6), 8.);
          gl_FragColor = vec4(vec3(.86, .84, .88) * shine * mix(.6, .95, uRoom) * uDip, 1.);
        }`,
    });
    const ring = (radius, y, thick) => this.add(new THREE.TorusGeometry(radius, thick, 8, 80).rotateX(Math.PI / 2).translate(x, y, z), bright);
    ring(0.183, -0.043, 0.0052);
    ring(0.163, 0.069, 0.0032);
    lathe([[0.062, 0.07], [0.058, 0.082], [0.044, 0.09], [0.042, 0.15], [0.05, 0.158]], lilac).position.set(x, 0, z);

    this.arm = new THREE.Group();
    this.arm.position.copy(PIVOT);
    this.arm.rotation.order = 'YXZ';
    this.scene.add(this.arm);

    // Behind the pivot: the gimbal, a pale collar, and a fat counterweight tipped up at the lamp.
    const tail = new THREE.Group();
    tail.rotation.x = -Math.PI / 2 + 0.2; // local +y runs back, and up a little
    tail.scale.setScalar(1.16);
    this.arm.add(tail);
    lathe([[0.001, -0.052], [0.036, -0.05], [0.046, -0.038], [0.048, 0.03], [0.044, 0.04], [0.001, 0.042]], lilac, tail);
    const collar = this.metal({ tint: [1.75, 1.45, 1.5], seed: 44, type: 0.2 });
    lathe([[0.03, 0.04], [0.045, 0.043], [0.045, 0.054], [0.03, 0.057]], collar, tail);
    lathe([[0.028, 0.05], [0.028, 0.078]], silver, tail);
    lathe([[0.03, 0.074], [0.056, 0.078], [0.063, 0.088], [0.063, 0.118]], lilac, tail);
    lathe([[0.0645, 0.118], [0.0655, 0.121], [0.0655, 0.129], [0.0645, 0.132]], collar, tail);
    lathe([[0.063, 0.132], [0.063, 0.196], [0.056, 0.207], [0.05, 0.208]], lilac, tail);
    lathe([[0.05, 0.207], [0.046, 0.2], [0.001, 0.2]], this.metal({ tint: [0.62, 0.55, 0.8], seed: 45, type: 0.3 }), tail);

    const curve = new THREE.CatmullRomCurve3([V(0, 0.004, 0.02), V(-0.01, 0.006, 0.16), V(0.018, -0.004, 0.38), V(0.055, -0.03, 0.66), V(0.045, -0.075, 0.9), V(0.005, -0.13, 1.07)]);
    this.cast(this.add(new THREE.TubeGeometry(curve, 72, 0.0135, 14), silver, this.arm));
    this.add(new THREE.CylinderGeometry(0.021, 0.025, 0.05, 24).rotateX(Math.PI / 2).translate(-0.002, 0.004, 0.066), collar, this.arm);
    const head = new THREE.Group();
    head.position.set(0.0, -0.148, 1.13);
    head.rotation.set(0.12, -0.32, 0);
    this.arm.add(head);
    this.cast(this.add(boxes([{ size: [0.082, 0.03, 0.17], at: [0, 0, 0] }]), lilac, head));
    this.add(boxes([{ size: [0.05, 0.018, 0.1], at: [0, -0.02, 0.01] }]), this.plain(...same([0.604, 0.525, 0.651])), head);
    const lift = new THREE.CatmullRomCurve3([V(0.035, 0.0, 0.03), V(0.08, 0.006, 0.045), V(0.125, 0.018, 0.04)]);
    this.add(new THREE.TubeGeometry(lift, 12, 0.005, 8), silver, head);
    // a generous invisible handle
    const grab = this.add(new THREE.BoxGeometry(0.2, 0.2, 1.2).translate(0, -0.05, 0.6), new THREE.MeshBasicMaterial({ visible: false }), this.arm);
    grab.userData.pick = { kind: 'toggle' };
    this.pickable.push(grab);
  }

  // The small stuff you only see when you look: trim, screws, switches, vents.
  buildDetails() {
    const edge = this.plain([0.34, 0.27, 0.56], [0.62, 0.4, 0.34], [0.42, 0.46, 0.78]);
    const dark = this.plain([0.035, 0.025, 0.07], [0.05, 0.028, 0.05], [0.02, 0.035, 0.07]);
    const steel = this.metal({ tint: [1, 0.94, 1.15], seed: 170, type: 0.25 });
    // turntable
    this.trim(this.scene, [2.42, 0.15, 2.34], [0.08, -0.125, -0.03], edge, 0.006);
    const feet = [];
    for (const x of [-0.98, 1.14]) for (const z of [-1.02, 0.98]) {
      feet.push({ size: [0.2, 0.05, 0.2], at: [x, -0.225, z], tint: 0.4 });
      this.add(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 18).translate(x < 0 ? -1.07 : 1.23, -0.047, z < 0 ? -1.14 : 1.08), steel);
    }
    this.cast(this.add(boxes(feet), this.room({ tint: [0.6, 0.55, 0.8], tint2: [0.7, 0.55, 0.7], real: REAL.feet, seed: 171, tinted: true })));
    const keys = this.room({ tint: [1.5, 1.35, 2.1], tint2: [1.9, 1.5, 1.6], tint3: [1.3, 1.5, 2], real: REAL.knob, seed: 172, cell: [0.017, 0.028], wordy: 0, tinted: true, gloss: 1 });
    this.cast(this.add(boxes([{ size: [0.105, 0.022, 0.06], at: [-0.99, -0.04, 1.03] }, { size: [0.06, 0.016, 0.035], at: [-0.42, -0.043, 1.07], tint: 1.3 }, { size: [0.06, 0.016, 0.035], at: [-0.34, -0.043, 1.07], tint: 0.8 }]), keys));
    this.add(new THREE.TorusGeometry(0.062, 0.004, 8, 40).rotateX(Math.PI / 2).translate(-0.83, -0.046, 0.86), steel);
    // amplifier: a lip, a row of switches, vents behind the valves
    this.trim(this.scene, [1.5, 0.43, 0.62], [-0.12, -0.035, -1.62], edge, 0.005);
    this.trim(this.scene, [0.36, 0.3, 0.34], [0.36, 0.33, -1.72], edge, 0.004);
    const slots = [];
    for (let i = 0; i < 9; i++) slots.push({ size: [0.02, 0.003, 0.2], at: [-0.8 + i * 0.042, 0.1815, -1.6] });
    for (let i = 0; i < 7; i++) slots.push({ size: [0.24, 0.007, 0.004], at: [0.36, 0.235 + i * 0.018, -1.549] });
    this.add(boxes(slots), dark);
    const knobs = [];
    for (const x of [0.33, 0.5]) {
      this.cast(this.add(new THREE.CylinderGeometry(0.04, 0.044, 0.045, 28).rotateX(Math.PI / 2).translate(x, 0.04, -1.29), steel));
      knobs.push({ size: [0.006, 0.026, 0.004], at: [x + 0.008, 0.056, -1.266] });
    }
    for (let i = 0; i < 5; i++) knobs.push({ size: [0.012, 0.03, 0.02], at: [-0.68 + i * 0.045, -0.13, -1.3] });
    this.add(boxes(knobs), edge);
    for (const x of [-0.3, -0.13, 0.045]) {
      this.add(new THREE.CylinderGeometry(0.056, 0.062, 0.03, 28).translate(x, 0.193, -1.68), steel);
      this.add(new THREE.TorusGeometry(0.054, 0.0035, 8, 36).rotateX(Math.PI / 2).translate(x, 0.212, -1.68), edge);
    }
    // plant pot rim, and a line of light along the shelf
    this.add(new THREE.TorusGeometry(0.226, 0.004, 8, 56).rotateX(Math.PI / 2).translate(-1.02, 0.119, -1.5), edge);
    this.add(boxes([{ size: [6.05, 0.006, 0.006], at: [2.37, 0.625, -1.87] }, { size: [6.05, 0.006, 0.006], at: [2.37, 1.4, -1.93] }]), edge);
  }

  buildFloor() {
    this.street = new THREE.DataTexture(new Uint8Array(256 * 4), 256, 1, THREE.RGBAFormat);
    this.street.magFilter = this.street.minFilter = THREE.LinearFilter;
    this.mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType });
    this.floorMat = new THREE.ShaderMaterial({
      vertexShader: FLOOR_VERT,
      fragmentShader: FLOOR_FRAG,
      uniforms: {
        ...this.shared,
        uVinylTurn: { value: 0 },
        uMelt: { value: 0 },
        uHouse: { value: 0 },
        uBrake: { value: 0 },
        uNeedle: { value: new THREE.Vector2(0.5, -0.3) },
        uGroove: { value: new THREE.Vector2(night.RIM, night.YARD) },
        uCar: { value: new THREE.Vector4() },
        uCarOn: { value: 0 },
        uStreet: { value: this.street },
        uMirror: { value: this.mirror.texture },
      },
    });
    const floor = (this.floor = this.add(new THREE.CircleGeometry(1, 160).rotateX(-Math.PI / 2).translate(0, 0.006, 0), this.floorMat));
    floor.userData.pick = { kind: 'toggle' };
    this.power.userData.pick = { kind: 'toggle' };
    this.pickable.push(floor, this.power);
  }

  // ---------------------------------------------------------------- the city

  buildCity(seed) {
    const roll = dice(seed * 7919 + 13);
    const list = [];
    const avenue = Array.from({ length: 60 }, (_, i) => night.road(night.IN + (night.OUT * (i + 0.5)) / 60));
    for (const side of [1, -1]) {
      let k = side > 0 ? 0.012 : 0.02;
      while (k < 0.985) {
        const r0 = night.RIM + (night.YARD - night.RIM) * k;
        const w = 0.066 + 0.046 * roll();
        const d = 0.074 + 0.014 * roll();
        const r = r0 + side * (night.WIDE / 2 + 0.012 + d / 2);
        const half = (w / 2 + 0.006) / Math.max(r, 0.1) / (Math.PI * 3);
        const here = k + half;
        k += half * 2;
        if (r - d / 2 < 0.205 || r + d / 2 > 0.99 || roll() < 0.05) continue;
        const angle = (1 - here) * Math.PI * 3 - Math.PI / 2;
        const clear = night.WIDE / 2 + 0.008 + 0.46 * Math.hypot(w, d);
        if (avenue.some(([ax, ay]) => Math.hypot(ax - r * Math.cos(angle), ay - r * Math.sin(angle)) < clear)) continue; // the avenue runs through here
        list.push({ x: r * Math.cos(angle), y: r * Math.sin(angle), w, d, rot: angle + Math.PI / 2 + (roll() - 0.5) * 0.06, luck: roll(), q: here * night.IN, kind: roll() });
      }
    }
    this.city = list;
    const n = list.length;
    const shell = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const g = new THREE.InstancedBufferGeometry();
    g.index = shell.index;
    g.attributes.position = shell.attributes.position;
    g.attributes.normal = shell.attributes.normal;
    g.instanceCount = n;
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((b) => [b.x, b.y])), 2));
    g.setAttribute('iShape', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((b) => [b.w, b.d, b.rot, b.luck])), 4));
    this.life = new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((b) => [0, 0, b.kind])), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iLife', this.life);

    if (this.cityMesh) {
      this.cityMesh.geometry.dispose();
      this.cityMesh.geometry = this.cityMirror.geometry = g;
      return;
    }
    const material = (flip) =>
      new THREE.ShaderMaterial({ vertexShader: CITY_VERT, fragmentShader: CITY_FRAG, side: THREE.DoubleSide, uniforms: { ...this.shared, uFlip: { value: flip } } });
    this.cityMesh = this.add(g, material(1));
    this.cityMirror = this.add(g, material(-1), this.mirrorScene);
    this.cityMesh.frustumCulled = this.cityMirror.frustumCulled = false;
  }

  buildLamps() {
    const n = 52;
    const spots = [];
    for (let i = 0; i < n; i++) {
      const q = (2 * (i + 0.5)) / n;
      const [x, y] = night.road(q);
      const r = Math.hypot(x, y);
      const out = (i % 2 ? 1 : -1) * (night.WIDE / 2 + 0.003);
      const k = q < night.IN ? q / night.IN : 1 + (q - night.IN) / night.OUT; // 0..1 the groove, 1..2 the avenue
      spots.push({ k, x: x * (1 + out / r), y: y * (1 + out / r) });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(spots.flatMap((s) => [s.x, 0.062, -s.y]), 3));
    g.setAttribute('k', new THREE.Float32BufferAttribute(spots.map((s) => s.k), 1));
    this.lampMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { ...this.shared, uStreet: { value: this.street }, uSize: { value: 10 }, uGlowMap: { value: this.glow } },
      vertexShader: `attribute float k; uniform sampler2D uStreet; uniform float uSize; varying float on;
        void main() { on = k < 1. ? texture2D(uStreet, vec2(k, .5)).r : texture2D(uStreet, vec2(k - 1., .5)).g; vec4 e = modelViewMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * e; gl_PointSize = uSize / -e.z; }`,
      fragmentShader: `precision highp float; uniform sampler2D uGlowMap; uniform float uDip, uKick; varying float on;
        void main() { gl_FragColor = vec4(vec3(1., .78, .42) * texture2D(uGlowMap, gl_PointCoord).a * on * (.6 + 1.1 * uKick) * uDip, 1.); }`,
    });
    const points = new THREE.Points(g, this.lampMat);
    points.frustumCulled = false;
    this.platter.add(points);
  }

  buildHouse() {
    this.home = new THREE.Group();
    this.platter.add(this.home);
    const wall = (this.wallMat = this.room({ tint: [1.3, 1.1, 1.1], glow: [0, 0, 0], seed: 60, cell: [0.014, 0.024], wordy: 0, tinted: true }));
    this.add(boxes([{ size: [0.17, 0.09, 0.125], at: [0, 0.045, 0] }]), wall, this.home);
    const gable = new THREE.Shape([new THREE.Vector2(-0.083, 0), new THREE.Vector2(0.083, 0), new THREE.Vector2(0, 0.082)]);
    const roof = new THREE.ExtrudeGeometry(gable, { depth: 0.2, bevelEnabled: false }).translate(0, 0.088, -0.1).rotateY(Math.PI / 2);
    this.roofMat = this.room({ tint: [1.5, 0.42, 0.4], glow: [0, 0, 0], seed: 61, cell: [0.014, 0.022], wordy: 0, base: 0.7 });
    this.add(roof, this.roofMat, this.home);
    this.add(boxes([{ size: [0.024, 0.07, 0.024], at: [0.045, 0.16, -0.025] }]), this.room({ tint: [1, 0.6, 0.6], seed: 62, tinted: true }), this.home);
    this.panes = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const w = [];
    for (const x of [-0.05, 0.05]) w.push({ size: [0.036, 0.036, 0.002], at: [x, 0.05, 0.0635] }, { size: [0.036, 0.036, 0.002], at: [x, 0.05, -0.0635] });
    for (const s of [-1, 1]) w.push({ size: [0.002, 0.034, 0.04], at: [s * 0.086, 0.05, 0] }, { size: [0.002, 0.026, 0.024], at: [s * 0.086, 0.115, 0] });
    w.push({ size: [0.028, 0.056, 0.002], at: [0, 0.029, 0.0635] });
    this.add(boxes(w), this.panes, this.home);
    this.homeGlow = this.halo([1, 0.55, 0.18], 0.6, V(0, 0.07, 0), this.platter, 0.4);

    this.smoke = [];
    for (let i = 0; i < 6; i++) this.smoke.push(this.halo([0.32, 0.36, 0.5], 0.05, V(0, 0, 0), this.scene, 0));

    this.figure = new THREE.Group();
    const coat = new THREE.MeshBasicMaterial({ color: 0xd99a1c });
    this.add(new THREE.CapsuleGeometry(0.0095, 0.026, 4, 10).translate(0, 0.024, 0), coat, this.figure);
    this.add(new THREE.SphereGeometry(0.0085, 12, 8).translate(0, 0.055, 0), new THREE.MeshBasicMaterial({ color: 0xf2c25c }), this.figure);
    this.platter.add(this.figure);
  }

  buildCar() {
    this.car = new THREE.Group();
    this.platter.add(this.car);
    // drawn nose-first along +x
    const paint = new THREE.ShaderMaterial({
      uniforms: { ...this.shared, uPaint: { value: new THREE.Color(0.9, 0.8, 0.88) } },
      vertexShader: 'varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `${TEXT}
        uniform vec3 uPaint; varying vec3 vW, vN;
        void main() {
          vec3 n = normalize(vN);
          vec3 col = uPaint * (.30 + .60 * max(n.y, 0.) + .16 * max(n.z, 0.));
          col += light(vW, n) * .5;
          gl_FragColor = vec4(col * uDip, 1.);
        }`,
    });
    const slab = (pts, depth, mat, y = 0) => {
      const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
      return this.add(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.0022, bevelThickness: 0.0022, bevelSegments: 2 }).translate(0, y, -depth / 2), mat, this.car);
    };
    slab([[-0.086, 0.01], [0.087, 0.01], [0.089, 0.019], [0.035, 0.029], [-0.045, 0.031], [-0.086, 0.029]], 0.07, paint);
    slab([[-0.05, 0.031], [0.036, 0.029], [0.006, 0.049], [-0.032, 0.05]], 0.052, new THREE.MeshBasicMaterial({ color: 0x15101f }));
    slab([[-0.034, 0.05], [0.004, 0.0495], [0.002, 0.052], [-0.031, 0.0525]], 0.047, paint);
    this.add(
      boxes([-1, 1].flatMap((s) => [{ size: [0.026, 0.02, 0.008], at: [0.052, 0.011, s * 0.036] }, { size: [0.026, 0.02, 0.008], at: [-0.053, 0.011, s * 0.036] }])),
      new THREE.MeshBasicMaterial({ color: 0x07050c }),
      this.car,
    );
    this.headlights = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.taillights = new THREE.MeshBasicMaterial({ color: 0x000000 });
    this.add(boxes([-1, 1].map((s) => ({ size: [0.004, 0.006, 0.017], at: [0.0895, 0.018, s * 0.024] }))), this.headlights, this.car);
    this.add(boxes([{ size: [0.004, 0.008, 0.064], at: [-0.0885, 0.021, 0] }]), this.taillights, this.car);
    this.lampFront = this.halo([1, 0.92, 0.75], 0.16, V(0.105, 0.022, 0), this.car, 0.6);
    this.lampRear = this.halo([1, 0.12, 0.06], 0.17, V(-0.1, 0.022, 0), this.car, 0.6);
  }

  buildRain() {
    const n = this.calm ? 0 : 230;
    const roll = dice(99);
    const quad = new THREE.PlaneGeometry(1, 1);
    const make = (flat) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = quad.index;
      g.attributes.position = quad.attributes.position;
      g.instanceCount = n;
      const r = dice(5);
      g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: Math.max(1, n) * 3 }, () => r())), 3));
      const m = new THREE.Mesh(
        g,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          uniforms: { ...this.shared, uWet: (this.wet ??= { value: 0 }) },
          vertexShader: `attribute vec3 iSeed; uniform float uTime; varying vec2 q; varying float fade;
            float h(float x) { return fract(sin(x * 91.7) * 43758.5); }
            void main() {
              q = position.xy * 2.;
              float c = uTime * (.55 + .3 * iSeed.z) + iSeed.x * 17.;
              float n = floor(c), f = c - n;
              float a = h(n + iSeed.x * 31.) * 6.2831853, r = sqrt(h(n * 1.7 + iSeed.y * 53.)) * 1.02;
              vec3 at = vec3(cos(a) * r, .008, sin(a) * r);
              ${
                flat
                  ? 'float s = clamp((f - .5) * 2.6, 0., 1.); fade = step(.5, f) * (1. - s); at.xz += position.xy * (.008 + .05 * s);'
                  : 'fade = step(f, .5) * smoothstep(0., .12, f); at.y += (.5 - f) * 2.9; at.x += position.x * .0032; at.y += position.y * .085;'
              }
              gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.);
            }`,
          fragmentShader: `precision highp float; varying vec2 q; varying float fade; uniform float uWet, uDip;
            void main() {
              ${flat ? 'float d = length(q); float a = smoothstep(.22, .0, abs(d - .72)) * .30;' : 'float a = (1. - abs(q.x)) * (.5 - .5 * q.y) * .30;'}
              gl_FragColor = vec4(vec3(.62, .66, .95) * a * fade * uWet * uDip, 1.);
            }`,
        }),
      );
      m.frustumCulled = false;
      m.visible = n > 0;
      this.scene.add(m);
    };
    roll();
    make(false);
    make(true);
  }

  // ---------------------------------------------------------------- your songs, on the shelf

  setSongs(songs) {
    for (const s of this.spines) {
      this.scene.remove(s.mesh);
      s.mesh.geometry.dispose();
      s.mesh.material.forEach((m) => (m.map?.dispose(), m.dispose()));
    }
    this.pickable = this.pickable.filter((m) => m.userData.pick.kind !== 'song');
    this.thumbs = matchMedia('(max-width: 820px), (max-height: 480px)').matches; // no list to pick from, only fingers
    const step = clamp(1.75 / Math.max(songs.length, 1), 0.052, this.thumbs ? 0.17 : 0.098);
    this.spines = songs.map((song, i) => {
      const w = step * 0.84;
      const h = 0.71;
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = Math.round((1024 * w) / h);
      const g = c.getContext('2d');
      const paint = (look) => {
        g.fillStyle = look.back;
        g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.fillRect(0, c.height - 7, c.width, 7);
        g.fillRect(0, 0, c.width, 4);
        const size = Math.min(c.height * 0.56, 76);
        g.textBaseline = 'middle';
        g.font = `700 ${size}px "DejaVu Sans Mono", monospace`;
        g.fillStyle = '#fff';
        g.fillText(song.title, 34, c.height * 0.53, 940);
        const used = Math.min(940, g.measureText(song.title).width) + 34;
        if (used < 760) {
          g.font = `400 ${size * 0.72}px "DejaVu Sans Mono", monospace`;
          g.fillStyle = look.small;
          g.globalAlpha = 0.78;
          g.fillText(song.artist ?? '', used + 40, c.height * 0.54, 990 - used - 40);
        }
      };
      paint(this.cardboard(i));
      const map = new THREE.CanvasTexture(c);
      map.anisotropy = 8;
      map.center.set(0.5, 0.5);
      const face = new THREE.MeshBasicMaterial({ map });
      const edge = new THREE.MeshBasicMaterial({ color: this.cardboard(i).edge });
      const box = new THREE.BoxGeometry(w, h, 0.26);
      // turn the lettering so it runs down the spine
      const uv = box.attributes.uv;
      for (let v = 16; v < 20; v++) uv.setXY(v, 1 - (box.attributes.position.getY(v) / h + 0.5), box.attributes.position.getX(v) / w + 0.5);
      const mesh = new THREE.Mesh(box, [edge, edge, edge, edge, face, edge]);
      mesh.position.set(-0.5 + step * (i + 0.5), 0.625 + h / 2, -2);
      mesh.userData.pick = { kind: 'song', index: i };
      this.scene.add(mesh);
      this.pickable.push(mesh);
      const repaint = (look) => {
        paint(look);
        map.needsUpdate = true;
        edge.color.set(look.edge);
      };
      return { mesh, face, repaint, wide: step, out: 0, hot: 0 };
    });
  }

  // What colour the front records are right now, part of the way from one look to the next.
  cardboard(i) {
    const [from, to] = this.shelves;
    const k = ease(0, 1, this.fade);
    const mix = (a, b) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
    return { back: mix(from.back[i % from.back.length], to.back[i % to.back.length]), small: mix(from.small, to.small), edge: mix(from.edge, to.edge) };
  }

  // Start changing everything over. draw() does it bit by bit.
  become(name, words, index) {
    this.current = index;
    this.words = { extra: words, room: name, done: 0 };
    const now = this.spines.map((_, i) => this.cardboard(i)); // even if they were still changing
    if (now.length) this.shelves = [{ back: now.map((c) => c.back), small: now[0].small, edge: now[0].edge }, SPINES[name] ?? SPINES.usual];
    this.painted = 0;
  }

  // A new record on the platter: its words, its city, its water.
  putOn(song, index) {
    this.become(song.scene, [song.title, song.artist ?? ''], index);
    if (song.scene === 'let_it_happen') this.currents.reset();
    else if (song.scene === 'night_drive') this.buildCity(index + 1);
  }

  // Nobody has picked anything.
  goHome() {
    this.become('home', [], -1);
  }

  // The record is just a record again.
  settle() {
    this.currents.reset();
  }

  pick(clientX, clientY) {
    const b = this.canvas.getBoundingClientRect();
    const x = ((clientX - b.left) / b.width) * 2 - 1;
    const y = 1 - ((clientY - b.top) / b.height) * 2;
    this.ray.setFromCamera(new THREE.Vector2(x, y), this.camera);
    const hit = this.ray.intersectObjects(this.pickable, false)[0]?.object.userData.pick;
    if (hit || !this.thumbs) return hit ?? null;
    // a finger that just missed a record meant the nearest one
    const [px, py] = [clientX - b.left, clientY - b.top];
    let [best, near] = [null, 16];
    for (const { mesh, wide } of this.spines) {
      const { x: mx, y: my } = mesh.position;
      const [l, t] = this.spot(mx - wide / 2, my + 0.36, -1.87).map((v, i) => v * [b.width, b.height][i]);
      const [r, d] = this.spot(mx + wide / 2, my - 0.36, -1.87).map((v, i) => v * [b.width, b.height][i]);
      const off = Math.hypot(Math.max(l - px, px - r, 0), Math.max(t - py, py - d, 0));
      if (off < near) [best, near] = [mesh.userData.pick, off];
    }
    return best;
  }

  // Where a point in the room lands on the canvas, as fractions across and down.
  spot(x, y, z) {
    const c = Math.cos(PITCH);
    const s = Math.sin(PITCH);
    const [dx, dy, dz] = [x - EYE.x, y - EYE.y, z - EYE.z];
    const depth = -(dz * c - dy * s);
    const L = this.lens;
    return [(dx / depth - L.l) / (L.r - L.l), (L.t - (dy * c + dz * s) / depth) / (L.t - L.b)];
  }

  // How tall something at the middle of the record can be and still stay below this line on the canvas.
  roomBelow(down) {
    const L = this.lens;
    const ty = L.t - down * (L.t - L.b);
    const c = Math.cos(PITCH);
    const s = Math.sin(PITCH);
    return EYE.y + (EYE.z / (c - ty * s)) * (ty * c + s);
  }

  look(x, y) {
    if (!this.calm) this.swayTo.set(x, y);
  }

  // ---------------------------------------------------------------- lens and post

  buildPost() {
    this.darkroom = new Darkroom(this.gl, this.shared);
  }

  // Fit a must-see rectangle of the 1080-wide frame into the canvas, whatever its shape.
  resize(width, height, ratio) {
    const tall = height / width > 1.1;
    const must = tall ? { x0: 38, x1: 1026, y0: 60, y1: 1262 } : { x0: 60, x1: 1070, y0: 62, y1: 1240 };
    const s = Math.min(width / (must.x1 - must.x0), height / (must.y1 - must.y0));
    const cx = (must.x0 + must.x1) / 2;
    // A tall frame keeps the table at the bottom and gives the spare height to the shelf.
    const cy = (must.y0 + must.y1) / 2 - (tall ? Math.max(0, height / s - (must.y1 - must.y0)) * 0.12 : 0);
    this.lens = {
      l: (cx - width / s / 2 - 540) / FOCAL,
      r: (cx + width / s / 2 - 540) / FOCAL,
      t: (715 - cy + height / s / 2) / FOCAL,
      b: (715 - cy - height / s / 2) / FOCAL,
    };
    this.darkroom.print.uniforms.span.value.set((1080 * s) / width, (1330 * s) / height).multiplyScalar(0.62);
    this.darkroom.print.uniforms.centre.value.set(0.5 + ((490 - cx) * s) / width, 0.5 + ((cy - 760) * s) / height);
    this.gl.setPixelRatio(ratio);
    this.gl.setSize(width, height, false);
    this.mirror.setSize(Math.max(2, Math.round((width * ratio) / 2)), Math.max(2, Math.round((height * ratio) / 2)));
    this.gl.getDrawingBufferSize(this.shared.uRes.value);
    this.darkroom.resize(this.shared.uRes.value.x, this.shared.uRes.value.y);
    this.lampMat.uniforms.uSize.value = 0.075 * s * ratio * FOCAL;
    this.mercury.resize(this.shared.uRes.value.x, this.shared.uRes.value.y, s * ratio);
    this.panther.resize(s * ratio, this.shared.uRes.value.x, this.shared.uRes.value.y);
    this.circuit.resize(s * ratio, this.shared.uRes.value.x, this.shared.uRes.value.y);
    this.hang();
  }

  // ---------------------------------------------------------------- one frame

  // s: seconds since the needle dropped. bye: seconds since the music stopped. arm: 0 parked, 1 playing.
  // side: progress through the song. away: 0 here, 1 packed up in a hurry.
  draw({ dt, now, s: seconds, bye: after = 0, arm, lift, side, away, vinylTurn, kick, level, dip, playing, hover, song, time = 0, moving = false, resumed = null, home = false }) {
    const u = this.shared;
    const liquid = !home && song.scene === 'let_it_happen';
    const hot = !home && song.scene === 'liquid_chrome';
    const loud = !home && song.scene === 'warehouse';
    const prowling = !home && song.scene === 'star_panther';
    const racing = !home && song.scene === 'grand_prix';
    const told = !home && song.scene === 'yugas';
    const other = liquid || hot || loud || prowling || racing || told;
    const sec = other ? 0 : seconds;
    const bye = other ? 0 : after;
    // every colour in the room slides over to the new record's
    const look = home ? HOME : Math.max(0, PALETTES.indexOf(song.scene));
    if (look !== this.palette) {
      this.pace = look === HOME || this.palette === HOME ? 1 / SLOWLY : 0.9; // from an ordinary room into a song is a long way
      this.palette = look;
      this.fade = 0;
      for (const t of this.tones) t.mark();
    }
    if (this.fade < 1) {
      this.fade = Math.min(1, this.fade + dt * this.pace);
      for (const t of this.tones) t.set(ease(0, 1, this.fade), look);
    }
    const slide = (v, on) => clamp(v + clamp((on ? 1 : 0) - v, -dt * this.pace, dt * this.pace));
    this.mood = slide(this.mood, liquid);
    this.heat = slide(this.heat, hot);
    this.hall = slide(this.hall, loud);
    this.wild = slide(this.wild, prowling);
    this.race = slide(this.race, racing);
    this.dream = slide(this.dream, told);
    this.rest = slide(this.rest, home);
    // the words on the walls and the front records come along a little at a time
    if (this.words && this.words.done < WORD_ROWS) {
      const to = Math.max(this.words.done, Math.ceil(this.fade * WORD_ROWS));
      if (to > this.words.done) setWords(u.uWords.value, this.words.extra, this.words.room, this.words.done, to);
      this.words.done = to;
    }
    if (this.painted < 1 && (this.fade >= 1 || this.fade - this.painted > 0.07)) {
      this.painted = this.fade;
      this.spines.forEach((sp, i) => sp.repaint(this.cardboard(i)));
    }
    const mood = ease(0, 1, this.mood);

    const here = 1 - ease(0, 1, away);
    const turn = night.spin(sec);
    u.uTime.value = now;
    u.uTurn.value = turn;
    u.uBeat.value = u.uKick.value = kick;
    u.uDip.value = dip;
    this.wet.value = night.roomlight(sec, bye) * here;
    const heat = ease(0, 1, this.heat);
    const hall = ease(0, 1, this.hall);
    const wild = ease(0, 1, this.wild);
    const race = ease(0, 1, this.race);
    const dream = ease(0, 1, this.dream);
    u.uRoom.value = Math.max(this.wet.value, mood, heat, hall, wild, race, dream, ease(0, 1, this.rest));
    this.floor.visible = Math.max(mood, heat, hall, wild, race, dream) < 0.995;
    this.currents.step({ dt, resumed, bye: after, time: liquid ? time : -9, song, away, show: mood, moving: liquid && moving, turn: vinylTurn });

    // the arm, and where its needle is
    const swing = ARM_REST + (ARM_IN[0] + (ARM_IN[1] - ARM_IN[0]) * side) * arm;
    this.touch.step(dt, now);
    const [up_, wobble] = this.nudge ?? [0, 0];
    this.arm.rotation.set(-0.075 * lift - up_, -swing, wobble);
    const reachTo = (a) => [PIVOT.x - Math.sin(a) * 1.19, -(PIVOT.z + Math.cos(a) * 1.19)];
    const tip = reachTo(swing);
    const groove = reachTo(ARM_IN[0] + (ARM_IN[1] - ARM_IN[0]) * side); // where the needle belongs, even once it has lifted
    const f = this.floorMat.uniforms;
    f.uNeedle.value.set(groove[0], groove[1]);
    f.uVinylTurn.value = vinylTurn;
    this.mercury.step({ resumed, fit: this.fit ?? 1, s: hot ? seconds : 0, bye: hot ? after : 0, time: hot ? time : 0, song, away: hot ? away : 0, show: heat, turn: vinylTurn, kick, needle: groove, now, calm: this.calm });
    this.rave.step({ s: loud ? seconds : 0, bye: loud ? after : 0, time: loud ? time : 0, song, away: loud ? away : 0, show: hall, turn: vinylTurn, kick, needle: groove, arm: swing, now });
    this.panther.step({ dt, s: prowling ? seconds : 0, bye: prowling ? after : 0, time: prowling ? time : 0, song, away: prowling ? away : 0, show: wild, turn: vinylTurn, kick, needle: groove });
    this.circuit.step({ on: racing, s: seconds, bye: after, time, away: racing ? away : 0, show: race, turn: vinylTurn, kick, needle: groove, now });
    this.lila.step({ dt, on: told, s: seconds, bye: after, time, away: told ? away : 0, show: dream, turn: vinylTurn, kick, needle: groove });
    // the shelf hops along in eighths
    if (heat > 0) {
      const n = Math.floor(((time - song.kick) * song.bpm) / 30);
      const b = this.bars.value;
      for (let i = 0; i < b.length; i++) {
        const wild = Math.abs(Math.sin(i * 1.71 + n * 2.33) * Math.sin(i * 0.63 - n * 1.13)) ** 0.8;
        const to = playing ? 1.2 + 6.8 * wild * (0.62 + 0.5 * kick) : 1;
        b[i] += (to - b[i]) * Math.min(1, dt * (to > b[i] ? 18 : 4.5));
      }
    }
    f.uMelt.value = night.melted(sec, bye) * here;

    // the street
    const street = this.street.image.data;
    for (let i = 0; i < 256; i++) {
      street[i * 4] = 255 * clamp(night.awake((night.IN * i) / 255, sec, bye) * here);
      street[i * 4 + 1] = 255 * clamp(night.awake(night.IN + (night.OUT * i) / 255, sec, bye) * here);
    }
    this.street.needsUpdate = true;

    // the buildings
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const [px, py] = [PIVOT.x, -PIVOT.z];
    const ax = tip[0] - px;
    const ay = tip[1] - py;
    const aa = ax * ax + ay * ay;
    const life = this.life.array;
    for (let i = 0; i < this.city.length; i++) {
      const b = this.city[i];
      const x = b.x * c - b.y * s;
      const y = b.x * s + b.y * c;
      const f0 = clamp(((x - px) * ax + (y - py) * ay) / aa, 0, 1.02);
      const gap = Math.hypot(x - px - ax * f0, y - py - ay * f0) - 0.03;
      life[i * 3] = night.risen(b.q, sec, bye) * night.skyline(y, b.luck, gap) * here;
      life[i * 3 + 1] = night.awake(b.q, sec, bye) * here;
    }
    this.life.needsUpdate = true;
    this.platter.rotation.y = turn;

    // the car
    const q = night.driven(sec);
    const [cx, cy] = night.road(q);
    const [nx, ny] = night.road(q + 0.006);
    const [bx, by] = night.road(q - 0.006);
    const heading = Math.atan2(ny - by, nx - bx);
    const present = night.onTheRoad(sec, bye) * here;
    const engine = night.engine(sec, bye) * here;
    const braking = night.nearHome(sec - 0.5) * engine;
    const flash = 0.45 + 1.1 * kick;
    // keep right
    const lane = 0.026;
    const ox = Math.sin(heading) * lane;
    const oy = -Math.cos(heading) * lane;
    this.car.position.set(cx + ox, 0.007 - 0.06 * (1 - present), -(cy + oy));
    this.car.rotation.y = heading;
    this.car.visible = present > 0.01;
    this.headlights.color.setRGB(1, 0.96, 0.84).multiplyScalar((0.15 + 0.85 * engine * Math.min(1.25, flash + 0.2)) * dip);
    this.taillights.color.setRGB(1, 0.16, 0.1).multiplyScalar((0.25 + 0.75 * engine) * dip);
    this.lampFront.material.opacity = 0.75 * flash * engine * dip;
    this.lampFront.scale.setScalar(0.13 + 0.12 * kick);
    this.lampRear.material.opacity = (0.35 + 0.5 * braking) * engine * dip;
    f.uCar.value.set(cx + ox, cy + oy, heading, 0);
    f.uCarOn.value = engine;
    f.uBrake.value = braking;

    // the house
    const up = night.house(sec, bye) * here;
    const porch = night.porchlight(sec, bye) * here;
    f.uHouse.value = porch * up;
    this.home.visible = up > 0.01;
    this.home.scale.set(1.12, 1.12 * Math.max(0.01, up * (1 + 0.25 * Math.sin(up * Math.PI))), 1.12);
    this.roofMat.uniforms.uGlow.value.setRGB(0.3, 0.055, 0.03).multiplyScalar(0.35 + 0.65 * porch);
    this.wallMat.uniforms.uGlow.value.setRGB(0.5, 0.32, 0.18).multiplyScalar(porch);
    this.panes.color.setRGB(1, 0.86, 0.58).multiplyScalar((0.06 + 0.94 * porch) * dip);
    this.homeGlow.material.opacity = 0.4 * porch * up * dip;
    for (let i = 0; i < this.smoke.length; i++) {
      const p = (now * 0.16 + i / this.smoke.length) % 1;
      const m = this.smoke[i];
      const hx = 0.045 * c - 0.025 * s;
      const hy = 0.045 * s + 0.025 * c;
      m.position.set(hx + 0.05 * p * Math.sin(now * 0.4 + i), 0.2 + 0.24 * p, -hy);
      m.scale.setScalar(0.04 + 0.11 * p);
      m.material.opacity = 0.34 * Math.sin(Math.PI * p) * porch * up * dip;
    }
    const wait = night.someone(sec, bye) * here;
    const wave = night.nearHome(sec) * engine; // hello, and goodbye
    this.figure.visible = wait > 0.01;
    this.figure.scale.setScalar(Math.max(0.01, wait));
    this.figure.position.set(-0.03, 0.006 + 0.014 * wave * Math.abs(Math.sin(now * 7)), 0.115);

    // the amp
    this.meters.forEach((m, i) => {
      const [peek, where] = this.peek ?? [0, 0];
      const to = peek > 0.05 ? where : playing ? clamp(0.16 + level * (0.62 + 0.12 * Math.sin(now * (2.3 + i) + i * 2))) : 0.02;
      const v = m.uniforms.uSwing;
      v.value += (to - v.value) * Math.min(1, dt * (to > v.value ? 16 : 5));
      m.uniforms.uRace.value = race * (this.circuit.here ?? 0);
    });
    this.meterHalo.material.opacity = (0.12 + 0.2 * kick) * dip;

    // the shelf
    this.spines.forEach((sp, i) => {
      // on a phone they lean out one after another now and then: pick me
      const wink = home && this.thumbs && !this.calm ? Math.sin(Math.PI * clamp(((now + 4) % 6 - i * 0.16) / 0.6)) : 0;
      sp.out += (Math.max(i === hover ? 1 : 0, 0.8 * wink) - sp.out) * Math.min(1, dt * 10);
      sp.hot += ((i === this.current ? 1 : 0) - sp.hot) * Math.min(1, dt * 4 * this.pace);
      sp.mesh.position.z = -2 + 0.05 * sp.hot + 0.12 * sp.out;
      const dim = 0.42 + 0.5 * u.uRoom.value + 0.5 * sp.out;
      sp.face.color.setRGB(dim + 0.75 * sp.hot, dim * (1 - 0.35 * sp.hot) + this.spineGold.value * sp.hot, dim + this.spineHot.value * sp.hot).multiplyScalar(dip);
    });

    // a little sway, pinned to the spindle
    this.sway.lerp(this.swayTo, Math.min(1, dt * 2.5));
    const dx = this.sway.x * 0.09;
    const dy = this.sway.y * 0.05;
    const near = 0.5;
    const far = 40;
    this.camera.position.set(EYE.x + dx, EYE.y + dy, EYE.z);
    const sx = -dx / 5.18;
    const sy = (-dy * Math.cos(PITCH)) / 5.18;
    const L = this.lens;
    this.camera.projectionMatrix.makePerspective((L.l + sx) * near, (L.r + sx) * near, (L.t + sy) * near, (L.b + sy) * near, near, far);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    this.camera.updateMatrixWorld();

    breathe(this, { now, kick, dip });
    this.shade.draw(this.scene);
    this.mercury.render();
    this.panther.reflect();
    this.circuit.reflect();
    this.gl.setRenderTarget(this.mirror);
    this.gl.setClearColor(0x000000, 1);
    this.gl.clear();
    if (f.uMelt.value > 0.01) this.gl.render(this.mirrorScene, this.camera);
    this.gl.setClearColor(0x05040a, 1);
    this.darkroom.render(this.scene, this.camera);
  }
}
