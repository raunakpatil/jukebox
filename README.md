# Night Drive Jukebox

Pick a record. The needle drops, the vinyl melts, and a city wakes up in the groove.

**Live:** https://raunakpatil.com/jukebox/

Everything on screen is drawn from text, in WebGL. Until you pick a record it is an ordinary room in ordinary colours. Each record has its own scene: *Nightcall* grows a city with a car driving through it, *Let It Happen* turns the vinyl liquid, *Veridis Quo* melts it into chrome, *Rumble* fills it with a crowd, *All The Stars* has a panther walking on it, *F1* is a whole race, from the grid to the podium. The music streams from SoundCloud (YouTube links work too). The vinyl crackle on top is made in the browser.

- `docs/` is the whole website. It has no build step.
- `docs/songs.json` is the list of records. `bpm`, `kick` (seconds to the first kick), `drums` (when the beat comes in) and `rests` (when it drops out) `drops` (when the lasers fire), `choruses` and `hush` (the quiet part) keep the picture in time. Press `[` and `]` while a song plays to nudge the lights, then save the number as `shift`. If an upload runs on in silence, `end` is where the music stops.
- `npm start` previews it at http://localhost:4891.

Uses [three.js](https://threejs.org) (MIT) and the [DejaVu fonts](https://dejavu-fonts.github.io); their licences are in `docs/vendor` and `docs/fonts`.

The cars in *F1* are based on [2026 Formula 1 Car](https://sketchfab.com/3d-models/2026-formula-1-car-900b2d93db1b4fd7bfce436067e25287) by Abu Saif, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), simplified and repainted. The teams and drivers are made up.

The panther in *All The Stars* is based on [black panther](https://sketchfab.com/3d-models/black-panther-7fca11c89cca4362a525c891a8345112) by kenchoo, itself based on a model by NMC BC, both under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Details and changes are in `docs/models/README.txt`.
