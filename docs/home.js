// Pick a record from the shelf.
// Until then this is just a room, and everything in it is the colour
// it was when it came from the shop. After that, these numbers slide over to the song's.

// The light: an ordinary afternoon, and a warm bulb.
export const LIGHT = {
  left: [0.52, 0.49, 0.44],
  right: [0.54, 0.48, 0.405],
  bulb: [0.66, 0.52, 0.34],
  valves: [0.52, 0.28, 0.08],
  dials: [1.00, 0.74, 0.36],
};

// The things: how much red, green and blue each one gives back.
export const REAL = {
  wall: [1.26, 1.19, 1.06],             // plaster, a bit yellow by now
  desk: [1.52, 1.08, 0.675],            // oak
  shelf: [0.92, 0.575, 0.355],          // walnut
  spines: [0.88, 0.85, 0.79],
  pot: [1.75, 0.78, 0.47],              // terracotta
  leaves: [0.50, 1.50, 0.46],           // green, obviously
  amp: [0.98, 0.975, 0.95],             // brushed steel
  ring: [2.25, 2.20, 2.08],
  plinth: [0.62, 0.365, 0.225],         // walnut again, darker
  rim: [1.40, 1.38, 1.32],
  knob: [1.62, 1.58, 1.50],
  feet: [0.48, 0.47, 0.46],
  cabinet: [0.94, 0.58, 0.355],
  baffle: [0.36, 0.355, 0.345],         // black cloth
  cone: [0.66, 0.645, 0.62],            // grey paper
  earphones: [2.55, 2.50, 2.38],        // white, once
  saucer: [1.72, 1.65, 1.52],
  cup: [2.30, 2.22, 2.06],
  coffee: [0.74, 0.385, 0.185],
  tape: [1.52, 1.44, 1.28],
  tapeLabel: [1.12, 0.54, 0.20],
  sleeves: [1.18, 1.12, 1.02],
  vinyl: [0.40, 0.40, 0.415],           // black, but it shines
  label: [0.95, 0.27, 0.16],
  notebook: [0.40, 0.60, 0.92],         // navy
  pages: [2.95, 2.80, 2.40],
  ribbon: [2.40, 2.18, 1.76],
  frame: [1.28, 0.80, 0.46],
};

// The lamp: opal glass, on a block of beech.
export const LAMP = {
  glass: [0.60, 0.565, 0.485],
  ink: [0.97, 0.92, 0.80],
  word: [1.00, 0.98, 0.92],
  wood: [0.35, 0.205, 0.105],
  woodLit: [0.80, 0.545, 0.31],
  grain: [0.60, 0.375, 0.195],
  grainLit: [1.00, 0.79, 0.50],
  grainWord: [1.00, 0.95, 0.85],
};

// The records you can play stand at the front, each in its own cardboard.
export const SPINE = ['#7e2f27', '#98661f', '#2c566a', '#3b3a38', '#56683a', '#8a5a7a', '#a8916a'];

// Anything not listed above works it out for itself:
// greys lose their purple, and whatever used to be neon turns out to be a small warm bulb.
export function natural([r, g, b]) {
  const most = Math.max(r, g, b);
  const grey = 0.3 * r + 0.5 * g + 0.2 * b;
  const vivid = (most - Math.min(r, g, b)) / (most || 1);
  const neon = Math.min(1, Math.max(0, (vivid - 0.5) / 0.3));
  const [paint, bulb] = [[1.10, 1.02, 0.90], [0.95, 0.58, 0.24]];
  return paint.map((p, i) => p * grey + (bulb[i] * most - p * grey) * neon);
}

// Changing the whole room takes a moment. It should not feel like a switch.
export const SLOWLY = 2.8;              // seconds, from here into a song, or back home
export const ROUND = 40;                // seconds to read this page
