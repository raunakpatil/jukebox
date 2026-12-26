// The darkroom: takes the rendered frame, lets the bright parts bleed, adds vignette and grain.
import * as THREE from 'three';

const QUAD = 'varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const LEVELS = 5;

export class Darkroom {
  constructor(gl, uTime) {
    this.gl = gl;
    this.frame = new THREE.WebGLRenderTarget(4, 4, { samples: 4 });
    this.steps = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    const pass = (body, uniforms, extra = {}) =>
      new THREE.ShaderMaterial({ vertexShader: QUAD, fragmentShader: `precision highp float; varying vec2 q; uniform sampler2D tex; uniform vec2 px; ${body}`, uniforms: { tex: { value: null }, px: { value: new THREE.Vector2() }, ...uniforms }, depthTest: false, depthWrite: false, ...extra });
    const five = 'vec3 s = texture2D(tex, q).rgb * 4.; for (int i = 0; i < 4; i++) s += texture2D(tex, q + px * vec2(i < 2 ? -1. : 1., (i & 1) == 0 ? -1. : 1.)).rgb; s /= 8.;';
    this.bright = pass(`void main() { ${five} float l = max(s.r, max(s.g, s.b)); gl_FragColor = vec4(s * smoothstep(.38, .82, l), 1.); }`);
    this.down = pass(`void main() { ${five} gl_FragColor = vec4(s, 1.); }`);
    this.up = pass(
      `void main() {
        vec3 s = texture2D(tex, q + px * vec2(-2., 0.)).rgb + texture2D(tex, q + px * vec2(2., 0.)).rgb + texture2D(tex, q + px * vec2(0., -2.)).rgb + texture2D(tex, q + px * vec2(0., 2.)).rgb;
        s += 2. * (texture2D(tex, q + px).rgb + texture2D(tex, q - px).rgb + texture2D(tex, q + px * vec2(1., -1.)).rgb + texture2D(tex, q + px * vec2(-1., 1.)).rgb);
        gl_FragColor = vec4(s / 12. * .8, 1.);
      }`,
      {},
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true },
    );
    this.print = pass(
      `uniform sampler2D haze; uniform float uTime; uniform vec2 centre, span;
      void main() {
        vec3 c = texture2D(tex, q).rgb + texture2D(haze, q).rgb * .24;
        c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, .84);
        c *= mix(1., .26, smoothstep(.72, 2.5, length((q - centre) / span * vec2(1., .8))));
        c += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .02;
        gl_FragColor = vec4(c, 1.);
      }`,
      { haze: { value: this.steps[0].texture }, uTime, centre: { value: new THREE.Vector2(0.5, 0.5) }, span: { value: new THREE.Vector2(1, 1) } },
    );
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.print);
    this.quad.frustumCulled = false;
  }

  resize(w, h) {
    this.frame.setSize(w, h);
    this.steps.forEach((s, i) => s.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
  }

  run(material, from, to) {
    material.uniforms.tex.value = from.texture;
    material.uniforms.px.value.set(1 / from.width, 1 / from.height);
    this.quad.material = material;
    this.gl.setRenderTarget(to);
    this.gl.render(this.quad, this.camera);
  }

  render(scene, camera) {
    const { gl, steps } = this;
    gl.setRenderTarget(this.frame);
    gl.clear();
    gl.render(scene, camera);
    const auto = gl.autoClear;
    gl.autoClear = false;
    this.run(this.bright, this.frame, steps[0]);
    for (let i = 1; i < LEVELS; i++) this.run(this.down, steps[i - 1], steps[i]);
    for (let i = LEVELS - 1; i > 0; i--) this.run(this.up, steps[i], steps[i - 1]);
    this.run(this.print, this.frame, null);
    gl.autoClear = auto;
  }
}
