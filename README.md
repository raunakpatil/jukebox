# Night Drive Jukebox

Pick a record. The needle drops, the vinyl melts, and a city wakes up in the groove.

**Live:** https://raunakpatil.com/jukebox/

Everything on screen is drawn from text, in WebGL. Each record has its own scene: *Nightcall* grows a city with a car driving through it, *Let It Happen* turns the vinyl liquid, *Veridis Quo* melts it into chrome, *Rumble* fills it with a crowd. The music streams from SoundCloud (YouTube links work too).

- `docs/` is the whole website. It has no build step.
- `docs/songs.json` is the list of records. `bpm`, `kick` (seconds to the first kick), `drums` (when the beat comes in) and `rests` (when it drops out) and `drops` (when the lasers fire) keep the picture in time. Press `[` and `]` while a song plays to nudge the lights, then save the number as `shift`. If an upload runs on in silence, `end` is where the music stops.
- `npm start` previews it at http://localhost:4891.

Uses [three.js](https://threejs.org) (MIT) and the [DejaVu fonts](https://dejavu-fonts.github.io); their licences are in `docs/vendor` and `docs/fonts`.
