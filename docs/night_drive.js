// The night drive. s is seconds since the needle dropped.
// bye is seconds since the music stopped. Until then, nobody sleeps.
// This is the real code. It is running right now, up there.

const TAU = Math.PI * 2;
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const ease = (a, b, x) => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};


export const LAND = 1.2;                // the needle finds the groove
export const OPEN = [1.5, 4.6];         // the vinyl melts away
export const LEAVE = 4.6;               // key in
export const TURN = 17.14;              // one turn, 26 beats of Nightcall
export const ROUND = 2 * TURN;          // once around the whole road


// The whole city rides on the record.
export const spin = (s) => (TAU * (s - LEAVE)) / TURN - 3.06;


// Kick! Every light in town hangs on this.
export function kick(song, seconds) {
  const bpm = song.bpm > 170 ? song.bpm / 2 : song.bpm; // never a strobe
  const beats = ((seconds - song.kick) * bpm) / 60;
  if (beats < 0) return 0;
  const since = ((beats % 1) * 60) / bpm;
  const heavy = Math.floor(beats) % 2 ? 0.8 : 1;
  const resting = seconds < song.drums || song.rests.some(([from, to]) => seconds > from && seconds < to);
  const drums = resting ? 0.3 : 1;
  return drums * heavy * ease(0, 0.035, since) * Math.exp(-5.2 * since);
}


// One groove winds in from the rim to the front door.
// One avenue runs back out to the rim. Together they never end.
export const RIM = 0.83;
export const YARD = 0.27;
export const WIDE = 0.125;              // one road, two lanes
export const IN = 1.5;                  // turns of the record, going home
export const OUT = 0.5;                 // and leaving again
export function road(q) {
  const lap = ((q % 2) + 2) % 2;
  const angle = TAU / 4 - lap * TAU;
  const radius = lap < IN ? RIM + ((YARD - RIM) * lap) / IN : avenue((lap - IN) / OUT);
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
}
export function avenue(u) {
  const bend = ((YARD - RIM) * OUT) / IN; // leave and join without a corner
  const rise = u * u * (3 - 2 * u);
  return YARD + (RIM - YARD) * rise + bend * (u * (1 - u) ** 2 - u * u * (1 - u));
}


// Pull away gently, then never stop.
// Slow down by the house. Make it up on the far side of town.
export function driven(s) {
  const v = Math.max(0, s - LEAVE);
  const go = v + Math.exp(-v) - 1;
  const lull = (at) => Math.sin((TAU * (at - IN * TURN)) / ROUND);
  return go / TURN - 0.095 * (lull(go) - lull(0));
}
export const nearHome = (s) => Math.exp(-(((((driven(s) % 2) + 2) % 2) - IN) ** 2) / 0.02);


// The first time round, headlights wake the city, street by street.
export const reach = (s) => driven(s) - 0.2 * (1 - ease(-0.9, 0, s - LEAVE));


// Then it stays up, until the music stops. Bedtime starts at the rim.
export function awake(q, s, bye) {
  const bedtime = 0.2 + 0.8 * Math.min(q, 3.4 - q);
  return ease(q - 0.03, q + 0.035, reach(s)) * (1 - ease(bedtime, bedtime + 0.4, bye));
}


// Buildings stand up behind the car, wobble, settle.
export function risen(q, s, bye) {
  const u = clamp((reach(s) - q + 0.05) / 0.11);
  const up = (1 - Math.exp(-5 * u) * Math.cos(7 * u)) * ease(0, 0.1, u);
  const bedtime = 1.9 + 0.6 * (IN - q);
  return up * (1 - ease(bedtime, bedtime + 1, bye));
}


// Low houses in front, towers at the back.
// Everyone ducks for the needle.
export function skyline(y, luck, needleGap) {
  const tall = (0.055 + 0.4 * ease(-0.35, 0.8, y)) * (0.45 + 0.75 * luck ** 1.6);
  const duck = 1 - ease(0.1, 0.24, needleGap);
  return tall + (Math.min(tall, 0.045) - tall) * duck;
}


// The hole in the record, growing from under the needle.
export const melted = (s, bye) => 1.9 * ease(...OPEN, s) ** 1.4 * (1 - ease(3.4, 5, bye));


// The room wakes up with the city.
export const roomlight = (s, bye) => ease(3, 6.2, s) * (1 - ease(3.2, 5.4, bye));


// There is one house. Somebody is waiting up.
export const house = (s, bye) => ease(4.3, 5.1, s) * (1 - ease(3, 3.7, bye));
export const porchlight = (s, bye) => ease(4.9, 5.8, s) * (1 - ease(1.6, 2, bye));
export const someone = (s, bye) => ease(20, 21, s) * (1 - ease(1.6, 2.2, bye));


// In out of the dark once, and on the road until the last note.
export const onTheRoad = (s, bye) => ease(LEAVE - 1.1, LEAVE - 0.5, s) * (1 - ease(1.8, 2.6, bye));
export const engine = (s, bye) => ease(LEAVE - 1.1, LEAVE - 0.5, s) * (1 - ease(1, 1.5, bye));
export const GOODNIGHT = 5.6;           // seconds from last note to bare vinyl
