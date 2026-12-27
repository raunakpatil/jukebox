// A night crossing. One ship, one night, and what is left when the lights go out.
// It ends with letters, folded into boats.
import { clamp, ease } from './night_drive.js';

const TAU = Math.PI * 2;
export const LAND = 1.2;                // the needle finds the groove
export const ROUND = 40;                // seconds to read this page
export const TURN = 130 / 3;            // once round. The ship goes with it
export const spin = (s) => (TAU * s) / TURN;
// She goes round with the record, and takes her time about it whenever you can see all of her.
export const heading = (time) => { const a = spin(time - 196) + Math.PI; return a - 0.40 * Math.sin(2 * a) + 0.36; };

// The song has two speeds: before the key change, and after.
const [SLOW, SLOWER] = [60 / 102.764, 60 / 99.83];
export const beat = (time) => (time < 184 ? (time - 0.545) / SLOW : (time - 0.45) / SLOWER);
export const kick = () => 0;            // it is not that sort of song

// How loud it is, twice a second, from nothing to z. The sea goes by this.
const LOUD = '01eghhhjkmlkjggghhhgkpqrqqrsutsuuuvsrtsqmjljkieadgjgchlmmhgmkkkkliglmlkjigfegmpqqrppnoqpropsttpmprrsrqqoptttsqmmmprsqoopqpprqrqqrqorsqqpoqqqoossrssqrqppqrrqqrporrrpptsoorrrprqqqpqqrrssrqqrrrssvvtrrssqooprprprsqrsqrrqrrqqppppponmloqssstutrqprssrqrtutqsuutvvtqsutssstsrqsvvtrsxwuvwwvvxvttutuuttttttuvvvuuuuttuxwvwuuustvutuutsuvuvtuwutrrtttuvvvvxxxwutpnnooopolllklnpsttssssssuwxyywuvxzzyzxwvwxxxwxuvwwusvxxwvyxwvuwzxxwvwwwxxwuvwwuuuvvvwwyxwxuuxyywxxxxwwvvwwvwvwxwvxyxxyxyxusqrsqrruwuqqqtrqprsrrqrrrqrstsqrssrrsqppmkkklnnoprrqommlmljgefeghjkkljghihjjfhhggilmnnnkihghhijjiggghmmmlkjhfb6';
export function loud(time) {
  const x = clamp(time * 2, 0, LOUD.length - 1.001);
  const at = (i) => parseInt(LOUD[Math.min(LOUD.length - 1, i)], 36) / 35;
  const i = Math.floor(x);
  return at(i) + (at(i + 1) - at(i)) * (x - i);
}

const slope = (...p) => (t) => { // straight from one mark to the next, with the corners taken off
  if (t <= p[0]) return p[1];
  for (let i = 2; i < p.length; i += 2) if (t < p[i]) return p[i - 1] + (p[i + 1] - p[i - 1]) * ease(p[i - 2], p[i], t);
  return p.at(-1);
};

// THE NIGHT, in seconds
export const HER = 187;                 // the key goes up, and so does she
export const ship = slope(4, 0, 22, 1);                                     // out of the mist
export const lamps = slope(22, 0, 56, 1);                                   // deck by deck
export const out = slope(166, 0, 182, 1);                                   // and one by one, from the bow
export const way = slope(14, 0.012, 34, 0.034, 66, 0.044, 160, 0.044, 178, 0, 196, 0.004, 215, 0.018, 250, 0.018, 270, 0.003); // how fast the sea goes by
export const dusk = slope(0, 0.55, 22, 1, 48, 0.85, 70, 0);                 // the last of the sun
// There was no moon that night. The sea was flat, and there were more stars than anybody had ever seen.
export const stars = slope(0, 0.10, 40, 0.2, 63, 0.35, 70, 1);              // first chorus: all of them
export const aurora = slope(104, 0, 128, 0.55, 145, 0.7, 150, 1, 164, 1, 175, 0); // the second time round
export const cold = slope(158, 0, 176, 1, 188, 1, 204, 0);                  // ice
export const swell = slope(0, 0.25, 30, 0.7, 66, 1, 160, 1, 178, 0.10, 187, 0.10, 192, 0.85, 245, 0.8, 268, 0.22);
export const undone = slope(HER - 0.3, 0, 199, 1);                          // from the bow to the stern, into light
export const rise = slope(196, 0, 214, 0.19, 248, 0.30, 262, 0.42);         // off the water
export const spread = slope(246.5, 0, 271, 1);                              // and then she lets go, and comes down as paper
// Each boat is folded out of what is left of her, the ones in the middle first. rank: 0 in the middle, 1 at the rim.
export const folded = (time, rank) => clamp((spread(time) - 0.58 - 0.28 * rank) / 0.14);
export const lit = (time, rank) => ease(0, 1, clamp((time - 265 - 6 * rank) / 2.5));
export const mist = slope(0, 1, 8, 1, 30, 0.30, 64, 0.12, 156, 0.12, 176, 0.75, 190, 0.35, 215, 0.08, 255, 0.2, 280, 0.35);
export const candles = slope(284, 1, 289.5, 0);                             // all but one
// the start of every line she sings, for whoever is looking up
export const LINES = [66.6, 77.5, 85.8, 92, 106.9, 116.9, 130.3, 146, 154.5, 164, 202.4, 212, 222.8, 231.7, 237.4, 246];
export const SONG = 288.5;

// The heart of it: a ring on the water, every bar, once she is made of light. Four at a time, each [how far, how strong].
export function rings(time) {
  const b = beat(time) / 4;
  return [0, 1, 2, 3].map((i) => {
    const age = b - (Math.floor(b) - i);
    const born = time - age * 4 * SLOWER;
    const on = born > HER - 1.4 && born < 262 ? 1 : 0;
    return [age * 0.36, on * Math.max(0, 1 - age / 2.9) * clamp(age * 5)];
  });
}

// how far she has come, for the pattern of the sea
const LOG = [0];
for (let i = 1; i < 1300; i++) LOG.push(LOG[i - 1] + 0.25 * way((i - 0.5) * 0.25));
export function sailed(time) {
  const x = clamp(time * 4, 0, LOG.length - 1.001);
  const i = Math.floor(x);
  return LOG[i] + (LOG[i + 1] - LOG[i]) * (x - i);
}

export const laid = (s, bye) => ease(1.4, 5.2, s) * (1 - ease(2.4, 5, bye));
export const GOODNIGHT = 5.4;
