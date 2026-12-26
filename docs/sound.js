// One set of controls, two places the music can come from.
import { Cloud, soundLink } from './cloud.js';
import { Tube, videoId, loadTube } from './tube.js';

// Works out where a song in songs.json lives. Null if it has no link we can use.
export function source(song) {
  const video = videoId(song.youtube);
  if (video) return { video, link: `https://www.youtube.com/watch?v=${video}`, from: 'YouTube' };
  const link = soundLink(song.soundcloud);
  return link && { link, from: 'SoundCloud' };
}

export class Sound {
  constructor({ cloud, tube }, on) {
    // whoever is not playing keeps quiet
    const only = (who) => ({
      state: (s) => this.now === this[who] && on.state(s),
      trouble: (m) => this.now === this[who] && on.trouble(m),
      credit: on.credit,
    });
    this.cloud = new Cloud(cloud, only('cloud'));
    this.tube = new Tube(tube, only('tube'));
    this.now = this.cloud;
  }

  put(song, play) {
    const next = song.video ? this.tube : this.cloud;
    if (next !== this.now) {
      const old = this.now;
      this.now = next;
      next.setVolume(old.volume);
      old.pause();
    }
    return next.put(song, play);
  }

  get state() {
    return this.now.state;
  }

  get ready() {
    return this.now.ready;
  }

  play() {
    this.now.play();
  }

  pause() {
    this.now.pause();
  }

  seek(s) {
    this.now.seek(s);
  }

  setVolume(v) {
    this.now.setVolume(v);
  }

  show(yes) {
    this.now.show(yes);
  }

  watch() {
    this.now.watch();
  }

  time() {
    return this.now.time();
  }

  duration() {
    return this.now.duration();
  }
}

// Fetch YouTube's script ahead of time, so the first click on such a record is quick.
export const warmUp = (songs) => songs.some((s) => s.video) && setTimeout(() => loadTube().catch(() => {}), 2500);
