// A record that behaves like a liquid. Every point remembers where on the vinyl it came from;
// the ball and the whirlpools it leaves behind carry that memory around, on the graphics card.
import * as THREE from 'three';
import { TEXT } from './glyphs.js';
import * as tide from './let_it_happen.js';

const TAU = Math.PI * 2;
const GRID = 320;
const WHIRLS = 12;
const RINGS = 7;
const [SX, SY] = tide.SPOT;
const f = (x) => x.toFixed(4);

const FLOW = /* glsl */ `
precision highp float;
varying vec2 q;
uniform sampler2D uMemory;
uniform vec2 uBall, uPush;
uniform float uDt, uWet, uCalm;
uniform vec4 uStir;       // a finger in it: where, and which way it is going
uniform vec4 uWhirl[${WHIRLS}]; // x, y, strength, 1 / core²
uniform int uCount;
#define TAU 6.2831853

vec2 flow(vec2 x) {
  // the ball shoulders the vinyl aside, and drags some along behind it
  vec2 d = x - uBall;
  float a = ${f(tide.BALL * 0.98)}, r2 = max(dot(d, d), 1e-5);
  vec2 n = d / sqrt(r2), v = uPush;
  float speed = max(length(v), 1e-4);
  vec2 back = -v / speed, side = vec2(-back.y, back.x);
  vec2 u = r2 < a * a ? v : a * a / r2 * (2. * dot(v, n) * n - v);
  float s = dot(d, back), l = dot(d, side);
  u += v * .30 * exp(-l * l / (a * a * .7)) * smoothstep(0., .1, s) * exp(-max(s, 0.) * 2.6);
  u *= uWet;
  for (int i = 0; i < uCount; i++) {
    vec4 w = uWhirl[i];
    vec2 e = x - w.xy;
    float m2 = max(dot(e, e), 1e-6);
    u += w.z * (1. - exp(-m2 * w.w)) / m2 * vec2(-e.y, e.x);
  }
  vec2 to = x - uStir.xy;
  u += uStir.zw * exp(-dot(to, to) / .011);
  float r = length(x);
  return u * smoothstep(.205, .30, r) * (1. - smoothstep(.90, .985, r));
}

void main() {
  vec2 x = q * 2. - 1.;
  if (dot(x, x) > 1.05) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
  vec2 from = x - flow(x) * uDt; // a step back along the flow
  vec2 moved = texture2D(uMemory, from * .5 + .5).xy + from - x;
  float after = mod(atan(x.y, x.x) - atan(uBall.y, uBall.x) + TAU * 2., TAU);
  float forget = .03 + 1.5 * smoothstep(4.3, 6.1, after);
  moved *= exp(-uDt * mix(.9, forget, uWet) - uDt * uCalm);
  gl_FragColor = vec4(moved, 0., 1.);
}`;

const RECORD = /* glsl */ `
${TEXT}
#define TAU 6.2831853
uniform sampler2D uMemory;
uniform float uTurn2, uShow, uSwept, uHigh, uWet;
uniform vec4 uInk[8];
uniform vec4 uRing[${RINGS}]; // age, size
varying vec3 vW;

vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }

vec2 along(vec2 p, vec2 dx, vec2 dy, float rowH, float charW, float seed, float wordy) {
  float r = length(p), row = floor(r / rowH), mid = (row + .5) * rowH;
  float n = max(3., floor(TAU * mid / charW));
  vec2 tang = vec2(-p.y, p.x) / max(r * r, 1e-4) / TAU * n, rad = p / max(r, 1e-3) / rowH;
  float a = fract(atan(p.y, p.x) / TAU);
  return text(vec2(a * n, row + 1. - fract(r / rowH)), vec2(dot(tang, dx), dot(rad, dx)), vec2(dot(tang, dy), dot(rad, dy)), seed, wordy);
}

void main() {
  vec2 w = vec2(vW.x, -vW.z), wx = dFdx(w), wy = dFdy(w);
  vec2 ball = vec2(${f(SX)}, ${f(SY)});
  float r = length(w);
  vec2 off = w - ball;
  float near = length(off);

  // where did this bit of vinyl start out?
  vec2 p = rot(w, -uTurn2);
  vec2 was = p + texture2D(uMemory, p * .5 + .5).xy;
  // rings running out from the ball, one per kick
  float swell = 0.;
  for (int i = 0; i < ${RINGS}; i++) {
    float front = near - ${f(tide.BALL * 0.8)} - ${f(tide.SPREAD)} * uRing[i].x;
    float wide = .06 + .06 * uRing[i].x;
    swell += uRing[i].y * exp(-front * front / (wide * wide)) * sin(front * 48.);
  }
  // and the dent it sits in
  float dent = uWet * exp(-near * near / .055) * .035;
  float calm = smoothstep(.2, .3, r) * (1. - smoothstep(.9, 1., r));
  was += rot(off / max(near, .02), -uTurn2) * (swell * .026 - dent) * calm;

  vec2 dX = dFdx(was), dY = dFdy(was);
  float R = length(was), lane = R / ${f(tide.LINE)};
  // which way is uphill, in the room
  vec2 gs = vec2(dot(was, dX), dot(was, dY)) / max(R, 1e-3);
  float det = wx.x * wy.y - wx.y * wy.x;
  vec2 grad = vec2(gs.x * wy.y - gs.y * wx.y, gs.y * wx.x - gs.x * wy.x) / (abs(det) < 1e-12 ? 1e-12 : det);
  float steep = length(grad);
  vec2 up = grad / max(steep, 1e-3);

  float blur = clamp(fwidth(lane) * .75, .02, .5);
  float x = fract(lane);
  float band = smoothstep(.13 - blur, .13 + blur, x) * (1. - smoothstep(.83 - blur, .83 + blur, x));
  band = mix(band, .62, smoothstep(.35, .5, blur));
  float tube = clamp((x - .48) / .35, -1., 1.) * (1. - smoothstep(.3, .5, blur));
  float round_ = sqrt(max(0., 1. - tube * tube * .85));
  float lit = .62 + .34 * dot(up * tube, normalize(vec2(.62, .78))) + .20 * round_;

  vec2 t = along(was, dX, dY, ${f(tide.LINE)}, .0245, 71., .36);
  vec3 lilac = mix(vec3(${tide.SHADE.map(f)}), vec3(${tide.LILAC.map(f)}), clamp(lit * .92, 0., 1.));
  vec3 col = mix(vec3(.060, .034, .105), lilac * (.66 + .62 * t.x + .3 * t.x * t.y), band);

  // the groove that carries colour
  float after = mod(atan(w.y, w.x) - atan(ball.y, ball.x) + TAU * 2., TAU);
  float mid = abs(R - ${f(tide.TRACK)});
  float ew = clamp(fwidth(R), .001, .02);
  float wide = mix(.098, .062, smoothstep(.1, 1.5, after));
  float here = 1. - smoothstep(wide - ew, wide + ew, mid);
  float tongue = .078 * smoothstep(1.05, .12, after);
  here = max(here, (1. - smoothstep(tongue - .006, tongue + .002, abs(r - ${f(tide.TRACK)} + .018 * sin(after * 9.)))) * step(after, 1.05) * uWet);
  here *= smoothstep(uSwept, uSwept - .3, after);
  vec3 ink = uInk[7].yzw;
  for (int i = 0; i < 7; i++) if (after >= uInk[i].x && after < uInk[i + 1].x) ink = mix(uInk[i].yzw, uInk[i + 1].yzw, (after - uInk[i].x) / (uInk[i + 1].x - uInk[i].x));
  float edge = smoothstep(wide + .020, wide + .004, mid) * smoothstep(uSwept, uSwept - .3, after);
  col = mix(col, vec3(.060, .034, .105), edge * (1. - here) * .85);
  vec2 st = here > .01 ? along(was, dX, dY, .034, .0225, 73., .4) : vec2(0.);
  col = mix(col, ink * (.74 + .20 * dot(up, vec2(.5, .8)) * clamp((R - ${f(tide.TRACK)}) / wide, -1., 1.) + .5 * st.x + .3 * st.x * st.y), here);

  // light over the whole disc, a breath on the kick
  col *= .80 + .16 * smoothstep(-1., 1., dot(w, normalize(vec2(.7, .6)))) + .10 * uKick;
  col += light(vW, vec3(0., 1., 0.)) * .06;

  // the ball's shade, close and soft
  float shade = exp(-max(near - ${f(tide.BALL * 0.72)}, 0.) * 17.) * .72 + .30 * exp(-dot(off - vec2(-.05, -.07), off - vec2(-.05, -.07)) * 26.);
  col *= 1. - clamp(shade, 0., .9) * smoothstep(1.3, .12, uHigh);

  // the label: red chasing gold
  if (r < .216) {
  vec2 v = p;
  vec2 lt = along(v, rot(wx, -uTurn2), rot(wy, -uTurn2), .036, .023, 75., .5);
  float arm = sin(2. * atan(v.y, v.x) + 9.5 * pow(r / .2, .72));
  vec3 paper = mix(vec3(.84, .10, .07), vec3(.88, .62, .10), smoothstep(-.35, .35, arm)) * (.70 + .62 * lt.x + .25 * lt.x * lt.y);
  float beads = step(.35, fract(atan(v.y, v.x) / TAU * 90.));
  paper = mix(paper, vec3(.90, .84, .72) * beads, smoothstep(.186, .189, r));
  paper = mix(paper, vec3(.85, .85, .88), smoothstep(.021, .016, r));
  col = mix(col, vec3(.04, .025, .07), smoothstep(.214, .206, r));
  col = mix(col, paper, smoothstep(.201, .197, r));
  }
  gl_FragColor = vec4(col * uDip, uShow);
}`;

const CHROME = /* glsl */ `
${TEXT}
uniform float uHigh;
varying vec3 vN, vW, vO;
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW), m = reflect(-v, n);
  float top = n.y;
  vec3 col = mix(vec3(.10, .09, .115), vec3(.60, .60, .64), smoothstep(-.35, .95, dot(n, normalize(vec3(-.30, .86, .42)))));
  col += vec3(1.) * pow(max(dot(m, normalize(vec3(-.18, .90, .42))), 0.), 22.) * .58;
  col += uLampLight * pow(max(dot(m, normalize(uMoon - vW)), 0.), 6.) * .30;
  col += uAmpLight * pow(max(dot(m, normalize(vec3(-.35, .28, -1.12) - vW)), 0.), 7.) * .22;
  // the grooves, bent round its belly
  if (m.y < -.02) {
    vec2 hit = vW.xz + m.xz * (vW.y / -m.y);
    float far = length(hit);
    float line = smoothstep(.12, .3, abs(fract(far / ${f(tide.LINE)}) - .5) * 2.);
    vec3 below = far < 1. ? mix(vec3(.62, .52, .74), vec3(.07, .05, .10), line * .8) : vec3(.16, .10, .17);
    col = mix(col, below * .72, .55 * smoothstep(-.02, -.25, m.y));
  }
  // letters on the shell, rolling
  float lat = asin(clamp(vO.y / ${f(tide.BALL)}, -1., 1.));
  vec2 q = vec2(atan(vO.x, vO.z) * 6.2 * cos(floor(lat * 6.) / 6.), lat * 6.);
  vec2 t = text(q + 40., vec2(dFdx(vO.x), dFdx(vO.y)) * 40., vec2(dFdy(vO.x), dFdy(vO.y)) * 40., 81., .3);
  col *= .88 + .30 * t.x;
  col *= .72 + .28 * smoothstep(0., ${f(tide.BALL * 0.8)}, vW.y);
  col *= .94 + .12 * uKick;
  gl_FragColor = vec4(col * uDip, 1.);
}`;

export class Currents {
  constructor(gl, scene, shared) {
    this.gl = gl;
    const memory = () => new THREE.WebGLRenderTarget(GRID, GRID, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.now = memory();
    this.next = memory();
    const blank = () => Array.from({ length: WHIRLS }, () => new THREE.Vector4(0, 0, 0, 1));
    this.flow = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: FLOW,
      depthTest: false,
      depthWrite: false,
      uniforms: { uMemory: { value: null }, uBall: { value: new THREE.Vector2() }, uPush: { value: new THREE.Vector2() }, uDt: { value: 0 }, uWet: { value: 0 }, uCalm: { value: 0 }, uStir: { value: new THREE.Vector4(9, 9, 0, 0) }, uWhirl: { value: blank() }, uCount: { value: 0 } },
    });
    this.lens = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.flow);
    this.quad.frustumCulled = false;
    this.whirls = [];

    this.look = new THREE.ShaderMaterial({
      transparent: true,
      vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: RECORD,
      uniforms: {
        ...shared,
        uMemory: { value: null },
        uTurn2: { value: 0 },
        uShow: { value: 0 },
        uSwept: { value: 0 },
        uHigh: { value: 3 },
        uWet: { value: 0 },
        uInk: { value: tide.INKS.map((i) => new THREE.Vector4(...i)) },
        uRing: { value: Array.from({ length: RINGS }, () => new THREE.Vector4(9, 0, 0, 0)) },
      },
    });
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(1, 160).rotateX(-Math.PI / 2).translate(0, 0.0075, 0), this.look);
    this.disc.userData.pick = { kind: 'toggle' };
    scene.add(this.disc);

    this.ball = new THREE.Mesh(
      new THREE.SphereGeometry(tide.BALL, 64, 48),
      new THREE.ShaderMaterial({
        vertexShader: 'varying vec3 vN, vW, vO; void main() { vO = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: CHROME,
        uniforms: { ...shared, uHigh: this.look.uniforms.uHigh },
      }),
    );
    scene.add(this.ball);
    // it rolls against the grooves passing underneath
    this.axle = new THREE.Vector3(SX, 0, -SY).normalize();

    this.drips = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0x8672a6 }), 30);
    this.drips.frustumCulled = false;
    scene.add(this.drips);
    this.flight = Array.from({ length: 30 }, (_, i) => {
      const a = i * 2.39996;
      const k = (i * 0.618) % 1;
      return { x: Math.cos(a), y: Math.sin(a), out: 0.18 + 0.42 * k, up: 1.2 + 1.5 * ((i * 0.37) % 1), size: 0.009 + 0.014 * ((i * 0.77) % 1) };
    });
    this.reset();
  }

  reset() {
    this.whirls = [];
    this.count = null;
    this.swept = 0;
    const was = this.gl.getRenderTarget();
    const colour = new THREE.Color();
    const alpha = this.gl.getClearAlpha();
    this.gl.getClearColor(colour);
    this.gl.setClearColor(0x000000, 1);
    for (const t of [this.now, this.next]) {
      this.gl.setRenderTarget(t);
      this.gl.clear();
    }
    this.gl.setRenderTarget(was);
    this.gl.setClearColor(colour, alpha);
  }

  // show: 0 this record is put away, 1 it is on the turntable
  step({ dt, bye, time, song, away, show, moving, turn, resumed }) {
    const u = this.look.uniforms;
    const on = show > 0.002;
    this.disc.visible = on;
    this.ball.visible = this.drips.visible = on;
    if (!on) return;
    u.uShow.value = show;
    u.uTurn2.value = turn;

    const high = tide.height(song, time, bye, resumed) + 2.4 * away * away;
    const wet = tide.wet(high);
    u.uHigh.value = high;
    u.uWet.value = wet;
    this.ball.position.set(SX, high, -SY);
    this.ball.visible = high < 2.2;
    if (moving) this.ball.rotateOnWorldAxis(this.axle, (-dt * (TAU / tide.TURN) * tide.TRACK) / tide.BALL);

    // The sum is done on the vinyl's own ground, where only the ball is moving.
    const c = Math.cos(-turn);
    const n = Math.sin(-turn);
    const bx = SX * c - SY * n;
    const by = SX * n + SY * c;
    const w = -TAU / tide.TURN;
    const pace = moving ? 1 : 0;
    const f = this.flow.uniforms;
    f.uBall.value.set(bx, by);
    f.uPush.value.set(-by * w * pace, bx * w * pace);
    f.uWet.value = wet;
    const k = this.finger?.();
    if (k?.w > 0.05 && wet > 0.3) f.uStir.value.set(k.x * c - k.y * n, k.x * n + k.y * c, (k.vx * c - k.vy * n) * 0.85 * k.w, (k.vx * n + k.vy * c) * 0.85 * k.w);
    else f.uStir.value.set(9, 9, 0, 0);
    f.uCalm.value = bye > 0 || away > 0 ? 2.6 : 0;

    // whirlpools
    const now = tide.whirl(song, time);
    if (moving && wet > 0.5 && this.count !== null && now.count !== this.count) {
      const len = Math.hypot(bx, by);
      const out = now.side * tide.BALL * (0.55 + 0.4 * now.luck);
      // just behind the ball, on its inner or outer shoulder
      const tx = -f.uPush.value.x;
      const ty = -f.uPush.value.y;
      const tl = Math.hypot(tx, ty) || 1;
      this.whirls.unshift({ x: bx + (bx / len) * out + (tx / tl) * tide.BALL * 0.75, y: by + (by / len) * out + (ty / tl) * tide.BALL * 0.75, g: now.side * now.strength, age: 0 });
      this.whirls.length = Math.min(this.whirls.length, WHIRLS);
    }
    this.count = now.count;
    f.uWhirl.value.forEach((v, i) => {
      const k = this.whirls[i];
      if (!k) return v.set(0, 0, 0, 1);
      if (moving) k.age += dt;
      const life = Math.min(1, k.age / 0.35) * Math.exp(-k.age / 2.1);
      v.set(k.x, k.y, (k.g * life * pace) / TAU, 1 / (0.075 + 0.012 * k.age) ** 2);
    });
    f.uCount.value = this.whirls.length;

    // how far round the colour has got
    if (wet > 0.5 && moving) this.swept = Math.min(TAU + 0.5, this.swept + (dt * TAU) / tide.TURN);
    else if (wet < 0.1 && this.swept > 0) this.swept = Math.max(0, this.swept - dt * (bye > 0 || away > 0 ? 5 : 0.35));
    u.uSwept.value = this.swept;

    // rings
    const beat = 60 / song.bpm;
    const times = tide.drops(song, resumed);
    const last = times.findLast((at) => time >= at);
    const beats = Math.floor((time - song.kick) / beat);
    const quiet = song.rests.some(([a, b]) => time > a && time < b);
    u.uRing.value.forEach((v, i) => {
      if (last === undefined) return v.set(9, 0, 0, 0);
      if (i === 0) return v.set(time - last, tide.ring(time - last, 2.1), 0, 0);
      const age = time - song.kick - (beats - i + 1) * beat;
      const born = time - age;
      v.set(age, born > last + beat ? tide.ring(age, quiet ? 0.06 : 0.24) * wet : 0, 0, 0);
    });

    // the splash
    const since = last === undefined ? 9 : time - last;
    const m = new THREE.Matrix4();
    this.drips.visible = since < 1.6 && away < 0.3;
    if (this.drips.visible) {
      this.flight.forEach((d, i) => {
        const y = 0.02 + d.up * since - 3.1 * since * since;
        const reach = tide.BALL * 0.9 + d.out * since;
        const size = y > 0 ? d.size * (1 - 0.25 * since) : 0;
        m.makeScale(size, size * 1.25, size).setPosition(SX + d.x * reach, y, -(SY + d.y * reach));
        this.drips.setMatrixAt(i, m);
      });
      this.drips.instanceMatrix.needsUpdate = true;
    }

    // move the vinyl
    if (moving || away > 0 || bye > 0) {
      f.uDt.value = Math.min(dt, 0.05);
      f.uMemory.value = this.now.texture;
      this.gl.setRenderTarget(this.next);
      this.gl.render(this.quad, this.lens);
      [this.now, this.next] = [this.next, this.now];
    }
    this.gl.setRenderTarget(null);
    u.uMemory.value = this.now.texture;
  }
}
