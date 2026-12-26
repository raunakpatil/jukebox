# Night Drive Jukebox

Pick a record. The needle drops, the vinyl melts, and a city wakes up in the groove.

**Live:** https://raunakpatil.com/jukebox/

Everything on screen is drawn from text, in WebGL. The music streams from SoundCloud.

- `docs/` is the whole website. It has no build step.
- `docs/songs.json` is the list of records. `bpm`, `kick` (seconds to the first kick) and `drums` (when the beat comes in) keep the lights in time.
- `npm start` previews it at http://localhost:4891.

Uses [three.js](https://threejs.org) (MIT) and the [DejaVu fonts](https://dejavu-fonts.github.io); their licences are in `docs/vendor` and `docs/fonts`.
