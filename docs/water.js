// Water, more or less for real: a skin that is pulled flat wherever it is bent, on a round pond.
// It is worked out on the graphics card, and it turns with the record, so a footprint stays where it was made.
import * as THREE from 'three';

const QUAD = 'varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export const DROPS = 10;
const STEP = 1 / 120;

export class Water {
  constructor(gl, small) {
    this.gl = gl;
    this.size = small ? 256 : 360;
    const target = () => new THREE.WebGLRenderTarget(this.size, this.size, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    [this.now, this.next] = [target(), target()];
    this.uniforms = {
      uNow: { value: null },
      uPx: { value: 1 / this.size },
      uDrop: { value: Array.from({ length: DROPS }, () => new THREE.Vector4(9, 9, 1, 0)) },
      uShiver: { value: 0 },
      uClock: { value: 0 },
    };
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: this.uniforms,
        vertexShader: QUAD,
        // red: how high. green: how fast it is rising.
        fragmentShader: `precision highp float;
          varying vec2 q; uniform sampler2D uNow; uniform float uPx, uShiver, uClock; uniform vec4 uDrop[${DROPS}];
          float h0;
          float at(vec2 o) { vec2 c = q + o * uPx, x = c * 2. - 1.; return dot(x, x) > .975 ? h0 : texture2D(uNow, c).r; } // waves come back off the rim
          void main() {
            vec2 x = q * 2. - 1.;
            if (dot(x, x) > 1.) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
            vec2 s = texture2D(uNow, q).rg; h0 = s.r;
            float pull = (4. * (at(vec2(1., 0.)) + at(vec2(-1., 0.)) + at(vec2(0., 1.)) + at(vec2(0., -1.))) + at(vec2(1., 1.)) + at(vec2(-1., 1.)) + at(vec2(1., -1.)) + at(vec2(-1., -1.)) - 20. * h0) / 6.;
            float dx = 2. * uPx, v = s.g + pull * ${(0.34 * 0.34).toFixed(4)} / (dx * dx) * ${STEP.toFixed(6)};
            for (int i = 0; i < ${DROPS}; i++) {
              vec2 d = x - uDrop[i].xy; float m = dot(d, d) / (uDrop[i].z * uDrop[i].z);
              v -= uDrop[i].w * (1. - .55 * m) * exp(-m);           // pushed down in the middle, piled up round the edge
            }
            float r = length(x), a = atan(x.y, x.x);
            v += uShiver * exp(-pow((r - .93) / .022, 2.)) * (1. + .5 * sin(a * 24.)); // the bass, through the rim
            v *= ${Math.exp(-0.85 * STEP).toFixed(6)};
            float h = (h0 + v * ${STEP.toFixed(6)}) * ${Math.exp(-0.30 * STEP).toFixed(6)};
            gl_FragColor = vec4(clamp(h, -.2, .2), clamp(v, -4., 4.), 0., 1.);
          }`,
      }),
    );
    this.quad.frustumCulled = false;
    this.left = 0;
    this.waiting = [];
    this.shiver = 0;
    this.clear();
  }

  get texture() {
    return this.now.texture;
  }

  clear() {
    const { gl } = this;
    for (const t of [this.now, this.next]) {
      gl.setRenderTarget(t);
      gl.setClearColor(0x000000, 1);
      gl.clear();
    }
    gl.setRenderTarget(null);
    gl.setClearColor(0x05040a, 1);
  }

  // Something touched it. x and y on the record, how wide, how hard.
  drop(x, y, wide, hard) {
    if (this.waiting.length < 40) this.waiting.push([x, y, wide, hard]);
  }

  step(dt) {
    this.left = Math.min(this.left + dt, STEP * 5);
    const { gl, uniforms: u } = this;
    let first = true;
    while (this.left >= STEP) {
      this.left -= STEP;
      const now = first ? this.waiting.splice(0, DROPS) : [];
      u.uDrop.value.forEach((v, i) => (now[i] ? v.set(...now[i]) : v.set(9, 9, 1, 0)));
      u.uShiver.value = first ? this.shiver : 0;
      if (first) this.shiver = 0;
      first = false;
      u.uNow.value = this.now.texture;
      gl.setRenderTarget(this.next);
      gl.render(this.quad, this.camera);
      [this.now, this.next] = [this.next, this.now];
    }
    gl.setRenderTarget(null);
  }
}

// The room as the water sees it: the same picture taken from underneath, looking up.
export class Mirror {
  constructor(gl, level) {
    this.gl = gl;
    this.level = level;
    this.target = new THREE.WebGLRenderTarget(4, 4, { samples: 0, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.camera = new THREE.PerspectiveCamera();
    this.camera.matrixAutoUpdate = false;
    this.matrix = new THREE.Matrix4(); // from a place in the room to a place in the picture
  }

  resize(w, h) {
    this.target.setSize(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)));
  }

  draw(scene, eye, hidden) {
    const { gl, camera, level } = this;
    const flip = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * level, 0, 0, 1, 0, 0, 0, 0, 1);
    // a mirrored eye is left-handed, so turn its picture round too
    const turned = new THREE.Matrix4().makeScale(-1, 1, 1);
    camera.matrixWorld.copy(flip).multiply(eye.matrixWorld).multiply(turned);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.matrixWorldAutoUpdate = false;
    const p = camera.projectionMatrix.copy(eye.projectionMatrix);
    p.elements[8] *= -1;
    // nothing under the water gets in: tilt the near plane until it lies on the surface
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -level - 0.0005).applyMatrix4(camera.matrixWorldInverse);
    const cut = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = p.elements;
    const q = new THREE.Vector4((Math.sign(cut.x) + e[8]) / e[0], (Math.sign(cut.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    cut.multiplyScalar(2 / cut.dot(q));
    [e[2], e[6], e[10], e[14]] = [cut.x, cut.y, cut.z + 1, cut.w];
    camera.projectionMatrixInverse.copy(p).invert();
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(p).multiply(camera.matrixWorldInverse);

    const was = hidden.map((m) => m.visible);
    for (const m of hidden) m.visible = false;
    gl.setRenderTarget(this.target);
    gl.setClearColor(0x000000, 0); // nothing there: the sky shows
    gl.clear();
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    gl.setClearColor(0x05040a, 1);
    hidden.forEach((m, i) => (m.visible = was[i]));
  }
}
