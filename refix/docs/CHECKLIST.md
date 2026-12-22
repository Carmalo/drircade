# REFIX checklist

Ticked means it works and was tested. Last update: 2026-12-22.

## Phase 1: foundation
- [x] Build script, typecheck, tests
- [x] Renderer, fixed-step loop, quality presets, resolution scale, shadow switch
- [x] Starting workshop: bench, lamp, computer, parts cabinet, intake shelf
- [x] Walking, mouse look, capsule collision
- [x] First-person, bench and close-up cameras with eased moves
- [ ] Frame rate check on real hardware

## Phase 2: core repair
- [x] Pick up, carry, rotate, put down and drop items
- [x] Screws: pressure, slipping, stripping, over-tightening, snug zone, length matters
- [x] Magnetic mat, spare screw tin, extractor for stripped heads
- [x] Cover clips, connectors, brackets, port flex and assembly
- [x] Mistakes: stripped screw, snapped clip, cracked cover, bent pins, battery short, live flex, torn flex, screw through the board
- [x] Recovery from every mistake except a pierced main board (take a fresh unit)
- [x] Guided, standard and manual assistance, optional hints
- [ ] Hand models and hand animation
- [ ] Tool wear and quality levels
- [ ] Multimeter, soldering, heat gun, microscope
- [ ] Battery, camera and display removal

## Phase 3: first complete repair
- [x] Bench test: does it boot, does it charge, assembly check
- [x] Replacement port from the parts cabinet
- [ ] Alex: arrival, dialogue, questions, handover, payment
- [ ] Real diagnosis: port inspection, cable swap, voltage and current readings
- [ ] Hints that wait until the player has found the fault

## Also done
- [x] Saves: autosave, three slots, checksum, backup generation
- [x] Workshop clock: pause, normal, fast
- [x] Settings and separate volume channels, synthesised sound
- [x] Service sheet on the workshop computer

## Not started
- [ ] Phases 4 to 9: money, XP, reputation, suppliers, employees, construction, rivals, events

## Release (phase 10)
- [x] Owner's approval (2026-12-22)
- [x] Hub card `source/games/66_refix.js`, then `python3 source/build.py`
- [ ] Check auto ads don't cover the game
- [ ] Safari and Firefox pass
- [x] One commit, one push
