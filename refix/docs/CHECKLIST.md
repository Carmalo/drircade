# REFIX checklist

Ticked means it works and was tested. Last update: 2026-12-22.

## Foundation
- [x] Build script, typecheck, tests
- [x] Fixed-step loop, quality presets, ambient occlusion, bloom, soft shadows
- [x] Walking, mouse look, collision, first-person, bench and close-up cameras
- [x] Saves: autosave, three slots, checksum, backup, version 1 saves carry over
- [x] Settings, synthesised sound

## Repair
- [x] Screws, clips, plugs, brackets, glued batteries, sealed glass backs
- [x] Tools: hand, driver, spudger, tweezers, extractor, heat gun. Gloved hands
- [x] Mistakes and recovery, assistance levels, hints for every fault on every phone
- [x] Six phones from four invented brands, each with its own insides
- [x] Six faults, and two at once on later jobs
- [x] New parts land on a free spot, never on top of an old one
- [ ] Multimeter, soldering, microscope
- [ ] Camera and display removal
- [ ] Tool wear

## Town and daily life
- [x] Street with passers-by, day and night
- [x] Fifteen people with their own face, age, build, hair and clothes; they walk, look, blink, talk and show their mood
- [x] Grocery with shelves, basket and checkout
- [x] Home: bed ends the day, free tap water
- [x] Food and water meters, collapse when they run out or it gets too late
- [x] Fifteen townspeople with a home, a routine and a temper of their own. They remember what you did
- [x] Knock on ten doors or stop people in the street: ask for money or food, borrow, offer repairs, lie, say hello. They may be out, asleep, hiding or fed up with you
- [x] Rolling stool: push it, sit on it, roll between benches

## Business
- [x] Customers walk in, answer questions, haggle, come back to pay, tip and rate
- [x] Workshop computer with eight sections
- [x] Two suppliers. The cheap one sometimes sends duds
- [x] Deliveries, stock, nine pieces of equipment
- [x] Levels, XP, five skill trees, unlocks
- [x] Three reputations
- [x] Three shop sizes, the room really grows
- [x] Technicians with skill and wages, working at their own benches
- [x] Rent, wages, end-of-day accounts
- [x] Interest-free bank loan when broke, paid back from repairs

## Phones
- [x] Touch detected by itself: joystick, look, tap to use, bag and pause buttons
- [x] Whole repair by finger on all six models, sideways and upright
- [x] Layouts for every screen at 844x390, 667x375 and 390x780
- [x] Smaller textures, fewer passers-by, lower resolution
- [ ] Timed on a real phone (so far only an emulated one)

## Not started
- [ ] Rivals, contracts, robberies and other events
- [ ] Automation robots, free construction
- [ ] Tablets, laptops, consoles
- [ ] Story scenes

## Release
- [x] Hub card `source/games/66_refix.js`, then `python3 source/build.py`
- [ ] Check auto ads don't cover the game
- [ ] Safari and Firefox pass (people need Safari 16.4 or newer)
