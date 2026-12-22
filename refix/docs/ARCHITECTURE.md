# REFIX architecture

TypeScript, Three.js 0.171, esbuild. No framework, no backend, no audio or image files: textures, sounds and models are all made in code.

```
npm run build       bundle into ../appfiles/refix/ (minified)
npm run dev         same, readable with source map
npm run typecheck
npm test            repair rules, economy, saves, collision (Node 22.18 or newer)
```

To play locally: `python3 -m http.server` in `appfiles/`, then open `http://localhost:8000/refix/`. Add `?debug` to get a `refix` object in the console.

## Layout

| Path | What it does |
|---|---|
| `src/main.ts` | Wires everything together: phases, input meaning, travel between places, customers, staff, save and load, bench test |
| `src/engine/` | Loop, renderer, input, collision, clock, settings, synthesised audio, saves |
| `src/world/` | The four places, materials, textures, shared lights, people, the stool, items you can carry |
| `src/sim/life.ts` | The business: food and water, money, jobs, prices, suppliers, stock, equipment, XP, reputation, staff, end of day. No rendering |
| `src/sim/skills.ts`, `people.ts` | Skill trees; looks and temperaments of the townspeople |
| `src/sim/neighbours.ts` | Who lives where, when they are in, and how they answer when you ask for help. No rendering |
| `src/sim/migrate.ts` | Turns a version 1 save into a version 2 one |
| `src/player/` | Movement and the three-view camera rig |
| `src/repair/layout.ts` | The six phones as data: `device(spec)` works out every hole, clip, plug and part from a short spec |
| `src/repair/model.ts` | Phone state and rules. No rendering |
| `src/repair/soft.ts` | What is on the phone: storage, apps, viruses, lock, and what each computer tool does to it. No rendering |
| `src/repair/fastener.ts` | Screw physics: pressure, torque, wear, thread length |
| `src/repair/phoneView.ts` | Meshes, kept in line with the state by `sync()` |
| `src/repair/workbench.ts` | Turns cursor and tool actions into rule calls |
| `src/repair/hands.ts` | Gloved hands holding each tool |
| `src/ui/ui.ts` | HUD, menus, customer talk, receipts, bag, checkout |
| `src/ui/os.ts` | The workshop computer: jobs, parts, equipment, premises, team, skills, accounts, service sheets |
| `src/ui/handset.ts` | The phone in your hand, switched on |
| `src/ui/link.ts` | Phone link, the computer app that talks to the phone, and the jailbreak |
| `static/` | Page and stylesheet, copied as they are |

## Decisions

- **Rules are separate from rendering.** `model.ts` and `fastener.ts` never import Three.js, so a whole repair can be tested in Node. `life.ts` is the same for the business, so ten days of trading run in milliseconds. A new phone is one entry in `DEVICES`.
- **Units.** The world is in metres. Phone and bench space are in millimetres under a 0.001 scale group, with the origin at the phone's spot on the mat.
- **Software faults** live in `PhoneState.soft`. `todo()` lists what is wrong and how to fix it, and hints, the bench test and Phone link all read that list. `grudges()` lists what the customer will hold against you. A new software fault goes in `soft.ts` plus a complaint and a price in `life.ts`.
- **Flipping** turns the inner shell of the phone. Rules and picking stay in the same bench space; only the front edges and the screen are reachable while it is flipped.
- **Neighbours.** Being in or out is worked out from name, day and hour, so knocking twice gives the same answer. What people hold against you lives in `life.town`. `goodwill()` is the one place that weighs it all up.
- **Touch.** `engine/touch.ts` turns fingers into the same calls the mouse makes. `setTouch()` in `main.ts` switches HUD, camera and render caps, and it follows whichever input was used last. Sliding off a held screw works like a joystick, so nobody runs out of screen. A double tap only zooms when the first tap changed nothing (`Workbench.still`).
- **Fixed step.** Simulation runs at 60 Hz. The player is interpolated when drawing.
- **Collision** is an upright capsule against axis-aligned boxes. Dropped items fall onto the box below them. No physics engine.
- **Static geometry is merged** into one mesh per material. Shadow maps redraw only when something moved, but every frame at the bench, because the tool does.
- **Four places, one scene.** Workshop, street, grocery and home are separate groups, and only one is visible. `travel()` fades, swaps the group and its colliders, and re-aims the same six lights, so no shader is recompiled on the way through a door.
- **People** are real human meshes. `tools/people.py` builds them offline from MakeHuman's CC0 bodies, skins, hair and clothes: one shape per townsperson, fitted clothes, a 28-bone skeleton and ten face shapes, packed into `appfiles/refix/people/`. Skin that clothes always cover is left out of the files.
- `human.ts` unpacks them, dresses any body in any outfit and makes the skin, eye, hair and cloth materials. Pictures load when someone first appears and are dropped again when unused. `person.ts` moves them: the foot on the ground is held still with a two-bone leg solver, and the eyes, head, blinks, speech and mood are separate layers.
- **A saved look finds its body** by skin and hair colour (`whoIs`), so saves from before the new people still work. Don't change those two colours in `sim/people.ts`.
- **Tool hands** are meshed from distance fields (surface nets, `surface.ts`).
- **The workshop is rebuilt** by `buildWorkshop(…, tier)` when it is upgraded. `ROOM` and `STATIONS` move with it.
- **One render pass, then small ones** (`post.ts`). The scene is drawn and anti-aliased once. Contact shadows are computed at half size from its depth, glow at a quarter, and one pass combines them. EffectComposer was dropped: it resolved the full multisampled image after every step and cost about 70 ms a frame on an A18 Pro.
- **Easing** (`pacer.ts`). On Low and Medium the resolution drops by itself when frames take longer than 20 ms, and goes back if that doesn't help.
- **Time.** One real second is 0.4 game minutes. The day only changes when the player sleeps or collapses.
- **Picking** works in screen space with a minimum radius, so 2 mm screws are clickable from the normal bench view.

## Saves

Database `refix`, one key-value store. Saving writes a new generation, reads it back, checks a CRC-32, and only then moves the slot pointer. The previous generation is kept, and loading falls back to it. localStorage is used if IndexedDB is refused. The slots are an autosave plus three manual ones.

When the save shape changes: bump `SCHEMA` in `save.ts` and add a function to `migrations`.

## Risks

- **Shelf hitboxes.** Anything on a low shelf needs a hitbox as tall as the gap above it, because the player looks down over the front edge.
- **Balance is tuned by a simulated player**, not by people. Prices, XP and customer numbers live in `life.ts`.
- **Post effects** (ambient occlusion, bloom, grain) are off on Low. Drop to Low first if a machine struggles.
- **Auto ads.** The page carries the arcade's AdSense tag. Check that no auto ad covers the canvas.
- **Pointer lock** can be refused for about a second after Esc. The game then shows "Click to look around", and dragging also works.
