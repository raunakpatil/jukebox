// The record sleeve, typed out in the same letters as the room.
const LOOSE = 'abcdefghijkmnopqrstuvwxyz0123456789{}[]()<>?=+*/%$#@&|;:!~^';
const CELL_W = 5;
const CELL_H = 8.6;
// what colour the wall and the shadows are
const SHADE = { star_panther: ['#0a1f1a', '#081814'], grand_prix: ['#16181d', '#0d0f12'], yugas: ['#1a0c2e', '#110720'], night_crossing: ['#0a1c30', '#061322'], long_drive: ['#2c190b', '#1b0f07'], the_nights: ['#24121b', '#160a10'] };

const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, w), height: Math.max(1, h) });

export class Sleeve {
  constructor(canvas, { calm = false } = {}) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.calm = calm;
    this.last = 0;
    new ResizeObserver(() => this.typeset()).observe(canvas);
  }

  async show(song) {
    this.song = song;
    this.canvas.setAttribute('aria-label', `Cover art for ${song.title}`);
    // fade the old one out before the new one goes in
    this.canvas.classList.add('turning');
    const turned = this.art && new Promise((done) => setTimeout(done, 420));
    let art;
    try {
      if (!song.cover) throw new Error('no cover given');
      const img = new Image();
      img.crossOrigin = 'anonymous'; // the letters are chosen by reading the picture
      img.src = song.cover;
      await img.decode();
      art = img;
    } catch {
      art = this.blankSleeve(song);
    }
    await turned;
    if (this.song !== song) return; // somebody changed their mind
    this.art = art;
    this.typeset();
    this.canvas.classList.remove('turning');
  }

  // Nothing is playing, so there is nothing to show.
  putAway() {
    this.song = this.art = null;
    this.ready = false;
    this.canvas.classList.add('turning');
  }

  // No cover? Print a plain one: the pinwheel, and the name.
  blankSleeve(song) {
    const c = sheet(600, 600);
    const g = c.getContext('2d');
    g.fillStyle = '#170d33';
    g.fillRect(0, 0, 600, 600);
    g.translate(300, 250);
    for (let i = 0; i < 3; i++) {
      g.rotate((Math.PI * 2) / 3);
      g.fillStyle = '#ec3d9a';
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(0, -110, 70, -170, 165, -125);
      g.bezierCurveTo(110, -115, 80, -60, 85, 0);
      g.bezierCurveTo(60, 25, 25, 22, 0, 0);
      g.fill();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.textAlign = 'center';
    g.fillStyle = '#fff';
    g.font = '700 54px "DejaVu Sans Mono", monospace';
    g.fillText(song.title, 300, 500, 540);
    g.fillStyle = '#b9a2ee';
    g.font = '400 30px "DejaVu Sans Mono", monospace';
    g.fillText(song.artist ?? '', 300, 548, 540);
    return c;
  }

  typeset() {
    const cssW = this.canvas.clientWidth;
    const cssH = this.canvas.clientHeight;
    this.ready = false;
    if (!this.art || !cssW || !cssH) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const W = (this.canvas.width = Math.round(cssW * dpr));
    const H = (this.canvas.height = Math.round(cssH * dpr));
    const cols = (this.cols = Math.ceil(cssW / CELL_W));
    const rows = (this.rows = Math.ceil(cssH / CELL_H));
    this.cw = W / cols;
    this.ch = H / rows;

    // the picture, whole, standing against the wall
    const side = Math.min(W, H);
    const x = Math.round((W - side) / 2);
    const y = Math.round((H - side) / 2);
    this.picture = sheet(W, H);
    const p = this.picture.getContext('2d');
    const [wall, dark] = SHADE[this.song.scene] ?? ['#1b1138', '#160e30'];
    p.fillStyle = wall;
    p.fillRect(0, 0, W, H);
    p.drawImage(this.art, x, y, side, side);
    // the room gets into the shadows
    p.globalCompositeOperation = 'lighten';
    p.fillStyle = dark;
    p.fillRect(0, 0, W, H);

    // how bright each letter should be
    const small = sheet(cols, rows);
    const s = small.getContext('2d', { willReadFrequently: true });
    s.imageSmoothingQuality = 'high';
    s.drawImage(this.picture, 0, 0, cols, rows);
    const px = s.getImageData(0, 0, cols, rows).data;
    this.light = Float32Array.from({ length: cols * rows }, (_, i) => Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) / 255);

    // the letters: mostly noise, with the song's own words in it
    const words = `${this.song.title} ${this.song.artist ?? ''}`.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2);
    words.push(...({ let_it_happen: ['around', 'loop', 'current', 'drift', 'flow'], liquid_chrome: ['chrome', 'liquid', 'mirror', 'melt', 'disco'], warehouse: ['bass', 'sub', 'system', 'loud', 'strobe'], star_panther: ['stars', 'night', 'gold', 'prowl', 'orbit'], grand_prix: ['pole', 'apex', 'grid', 'pit', 'podium'], yugas: ['lotus', 'karma', 'lila', 'river', 'child'], night_crossing: ['ocean', 'night', 'letter', 'star', 'heart'], long_drive: ['road', 'home', 'friend', 'miles', 'again'], the_nights: ['live', 'wild', 'jump', 'sky', 'story'] }[this.song.scene] ?? ['night', 'drive', 'neon', 'signal', 'home']));
    this.chars = Array.from({ length: cols * rows }, () => LOOSE[(Math.random() * LOOSE.length) | 0]);
    this.word = new Uint8Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = (Math.random() * 14) | 0; c < cols; c += 9 + ((Math.random() * 16) | 0)) {
        const w = words[(Math.random() ** 1.5 * words.length) | 0];
        if (c + w.length > cols) break;
        for (let i = 0; i < w.length; i++) {
          this.chars[r * cols + c + i] = w[i];
          this.word[r * cols + c + i] = 1;
        }
        c += w.length;
      }
    }
    this.mask = sheet(W, H);
    this.m = this.mask.getContext('2d');
    this.m.font = `700 ${this.ch * 0.98}px "DejaVu Sans Mono", monospace`;
    this.m.textAlign = 'center';
    this.m.textBaseline = 'middle';
    this.squeeze = Math.min(1, (this.cw * 0.98) / this.m.measureText('m').width);
    for (let i = 0; i < this.chars.length; i++) this.type(i);
    this.page = sheet(W, H);
    this.ink = sheet(W, H);
    this.haze = sheet(Math.round(W / 14), Math.round(H / 14));
    this.press();
    this.ready = true;
    this.paint(0);
  }

  type(i) {
    const { m, cw, ch, cols } = this;
    const x = (i % cols) * cw;
    const y = ((i / cols) | 0) * ch;
    m.clearRect(x, y, cw, ch);
    m.globalAlpha = Math.min(1, (this.word[i] ? 0.62 : 0.3) + 0.8 * this.light[i]);
    m.setTransform(this.squeeze, 0, 0, 1, x + cw / 2, y + ch * 0.54);
    m.fillStyle = '#fff';
    m.fillText(this.chars[i], 0, 0);
    m.setTransform(1, 0, 0, 1, 0, 0);
  }

  // Dim picture underneath, the same picture bright through the letters.
  press() {
    const { page, ink, picture, mask } = this;
    const k = ink.getContext('2d');
    k.globalCompositeOperation = 'copy';
    k.drawImage(picture, 0, 0);
    k.globalCompositeOperation = 'lighter';
    k.globalAlpha = 0.75;
    k.drawImage(picture, 0, 0);
    k.globalAlpha = 1;
    k.globalCompositeOperation = 'destination-in';
    k.drawImage(mask, 0, 0);
    const g = page.getContext('2d');
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.fillStyle = '#05030c';
    g.fillRect(0, 0, page.width, page.height);
    g.globalAlpha = 0.6;
    g.drawImage(picture, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'lighter';
    g.drawImage(ink, 0, 0);
    const h = this.haze.getContext('2d');
    h.globalCompositeOperation = 'copy';
    h.imageSmoothingQuality = 'high';
    h.drawImage(page, 0, 0, this.haze.width, this.haze.height);
  }

  paint(beat) {
    const { g, page, haze, canvas } = this;
    g.globalCompositeOperation = 'copy';
    g.globalAlpha = 1;
    g.drawImage(page, 0, 0);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.16 + 0.3 * beat;
    g.imageSmoothingQuality = 'high';
    g.drawImage(haze, 0, 0, canvas.width, canvas.height);
  }

  // A few letters change their minds; bright parts glow on the beat.
  frame(now, beat, playing) {
    if (!this.ready || this.calm || now - this.last < (playing ? 50 : 160)) return;
    this.last = now;
    this.turn = (this.turn ?? 0) + 1;
    if (!playing || this.turn % 4 === 0) {
      for (let n = (this.chars.length * 0.012) | 0; n > 0; n--) {
        const i = (Math.random() * this.chars.length) | 0;
        if (this.word[i]) continue;
        this.chars[i] = LOOSE[(Math.random() * LOOSE.length) | 0];
        this.type(i);
      }
      this.press();
    }
    this.paint(beat);
  }
}
