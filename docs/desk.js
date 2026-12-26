// The rest of the desk: what ends up around a turntable when somebody actually listens to it.
import * as THREE from 'three';
import { TEXT } from './glyphs.js';
import { REAL } from './home.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TOP = -0.25; // the desk

export function dressDesk(S, boxes) {
  const put = (geometry, material, parent) => S.cast(S.add(geometry, material, parent));
  const group = (x, z, turn = 0) => {
    const g = new THREE.Group();
    g.position.set(x, TOP, z);
    g.rotation.y = turn;
    S.scene.add(g);
    return g;
  };
  const lathe = (points, seg = 40) => new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a, b)), seg);

  // ---- a pair of speakers, breathing with the kick
  S.cones = [];
  Object.assign(S.props, { cabinets: [], reels: [], buds: [] });
  const cabinet = S.room({ tint: [0.87, 0.79, 1.14], tint2: [1.78, 1.32, 0.66], tint3: [1.06, 1.06, 1.32], real: REAL.cabinet, seed: 101, tinted: true });
  const baffle = S.room({ tint: [0.55, 0.5, 0.79], tint2: [0.82, 0.66, 0.73], tint3: [0.66, 0.69, 0.92], real: REAL.baffle, seed: 102, cell: [0.026, 0.044], tinted: true });
  const paper = S.room({ tint: [1.25, 1.16, 1.78], tint2: [1.72, 1.39, 1.32], tint3: [1.32, 1.45, 1.85], real: REAL.cone, seed: 103, cell: [0.017, 0.028], base: 0.42 });
  const bright = S.plain([0.42, 0.34, 0.66], [0.72, 0.5, 0.3], [0.5, 0.55, 0.8]);
  for (const side of [-1, 1]) {
    const g = group(side < 0 ? -1.86 : 1.99, -1.68, side * -0.16);
    S.props.cabinets.push(g);
    put(boxes([{ size: [0.54, 0.78, 0.44], at: [0, 0.41, 0] }, { size: [0.42, 0.03, 0.34], at: [0, 0.012, 0], tint: 0.3 }]), cabinet, g);
    S.add(boxes([{ size: [0.49, 0.73, 0.012], at: [0, 0.41, 0.224] }]), baffle, g);
    S.trim(g, [0.54, 0.78, 0.44], [0, 0.41, 0], bright);
    for (const [y, r, deep] of [[0.29, 0.172, 0.05], [0.63, 0.072, 0.018]]) {
      S.add(new THREE.TorusGeometry(r, r * 0.075, 10, 56).translate(0, y, 0.234), S.metal({ tint: [1.06, 1, 1.29], seed: 104, type: 0.2 }), g);
      const cone = new THREE.Group();
      cone.position.set(0, y, 0.232);
      g.add(cone);
      S.add(lathe([[r * 0.3, -deep], [r * 0.62, -deep * 0.62], [r * 0.9, -0.002], [r * 0.95, 0.006]], 48).rotateX(Math.PI / 2), paper, cone).material.side = THREE.DoubleSide;
      S.add(new THREE.SphereGeometry(r * 0.36, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).rotateX(Math.PI / 2).translate(0, 0, -deep), S.metal({ tint: [0.82, 0.77, 1.06], seed: 105, type: 0.35 }), cone);
      S.cones.push({ cone, rest: 0.232, throw: deep * 0.5 });
    }
    S.add(boxes([{ size: [0.1, 0.018, 0.006], at: [0, 0.075, 0.232] }]), bright, g);
  }

  // ---- earphones, just as they fell. The wires are traced from a photo, in its pixels.
  const shell = S.metal({ tint: [0.95, 0.88, 1.15], seed: 110, type: 0.3 });
  const white = { real: REAL.earphones, tint: [2.2, 2.1, 2.7], tint2: [3.2, 2.9, 2.3], tint3: [2.1, 2.4, 2.9], wordy: 0, gloss: 1.2 };
  const wire = S.room({ ...white, seed: 112, cell: [0.01, 0.017], base: 1.05 });
  const body = S.room({ ...white, seed: 113, cell: [0.014, 0.023], base: 0.8 });
  const hollow = S.plain([0.06, 0.045, 0.12], [0.09, 0.05, 0.07], [0.04, 0.06, 0.12]);
  const low = TOP + 0.0085;
  const PX = 0.00139;
  const at = ([x, y], up = 0) => V(-1.625 + (x - 370) * PX, low + up, -0.25 + (y - 660) * PX);
  // lay a wire through some points; it rises a hair where it has to cross another
  const lay = (points, from, to, r = 0.0064) =>
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p, i) => at(p, from + ((to - from) * i) / (points.length - 1)))), points.length * 14, r, 8), wire);
  lay([[256, 293], [238, 330], [225, 380], [213, 430], [200, 480], [193, 535]], 0.001, 0.001);
  lay([[207, 645], [220, 690], [245, 730], [275, 775], [310, 835], [335, 885], [352, 940], [362, 1000], [385, 1055], [425, 1095], [478, 1116]], 0.002, 0.006);
  lay([[459, 375], [420, 410], [370, 455], [330, 500], [315, 550], [322, 600], [345, 655], [372, 710], [390, 770], [388, 820], [365, 880], [340, 935], [328, 965], [321, 1000], [328, 1038], [355, 1080], [402, 1110], [478, 1122]], 0.01, 0.004);
  lay([
    [494, 1119], [560, 1095], [600, 1050], [618, 990], [605, 925], [570, 870], [510, 825], [440, 790], [390, 773], [320, 745], [250, 732], [190, 745], [145, 785], [123, 840], [140, 900], [185, 950], [240, 970], [300, 968],
    [360, 948], [420, 918], [480, 902], [540, 905], [585, 930], [608, 972], [610, 1020], [592, 1066], [556, 1106], [500, 1131], [440, 1137], [380, 1125], [320, 1092], [272, 1035], [241, 970], [225, 900], [219, 840], [228, 780], [251, 725],
    [290, 672], [335, 632], [390, 604], [440, 596], [474, 595],
  ], 0.004, 0.018);
  const between = (geometry, p, q, up, material) => {
    const m = put(geometry, material);
    m.position.copy(at([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], up));
    m.rotation.y = -Math.atan2(q[1] - p[1], q[0] - p[0]); // the long side is x
    return m;
  };
  const long = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]) * PX;
  // the little remote, the slider, the join, and the plug that is plugged into nothing
  between(new THREE.CapsuleGeometry(0.0145, long([193, 540], [206, 640]) - 0.029, 6, 14).rotateZ(Math.PI / 2).scale(1, 0.8, 1), [193, 540], [206, 640], 0.007, body);
  between(new THREE.BoxGeometry(0.032, 0.003, 0.009).translate(0, 0.0125, 0), [198, 580], [201, 600], 0.006, hollow);
  between(new THREE.BoxGeometry(0.03, 0.018, 0.024), [328, 948], [336, 972], 0.007, body);
  between(new THREE.BoxGeometry(0.044, 0.02, 0.026), [472, 1120], [500, 1119], 0.007, body);
  between(new THREE.CapsuleGeometry(0.0165, 0.036, 5, 14).rotateZ(Math.PI / 2).scale(1, 0.72, 1), [470, 595], [517, 592], 0.012, body);
  between(new THREE.BoxGeometry(0.03, 0.008, 0.02), [515, 592], [534, 590], 0.012, shell);
  for (const [head, tail, yaw] of [[[314, 220], [258, 290], 0.35], [[512, 305], [462, 372], 0.1]]) {
    const h = at(head, 0.032);
    const t = at(tail, 0.005);
    const bud = new THREE.Group();
    bud.position.copy(h);
    bud.rotation.set(0.55, yaw, 0.25, 'YXZ');
    S.scene.add(bud);
    S.props.buds.push(bud);
    put(new THREE.SphereGeometry(0.041, 32, 24).scale(1, 0.92, 1.14), body, bud);
    put(new THREE.SphereGeometry(0.03, 24, 18).scale(1, 0.8, 1).translate(0, 0.017, 0.012), body, bud);
    S.add(new THREE.SphereGeometry(0.0165, 20, 14).scale(0.62, 0.3, 1.15).translate(0.004, 0.0385, 0.012), hollow, bud); // the speaker
    S.add(new THREE.SphereGeometry(0.006, 12, 8).scale(1, 0.5, 1).translate(0.026, 0.014, 0.034), hollow, bud);
    // the stem hangs off it and narrows into the wire
    const along = t.clone().sub(h);
    const stem = put(new THREE.CylinderGeometry(0.0155, 0.0105, along.length(), 18), body);
    stem.position.copy(h).addScaledVector(along, 0.5);
    stem.quaternion.setFromUnitVectors(V(0, -1, 0), along.clone().normalize());
    const cuff = put(new THREE.CylinderGeometry(0.0085, 0.0075, 0.022, 14), shell);
    cuff.position.copy(t).addScaledVector(along, 0.06);
    cuff.quaternion.copy(stem.quaternion);
  }

  // ---- coffee, still hot
  const cup = (S.props.cup = group(-1.52, 0.84));
  put(new THREE.CylinderGeometry(0.2, 0.2, 0.014, 48).translate(0, 0.007, 0), S.room({ tint: [1.19, 0.87, 1.19], tint2: [1.98, 1.45, 0.82], tint3: [1.06, 1.06, 1.32], real: REAL.saucer, seed: 120, cell: [0.02, 0.034] }), cup);
  const glaze = S.room({ tint: [1.98, 1.85, 2.57], tint2: [3.3, 2.9, 1.98], tint3: [1.85, 2.24, 2.9], real: REAL.cup, seed: 121, cell: [0.026, 0.044], wordy: 0.4, gloss: 1, side: THREE.DoubleSide });
  put(lathe([[0.001, 0.016], [0.098, 0.016], [0.116, 0.034], [0.128, 0.25], [0.131, 0.262], [0.126, 0.264], [0.12, 0.25], [0.11, 0.05]], 48), glaze, cup);
  put(new THREE.TorusGeometry(0.068, 0.0155, 12, 30, Math.PI * 1.16).rotateZ(-Math.PI * 0.58).translate(0.122, 0.145, 0), glaze, cup).rotation.y = -0.5;
  S.add(new THREE.CircleGeometry(0.119, 40).rotateX(-Math.PI / 2).translate(0, 0.226, 0), S.room({ tint: [0.66, 0.34, 0.48], tint2: [1.12, 0.55, 0.26], tint3: [0.66, 0.48, 0.66], real: REAL.coffee, seed: 122, cell: [0.016, 0.026], gloss: 1.6 }), cup);
  S.steam = Array.from({ length: 7 }, () => S.halo([0.36, 0.33, 0.52], 0.05, V(0, 0, 0), S.scene, 0, [0.5, 0.36, 0.26], [0.36, 0.38, 0.52]));
  S.steamAt = V(-1.52, TOP + 0.25, 0.84);

  // ---- a tape
  const tape = (S.props.tape = group(1.55, -0.02, 0.9));
  put(boxes([{ size: [0.31, 0.045, 0.195], at: [0, 0.023, 0] }]), S.room({ tint: [1.06, 0.95, 1.52], tint2: [1.45, 1.12, 1.06], tint3: [1.06, 1.19, 1.58], real: REAL.tape, seed: 130, cell: [0.017, 0.028], tinted: true }), tape);
  S.add(boxes([{ size: [0.255, 0.003, 0.115], at: [0, 0.0465, -0.018] }]), S.room({ tint: [0.79, 0.4, 0.66], tint2: [1.06, 0.79, 0.4], tint3: [0.53, 0.79, 1.06], glow: [0.4, 0.09, 0.26], glow2: [0.42, 0.33, 0.08], glow3: [0.08, 0.36, 0.42], real: REAL.tapeLabel, seed: 131, cell: [0.017, 0.028], wordy: 0.6, tinted: true }), tape);
  for (const x of [-0.06, 0.06]) {
    const reel = new THREE.Group();
    reel.position.set(x, 0.051, -0.018);
    tape.add(reel);
    S.props.reels.push(reel);
    S.add(new THREE.TorusGeometry(0.019, 0.006, 8, 24).rotateX(Math.PI / 2), bright, reel);
    S.add(boxes([0, 1, 2].map((i) => ({ size: [0.006, 0.004, 0.034], at: [0, 0, 0], yaw: (i * Math.PI) / 3 }))), bright, reel);
  }

  // ---- records waiting their turn, one half out of its sleeve
  const pile = group(1.93, -0.5, -0.14);
  const sleeves = [];
  for (let i = 0; i < 6; i++) sleeves.push({ size: [0.66, 0.02, 0.66], at: [0.012 * Math.sin(i * 2.4), 0.011 + i * 0.0215, 0.014 * Math.cos(i * 1.7)], yaw: 0.07 * Math.sin(i * 3.1), tint: 0.55 + 0.75 * ((i * 0.618) % 1) });
  put(boxes(sleeves), S.room({ tint: [1.39, 1.29, 1.85], tint2: [1.85, 1.98, 1.58], tint3: [1.32, 1.45, 1.85], rainbow: 1, real: REAL.sleeves, seed: 140, cell: [0.028, 0.048], wordy: 0.3, tinted: true }), pile);
  const loose = (S.props.loose = new THREE.Group());
  loose.position.set(-0.17, 0.145, 0.13);
  loose.rotation.set(0.0, 0.3, 0.02);
  pile.add(loose);
  put(new THREE.CylinderGeometry(0.3, 0.3, 0.008, 72), S.room({ tint: [0.55, 0.55, 0.82], tint2: [0.79, 0.66, 0.99], tint3: [0.53, 0.59, 0.86], real: REAL.vinyl, seed: 141, cell: [0.016, 0.026], gloss: 1.5 }), loose);
  for (const r of [0.27, 0.235, 0.2, 0.165, 0.13]) S.add(new THREE.RingGeometry(r, r + 0.004, 72).rotateX(-Math.PI / 2).translate(0, 0.0052, 0), bright, loose);
  S.add(new THREE.CircleGeometry(0.088, 40).rotateX(-Math.PI / 2).translate(0, 0.0056, 0), S.room({ tint: [0.79, 0.26, 0.53], tint2: [0.92, 0.53, 0.26], tint3: [0.4, 0.66, 0.79], glow: [0.72, 0.13, 0.43], glow2: [0.78, 0.36, 0.08], glow3: [0.12, 0.6, 0.68], real: REAL.label, seed: 142, cell: [0.017, 0.028] }), loose);

  // ---- a notebook, for the ones worth remembering
  const book = (S.props.book = group(1.86, 0.52, -0.24));
  put(boxes([{ size: [0.54, 0.014, 0.72], at: [0, 0.008, 0], tint: 0.5 }, { size: [0.54, 0.012, 0.72], at: [0, 0.052, 0], tint: 1 }]), S.room({ tint: [1.12, 0.82, 1.58], tint2: [1.98, 0.99, 0.79], tint3: [0.92, 1.12, 1.58], real: REAL.notebook, seed: 150, cell: [0.03, 0.052], tinted: true }), book);
  put(boxes([{ size: [0.51, 0.032, 0.69], at: [0.004, 0.03, 0] }]), S.room({ tint: [2.51, 2.44, 2.9], tint2: [3.7, 3.43, 2.51], tint3: [2.38, 2.77, 3.3], real: REAL.pages, seed: 151, cell: [0.012, 0.008], wordy: 0, base: 0.7, tinted: true }), book);
  put(boxes([{ size: [0.014, 0.004, 0.73], at: [0.2, 0.06, 0] }, { size: [0.3, 0.004, 0.14], at: [-0.03, 0.06, -0.16], tint: 1.6 }]), S.room({ tint: [2.11, 1.85, 2.9], tint2: [3.17, 2.38, 1.32], tint3: [2.11, 2.51, 3.17], real: REAL.ribbon, seed: 152, cell: [0.02, 0.034], wordy: 0.7, tinted: true }), book);
  const pen = (S.props.pen = new THREE.Group());
  pen.position.set(0.05, 0.073, 0.12);
  pen.rotation.set(0, 0.62, Math.PI / 2);
  book.add(pen);
  put(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 16), shell, pen);
  put(new THREE.CylinderGeometry(0.002, 0.012, 0.045, 16).translate(0, -0.2, 0), S.metal({ tint: [2.11, 1.85, 1.72], seed: 153, type: 0 }), pen);
  S.add(boxes([{ size: [0.006, 0.12, 0.006], at: [0.015, 0.11, 0] }]), bright, pen);

  // ---- a portrait for the wall
  const photo = { value: new THREE.Texture() };
  const hung = { value: 0 }; // it fades in once it has arrived
  const develop = () => new THREE.TextureLoader().load(new URL('./frame.jpg', import.meta.url).href, (t) => {
    t.anisotropy = 4;
    photo.value = t;
    hung.value = 1;
  }, undefined, () => console.warn('The portrait did not arrive. The frame stays dark.'));
  const portrait = new THREE.ShaderMaterial({
    uniforms: {
      ...S.shared, uPhoto: photo, uHung: hung,
      // it has no colours of its own: the warm side of the face takes one from the room, the cool side another
      uWarm: S.tone([0.90, 0.32, 0.66], [0.98, 0.46, 0.24], [0.54, 0.44, 0.98], [0.98, 0.20, 0.14], [0.66, 0.68, 0.30]),
      uCool: S.tone([0.42, 0.34, 0.92], [0.56, 0.27, 0.62], [0.20, 0.52, 0.94], [0.60, 0.10, 0.10], [0.15, 0.62, 0.46]),
    },
    vertexShader: 'varying vec2 q; varying vec3 vW; void main(){ q = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${TEXT}
      uniform sampler2D uPhoto; uniform float uHung; uniform vec3 uWarm, uCool; varying vec2 q; varying vec3 vW;
      void main() {
        vec2 c = q * vec2(44., 35.);
        vec2 t = text(c + 20., dFdx(c), dFdy(c), 160., .16);
        vec3 shot = texture2D(uPhoto, q).rgb;
        float grey = pow(dot(shot, vec3(.40, .46, .14)), 1.35) * 1.30 + .012, warm = smoothstep(-.22, .30, shot.r - shot.b);
        vec3 col = mix(mix(uCool, uWarm, warm) * grey, pow(shot, vec3(1.5)) * 1.1 + .01, uHome) * uHung; // at home it is simply a photograph
        // typed out, like the record sleeves: the picture is only a shadow, until a letter lets it through
        col *= (.46 + 1.45 * min(1., t.x * 1.9)) * (.62 + 1.35 * light(vW, vec3(0., 0., 1.)));
        gl_FragColor = vec4(col * uDip, 1.);
      }`,
  });
  const frame = (S.props.frame = new THREE.Group());
  frame.position.set(-1.72, 0.94, -2.235);
  S.scene.add(frame);
  put(new THREE.PlaneGeometry(0.62, 0.84).translate(0, 0, 0.012), portrait, frame);
  put(boxes([{ size: [0.66, 0.02, 0.03], at: [0, 0.43, 0.01] }, { size: [0.66, 0.02, 0.03], at: [0, -0.43, 0.01] }, { size: [0.02, 0.88, 0.03], at: [-0.32, 0, 0.01] }, { size: [0.02, 0.88, 0.03], at: [0.32, 0, 0.01] }]), S.room({ tint: [1.45, 1.25, 1.98], tint2: [2.24, 1.58, 0.79], tint3: [1.19, 1.32, 1.85], real: REAL.frame, seed: 161, tinted: true }), frame);
  // Not on phones: there is no wall to spare. In a narrow window it shuffles in, just enough to keep its face.
  const phone = matchMedia('(max-width: 820px), (max-height: 480px)');
  S.hang = () => {
    frame.visible = !phone.matches;
    if (!frame.visible) return;
    if (!frame.asked) frame.asked = develop();
    let [x, y] = [-1.72, 0.94];
    while (y > 0.86 && S.spot(x, y + 0.44, -2.22)[1] < 0.004) y -= 0.01;
    while (x < -1.40 && S.spot(x - 0.33, y + 0.40, -2.22)[0] < 0.004) x += 0.01;
    frame.position.set(x, y, -2.235);
  };

  // where things press on the desk: [x, z, half width, half depth]
  return [
    [0.08, -0.03, 1.21, 1.17], [-0.12, -1.62, 0.75, 0.31], [-1.02, -1.5, 0.12, 0.12], [-1.86, -1.68, 0.27, 0.22], [1.99, -1.68, 0.27, 0.22],
    [-1.52, 0.84, 0.17, 0.17], [99, 99, 0, 0], [1.55, -0.02, 0.12, 0.13], [1.93, -0.5, 0.33, 0.33], [1.86, 0.52, 0.28, 0.35],
  ];
}

export function breathe(S, { now, kick, dip }) {
  for (const c of S.cones) c.cone.position.z = c.rest + c.throw * (kick + (c.extra ?? 0));
  const gust = S.gust ?? 0; // a breath on the coffee
  S.steam.forEach((m, i) => {
    const p = (now * 0.13 + i / S.steam.length) % 1;
    m.position.set(S.steamAt.x + 0.045 * Math.sin(now * 0.6 + i * 2 + p * 4) * p, S.steamAt.y + 0.36 * p, S.steamAt.z + 0.02 * Math.cos(now * 0.5 + i));
    m.scale.setScalar((0.07 + 0.13 * p) * (1 + 0.8 * gust));
    m.material.opacity = (0.3 + 0.4 * gust) * Math.sin(Math.PI * p) * dip;
  });
}
