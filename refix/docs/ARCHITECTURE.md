# REFIX architecture

TypeScript, Three.js 0.171, esbuild. No framework, no backend, no audio or image files: textures, sounds and models are all made in code.

```
npm run build       bundle into ../appfiles/refix/ (minified)
npm run dev         same, readable with source map
npm run typecheck
npm test            repair rules, saves, collision (Node 22.18 or newer)
```

To play locally: `python3 -m http.server` in `appfiles/`, then open `http://localhost:8000/refix/`. Add `?debug` to get a `refix` object in the console.

## Layout

| Path | What it does |
|---|---|
| `src/main.ts` | Wires everything together: phases, input meaning, save and load, bench test |
| `src/engine/` | Loop, renderer, input, collision, clock, settings, synthesised audio, saves |
| `src/world/` | Workshop, materials, textures, items you can carry |
| `src/player/` | Movement and the three-view camera rig |
| `src/repair/layout.ts` | ORION X1 dimensions, screw holes, clips, connectors. The single source for all of them |
| `src/repair/model.ts` | Phone state and rules. No rendering |
| `src/repair/fastener.ts` | Screw physics: pressure, torque, wear, thread length |
| `src/repair/phoneView.ts` | Meshes, kept in line with the state by `sync()` |
| `src/repair/workbench.ts` | Turns cursor and tool actions into rule calls |
| `src/ui/ui.ts` | HUD and menus |
| `static/` | Page and stylesheet, copied as they are |

## Decisions

- **Rules are separate from rendering.** `model.ts` and `fastener.ts` never import Three.js, so a whole repair can be tested in Node. New devices should add data and meshes, not new rule code in the view.
- **Units.** The world is in metres. Phone and bench space are in millimetres under a 0.001 scale group, with the origin at the phone's spot on the mat.
- **Fixed step.** Simulation runs at 60 Hz. The player is interpolated when drawing.
- **Collision** is an upright capsule against axis-aligned boxes. Dropped items fall onto the box below them. No physics engine.
- **Static geometry is merged** into one mesh per material. Shadow maps redraw only when something moved, but every frame at the bench, because the tool does.
- **Picking** works in screen space with a minimum radius, so 2 mm screws are clickable from the normal bench view.

## Saves

Database `refix`, one key-value store. Saving writes a new generation, reads it back, checks a CRC-32, and only then moves the slot pointer. The previous generation is kept, and loading falls back to it. localStorage is used if IndexedDB is refused. The slots are an autosave plus three manual ones.

When the save shape changes: bump `SCHEMA` in `save.ts` and add a function to `migrations`.

## Risks

- **`model.ts` is written for one phone.** Part kinds, connector names and hints are specific to the X1. A second device needs this turned into a per-device definition. Do it at the start of that work.
- **Frame rate has not been measured on real hardware.** Tests ran in a software renderer. Check the High preset on the Mac.
- **Draw calls rise at the bench** (about 250 including shadows) because loose parts are separate meshes. Merge per part if it becomes a problem.
- **Auto ads.** The page carries the arcade's AdSense tag. Check that no auto ad covers the canvas before release.
- **Pointer lock** can be refused for about a second after Esc. The game then shows "Click to look around", and dragging also works.
