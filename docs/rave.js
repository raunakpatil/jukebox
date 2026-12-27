// The warehouse: a floor that lights up, a booth, one DJ, a few hundred people, and the lasers over their heads.
import * as THREE from 'three';
import { mergeGeometries } from './merge.js';
import { TEXT } from './glyphs.js';
import * as house from './warehouse.js';

const TAU = Math.PI * 2;
const STROBES = [[-0.8, 0.47, -1.0], [0.62, 0.47, -1.0], [0, 0.46, -0.1]];
const LEVEL = 0.0085;
const STAGE = 0.24;
const RISER = 0.05; // the booth stands a step above the floor
const DJ = 0.178; // how tall: a head above the crowd, so you can find him
const DESK = 0.7; // his table and decks, to match
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BONE = [1, 0.93, 0.84];
const { RED, BLUE } = house;

const FLOOR_VERT = 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';

const FLOOR_FRAG = /* glsl */ `
${TEXT}
#define TAU 6.2831853
uniform float uShow5, uTurn5, uOn, uPulse, uBeats;
uniform vec3 uColour, uColour2;
uniform vec4 uPool[8];
uniform vec3 uGel[8];
uniform float uPod[12];
uniform vec4 uStrobe;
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
  float r = length(w), th = atan(w.y, w.x);
  vec2 p = rot(w, -uTurn5), px = rot(wx, -uTurn5), py = rot(wy, -uTurn5);
  vec2 t = along(p, px, py, .0435, .0245, 191., .34);
  float groove = 1. - .7 * smoothstep(.72, 1., abs(fract(r / .0435) - .5) * 2.);
  float sheen = pow(abs(cos(th - 1.05)), 16.) + .8 * pow(abs(cos(th + .72)), 20.);
  vec3 col = vec3(.042, .030, .030) * groove * (1. + 1.4 * sheen);
  col += (.10 + t.x) * mix(vec3(.62, .13, .08), vec3(.66, .52, .48), step(0., w.x)) * sheen * .60 * groove;
  col += t.x * vec3(.27, .15, .14) * (.7 + .5 * t.y);
  // the grooves carry the bass outwards, a ring for every beat
  vec3 ring = vec3(0.);
  for (int i = 0; i < 3; i++) {
    float age = fract(uBeats) + float(i);
    ring += (mod(floor(uBeats) - float(i), 2.) < .5 ? uColour : uColour2) * exp(-sq((r - .26 - .30 * age) / .055)) * exp(-.75 * age) * step(float(i), uBeats);
  }
  col += ring * uPulse * (.05 + .95 * t.x) * groove;
  col += vec3(.55, .30, .22) * uOn * exp(-sq(max(r - .24, 0.) / .10)) * (.10 + .6 * t.x);
  vec3 pools = vec3(0.);
  for (int i = 0; i < 8; i++) { vec2 d = (w - uPool[i].xy) / uPool[i].z; pools += uGel[i] * uPool[i].w * exp(-dot(d, d) * 1.6); }
  for (int i = 0; i < 12; i++) {
    float off = abs(mod(th - (float(i) + .5) * TAU / 12. + TAU * 1.5, TAU) - TAU * .5);
    pools += vec3(.92, .95, 1.) * uPod[i] * exp(-sq(off / .24)) * .9 / (1. + 5. * max(r - .22, 0.));
  }
  col += pools * (.05 + .62 * t.x) * groove;
  { vec3 to = uStrobe.xyz - vW; float d2 = dot(to, to); col += vec3(.88, .94, 1.) * uStrobe.w * max(to.y / sqrt(d2), 0.) * (.12 + 1.3 * t.x) * groove / (.30 + d2) * 1.9; }
  // a white label with a rubber stamp on it
  if (r < .24) {
    vec2 lt = along(p, px, py, .034, .022, 193., .5);
    vec3 paper = vec3(.80, .77, .72);
    float a = atan(p.y, p.x), ink = smoothstep(.004, .001, abs(r - .165) - .004) + smoothstep(.004, .001, abs(r - .120) - .0015);
    ink += step(.128, r) * step(r, .156) * step(.42, fract(a / TAU * 20.));
    ink *= .62 + .38 * hash(floor(p * 150.));
    paper = mix(paper, vec3(.80, .10, .06), clamp(ink, 0., 1.));
    paper = mix(paper, vec3(.06), smoothstep(.022, .017, r));
    col = mix(col, paper * (.60 + .58 * lt.x), smoothstep(.232, .226, r));
  }
  col += light(vW, vec3(0., 1., 0.)) * .06;
  gl_FragColor = vec4(col * uDip, uShow5);
}`;

const CROWD_VERT = /* glsl */ `
attribute float aPart;      // 0 legs, 1 body, 2 head, 3 arms, 4 hands, 5 whatever is in the right hand, 6 feet
attribute vec4 iSpot;       // how far out, which way, how tall, luck
attribute vec3 iShirt;
attribute vec3 iLook;       // skin, hair, trousers
uniform float uTurn5, uBeats, uJump, uHands, uClock5, uSwaying, uLoose, uPit;
uniform vec2 uWave;
uniform float uRows[16], uUp, uPod[12];
uniform vec4 uFinger;
uniform vec4 uPool[8];
uniform vec3 uGel[8];
uniform vec4 uHead;         // the needle, and which way its arm lies
varying vec3 vN, vW, vP, vShirt, vLook;
varying float vPart, vLuck, vOut;
varying vec3 vGlow;
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
${house.MOVES}
void main() {
  float luck = iSpot.w, l2 = fract(luck * 7.31), l3 = fract(luck * 13.7), l4 = fract(luck * 29.3);
  vec3 p = position, n = normal;
  float beat = uBeats - .13 * l2 - .05 * iSpot.x;          // nobody is quite together

  // their own thing: a move each, a new one every four bars, never all at once
  float turnAt = uBeats / 16. + l4, n16 = floor(turnAt), k16 = fract(turnAt);
  int move = int(fract(sin(n16 * 12.9898 + luck * 311.7) * 43758.5453) * ${house.HOW_MANY}.);
  float own = uLoose * uSwaying * smoothstep(0., .06, k16) * smoothstep(1., .94, k16);
  vec2 keen = clamp(uHands * 1.55 - (.62 * l4 + .30 * fract(luck * 3.7 + vec2(-.23, .23))), 0., 1.);
  Pose pose = blend(together(beat, keen, uJump * (.65 + .5 * l3), l3), dance(move, l3 < .22 ? beat * .5 : beat, luck), own);  // some only hear every other beat
  // the wave comes round, and up they go
  float near = abs(mod(iSpot.y - uWave.x + 9.4247780, 6.2831853) - 3.1415927);
  float up_ = uWave.y * exp(-near * near / .16);
  pose.raise = mix(pose.raise, vec2(2.15), up_); pose.elbow = mix(pose.elbow, vec2(.45), up_); pose.wide = mix(pose.wide, vec2(.2), up_); pose.inward *= 1. - up_;
  pose.hop = max(pose.hop, .6 * up_);
  // you, up there: whoever is under your finger goes for it
  { vec2 me = turn(uTurn5) * (iSpot.x * vec2(cos(iSpot.y), sin(iSpot.y))) - uFinger.xz; float you = uFinger.w * exp(-dot(me, me) * 42.);
    pose.raise = mix(pose.raise, vec2(2.3), you); pose.elbow = mix(pose.elbow, vec2(.25), you); pose.wide = mix(pose.wide, vec2(.24), you); pose.inward *= 1. - you; pose.hop = max(pose.hop, 1.3 * you); }

  bool leg = aPart < .5 || aPart > 5.5;
  float me = sign(position.x);
  if (leg) {
    // hip, knee, ankle: the foot stays under the hip however low they go
    float bent = acos(clamp(1. - pose.dip / .44, 0., 1.)), knee = me < 0. ? pose.lift.x : pose.lift.y;
    float thigh = bent + .95 * knee, shin = 2. * bent + 1.75 * knee;
    if (aPart > 5.5) { p.y -= .04; p.yz = turn(-(shin - thigh)) * p.yz; n.yz = turn(-(shin - thigh)) * n.yz; p.y += .04; }
    p.y -= .48;
    if (p.y < -.221) { p.y += .22; p.yz = turn(shin) * p.yz; n.yz = turn(shin) * n.yz; p.y -= .22; }
    p.yz = turn(-thigh) * p.yz; n.yz = turn(-thigh) * n.yz;
    p.y += .48;
    p.x += pose.sway * clamp(position.y / .48, 0., 1.);     // feet planted, hips not
  } else {
    if (aPart > 2.5) {
      int w = me < 0. ? 0 : 1;
      vec3 hinge = vec3(me * .128, .795, 0.);
      if (aPart > 4.5) p = mix(hinge + vec3(0., -.32, 0.), p, step(.80, luck));   // one in five brought something that glows
      p -= hinge;
      if (p.y < -.154) {
        p.y += .1525;
        p.xy = turn(-me * pose.inward[w]) * p.xy; n.xy = turn(-me * pose.inward[w]) * n.xy;
        p.yz = turn(-pose.elbow[w]) * p.yz; n.yz = turn(-pose.elbow[w]) * n.yz;
        p.y -= .1525;
      }
      p.xy = turn(me * pose.wide[w]) * p.xy; n.xy = turn(me * pose.wide[w]) * n.xy;
      p.yz = turn(-pose.raise[w]) * p.yz; n.yz = turn(-pose.raise[w]) * n.yz;
      p += hinge;
    } else if (aPart > 1.5) {
      p.y -= .845; p.yz = turn(pose.nod) * p.yz; n.yz = turn(pose.nod) * n.yz; p.y += .845;
    }
    p.y -= .46;
    p.xz = turn(pose.twist) * p.xz; n.xz = turn(pose.twist) * n.xz;
    p.yz = turn(pose.pitch) * p.yz; n.yz = turn(pose.pitch) * n.yz;
    p.xy = turn(pose.roll) * p.xy; n.xy = turn(pose.roll) * n.xy;
    p.y += .46;
    p.x += pose.sway;
  }
  p.y -= pose.dip;
  p.x += pose.travel;
  p.xz = turn(pose.yaw) * p.xz; n.xz = turn(pose.yaw) * n.xz;
  float air = pose.hop * (1. - down(beat));
  p.xz *= 1.02 + .14 * l3;

  float r = iSpot.x, guest = step(r, .24);                  // a few always get into the booth
  vec2 at = r * vec2(cos(iSpot.y), sin(iSpot.y));
  // nobody stands perfectly still, and nobody stands in the pit
  at += (1. - guest) * .010 * uLoose * vec2(sin(uClock5 * .7 + luck * 50.), cos(uClock5 * .6 + luck * 90.));
  if (guest < .5) for (int i = 0; i < 2; i++) {
    float w = i == 0 ? ${house.PITS[0].toFixed(3)} : ${house.PITS[1].toFixed(3)};
    vec2 e = at - .64 * vec2(cos(w), sin(w)); float m = dot(e, e), R = .155 * uPit;
    at += e * (sqrt((m + R * R) / max(m, 1e-5)) - 1.) * smoothstep(.34, .12, sqrt(m));
  }
  at *= mix(clamp(length(at), .285, .965) / length(at), 1., guest);
  at = turn(uTurn5 * (1. - guest)) * at;                    // the floor goes round the booth. The booth stays put
  vec2 out_ = normalize(at);                                // north is -z here
  float row = clamp(floor((r - .28) / .67 * 16.), 0., 15.);
  float here = uRows[int(row)];
  // everybody ducks for the needle
  vec2 d = at - uHead.xy; float s = clamp(dot(d, uHead.zw), -.04, .36);
  float duck = smoothstep(.115, .050, length(d - uHead.zw * s));
  float tall = iSpot.z * here;
  p *= tall;
  p.y *= 1. - .74 * duck;
  p.y += air * .046 * here * (1. - duck);

  vGlow = vec3(0.);
  for (int i = 0; i < 8; i++) { vec2 e = (at - uPool[i].xy) / uPool[i].z; vGlow += uGel[i] * uPool[i].w * exp(-dot(e, e) * 1.5); }
  float sector = mod(iSpot.y + uTurn5 * (1. - guest), 6.2831853); // whichever strobe they are passing now
  int pod = int(sector / .5235988) + 11;
  for (int k = 0; k < 3; k++) {                             // only the nearest three can reach
    int i = (pod + k) % 12;
    float off = abs(mod(sector - (float(i) + .5) * .5235988 + 9.4247780, 6.2831853) - 3.1415927);
    vGlow += vec3(.95, .97, 1.) * uPod[i] * exp(-off * off / .055) * 1.5 / (1. + 4. * max(r - .22, 0.));
  }

  float face = (l3 - .5) * .7;
  p.xz = turn(face) * p.xz; n.xz = turn(face) * n.xz;
  vec3 fwd = vec3(-out_.x, 0., out_.y), right = vec3(fwd.z, 0., -fwd.x);
  vec3 P = vec3(at.x, mix(${LEVEL.toFixed(4)}, ${RISER.toFixed(4)} - .62 * (1. - uUp), guest), -at.y) + right * p.x + vec3(0., p.y, 0.) + fwd * p.z;
  vN = normalize(right * n.x + vec3(0., n.y, 0.) + fwd * n.z);
  vP = position; vW = P; vPart = aPart; vLuck = luck; vShirt = iShirt; vLook = iLook; vOut = r;
  gl_Position = projectionMatrix * viewMatrix * vec4(P, here > .01 ? 1. : 0.);
}`;

const CROWD_FRAG = /* glsl */ `
${TEXT}
uniform float uOn, uShow5, uBeats, uLaser, uDark;
uniform vec4 uStrobe;
uniform vec3 uColour, uColour2;
varying vec3 vN, vW, vP, vShirt, vLook;
varying float vPart, vLuck, vOut;
varying vec3 vGlow;
void main() {
  if (vPart > 4.5 && vPart < 5.5) {
    vec3 stick = fract(vLuck * 91.) < .5 ? vec3(1., .20, .13) : mix(vec3(.96, .92, .84), vec3(.12, .32, 1.), min(uLaser * 1.6, 1.)); // the white ones go blue on the drop
    gl_FragColor = vec4(stick * (.80 + .3 * uKick) * uDip, uShow5);
    return;
  }
  vec3 n = normalize(vN);
  vec3 skin = mix(vec3(.30, .17, .11), vec3(.95, .68, .52), vLook.x);
  vec3 hair = mix(vec3(.05, .035, .03), vec3(.42, .24, .11), vLook.y * vLook.y);
  vec3 c = vPart < .5 ? mix(vec3(.05, .05, .06), vec3(.22, .22, .27), vLook.z) : vPart > 5.5 ? mix(vec3(.05), vec3(.85, .82, .78), step(.5, fract(vLuck * 41.))) : vPart < 1.5 ? vShirt : skin;
  if (vPart > 1.5 && vPart < 2.5 && (vP.y > .945 || vP.z < -.014) && vP.y > .87) c = hair;
  if (vPart > 2.5 && vPart < 3.5 && .795 - vP.y < .115 + .165 * step(.45, fract(vLuck * 5.3))) c = vShirt; // short sleeves, long sleeves
  // one letter each, front and back
  if (vPart > .5 && vPart < 1.5 && abs(n.y) < .7) {
    vec2 g = vec2(vP.x * sign(vP.z), vP.y - .64) / vec2(.20, .27) + .5;
    if (min(g.x, g.y) > 0. && max(g.x, g.y) < 1.) c = mix(c, c.r + c.g + c.b > 1.1 ? vec3(.05) : vec3(.92, .88, .82), .85 * glyph(33. + floor(fract(vLuck * 17.) * 90.), g, dFdx(g), dFdy(g)));
  }
  vec3 lit = light(vW, n) * 2.2 + vec3(.120, .080, .085);
  // the booth lights the faces nearest it
  vec3 to = vec3(0., .20, 0.) - vW; float d2 = dot(to, to);
  lit += vec3(1., .62, .42) * uOn * max(dot(n, to / sqrt(d2)) * .8 + .2, 0.) * .60 / (1. + 9. * d2) * (.75 + .35 * uKick);
  lit += vGlow * (.55 + .75 * max(n.y, 0.) + .35 * max(n.z, 0.)) * 1.25;
  lit *= 1. - .82 * uDark;
  // one strobe, from one side, and hard: half of everybody is white and the other half is not there
  { vec3 at = uStrobe.xyz - vW; lit += vec3(.90, .96, 1.) * uStrobe.w * (.75 + 3.2 * max(dot(n, normalize(at)), 0.) + 1.1 * max(n.y, 0.)); }
  // and the lasers catch whoever they catch
  float caught = step(.55, hash(vec2(floor(uBeats * 2.), floor(vLuck * 997.))));
  vec3 beam = fract(vLuck * 23. + floor(uBeats) * .5) < .5 ? uColour : uColour2 * 1.5;
  lit += beam * uLaser * (.20 + .85 * caught) * (.35 + .65 * max(n.y, 0.));
  c *= lit * (.72 + .28 * smoothstep(0., .5, vP.y));
  c += pow(1. - max(dot(n, normalize(cameraPosition - vW)), 0.), 2.5) * lit * .30;
  gl_FragColor = vec4(c * uDip, uShow5);
}`;

const BEAM_VERT = /* glsl */ `
attribute vec3 iFrom, iTo;
attribute vec4 iInk;       // colour, brightness
uniform float uThick, uTaper;
varying vec2 q; varying vec4 vInk; varying float vLong;
void main() {
  q = position.xy * 2.;
  float k = position.y + .5;
  vec3 at = mix(iFrom, iTo, k), way = iTo - iFrom;
  vec3 side = normalize(cross(way, cameraPosition - at));
  vInk = iInk; vLong = k;
  gl_Position = projectionMatrix * viewMatrix * vec4(at + side * q.x * uThick * mix(uTaper, 1., k), iInk.a > .002 ? 1. : 0.);
}`;
const BEAM_FRAG = /* glsl */ `
precision highp float;
uniform float uDip, uTime, uCore, uHaze;
varying vec2 q; varying vec4 vInk; varying float vLong;
void main() {
  float x = abs(q.x);
  float core = smoothstep(.16, .04, x) * uCore, haze = exp(-x * x * 7.) * (1. - x);
  float smoke = .82 + .18 * sin(vLong * 23. - uTime * 1.7 + vInk.r * 9.) * sin(vLong * 9. + uTime);
  vec3 c = vInk.rgb * haze * uHaze * smoke + mix(vInk.rgb, vec3(1.), .10) * core * 1.25;
  gl_FragColor = vec4(c * vInk.a * uDip * mix(1., .45, vLong), 1.);
}`;

export class Rave {
  // S: the room. It lends its materials, its shadows and its lights.
  constructor(S) {
    this.S = S;
    this.small = Math.min(screen.width, screen.height) < 700;
    this.group = new THREE.Group();
    this.group.visible = false;
    S.scene.add(this.group);
    this.u = {
      uShow5: { value: 0 },
      uTurn5: { value: 0 },
      uOn: { value: 0 },
      uPulse: { value: 0 },
      uBeats: { value: 0 },
      uJump: { value: 0 },
      uHands: { value: 0 },
      uClock5: { value: 0 },
      uSwaying: { value: S.calm ? 0.3 : 1 },
      uLaser: { value: 0 },
      uDark: { value: 0 },
      uColour: { value: new THREE.Color(...RED) },
      uColour2: { value: new THREE.Color(...RED) },
      uRows: { value: new Float32Array(16) },
      uHead: { value: new THREE.Vector4(0.5, -0.3, 1, 0) },
      uUp: { value: 0 },
      uLoose: { value: 0 },
      uPit: { value: 0 },
      uWave: { value: new THREE.Vector2() },
      uStrobe: { value: new THREE.Vector4(0, 1, 0, 0) }, uPod: { value: new Float32Array(house.PODS) },
      uPool: { value: Array.from({ length: house.LAMPS }, () => new THREE.Vector4(9, 9, 1, 0)) },
      uGel: { value: Array.from({ length: house.LAMPS }, () => new THREE.Color(0, 0, 0)) },
    };
    const uniforms = { ...S.shared, ...this.u };
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(1, 160).rotateX(-Math.PI / 2).translate(0, LEVEL - 0.001, 0), new THREE.ShaderMaterial({ transparent: true, uniforms, vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG }));
    this.floor.renderOrder = 1;
    this.group.add(this.floor);
    this.buildCrowd(uniforms);
    this.buildBooth();
    this.buildDJ();
    this.buildTowers();
    this.buildBeams();
  }

  skin(tint, seed, extra = {}) {
    return this.S.room({ tint, seed, cell: [0.017, 0.03], base: 0.6, wordy: 0.2, ...extra });
  }

  // ---------------------------------------------------------------- people

  buildCrowd(uniforms) {
    const part = (g, n) => {
      const out = g.index ? g : g.toNonIndexed();
      out.setAttribute('aPart', new THREE.Float32BufferAttribute(new Float32Array(out.attributes.position.count).fill(n), 1));
      return out;
    };
    const rod = (top, bottom, from, to, x, n, cuts) => new THREE.CylinderGeometry(top, bottom, from - to, n, cuts).translate(x, (from + to) / 2, 0);
    const ball = (size, x, y, wide = 6, high = 4) => new THREE.SphereGeometry(size, wide, high).translate(x, y, 0);
    const both = (make) => [-1, 1].map(make);
    const person = mergeGeometries([
      ...both((s) => part(rod(0.055, 0.033, 0.48, 0.04, s * 0.056, 6, 2), 0)),
      ...both((s) => part(new THREE.BoxGeometry(0.052, 0.04, 0.115).translate(s * 0.056, 0.02, 0.022), 6)),
      part(rod(0.128, 0.098, 0.8, 0.45, 0, 10, 1).scale(1, 1, 0.6), 1),
      part(new THREE.SphereGeometry(0.128, 10, 4, 0, TAU, 0, Math.PI / 2).scale(1, 0.36, 0.6).translate(0, 0.8, 0), 1),
      part(rod(0.034, 0.038, 0.875, 0.82, 0, 6, 1), 2),
      part(new THREE.SphereGeometry(0.069, 10, 7).scale(0.9, 1.18, 1).translate(0, 0.925, 0), 2),
      ...both((s) => part(rod(0.031, 0.0205, 0.795, 0.49, s * 0.128, 6, 2), 3)),
      ...both((s) => part(ball(0.036, s * 0.128, 0.795), 3)),
      ...both((s) => part(ball(0.025, 0, 0, 6, 4).scale(0.8, 1.25, 1).translate(s * 0.128, 0.468, 0), 4)),
      part(rod(0.0095, 0.0095, 0.5, 0.365, 0.128, 4, 1), 5),
    ]);
    const g = new THREE.InstancedBufferGeometry();
    g.index = person.index;
    for (const k of ['position', 'normal', 'aPart']) g.setAttribute(k, person.attributes[k]);
    const roll = dice(140);
    const spots = [];
    const shirts = [];
    const looks = [];
    const gap = this.small ? 0.069 : 0.062;
    // mostly black and grey, like any good night. A few people did not get the message.
    const rack = [[0.07, 0.07, 0.08], [0.12, 0.12, 0.13], [0.05, 0.05, 0.05], [0.3, 0.3, 0.31], [0.78, 0.75, 0.7], [0.5, 0.09, 0.07], [0.16, 0.2, 0.15], [0.55, 0.4, 0.2], [0.24, 0.22, 0.24], [0.9, 0.86, 0.78]];
    const person_ = (r, a, tall) => {
      spots.push(r, a, tall, roll());
      shirts.push(...rack[Math.floor(roll() ** 1.35 * rack.length)]);
      looks.push(roll(), roll(), roll());
    };
    // friends of the DJ, right behind him
    for (let i = 0; i < 8; i++) person_(0.128 + 0.026 * (i % 2), 0.32 + (2.5 * (i + 0.2 * roll())) / 7, 0.118 + 0.012 * roll());
    for (let r = 0.305; r < 0.955; r += gap) {
      const n = Math.floor((TAU * r) / (gap * 1.06));
      for (let i = 0; i < n; i++) {
        if (roll() < 0.05) continue;
        person_(r + (roll() - 0.5) * gap * 0.55, (TAU * (i + 0.5 * (Math.round(r / gap) % 2) + (roll() - 0.5) * 0.45)) / n, 0.12 + 0.022 * roll());
      }
    }
    this.count = spots.length / 4;
    g.instanceCount = this.count;
    g.setAttribute('iSpot', new THREE.InstancedBufferAttribute(new Float32Array(spots), 4));
    g.setAttribute('iShirt', new THREE.InstancedBufferAttribute(new Float32Array(shirts), 3));
    g.setAttribute('iLook', new THREE.InstancedBufferAttribute(new Float32Array(looks), 3));
    this.crowd = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms, vertexShader: CROWD_VERT, fragmentShader: CROWD_FRAG }));
    this.crowd.frustumCulled = false;
    this.crowd.renderOrder = 2;
    this.group.add(this.crowd);
  }

  // ---------------------------------------------------------------- the booth

  buildBooth() {
    const S = this.S;
    const b = (this.booth = new THREE.Group());
    this.group.add(b);
    const plate = this.skin([0.85, 0.72, 0.68], 200, { gloss: 0.9 });
    const black = this.skin([0.42, 0.36, 0.36], 201);
    const steel = this.skin([3.4, 3.0, 2.9], 202, { cell: [0.012, 0.021], base: 0.9 });
    const put = (g, m, to = b) => S.cast(S.add(g, m, to));
    put(new THREE.CylinderGeometry(STAGE, STAGE + 0.004, RISER, 72).translate(0, RISER / 2, 0), plate);
    this.lip = S.add(new THREE.TorusGeometry(STAGE - 0.008, 0.0042, 8, 96).rotateX(Math.PI / 2).translate(0, RISER + 0.001, 0), new THREE.MeshBasicMaterial(), b);

    // the table: two decks and a mixer. Drawn big, then brought down to his size
    const table = new THREE.Group();
    table.scale.setScalar(DESK);
    table.position.set(0, RISER - 0.034 * DESK, 0.02);
    b.add(table);
    const box = (size, at, m, to = table) => put(new THREE.BoxGeometry(...size).translate(...at), m, to);
    box([0.31, 0.088, 0.088], [0, 0.079, 0.075], black);
    box([0.325, 0.008, 0.1], [0, 0.127, 0.075], steel);
    const front = new THREE.ShaderMaterial({
      uniforms: { ...S.shared, ...this.u },
      vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `${TEXT}
        uniform float uBeats, uOn; uniform vec3 uColour; varying vec2 q;
        void main() {
          vec2 c = q * vec2(15., 2.6) + vec2(uBeats * .5, 40.);
          vec2 t = text(c, dFdx(q) * vec2(15., 2.6), dFdy(q) * vec2(15., 2.6), 211., .8);
          vec3 col = vec3(.03, .02, .02) + uColour * (.10 + (1.05 + .4 * t.y) * t.x) * (.60 + .55 * uKick);
          gl_FragColor = vec4(col * uOn * uDip, 1.);
        }`,
    });
    S.add(new THREE.PlaneGeometry(0.296, 0.066).translate(0, 0.079, 0.1202), front, table);
    this.platters = [-0.1, 0.1].map((x) => {
      box([0.108, 0.012, 0.088], [x, 0.137, 0.075], black);
      const p = put(new THREE.CylinderGeometry(0.036, 0.036, 0.006, 32), steel, table);
      p.position.set(x - 0.008, 0.1465, 0.075);
      const dot = S.add(new THREE.CylinderGeometry(0.012, 0.012, 0.0066, 20), new THREE.MeshBasicMaterial({ color: x < 0 ? 0xd8311c : 0xf0e6d8 }), table);
      dot.position.copy(p.position);
      const mark = S.add(new THREE.BoxGeometry(0.02, 0.0068, 0.003).translate(0.024, 0, 0), new THREE.MeshBasicMaterial({ color: 0xf2eee6 }), p);
      mark.position.y = 0.0004;
      return p;
    });
    box([0.064, 0.02, 0.088], [0, 0.141, 0.075], black);
    this.lights = Array.from({ length: 12 }, (_, i) => S.add(new THREE.BoxGeometry(0.0052, 0.003, 0.0052).translate(-0.021 + 0.014 * (i % 4), 0.1525, 0.052 + 0.017 * Math.floor(i / 4)), new THREE.MeshBasicMaterial(), table));

    // wedges round the edge, looking back at the booth
    this.cones = [];
    for (const a of [0.62, 2.52, 3.75, 5.67]) {
      const w = new THREE.Group();
      w.position.set(Math.cos(a) * 0.196, RISER, Math.sin(a) * 0.196);
      w.scale.setScalar(0.72);
      w.rotation.y = -a - Math.PI / 2;
      b.add(w);
      const tall = Math.sin(a) < 0;
      const h = tall ? 0.13 : 0.036;
      put(new THREE.BoxGeometry(0.07, h, 0.05).translate(0, h / 2, 0), black, w);
      for (const y of tall ? [0.036, 0.093] : [0.018]) {
        for (const z of [-0.0256, 0.0256]) S.add(new THREE.TorusGeometry(tall ? 0.02 : 0.012, 0.0022, 6, 24).translate(0, y, z), steel, w);
      }
    }

    // the arch behind: four thin rails and a lot of diagonals
    const rails = [];
    const rail = (from, to, thick = 0.0042) => {
      const way = V(...to).sub(V(...from));
      const g = new THREE.BoxGeometry(thick, way.length(), thick);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way.clone().normalize())).translate(...V(...from).addScaledVector(way, 0.5).toArray());
      rails.push(g);
    };
    const truss = (from, to, side, n) => {
      const [A, B, N] = [V(...from), V(...to), V(...side)];
      const lift = V(0, 0, 0.026);
      const corner = [V(0, 0, 0), N, lift, N.clone().add(lift)];
      for (const c of corner) rail(A.clone().add(c).toArray(), B.clone().add(c).toArray());
      for (let i = 0; i < n; i++) {
        const [p, q] = [A.clone().lerp(B, i / n), A.clone().lerp(B, (i + 1) / n)];
        rail(p.clone().add(corner[(i % 2) + 2]).toArray(), q.clone().add(corner[((i + 1) % 2) + 2]).toArray(), 0.0026);
        rail(p.clone().add(corner[i % 2]).toArray(), q.clone().add(corner[(i + 1) % 2]).toArray(), 0.0026);
      }
    };
    truss([-0.165, 0.0, -0.16], [-0.165, 0.425, -0.16], [0.02, 0, 0], 14);
    truss([0.145, 0.0, -0.16], [0.145, 0.425, -0.16], [0.02, 0, 0], 14);
    truss([-0.165, 0.405, -0.16], [0.165, 0.405, -0.16], [0, 0.02, 0], 11);
    this.truss = truss;
    this.rails = rails;
    put(mergeGeometries(rails), steel);
    this.steel = steel;
    this.black = black;

    this.heads = house.HEADS.map(({ on, at: [x, y, z] }) => {
      const home = on === 'wall' ? this.group : b;
      const h = put(new THREE.BoxGeometry(0.034, 0.028, 0.034), black, home);
      h.position.set(x, y - 0.012, z);
      return S.halo([1, 1, 1], 0.13, V(x, y, z), home, 0);
    });
    this.warm = S.halo([1, 0.62, 0.38], 0.62, V(0, 0.12, 0.02), b, 0.3);
    // twelve little strobes on the lip, and one flare each
    const cans = [];
    this.pods = Array.from({ length: house.PODS }, (_, i) => {
      const a = ((i + 0.5) * TAU) / house.PODS;
      const at = V(Math.cos(a) * (STAGE - 0.012), RISER + 0.009, -Math.sin(a) * (STAGE - 0.012));
      cans.push(new THREE.BoxGeometry(0.02, 0.016, 0.02).translate(...at.toArray()));
      return S.halo([0.95, 0.97, 1], 0.2, at.setY(RISER + 0.016), b, 0);
    });
    put(mergeGeometries(cans), black);
  }

  buildTowers() {
    const S = this.S;
    this.towers = new THREE.Group();
    this.group.add(this.towers);
    this.rails.length = 0;
    const boxes = [];
    for (const x of [-0.8, 0.62]) {
      this.truss([x - 0.02, -0.05, -1.09], [x - 0.02, 0.48, -1.09], [0.04, 0, 0], 14);
      boxes.push(new THREE.BoxGeometry(0.15, 0.2, 0.09).translate(x, 0.05, -1.02), new THREE.BoxGeometry(0.12, 0.11, 0.08).translate(x, 0.206, -1.02));
      for (const [y, r] of [[0.05, 0.056], [0.206, 0.036]]) {
        const ring = S.add(new THREE.TorusGeometry(r, 0.0036, 8, 32), this.steel, this.towers);
        ring.position.set(x, y, y < 0.1 ? -0.9745 : -0.9795);
        const cone = S.add(new THREE.CircleGeometry(r * 0.8, 24), this.skin([0.7, 0.5, 0.48], 206), this.towers);
        cone.position.copy(ring.position);
        this.cones.push(cone);
      }
    }
    S.cast(S.add(mergeGeometries(this.rails), this.steel, this.towers));
    S.cast(S.add(mergeGeometries(boxes), this.black, this.towers));
  }

  // ---------------------------------------------------------------- the DJ

  buildDJ() {
    const S = this.S;
    const who = (this.who = new THREE.Group());
    const tee = this.skin([2.6, 2.5, 2.4], 220, { cell: [0.09, 0.15], base: 0.95 }); // the only white shirt up there
    const jeans = this.skin([0.42, 0.44, 0.55], 221, { cell: [0.05, 0.088] });
    const skin = this.skin([2.3, 1.5, 1.12], 222, { cell: [0.05, 0.088], base: 0.95 });
    const hair = this.skin([0.2, 0.15, 0.14], 223, { cell: [0.05, 0.088] });
    const phones = new THREE.MeshBasicMaterial({ color: 0xe8301c });
    const put = (g, m, to = who) => S.cast(S.add(g, m, to));
    const rod = (r0, r1) => new THREE.CylinderGeometry(r1, r0, 1, 12).translate(0, 0.5, 0);
    const ball = (size) => new THREE.SphereGeometry(size, 12, 10);
    this.legs = [-1, 1].map((side) => {
      put(ball(0.045).scale(1, 0.55, 1.6).translate(side * 0.075, 0.026, 0.03), hair);
      return { side, upper: put(rod(0.062, 0.05), jeans), lower: put(rod(0.049, 0.036), jeans), knee: put(ball(0.05), jeans) };
    });
    // everything above the belt hangs from the hips
    this.chest = new THREE.Group();
    who.add(this.chest);
    put(ball(0.1).scale(1.02, 0.7, 0.72), jeans, this.chest);
    put(new THREE.LatheGeometry([[0.001, 0], [0.1, 0], [0.104, 0.08], [0.128, 0.24], [0.124, 0.295], [0.085, 0.33], [0.04, 0.345]].map(([x, y]) => new THREE.Vector2(x, y)), 24).scale(1, 1, 0.66), tee, this.chest);
    put(new THREE.CylinderGeometry(0.034, 0.038, 0.07, 12).translate(0, 0.365, 0), skin, this.chest);
    this.head = new THREE.Group();
    this.head.position.y = 0.425;
    this.chest.add(this.head);
    put(new THREE.SphereGeometry(0.076, 18, 14).scale(0.92, 1.14, 1).translate(0, 0.045, 0), skin, this.head);
    put(new THREE.SphereGeometry(0.082, 18, 10, 0, TAU, 0, 1.45).scale(0.95, 1.08, 1.04).rotateX(-0.32).translate(0, 0.055, -0.006), hair, this.head);
    // headphones, red, on properly for once
    put(new THREE.TorusGeometry(0.088, 0.011, 8, 28, Math.PI).translate(0, 0.055, 0), phones, this.head);
    for (const x of [-0.084, 0.084]) put(new THREE.CylinderGeometry(0.034, 0.034, 0.026, 16).rotateZ(Math.PI / 2).translate(x, 0.044, 0), phones, this.head);
    this.arms = [-1, 1].map((side) => ({
      side,
      shoulder: put(ball(0.042), tee),
      upper: put(rod(0.039, 0.033), tee),
      lower: put(rod(0.028, 0.021), skin),
      elbow: put(ball(0.031), skin),
      hand: put(ball(0.027).scale(0.85, 1.25, 1), skin),
    }));
    who.position.set(0, RISER, 0.017);
    who.scale.setScalar(DJ);
    this.booth.add(who);
  }

  // Two ends are given; the joint between them goes where such joints go.
  limb(from, hand, long, pole, upper, lower, joint) {
    const reach = hand.clone().sub(from);
    const d = Math.min(reach.length(), long * 2 - 0.004);
    reach.normalize();
    const to = from.clone().addScaledVector(reach, d);
    pole.addScaledVector(reach, -pole.dot(reach)).normalize();
    const mid = from.clone().addScaledVector(reach, d / 2).addScaledVector(pole, Math.sqrt(Math.max(0, long * long - (d / 2) ** 2)));
    lay(upper, from, mid);
    lay(lower, mid, to);
    joint.position.copy(mid);
    return { to, way: to.clone().sub(mid).normalize() };
  }

  dance(song, time) {
    const d = house.dj(song, time);
    const { who, chest, head } = this;
    who.position.y = RISER + d.hop * DJ;
    chest.position.set(d.sway, 0.475 - d.dip, -0.25 * d.lean * 0.3);
    chest.rotation.set(d.lean, d.turn, -0.5 * d.sway);
    head.rotation.set(d.look - 0.6 * d.lean, -0.6 * d.turn, d.tilt);
    chest.updateMatrix();
    for (const { side, upper, lower, knee } of this.legs) this.limb(V(side * 0.062 + d.sway, 0.47 - d.dip, 0), V(side * 0.075, 0.04, 0), 0.219, V(side * 0.15, 0, 1), upper, lower, knee);
    for (const arm of this.arms) {
      const from = V(arm.side * 0.13, 0.29, 0).applyMatrix4(chest.matrix);
      const at = arm.side < 0 ? d.left : d.right;
      arm.shoulder.position.copy(from);
      const { to, way } = this.limb(from, V(...at), 0.2, V(0.8 * arm.side, -0.6, -0.25), arm.upper, arm.lower, arm.elbow);
      arm.hand.position.copy(to).addScaledVector(way, 0.018);
      arm.hand.quaternion.setFromUnitVectors(UP, way);
    }
  }

  // ---------------------------------------------------------------- the lasers

  buildBeams() {
    const make = (n, thick, core, taper = 1, haze = 0.34) => {
      const quad = new THREE.PlaneGeometry(1, 1);
      const g = new THREE.InstancedBufferGeometry();
      g.index = quad.index;
      g.attributes.position = quad.attributes.position;
      g.instanceCount = n;
      for (const [k, size] of [['iFrom', 3], ['iTo', 3], ['iInk', 4]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage));
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { ...this.S.shared, uThick: { value: thick }, uTaper: { value: taper }, uCore: { value: core }, uHaze: { value: haze } },
        vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG,
      }));
      m.frustumCulled = false;
      m.renderOrder = 6;
      this.group.add(m);
      return g.attributes;
    };
    this.beams = make(house.HEADS.length * house.EACH, 0.021, 1, 1, 0.62);
    this.spots = make(house.LAMPS, 0.125, 0, 0.1, 1);
    this.flares = Array.from({ length: house.LAMPS }, () => this.S.halo([1, 1, 1], 0.1, V(0, 0, 0), this.group, 0));
    this.strobe = STROBES.map((at) => Object.assign(this.S.halo([0.92, 0.97, 1], 1.25, V(...at), this.group, 0), { renderOrder: 9 }));
    for (const m of this.strobe) m.material.depthTest = false;
    this.hits = Array.from({ length: 22 }, () => this.S.halo([1, 1, 1], 0.09, V(0, 0, 0), this.group, 0));
  }

  shine({ song, time, on }) {
    const { beams, hits } = this;
    const show = house.lasers(song, time, this.S.calm ? 0.12 : 1);
    const power = show ? show.power * on * (this.S.calm ? 0.6 : 1) : 0;
    let n = 0;
    let lit = 0;
    house.HEADS.forEach(({ on: where, at: rest }, head) => {
      const back = where === 'wall';
      const lip = where === 'lip';
      const from = rest;
      const ink = show ? show.ink(head) : RED;
      this.heads[head].material.color.setRGB(...ink);
      this.heads[head].material.opacity = 0.9 * power;
      for (let i = 0; i < house.EACH; i++, n++) {
        beams.iInk.setXYZW(n, ...ink, power * (show ? show.lit(head, i) : 1));
        if (!power) continue;
        let [yaw, tilt] = show.at(head, i);
        // the ones on the edge look outwards, and up: over people, never into them
        if (lip) [yaw, tilt] = [0.62 * yaw + Math.atan2(rest[0], rest[2]), -0.14 - 0.55 * tilt];
        const aim = yaw + (back ? (head === 3 ? 0.42 : -0.42) : 0);
        const flat = Math.cos(tilt);
        const way = [Math.sin(aim) * flat, -Math.sin(tilt), Math.cos(aim) * flat];
        // as far as the heads of the crowd, or the table, or out of the picture
        let far = way[1] < 0 ? (from[1] - 0.09) / -way[1] : -1; // -1: it never comes down
        let [x, z] = [from[0] + way[0] * far, from[2] + way[2] * far];
        const inside = far > 0 && Math.hypot(x, z) < 0.97;
        if (!inside && far > 0) far = (from[1] + 0.245) / -way[1];
        far = Math.min(far > 0 ? far : 9, 3.2);
        if (way[2] < 0) far = Math.min(far, (-1.9 - from[2]) / way[2]); // that is the shelf
        beams.iFrom.setXYZ(n, ...from);
        beams.iTo.setXYZ(n, from[0] + way[0] * far, from[1] + way[1] * far, from[2] + way[2] * far);
        if (inside && !lip && lit < hits.length && (i + head) % 2 === 0) {
          const h = hits[lit++];
          h.position.set(x, 0.1, z);
          h.material.color.setRGB(...ink);
          h.material.opacity = 0.75 * power * show.lit(head, i);
        }
      }
    });
    for (; lit < hits.length; lit++) hits[lit].material.opacity = 0;
    for (const a of Object.values(beams)) if (a.isInstancedBufferAttribute) a.needsUpdate = true;
    // moving heads: four on the arch, two on each tower. Each one lights whoever it lands on
    const { spots } = this;
    const { uPool, uGel } = this.u;
    const rig = house.lamps(song, time);
    for (let i = 0; i < house.LAMPS; i++) {
      const from = i < 4 ? [-0.12 + 0.08 * i, 0.4, -0.14] : [i % 2 ? 0.62 : -0.8, i < 6 ? 0.43 : 0.37, -1.05];
      const [x, y] = rig.at(i);
      const strong = rig.power(i) * on;
      spots.iFrom.setXYZ(i, ...from);
      spots.iTo.setXYZ(i, x, 0.05, -y);
      spots.iInk.setXYZW(i, ...rig.ink(i), 0.66 * strong);
      this.flares[i].position.set(...from);
      this.flares[i].material.color.setRGB(...rig.ink(i));
      this.flares[i].material.opacity = 0.85 * strong * this.S.shared.uDip.value;
      uPool.value[i].set(x, y, 0.18, 1.5 * strong);
      uGel.value[i].setRGB(...rig.ink(i));
    }
    const blink = house.strobes(song, time);
    this.pods.forEach((m, i) => {
      const b = blink(i) * on * (this.S.calm ? 0.25 : 1);
      this.u.uPod.value[i] = b;
      m.material.opacity = b * this.S.shared.uDip.value;
      m.scale.setScalar(0.12 + 0.3 * b);
    });
    for (const a of Object.values(spots)) if (a.isInstancedBufferAttribute) a.needsUpdate = true;
    return { power, pair: show?.swap ? [BLUE, RED] : [RED, BLUE] };
  }

  // ---------------------------------------------------------------- one frame

  step({ s, bye, time, song, away, show, turn, kick, needle, arm, now }) {
    const S = this.S;
    const { u } = this;
    const on = show > 0.002;
    this.group.visible = on;
    if (!on) {
      if (this.lit) [S.darkroom.print.uniforms.uLights.value, S.darkroom.print.uniforms.uBleach.value] = [1, 0];
      this.lit = false;
      S.shared.uFlash.value = 0;
      if (S.mercury.on) return undefined; // the chrome is using them
      S.shared.uWash2.value.setRGB(0, 0, 0);
      return S.shared.uWash.value.setRGB(0, 0, 0);
    }
    this.lit = true;
    const calm = S.calm;
    const here = 1 - away * away * (3 - 2 * away);
    const dip = S.shared.uDip.value;
    const up = house.booth(s, bye) * here;
    const beats = Math.max(0, house.beats(song, time));
    const jump = house.jump(song, time) * (calm ? 0.25 : 1);
    const tense = house.tension(song, time);
    const dark = house.dark(song, time) * up;
    // lights out, and three strobes: left tower, right tower, over the booth
    const cut = up > 0.5 ? house.blackout(song, time) : null;
    const strobe = cut && !calm && cut.n >= 0 ? cut.flash * cut.dark * show : 0;
    S.darkroom.print.uniforms.uLights.value = cut ? 1 - cut.dark * show * (calm ? 0.6 : 1) + strobe : 1;
    S.darkroom.print.uniforms.uBleach.value = strobe;
    this.strobe.forEach((m, i) => (m.material.opacity = cut?.n === i ? strobe : 0));
    u.uStrobe.value.set(...STROBES[Math.max(0, cut?.n ?? 0)], strobe);
    u.uShow5.value = show;
    u.uTurn5.value = turn;
    u.uUp.value = up;
    u.uOn.value = up * (1 - (cut ? 1 : 0.9) * dark);
    u.uBeats.value = beats;
    u.uJump.value = jump;
    u.uHands.value = house.hands(song, time);
    u.uClock5.value = now;
    u.uLoose.value = house.loose(song, time);
    u.uPit.value = house.pit(song, time);
    const wave = house.wave(song, time);
    u.uWave.value.set(wave.at, calm ? 0 : wave.high);
    u.uDark.value = dark;
    u.uHead.value.set(...needle, Math.sin(arm), Math.cos(arm));
    for (let i = 0; i < 16; i++) u.uRows.value[i] = house.arrived(i / 15, s, bye) * here;
    this.crowd.visible = u.uRows.value[0] > 0.01;

    this.booth.visible = up > 0.01;
    this.booth.position.y = -0.62 * (1 - up);
    this.towers.position.y = -0.62 * (1 - up);
    this.towers.visible = this.booth.visible;
    const { power, pair } = this.shine({ song, time, on: up * show });
    u.uColour.value.setRGB(...(power > 0.01 ? pair[0] : RED));
    u.uColour2.value.setRGB(...(power > 0.01 ? pair[1] : RED));
    u.uLaser.value = power;
    u.uPulse.value = up * (house.dropped(song, time) ? 1.5 : 0.8 + 0.5 * tense) * (time >= song.drums ? 1 : 0) * (1 - dark);
    const flash = house.flash(song, time) * up * show * (calm ? 0 : 1);
    S.shared.uFlash.value = cut ? 0.62 * strobe : 0.55 * flash;
    const wash = ([r, g, b]) => [r, g, b * 1.5]; // blue needs a little help to be seen
    S.shared.uWash.value.setRGB(...wash(pair[0])).multiplyScalar(0.13 * power);
    S.shared.uWash2.value.setRGB(...wash(pair[1])).multiplyScalar(0.13 * power);
    const glow = 0.55 + 0.45 * kick;
    this.lip.material.color.setRGB(1, 0.62 + 0.3 * flash, 0.36 + 0.5 * flash).multiplyScalar(glow * (1 - 0.92 * dark) * dip);
    this.warm.material.opacity = (0.16 + 0.12 * kick) * up * show * (1 - dark) * dip;
    this.lights.forEach((m, i) => {
      const lit = (Math.floor(beats * 2) * 5 + i * 7) % 12 < 5;
      m.material.color.setRGB(...(i % 3 ? BONE : RED)).multiplyScalar((lit ? 1 : 0.18) * dip);
    });
    for (const c of this.cones) c.scale.setScalar(1 + 0.1 * kick);
    this.platters.forEach((p, i) => (p.rotation.y = -now * (i ? 3.49 : 3.62) * (time > 0 ? 1 : 0.1)));

    this.dance(song, time);
  }
}

function dice(seed) {
  let a = seed;
  return () => {
    a = (a * 48271) % 2147483647;
    return a / 2147483647;
  };
}

const UP = V(0, 1, 0);
function lay(mesh, from, to) {
  const way = to.clone().sub(from);
  const long = way.length();
  mesh.position.copy(from);
  mesh.quaternion.setFromUnitVectors(UP, way.divideScalar(long || 1));
  mesh.scale.set(1, long, 1);
}
