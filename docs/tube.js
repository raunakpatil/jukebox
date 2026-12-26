// For the few records SoundCloud cannot play: YouTube's own player, small, beside the code.
// YouTube asks that it stays in view, at 200 by 200 or more, so it does, for as long as that record is on.
const TROUBLE = {
  2: 'That YouTube link looks broken.',
  5: 'YouTube could not play it here.',
  100: 'Its video is gone from YouTube.',
  101: 'YouTube will not play it on other websites.',
  150: 'YouTube will not play it on other websites.',
};

let api;
export function loadTube() {
  api ??= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => {
      api = undefined;
      s.remove();
      reject(new Error('YouTube could not be reached. Check your connection, or an ad blocker.'));
    };
    document.head.append(s);
  });
  return api;
}

export const videoId = (link) => /(?:youtu\.be\/|[?&]v=|\/(?:embed|shorts|live|v)\/)([\w-]{11})(?![\w-])/.exec(String(link ?? ''))?.[1] ?? null;

export class Tube {
  // on: { state(name), trouble(message) }
  constructor(holder, on) {
    this.holder = holder;
    this.on = on;
    this.state = 'empty';
    this.id = null;
    this.want = false;
    this.volume = 100;
    this.at = { time: 0, stamp: 0, hold: 0 };
  }

  set(state) {
    if (this.state === state) return;
    this.state = state;
    this.on.state(state);
  }

  async connect() {
    if (this.player) return;
    const YT = await loadTube();
    if (this.player) return;
    const spot = document.createElement('div');
    this.holder.append(spot);
    this.player = new YT.Player(spot, {
      host: 'https://www.youtube-nocookie.com',
      width: '200',
      height: '200',
      // just the picture: the jukebox has its own play, seek and volume
      playerVars: { controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, cc_load_policy: 0, playsinline: 1, rel: 0, origin: location.origin },
      events: {
        onReady: () => {
          this.ready = true;
          this.setVolume(this.volume);
          this.load();
        },
        onStateChange: ({ data }) => {
          const now = { 0: 'ended', 1: 'playing', 2: 'paused', 5: 'cued' }[data] ?? 'waiting';
          if (now === 'playing') {
            this.want = true;
            this.player.unloadModule?.('captions'); // no captions over the picture
          }
          this.look(true);
          this.set(now);
        },
        onError: ({ data }) => {
          this.want = false;
          this.set('trouble');
          this.on.trouble(TROUBLE[data] ?? 'YouTube could not play it.');
        },
      },
    });
  }

  load() {
    if (this.want) this.player.loadVideoById(this.id);
    else this.player.cueVideoById(this.id);
  }

  put(song, play) {
    this.id = song.video;
    this.want = play;
    this.at = { time: 0, stamp: performance.now(), hold: 0 };
    this.set('waiting');
    if (!this.player) return this.connect();
    if (this.ready) this.load();
  }

  play() {
    this.want = true;
    if (this.ready) this.player.playVideo();
  }

  pause() {
    this.want = false;
    if (this.ready) this.player.pauseVideo();
  }

  seek(seconds) {
    if (!this.ready) return;
    this.player.seekTo(seconds, true);
    const now = performance.now();
    this.at = { time: seconds, stamp: now, hold: now + 700 };
  }

  setVolume(v) {
    this.volume = v;
    if (this.ready) this.player.setVolume(v);
  }

  show() {} // it is always in view

  // The player's clock only ticks a few times a second: catch each tick, and fill in between.
  look(force) {
    const now = performance.now();
    if (now < this.at.hold) return;
    const t = this.player?.getCurrentTime?.() ?? 0;
    if (force || Math.abs(t - this.at.time) > 1e-4) this.at = { time: t, stamp: now, hold: 0 };
  }

  watch() {
    if (this.ready && this.state === 'playing') this.look(false);
  }

  time() {
    const run = this.state === 'playing' ? (performance.now() - this.at.stamp) / 1000 : 0;
    return this.at.time + Math.min(run, 0.6);
  }

  duration() {
    return (this.ready && this.player.getDuration?.()) || 0;
  }
}
