// The sound. SoundCloud's own player does the streaming, out of sight; the turntable is its remote control.
// (SoundCloud supports custom players like this. In return, every song links back to its page there.)
let api;
function loadApi() {
  api ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://w.soundcloud.com/player/api.js';
    s.onload = () => resolve(window.SC.Widget);
    s.onerror = () => {
      api = undefined;
      s.remove();
      reject(new Error('SoundCloud could not be reached. Check your connection, or an ad blocker.'));
    };
    document.head.append(s);
  });
  return api;
}

export const soundLink = (link) => {
  const m = /^https:\/\/(?:www\.|m\.)?soundcloud\.com\/([\w-]+)\/([\w-]+)\/?(?:[?#].*)?$/.exec(String(link ?? '').trim());
  return m ? `https://soundcloud.com/${m[1]}/${m[2]}` : null;
};

// One song, then silence: no related tracks, nothing queued up behind it.
const OPTIONS = { hide_related: true, show_comments: false, show_reposts: false, show_teaser: false, show_user: true, visual: false, buying: false, sharing: false, download: false };

export class Cloud {
  // on: { state(name), trouble(message), credit(link, uploader) }
  constructor(holder, on) {
    this.holder = holder;
    this.on = on;
    this.state = 'empty';
    this.link = null; // what we want on
    this.loaded = null; // what the player has ready
    this.want = false;
    this.volume = 100;
    this.length = 0;
    this.end = Infinity; // where the music stops, if the upload runs on in silence
    this.at = { time: 0, stamp: 0, hold: 0 };
  }

  set(state) {
    if (this.state === state) return;
    this.tick(this.time());
    this.state = state;
    this.on.state(state);
  }

  tick(seconds, hold = 0) {
    const stamp = performance.now();
    this.at = { time: seconds, stamp, hold: stamp + hold };
  }

  async connect() {
    if (this.widget || !this.link) return;
    const Widget = await loadApi();
    if (this.widget) return;
    const frame = document.createElement('iframe');
    frame.allow = 'autoplay; encrypted-media';
    frame.title = 'SoundCloud player';
    frame.tabIndex = -1;
    const first = this.link;
    frame.src = `https://w.soundcloud.com/player/?${new URLSearchParams({ url: first, auto_play: false, ...OPTIONS })}`;
    this.holder.append(frame);
    const w = (this.widget = Widget(frame));
    const E = Widget.Events;
    w.bind(E.READY, () => {
      if (this.ready) return;
      this.ready = true;
      this.loaded = first;
      if (this.link === first) this.arrived();
      else this.load();
    });
    w.bind(E.PLAY, () => {
      if (this.loaded !== this.link || this.over) return w.pause();
      w.setVolume(this.volume);
    });
    w.bind(E.PAUSE, () => !this.want && !this.over && this.set('paused'));
    w.bind(E.PLAY_PROGRESS, ({ currentPosition }) => {
      if (this.loaded !== this.link || this.over || currentPosition <= 0) return;
      if (performance.now() > this.at.hold) {
        this.tick(currentPosition / 1000);
        if (currentPosition / 1000 >= this.end) return this.finish();
      }
      // It says PLAY before there is any sound. Believe it once the needle moves.
      if (this.want && this.state !== 'playing') {
        this.show(false);
        this.set('playing');
      }
    });
    w.bind(E.FINISH, () => this.finish());
    w.bind(E.ERROR, () => {
      this.want = false;
      this.set('trouble');
      this.on.trouble('SoundCloud could not play it.');
    });
  }

  finish() {
    this.over = true;
    this.want = false;
    this.widget.pause();
    this.set('ended');
  }

  load() {
    const link = this.link;
    this.length = 0;
    this.widget.load(link, {
      auto_play: false,
      ...OPTIONS,
      callback: () => {
        this.loaded = link;
        if (link === this.link) this.arrived();
        else this.load();
      },
    });
  }

  arrived() {
    const link = this.link;
    this.widget.getDuration((ms) => (this.length = Math.min(ms / 1000, this.end)));
    this.widget.getCurrentSound((s) => {
      if (!s) {
        this.set('trouble');
        return this.on.trouble('SoundCloud no longer has it.');
      }
      this.on.credit(link, s.user?.username ?? '');
    });
    if (this.want) this.widget.play();
    else this.set('cued');
  }

  // Put a song on. Starts it too, if asked.
  put({ link, end }, play) {
    this.link = link;
    this.end = end ?? Infinity;
    this.want = play;
    this.over = false;
    this.tick(0, 900);
    this.set('waiting');
    if (!this.ready) return this.connect();
    if (this.loaded !== link) {
      this.widget.pause();
      this.load();
    } else {
      this.widget.seekTo(0);
      this.arrived();
    }
  }

  play() {
    this.want = true;
    this.over = false;
    if (this.ready && this.loaded === this.link) this.widget.play();
  }

  pause() {
    this.want = false;
    this.show(false);
    if (!this.ready) return;
    this.widget.pause();
    if (this.state === 'playing') this.set('paused');
  }

  seek(seconds) {
    if (!this.ready) return;
    this.widget.seekTo(seconds * 1000);
    this.tick(seconds, 700);
  }

  setVolume(v) {
    this.volume = v;
    if (this.ready) this.widget.setVolume(v);
  }

  // Some phones insist on a tap inside the player before the first sound.
  show(yes) {
    this.holder.classList.toggle('needed', yes);
  }

  time() {
    const run = this.state === 'playing' ? (performance.now() - this.at.stamp) / 1000 : 0;
    const t = this.at.time + Math.min(run, 0.3); // no news means it is buffering: wait for it
    return this.length ? Math.min(t, this.length) : t;
  }

  // Call every frame: notices when the sound has stopped to buffer.
  watch() {
    const now = performance.now();
    if (this.state === 'playing' && now - this.at.stamp > 1000 && now > this.at.hold + 1000) this.set('waiting');
  }

  duration() {
    return this.length;
  }
}
