# Ten Count Boxing

A 3D boxing game for phones, built with three.js. Open `index.html` from any static web server (`npm start`, then http://localhost:8080).

Eight invented fighters, quick fights and a career ladder. Stamina, head and body damage, blocking, head movement with counter-punches, knockdowns with a count you have to beat, corner work between rounds and three judges scoring on the ten-point must system.

## Layout

- `index.html`, `css/game.css`: screens and the fight HUD
- `js/main.js`: menus, HUD, frame loop
- `js/match.js`: rounds, hit resolution, knockdowns, judging
- `js/fighter.js`, `js/anim.js`, `js/body.js`: the boxer (state machine, key poses, IK and skinning)
- `js/ai.js`: the computer opponent
- `js/arena.js`: ring, crowd, lights, camera
- `js/audio.js`: synthesised sound
- `tools/bake-body.mjs`: rebuilds `assets/body.bin` from the source model

## Credits

- Fighter body: the mannequin from the [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) by Quaternius, CC0.
- [three.js](https://threejs.org), MIT (`vendor/three-LICENSE`).
- Fonts: Sofia Sans Condensed and Extra Condensed, and Permanent Marker, SIL Open Font License and Apache 2.0 respectively.
