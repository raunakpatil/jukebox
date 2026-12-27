// The windows of the city are sixty-four bars, all the way round it.
// How loud the song is, four times a second, from nothing to z. Which bar jumps is up to the drums.
import * as THREE from 'three';

const LOUD = '000000000000000000000006419b212eeeggchk70000epqtlqljxnlunrplznitpzuntosupypkyoqoitostotkjuletixplyplvmytnuqqvorppxpsplsnixopqtwtqwtyuoxvnwtxxpynswuwptzurpotppwpsvounquszuqyvwvqrtpyswskplkwvtvqzsltonsqxrlvpyroxruvpvvvxuttqvrszojqsyskwpywpyrmvntqnyruxuuutwrsvvuvuyusvvwnjtvwvrysovrwpltqutpsrnytnvtxqqtrsvtyxwxuxwwyvwzxwuswtwxuvstxtuvtxwuwuxvuxrvwvxxvwwwyuxuxyuwwuxssyvvvuyusxuxvwxtwytxrsvutyvxtuytvxwwxvwtrxvyvrwvwvywtvtuxtvxwvxtxquwvuwvywuwvxxuxwuztuuwwuvxrxwwxtvvtvwuyspvlxwkyowvmsklyttqotshvjqkkwpjtjypjtkqwpuuoyqqtptonxjojisqqvnpvkwjjskzojypntprqozptyuvtkzmsmnvlhulqtfwnnvurtjynqsoqnqtpuwqrtnwvnxuzxttsspfylkthuskyrtumrpkxnrplsokymirmyustsuwwyrvyuwutwvtvrwtuxvmvtyqtwsswvwxuxvxxqxrvztxuvwswwvxttxvvxpyvuuruvtzvvytvvtytwzquosvvvxswvuwvvwtyvtwswwvtuuyvwvtvsvyuxtuzsxtuvxuxvuwuywwztxwswoqvwttororxuwqkqmhslkjnrplqtqopvnrvqqpntorqstsotuvwttvvuptwuxusuvvtmtxxvvxvxxxyxwxvvwwtvwyvwxxtwwwwxyuwc2qtvsvxsuysqwtwvxxvvutytvvvvwtxtwytxtvyuwxvxsstuvxvyyqxtxuuzwsyuwstxusxwxpuzsvvuywvwxuvrxsvwvvxntrtprsplpmlljlifjghedfc88865341000000000000000000000000000';
export const BARS = 64;
const { floor, abs, sin, min, max, exp } = Math;

export function loud(time) {
  const x = min(LOUD.length - 1.001, max(0, time * 4));
  const at = (i) => parseInt(LOUD[min(LOUD.length - 1, i)], 36) / 35;
  return at(floor(x)) + (at(floor(x) + 1) - at(floor(x))) * (x - floor(x));
}

export class Equalizer {
  constructor(calm) {
    this.calm = calm;
    this.level = new Float32Array(BARS);
    this.peak = new Float32Array(BARS);
    this.map = new THREE.DataTexture(new Uint8Array(BARS * 4), BARS, 1); // red: how high it is. green: how high it has just been
  }

  step({ dt, time, song, kick, playing }) {
    const { level, peak, map: { image: { data } } } = this;
    const beats = ((time - song.kick) * (song.bpm > 170 ? song.bpm / 2 : song.bpm)) / 60;
    const now = playing ? 0.30 + 0.70 * loud(time) : 0;
    for (let i = 0; i < BARS; i++) {
      const pitch = abs(((i / BARS) * 4) % 2 - 1);                          // low, high, low, high, round the town
      const speed = pitch < 0.35 ? 1 : pitch < 0.7 ? 2 : 4;                // bass on the beat, the rest in eighths and sixteenths
      const n = floor(max(0, beats) * speed);
      const since = ((max(0, beats) * speed) % 1) / speed;
      const wild = abs(sin(i * 1.71 + n * 2.33) * sin(i * 0.63 - n * 1.13));
      const lean = 0.5 + 0.5 * sin(i * 2.4 + floor(beats / 4) * 1.7);      // no two neighbours the same height
      const hit = pitch < 0.35 ? (0.25 + 0.75 * kick) * (0.55 + 0.45 * lean) + 0.35 * wild : exp(-since * 1.3) * (0.12 + 1.15 * wild);
      const to = playing ? min(1, now * (0.05 + 0.30 * lean * lean + 0.92 * hit)) : 0.10 + 0.05 * sin(i * 0.4 + time);
      level[i] += (to - level[i]) * min(1, dt * (to > level[i] ? (this.calm ? 5 : 20) : this.calm ? 2 : 5));
      peak[i] = max(level[i], peak[i] - dt * 0.42);
      data[i * 4] = 255 * level[i];
      data[i * 4 + 1] = 255 * peak[i];
    }
    this.map.needsUpdate = true;
  }
}
