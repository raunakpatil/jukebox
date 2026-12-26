// The chrome: a mirror pool where the record was, and whatever is standing in it.
// The metal is ray-marched at half size, then laid into the scene with letters over it.
import * as THREE from 'three';
import { TEXT } from './glyphs.js';
import * as chrome from './liquid_chrome.js';

const TAU = Math.PI * 2;
const POOL = 0.0085;
const BOX = [0.68, 1.62, 0.68];
const forms = chrome.FORMS;

const WORLD = /* glsl */ `
precision highp float;
uniform vec3 uTint3;
uniform float uClock, uUp, uBeat3, uMix, uFit;
uniform vec2 uLean;       // it is drawn to you
uniform int uFrom, uTo;
${chrome.METAL}
float form(int i, vec3 p) {
  ${forms.map((f, i) => `if (i == ${i}) return ${f}(p, uClock, uBeat3);`).join('\n  ')}
  return 9.;
}
float map(vec3 p) {
  vec3 q = vec3(p.x, p.y / uFit + (1. - uUp) * 1.75, p.z);
  q.xz /= uFit;
  q.xz -= uLean * clamp(q.y, 0., 1.4);
  float d = form(uTo, q);
  if (uMix < .999) d = mix(form(uFrom, q), d, uMix);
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
  vec3 sky = mix(vec3(.10, .13, .42), vec3(.90, .94, 1.), cloud);
  sky = mix(sky, vec3(.62, .20, .72), .45 * smoothstep(.2, .9, -m.x) * (1. - cloud * .6));
  sky = mix(sky, vec3(.18, .74, .82), .45 * smoothstep(.2, .9, m.x) * (1. - cloud * .6));
  vec3 dusk = mix(vec3(.17, .045, .13), vec3(.70, .22, .21), smoothstep(-.52, -.04, up));
  vec3 pool = mix(vec3(.13, .15, .27), vec3(.68, .72, .82) * uTint3, smoothstep(.35, .7, soft(m.xz * 3.)));
  vec3 c = mix(pool, dusk, smoothstep(-.72, -.55, up));
  c = mix(c, sky, smoothstep(-.02, .10, up));
  return c + vec3(1., .66, .18) * exp(-sq3((up - .035) / .040)) * .75;
}
vec3 metal(vec3 p, vec3 dir) {
  vec3 n = slope(p), m = reflect(dir, n);
  float rim = 1. - max(dot(n, -dir), 0.);
  vec3 c = around(m);
  // oil on the surface
  c += .20 * cos(TAU3 * (rim * 1.9 + .15 * p.y + vec3(0., .33, .67))) * smoothstep(.35, .85, rim);
  c = mix(c, vec3(.42, .11, .15), smoothstep(.80, .97, rim) * .75);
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
uniform vec3 uTint3;
uniform vec2 uRes, uNeedle3;
uniform float uTurn3, uShow, uMelt3, uClock, uUp;
uniform vec4 uRing3[5];
varying vec3 vW;

vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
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
  vec3 pool = mix(vec3(.135, .165, .300), vec3(.745, .785, .830) * uTint3, cloud);
  pool += vec3(.40, .42, .48) * smoothstep(.06, .36, tip) - vec3(.20, .19, .16) * smoothstep(.04, .4, -tip);
  // whatever is standing here, upside down
  vec2 at = gl_FragCoord.xy / uRes + vec2(wave.x * .055, -wave.y * .085);
  vec4 seen = texture2D(uMirror3, at);
  seen += texture2D(uMirror3, at + vec2(.0014, 0.)) + texture2D(uMirror3, at - vec2(.0014, 0.)) + texture2D(uMirror3, at + vec2(0., .0018)) + texture2D(uMirror3, at - vec2(0., .0018));
  seen /= 5.;
  float body = smoothstep(.25, .75, seen.a);
  vec3 ghost = mix(vec3(.26, .075, .27), seen.rgb, .42) * vec3(.95, .82, 1.02);
  pool = mix(pool, ghost, body * .92);
  pool += vec3(.80, .76, .90) * (1. - abs(seen.a * 2. - 1.)) * step(.04, seen.a) * .75;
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
    this.world = {
      uTint3: { value: new THREE.Vector3(1, 1, 1) },
      uClock: { value: 0 },
      uUp: { value: 0 },
      uBeat3: { value: 0 },
      uMix: { value: 1 },
      uFit: { value: 1 },
      uLean: { value: new THREE.Vector2(0, 0) },
      uFrom: { value: 0 },
      uTo: { value: 0 },
    };
    const box = new THREE.BoxGeometry(BOX[0] * 2, BOX[1], BOX[2] * 2).translate(0, BOX[1] / 2, 0);
    const disc = new THREE.CircleGeometry(1, 128).rotateX(-Math.PI / 2).translate(0, POOL, 0);

    // pass one: the metal itself. alpha is how far away it is.
    this.first = new THREE.Scene();
    this.first.add(
      new THREE.Mesh(box, new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: this.world,
        vertexShader: PASS,
        fragmentShader: `${WORLD} varying vec3 vW;
          void main() {
            vec3 d = normalize(vW - cameraPosition);
            float t = march(cameraPosition, d, 46);
            if (t < 0.) discard;
            gl_FragColor = vec4(metal(cameraPosition + d * t, d), t);
          }`,
      })),
    );
    // pass two: the same thing as the pool sees it
    this.second = new THREE.Scene();
    this.second.add(
      new THREE.Mesh(disc, new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: this.world,
        vertexShader: PASS,
        fragmentShader: `${WORLD} varying vec3 vW;
          void main() {
            vec3 d = reflect(normalize(vW - cameraPosition), vec3(0., 1., 0.));
            vec3 o = vec3(vW.x, .02, vW.z);
            float t = march(o, d, 30);
            if (t < 0.) discard;
            gl_FragColor = vec4(metal(o + d * t, d), 1.);
          }`,
      })),
    );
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
    this.laid.renderOrder = 5;
    this.pool.renderOrder = 1;
    this.laid.frustumCulled = false;
    this.pool.userData.pick = { kind: 'toggle' };
    scene.add(this.pool, this.laid);
    this.pool.visible = this.laid.visible = false;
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
    const here = 1 - ease01(away);
    const up = on ? chrome.standing(song, time, bye, resumed) * here : 0;
    this.laid.visible = on && up > 0.02;
    if (!on) return;
    const w = this.world;
    const u = this.look.uniforms;
    const clock = calm ? time * 0.4 : time;
    w.uClock.value = time > 0 ? clock : now * 0.4;
    w.uUp.value = up;
    w.uFit.value = fit; // shorter when there is a TV overhead
    w.uBeat3.value = kick;
    if (!calm) w.uLean.value.set(...(this.finger?.().lean ?? [0, 0]));
    const { from, to, mix } = chrome.becoming(song, time);
    w.uFrom.value = from;
    w.uTo.value = to;
    w.uMix.value = mix;
    w.uTint3.value.set(...chrome.tint(time));
    u.uTurn3.value = turn;
    u.uMelt3.value = chrome.melted(s, bye) * here;
    u.uNeedle3.value.set(...needle);

    // a ring for each beat, once there are beats; one a bar before that
    const beat = 60 / song.bpm;
    const at = (time - song.kick) / beat;
    const quiet = time < song.drums || song.rests.some(([a, b]) => time > a && time < b);
    const every = quiet ? 4 : 1;
    u.uRing3.value.forEach((v, i) => {
      const n = (Math.floor(at / every) - i) * every;
      const age = (at - n) * beat;
      if (n < 0 || time <= 0) return v.set(9, 0, 1, 0);
      v.set(0.05 + 0.62 * age, 0.027 * Math.exp(-1.15 * age) * Math.min(1, age * 9) * (quiet ? 1.2 : 1), 0.055 + 0.03 * age, 0);
    });
  }

  // Call once the camera is set for this frame.
  render() {
    if (!this.laid.visible) {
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
