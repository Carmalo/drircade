# Low Sun

3D arcade racing for drircade, in Three.js. Six cars started as free models (see `CREDITS.md`); everything else is made in code.
Live at `/low-sun/` on drircade.netlify.app and driorbit.com/drircade.

## Run it on this computer

    cd low-sun
    npm install
    npm run build      # writes ../appfiles/low-sun
    npm run serve      # http://localhost:8080/low-sun/

`npm run dev` makes a readable build. `npm test` plays all 30 missions with keyboard-style and phone-style input.

## Open it on a phone

`npm run serve` also prints a `http://192.168...` address. Open it on a phone on the same Wi-Fi.
Tilt steering only works over https, so test that one on the live site.

## Where things are

- `src/vehicles/` one file per vehicle, `stats.js` for handling numbers
- `src/maps/` one file per map, `meta.js` for menu text
- `src/progress/` missions, upgrades, unlocks, dailies, save game
- `src/input/` keyboard, gamepad, touch, all feeding `input.js`
- `src/gfx/` one file per graphics effect, `pipeline.js` for the order, `quality.js` for Low to Ultra
- `src/game/` physics, AI, race rules, hazards, traffic, camera
- `src/ui/` menus and HUD, styled by `static/game.css`
- `src/world/station.js` the petrol station behind the menus, `signs.js` the painted signs
- `static/roads`, `static/cars` pictures taken with the game itself (`tools/photos.py`)
- `docs/CONTRACT.md` how the pieces talk to each other

## Add a car

1. Copy the closest file in `src/vehicles/` (say `hatch.js` to `coupe.js`) and change the profile numbers.
2. Register it in `src/vehicles/build.js` next to the others.
3. Add its entry to `src/vehicles/stats.js` (name, price, unlock level, handling) and its length, width, height to `DIMS` in `src/game/session.js`.
4. Give it an engine note in `ENGINE` in `src/audio/audio.js`.
5. `python3 tools/photos.py cars <id>` makes its picture for the garage.

### From a downloaded model

`tools/cars/unpack.mjs` reads the GLB files, `bake.py` cuts the wheels out and cleans the textures, `pack.mjs` writes
`static/models/<id>.bin`. Then add the id to `REAL` in `src/vehicles/real.js`. The scripts expect to run in a scratch
folder with `@gltf-transform/core`, `@gltf-transform/extensions`, `draco3dgltf`, `meshoptimizer` and `sharp` installed.

## Add a map

1. Copy a file in `src/maps/` and change `route`: a list of `[x, z, height]` points. The road runs through them in order and closes itself. Keep bends wider than about 30 m and separate stretches 50 m apart.
2. Set `cut` (the shortcut), `surface`, `light`, `terrain`, `hazards` and `dress` (the scenery).
3. Add it to `src/maps/index.js` and `src/maps/meta.js`, and to `UNLOCKS` in `src/progress/unlocks.js` if it should be locked at first.
4. Add a camera angle for it to `ROADS` in `tools/photos.js` and run `python3 tools/photos.py roads <id>` for the menu photo.
5. Run `npm test`: it checks the shortcut can be driven.
