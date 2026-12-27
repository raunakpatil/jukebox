// The jukebox itself: picks a record, moves the arm, keeps the picture in time with the song.
import { Sound, source, warmUp } from './sound.js';
import { Sleeve } from './sleeve.js';
import { Crackle } from './crackle.js';
import * as night from './night_drive.js';
import * as tide from './let_it_happen.js';
import * as chrome from './liquid_chrome.js';
import * as house from './warehouse.js';
import * as cat from './star_panther.js';
import * as race from './grand_prix.js';
import * as tale from './yugas.js';
import * as sail from './night_crossing.js';
import * as roam from './long_drive.js';
import * as nights from './the_nights.js';
import { ROUND as AT_HOME } from './home.js';

const $ = (s) => document.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = $('#scene');
const stage = $('#stage');
const { clamp, ease, LAND } = night;

const el = {
  note: $('#note'), tip: $('#tip'), songs: $('#songs'), code: $('#code'), lines: $('#lines'),
  status: $('#status'), fps: $('#fps'), toggle: $('#toggle'), prev: $('#prev'), next: $('#next'), file: $('.file'),
  seek: $('#seek'), now: $('#now'), total: $('#total'), volume: $('#volume'), from: $('#from'), credit: $('#credit'), share: $('#share'), wide: $('#wide'),
};

// Which visuals go with which record.
const acts = { night_drive: night, let_it_happen: tide, liquid_chrome: chrome, warehouse: house, star_panther: cat, grand_prix: race, yugas: tale, night_crossing: sail, long_drive: roam, the_nights: nights };
const act = () => acts[songs[current]?.scene] ?? night;

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

let songs = [];
let current = 0;
let scene = null;
let hover = -1;
let sent = -1; // somebody sent you here for this one: it leans out of the shelf until you pick something

// phase: parked → landing → on → goodnight → parked
// Parked means nobody has picked anything, and the room is just a room.
// Changing the record or pausing goes through leaving: everything packs up and the arm goes home.
// Paused is resting: a plain record, waiting. Playing again drops the needle and the picture starts over.
// s: seconds since the needle dropped. bye: seconds since the last note. time: where the song is.
// from: song time when the needle came down. resumed: the same, but only after a pause.
const show = { phase: 'parked', cue: 0, away: 0, upNext: null, want: false, s: 0, bye: 0, time: 0, arm: 0, lift: 1, dip: 1, side: 0, from: 0, resumed: null, waitToPlay: false, heard: false, slip: 0, vinyl: 0, coast: 0, dragging: false, hold: null };

const sleeve = new Sleeve($('#cover'), { calm });
const crackle = new Crackle();
const sound = new Sound({ cloud: $('#cloud'), tube: $('#tube') }, {
  state(s) {
    if (s === 'playing') {
      say('');
      show.heard = true;
      show.want = true;
      // or someone pressed play on the player itself
      if (show.phase === 'parked') show.phase = 'landing';
      else if (show.phase === 'resting') lower(false);
      else if (show.phase === 'leaving' && show.upNext === 'rest') show.upNext = 'again';
      else if (show.phase === 'leaving' && show.upNext?.play === false) show.upNext.play = true;
    }
    // Paused from anywhere, at any moment, even with the needle still in the air.
    if (s === 'paused' && show.want && !show.waitToPlay) {
      const changing = show.phase === 'leaving' && typeof show.upNext === 'object' && show.upNext;
      if (show.phase === 'on' || show.phase === 'landing' || changing) {
        show.want = false;
        if (changing) changing.play = false;
        else lift();
        if (!show.heard) say('This browser wants one tap on the player itself first.');
      }
    }
    if (s === 'ended') {
      // The city goes to bed, and then somebody reaches for the next record.
      show.want = false;
      followOn();
      if (show.phase === 'on') show.phase = 'goodnight';
      else if (round.next < 0 && show.phase !== 'parked') leave(null);
    }
    if (document.hidden) crackle.needle(s === 'playing'); // nobody is drawing the arm, so ask the music
    refresh();
  },
  credit(link, uploader) {
    const i = songs.findIndex((song) => song.link === link);
    if (i < 0 || uploader.toLowerCase() === (songs[i].artist ?? '').toLowerCase()) return;
    songs[i].uploader = uploader;
    el.songs.children[i].querySelector('a').textContent = `${uploader} on SoundCloud`;
    if (i === current) el.from.setAttribute('aria-label', `${songs[i].title}, uploaded by ${uploader} on SoundCloud`);
  },
  trouble(message) {
    const failed = show.upNext?.index ?? current;
    say(`${songs[failed]?.title ?? 'This song'}: ${message}`);
    show.want = false;
    if (round.auto) return followOn(2500); // nobody picked this one, so nobody has to sort it out
    if (show.phase !== 'parked') leave(null);
    refresh();
  },
});

// Once started, the jukebox plays every record on the shelf, once, from where you began. Then it rests.
const round = { played: new Set(), next: -1, auto: false, timer: 0 };
function followOn(after = (act().GOODNIGHT + 1.2) * 1000) {
  const free = songs.map((_, k) => (current + 1 + k) % songs.length).filter((i) => !round.played.has(i));
  round.next = free.length ? free[0] : -1;
  clearTimeout(round.timer);
  if (round.next < 0) round.played.clear(); // everybody has had a turn
  // the picture starts it, when it has finished with this one. The clock is for when nobody is looking and there is no picture
  else round.timer = setTimeout(playNext, document.hidden ? 400 : after);
}
function playNext() {
  const { next } = round;
  if (next < 0) return;
  if (show.phase === 'goodnight') show.phase = 'parked'; // already packed up: straight on to the next
  change(next, true);
  round.auto = true;
}

// ------------------------------------------------------------------ controls

function say(message) {
  el.note.textContent = message;
  el.note.hidden = !message;
}

// For anyone who is listening to the page instead of looking at it.
const describe = (text) => canvas.setAttribute('aria-label', text);

// Back to second zero without the record jumping under your eyes.
function rewind() {
  show.s = 0;
  show.slip = show.vinyl - act().spin(0);
  show.bye = 0;
}

function park() {
  Object.assign(show, { phase: 'parked', time: 0, side: 0, from: 0, resumed: null, want: false, coast: (Math.PI * 2) / act().TURN });
  rewind();
  if (sound.state === 'ended') put(songs[current], false); // back to the start, ready to go again
  goHome();
  refresh();
}

function leave(next) {
  show.upNext = next;
  if (show.phase === 'leaving') return;
  show.phase = 'leaving';
  show.away = 0;
}

// Pause: needle up, picture away, song kept where it was.
function lift() {
  if (show.phase !== 'on' && show.phase !== 'landing') return;
  leave('rest');
}

// Play again: needle down, picture from the top.
function lower(waitToPlay = true) {
  Object.assign(show, { phase: 'landing', cue: 0, away: 0, upNext: null, waitToPlay });
}

// Everything back to the colour it really is.
function goHome() {
  scene?.goHome();
  showCode('home');
  sleeve.putAway();
  markCurrent(-1);
  document.title = 'Jukebox';
  describe('A room with a turntable and a shelf of records.');
}

function putOn(index, play) {
  current = index;
  const song = songs[index];
  Object.assign(show, { phase: play ? 'landing' : 'parked', cue: 0, away: 0, upNext: null, time: 0, side: 0, from: 0, resumed: null, waitToPlay: false, want: play });
  rewind();
  if (play) {
    showCode(song.scene);
    scene?.putOn(song, index);
    sleeve.show(song);
    document.title = `${song.title} · Jukebox`;
    describe(`${song.title}${song.artist ? `, ${song.artist}` : ''}. ${song.about ?? ''}`);
  } else goHome();
  el.from.href = song.link;
  el.from.textContent = song.from;
  el.from.setAttribute('aria-label', `${song.title} on ${song.from}`);
  history.replaceState(null, '', index || play ? `#${slug(song.title)}` : location.pathname + location.search);
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: song.title, artist: song.artist ?? '', artwork: song.cover ? [{ src: song.cover }] : [] });
  refresh();
}

function put(song, play) {
  Promise.resolve(sound.put(song, play)).catch((e) => {
    say(e.message);
    if (show.phase !== 'parked') leave(null);
  });
}

function change(index, play) {
  if (!songs[index]) return;
  clearTimeout(round.timer);
  Object.assign(round, { next: -1, auto: false });
  if (play) round.played.add(index);
  if (play && sent >= 0) {
    el.songs.children[sent].classList.remove('sent');
    sent = -1;
    $('.touch').textContent = ': tap one on the shelf';
  }
  say('');
  if (play) crackle.wake();
  // Ask for the sound straight away, while the browser still counts this as your click.
  show.heard = false;
  put(songs[index], play);
  if (show.phase === 'parked' || show.phase === 'resting') putOn(index, play);
  else leave({ index, play });
  show.want = play;
  markCurrent(index);
  refresh();
}

function toggle() {
  if (!songs.length) return;
  if (show.phase === 'parked' || show.phase === 'goodnight') return change(current, true);
  show.want = !show.want;
  if (show.want) crackle.wake();
  if (!show.want) {
    lift();
    sound.pause();
  } else if (show.phase === 'resting') lower();
  else if (show.phase === 'leaving' && show.upNext === 'rest') show.upNext = 'again'; // changed your mind: finish packing up, then start over
  else sound.play();
  refresh();
}

const step = (by) => songs.length && change((current + by + songs.length) % songs.length, true);

function previous() {
  if (show.phase === 'on' && sound.time() > 4) return seekTo(0);
  step(-1);
}

function seekTo(seconds) {
  sound.seek(seconds);
  refresh();
}

function refresh() {
  // YouTube's picture is only out while its song is on: always in view when it plays, gone when it does not.
  $('#panel').classList.toggle('tv', show.want);
  const parked = show.phase === 'parked';
  const running = show.want && !parked;
  const waiting = running && sound.state !== 'playing' && !show.waitToPlay && show.upNext !== 'again';
  el.status.textContent = parked ? 'ready' : show.phase === 'goodnight' ? 'good night' : waiting ? 'loading' : running ? 'running' : 'paused';
  el.status.parentElement.dataset.on = running && !waiting;
  el.toggle.dataset.playing = running;
  el.toggle.setAttribute('aria-label', running ? 'Pause' : 'Play');
  el.seek.disabled = !sound.duration();
  stayAwake(running);
}

// A phone that falls asleep in the middle of a song misses the end of the story.
let lamp = null;
let asking = false;
async function stayAwake(yes) {
  if (!('wakeLock' in navigator) || asking) return;
  if (!yes) { lamp?.release().catch(() => {}); lamp = null; return; }
  if (lamp || document.hidden) return;
  asking = true;
  lamp = await navigator.wakeLock.request('screen').catch(() => null);
  lamp?.addEventListener('release', () => (lamp = null));
  asking = false;
}
document.addEventListener('visibilitychange', () => document.hidden || refresh());

function markCurrent(index) {
  const { credit, video, scene: look = 'home' } = songs[index] ?? {};
  el.credit.hidden = !credit;
  if (credit) [el.credit.textContent, el.credit.href] = [credit.text, credit.link];
  $('#panel').classList.toggle('video', Boolean(video)); // room for YouTube's player
  document.body.dataset.scene = look;
  el.songs.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-current', i === index));
  el.songs.children[index]?.scrollIntoView({ block: 'nearest' });
  placeTv();
}

function listSongs() {
  $('#panel').style.setProperty('--list', `${47 + 34 * Math.min(songs.length, 6)}px`); // room for every record, up to six
  el.songs.replaceChildren(
    ...songs.map((song, i) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      for (const [cls, value] of [['n', i + 1], ['s', song.title], ['a', song.artist ?? '']]) {
        const span = document.createElement('span');
        span.className = cls;
        span.textContent = value;
        b.append(span);
      }
      b.addEventListener('click', () => (i === current && show.phase !== 'parked' ? toggle() : change(i, true)));
      b.addEventListener('pointerenter', () => (hover = i));
      b.addEventListener('pointerleave', () => (hover = -1));
      const a = document.createElement('a');
      a.href = song.link;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = song.uploader ? `${song.uploader} on ${song.from}` : song.from;
      a.setAttribute('aria-label', `${song.title} on ${song.from}`);
      li.append(b, a);
      return li;
    }),
  );
}

el.toggle.addEventListener('click', toggle);
el.prev.addEventListener('click', previous);
el.next.addEventListener('click', () => step(1));
let loud = 100; // what it goes back to after being silent
function setVolume(v) {
  el.volume.value = clamp(v / 100) * 100;
  const now = Number(el.volume.value);
  if (now) loud = now;
  sound.setVolume(now);
  crackle.setVolume(now);
  fill(el.volume);
  try { localStorage.setItem('jukebox-volume', now); } catch { /* then it forgets, and that is all */ }
}
el.volume.addEventListener('input', () => setVolume(Number(el.volume.value)));

// Send somebody this song. Every record has its own small page, so that the message shows its own picture.
let told = 0;
const whisper = (text, long = 2500) => { say(text); clearTimeout(told); told = setTimeout(() => el.note.textContent === text && say(''), long); };
el.share.addEventListener('click', async () => {
  const song = songs[current];
  const url = new URL(`${slug(song.title)}/`, document.baseURI).href;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ title: `${song.title} · Jukebox`, url }).catch(() => {});
  try {
    await navigator.clipboard.writeText(url);
    whisper(`Link to ${song.title} copied`);
  } catch {
    whisper(url, 12000); // not allowed to copy: there it is, to do it by hand
  }
});

// Just the record, on the whole screen. Where a browser will not give us the whole screen, the whole page.
let sleepy = 0;
const stir = () => {
  if (!document.body.classList.contains('cinema')) return;
  document.body.classList.add('awake');
  clearTimeout(sleepy);
  sleepy = setTimeout(() => document.body.classList.remove('awake'), 2600);
};
function cinema(on) {
  document.body.classList.toggle('cinema', on);
  el.wide.setAttribute('aria-pressed', on);
  el.wide.title = on ? 'Leave full screen (F or Esc)' : 'Full screen (F)';
  if (on) document.documentElement.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  if (on) { el.wide.blur(); stir(); }
  else document.body.classList.remove('awake');
}
const wide = () => cinema(!document.body.classList.contains('cinema'));
el.wide.addEventListener('click', wide);
document.addEventListener('fullscreenchange', () => document.fullscreenElement || cinema(false));
for (const e of ['pointermove', 'pointerdown', 'keydown']) addEventListener(e, stir, { passive: true });
el.seek.addEventListener('input', () => {
  show.dragging = true;
  el.now.textContent = clock((el.seek.value / 1000) * sound.duration());
  fill(el.seek);
});
el.seek.addEventListener('change', () => {
  show.dragging = false;
  seekTo((el.seek.value / 1000) * sound.duration());
});
const fill = (range) => range.style.setProperty('--at', `${(100 * (range.value - range.min)) / (range.max - range.min)}%`);

let nudge = 0;
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input')) return;
  if (e.key === ' ' && !e.target.closest('button, a')) {
    e.preventDefault();
    toggle();
  } else if (e.key === 'n') step(1);
  else if (e.key === 'p') previous();
  else if (e.key === 'f') wide();
  else if (e.key === 'Escape') cinema(false);
  else if (e.key === 'm') setVolume(Number(el.volume.value) ? 0 : loud);
  else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && sound.duration() && show.want) seekTo(clamp((sound.time() + (e.key === 'ArrowRight' ? 10 : -10)) / sound.duration()) * sound.duration());
  else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && show.want) {
    e.preventDefault();
    setVolume(Number(el.volume.value) + (e.key === 'ArrowUp' ? 10 : -10));
  }
  else if ((e.key === '[' || e.key === ']') && songs[current]) {
    // Nudge the lights against the music. Put the number you like in songs.json as "shift".
    const song = songs[current];
    song.shift = Math.round((song.shift + (e.key === ']' ? 0.02 : -0.02)) * 100) / 100;
    say(`Lights shifted by ${song.shift.toFixed(2)} s`);
    clearTimeout(nudge);
    nudge = setTimeout(say, 2500, '');
  }
});
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('nexttrack', () => step(1));
  navigator.mediaSession.setActionHandler('previoustrack', previous);
}

// touching the turntable and the shelf
const onCanvas = (e) => {
  const b = canvas.getBoundingClientRect();
  return [((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2, b];
};
canvas.addEventListener('pointerdown', (e) => scene?.touch.press(...onCanvas(e).slice(0, 2), e.pointerType === 'touch'));
canvas.addEventListener('pointermove', (e) => {
  if (!scene || e.pointerType === 'touch') return;
  const [x, y, b] = onCanvas(e);
  scene.look(x, y);
  scene.touch.move(x, y);
  const hit = scene.pick(e.clientX, e.clientY);
  canvas.style.cursor = hit ? 'pointer' : '';
  hover = hit?.kind === 'song' ? hit.index : -1;
  el.tip.hidden = hover < 0;
  if (hover >= 0) {
    el.tip.textContent = [songs[hover].title, songs[hover].artist].filter(Boolean).join(', ');
    el.tip.style.left = `${clamp(e.clientX - b.left, 90, b.width - 90)}px`;
    el.tip.style.top = `${e.clientY - b.top}px`;
  }
});
canvas.addEventListener('pointerleave', () => {
  hover = -1;
  el.tip.hidden = true;
  scene?.look(0, 0);
  scene?.touch.leave();
});
canvas.addEventListener('click', (e) => {
  const hit = scene?.pick(e.clientX, e.clientY);
  if (hit?.kind === 'toggle') toggle();
  if (hit?.kind === 'song') hit.index === current && show.phase !== 'parked' ? toggle() : change(hit.index, true);
});

// ------------------------------------------------------------------ the code under the turntable

const LINE = 21;
let lineCount = 0;
const pages = {};
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function showCode(name) {
  if (el.file.textContent === `${name}.js` && lineCount) return;
  el.file.textContent = `${name}.js`;
  pages[name] ??= fetch(import.meta.resolve?.(`./${name}.js`) ?? `${name}.js`).then((r) => r.text());
  el.code.classList.add('turning');
  const [source] = await Promise.all([pages[name].catch(() => ''), lineCount && wait(320)]).then(([text]) => [text.trimEnd().split(/\r?\n/)]);
  if (el.file.textContent !== `${name}.js`) return; // the record changed while we were reading
  el.code.classList.remove('turning');
  const words = /(\/\/.*$)|('[^']*')|\b(export|const|let|function|return|if|for|of|new)\b|\b(\d+\.?\d*|\.\d+)\b|\b([A-Za-z_]\w*)(?=\()|([=+\-*/%<>?!&|]+)/g;
  const kinds = ['c', 'str', 'k', 'num', 'f', 'o'];
  lineCount = source.length;
  // Twice over, so the loop has somewhere to scroll to.
  el.lines.replaceChildren(
    ...[...source, ...source.slice(0, 40)].map((line, i) => {
      const row = document.createElement('div');
      const n = document.createElement('i');
      n.textContent = (i % lineCount) + 1;
      row.append(n);
      let at = 0;
      for (const m of line.matchAll(words)) {
        row.append(line.slice(at, m.index));
        const span = document.createElement('span');
        span.className = kinds[m.slice(1).findIndex((g) => g !== undefined)];
        span.textContent = m[0];
        row.append(span);
        at = m.index + m[0].length;
      }
      row.append(line.slice(at));
      return row;
    }),
  );
}

let lit = null;
function scrollCode(s) {
  if (!lineCount) return;
  // Once through per round trip, joining up seamlessly with its own second copy.
  let at = (Math.max(0, s) * lineCount) / (show.phase === 'parked' ? AT_HOME : act().ROUND);
  if (at >= lineCount + 2) at = 2 + ((at - 2) % lineCount);
  const top = Math.max(0, at - 2);
  el.lines.style.transform = `translateY(${-top * LINE}px)`;
  const row = el.lines.children[Math.floor(at)];
  if (row !== lit) {
    lit?.classList.remove('at');
    row?.classList.add('at');
    lit = row;
  }
}

// ------------------------------------------------------------------ every frame

const SHARP = Math.min(devicePixelRatio || 1, 2);
const speed = { frames: 0, since: performance.now(), slow: 0, good: 0, drops: 0, wait: 0, ratio: SHARP };
let last = performance.now();
let lastSecond = -1;

function frame(stamp) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (stamp - last) / 1000);
  last = stamp;
  sound.watch();
  const song = songs[current];
  const playing = sound.state === 'playing' && show.want;
  const duration = sound.duration() || 240;

  if (show.phase === 'parked' || show.phase === 'resting') {
    // If there is music, there is a needle on the record. No exceptions.
    if (sound.state === 'playing' && !show.waitToPlay) {
      show.want = true;
      if (show.phase === 'parked') Object.assign(show, { phase: 'landing', cue: 0 });
      else lower(false);
      refresh();
    }
    if (show.phase === 'resting') {
      show.time = sound.time() - song.shift; // you can still move the slider
      show.side = clamp(show.time / duration);
    }
    show.slip += show.coast * dt; // the platter runs down
    show.coast *= Math.exp(-dt * 1.6);
  } else if (show.phase === 'landing') {
    show.cue += dt * 1.25;
    show.s = Math.min(show.cue, LAND);
    if (show.cue > LAND && show.want) show.slip += (dt * Math.PI * 2) / act().TURN; // keep turning while the song loads
    if (show.waitToPlay && show.cue >= LAND * 0.8) {
      show.waitToPlay = false;
      show.heard = false;
      sound.play(); // the sound comes with the needle
    }
    if (show.cue >= LAND && playing) {
      show.phase = 'on';
      if (show.resumed === null) show.time = Math.min(sound.time() - song.shift, 3);
      else show.resumed = show.time = sound.time() - song.shift;
      show.from = show.time;
    } else if (show.cue > 7 && !playing && show.want && el.note.hidden && sound.ready) {
      say(song.video ? 'No sound yet? It may be an ad, or it may need a tap on the video.' : 'No sound yet? Press play on the SoundCloud player here, just this once.');
      sound.show(true);
    }
  } else if (show.phase === 'on') {
    const target = sound.time() - song.shift;
    if (Math.abs(target - show.time) > 2.5) {
      // A jump: dim, move, and come back up.
      show.dip = Math.max(0, show.dip - dt * 6);
      if (show.dip === 0) {
        show.from += target - show.time; // the picture carries on where it was
        show.time = target;
        show.resumed = null;
      }
    } else {
      show.dip = Math.min(1, show.dip + dt * 3);
      if (playing) show.time += dt;
      show.time += (target - show.time) * Math.min(1, dt * 3);
    }
    show.s = show.time - show.from + LAND;
    show.side = clamp(show.time / duration);
  } else if (show.phase === 'goodnight') {
    show.s += dt;
    show.bye += dt;
    if (show.bye >= act().GOODNIGHT) {
      if (round.next >= 0) playNext();
      else park();
    }
  } else if (show.phase === 'leaving') {
    show.dip = Math.min(1, show.dip + dt * 3);
    show.s += dt;
    show.away += dt / (show.s > 2.5 && show.bye < 4 ? 1.5 : 0.9);
    if (show.away >= 1) {
      const next = show.upNext;
      show.away = 0;
      if (next === 'rest' || next === 'again') {
        Object.assign(show, { phase: 'resting', upNext: null, resumed: Infinity, coast: (Math.PI * 2) / act().TURN });
        rewind();
        scene?.settle();
        if (next === 'again') lower();
        refresh();
      } else if (next) putOn(next.index, next.play);
      else park();
    }
  }
  if (show.hold !== null) show.s = show.hold; // for taking stills from the console

  // the arm lifts, swings, and lowers
  const down = show.hold !== null || show.phase === 'on' || (show.phase === 'landing' && show.cue > 0.1);
  show.arm += clamp((down ? 1 : 0) - show.arm, -dt * 1.15, dt * 1.5);
  const over = ease(0, 1, show.arm);
  const wantLift = down && over > 0.985 ? 0 : 1;
  show.lift += clamp(wantLift - show.lift, -dt * 5, dt * 5);
  crackle.needle(over > 0.9 && show.lift < 0.25 && show.hold === null);

  const hit = playing && show.phase === 'on' ? act().kick(song, show.time) : 0;
  const kick = calm ? 0.25 * (hit > 0) : hit;

  show.vinyl = act().spin(show.s) + show.slip;
  if (song) scene?.draw({
    dt, now: stamp / 1000, s: show.s, bye: show.bye, arm: over, lift: show.lift, side: show.side, away: show.away,
    vinylTurn: show.vinyl, kick, level: playing ? 0.36 + 0.6 * hit : 0, dip: show.dip, playing, hover: hover < 0 && show.phase === 'parked' ? sent : hover, song, time: show.time, resumed: show.resumed,
    home: show.phase === 'parked' && show.hold === null, moving: (show.phase === 'on' && playing) || show.phase === 'goodnight' || show.phase === 'leaving',
  });
  sleeve.frame(stamp, kick, playing);
  scrollCode(show.s);

  const second = Math.floor(sound.time());
  if (!show.dragging && second !== lastSecond) {
    lastSecond = second;
    const real = sound.duration();
    el.now.textContent = clock(second);
    el.total.textContent = real ? clock(real) : '-:--';
    el.seek.value = real ? (1000 * sound.time()) / real : 0;
    el.seek.setAttribute('aria-valuetext', `${clock(second)} of ${clock(real)}`);
    el.seek.disabled = !real;
    fill(el.seek);
  }

  // Report the real frame rate, and trade sharpness for smoothness on slower machines.
  speed.frames++;
  if (stamp - speed.since > 1000) {
    const fps = (speed.frames * 1000) / (stamp - speed.since);
    el.fps.textContent = `${fps.toFixed(1)} fps`;
    speed.slow = document.visibilityState === 'visible' && fps < 38 && stamp - speed.since < 1500 ? speed.slow + 1 : 0;
    if (speed.slow >= 3 && speed.ratio > 0.8) {
      speed.ratio = Math.max(0.8, speed.ratio * 0.78);
      speed.slow = speed.good = 0;
      speed.wait = stamp + 12000 * 2 ** Math.min(speed.drops++, 4); // each stumble makes it more careful
      fit();
    }
    // and take the sharpness back once the machine has room again
    speed.good = fps > 55 ? speed.good + 1 : 0;
    if (speed.good >= 6 && speed.ratio < SHARP && stamp > speed.wait) {
      speed.ratio = Math.min(SHARP, speed.ratio / 0.78);
      speed.good = 0;
      fit();
    }
    speed.frames = 0;
    speed.since = stamp;
  }
}

// On phones YouTube's picture is a little TV standing on the amp, where the small box is.
const TV = { wide: 202, tall: 207 }; // the smallest YouTube allows, plus a hairline edge and feet
const phone = matchMedia('(max-width: 820px), (max-height: 480px)');
function placeTv() {
  const b = stage.getBoundingClientRect();
  const [x, y] = scene ? scene.spot(-0.12, 0.18, -1.46) : [0.5, 0.45];
  const left = clamp(b.left + x * b.width - TV.wide / 2, b.left + 4, b.right - TV.wide - 4);
  const top = Math.max(b.top + 4, b.top + y * b.height - TV.tall);
  document.body.style.setProperty('--tv-x', `${Math.round(left)}px`);
  document.body.style.setProperty('--tv-y', `${Math.round(top)}px`);
  // whatever stands on the record keeps its head below the TV
  if (scene) scene.fit = phone.matches && $('#panel').classList.contains('video') ? clamp((scene.roomBelow((top - b.top + TV.tall) / b.height)) / 1.22, 0.45, 1) : 1;
}

function fit() {
  if (scene) scene.resize(Math.max(1, stage.clientWidth), Math.max(1, stage.clientHeight), speed.ratio);
  placeTv();
}

// Phones sometimes take the graphics card away from a page that was in the background, and give it back empty.
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  say('The picture dropped out. Bringing it back…');
});
canvas.addEventListener('webglcontextrestored', () => location.reload());

// ------------------------------------------------------------------ switch it on

async function begin() {
  let kept = null;
  try { kept = localStorage.getItem('jukebox-volume'); } catch { /* a private window */ }
  setVolume(Number(kept ?? 100) || 100); // never start silent: nobody would know why
  fill(el.seek);
  try {
    const list = await (await fetch('songs.json', { cache: 'no-cache' })).json();
    songs = list.map((s) => ({ bpm: 100, kick: 0, drums: 0, rests: [], drops: [], choruses: [], hush: [], shift: 0, scene: 'night_drive', ...s, ...source(s), cover: s.cover && new URL(s.cover, document.baseURI).href })).filter((s) => {
      if (!s.link) console.warn(`songs.json: "${s.title}" has no SoundCloud or YouTube link the jukebox can read.`);
      return s.link && s.title;
    });
  } catch (e) {
    console.error(e);
  }
  if (!songs.length) say('No songs on the shelf. Add some to songs.json.');
  listSongs();
  el.prev.disabled = el.next.disabled = songs.length < 2;

  try {
    await Promise.all(['400', '700'].map((w) => document.fonts.load(`${w} 40px "DejaVu Sans Mono"`)));
    const { Scene } = await import('./scene.js');
    scene = new Scene(canvas, { calm });
    scene.setSongs(songs);
    new ResizeObserver(fit).observe(stage);
    fit();
  } catch (e) {
    console.error(e);
    stage.classList.add('flat');
    say('This browser cannot draw the turntable, but the songs still play.');
  }

  if (songs.length) {
    const linked = songs.findIndex((s) => `#${slug(s.title)}` === decodeURIComponent(location.hash));
    putOn(Math.max(0, linked), false);
    sent = linked;
    if (linked >= 0) {
      $('.touch').textContent = `: tap ${songs[linked].title} on the shelf`;
      el.songs.children[linked].scrollIntoView({ block: 'nearest' });
      el.songs.children[linked].classList.add('sent');
    }
    put(songs[current], false);
    warmUp(songs);
    setTimeout(() => crackle.ready(), 1500);
    setTimeout(() => scene?.circuit.warm().then(() => scene.lila.warm()).then(() => scene.crossing.warm()).then(() => scene.hills.warm()).then(() => scene.nights.warm()), 2600);
  }
  document.body.classList.add('lit');
  requestAnimationFrame(frame);
}

begin();

// for poking at it from the console
export { show, sound, crackle, sleeve, fit };
export const getScene = () => scene;
