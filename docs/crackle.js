// The sound of the needle itself: dust, a scratch, and the hush of the groove.
// Nothing is recorded. It is all made here, and laid softly on top of whatever is playing.
const RATE = 44100;
const TURN = 1.8;                       // seconds a real record takes to go round, at 33⅓
const TURNS = 8;                        // then it starts again, and nobody can tell
const LOUD = 1.1;

// Eight turns of a record with no music on it.
export function press(roll = Math.random) {
  const n = Math.round(RATE * TURN * TURNS);
  const sides = [new Float32Array(n), new Float32Array(n)];
  // one bit of dirt: a snap, gone in a thousandth of a second. Bigger ones are duller, and last longer
  const tick = (at, loud, long, side = roll()) => {
    const tone = 0.10 + 0.55 * roll();
    const from = Math.floor(at * RATE);
    const flip = roll() < 0.5 ? -1 : 1;
    for (let i = 0; i < long * 7; i++) {
      const v = flip * loud * Math.exp(-i / long) * (0.65 * Math.cos(tone * i * (9 / long + 0.25)) + 0.35 * (2 * roll() - 1));
      sides[0][(from + i) % n] += v * Math.min(1, 1.5 - side);
      sides[1][(from + i) % n] += v * Math.min(1, 0.5 + side);
    }
  };
  // the hush
  sides.forEach((side) => {
    let [low, slow] = [0, 0];
    for (let i = 0; i < n; i++) {
      low += 0.45 * (2 * roll() - 1 - low);
      slow += 0.06 * (low - slow);
      side[i] += 0.0115 * (low - slow) * (1 + 0.25 * Math.sin((Math.PI * 2 * i) / (RATE * TURN)));
    }
  });
  // dust: a great many small ones, a few that are not, and they like to come in little crowds
  const long = TURN * TURNS;
  for (let at = 0; at < long; at += -Math.log(1 - roll()) / (16 + 14 * Math.sin((Math.PI * 2 * at) / TURN + 1))) {
    tick(at, Math.min(0.11, 0.011 * (1 - roll()) ** -0.62), 4 + 9 * roll());
  }
  for (let at = 0.4; at < long; at += 0.35 - Math.log(1 - roll()) * 1.1) tick(at, 0.10 + 0.13 * roll(), 16 + 26 * roll());
  // and one scratch. You hear it every time round
  for (let k = 0; k < TURNS; k++) {
    tick(k * TURN + 0.62, 0.085 + 0.03 * roll(), 20, 0.35);
    tick(k * TURN + 0.655, 0.05 + 0.03 * roll(), 12, 0.35);
  }
  return sides;
}

export class Crackle {
  constructor() {
    this.volume = 1;
    this.down = false;
  }

  // Do the work early, while nobody is waiting.
  ready() {
    this.sides ??= press();
  }

  // Browsers only let a page make a sound after a click, so call this from one.
  wake() {
    try {
      if (!this.ctx) {
        const Context = window.AudioContext ?? window.webkitAudioContext;
        if (!Context) return;
        this.ready();
        const ctx = (this.ctx = new Context());
        const buffer = ctx.createBuffer(2, this.sides[0].length, RATE);
        this.sides.forEach((side, i) => buffer.getChannelData(i).set(side));
        this.groove = Object.assign(ctx.createBufferSource(), { buffer, loop: true });
        this.arm = ctx.createGain(); // is the needle on the record?
        this.knob = ctx.createGain(); // how loud is the jukebox?
        this.arm.gain.value = 0;
        this.knob.gain.value = LOUD * this.volume;
        this.groove.connect(this.arm).connect(this.knob).connect(ctx.destination);
        this.groove.start(0, Math.random() * TURN * TURNS);
        if (this.down) this.touch(true);
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    } catch (e) {
      console.warn('No crackle.', e); // the music does not need it
    }
  }

  setVolume(percent) {
    this.volume = percent / 100;
    this.knob?.gain.setTargetAtTime(LOUD * this.volume, this.ctx.currentTime, 0.03);
  }

  // Call it as often as you like: it only listens when the needle goes down, or comes up.
  needle(down) {
    if (down === this.down) return;
    this.down = down;
    if (this.ctx) this.touch(down);
  }

  touch(down) {
    const { ctx, arm } = this;
    const now = ctx.currentTime;
    arm.gain.cancelScheduledValues(now);
    arm.gain.setTargetAtTime(down ? 1 : 0, now, down ? 0.02 : 0.045);
    if (!down) return;
    // the soft thump of it landing
    const [thump, fall] = [ctx.createOscillator(), ctx.createGain()];
    thump.frequency.setValueAtTime(95, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    fall.gain.setValueAtTime(0.0001, now);
    fall.gain.exponentialRampToValueAtTime(0.30, now + 0.008);
    fall.gain.exponentialRampToValueAtTime(0.0001, now + 0.20);
    thump.connect(fall).connect(this.knob);
    thump.start(now);
    thump.stop(now + 0.22);
  }
}
