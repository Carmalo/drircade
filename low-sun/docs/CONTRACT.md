# Low Sun: how the pieces talk

three.js 0.171, plain ES modules, bundled by esbuild to one IIFE. Every model, texture and sound is made in code. The only image files are the menu photos in `static/`, taken with the game.
Units: metres, seconds, radians. Y up. **Vehicles face +Z**, +X is the vehicle's LEFT side.

## Vehicles: `src/vehicles/build.js`
`buildVehicle(id, look, { lod = 0, wheelsOnly = false }) -> model`
- `look` = `{ color, finish:'gloss'|'matte'|'metallic', stripe:'none'|'twin'|'offset'|'side'|'hoop', stripeColor, rim:'five'|'mesh'|'dish'|'turbine'|'steel', rimColor, neon:bool, neonColor, number:0-99 (door number, -1 for none) }`
- model = `{ root:Group (origin on the ground, centre of the wheelbase), body:Group (child of root, the game tilts it), wheels:[{ pivot:Group (game sets rotation.y = steer, position.y), spin:Group (game sets rotation.x), front:bool, radius, x, z }], exhausts:[Vector3 in body space], heads:[Vector3], tails:[Vector3], dims:{len,wid,hei}, setBrake(bool), setLights(bool), setLook(look), dispose() }`
- each vehicle in its own file `src/vehicles/<id>.js`; shared shape tools in `src/vehicles/kit.js`.
- Materials: ordinary MeshPhysicalMaterial / MeshStandardMaterial. The engine patches every material afterwards by CHAINING onBeforeCompile, so custom onBeforeCompile is fine, but do not replace `#include <opaque_fragment>`, `<lights_fragment_begin>`, `<worldpos_vertex>` or `<project_vertex>`.
- Output is linear HDR. Lights that should bloom use emissiveIntensity 4-12 when on; anything with emissive luminance > 1 blooms, nothing else does.
- Glass: transparent, opacity ~0.35, dark tint, with a simple dark interior + seats + steering wheel visible inside.

## App object given to the UI: `createUI(app) -> ui`
app:
- `app.store` (see src/progress/store.js), `app.input` with `capture(cb)` / `capturePad(cb)` / `cancelCapture()` (cb gets a KeyboardEvent.code or pad button number), `app.input.pad` (bool: a gamepad is connected)
- `app.detected` 'computer'|'mobile'; `app.setMode(mode)`; `app.applySettings()` call after changing any setting
- `app.startRace(cfg)`; cfg = `{ mode:'race'|'timetrial'|'elimination'|'traffic'|'free'|'solo', map, vehicle, laps:1-5, diff:0-2, missionId? }`; `app.startMission(id, vehicleId)`
- `app.pause()`, `app.resume()`, `app.restart()`, `app.quit()` (back to menus), `app.exitToHub()`
- `app.backdrop(name, opts)`: 3D scene behind the menus. `'showroom'` = the petrol station, opts `{ vehicle, look, view, offsetX, offsetY }`. `view:'home'` is a fixed camera with the station wall on the left (the page gets its position in `--wall-right`, `--band-top`, `--band-foot`), `view:'garage'` lets you walk round the car (offsets, -1..1, move it out from under the panels). `'none'` = no 3D
- `app.photo`: `{ enter(), exit(), get(), set({ sunHeight:2-60, sunDir:0-360, focus:2-120, blur:0-1, fov:15-90, roll:-30-30, exposure:0.5-2 }), save() }`
- `app.route(mapId) -> { pts:[[x,z],...], cut:[[x,z],...], start:[x,z], km }`
- `app.fullscreen()`, `app.fps()`, `app.gfxLevel()` (level actually in use), `app.calibrateTilt()`, `app.requestTilt() -> Promise<bool>` (must be called straight from a tap), `app.sfx(name)` name = 'move'|'ok'|'back'|'buy'|'deny'|'unlock'

ui:
- `ui.show(screen, data)` screens: `mode` (first launch choice), `home`, `garage`, `maps`, `career`, `goals` (daily + achievements), `levels` (what each level gives, buy the next one), `settings`, `pause`, `results`, `photo`, `hud`
- `ui.nav('up'|'down'|'left'|'right'|'ok'|'back')`: called for keyboard arrows/Enter/Esc and gamepad while a menu is up. UI moves its own focus.
- `ui.hud(s)` every frame while racing: `{ mode, kmh, gear, rpm 0-1, place, field, lap, laps, time, best, delta|null, nitro 0-1, tank, nitroOn, drift (points in the current drift), mult, driftTotal, near, hits, score, draft 0-1, wrongWay, elimIn|null, timeLeft|null, goal|null (text), goalNow|null (text), cars:[{x,z,you,boss,out}], heading, x, z }`. Must be cheap: only touch DOM when a value changed.
- `ui.track(route)` before a race for the minimap; `ui.count(3|2|1|0|null)` countdown (0 = GO); `ui.toast(text, kind)` kind 'good'|'bad'|'info' short in-race call-outs; `ui.setMode(mode)` re-lays everything out; `ui.loading(text|null, 0-1)`; `ui.rotate(bool)` rotate-your-phone cover
- results data: `{ cfg, finished, place, field, time, bestLap, drift, near, hits, cleanLaps, score, newBest:bool, standings:[{ name, vehicle, number, paint, time|null, you, out }], missionOk:bool|null, award }` (award = return value of store.award)
