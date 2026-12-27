// The expensive glass. Shadows in three sizes, water that remembers being touched, what is upside down in it,
// light you can see from the side, and what a shutter does to anything in a hurry.
import * as THREE from 'three';
import { HEAD, LEVEL, LIT, V, dice } from './kit.js';
import { TEXT } from './glyphs.js';

const QUAD = 'varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const sheet_ = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
sheet_.frustumCulled = false;
const print = (gl, material, to) => { sheet_.material = material; const auto = gl.autoClear; gl.autoClear = false; gl.setRenderTarget(to); gl.render(sheet_, flat); gl.setRenderTarget(null); gl.autoClear = auto; };

// ---- CASCADES. The whole record, then half of it, then just him.
const WIDE = [1.05, 0.52, 0.23];
export class Cascades {
  constructor(small) {
    const size = (this.size = small ? 1024 : 2048);
    this.map = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 8);
    this.eye.matrixAutoUpdate = false;
  }

  draw(gl, dark, sun, focus, out, few = false) {
    const { eye, map, size } = this;
    const half = size / 2;
    const back = V().copy(sun); const right = V(0, 1, 0).cross(back).normalize(); const up = V().crossVectors(back, right);
    const auto = gl.autoClear;
    gl.setRenderTarget(map); map.viewport.set(0, 0, size, size); map.scissorTest = false; gl.setRenderTarget(map); gl.clear(); gl.autoClear = false;
    WIDE.forEach((r, i) => {
      const c = i ? focus.clone() : V(0, 0.35, 0);
      const px = (2 * r) / half; const [x, y] = [Math.round(c.dot(right) / px) * px, Math.round(c.dot(up) / px) * px]; // in whole dots, or the edges crawl
      const at = V().addScaledVector(right, x).addScaledVector(up, y).addScaledVector(back, (i ? c.dot(back) : 0.35 * back.y) + 4);
      eye.left = eye.bottom = -r; eye.right = eye.top = r; eye.updateProjectionMatrix();
      eye.matrix.makeBasis(right, up, back).setPosition(at); eye.matrixWorld.copy(eye.matrix); eye.matrixWorldInverse.copy(eye.matrix).invert();
      eye.matrixWorldAutoUpdate = false;
      out[i].set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      if (few && i === 2) { out[2].copy(out[1]); out[2].elements[12] = 9; return; } // nothing is ever inside this one
      map.viewport.set((i & 1) * half, (i >> 1) * half, half, half); gl.setRenderTarget(map); gl.render(dark, eye);
    });
    map.viewport.set(0, 0, size, size); gl.setRenderTarget(null); gl.autoClear = auto;
  }
}

// ---- A POND. Every drop is a real one: the height of the water, pushed about by its neighbours, sixty times a second.
export class Pond {
  constructor(gl, { size = 256, wall = [0, 0, 0.97, 0.97], drift = [0, 0], calm = 0.990 } = {}) {
    this.gl = gl;
    const make = () => new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.two = [make(), make()];
    this.drops = [];
    this.material = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: QUAD, uniforms: { was: { value: null }, px: { value: 1 / size }, wall: { value: new THREE.Vector4(...wall) }, drift: { value: new THREE.Vector2(...drift) }, calm: { value: calm }, drop: { value: Array.from({ length: 8 }, () => new THREE.Vector4(9, 9, 1, 0)) } }, fragmentShader: `precision highp float; varying vec2 q; uniform sampler2D was; uniform float px, calm; uniform vec4 wall, drop[8]; uniform vec2 drift;
      void main() { vec2 at = q + drift; vec2 h = texture2D(was, at).rg; float s = texture2D(was, at + vec2(px, 0.)).r + texture2D(was, at - vec2(px, 0.)).r + texture2D(was, at + vec2(0., px)).r + texture2D(was, at - vec2(0., px)).r; float n = (s * .5 - h.g) * calm; vec2 p = q * 2. - 1.;
        for (int i = 0; i < 8; i++) { vec2 d = (p - drop[i].xy) / drop[i].z; float l = dot(d, d); n += drop[i].w * (1. - l) * exp(-l * 1.6); }
        vec2 e = (p - wall.xy) / wall.zw; n *= smoothstep(1., .94, dot(e, e)); gl_FragColor = vec4(clamp(n, -.12, .12), h.r, 0., 1.); }` });
    this.texture = { value: this.two[0].texture };
  }

  drop(x, z, r, push) { if (this.drops.length < 8) this.drops.push([x, z, r, push]); }

  step(T) {
    this.then ??= T - 1 / 60;
    const gap = T - this.then;
    if (gap < 0 || gap > 0.3) { this.then = T; for (const t of this.two) { this.gl.setRenderTarget(t); this.gl.setClearColor(0, 0); this.gl.clear(); } this.gl.setRenderTarget(null); this.gl.setClearColor(0x05040a, 1); this.drops.length = 0; return; }
    let n = 0;
    const u = this.material.uniforms;
    u.drop.value.forEach((v, i) => (this.drops[i] ? v.set(...this.drops[i]) : v.set(9, 9, 1, 0)));
    while (T - this.then > 1 / 120 && n < 3) {
      u.was.value = this.two[0].texture; print(this.gl, this.material, this.two[1]); this.two.reverse(); this.then += 1 / 60; n++;
      if (n === 1) u.drop.value.forEach((v) => v.set(9, 9, 1, 0));
    }
    if (n === 3) this.then = T;
    if (n) this.drops.length = 0;
    this.texture.value = this.two[0].texture;
  }
}

// ---- WHAT IS UPSIDE DOWN IN IT. The same world, once more, from under the floor.
export class Mirror {
  constructor(gl) {
    this.gl = gl;
    this.map = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.eye = new THREE.PerspectiveCamera();
    this.eye.matrixAutoUpdate = this.eye.matrixWorldAutoUpdate = false;
    this.matrix = new THREE.Matrix4();
  }

  draw(world, camera, level, u, small) {
    const { gl, map, eye } = this;
    gl.getDrawingBufferSize(size2); const [w, h] = [Math.max(2, Math.round(size2.x * (small ? 0.35 : 0.5))), Math.max(2, Math.round(size2.y * (small ? 0.35 : 0.5)))];
    if (map.width !== w || map.height !== h) map.setSize(w, h);
    const e = camera.matrixWorld.elements;
    const back = V(e[8], -e[9], e[10]); const up = V(e[4], -e[5], e[6]); const right = V().crossVectors(up, back);
    eye.matrixWorld.makeBasis(right, up, back).setPosition(e[12], 2 * level - e[13], e[14]); eye.matrix.copy(eye.matrixWorld); eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    eye.projectionMatrix.copy(camera.projectionMatrix); eye.projectionMatrix.elements[8] *= -1; eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    const dry = world.group.children.filter((m) => m.visible && (m === world.pool || m.isVolume));
    dry.forEach((m) => (m.visible = false));
    const was = [u.uWipe.value.x, u.uUnder.value];
    u.uWipe.value.x = 0; u.uUnder.value = level - 0.004;
    gl.setRenderTarget(map); gl.setClearColor(0, 0); gl.clear(); gl.render(world.group, eye); gl.setRenderTarget(null); gl.setClearColor(0x05040a, 1);
    [u.uWipe.value.x, u.uUnder.value] = was;
    dry.forEach((m) => (m.visible = true));
  }
}
const size2 = new THREE.Vector2();

// ---- LIGHT FROM THE SIDE. Walk along the view and ask at every step whether the sun can see you here.
export function rays(world, { y1 = 0.9, colour = [1, 0.9, 0.7], much = 1, wet = false, fall = 1, steps = 16, order = 6.5 } = {}) {
  const own = { uRay: { value: new THREE.Vector4(...colour, much) }, uTop: { value: new THREE.Vector2(LEVEL + y1, fall) } };
  const g = new THREE.CylinderGeometry(0.974, 0.974, y1, 64, 1).translate(0, LEVEL + y1 / 2, 0);
  const m = new THREE.Mesh(g, world.shader('varying vec3 vW; void main() { vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', /* glsl */ `
${TEXT}
${HEAD}
${LIT}
uniform vec4 uRay; uniform vec2 uTop; varying vec3 vW;
void main() {
  vec3 o = cameraPosition, d = normalize(vW - o); vec2 dd = d.xz, oo = o.xz; float A = dot(dd, dd), B = dot(oo, dd), C = dot(oo, oo) - .945, D = B * B - A * C; if (D < 0.) discard; D = sqrt(D); float t0 = (-B - D) / A, t1 = (-B + D) / A, y0 = (uTop.x - o.y) / d.y, y1 = (${LEVEL.toFixed(4)} + .02 - o.y) / d.y; t0 = max(t0, min(y0, y1)); t1 = min(t1, max(y0, y1)); if (t1 <= t0) discard;
  float len = (t1 - t0) / ${steps}., t = t0 + len * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), sum = 0.; vec3 e = normalize(cross(uSunN, vec3(0., 1., .01))), f = cross(uSunN, e);
  for (int i = 0; i < ${steps}; i++) { vec3 p = o + d * t; if (!hidden(p)) { vec2 s = vec2(dot(p, e), dot(p, f)); float beam = ${wet ? 'smoothstep(.42, .74, n11(s * 6.5 + vec2(uClock11 * .10, uClock11 * .07)) * .62 + n11(s * 15. - uClock11 * .06) * .38) * 1.9' : 'smoothstep(.30, .72, n11(s * 5. + uClock11 * .03) * .65 + n11(s * 12.) * .35) * 1.2'}; float high = clamp((p.y - ${LEVEL.toFixed(4)}) / (uTop.x - ${LEVEL.toFixed(4)}), 0., 1.); sum += seen_(p) * beam * mix(1., ${wet ? 'high' : '1. - high'}, uTop.y * .8) * smoothstep(.97, .75, length(p.xz)) * smoothstep(1., .8, high); } t += len; }
  float g = pow(max(dot(d, -uSunN) * -.5 + .5, 0.), 2.) * .8 + .45; vec3 c = uRay.rgb * uRay.a * sum * len * g; vec2 q = gl_FragCoord.xy / vec2(8., 13.76); vec2 k = text(q, vec2(1. / 8., 0.), vec2(0., 1. / 13.76), 1009., .15); gl_FragColor = vec4(c * (.72 + .6 * k.x) * uDip * uShow11, 0.);
}`, own, { side: THREE.FrontSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  m.isVolume = m.isExtra = true;
  world.put(m, order, false);
  m.own = own;
  return m;
}

// ---- THE SHUTTER. Everything that moves writes down how far it came since the last frame; the picture is smeared along that.
const SPEED_FRAG = 'varying vec4 vNow, vWas; void main() { vec2 v = (vNow.xy / vNow.w - vWas.xy / vWas.w) * .5; gl_FragColor = vec4(v, 1., 1.); }';
export class Shutter {
  constructor(gl) {
    this.gl = gl;
    this.speed = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.out = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.scene = new THREE.Scene();
    this.scene.matrixWorldAutoUpdate = false;
    this.seen = new Map();
    this.smear = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: QUAD, uniforms: { tex: { value: null }, speed: { value: this.speed.texture }, px: { value: new THREE.Vector2() }, open: { value: 0.65 } }, fragmentShader: `precision highp float; varying vec2 q; uniform sampler2D tex, speed; uniform vec2 px; uniform float open;
      void main() {
        vec2 own = texture2D(speed, q).rg, v = own; float best = dot(own / px, own / px);
        for (int i = 0; i < 12; i++) { float a = float(i) * 2.399963, r = 3. + 2.6 * float(i); vec2 s = texture2D(speed, q + vec2(cos(a), sin(a)) * r * px).rg; float l = dot(s / px, s / px); if (l > best) { best = l; v = s; } }
        vec4 here = texture2D(tex, q); if (best < 1.6) { gl_FragColor = here; return; }
        v *= open; float m = length(v / px); if (m > 42.) v *= 42. / m; bool still = dot(own / px, own / px) < 1.; vec3 sum = vec3(0.); float n = 0.; float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
        for (int i = 0; i < 11; i++) { vec2 p = q + v * ((float(i) + j * .8) / 10. - .5); float w = still ? step(1., dot(texture2D(speed, p).rg / px, texture2D(speed, p).rg / px)) : 1.; sum += texture2D(tex, p).rgb * w; n += w; }
        gl_FragColor = vec4(still ? mix(here.rgb, sum / max(n, 1.), n / 11.) : sum / n, here.a);
      }` });
  }

  ghost(m) { // the same shape, that only knows where it is and where it was
    const hero = m.material.uniforms.uBone;
    const own = { uWasM: { value: new THREE.Matrix4() }, uWasV: this.wasV ??= { value: new THREE.Matrix4() }, ...(hero && { uBone: hero, uBoneWas: { value: hero.value.map((b) => b.clone()) } }) };
    const g = new THREE.Mesh(m.geometry, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: own, fragmentShader: SPEED_FRAG, vertexShader: hero
      ? 'uniform mat4 uWasM, uWasV, uBone[15], uBoneWas[15]; attribute vec4 aBone; varying vec4 vNow, vWas; void main() { int a = int(aBone.x + .5), b = int(aBone.y + .5); vec4 p = vec4(position, 1.); vNow = projectionMatrix * viewMatrix * modelMatrix * (uBone[a] * p * (1. - aBone.z) + uBone[b] * p * aBone.z); vWas = uWasV * uWasM * (uBoneWas[a] * p * (1. - aBone.z) + uBoneWas[b] * p * aBone.z); gl_Position = vNow; }'
      : 'uniform mat4 uWasM, uWasV; varying vec4 vNow, vWas; void main() { vec4 p = vec4(position, 1.); vNow = projectionMatrix * viewMatrix * modelMatrix * p; vWas = uWasV * uWasM * p; gl_Position = vNow; }' }));
    g.frustumCulled = g.matrixAutoUpdate = g.matrixWorldAutoUpdate = false;
    return { g, own, hero };
  }

  render(frame, camera, movers, frameNo) {
    const { gl, speed, out } = this;
    const [w, h] = [frame.width >> 1, frame.height >> 1];
    if (speed.width !== w || speed.height !== h) speed.setSize(w, h);
    if (out.width !== frame.width || out.height !== frame.height) out.setSize(frame.width, frame.height);
    this.scene.children.length = 0;
    const now = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    for (const m of movers) {
      let s = this.seen.get(m); if (!s) this.seen.set(m, (s = this.ghost(m)));
      s.g.matrixWorld.copy(m.matrixWorld);
      if (s.at !== frameNo - 1) { s.own.uWasM.value.copy(m.matrixWorld); s.hero?.value.forEach((b, i) => s.own.uBoneWas.value[i].copy(b)); }
      if (this.was !== frameNo - 1) this.wasV.value.copy(now);
      this.scene.children.push(s.g); s.at = frameNo;
    }
    let from = frame;
    if (movers.length) {
      const auto = gl.autoClear; gl.setRenderTarget(speed); gl.setClearColor(0, 0); gl.autoClear = true; gl.render(this.scene, camera); gl.autoClear = auto; gl.setClearColor(0x05040a, 1);
      const u = this.smear.uniforms; u.tex.value = frame.texture; u.px.value.set(1 / frame.width, 1 / frame.height); print(gl, this.smear, out); from = out;
      for (const m of movers) { const s = this.seen.get(m); s.own.uWasM.value.copy(m.matrixWorld); s.hero?.value.forEach((b, i) => s.own.uBoneWas.value[i].copy(b)); }
    }
    this.wasV?.value.copy(now); this.was = frameNo;
    return from;
  }
}

// ---- ROCK. How deep, at every point of a wall that fits against itself.
let rock = null;
export function stone() {
  if (rock) return rock;
  const N = 256; const roll = dice(41); const data = new Uint8Array(N * N * 4);
  const grid = (n) => { const a = Array.from({ length: n * n }, () => roll()); return (x, y) => { const [i, j] = [Math.floor(x), Math.floor(y)]; const s = (f) => f * f * (3 - 2 * f); const [u, v] = [s(x - i), s(y - j)]; const g = (p, q) => a[((i + p) % n) + n * ((j + q) % n)]; return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v; }; };
  const cells = (n) => { const a = Array.from({ length: n * n }, () => [roll(), roll(), roll()]); return (x, y) => { const [i, j] = [Math.floor(x), Math.floor(y)]; let [b1, b2, id] = [9, 9, 0]; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const c = a[((i + p + n) % n) + n * ((j + q + n) % n)]; const d = Math.hypot(i + p + c[0] - x, j + q + c[1] - y); if (d < b1) { b2 = b1; b1 = d; id = c[2]; } else if (d < b2) b2 = d; } return [b2 - b1, id]; }; };
  const [n1, n2, n3, c1, c2] = [grid(6), grid(17), grid(48), cells(7), cells(19)];
  const h = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [x, y] = [i / N, j / N]; const wx = x + 0.03 * n1(x * 6, y * 6); const [e, id] = c1((wx % 1) * 7, y * 7); const [e2, id2] = c2(x * 19, y * 19); h[j * N + i] = Math.min(1, Math.min(1, e * 5) * (0.42 + 0.34 * id) + Math.min(1, e2 * 6) * (0.10 + 0.08 * id2) + 0.10 * n2(x * 17, y * 17) + 0.06 * n3(x * 48, y * 48)); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const at = (a, b) => h[((b + N) % N) * N + ((a + N) % N)]; const o = (j * N + i) * 4; data[o] = h[j * N + i] * 255; data[o + 1] = 128 + Math.max(-127, Math.min(127, (at(i - 1, j) - at(i + 1, j)) * 260)); data[o + 2] = 128 + Math.max(-127, Math.min(127, (at(i, j - 1) - at(i, j + 1)) * 260)); data[o + 3] = 255; }
  rock = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); rock.wrapS = rock.wrapT = THREE.RepeatWrapping; rock.minFilter = THREE.LinearMipmapLinearFilter; rock.magFilter = THREE.LinearFilter; rock.generateMipmaps = true; rock.anisotropy = 4; rock.needsUpdate = true;
  return rock;
}
