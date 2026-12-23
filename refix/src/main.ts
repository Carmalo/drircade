import * as THREE from 'three';
import { Audio } from './engine/audio.ts';
import { Clock, type Pace } from './engine/clock.ts';
import { boxAt } from './engine/collision.ts';
import { Input } from './engine/input.ts';
import { Loop } from './engine/loop.ts';
import { Renderer } from './engine/renderer.ts';
import { openStore, type SaveStore } from './engine/save.ts';
import { isPhone, loadSettings, storeSettings } from './engine/settings.ts';
import { CameraRig } from './player/cameraRig.ts';
import { Player } from './player/player.ts';
import * as M from './repair/model.ts';
import { canCarry, full, isGadget, isGadgetState, newState, nextHint, noun, partName, repaired, settled, suspects, assemblyIssues, type AnyState } from './repair/catalog.ts';
import * as G from './repair/gadget.ts';
import { GADGETS } from './repair/gadgets.ts';
import { GadgetBench, GADGET_TOOLS } from './repair/gadgetBench.ts';
import { GadgetView } from './repair/gadgetView.ts';
import { PhoneView } from './repair/phoneView.ts';
import { ToolRack, TOOLS, type ToolId } from './repair/tools.ts';
import { Workbench } from './repair/workbench.ts';
import * as L from './sim/life.ts';
import { PEOPLE, traitOf } from './sim/people.ts';
import * as N from './sim/neighbours.ts';
import { SKILLS } from './sim/skills.ts';
import { cleanCode, Coop, newCode, type Mate, type Msg } from './net/coop.ts';
import { dial, type Line } from './net/wire.ts';
import { Handset } from './ui/handset.ts';
import { Desktop } from './ui/os.ts';
import { PHRASES, Together } from './ui/together.ts';
import { UI } from './ui/ui.ts';
import { Friend, shirtCss, type Load } from './world/friend.ts';
import { Chair } from './world/chair.ts';
import { buildHome, buildMarket } from './world/interiors.ts';
import { Items, onShelf, startItems, type Fixture, type Focus, type Item } from './world/items.ts';
import { Lights } from './world/lights.ts';
import { makeEnvironment, makeMaterials, makeTownMaterials } from './world/materials.ts';
import { Touch } from './engine/touch.ts';
import { loadPeople, travelLight, warm } from './world/human.ts';
import { Person, Walker } from './world/person.ts';
import type { Place, PlaceId } from './world/place.ts';
import { buildStreet, DOORS, type FrontDoor } from './world/street.ts';
import { beside, buildFolding, buildWorkshop, onBench, ROOM, SEAT, seats, STATIONS } from './world/workshop.ts';

interface SaveData {
  /** Whatever is on the bench, phone or not. */
  phone: AnyState; items: Item[]; player: { x: number; z: number; yaw: number; pitch: number };
  clock: { day: number; minutes: number }; lamp: boolean; tube: boolean; started: number; passed?: boolean; tested?: boolean;
  life: L.Life; zone: PlaceId; chair: { x: number; z: number; yaw: number } | null;
}

async function start() {
  await Promise.race([Promise.all(['500 20px "Geist Mono"', '600 20px Geist'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  const host = document.getElementById('stage')!, cfg = loadSettings();
  const scene = new THREE.Scene(), rig = new CameraRig(), renderer = new Renderer(host, scene, rig.cam), mats = makeMaterials(), town = makeTownMaterials();
  scene.background = new THREE.Color(0x0b0d0e);
  const indoorEnv = makeEnvironment(renderer.gl), outdoorEnv = makeEnvironment(renderer.gl, true);

  const audio = new Audio(cfg), clock = new Clock(), player = new Player(), input = new Input(renderer.gl.domElement), lights = new Lights();
  let shop = buildWorkshop(mats, lights);
  const items0 = { phone: new PhoneView(mats), other: new GadgetView() }, items = new Items(items0.phone.phone, items0.other.body, mats, shop.colliders), chair = new Chair(mats);
  renderer.castFrom(lights.lamp, lights.key, lights.sun);
  scene.add(lights.group);

  let phase: 'title' | 'play' | 'paused' = 'title';
  let life = L.newLife(), here: Place;
  let lampOn = true, tubeOn = true, started = 480, dirty = false, passed = false, tested = false, sinceSave = 0, focus: Focus = null, looking = false, wantLock = false, lateTold = false, warned = 0;
  let test: { t: number; r: M.Reading | null } | null = null;
  let store: SaveStore;

  const benchEvents = {
    say: (t: string, bad?: boolean) => ui.say(t, bad),
    mistake: (m: M.Mistake) => { dirty = true; if (ui.touch) navigator.vibrate?.(60); if (m === 'shock') { life.food = Math.max(5, life.food - 12); life.water = Math.max(5, life.water - 12); } },
    changed: () => { dirty = true; renderer.dirtyShadows(); },
  };
  const rack = new ToolRack(mats), phones = new Workbench(items0.phone, rack, rig.cam, audio, cfg, benchEvents), others = new GadgetBench(items0.other, rack, rig.cam, audio, cfg, benchEvents);
  /** Whichever of the two fits what is on the mat. */
  let bench: Workbench | GadgetBench = phones;
  const both = [phones, others];
  phones.space.scale.setScalar(0.001);
  const people = new THREE.Group();
  shop.group.add(items.root, phones.space, others.space, chair.group, people);

  const ui = new UI(document.getElementById('ui')!, cfg, {
    tool: id => setTool(id), pace: setPace, test: runTest, stand: () => goto('walk'), close: closeUp, chat: () => { if (phase === 'play' && coop.live && !bench.busy) { open(); together.talk(); } }, together: () => { together.show(); },
    flip: () => { if (phase === 'play' && rig.view !== 'walk' && !test) { bench.flip(); if (rig.view === 'close') closeUp(); } }, phone: usePhone,
    use: () => { if (phase === 'play' && rig.view === 'walk') interact(); }, take: () => { if (phase === 'play') pickPhone(); }, drop: () => { if (phase === 'play') putDown(true); },
    bag: openBag, pause: () => pause(), spin: d => rig.view === 'walk' ? (items.held && (items.held.yaw += d * Math.PI / 8)) : bench.rotate(d),
    resume, newGame: () => { bigScreen(); fresh(); begin(); void save('auto'); },
    load: slot => { bigScreen(); void load(slot); }, save: slot => save(slot, true), quit,
    eat: id => { if (!L.eat(life, id)) return; L.FOODS[id].drinkable ? audio.gulp() : audio.crunch(); dirty = true; },
    settings: s => { storeSettings(s); renderer.apply(s); audio.apply(s); for (const b of both) { b.applySettings(s); b.showHands = s.hands; } rig.fov = s.fov; },
    info: slot => store.info(slot), click: () => { audio.unlock(); audio.click(); }, overlayClosed: () => { handset.close(); ui.hide(); resume(); },
  });
  /** Work done on the phone or the computer takes time, and may undo or finish a repair. */
  const softDone = (minutes: number) => { spend(minutes); if (!works()) passed = false; bench.refresh(); renderer.dirtyShadows(); dirty = true; };
  const handset = new Handset(ui, {
    state: () => bench.state as M.PhoneState, who: () => life.job?.who ?? 'Someone', time: () => clock.text, changed: softDone,
    tone: () => audio.chime(true), buzz: () => { audio.buzz(); if (ui.touch) navigator.vibrate?.([120, 80, 120]); }, shutter: () => audio.tick(),
  });
  function usePhone() {
    if (phase !== 'play' || bench.busy || test || !life.job || (rig.view === 'walk' && items.held?.kind !== 'phone')) return;
    if (isGadgetState(bench.state)) { ui.say(bench.state.soft && GADGETS[bench.state.model].soft.length ? 'Its screen is no help here. Use Device link on the computer.' : `A ${thing()} has nothing to tap on.`); return; }
    open(); audio.click(); handset.open();
  }
  const desktop = new Desktop(ui, () => life, {
    link: {
      device: () => life.job && !away() ? bench.state : null, changed: softDone, tick: () => audio.tick(), good: () => audio.chime(true), bad: () => audio.chime(false),
      handIn: () => { const who = life.job?.who; if (!L.handIn(life, clock.day)) return; clearBench(); audio.till(); dirty = true; ui.hide(); resume(); gain(30, () => {}); ui.say(`The phone goes back to its real owner. ${who} won't be coming back for it.`); next(); void save('auto'); },
    },
    now: () => ({ day: clock.day, minutes: clock.minutes, text: clock.text }),
    untouched: () => onShelf(items.phoneItem) && !tested && !bench.state.mistakes.length && bench.state.screws.every(c => c.at.k === 'slot') && !bench.state.clips.includes('open'),
    start: id => coop.claim(`job:${id}`, ok => {
      if (!ok) { ui.say('Somebody else just took that one.', true); return; }
      const back = life.job; life.job = null; L.nextJob(life, id); if (back) { back.by = undefined; life.queue.unshift(back); coop.release(`job:${back.id}`); }
      const j = life.job as L.Job | null; if (!j) return; clearBench(); layOutPhone(); whereItIs(`${j.who}'s ${full(j.model)}`);
    }),
    borrow: () => borrow(),
    writeOff: () => { L.writeOff(life, clock.day); clearBench(); next(); dirty = true; },
    order: (w, sup) => { const e = L.orderParts(life, clock.day, clock.minutes, w, sup); if (!e) { audio.till(); dirty = true; } return e; },
    buy: id => { const e = L.buyGear(life, clock.day, clock.minutes, id); if (!e) { audio.till(); dirty = true; } return e; },
    upgrade: () => { if (!L.upgrade(life, clock.day)) return; ui.fade(() => { rebuild(); ui.hide(); resume(); gain(60, () => {}); ui.say(`Welcome to the ${L.TIERS[life.tier].name.toLowerCase()}.`); void save('auto'); }); },
    hire: id => { const e = L.hire(life, id); if (!e) { gain(20); syncStaff(true); dirty = true; } return e; },
    dismiss: id => { L.dismiss(life, id); syncStaff(true); dirty = true; },
    learn: id => { life.points--; life.skills[id]++; applyGear(); audio.chime(true); dirty = true; ui.say(`${SKILLS[id].name} learned.`); },
  });

  // --- places ---

  const street = buildStreet(mats, town, lights);
  const market = buildMarket(mats, town, lights, {
    take: id => { life.basket[id] = (life.basket[id] ?? 0) + 1; audio.lay(); dirty = true; },
    basket: id => life.basket[id] ?? 0,
    tillLabel: () => L.count(life.basket) ? `Pay ${L.euro(L.basketTotal(life))}` : 'Self checkout. Your basket is empty',
    till: () => { open(); ui.till(life, 0, () => { const e = L.checkout(life, clock.day); if (!e) { audio.till(); ui.say('Paid. It\'s all in your bag, press Tab.'); dirty = true; } return e; }, (id, n) => { life.basket[id] = Math.max(0, (life.basket[id] ?? 0) + n); if (!life.basket[id]) delete life.basket[id]; }, borrow); },
    leave: () => { if (L.count(life.basket)) { ui.say('Pay for your basket first, or empty it at the checkout.'); return; } travel('street', 'market'); },
  });
  const home = buildHome(mats, town, lights, {
    sleepLabel: () => clock.minutes < L.BED ? 'Your bed. Too early to sleep, come back after 19:00' : 'Go to sleep and end the day',
    sleep: () => { if (clock.minutes < L.BED) ui.say('Not tired yet. Come back after 19:00.'); else if (coop.live) goToBed(true); else nightfall(null); },
    tap: () => { if (life.water > 97) { ui.say('Not thirsty.'); return; } life.water = Math.min(100, life.water + 25); life.empty = 0; audio.gulp(); dirty = true; },
    bag: () => { open(); ui.bag(life); },
    leave: () => travel('street', 'home'),
  });
  const shopPlace: Place = { id: 'shop', group: shop.group, colliders: shop.colliders, fixtures: [], light: m => { shop.light(m); lights.lamp.intensity *= dim; } };
  /** The lamp hangs low. Tall things would glow white under it. */
  let dim = 1;
  let builtTier = 0;
  /** Swap the workshop for the size the business has grown to. */
  function rebuild() {
    if (builtTier === life.tier) return;
    builtTier = life.tier;
    const old = shop, seen = old.group.visible;
    shop = buildWorkshop(mats, lights, life.tier);
    shop.group.add(items.root, phones.space, others.space, chair.group, people); old.group.removeFromParent();
    old.group.traverse(o => { (o as THREE.Mesh).geometry?.dispose(); });
    // Everything that checks collisions holds this one array, so refill it in place.
    shopPlace.colliders.splice(0, Infinity, ...shop.colliders); shop.colliders = shopPlace.colliders;
    takeSeat(); syncFolds(true);
    shopPlace.group = shop.group; shop.group.visible = seen; scene.add(shop.group);
    shop.setLamp(lampOn); shop.setTube(tubeOn); shop.setStock(stockCount()); shop.setTime(clock.minutes); applyGear(); syncStaff(true);
    if (here.id === 'shop') here.light(clock.minutes);
    renderer.dirtyShadows();
  }
  const stockCount = () => Object.fromEntries(M.SPARE_KINDS.map(k => [k, L.kindTotal(life, k)])) as Record<M.SpareKind, number>;
  const places: Record<PlaceId, Place> = { shop: shopPlace, street, market, home };
  here = shopPlace;
  for (const p of Object.values(places)) { p.group.visible = false; scene.add(p.group); }
  const SPAWN: Record<PlaceId, [number, number, number]> = { shop: [1.15, 1.45, 0.35], market: [0.1, 2.2, 0.1], home: [0.95, 1.45, 0.25], street: [0, 0, 0] };

  street.fixtures = (Object.keys(DOORS) as (keyof typeof DOORS)[]).map(id => {
    const d = DOORS[id], x = id === 'market' ? d.x : d.x, w = id === 'market' ? 1.8 : 1.1, open = () => id !== 'market' || (clock.minutes >= L.OPEN && clock.minutes < L.CLOSE);
    return { id, box: boxAt(x, 1.1, d.side * 4.2, w, 2.2, 0.35), label: () => id === 'shop' ? 'Go into the workshop' : id === 'home' ? 'Go home' : open() ? 'Go into the grocery' : 'The grocery is closed. Open from 8 to 21', can: open, use: () => { if (open()) travel(id, 'street'); } };
  });

  function show(id: PlaceId) {
    shutPorch(); here.group.visible = false; here = places[id]; here.group.visible = true;
    scene.environment = here.outdoors ? outdoorEnv : indoorEnv;
    scene.environmentIntensity = { shop: 0.45, street: 0.6, market: 0.55, home: 0.4 }[id];
    here.light(clock.minutes); audio.place(id); focus = null; ui.setPrompt('', '');
    renderer.dirtyShadows();
  }
  function stand(x: number, z: number, yaw: number) { Object.assign(player, { x, z, px: x, pz: z, yaw, pitch: -0.06, seated: false }); }
  function travel(to: PlaceId, from: PlaceId) {
    if (items.held) { ui.say(`Put the ${items.name(items.held)} down first.`); return; }
    if (phase !== 'play') return;
    phase = 'paused'; audio.door();
    ui.fade(() => {
      show(to);
      if (to === 'street' && from !== 'street') { const d = DOORS[from]; stand(d.x, d.side * 3.1, d.side < 0 ? Math.PI : 0); } else stand(...SPAWN[to]);
      phase = 'play'; dirty = true;
    });
  }

  // --- state ---

  /** What the thing in question is called. */
  const thing = () => life.job ? noun(life.job.model) : 'phone';
  /** Put something on the bench, and with it the right tools, tray and camera distance. */
  function loadWork(s: AnyState, tint = 0) {
    const tool = bench.tool;
    if (isGadgetState(s)) { others.view.tint = tint; others.load(s); bench = others; } else { phones.view.tint = tint; phones.load(s); bench = phones; }
    for (const b of both) b.space.visible = b === bench;
    bench.tool = isGadgetState(s) && !GADGET_TOOLS.includes(tool) || !isGadgetState(s) && (tool === 'meter' || tool === 'iron') ? 'hand' : tool;
    bench.equip(); rack.show(null); rig.k = bench.k; rig.mid = isGadgetState(s) ? GADGETS[s.model].body.h * 0.4 : 0; rig.wide = isGadgetState(s);
    dim = isGadgetState(s) ? 0.8 * (1 - GADGETS[s.model].body.h * GADGETS[s.model].k / 640) ** 2 : 1; if (here.id === 'shop') here.light(clock.minutes);
    items.setModel(s.model); showTools(); syncKits(); items.moved = true;
  }
  function showTools() { const g = isGadgetState(bench.state); ui.setTools(g ? GADGET_TOOLS : TOOLS.map(t => t.id).filter(t => t !== 'meter' && t !== 'iron' && (t !== 'heat' || life.gear.includes('heatgun'))), !g); ui.setTool(bench.tool); }
  const works = () => !!life.job && repaired(bench.state);
  const finished = () => passed && works();

  /** Unused spares go back in the drawers, everything else is swept off the bench. */
  function clearBench() {
    for (const p of bench.state.parts) if (p.fresh && p.at !== 'slot') L.addStock(life, bench.state.model, p.kind, p.grade ?? 'original', 1);
    loadWork(M.newPhone([])); items.phoneItem.where = 'away'; passed = tested = false;
    shop.setStock(stockCount()); kit().setMeter('--', '--'); items.moved = true;
  }
  function layOutPhone() {
    const j = life.job!;
    loadWork(newState(j.faults, j.model, j.stolen), j.tint);
    Object.assign(items.phoneItem, startItems()[0], isGadget(j.model) ? { yaw: Math.PI } : {}, coop.seat ? { where: 'bench', yaw: 0 } : {}); passed = tested = false; started = L.abs(clock.day, clock.minutes); items.moved = true; dirty = true;
  }
  /** Put the next waiting phone out, if there is one. */
  function next() {
    const first = life.queue[0]; if (!first || life.job) return;
    coop.claim(`job:${first.id}`, ok => { const j = ok ? L.nextJob(life, first.id) : null; if (!j) return; layOutPhone(); whereItIs(`Next up: ${j.who}'s ${full(j.model)}`); });
  }
  /** Friends get their work straight on their own bench. */
  const whereItIs = (what: string) => ui.say(coop.seat ? `${what}, on your bench.` : what.startsWith('Next') ? `${what}, on the intake shelf.` : `${what} is on the intake shelf.`);
  /** The phone is back on the shelf: if it works, tell the customer. */
  function collect() {
    const j = life.job; if (!j) return;
    const b = L.bill(life, j, bench.state, clock.day);
    if (!b) { if (tested) ui.say('That one isn\'t ready to hand back yet.'); return; }
    life.job = null; L.ready(life, j, b, L.abs(clock.day, clock.minutes)); clearBench(); audio.chime(true);
    ui.say(`Done. ${j.who} has been told and will come by to pay.`); next(); void save('auto');
  }
  /** Adds XP, and shows what a new level brings. */
  function gain(xp: number, after: () => void = () => {}) {
    const up = L.earn(life, xp); dirty = true;
    if (!up.length) { after(); return; }
    audio.level();
    if (ui.open === 'os') { ui.say(`Level ${up[up.length - 1]}. You have ${life.points} skill points to spend.`); after(); return; }
    open(); ui.levelUp(up, () => { ui.hide(); resume(); after(); });
  }
  function takePart(st: L.Stock) {
    if (items.held) return;
    L.addStock(life, st.model, st.kind, st.grade, -1); shop.setStock(stockCount());
    if (life.skills.restock && !life.stock.some(q => q.model === st.model && q.kind === st.kind && q.grade === st.grade)) {
      const sup = st.grade === 'original' ? 'halden' : 'quickbin'; if (!L.orderParts(life, clock.day, clock.minutes, [{ model: st.model, kind: st.kind, n: 1 }], sup)) ui.say(`That was the last one. Another is on its way from ${L.SUPPLIERS[sup].name}.`);
    }
    items.add({ id: `bag-${Date.now()}`, kind: 'bag', part: st.kind, model: st.model, grade: st.grade, where: 'hand', x: 0, y: 0, z: 0, yaw: 0 }); audio.lay(); dirty = true;
  }

  // --- people ---

  interface Guest { w: Walker; visit: L.Visit; state: 'in' | 'wait' | 'out'; waited: number; /** The friend who is talking to them. */ busy?: string }
  let guest: Guest | null = null, doorOpen = 0, speaker: Walker | null = null, nextUp: L.Visit | null = null;
  const MOOD: Record<string, number> = { easy: 0.45, rushed: -0.1, careful: 0.1, tight: -0.05, generous: 0.8, grumpy: -0.75 };
  const speak = (text: string) => guest?.w.person.say(Math.min(6, 0.6 + text.length / 15));
  const staff = new Map<number, Walker>(), crowd: Walker[] = [];
  const COUNTER = { x: 0.62, z: 0.95 }, GONE = [{ x: 1.15, z: 1.3 }, { x: 1.15, z: 2.75 }];

  function clearGuest(putBack: boolean) {
    if (!guest) return;
    if (putBack && guest.state !== 'out') life.visits.unshift(guest.visit);
    guest.w.person.dispose(); guest = null; doorOpen = 0; shop.setDoor(0);
  }
  function sendOff(tell = true) { if (tell && coop.live && guest) coop.send({ t: 'off', id: guest.visit.job.id, mood: guest.w.person.mood }); speaker = null; if (guest) { guest.state = 'out'; guest.w.person.pose = 'stand'; guest.w.person.look = null; guest.w.path = [...GONE]; } }
  /** Someone comes in through the street door. */
  function arrive(visit: L.Visit, waiting = false) {
    const w = new Walker(visit.job.look, waiting ? COUNTER.x : 1.15, waiting ? COUNTER.z : 2.7);
    w.person.mood = visit.job.warranty ? -0.8 : MOOD[visit.job.trait] ?? 0.3; w.yaw = Math.PI; w.path = waiting ? [] : [{ x: 1.15, z: 1.35 }, { ...COUNTER }]; people.add(w.person.group);
    guest = { w, visit, state: 'in', waited: 0 };
    if (waiting) return;
    if (here.id === 'shop') { audio.door(); audio.hello(); }
    ui.say(visit.kind === 'pickup' ? `${visit.job.who} is here to collect.` : `${visit.job.who} just came in${visit.job.warranty ? ', and doesn\'t look happy' : ''}.`);
  }
  function stepGuests(dt: number, minutes: number) {
    const now = L.abs(clock.day, clock.minutes);
    // Nobody waits forever, whether or not you are there to see them go.
    const gone = life.visits.filter(v => v.kind === 'new' && v.at < now - 120);
    if (gone.length && coop.role !== 'guest') { life.visits = life.visits.filter(v => !gone.includes(v)); for (const _ of gone) L.turnAway(life, true); ui.say(gone.length > 1 ? `${gone.length} customers gave up waiting.` : `${gone[0].job.who} gave up waiting and left.`, true); }
    if (life.visits[0] && life.visits[0] !== nextUp) { nextUp = life.visits[0]; warm(nextUp.job.look); }
    if (here.id !== 'shop' && ![...friends.values()].some(f => f.zone === 'shop')) return;
    if (!guest && coop.role !== 'guest' && life.visits[0]?.at <= now && clock.minutes < 20 * 60) { const v = life.visits.shift()!; arrive(v); coop.send({ t: 'cust', visit: v }); }
    if (guest) {
      const { w } = guest;
      w.step(dt); if (here.id === 'shop') { chair.bump(w); shoo(w); }
      const nearDoor = w.z > 1.05 && Math.abs(w.x - 1.15) < 0.5 && !w.there;
      doorOpen += ((nearDoor ? 1 : 0) - doorOpen) * Math.min(1, dt * 5); shop.setDoor(doorOpen);
      if (guest.state === 'in' && w.there) { guest.state = 'wait'; }
      if (guest.state === 'wait') { w.face = Math.atan2(player.x - w.x, player.z - w.z); w.person.look = rig.cam.position; if (!guest.busy && speaker !== w) guest.waited += minutes; if (guest.waited > 120 && coop.role !== 'guest') { if (guest.visit.kind === 'new') { L.turnAway(life, true); ui.say(`${guest.visit.job.who} got tired of waiting.`, true); } else life.visits.push({ ...guest.visit, at: now + 60 }); sendOff(); } }
      if (guest.state === 'out' && w.there) { const q = guest; guest = null; q.w.person.dispose(); }
      renderer.dirtyShadows();
    } else if (doorOpen > 0.01) { doorOpen *= Math.exp(-dt * 5); shop.setDoor(doorOpen); renderer.dirtyShadows(); }
    for (const w of staff.values()) { w.step(dt); if (here.id === 'shop') shoo(w); }
  }
  /** People are solid: step the player around them. */
  function shoo(w: { x: number; z: number }) {
    const dx = player.x - w.x, dz = player.z - w.z, d = Math.hypot(dx, dz) || 1e-4;
    if (d < 0.5 && rig.view === 'walk' && !player.seated) { player.x = w.x + (dx / d) * 0.5; player.z = w.z + (dz / d) * 0.5; }
  }
  function syncStaff(now = false) {
    const on = clock.minutes > 500 && clock.minutes < 1085;
    for (const [id, w] of staff) if (!on || !life.staff.some(t => t.id === id)) { w.person.dispose(); staff.delete(id); renderer.dirtyShadows(); }
    if (on) life.staff.forEach((t, i) => {
      const s = STATIONS[i]; let w = staff.get(t.id);
      if (!w) { w = new Walker(t.look, now ? s.x : 1.15, now ? s.z : 1.6); w.yaw = Math.PI; w.path = now ? [] : [{ x: 1.7, z: 0.6 }, { x: s.x, z: 0.2 }, { ...s }]; people.add(w.person.group); staff.set(t.id, w); }
      w.face = Math.PI; w.person.pose = t.job && w.there ? 'work' : 'stand';
    });
  }
  function serve() {
    const g = guest; if (!g || g.state === 'out' || g.busy) return;
    coop.claim(`cust:${g.visit.kind}${g.visit.job.id}`, ok => { if (!ok) { ui.say('Somebody is already talking to them.'); return; } if (guest === g && g.state !== 'out' && phase === 'play') { coop.send({ t: 'busy', id: g.visit.job.id }); attend(g); } });
  }
  function attend(g: Guest) {
    const { job, bill } = g.visit; open(); g.w.person.pose = 'talk'; speaker = g.w;
    if (g.visit.kind === 'pickup') {
      const p = L.settle(life, job, bill!, clock.day); g.w.person.mood = bill!.stars >= 4 ? 0.9 : bill!.stars >= 3 ? 0.3 : -0.8; g.w.person.say(1.6); audio.till(); dirty = true;
      ui.receipt(noun(job.model), job.who, bill!, p, () => { ui.hide(); resume(); sendOff(); gain(p.xp); void save('auto'); });
      return;
    }
    const done = () => { ui.hide(); resume(); sendOff(); };
    speak(job.text);
    ui.talk(life, job, {
      asked: () => { g.w.person.say(2.6); const up = L.earn(life, life.skills.ask ? 6 : 3); dirty = true; if (up.length) { audio.level(); ui.say(`Level ${up[up.length - 1]}. New skill point.`); } },
      accept: price => { const first = !life.job; L.accept(life, job, price); done(); audio.chime(true); if (first) { clearBench(); layOutPhone(); whereItIs(`${job.who}'s ${full(job.model)}`); } else ui.say(`Tagged and put with the ${life.queue.length} waiting.`); void save('auto'); },
      refuse: () => { L.turnAway(life); done(); dirty = true; },
      leave: () => { L.turnAway(life); done(); g.w.person.mood = -0.9; ui.say(`${job.who} thinks that's far too much and walks out.`, true); dirty = true; },
    });
  }
  /** Nobody follows you through a loading screen. */
  function clearCrowd() { for (const w of crowd.splice(0)) { w.person.dispose(); names.delete(w); passers.delete(w); } }
  function stepCrowd(dt: number) {
    const want = (clock.minutes < 21 * 60 ? 6 : 2) - (isPhone() ? 2 : 0);
    while (crowd.length < want) {
      const p = PEOPLE[(crowd.length * 4 + clock.day) % PEOPLE.length], w = new Walker(p.look, (Math.random() - 0.5) * 32, (Math.random() - 0.5) * 3);
      w.speed = 0.95 + Math.random() * 0.45; street.group.add(w.person.group); crowd.push(w); names.set(w, p.name);
    }
    while (crowd.length > want) { const w = crowd.pop()!; w.person.dispose(); names.delete(w); passers.delete(w); }
    for (const w of crowd) {
      if (w.there) { if (Math.random() < 0.25) w.pause(2 + Math.random() * 5); w.path = [{ x: (w.x > 0 ? -1 : 1) * (6 + Math.random() * 12), z: (Math.random() - 0.5) * 3 }]; }
      const near = Math.hypot(player.x - w.x, player.z - w.z); if (near < 0.9) w.pause(0.4);
      for (const o of crowd) if (o !== w) { const dx = w.x - o.x, dz = w.z - o.z, d = Math.hypot(dx, dz); if (d < 0.7) w.z = Math.max(-1.9, Math.min(1.9, w.z + (dz < 0 ? -1 : 1) * dt * 0.7 * (1 - d / 0.7))); }
      w.person.close = near < 7;
      w.person.look = near < 2.6 ? rig.cam.position : null; w.step(dt); shoo(w);
    }
    if (++tickN % 2) renderer.dirtyShadows();
  }
  let tickN = 0;

  // --- asking for help ---

  const names = new Map<Walker, string>();
  const outside = () => new Set([...crowd.map(w => names.get(w)!), ...(guest ? [guest.visit.job.who] : [])]);
  /** One door at a time: knock, wait, maybe talk, close. */
  let porch: { d: FrontDoor; t: number; k: number; res: N.Knock; w: Walker | null; up: boolean; stage: 'wait' | 'open' | 'close' } | null = null;
  function knockOn(d: FrontDoor) {
    if (porch) return;
    const res = N.knock(life, d.n, clock.day, clock.minutes, outside()); dirty = true; audio.knock();
    if (/dog/.test(res.text)) audio.bark();
    let w: Walker | null = null;
    if (res.who) { const p = PEOPLE.find(q => q.name === res.who)!; w = new Walker(p.look, d.x, d.side * 5.35); w.yaw = d.side > 0 ? Math.PI : 0; w.person.group.visible = false; street.group.add(w.person.group); }
    porch = { d, t: 1.5 + Math.random() * 1.6, k: 0, res, w, up: false, stage: 'wait' };
    if (w) { const q = porch; void w.person.ready.then(() => { q.up = true; }); }
  }
  function shutPorch() { if (!porch) return; porch.d.swing(0); porch.w?.person.dispose(); porch = null; if (here.outdoors) here.light(clock.minutes); }
  /** The hall lamp, borrowed from the shop front while a door is open. */
  function hallLight() { if (porch?.w && porch.k > 0.02) { lights.b.color.setHex(0xffc98a); lights.b.position.set(porch.d.x, 1.95, porch.d.side * 4.75); lights.b.intensity = 3.2 * porch.k; } }
  function stepPorch(dt: number) {
    if (!porch) return;
    const p = porch, { d, w } = p, gone = Math.hypot(player.x - d.x, player.z - d.side * 4.2);
    if (p.stage === 'wait') {
      if ((p.t -= dt) > 0) return;
      if (!w) { ui.say(p.res.text, p.res.cross); porch = null; return; }
      if (!p.up && p.t > -4) return; // still loading their face
      p.stage = 'open'; w.person.group.visible = true; w.path = [{ x: d.x, z: d.side * 4.52 }]; w.person.mood = MOOD[traitOf(p.res.who!)] * 0.5; audio.door();
    }
    p.k += Math.sign((p.stage === 'open' ? 1 : 0) - p.k) * Math.min(dt * 2.2, Math.abs((p.stage === 'open' ? 1 : 0) - p.k)); d.swing(p.k * p.k * (3 - 2 * p.k)); hallLight();
    w!.step(dt); w!.person.look = p.stage === 'open' ? rig.cam.position : null; renderer.dirtyShadows();
    if (p.stage === 'open' && p.k > 0.95 && w!.there) {
      if (gone > 3) { ui.say('"Hello? ... Kids." The door closes behind you.'); N.like(life, p.res.who!, -1); p.stage = 'close'; }
      else converse(w!, p.res.who!, 'door', () => { p.stage = 'close'; w!.face = d.side > 0 ? Math.PI : 0; w!.path = [{ x: d.x, z: d.side * 5.3 }]; });
    }
    if (p.stage === 'close' && p.k <= 0) { audio.thud(); shutPorch(); }
  }
  function stopSomeone(w: Walker) {
    const who = names.get(w)!, no = N.brushOff(life, who, { day: clock.day, minutes: clock.minutes, place: 'street' });
    if (no) { ui.say(no); N.known(life, who); w.speed = 1.5; w.person.mood = -0.3; busyTill.set(w, clock.minutes + 6); return; }
    converse(w, who, 'street', () => busyTill.set(w, clock.minutes + 4));
  }
  const busyTill = new Map<Walker, number>();
  function converse(w: Walker, who: string, place: N.Place, bye: () => void) {
    const now = (): N.Now => ({ day: clock.day, minutes: clock.minutes, place }), home = `number ${N.homeOf(who)}`, about = place === 'door' ? home : `lives at ${home}`;
    open(); speaker = w; w.face = Math.atan2(player.x - w.x, player.z - w.z); w.person.pose = 'talk'; w.person.close = true;
    const say = (text: string, mood?: number) => { if (mood != null) w.person.mood = mood; w.person.say(Math.min(5, 0.6 + text.length / 16)); };
    const end = () => { speaker = null; w.person.pose = 'stand'; w.face = null; ui.hide(); resume(); bye(); dirty = true; };
    const menu = (line: string, got?: string) => ui.chat({ who, about, line, got, asks: N.choices(life, who, clock.day).map(([id, t]) => [t, () => answer(N.ask(life, who, id, now()))]), row: [['Say goodbye', end]] });
    const answer = (r: N.Reply) => {
      spend(2); say(r.text, r.mood); shop.setTime(clock.minutes); dirty = true;
      if (r.money) audio.coins(); else if (r.food) audio.lay();
      const got = r.money ? `You got ${L.euro(r.money)}.` : r.food ? `${L.FOODS[r.food].name}, in your bag.` : undefined;
      if (r.then === 'more') { menu(r.text, got); return; }
      ui.chat({ who, about, line: r.text, got, row: r.then === 'over' ? [['Leave', end]]
        : r.then === 'given' ? [['Thank them', () => { N.thank(life, who, true); end(); }], ...(N.known(life, who).owe ? [] : [['"Is that all?"', () => answer(N.grumble(life, who, r, clock.day))] as [string, () => void]])]
        : [['"Thanks anyway"', () => { N.thank(life, who, false); end(); }], ['Keep asking', () => answer(N.push(life, who, now()))]] });
    };
    const hi = N.greeting(life, who, now()); say(hi); menu(hi);
  }

  function fresh() {
    clock.day = 1; clock.minutes = 480; clock.pace = 1; life = L.newLife(); lateTold = false; warned = 0; clearGuest(false);
    rebuild(); takeSeat(); syncFolds(); items.load(startItems()); loadWork(M.newPhone([])); items.phoneItem.where = 'away'; Object.assign(chair, { x: -1.3, z: -0.3, yaw: 0 });
    shop.setStock(stockCount()); lights2(true, true); applyGear(); syncStaff(true); show('shop'); stand(-0.2, -0.35, -2.6); player.pitch = -0.08;
  }
  function applyGear() { shop.setGear(life.gear); for (const b of both) { b.grip = (life.gear.includes('driver') ? 0.3 : 0) + life.skills.steady * 0.1; b.touchy = (life.gear.includes('pads') ? 1.6 : 1) * (1 + life.skills.pry * 0.15); } showTools(); if (here.id === 'shop') here.light(clock.minutes); renderer.dirtyShadows(); }
  function lights2(lamp: boolean, tube: boolean, tell = false) { if (tell) coop.send({ t: 'lamp', lamp, tube }); lampOn = lamp; tubeOn = tube; shop.setLamp(lamp); shop.setTube(tube); if (here.id === 'shop') here.light(clock.minutes); renderer.dirtyShadows(); }

  function snapshot(): SaveData {
    const kept = structuredClone(life);
    if (guest && guest.state !== 'out') kept.visits.unshift(structuredClone(guest.visit));
    return {
      phone: settled(bench.state), items: items.list.map(i => i.where === 'hand' ? { ...i, where: 'world', x: player.x, y: 0, z: player.z } : { ...i }),
      player: { x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch }, clock: { day: clock.day, minutes: clock.minutes }, lamp: lampOn, tube: tubeOn, started, passed, tested,
      life: kept, zone: here.id, chair: { x: chair.x, z: chair.z, yaw: chair.yaw },
    };
  }
  async function save(slot: string, loud = false) {
    if (coop.role === 'guest') { dirty = false; sinceSave = 0; return; } // it's their shop, and their save
    dirty = false; sinceSave = 0;
    try { await store.save(slot, snapshot(), { day: clock.day, minutes: Math.floor(clock.minutes) }); if (!loud) ui.flashSaved('Autosaved'); }
    catch (e) { if (loud) throw e; dirty = true; ui.say('Autosave failed. Your last good save is untouched.', true); }
  }
  async function load(slot: string) {
    const r = await store.load(slot);
    if (!r) { ui.say('That save can\'t be read.', true); return; }
    const d = r.data as SaveData;
    clearGuest(false); life = d.life; Object.assign(clock, d.clock); life.crew = coop.role === 'host' ? coop.crew : 1; rebuild(); takeSeat(); syncFolds();
    items.load(d.items); loadWork(isGadgetState(d.phone) ? d.phone : M.modern(d.phone), life.job?.tint ?? 0); started = d.started; passed = d.passed ?? works(); tested = d.tested ?? passed; lateTold = false; warned = 0;
    if (d.chair) Object.assign(chair, d.chair);
    shop.setStock(stockCount()); lights2(d.lamp, d.tube); applyGear(); syncStaff(true); show(d.zone); stand(d.player.x, d.player.z, d.player.yaw); player.pitch = d.player.pitch;
    begin();
    if (life.money < 0) ui.say('You\'re out of money. The bank lends you some: workshop computer, Accounts, or the grocery checkout.', true);
    if (r.fromBackup) ui.say('The latest save was damaged, so this is the one before it.', true);
    if (finished() && onShelf(items.phoneItem)) collect();
  }

  function borrow() { if (L.borrow(life, clock.day)) { audio.till(); dirty = true; } }

  // --- playing together ---

  const friends = new Map<string, Friend>(), folds = new Map<number, ReturnType<typeof buildFolding>>();
  let line: Line | null = null, asleep = false, poseIn = 0, loadIn = 0, lastPose = '', lastLoad = '', wasLive = false;
  const id = Math.random().toString(36).slice(2, 10);
  /** Time that a job takes, on everybody's clock. */
  function spend(min: number) { clock.minutes += min; if (coop.role === 'guest') coop.send({ t: 'do', what: 'time', min }); }
  const kit = () => folds.get(coop.seat)?.kit ?? shop.kit;

  /** Move to the bench that is yours, and bring the lamp. */
  function takeSeat() {
    Object.assign(SEAT, seats(life.tier)[coop.seat]);
    for (const b of both) { b.space.position.set(SEAT.x, SEAT.y, SEAT.z); b.space.rotation.y = SEAT.yaw; }
    const at = beside(SEAT, -0.145, -0.07), to = beside(SEAT, 0.005, 0.02); lights.lamp.position.set(at.x, 1.43, at.z); lights.lamp.target.position.set(to.x, 0.9, to.z); items.moved = true;
  }
  /** One folding bench for everybody but the owner. */
  function syncFolds(again = false) {
    const want = new Set([coop.seat, ...[...coop.mates.values()].map(m => m.seat)].filter(n => n > 0));
    for (const [n, f] of folds) if (again || !want.has(n)) { f.group.removeFromParent(); f.group.traverse(o => { (o as THREE.Mesh).geometry?.dispose(); }); const i = shopPlace.colliders.indexOf(f.box); if (i >= 0) shopPlace.colliders.splice(i, 1); folds.delete(n); }
    for (const n of want) if (!folds.has(n)) { const f = buildFolding(mats, seats(life.tier)[n], n === 1 ? 1.4 : 1.12); shop.group.add(f.group); shopPlace.colliders.push(f.box); folds.set(n, f); if (Math.hypot(player.x - f.box.x0, player.z - f.box.z0) < 1.2) items.moved = true; }
    syncKits(); renderer.dirtyShadows();
  }
  /** Phone gear makes way for the bigger things. */
  function syncKits() {
    const big = (n: number) => n === coop.seat ? isGadgetState(bench.state) && items.list.length > 0 && !away() : [...friends.values()].some(f => f.mate.seat === n && f.big);
    shop.kit.group.visible = !big(0); for (const [n, f] of folds) f.kit.group.visible = !big(n);
  }

  const inShop = () => { const g = guest; return g && g.state !== 'out' ? { visit: g.visit, busy: g.busy ?? (speaker === g.w ? coop.name : undefined) } : null; };
  const coop = new Coop({
    life: () => life,
    scene: () => ({ day: clock.day, minutes: clock.minutes, pace: clock.pace, lamp: lampOn, tube: tubeOn, cust: inShop(), parcels: items.list.filter(i => i.kind === 'delivery').map(i => ({ id: i.id, x: i.x, order: i.order })), chair: { x: chair.x, z: chair.z } }),
    joined(m) {
      const f = new Friend(m, seats(life.tier)[m.seat], mats); friends.set(m.id, f); scene.add(f.group, f.work); syncFolds(); lastLoad = lastPose = ''; audio.hello();
      if (coop.role === 'host') { life.crew = coop.crew; L.extraHands(life, clock.day, clock.minutes); dirty = true; }
      if (wasLive || coop.role === 'host') ui.say(`${m.name} is here to help.`); if (together.open) void together.draw();
    },
    left(m) {
      friends.get(m.id)?.dispose(); friends.delete(m.id); syncFolds(); ui.say(`${m.name} left the shop.`); if (guest?.busy === m.name) guest.busy = undefined;
      if (coop.role === 'host') { life.crew = coop.crew; const j = m.job as L.Job | null; if (j) { life.queue.unshift({ ...j, by: undefined }); coop.release(`job:${j.id}`); ui.say(`${j.who}'s ${noun(j.model)} is back on the waiting list.`); } bedCheck(); }
      if (together.open) void together.draw();
    },
    welcome(s) {
      before = null;
      life.job = null; life.bag = { water: 1, bread: 1 }; life.basket = {}; life.food = 80; life.water = 75; life.empty = 0;
      Object.assign(clock, { day: s.day, minutes: s.minutes, pace: s.pace }); lateTold = false; warned = 0; clearGuest(false); clearCrowd();
      rebuild(); takeSeat(); syncFolds(); items.load(startItems()); loadWork(M.newPhone([])); items.phoneItem.where = 'away'; for (const p of s.parcels as { id: string; x: number; order: L.Order }[]) parcel(p.id, p.x, p.order);
      Object.assign(chair, s.chair); shop.setStock(stockCount()); lights2(!!s.lamp, !!s.tube); applyGear(); syncStaff(true); show('shop'); stand(1.15, 1.2, 0.35); ui.visiting = true;
      const c = s.cust as { visit: L.Visit; busy?: string } | null; if (c) { arrive(c.visit, true); guest!.busy = c.busy; }
      begin(); wasLive = true; ui.say(`You're in. Your bench is the folding one${coop.seat === 1 ? ' by the desk' : coop.seat === 2 ? ' under the poster wall' : ' on the right'}. Talk to a customer or take a job on the computer.`);
    },
    changed(was) {
      if (was.tier !== life.tier) { rebuild(); ui.say(`The shop has grown. Welcome to the ${L.TIERS[life.tier].name.toLowerCase()}.`); }
      const lv = L.level(life), old = L.level({ ...life, xp: was.xp }); if (lv > old) { audio.level(); ui.say(`The shop is level ${lv} now. ${life.points} skill point${life.points === 1 ? '' : 's'} to spend.`); }
      if (was.gear.length !== life.gear.length || JSON.stringify(was.skills) !== JSON.stringify(life.skills)) applyGear();
      if (JSON.stringify(was.stock) !== JSON.stringify(life.stock)) shop.setStock(stockCount());
      if (was.staff.length !== life.staff.length) syncStaff(true);
      dirty = true; desktop.refresh();
    },
    heard, ended: why => leaveShop({ closed: 'The shop closed. Your friend left the game.', lost: 'The connection to the shop is gone.', full: `That shop is full. ${4} people at most.`, version: 'You two have different versions of the game. Reload the page, both of you.', nobody: 'Nobody answers to that code. Check the letters, and that your friend still has the game open.' }[why]),
  });
  function heard(m: Msg, from: Mate | null) {
    const f = from && friends.get(from.id);
    switch (m.t) {
      case 'm': if (m.f === coop.host && Array.isArray(m.c)) { const [d, min, pace] = m.c; clock.pace = pace; if (d === clock.day && Math.abs(min - clock.minutes) > 1.5) clock.minutes = min; } return;
      case 'b': if (from && f) { from.job = m.job; f.carry(m.load as Load); syncKits(); renderer.dirtyShadows(); } return;
      case 'do': if (coop.role !== 'host') return; if (m.what === 'pace' && [0, 1, 4].includes(m.p)) clock.pace = m.p; if (m.what === 'time') clock.minutes += Math.max(0, Math.min(60, Number(m.min) || 0)); return;
      case 'bed': if (from) { from.asleep = !!m.on; if (m.on) ui.say(`${from.name} went to bed.`); bedCheck(); } return;
      case 'cust': if (m.f === coop.host) { clearGuest(false); arrive(m.visit); } return;
      case 'busy': if (guest && guest.visit.job.id === m.id) guest.busy = from?.name; return;
      case 'off': if (guest && guest.visit.job.id === m.id && guest.state !== 'out') { guest.busy = undefined; guest.w.person.mood = Number(m.mood) || 0; sendOff(false); } return;
      case 'parcel': if (m.f === coop.host) parcel(m.id, m.x, m.order); return;
      case 'gone': { const i = items.list.find(q => q.id === m.id); if (i) { items.remove(i); renderer.dirtyShadows(); } return; }
      case 'lamp': lights2(!!m.lamp, !!m.tube); return;
      case 'chair': if (!player.seated) { chair.x = Number(m.x) || 0; chair.z = Number(m.z) || 0; renderer.dirtyShadows(); } return;
      case 'say': { const t = PHRASES[m.i]; if (t && f && from) { f.say(t); ui.say(`${from.name}: ${t}`); audio.hello(); } return; }
      case 'night': if (m.f === coop.host) { if (items.held) items.held.where = 'world'; bench.up(); bench.leave(); open(); clearGuest(false); L.rest(life, !!m.fainted); morning(m.day, m.lines, m.fainted, m.cross); }
    }
  }
  const where = (p: Mate['pose']) => !p ? 'coming in' : p.doing === 'bench' ? 'at the bench' : { shop: 'in the shop', street: 'in the street', market: 'at the grocery', home: 'at home' }[p.zone] ?? '';
  function mateStep(dt: number) {
    if (!coop.live) return;
    coop.step(dt); if (!coop.live || coop.joining) return;
    for (const f of friends.values()) { const bx = f.x, bz = f.z; f.step(dt, here.id, rig.cam.position); if (f.zone === here.id) { shoo(f); if (Math.hypot(f.x - bx, f.z - bz) > 0.001) renderer.dirtyShadows(); } }
    if (phase === 'title') return;
    if ((poseIn -= dt) <= 0) {
      const at = rig.view !== 'walk' ? beside(SEAT, 0, 0.62) : player, p = { x: +at.x.toFixed(2), z: +at.z.toFixed(2), yaw: +(rig.view !== 'walk' ? SEAT.yaw : player.yaw).toFixed(2), zone: here.id, doing: rig.view !== 'walk' ? 'bench' : speaker ? 'talk' : ui.open ? 'menu' : 'walk', seated: player.seated, speed: 0 };
      const k = JSON.stringify(p), still = k === lastPose; if (!still || (quiet += 0.17) > 1.6) { quiet = 0; lastPose = k; coop.send({ t: 'm', p, ...(coop.role === 'host' ? { c: [clock.day, +clock.minutes.toFixed(2), clock.pace] } : {}) }); }
      poseIn = coop.crew > 2 ? 0.24 : 0.17;
      if (chair.moving && Math.hypot(chair.x - player.x, chair.z - player.z) < 0.8) coop.send({ t: 'chair', x: +chair.x.toFixed(2), z: +chair.z.toFixed(2) });
    }
    if ((loadIn -= dt) <= 0) {
      loadIn = 0.8; const i = items.phoneItem, load: Load = { state: life.job && !away() ? settled(bench.state) : null, tint: life.job?.tint ?? 0, where: i.where, x: i.x, y: i.y, z: i.z, yaw: i.yaw }, k = JSON.stringify([load, life.job?.id]);
      if (k !== lastLoad) { lastLoad = k; coop.send({ t: 'b', load, job: life.job }); }
      ui.setCrew(coop.code, coop.silent > 6 && coop.role === 'guest' ? [{ name: 'Waiting for the host', colour: '#c98474', doing: '' }] : [...coop.mates.values()].map(m => ({ name: m.name, colour: shirtCss(m.seat), doing: m.asleep ? 'asleep' : where(m.pose) })));
    }
  }
  let quiet = 0;
  // The browser stops drawing a tab you can't see. The shop goes on without it.
  let lastBeat = performance.now();
  setInterval(() => { const t = performance.now(), gone = Math.min(6, (t - lastBeat) / 1000); lastBeat = t; if (!document.hidden || !coop.live) return; for (let k = gone; k > 0; k -= 0.1) { mateStep(0.1); if (coop.live && !coop.joining && phase !== 'title') world(0.1); } }, 1000);

  function goToBed(on: boolean) {
    asleep = on; coop.send({ t: 'bed', on });
    if (!on) { ui.hide(); resume(); return; }
    open(); bedCheck(); if (asleep) bedPanel();
  }
  const bedPanel = () => ui.show('sub', ui.panel('In bed', null, waitText(), ui.btn('Get up again', () => goToBed(false), { className: 'quiet' })));
  const waitText = () => { const p = document.createElement('p'), up = [...coop.mates.values()].filter(m => !m.asleep).map(m => m.name); p.textContent = up.length ? `The day ends when everyone is in bed. Still up: ${up.join(', ')}.` : 'Good night.'; return p; };
  /** The host ends the day once the last light is out. */
  function bedCheck() { if (asleep && ui.open === 'sub') bedPanel(); if (coop.role === 'host' && asleep && [...coop.mates.values()].every(m => m.asleep)) nightfall(null); }
  /** With friends around, passing out costs you a clinic visit, not everyone's day. */
  function passOut() {
    const cost = Math.min(L.FAINT_BILL, Math.max(0, life.money)); if (cost) L.pay(life, clock.day, 'Clinic visit', -cost);
    if (items.held) items.drop(items.held, new THREE.Vector3(player.x, 0.5, player.z), new THREE.Vector3(player.x, 0.5, player.z));
    bench.up(); bench.leave(); if (speaker) { speaker = null; sendOff(); } open(); L.rest(life, true); warned = 0;
    ui.fade(() => { rig.to('walk'); ui.setView('walk'); show('home'); stand(1.1, 0.15, 0.6); ui.hide(); resume(); ui.say(`You collapsed from hunger and thirst, and woke up at home.${cost ? ` The clinic charged ${L.euro(cost)}.` : ''}`, true); });
  }

  async function connect(code: string, role: 'host' | 'guest') {
    line = await dial(code, m => coop.receive(m), up => { if (coop.live) ui.say(up ? 'Back online.' : 'Lost the connection. Trying again.', !up); });
    coop.open(id, together.name, together.look, code, line, role);
  }
  function hangUp() { if (!coop.live) return; coop.close(); line = null; for (const f of friends.values()) f.dispose(); friends.clear(); wasLive = asleep = false; life.crew = 1; ui.setCrew('', []); ui.visiting = false; takeSeat(); syncFolds(); }
  /** Out of a friend's shop and back to the title screen. */
  function leaveShop(why: string) {
    const inside = ui.visiting; if (!inside && before) life = before; before = null; hangUp(); coop.close(false); for (const f of friends.values()) f.dispose(); friends.clear(); ui.setCrew('', []); ui.visiting = false; wasLive = asleep = false; line = null;
    if (inside) { phase = 'title'; touch.clear(); clearGuest(false); fresh(); loadWork(M.newPhone([])); items.phoneItem.where = 'bench'; takeSeat(); syncFolds(); titleShot(); wantLock = false; input.unlock(); }
    if (why) together.show('', why); else void store.info('auto').then(q => ui.title(!!q));
  }
  /** Your own shop, kept until you are inside the other one. */
  let before: L.Life | null = null;
  const NOLINE = 'Can\'t reach the game server. Check your internet and try again.';
  const together = new Together(ui, {
    role: () => coop.joining ? 'solo' : coop.role, code: () => coop.code, playing: () => phase !== 'title', saved: async () => !!(await store.info('auto')),
    people: () => [{ name: coop.name || together.name, colour: shirtCss(coop.seat) }, ...[...coop.mates.values()].map(m => ({ name: m.name, colour: shirtCss(m.seat) }))],
    async host(which) {
      try { await connect(newCode(), 'host'); } catch { return NOLINE; }
      if (which === 'new') { fresh(); begin(); void save('auto'); } else if (which === 'saved') await load('auto');
      life.crew = 1; wasLive = true; open(); void together.draw(); return null;
    },
    async join(code) {
      if (phase !== 'title') { await save('auto'); }
      before = life; life = L.newLife(); life.job = null;
      try { await connect(code, 'guest'); } catch { life = before; before = null; return NOLINE; }
      return null;
    },
    stop() { if (coop.role === 'guest') leaveShop(''); else { hangUp(); ui.say('The shop is closed to friends.'); resume(); } },
    back: () => { if (coop.joining) { coop.close(false); if (before) life = before; before = null; } if (phase === 'title') void store.info('auto').then(q => ui.title(!!q)); else ui.pause(); },
    resume: () => { ui.hide(); resume(); }, say: i => { coop.send({ t: 'say', i }); ui.say(`You: ${PHRASES[i]}`); },
  });

  // --- day and night ---

  function nightfall(fainted: string | null) {
    if (items.held) items.drop(items.held, new THREE.Vector3(player.x, 0.5, player.z), new THREE.Vector3(player.x, 0.5, player.z));
    bench.up(); bench.leave(); open(); clearGuest(true);
    const day = clock.day, lines = L.endDay(life, day, !!fainted), cross = N.overdue(life, day + 1);
    coop.send({ t: 'night', day, lines, fainted, cross });
    morning(day, lines, fainted, cross);
  }
  /** Everyone wakes up at home. */
  function morning(day: number, lines: L.Line[], fainted: string | null, cross: string[]) {
    asleep = false; for (const m of coop.mates.values()) m.asleep = false; speaker = null;
    clock.day = day + 1; clock.minutes = fainted ? 10 * 60 : L.WAKE; clock.pace = 1; lateTold = false; warned = 0;
    ui.fade(() => {
      rig.to('walk'); ui.setView('walk'); syncStaff(); show('home'); stand(1.1, 0.15, 0.6);
      ui.dayEnd(day, lines, life, fainted, () => { ui.hide(); resume(); if (cross.length) ui.say(`${cross.join(' and ')} still ${cross.length > 1 ? 'want their' : 'wants the'} money back, and people are talking.`, true); }, borrow);
      void save('auto');
    });
  }
  function passTime(m: number) {
    if (L.live(life, m)) { if (coop.live) passOut(); else nightfall('You collapsed from hunger and thirst. Someone called an ambulance.'); return; }
    if (clock.minutes >= L.COLLAPSE && coop.role !== 'guest') { nightfall('You fell asleep on your feet at two in the morning and woke up at the clinic.'); return; }
    if (!lateTold && clock.minutes >= 23 * 60) { lateTold = true; ui.say('It\'s eleven. Get home and sleep before two.', true); }
    const low = Math.min(life.food, life.water), level = low <= 0 ? 2 : low < 25 ? 1 : 0;
    if (level > warned) ui.say(level === 2 ? 'You\'re about to pass out. Eat and drink something now.' : life.food < life.water ? 'You\'re hungry. Your hands are starting to shake.' : 'You\'re thirsty. Your hands are starting to shake.', true);
    warned = level;
    if (coop.role === 'guest') return; // the rest happens in the host's copy
    for (const d of L.work(life, clock.day, clock.minutes, m)) {
      L.ready(life, d.job, d.bill, L.abs(clock.day, clock.minutes)); shop.setStock(stockCount()); ui.say(`${d.tech.name} finished ${d.job.who}'s ${full(d.job.model)}.`); dirty = true;
    }
    for (const o of L.arrivals(life, clock.day, clock.minutes)) {
      if (life.skills.unpack) { putAway(o); continue; }
      const id = `delivery-${o.at}-${Math.random().toString(36).slice(2, 7)}`, x = 0.35 + (items.list.length % 2) * 0.36; parcel(id, x, o); coop.send({ t: 'parcel', id, x, order: o });
      renderer.dirtyShadows(); dirty = true;
    }
  }
  function parcel(id: string, x: number, order: L.Order) {
    if (items.list.some(i => i.id === id)) return;
    items.add({ id, kind: 'delivery', where: 'world', x, y: 0, z: ROOM.z - 0.2, yaw: 0.12, order }); ui.say('A delivery is inside the workshop door.'); renderer.dirtyShadows();
  }
  function unpack(i: Item) {
    coop.claim(i.id, ok => { if (!ok || !items.list.includes(i)) return; items.remove(i); coop.send({ t: 'gone', id: i.id }); putAway(i.order!); audio.lay(); });
  }
  function putAway(o: L.Order) {
    L.unpack(life, o); shop.setStock(stockCount()); applyGear(); dirty = true;
    ui.say(o.gear.length ? `${o.gear.map(g => L.GEAR[g].name).join(', ')} set up.` : `Put away: ${o.parts.map(p => `${p.n} x ${full(p.model)} ${partName(p.model, p.kind).toLowerCase()}`).join(', ')}.`);
  }

  /** Free the mouse for a menu. */
  function open() { touch.clear(); phase = 'paused'; wantLock = false; input.unlock(); }

  function begin() { if (!life.job && items.phoneItem.where !== 'away') items.phoneItem.where = 'away'; rig.to('walk'); bench.leave(); ui.setView('walk'); ui.setTool(bench.tool); ui.hide(); phase = 'play'; audio.unlock(); renderer.dirtyShadows(); grabMouse(); dirty = false; }
  function grabMouse() { if (ui.touch) return; if (rig.view === 'walk') { wantLock = true; void input.lock().then(ok => { if (!ok) looking = false; }); } }
  function openBag() { if (phase !== 'play' || bench.busy || test) return; open(); ui.bag(life); }
  function pickPhone() {
    if (items.held || !(focus?.k === 'fixture' && focus.f.id === 'bench') || !onMat() || !canCarry(bench.state)) return;
    items.phoneItem.where = 'hand'; audio.lay(); items.moved = true; dirty = true;
  }
  /** Phones: hide the browser bars and turn sideways, where the browser allows it. */
  function bigScreen() {
    if (!ui.touch || document.fullscreenElement) return;
    try { void document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => (screen.orientation as unknown as { lock?(o: string): Promise<void> }).lock?.('landscape')).catch(() => {}); } catch { /* iPhones can't, and that's fine */ }
  }
  function resume() { ui.hide(); phase = 'play'; audio.unlock(); grabMouse(); }
  function pause() { if (phase !== 'play') return; touch.clear(); bench.up(); phase = 'paused'; wantLock = false; input.unlock(); ui.pause(); if (dirty) void save('auto'); }
  function quit() { if (coop.role === 'guest') { leaveShop(''); return; } hangUp(); void save('auto').then(() => ui.title(true)); phase = 'title'; titleShot(); }
  function titleShot() { show('shop'); clearGuest(true); rig.to('bench'); bench.leave(); }

  function setTool(id: ToolId) { if (id === 'heat' && !life.gear.includes('heatgun') || !isGadgetState(bench.state) && (id === 'meter' || id === 'iron')) return; bench.pick(id); ui.setTool(bench.tool); }
  function setPace(p: Pace) { clock.pace = p; audio.click(); if (coop.role === 'guest') coop.send({ t: 'do', what: 'pace', p }); }
  function goto(v: 'walk' | 'bench') {
    if (bench.busy) return;
    rig.to(v); ui.setView(v);
    if (v === 'walk') { bench.leave(); grabMouse(); } else { wantLock = false; input.unlock(); ui.setTool(bench.tool); ui.setPrompt('', ''); }
  }
  function closeUp() {
    if (rig.view === 'bench') { rig.to('close', bench.benchPoint()); ui.setView('close'); } else if (rig.view === 'close') { rig.to('bench'); ui.setView('bench'); }
  }

  function runTest() {
    if (test || bench.busy || rig.view === 'walk') return;
    if (isGadgetState(bench.state)) {
      if (!G.fitted(bench.state, 'lid') && G.def(bench.state).hazard) { ui.say('Not with the casing off. Close it first.'); return; }
      test = { t: 0, r: null }; audio.toggle(); others.view.lights(bench.state, true); ui.say(`${G.def(bench.state).main ? 'Switched on' : 'Plugged in and switched on'}.`); return;
    }
    test = { t: 0, r: M.testPhone(bench.state) };
    kit().setCable(true); audio.connector(); renderer.dirtyShadows(); ui.say('Plugged into the power meter.');
  }
  function tickTest(dt: number) {
    if (!test) return;
    const was = Math.floor(test.t * 5); test.t += dt; const now = Math.floor(test.t * 5), { r } = test, s = bench.state;
    if (now !== was && r) {
      const j = Math.random(), amps = r.charge === 'steady' ? 1.84 + j * 0.04 : r.charge === 'unstable' && Math.sin(now * 2.3) > 0.1 ? 0.12 + j * 0.31 : 0;
      kit().setMeter((5.06 - amps * 0.03 + j * 0.01).toFixed(2), amps.toFixed(2));
      if (now === 3 && r.boots) audio.buzz();
      if (r.charge === 'unstable' && now % 4 === 1) audio.connector();
    } else if (now !== was && isGadgetState(s) && G.test(s).on && now % 3 === 1) audio.roll(0.7);
    if (test.t < 3.4 * (1 - life.skills.reader * 0.3)) return;
    test = null; kit().setCable(false); kit().setMeter('--', '--'); renderer.dirtyShadows();
    const n = new Map<string, number>();
    for (const m of s.mistakes) n.set(M.MISTAKES[m], (n.get(M.MISTAKES[m]) ?? 0) + 1);
    let rows: [string, string, boolean][];
    if (isGadgetState(s)) { rows = G.test(s).rows; others.view.lights(s, false); const h = G.def(s).hazard; if (h && G.fine(s, h)) s.charged = true; } else rows = phoneRows(s, r!);
    tested = true; passed = works(); dirty = true; audio.chime(rows.every(q => q[2]));
    phase = 'paused';
    ui.report({ rows, suspects: life.skills.finder && !works() ? suspects(s) : null, issues: assemblyIssues(s), slips: [...n], spares: s.sparesUsed, minutes: Math.max(0, Math.floor(L.abs(clock.day, clock.minutes) - started)) });
  }
  function phoneRows(s: M.PhoneState, r: M.Reading): [string, string, boolean][] {
    const soft = M.todo(s.soft).map(t => t.sign).join('. '), cant = 'Can\'t test it', up = r.boots && !r.stuck;
    return [
      ['Power', !r.boots ? 'No response' : r.stuck ? 'Stuck on the logo' : r.steady ? 'Boots' : 'Boots, then restarts by itself', r.boots && !r.stuck && r.steady],
      ['Charging', { steady: 'Steady, 5.0 V at 1.85 A', unstable: 'Drops in and out, never above 0.45 A', none: 'No current drawn' }[r.charge], r.charge === 'steady'], ['Sound', r.sound ? 'Clear' : r.boots ? 'Silent' : cant, r.sound],
      ['Screen', !r.boots ? cant : r.screen ? 'Clear, touch works' : 'Cracked, part of it ignores touch', r.screen], ['Camera', !up ? cant : r.camera ? 'Sharp' : 'Black', r.camera], ['Vibration', !up ? cant : r.buzz ? 'Works' : 'Nothing', r.buzz],
      ['Software', !r.boots ? cant : soft || 'Fine', r.boots && !soft], ['Battery health', r.health == null ? 'Can\'t read it' : `${r.health}%`, (r.health ?? 0) >= 80],
    ];
  }

  // --- first person ---

  const onMat = () => items.phoneItem.where === 'bench', away = () => items.phoneItem.where === 'away';
  const lampFix = (box: ReturnType<typeof boxAt>): Fixture => ({ id: 'lamp', box, label: () => `Turn the bench lamp ${lampOn ? 'off' : 'on'}`, use: () => { lights2(!lampOn, tubeOn, true); audio.toggle(); } });
  shopPlace.fixtures = [
    { id: 'bench', get box() { const side = Math.abs(Math.sin(SEAT.yaw)) > 0.5, h = onMat() && isGadgetState(bench.state) ? GADGETS[bench.state.model].body.h * bench.k / 1000 : 0.06; return boxAt(SEAT.x, 0.9 + h / 2, SEAT.z, side ? 0.6 : 0.95, h + 0.06, side ? 0.95 : 0.6); }, label: () => onMat() ? canCarry(bench.state) ? `Work at the bench. R picks the ${thing()} up` : 'Work at the bench' : away() ? coop.seat ? 'Your bench. Take a job on the computer' : 'Nothing to repair yet' : `The bench needs the ${thing()} on the mat`, can: onMat, use: () => { if (onMat()) goto('bench'); else ui.say(away() ? 'Nothing to work on yet.' : `The ${thing()} is ${items.whereIs(items.phoneItem)}.`); } },
    lampFix(boxAt(-0.42, 1.0, -1.78, 0.2, 0.2, 0.2)), lampFix(boxAt(0.095, 1.46, -1.575, 0.22, 0.14, 0.22)),
    { id: 'switch', box: boxAt(0.5, 1.2, ROOM.z - 0.03, 0.14, 0.14, 0.08), label: () => `Turn the ceiling light ${tubeOn ? 'off' : 'on'}`, use: () => { lights2(lampOn, !tubeOn, true); audio.toggle(); } },
    { id: 'computer', box: boxAt(-2.0, 0.98, -0.35, 0.3, 0.46, 0.6), label: () => 'Use the computer', use: () => { open(); audio.click(); desktop.open(); } },
    { id: 'door', box: boxAt(1.15, 1.03, ROOM.z + 0.04, 0.94, 2.05, 0.14), label: () => 'Go out to the street', use: () => travel('street', 'shop') },
    { id: 'cabinet', get box() { return boxAt(ROOM.x1 - 0.2, 0.8, -0.35, 0.34, 1.1, 0.92); }, label: () => 'Open the parts cabinet', use: () => { open(); audio.lay(); ui.cabinet(life, st => { ui.hide(); resume(); takePart(st); }); } },
  ];
  const coffee: Fixture = {
    id: 'coffee', box: boxAt(ROOM.x0 + 0.14, 1.58, -1.25, 0.28, 0.36, 0.34), can: () => L.abs(clock.day, clock.minutes) >= life.coffeeAt,
    label: () => L.abs(clock.day, clock.minutes) >= life.coffeeAt ? 'Pour a coffee' : 'The coffee machine is heating up',
    use: () => { const now = L.abs(clock.day, clock.minutes); if (now < life.coffeeAt) return; life.coffeeAt = now + 120; life.water = Math.min(100, life.water + 18); life.empty = 0; audio.gulp(); dirty = true; },
  };
  const stool: Fixture = { id: 'chair', get box() { return chair.box; }, label: () => 'Sit down. Walk into the chair to roll it', use: () => { player.seated = true; Object.assign(player, { x: chair.x, z: chair.z, px: chair.x, pz: chair.z }); audio.lay(); } };
  street.fixtures.push(...street.doors.map((d): Fixture => ({ id: `n${d.n}`, box: boxAt(d.x, 1.1, d.side * 4.2, 1.1, 2.2, 0.35), can: () => !porch, label: () => porch ? porch.d === d && porch.stage === 'wait' ? 'Waiting at the door' : '' : `Knock at number ${d.n}`, use: () => knockOn(d) })));
  const passers = new Map<Walker, Fixture>();
  /** Everyone within reach in the street. */
  const strangers = () => crowd.filter(w => Math.hypot(w.x - player.x, w.z - player.z) < 3.2 && !(busyTill.get(w)! > clock.minutes)).map(w => {
    let f = passers.get(w);
    if (!f) passers.set(w, f = { id: 'passer', get box() { return boxAt(w.x, 0.95, w.z, 0.6, 1.9, 0.6); }, label: () => life.town?.[names.get(w)!] ? `Stop ${names.get(w)}` : 'Stop them and ask', use: () => stopSomeone(w) });
    return f;
  });
  const visitor: Fixture = { id: 'guest', get box() { return boxAt(guest!.w.x, 0.95, guest!.w.z, 0.55, 1.9, 0.55); }, label: () => guest!.visit.kind === 'pickup' ? guest!.busy ? `${guest!.busy} is with ${guest!.visit.job.who}` : `Hand ${guest!.visit.job.who} the ${noun(guest!.visit.job.model)}` : guest!.busy ? `${guest!.busy} is talking to ${guest!.visit.job.who}` : `Talk to ${guest!.visit.job.who}`, can: () => !guest?.busy, use: serve };
  const fixtures = () => here.id === 'street' ? [...strangers(), ...here.fixtures] : here.id !== 'shop' ? here.fixtures : [...(guest && guest.state !== 'out' ? [visitor] : []), ...here.fixtures, ...(player.seated ? [] : [stool]), ...(life.gear.includes('coffee') ? [coffee] : [])];

  const aim = { o: new THREE.Vector3(), d: new THREE.Vector3() };
  const takeAim = () => { aim.o.copy(rig.cam.position); if (poke) aim.d.set(poke.x / innerWidth * 2 - 1, 1 - poke.y / innerHeight * 2, 0.5).unproject(rig.cam).sub(aim.o).normalize(); else rig.cam.getWorldDirection(aim.d); };
  /** Where a finger just tapped. Unset, the middle of the screen counts. */
  let poke: { x: number; y: number } | null = null;
  function tap(x: number, y: number) {
    poke = { x, y }; lookAround(); interact(); poke = null;
  }

  function lookAround() {
    takeAim();
    if (!ui.touch && !input.locked && !looking) { ui.setPrompt('', 'Click to look around'); focus = here.id === 'shop' && !items.held ? items.focus(aim.o, aim.d, fixtures()) : focus; return; }
    const held = items.held;
    if (held) {
      const { p, surface } = items.dropPoint(aim.o, aim.d), mat = surface && overMat(p);
      ui.setPrompt('E', held.kind === 'phone' && mat ? `Lay the ${thing()} on the bench mat` : held.kind === 'bag' && mat && onMat() ? 'Open the bag on the bench' : surface ? `Put the ${items.name(held)} down` : `Drop the ${items.name(held)}`);
      focus = null; return;
    }
    focus = items.focus(aim.o, aim.d, fixtures(), here.colliders, here.id === 'shop', here.outdoors ? 2.4 : 1.75);
    if (!focus) ui.setPrompt('', '');
    else if (focus.k === 'item') ui.setPrompt('E', focus.item.kind === 'delivery' ? 'Unpack the delivery' : `Pick up the ${items.name(focus.item)}`);
    else ui.setPrompt(focus.f.can && !focus.f.can() ? '' : 'E', focus.f.label());
  }
  const overMat = (p: THREE.Vector3) => { const q = onBench(SEAT, p.x, p.z); return Math.abs(p.y - 0.9) < 0.03 && Math.abs(q.x) < 0.42 && Math.abs(q.z) < 0.28; };

  function putDown(force: boolean) {
    const i = items.held; if (!i) return;
    takeAim();
    const { p, surface } = items.dropPoint(aim.o, aim.d), done = () => { audio.lay(); dirty = true; items.moved = true; };
    if (force) p.copy(aim.o).addScaledVector(aim.d.setY(0).normalize(), 0.3).setY(1.2);
    else if (surface && overMat(p)) {
      if (i.kind === 'phone') { i.where = 'bench'; i.yaw = 0; done(); return; }
      if (i.kind === 'bag' && onMat()) {
        const n = bench.state.parts.filter(q => q.at === 'bench').length, kind = i.part ?? 'port', model = i.model ?? 'x1', grade = i.grade ?? 'original';
        if (model !== bench.state.model) { ui.say(`That's a ${full(model)} part. This is a ${full(bench.state.model)}.`); return; }
        const s = bench.state; items.remove(i);
        if (isGadgetState(s)) { G.addSpare(s, kind, grade, L.isDud(grade)); bench.refresh(); ui.say(`The new ${G.nameOf(s, kind)} is on the bench, on the left.`); done(); return; }
        M.addSpare(s, kind as M.SpareKind, kind === 'cover' || kind === 'screen' ? -205 : -112, kind === 'cover' || kind === 'screen' ? 20 : 24 + (n % 3) * 26, grade, L.isDud(grade)); bench.refresh();
        ui.say(`The new ${kind === 'buzzer' ? 'vibration motor' : kind} is on the mat, left of the phone.`); done(); return;
      }
    }
    items.drop(i, p, aim.o); dirty = true;
    if (i.kind === 'phone' && onShelf(i)) collect();
  }

  function interact() {
    if (items.held) { putDown(false); return; }
    if (!focus) return;
    if (focus.k === 'fixture') { focus.f.use(); return; }
    if (focus.item.kind === 'delivery') { unpack(focus.item); return; }
    focus.item.where = 'hand'; focus.item.yaw = focus.item.kind === 'phone' && focus.item.model && isGadget(focus.item.model) ? Math.PI : 0; audio.lay(); items.moved = true;
  }

  // --- input ---

  const touch = new Touch(document.getElementById('stage')!, document.getElementById('ui')!, {
    mode: () => phase !== 'play' ? null : rig.view === 'walk' ? 'walk' : 'bench',
    look: (dx, dy) => player.look(dx * 2.1, dy * 2.1, cfg.sensitivity, cfg.invertY),
    tap: (x, y) => { audio.unlock(); tap(x, y); },
    grab: (x, y) => { audio.unlock(); return !rig.moving && !test && bench.press(x, y); },
    work: (dx, dy, x, y) => { bench.cursor.set(x, y); bench.move(dx, dy); },
    letGo: () => bench.up(), still: () => bench.still, slide: (dx, dy) => rig.drag(dx, dy), zoom: k => rig.scale(k), tilt: (dx, dy) => rig.turn(dx, dy),
    closeUp: (x, y) => { if (bench.busy) return; bench.cursor.set(x, y); closeUp(); },
  });
  input.stick = touch.stick;
  function setTouch(on: boolean) {
    if (on === ui.touch) return;
    ui.setTouch(on); rig.touch = phones.finger = others.finger = on; if (!on) touch.clear();
    if (renderer.touch !== on) { renderer.touch = on; renderer.apply(cfg); }
  }
  // A phone stays a phone, whatever else is plugged in. Laptops with a touch screen follow the last thing used.
  input.phone = touch.mouse = isPhone();
  input.onKind = on => setTouch(on || input.phone);

  const overlay = () => ui.open === 'mates' && phase !== 'title' || ui.open === 'sheet' || ui.open === 'os' || ui.open === 'handset';
  input.onKey = (code, e) => {
    if ((code === 'Escape' || (code === 'Tab' && overlay())) && ui.open) { e.preventDefault(); if (overlay()) { handset.close(); ui.hide(); resume(); } else if (ui.open === 'pause') resume(); return; }
    if (phase !== 'play' || e.metaKey || e.ctrlKey) return;
    audio.unlock();
    if (code === 'Tab' || code === 'KeyI') { openBag(); return; }
    if (code === 'KeyP') { setPace(({ 0: 1, 1: 4, 4: 0 } as const)[clock.pace]); return; }
    if (code === 'KeyV' && coop.live && !bench.busy) { open(); together.talk(); return; }
    if (code === 'KeyH') { cfg.hints = !cfg.hints; storeSettings(cfg); return; }
    if (rig.view === 'walk') {
      if (code === 'KeyE') interact();
      else if (code === 'KeyG') putDown(true);
      else if (code === 'KeyU') usePhone();
      else if (code === 'KeyR') {
        if (items.held) items.held.yaw += Math.PI / 8; else pickPhone();
      } else if (code === 'Escape') pause();
      return;
    }
    const n = TOOLS.findIndex((_, i) => code === `Digit${i + 1}`);
    if (n >= 0) setTool(TOOLS[n].id);
    else if (code === 'KeyF') { if (!test) { bench.flip(); if (rig.view === 'close') closeUp(); } }
    else if (code === 'KeyU') usePhone();
    else if (code === 'KeyQ') bench.rotate(1);
    else if (code === 'KeyE') { if (bench.holding) bench.rotate(-1); else goto('walk'); }
    else if (code === 'Space') closeUp();
    else if (code === 'KeyT') runTest();
    else if (code === 'Escape') { if (bench.busy) bench.up(); else if (rig.view === 'close') closeUp(); else pause(); }
  };
  input.onMove = (dx, dy, x, y) => {
    bench.cursor.set(x, y);
    if (phase !== 'play') return;
    if (rig.view === 'walk') { if (input.locked || looking) player.look(dx, dy, cfg.sensitivity, cfg.invertY); return; }
    if (input.buttons.has(2) || input.buttons.has(1)) rig.turn(dx, dy);
    else bench.move(dx, dy);
  };
  input.onButton = (b, on) => {
    if (phase !== 'play') return;
    audio.unlock();
    if (rig.view === 'walk') {
      // If the browser refuses pointer lock, holding the button looks around instead.
      if (on && !input.locked) { looking = true; grabMouse(); } else if (!on) looking = false; else if (b === 0) interact();
      return;
    }
    if (b === 0 && !rig.moving && !test) on ? bench.down() : bench.up();
  };
  input.onWheel = d => {
    if (phase !== 'play') return;
    if (rig.view === 'walk') { if (items.held) items.held.yaw += d * Math.PI / 12; }
    else if (!bench.wheel(-d)) rig.zoom(d);
  };
  input.onLock = on => { if (on) { looking = false; if (!wantLock) input.unlock(); } else if (wantLock && phase === 'play' && rig.view === 'walk') pause(); };
  let resized = 0;
  addEventListener('resize', () => { clearTimeout(resized); resized = window.setTimeout(() => { renderer.apply(cfg); rig.resize(); }, ui.touch ? 120 : 0); });
  addEventListener('blur', () => touch.clear());
  document.addEventListener('visibilitychange', () => { if (document.hidden && coop.live) { touch.clear(); bench.up(); if (dirty) void save('auto'); return; } if (document.hidden && phase === 'play') { if (dirty) void save('auto'); pause(); } });
  player.onStep = () => audio.step();
  items.onLand = () => { audio.thud(); renderer.dirtyShadows(); };

  // --- frame ---

  function getUp() {
    // Step off in front of the stool, or wherever there is room.
    for (const a of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
      const x = chair.x - Math.sin(player.yaw + a) * 0.5, z = chair.z - Math.cos(player.yaw + a) * 0.5;
      if (x > ROOM.x0 + 0.25 && x < ROOM.x1 - 0.25 && Math.abs(z) < ROOM.z - 0.25 && !shop.colliders.some(b => b.y0 < 1.7 && b.y1 > 0.13 && x > b.x0 - 0.24 && x < b.x1 + 0.24 && z > b.z0 - 0.24 && z < b.z1 + 0.24)) { Object.assign(player, { x, z, px: x, pz: z }); break; }
    }
    player.seated = false;
  }
  let rollSound = 0;
  /** What goes on whether or not you are looking: the clock, the customers, the parcels. */
  function world(dt: number) { const min = clock.tick(dt); passTime(min); stepGuests(dt, min); }
  function step(dt: number) {
    mateStep(dt);
    if (phase !== 'play') { player.px = player.x; player.pz = player.z; if (speaker) { // keep them alive, and their face clear of the panel
        const w = speaker, k = Math.min(1, dt * 5), dy = Math.atan2(-(w.x - player.x), -(w.z - player.z)) - player.yaw, beside = ui.touch && innerWidth > innerHeight, to = Math.atan2(Math.sin(dy), Math.cos(dy)) - (beside ? 0.42 : 0); player.yaw += to * k; player.pitch += ((beside ? -0.06 : ui.touch ? -0.42 : -0.2) - player.pitch) * k; w.person.look = rig.cam.position;
        w.pause(0.05); w.step(dt); renderer.dirtyShadows(); } if (coop.live && phase === 'paused' && !coop.joining) world(dt); return; }
    world(dt); if (phase !== 'play') return;
    if (here.outdoors) { stepCrowd(dt); stepPorch(dt); if (phase !== 'play') return; }
    items.step(dt); tickTest(dt); if (phase !== 'play') return;
    const walking = rig.view === 'walk', low = L.shake(life);
    player.pace = 1 - low * 0.4; phones.shake = others.shake = low;
    if (player.seated && walking && (input.axis(['KeyS', 'KeyA'], ['KeyW', 'KeyD']) || input.held('KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown') || Math.hypot(input.stick.x, input.stick.y) > 0.3)) getUp();
    player.step(dt, walking ? input : null, here.colliders);
    if (here.id === 'shop') {
      const ox = chair.x, oz = chair.z;
      chair.step(dt, player, shop.colliders, player.seated);
      if (chair.moving) { items.moved = true; dirty = true; rollSound -= dt; if (rollSound <= 0) { rollSound = 0.06; audio.roll(Math.hypot(chair.x - ox, chair.z - oz) / dt); } }
    }
    if (here.outdoors && clock.minutes < 19 * 60) audio.bird(dt);
    if (!walking) {
      rig.pan(input.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']), input.axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']), dt);
      if (ui.touch && bench.holding) { // dragging a part to the edge brings more bench into view
        const { x, y } = bench.cursor, e = 56, side = (v: number, max: number) => v < e ? (v - e) / e : v > max - e ? (v - max + e) / e : 0;
        rig.pan(side(x, innerWidth) * 0.8, side(y, innerHeight - 50) * 0.8, dt);
      }
      if (!rig.moving && !test) bench.update(dt);
    }
    sinceSave += dt;
    if ((dirty && sinceSave > 20 || sinceSave > 90) && !bench.busy) void save('auto');
  }
  let lastMinute = -1;
  function draw(alpha: number, dt: number) {
    if (phase === 'play') renderer.pace(dt * 1000);
    rig.update(player, alpha, dt, cfg.headBob);
    renderer.focus(rig.view);
    items.place(rig.cam);
    if (phase === 'play') {
      if (rig.view === 'walk') lookAround();
      else {
        ui.cursor(bench.anchor.x, bench.anchor.y, rig.moving || test ? '' : bench.caption(), bench.gauge());
        renderer.dirtyShadows(); // the tool is always moving under the lamp
      }
      if (items.held || items.moved) { renderer.dirtyShadows(); items.moved = false; }
      ui.setHint(cfg.hints ? hint() : '');
      if (ui.touch) ui.setPad({ phone: rig.view === 'walk' && items.held?.kind === 'phone', held: rig.view === 'walk' && !!items.held, take: rig.view === 'walk' && !items.held && focus?.k === 'fixture' && focus.f.id === 'bench' && onMat() && canCarry(bench.state), spin: cfg.assist !== 'guided' ? bench.holding : false });
    }
    const m = Math.floor(clock.minutes);
    if (m !== lastMinute) {
      lastMinute = m; shop.setTime(clock.minutes); syncStaff();
      if (m % 3 === 0 || dt === 0) { here.light(clock.minutes); hallLight(); if (here.outdoors) renderer.dirtyShadows(); }
    }
    ui.setClock(clock.day, clock.text, clock.pace); ui.setLife(life);
    renderer.render(scene, rig.cam);
  }
  function hint() {
    if (Math.min(life.food, life.water) < 25) return L.count(life.bag) ? 'Press Tab and have something to eat or drink.' : clock.minutes < L.CLOSE ? 'You need food and water. The grocery is down the street, under the striped awning.' : 'The grocery is shut. There is tap water at home.';
    if (here.id === 'street') return clock.minutes >= 22 * 60 ? 'It\'s late. Home is the red door, number 12.' : 'Workshop: Refix sign. Grocery: striped awning, 8 to 21. Home: red door, number 12.' + (life.money < L.BROKE ? ' Short on money? Knock on a door or stop someone.' : '');
    if (here.id === 'market') return L.count(life.basket) ? 'Pay at the self checkout by the door.' : 'Pick what you need off the shelves.';
    if (here.id === 'home') return clock.minutes >= L.BED ? 'Go to bed to end the day.' : 'Tap water is free. The workshop is down the street.';
    if (clock.minutes >= 22 * 60 && rig.view === 'walk') return 'It\'s late. Lock up and head home.';
    if (guest?.state === 'wait' && !guest.busy && rig.view === 'walk') return guest.visit.kind === 'pickup' ? `${guest.visit.job.who} is here to pay. Hand the ${noun(guest.visit.job.model)} over.` : `${guest.visit.job.who} is waiting. Go and talk.`;
    if (items.held?.kind === 'phone') return finished() ? 'Fixed. Put it back on the intake shelf by the door.' : `Take it to the green mat on ${coop.seat ? 'your' : 'the'} bench.${isGadgetState(bench.state) ? '' : ' U switches the phone on in your hand.'}`;
    if (items.held?.kind === 'bag') return `Open it on the bench mat, next to the ${thing()}.`;
    if (items.list.some(i => i.kind === 'delivery') && rig.view === 'walk') return 'There\'s a delivery by the door to unpack.';
    const phone = items.phoneItem;
    if (!life.job || away()) return life.queue.length ? 'Nothing on your bench. Start a waiting job on the computer.' : clock.minutes < 18 * 60 ? 'Nothing to fix right now. Customers come in between 8 and 18.' : 'No more customers today. Restock, eat, and head home.';
    if (finished()) {
      if (onMat()) return rig.view === 'walk' ? `It works. Look at the bench, press R to pick the ${thing()} up and take it back to the intake shelf.` : `It works. Stand up and take the ${thing()} back to the intake shelf.`;
      return `The finished ${thing()} is ${items.whereIs(phone)}. Take it back to the intake shelf by the door.`;
    }
    if (!onMat()) return onShelf(phone) ? `${life.job.who}'s ${thing()} is on the intake shelf by the door. Bring it to the bench.` : `The ${thing()} is ${items.whereIs(phone)}. Take it to the green mat on the workbench.`;
    return rig.view === 'walk' ? `Look at the bench and press E to work on the ${thing()}.` : nextHint(bench.state, tested);
  }

  store = await openStore();
  fresh();
  if (isPhone()) { travelLight(); setTouch(true); }
  loadPeople().then(() => warm(PEOPLE[0].look)).catch(() => {});
  renderer.apply(cfg); audio.apply(cfg); rig.fov = cfg.fov; phones.showHands = others.showHands = cfg.hands; rig.resize();
  // Title backdrop: the bench with the phone laid out on it.
  loadWork(M.newPhone([])); items.phoneItem.where = 'bench'; titleShot(); rig.update(player, 1, 10, false); dirty = false;
  const loop = new Loop(step, draw);
  document.getElementById('boot')?.remove();
  await ui.title(!!(await store.info('auto')));
  const invite = cleanCode(new URLSearchParams(location.search).get('join') ?? '');
  if (invite) { history.replaceState(null, '', location.pathname); together.show(invite); }
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { refix: { Person, THREE, L, G, get bench() { return bench; }, coop, friends, together, loadWork, SEAT, GADGETS, get guest2() { return guest; }, arrive, collect, nightfall2: nightfall, rig, chair, places, travel, show, nightfall, desktop, passTime, serve, gain, rebuild, syncStaff, layOutPhone, clearBench, takePart, PEOPLE, N, street, names, stopSomeone, knockOn, get porch() { return porch; }, get guest() { return guest; }, get staff() { return staff; }, get crowd() { return crowd; }, get here() { return here; }, get life() { return life; }, player, items, clock, store, shop, loop, renderer, scene, cfg, M, ui, input, get phase() { return phase; }, save, load, goto, touch, get dirty() { return dirty; } } });
  loop.start();
}

start().catch(e => {
  console.error(e);
  const b = document.getElementById('boot');
  if (b) b.textContent = 'REFIX could not start. It needs a browser with WebGL 2 turned on.';
});
