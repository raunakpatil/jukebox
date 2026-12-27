// One DJ, one room, no stage barrier. Everybody all the way round.
// s is seconds since the needle dropped, bye is seconds since the last note.
// This is the real code. It is running right now, up there.
import { ease } from './night_drive.js';

const TAU = Math.PI * 2;
export const LAND = 1.2;                // the needle finds the groove
export const TURN = 27.43;              // one turn, sixteen bars
export const ROUND = 42;                // seconds to read this page
export const spin = (s) => (TAU * s) / TURN;

export const beats = (song, seconds) => ((seconds - song.kick) * song.bpm) / 60;
const bars = (song, n) => (n * 240) / song.bpm;


// Doors open. They fill the floor from the booth outwards,
// and at the end the back rows leave first.
export function arrived(row, s, bye) {
  const at = 2.4 + 3.2 * row;
  const home = 0.4 + 1.6 * (1 - row);
  return ease(at, at + 0.7, s) * (1 - ease(home, home + 0.7, bye));
}
export const booth = (s, bye) => ease(1.6, 2.9, s) * (1 - ease(2.2, 3.2, bye));


// Is it the drop?
export const dropped = (song, seconds) => song.drops.find(([from, to]) => seconds >= from && seconds < to) ?? null;


// It climbs for four bars. Everyone knows what is coming.
export function tension(song, seconds) {
  const next = song.drops.find(([from]) => seconds < from);
  return next && !dropped(song, seconds) ? ease(next[0] - bars(song, 4), next[0], seconds) : 0;
}


// "Yo, listen, you hear that?" Every light in the building goes out, and then
// three strobes, one for each hit: on the four, on the and, on the one.
export const HITS = [0, 0.5, 1];
export function blackout(song, seconds) {
  const b = beats(song, seconds);
  const first = song.hits?.find((h) => b >= h - 0.36 && b < h + 1.62);
  if (first === undefined) return null;
  const n = HITS.findLastIndex((h) => b >= first + h - 0.02);
  const since = n < 0 ? 9 : ((b - first - HITS[n]) * 60) / song.bpm;
  return { n, dark: ease(first - 0.36, first - 0.30, b) * (1 - ease(first + 1.5, first + 1.62, b)), flash: since < 0.075 ? 1 : Math.exp(-34 * (since - 0.075)) };
}

// The last beat before it: lights out.
export function dark(song, seconds) {
  const next = song.drops.find(([from]) => seconds < from);
  return Math.max(blackout(song, seconds)?.dark ?? 0, next ? ease(next[0] - 0.5, next[0] - 0.4, seconds) : 0);
}


// Between drops, the drums lean on two and four.
const SHUFFLE = [[0, 0.35], [1, 0.9], [1.5, 0.4], [2, 0.5], [2.5, 0.4], [3, 1]];
// STOMP is the drop: everything on the beat.
const STOMP = [[0, 1], [1, 0.6], [2, 0.9], [3, 0.6]];
export function kick(song, seconds) {
  if (seconds < song.drums) return 0;
  const at = beats(song, seconds) % 4;
  let hit = 0;
  for (const [beat, hard] of dropped(song, seconds) ? STOMP : SHUFFLE) {
    const since = ((at - beat) * 60) / song.bpm;
    if (since >= 0) hit = Math.max(hit, hard * ease(0, 0.03, since) * Math.exp(-6 * since));
  }
  return hit;
}


// Which hit was the last one, how hard, and how long ago?
export function lastHit(song, seconds, loop = SHUFFLE) {
  const b = Math.max(0, beats(song, seconds));
  const n = loop.findLastIndex(([at]) => b % 4 >= at);
  return { n: Math.floor(b / 4) * loop.length + n, hard: loop[n][1], since: ((b % 4 - loop[n][0]) * 60) / song.bpm };
}


// Feet leave the floor on the drop. Before it they only bounce.
export function jump(song, seconds) {
  const on = dropped(song, seconds);
  return on ? ease(0, 0.2, seconds - on[0]) * (1 - ease(on[1] - 0.3, on[1], seconds)) : seconds > song.drums ? 0.16 : 0;
}
export function hands(song, seconds) {
  const on = dropped(song, seconds);
  if (on) return 0.95 - 0.35 * ease(4, 9, seconds - on[0]);
  const after = Math.min(...song.drops.map(([, to]) => (seconds >= to ? seconds - to : Infinity)));
  return Math.max(0.16, 0.6 * (1 - ease(0, 3, after)), 0.85 * tension(song, seconds));
}


// Between drops, nobody is told how to dance. 1 is every man for himself,
// 0 is all together. The closer the drop, the closer together.
export function loose(song, seconds) {
  const on = dropped(song, seconds);
  if (on) return 0.12 * (1 - ease(0, 0.12, seconds - on[0]));
  const after = Math.min(...song.drops.map(([, to]) => (seconds >= to ? seconds - to : Infinity)));
  return ease(0, 1.4, after) * (1 - 0.88 * tension(song, seconds)) * (seconds < song.drums ? 0.6 : 1);
}


// Every fourth bar a wave of arms goes once round the room.
export function wave(song, seconds) {
  const b = beats(song, seconds);
  if (seconds < song.drums || dropped(song, seconds) || Math.floor(b / 4) % 4 !== 3) return { at: 0, high: 0 };
  const k = (b / 4) % 1;
  return { at: TAU * k, high: ease(0, 0.08, k) * (1 - ease(0.92, 1, k)) };
}


// And before it lands, a pit opens up. Then everybody runs back in.
export const PITS = [0.7, 3.75];        // where, round the floor
export function pit(song, seconds) {
  const on = dropped(song, seconds);
  return on ? 1 - ease(0, 0.4, seconds - on[0]) : ease(0.35, 0.95, tension(song, seconds));
}


// The whole room blinks. On the drop: the one of every other bar.
// Before it: the snare, then every beat. Never more than three in a second,
// because somebody out there needs it slow.
export function flash(song, seconds) {
  const out = blackout(song, seconds);
  if (out) return out.flash;
  const on = dropped(song, seconds);
  if (on) return (seconds - on[0] < 1 ? 1 : 0.45) * Math.exp(-7 * ((seconds - on[0]) % bars(song, 2)));
  if (seconds < song.drums) return 0;
  const b = beats(song, seconds);
  const beat = 60 / song.bpm;
  const snare = 0.24 * Math.exp(-8 * ((b + 1) % 4) * beat);
  const climb = 0.42 * ease(0.45, 1, tension(song, seconds)) * Math.exp(-9 * (b % 1) * beat);
  return Math.max(snare, climb) * (1 - dark(song, seconds));
}


// MOVING HEADS. Eight of them. Between drops, the night is theirs.
export const LAMPS = 8;
const AMBER = [1, 0.55, 0.16];
const ICE = [0.72, 0.87, 1];
const ROSE = [1, 0.2, 0.4];
const EMBER = [1, 0.16, 0.08];
const GELS = [[AMBER, EMBER], [ICE, EMBER], [ROSE, AMBER], [ICE, AMBER], [ICE, ICE], [AMBER, ROSE]];
const SWEEPS = [
  // a slow procession, all the way round
  (i, b) => [0.62 * Math.cos(TAU * (i / 8 + b / 32)), 0.62 * Math.sin(TAU * (i / 8 + b / 32))],
  // pairs, crossing over everybody's heads
  (i, b) => [(i % 2 ? 0.8 : -0.8) * Math.cos((TAU * b) / 16 + i * 0.35), -0.62 + 0.18 * i],
  // here. No, there. They land on the snare
  (i, beat) => {
    const b = beat + 1;
    const n = Math.floor(b / 2);
    const spot = (k) => {
      const a = TAU * (Math.abs(Math.sin((k * 7 + i) * 12.9898) * 43758.5453) % 1);
      return [0.66 * Math.cos(a), 0.66 * Math.sin(a)];
    };
    const [p, q] = [spot(n), spot(n + 1)];
    const k = ease(0.72, 1, (b / 2) % 1);
    return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  },
  // breathing in, breathing out
  (i, b) => {
    const r = 0.56 + 0.26 * Math.sin((TAU * b) / 8);
    return [r * Math.cos((TAU * i) / 8 - b * 0.12), r * Math.sin((TAU * i) / 8 - b * 0.12)];
  },
];
export function lamps(song, seconds) {
  const b = Math.max(0, beats(song, seconds));
  const n = song.drops.filter(([from]) => seconds >= from).length;
  const on = dropped(song, seconds);
  const tense = tension(song, seconds);
  const sweep = SWEEPS[(n + Math.floor(b / 32)) % SWEEPS.length];
  const awake = seconds < song.drums ? 0.55 : 1;
  return {
    // as it climbs they all turn to the booth
    at: (i) => sweep(i, b).map((v) => v * (1 - 0.72 * ease(0.3, 1, tense))),
    ink: (i) => GELS[n % GELS.length][i % 2],
    power: (i) => (on ? 0.22 : awake * (0.5 + 0.5 * Math.exp(-2.6 * ((b + 1 + 2 * (i % 2)) % 4)) + 0.2 * kick(song, seconds))) * (1 - dark(song, seconds)),
  };
}


// STROBES. Twelve small ones round the booth, taking turns.
// It looks fast. But no single corner blinks more than twice a second.
export const PODS = 12;
export function strobes(song, seconds) {
  const b = beats(song, seconds);
  if (b < 0 || blackout(song, seconds)) return () => 0;
  const { n, hard, since } = lastHit(song, seconds);
  const fade = (steps) => Math.exp(-10 * (((b * steps) % 1) / steps) * (60 / song.bpm));
  const dim = 1 - dark(song, seconds);
  if (dropped(song, seconds)) return (i) => ((Math.floor(b) * 5 + i) % 6 === 0 ? 0.8 * fade(1) : 0);
  if (seconds < song.drums) return (i) => ((Math.floor(b / 2) * 7) % 12 === i ? 0.7 * fade(0.5) : 0);
  if (tension(song, seconds) > 0.3) return (i) => ((Math.floor(b * 2) + i) % 4 === 0 ? fade(2) * dim : 0);
  if (Math.floor(b / 4) % 4 === 3) return (i) => (Math.floor(b * 4) % 12 === i ? fade(4) : 0); // the fill: once round, quick
  return (i) => ((n * 5 + i) % 6 === 0 ? (0.35 + 0.65 * hard) * Math.exp(-10 * since) : 0); // otherwise: whenever the drummer does
}


// THE LASERS. Red and blue, nothing in between.
// Three heads over the booth, four round its edge, two on the back wall.
// yaw: where round the room. tilt: how far down. Nothing holds for longer than two beats.
export const HEADS = [
  { on: 'arch', at: [-0.13, 0.42, -0.14] }, { on: 'arch', at: [0, 0.44, -0.14] }, { on: 'arch', at: [0.13, 0.42, -0.14] },
  { on: 'wall', at: [-0.8, 0.5, -1.06] }, { on: 'wall', at: [0.62, 0.5, -1.06] },
  { on: 'lip', at: [0.152, 0.075, 0.152] }, { on: 'lip', at: [-0.152, 0.075, 0.152] },
  { on: 'lip', at: [-0.152, 0.075, -0.152] }, { on: 'lip', at: [0.152, 0.075, -0.152] },
];
export const EACH = 9;                  // eighty-one beams
export const RED = [1, 0.03, 0.03];
export const BLUE = [0.03, 0.14, 1];
const luck = (...n) => Math.abs(Math.sin(n.reduce((a, v, i) => a + v * [12.9898, 78.233, 37.719, 9.151][i], 0.7)) * 43758.5453) % 1;
const snap = (b) => { const k = Math.min(1, (b % 1) / 0.3); return Math.floor(b) + k * k * (3 - 2 * k); }; // there already
const FIGURES = {
  // a hand of cards, slammed open, slammed shut
  fan: (h, i, b) => [(i / 8 - 0.5) * (0.3 + 2.7 * Math.abs(Math.cos(Math.PI * b))) + 0.7 * Math.sin(Math.PI * b * 0.5 + h * 2), 0.26 + 0.22 * Math.sin(TAU * b + h)],
  // spokes, a whole turn in two beats, next door the other way
  wheel: (h, i, b) => [(i * TAU) / 9 + (h % 2 ? -1 : 1) * b * 3.14, 0.40 + 0.26 * Math.sin(TAU * b + i * 0.7)],
  // two blades, crossing four times a beat
  scissors: (h, i, b) => [(h % 2 ? 1 : -1) * 1.25 * Math.cos(TAU * b) + (i - 4) * 0.10 * Math.sin(Math.PI * b), 0.20 + 0.05 * i],
  // somewhere else, eight times a beat... no two of them together
  stab: (h, i, b) => { const n = Math.floor(b * 4 + luck(h, i)); return [(luck(n, h, i) - 0.5) * 3.2, 0.10 + 0.62 * luck(n, i, h)]; },
  // cones, spinning like something came loose
  drill: (h, i, b) => { const a = (i * TAU) / 9 + (h % 2 ? -1 : 1) * TAU * b * 1.5; const w = 0.24 + 0.22 * Math.sin(Math.PI * b); return [0.8 * Math.sin(Math.PI * b * 0.5 + h) + w * 1.6 * Math.cos(a), 0.40 + w * Math.sin(a)]; },
  // whips: the ends arrive late
  whip: (h, i, b) => { const q = b - i * 0.045; return [1.5 * Math.sin(Math.PI * snap(q * 2) + h * 1.3) + (i - 4) * 0.03, 0.34 + 0.24 * Math.cos(Math.PI * snap(q * 2 + 0.5))]; },
  // every beam for itself
  riot: (h, i, b) => { const s = 3 + 5 * luck(h, i); return [1.5 * Math.sin(s * b + 9 * luck(i, h)), 0.36 + 0.30 * Math.sin((s + 1.7) * b * 1.1 + 6 * luck(h, i, 3))]; },
};
const ORDER = ['riot', 'scissors', 'drill', 'stab', 'whip', 'wheel', 'riot', 'fan', 'stab', 'drill', 'scissors', 'whip', 'wheel', 'stab', 'riot', 'fan'];
export function lasers(song, seconds, pace = 1) {
  const on = dropped(song, seconds);
  if (!on) return null;             // not yet. Not yet.
  const b = (((seconds - on[0]) * song.bpm) / 60) * pace;
  const n = song.drops.indexOf(on) * 5 + Math.floor(b / 2);
  // the three over the booth, the two on the wall and the four at the edge never do the same thing
  const group = (h) => (h < 3 ? 0 : h < 5 ? 3 : 7);
  const now = (h) => FIGURES[ORDER[(n + group(h)) % ORDER.length]];
  const then = (h) => FIGURES[ORDER[(n + group(h) + ORDER.length - 1) % ORDER.length]];
  const cross = ease(0, 0.16, b % 2);
  const power = ease(0, 0.05, seconds - on[0]) * (1 - ease(on[1] - 0.12, on[1], seconds)) * (0.72 + 0.28 * Math.exp(-3 * (b % 1)));
  const swap = Math.floor(b);
  return {
    power, swap: swap % 2,
    ink: (head) => ((head + swap) % 2 ? BLUE : RED), // the colours change places on every beat
    at: (head, i) => {
      const [y, t] = now(head)(head, i, b);
      if (cross >= 1 || b < 2) return [y, t];
      const [y0, t0] = then(head)(head, i, b);
      return [y0 + (y - y0) * cross, t0 + (t - t0) * cross];
    },
    // each beam blinks to its own count, so there are always as many on as off: wild, but never one big flash
    lit: (head, i) => { const c = b * (2 + (i % 3)) + luck(head, i) * 7; return c % 1 < 0.68 ? 1 : 0.06; },
  };
}


// THE MOVES. b counts beats, and everyone hears it slightly differently.
// Knees first, then hips, then shoulders, and the hands arrive last.
export const HOW_MANY = 12;
export const MOVES = `
struct Pose { float dip, sway, travel, hop, pitch, roll, twist, nod, yaw; vec2 lift, raise, elbow, wide, inward; };
Pose blend(Pose a, Pose b, float k) {
  return Pose(mix(a.dip, b.dip, k), mix(a.sway, b.sway, k), mix(a.travel, b.travel, k), mix(a.hop, b.hop, k), mix(a.pitch, b.pitch, k),
    mix(a.roll, b.roll, k), mix(a.twist, b.twist, k), mix(a.nod, b.nod, k), mix(a.yaw, b.yaw, k), mix(a.lift, b.lift, k),
    mix(a.raise, b.raise, k), mix(a.elbow, b.elbow, k), mix(a.wide, b.wide, k), mix(a.inward, b.inward, k));
}
float down(float b) { return pow(.5 + .5 * cos(6.28318 * b), 1.7); }          // lowest right on the beat
float side(float b) { float s = sin(3.14159 * b); return s * (1.5 - .5 * s * s); } // left, right, and stay there a moment
Pose dance(int move, float b, float luck) {
  float d = down(b), s = side(b), late = side(b - .16), slow = sin(1.5708 * b + luck * 6.28);
  float f = fract(b), g = fract((b + 1.) * .5) * 2.;    // hands swing into a beat, they do not appear on it
  float hit = max(exp(-3.4 * f), smoothstep(.72, 1., f)), clap = max(exp(-3.2 * g), smoothstep(1.62, 2., g));   // every beat; two and four
  Pose p = Pose(.012 + .030 * d, 0., 0., 0., .05, 0., 0., .10 * d, 0., vec2(0.), vec2(.45), vec2(.9), vec2(.14), vec2(0.));
  if (move == 0) {                                      // the two-step
    p.sway = .060 * s; p.travel = .085 * s; p.lift = .55 * vec2(max(-s, 0.), max(s, 0.)) * (1. - d); p.twist = .20 * s; p.roll = .07 * s;
    p.raise = .70 + vec2(.32, -.32) * late; p.elbow = vec2(1.30); p.wide = vec2(.20); p.inward = vec2(.25);
  } else if (move == 1) {                               // one fist, on the beat
    p.dip += .025 * d; p.twist = -.16 * hit; p.sway = .025 * s; p.nod = .22 * d;
    p.raise = vec2(.55, 1.70 + .45 * hit); p.elbow = vec2(1.15, 1.30 - .75 * hit); p.wide = vec2(.18, .16);
  } else if (move == 2) {                               // both arms up, slowly
    p.sway = .075 * slow; p.roll = .13 * slow; p.raise = 2.05 + vec2(.10, -.10) * slow; p.elbow = vec2(.62); p.wide = vec2(.26 - .16 * slow, .26 + .16 * slow);
  } else if (move == 3) {                               // it is all in the neck
    p.dip = .045 + .035 * d; p.pitch = .22 + .24 * hit; p.nod = .12 + .42 * hit; p.raise = vec2(.55); p.elbow = vec2(1.65); p.inward = vec2(.35);
  } else if (move == 4) {                               // clapping, two and four
    p.sway = .050 * s; p.twist = .08 * s; p.raise = vec2(1.02 + .10 * clap); p.elbow = vec2(1.12); p.wide = mix(vec2(.42), vec2(.10), clap); p.inward = mix(vec2(-.10), vec2(.62), clap);
  } else if (move == 5) {                               // all feet
    p.lift = 1.05 * vec2(max(s, 0.), max(-s, 0.)); p.hop = .16 * (1. - d); p.pitch = .12; p.twist = .14 * s; p.raise = .50 + vec2(-.55, .55) * late; p.elbow = vec2(1.45); p.inward = vec2(.20);
  } else if (move == 6) {                               // once round, when it feels right
    float k = fract(b / 8. + luck);
    p.yaw = 6.28318 * smoothstep(.10, .42, k); p.lift = .35 * vec2(max(s, 0.), max(-s, 0.)) * step(.08, k) * step(k, .44); p.sway = .045 * s;
    p.raise = vec2(.55); p.elbow = vec2(.75); p.wide = vec2(.85 - .45 * smoothstep(.42, .55, k));
  } else if (move == 7) {                               // filming it, badly
    p.sway = .022 * slow; p.pitch = -.03; p.nod = -.08; p.raise = vec2(.40, 1.28); p.elbow = vec2(.95, 1.10); p.inward = vec2(.10, .22);
  } else if (move == 8) {                               // arms round whoever is next to them
    float same = side(b * .5);
    p.sway = .070 * same; p.roll = .10 * same; p.travel = .03 * same; p.raise = vec2(.30); p.elbow = vec2(.35); p.wide = vec2(1.22); p.inward = vec2(-.10);
  } else if (move == 9) {                               // shoulders one way, hips the other
    p.dip += .018; p.sway = -.070 * s; p.twist = .42 * s; p.roll = -.05 * s; p.raise = 1.20 + vec2(.32, -.32) * late; p.elbow = vec2(1.30); p.wide = vec2(.34);
  } else if (move == 10) {                              // one hand, then the other
    vec2 up = vec2(max(late, 0.), max(-late, 0.));
    p.sway = .045 * s; p.roll = -.06 * s; p.twist = .10 * s; p.raise = mix(vec2(.75), vec2(2.10), up); p.elbow = mix(vec2(1.45), vec2(.55), up); p.wide = vec2(.16);
  } else {                                              // getting low
    float low = .5 - .5 * cos(.785398 * b);
    p.dip = .030 + .115 * low + .020 * d; p.pitch = .10 + .16 * low; p.sway = .055 * s; p.twist = .16 * s; p.nod = -.10 * low;
    p.raise = vec2(1.05); p.elbow = vec2(.95) + vec2(.25, -.25) * late; p.wide = vec2(.48);
  }
  return p;
}
// The drop. No opinions here: down on the beat, up in between, hands high.
Pose together(float b, vec2 keen, float jump, float luck) {
  float d = down(b), late = down(b - .10);
  vec2 up = smoothstep(vec2(0.), vec2(.5), keen);
  Pose p = Pose(.014 + .022 * d + .070 * d * jump, 0., 0., jump, .04 + .05 * d * jump, .03 * sin(3.14159 * b + luck * 6.28), 0., .10 * d, 0.,
    vec2(.16, .24) * jump * (1. - d), vec2(0.), vec2(0.), vec2(0.), vec2(0.));
  p.raise = mix(vec2(.40 + .3 * luck), vec2(1.92 + .22 * luck) + .16 * (1. - late), up);
  p.elbow = mix(vec2(.80), vec2(.82 - .42 * jump * (1. - late)), up);
  p.wide = mix(vec2(.14), vec2(.22 + .12 * luck), up);
  return p;
}
`;


// THE DJ. Eight beats of one thing, then something else.
// Where the hands are: left or right, how high, how far forward.
const DOING = {
  // both hands on the mixer, nudging something
  mix: (b) => ({ left: [-0.24 + 0.02 * Math.sin(Math.PI * b), 0.475, 0.3], right: [0.07 + 0.05 * Math.sin((TAU * b) / 8), 0.5, 0.31], lean: 0.24, look: 0.34 }),
  // one ear on the next record
  cue: (b) => ({ left: [-0.12, 0.885, 0.04], right: [0.27 + 0.03 * Math.sin(TAU * b), 0.47, 0.29], lean: 0.19, look: 0.26, tilt: 0.24 }),
  // you. Yes, you
  point: (b) => ({ left: [-0.24, 0.475, 0.3], right: [0.26 + 0.05 * Math.sin((Math.PI * b) / 2), 0.93 + 0.05 * pop(b), 0.3], lean: 0.08, look: 0.04, turn: 0.22 }),
  // over the head, two and four
  clap: (b) => {
    const g = (b + 1) % 2;
    const k = Math.max(Math.exp(-3.2 * g), ease(1.62, 2, g));
    return { left: [-0.19 + 0.165 * k, 1.03, 0.13], right: [0.19 - 0.165 * k, 1.03, 0.13], lean: 0.02, look: 0.02 };
  },
  pump: (b) => ({ left: [-0.22, 0.48, 0.29], right: [0.2, 0.88 + 0.17 * pop(b), 0.14], lean: 0.1, look: 0.14, turn: -0.16 }),
  up: (b) => ({ left: [-0.26 - 0.03 * pop(b), 1.0 + 0.09 * pop(b), 0.08], right: [0.26 + 0.03 * pop(b), 1.0 + 0.09 * pop(b), 0.08], lean: -0.04, look: -0.1 }),
  // the filter goes up, and so does the other arm
  rise: (b, k) => ({ left: [-0.23 + 0.02 * k, 0.5 + 0.56 * k, 0.28 - 0.2 * k], right: [0.08, 0.5, 0.31], lean: 0.2 - 0.18 * k, look: 0.3 - 0.36 * k }),
};
const pop = (b) => Math.max(Math.exp(-3.2 * (b % 1)), ease(0.7, 1, b % 1));
const VERSE = ['mix', 'cue', 'mix', 'point', 'cue', 'clap', 'mix', 'pump'];
const LANDED = ['up', 'pump', 'clap', 'point'];
export function dj(song, seconds) {
  const b = Math.max(0, beats(song, seconds));
  const when = (n) => song.kick + (n * 8 * 60) / song.bpm + 0.05;
  const tense = tension(song, seconds);
  const what = (n) => {
    const on = dropped(song, when(n));
    if (on) return LANDED[Math.round(((when(n) - on[0]) * song.bpm) / 480) % 4];
    return tension(song, when(n + 1) - 0.1) > 0.5 ? 'rise' : VERSE[((n % 8) + 8) % 8];
  };
  const n = Math.floor(b / 8);
  const k = ease(0, 0.09, (b / 8) % 1);
  const [was, is] = [DOING[what(n - 1)](b, 1), DOING[what(n)](b, tense)];
  const mixed = (p, q) => (p ?? 0) + ((q ?? 0) - (p ?? 0)) * k;
  const jumping = jump(song, seconds) * (dropped(song, seconds) ? 1 : 0);
  const low = (0.5 + 0.5 * Math.cos(TAU * b)) ** 1.7;
  const s = Math.sin(Math.PI * b);
  return {
    left: was.left.map((v, i) => mixed(v, is.left[i])),
    right: was.right.map((v, i) => mixed(v, is.right[i])),
    lean: mixed(was.lean, is.lean) + 0.03 * low,
    look: mixed(was.look, is.look) + 0.16 * low,
    tilt: mixed(was.tilt, is.tilt),
    turn: mixed(was.turn, is.turn) + 0.12 * s,
    sway: 0.05 * s * (1 - 0.6 * jumping),
    dip: 0.02 + 0.035 * low + 0.05 * low * jumping,
    hop: 0.11 * jumping * (1 - low),
  };
}


export const GOODNIGHT = 4.4;           // seconds from last note to an empty floor
