# REFIX checklist

Ticked means it works and was tested. Last update: 2026-12-23.

## Foundation
- [x] Build script, typecheck, tests
- [x] Fixed-step loop, quality presets, ambient occlusion, bloom, soft shadows
- [x] Walking, mouse look, collision, first-person, bench and close-up cameras
- [x] Saves: autosave, three slots, checksum, backup, version 1 saves carry over
- [x] Settings, synthesised sound

## Repair
- [x] Screws, clips, plugs, brackets, glued batteries, sealed glass backs
- [x] Tools: hand, driver, spudger, tweezers, extractor, heat gun, brush. Gloved hands
- [x] Mistakes and recovery, assistance levels, hints for every fault on every phone
- [x] Six phones from four invented brands, each with its own insides
- [x] 21 faults, eleven in the hardware and ten in the software, and up to a few at once on later jobs
- [x] Flip the phone and change the screen; swap the camera and the vibration motor; brush out lint and corrosion
- [x] New parts land on a free spot, never on top of an old one
- [x] Multimeter for fuses and coils, soldering iron for cracked joints
- [ ] Microscope
- [ ] Tool wear

## Everything that isn't a phone
- [x] Fifteen devices, each with its own insides: games pad, handheld, console, laptop, computer, television, speaker, microwave, toaster, kettle, fan, hair dryer, blender, robot vacuum, espresso machine
- [x] Dead parts, loose plugs, dirt and cracked solder joints, and software trouble on the ones with a screen
- [x] The microwave's capacitor has to be discharged first, or it bites
- [x] Customers, prices, spares and service sheets for all of them. They arrive with your level
- [x] Every fault and every pair of faults repaired in tests. All fifteen repaired with emulated fingers, ten with the mouse
- [ ] Fridges, washing machines and other things too big for a bench

## Playing together
- [x] Open a shop and get a code, or send a link. Up to four people
- [x] Shared money, customers, jobs, stock, deliveries and days. A bench each
- [x] See each other walk, talk and take things apart
- [x] Everyone has to go to bed for the day to end
- [x] Lost connections come back and catch up. If a guest leaves, their job goes back on the list
- [x] Wrong code, full shop and closed shop each say so
- [x] Tested over the real service with four players, desktop and emulated phones
- [ ] Tested by real people on their own devices
- [ ] Free text or voice chat (quick phrases only)

## Software
- [x] Turn the phone on and use it: settings, storage, apps, antivirus, camera, self test, photos, messages
- [x] Device link on the workshop computer: back up, scan, clean, update, reinstall, restore, check a receipt, unlock
- [x] Jailbreak as a three-step timing game. Miss and the phone is stuck on the logo until it is reinstalled
- [x] Customers notice wiped photos, a jailbreak nobody asked for, and snooping
- [x] Some locked phones are stolen. Hand them in for a reward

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
- [x] Workshop computer with nine sections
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
- [ ] Tablets
- [ ] Story scenes

## Release
- [x] Hub card `source/games/66_refix.js`, then `python3 source/build.py`
- [ ] Check auto ads don't cover the game
- [ ] Safari and Firefox pass (people need Safari 16.4 or newer)
