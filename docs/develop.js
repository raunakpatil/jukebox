// The darkroom: takes the rendered frame, lets the bright parts bleed, adds vignette and grain.
import * as THREE from 'three';

const QUAD = 'varying vec2 q; void main() { q = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const LEVELS = 5;

export class Darkroom {
  constructor(gl, { uTime, uTouch, uPing }) {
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
      `uniform sampler2D haze; uniform sampler2D memory; uniform float uTime, uLights, uBleach, uTrip; uniform vec2 centre, span; uniform vec4 uTouch, uPing;
      void main() {
        // a tap goes through the picture like a stone through a pond
        vec2 to = q / px - uTouch.xy; float far = length(to), wide = max(uTouch.z, 1.), ring = far / wide - uPing.z * 9.;
        vec2 at = q + to / max(far, 1.) * px * wide * .16 * uPing.w * sin(ring * 3.2) * exp(-ring * ring * .55);
        vec3 c;
        if (uTrip > .001) {
          vec2 o = (at - centre) / span; float w = dot(o, o);
          at += px * wide * .055 * uTrip * vec2(sin(o.y * 5. + uTime * .9), cos(o.x * 4. - uTime * .7)) * smoothstep(.02, .8, w);   // it breathes, but not in the middle, where they are
          vec2 split = o * .0030 * uTrip * smoothstep(.05, 1.2, w);
          c = vec3(texture2D(tex, at + split).r, texture2D(tex, at).g, texture2D(tex, at - split).b) + texture2D(haze, at).rgb * .24;
          c += max(texture2D(memory, at).rgb - c, 0.) * mix(.10, .72, smoothstep(.10, 1.1, w)) * uTrip;   // and it stays off their faces
        } else c = texture2D(tex, at).rgb + texture2D(haze, at).rgb * .24;
        if (uTrip > .001) {
          // and the whole room is one more petal
          vec2 o = (at - centre) / span; float r = length(o), a = atan(o.y, o.x), deep = log(r + .35) * 3.4 - uTime * .16, row = floor(deep);
          float u = abs(fract(a * 14. / 6.2831853 + .5 * mod(row, 2.) + .02 * uTime) - .5) * 2., v = fract(deep) - (1. - .62 * u * u);
          vec3 tint = max(vec3(.60, .34, .58) + vec3(.45, .36, .42) * cos(6.2831853 * ((row + smoothstep(-.06, .06, v)) * .27 + .10 * u - uTime * .045 + vec3(0., .22, .60))), 0.);  // saffron, magenta, indigo, gold
          c = mix(c, dot(c, vec3(.36, .40, .34)) * (.06 + 2.5 * tint + 1.4 * tint * exp(-v * v * 260.)), .94 * uTrip * smoothstep(.85, 1.35, r));
        }
        c *= 1. + .45 * uTouch.w * exp(-far * far / (wide * wide * 2.6)) + .35 * uPing.w * exp(-ring * ring * 1.2);
        c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, .84);
        c = mix(c, vec3(.90, .96, 1.) * smoothstep(.10, .95, dot(c, vec3(.16, .60, .24))) * 1.15, uBleach); // under a strobe there are no colours
        c *= mix(1., .26, smoothstep(.72, 2.5, length((q - centre) / span * vec2(1., .8)))) * uLights;
        c += (fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .02;
        gl_FragColor = vec4(c, 1.);
      }`,
      { haze: { value: this.steps[0].texture }, uTime, uLights: { value: 1 }, uBleach: { value: 0 }, uTrip: { value: 0 }, memory: { value: this.steps[0].texture }, uTouch, uPing, centre: { value: new THREE.Vector2(0.5, 0.5) }, span: { value: new THREE.Vector2(1, 1) } },
    );
    // what it still remembers of the last few frames: every one a little bigger, a little further round the rainbow
    this.trip = 0;
    this.memory = Array.from({ length: 2 }, () => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.dream = pass(
      `uniform sampler2D was; uniform vec2 centre; uniform float uTime, keep, step_;
      void main() {
        vec2 d = q - centre; float a = .010 * step_ * sin(uTime * .31), c = cos(a), s = sin(a);
        d = mat2(c, s, -s, c) * d * (1. - step_ * (.020 - .004 * sin(uTime * .7))) + .0016 * step_ * vec2(sin(d.y * 19. + uTime), cos(d.x * 17. - uTime * .8));
        vec3 m = texture2D(was, centre + d).rgb * keep;
        float l = dot(m, vec3(.33)); m = max(mix(vec3(l), m, 1. + .03 * step_), 0.);
        float r = length(d) / px.y / 760.; m *= mix(vec3(1.), .55 + .95 * (.5 + .5 * cos(6.2831853 * (r * 1.6 - uTime * .13 + vec3(0., .38, .72)))), .10 * step_);     // the further it goes, the more colour it finds
        vec3 now = texture2D(tex, q).rgb; float b = max(now.r, max(now.g, now.b));
        gl_FragColor = vec4(min(max(m, now * smoothstep(.42, .95, b)), 1.4), 1.);
      }`,
      { was: { value: null }, centre: { value: new THREE.Vector2(0.5, 0.5) }, uTime, keep: { value: 0 }, step_: { value: 1 } },
    );
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.print);
    this.quad.frustumCulled = false;
  }

  resize(w, h) {
    this.frame.setSize(w, h);
    this.memory.forEach((m) => m.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1)));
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
    const frame = this.after?.(this.frame) ?? this.frame; // somebody may want to do something to it first
    const auto = gl.autoClear;
    gl.autoClear = false;
    this.run(this.bright, frame, steps[0]);
    for (let i = 1; i < LEVELS; i++) this.run(this.down, steps[i - 1], steps[i]);
    for (let i = LEVELS - 1; i > 0; i--) this.run(this.up, steps[i], steps[i - 1]);
    const p = this.print.uniforms;
    p.uTrip.value = this.trip;
    if (this.trip > 0.001) {
      const [was, next] = this.memory;
      this.dream.uniforms.was.value = was.texture;
      this.dream.uniforms.centre.value.copy(p.centre.value);
      const lately = Math.min(3, Math.max(0, p.uTime.value - (this.then ?? 0)) * 30); // the same trails at 30 frames a second as at 144
      this.dream.uniforms.step_.value = lately;
      this.dream.uniforms.keep.value = this.fresh ? 0.93 ** lately : 0;
      this.then = p.uTime.value;
      this.run(this.dream, this.frame, next);
      p.memory.value = next.texture;
      this.memory.reverse();
      this.fresh = true;
    } else this.fresh = false;
    this.run(this.print, frame, null);
    gl.autoClear = auto;
  }
}
