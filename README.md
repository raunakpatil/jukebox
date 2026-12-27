# Jukebox

Pick a record. The needle drops, the vinyl melts, and a city wakes up in the groove.

**Live:** https://raunakpatil.com/jukebox/

Everything on screen is drawn from text, in WebGL. Until you pick a record it is an ordinary room in ordinary colours. Each record has its own scene: *Nightcall* grows a city with a car driving through it, *Let It Happen* turns the vinyl liquid, *Veridis Quo* melts it into chrome, *Rumble* fills it with a crowd, *All The Stars* has a panther walking on it, *F1* is a whole race, from the grid to the podium, *The Child in Us* brings figures from Indian mythology out of tiny lights, *My Heart Will Go On* sends a liner across a sea of stars, *See You Again* follows two cars through golden hills, and *The Nights* goes through every adventure there is and comes home to the campfire. The music streams from SoundCloud (YouTube links work too). The vinyl crackle on top is made in the browser.

- `docs/` is the whole website. It has no build step.
- `docs/songs.json` is the list of records. `bpm`, `kick` (seconds to the first kick), `drums` (when the beat comes in) and `rests` (when it drops out) `drops` (when the lasers fire), `choruses` and `hush` (the quiet part) keep the picture in time. Press `[` and `]` while a song plays to nudge the lights, then save the number as `shift`. If an upload runs on in silence, `end` is where the music stops.
- `npm start` previews it at http://localhost:4891.
- `npm run ready` goes before every commit that changes `docs/`. It gives each script a fingerprint in `index.html`, so visitors get the new version at once and never a mix of two, and writes one small page per song (`docs/the-nights/` and so on), so that a shared link shows that song. Its picture is `docs/share/the-nights.jpg`; `about` in `songs.json` is its description, also read out by screen readers.
- Keys: space plays and pauses, `n` and `p` change the record, the arrows move through the song and change the volume, `m` mutes, `f` is full screen.

Uses [three.js](https://threejs.org) (MIT) and the [DejaVu fonts](https://dejavu-fonts.github.io); their licences are in `docs/vendor` and `docs/fonts`.

The 3D models come from many people, nearly all under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Who made what, and what was changed, is in `docs/models/README.txt`, and each record shows its own credit on the page.
