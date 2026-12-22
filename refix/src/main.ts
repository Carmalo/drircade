import * as THREE from 'three';
import { Audio } from './engine/audio.ts';
import { Clock, type Pace } from './engine/clock.ts';
import { boxAt } from './engine/collision.ts';
import { Input } from './engine/input.ts';
import { Loop } from './engine/loop.ts';
import { Renderer } from './engine/renderer.ts';
import { openStore, type SaveStore } from './engine/save.ts';
import { loadSettings, storeSettings } from './engine/settings.ts';
import { CameraRig } from './player/cameraRig.ts';
import { Player } from './player/player.ts';
import * as M from './repair/model.ts';
import { PhoneView } from './repair/phoneView.ts';
import { ToolRack, TOOLS, type ToolId } from './repair/tools.ts';
import { Workbench } from './repair/workbench.ts';
import { UI } from './ui/ui.ts';
import { Items, onShelf, startItems, type Fixture, type Focus, type Item } from './world/items.ts';
import { makeEnvironment, makeMaterials } from './world/materials.ts';
import { BENCH_SPOT, buildWorkshop, ROOM } from './world/workshop.ts';

interface SaveData {
  phone: M.PhoneState; items: Item[]; player: { x: number; z: number; yaw: number; pitch: number };
  clock: { day: number; minutes: number }; stock: number; lamp: boolean; tube: boolean; started: number; passed?: boolean;
}

async function start() {
  await Promise.race([Promise.all(['500 20px "Geist Mono"', '600 20px Geist'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  const host = document.getElementById('stage')!, cfg = loadSettings();
  const renderer = new Renderer(host), scene = new THREE.Scene(), mats = makeMaterials();
  scene.background = new THREE.Color(0x0b0d0e);
  scene.environment = makeEnvironment(renderer.gl);
  scene.environmentIntensity = 0.45;

  const audio = new Audio(cfg), clock = new Clock(), player = new Player(), rig = new CameraRig(), input = new Input(renderer.gl.domElement);
  const shop = buildWorkshop(mats), view = new PhoneView(mats), items = new Items(view.phone, mats, shop.colliders);
  renderer.castFrom(shop.lamp, shop.tube);
  scene.add(shop.group, items.root);

  let phase: 'title' | 'play' | 'paused' = 'title';
  let stock = 3, lampOn = true, tubeOn = true, started = 480, dirty = false, passed = false, sinceSave = 0, focus: Focus = null, looking = false, wantLock = false;
  let test: { t: number; r: M.Reading } | null = null;
  let store: SaveStore;

  const bench = new Workbench(view, new ToolRack(mats), rig.cam, audio, cfg, {
    say: (t, bad) => ui.say(t, bad),
    mistake: () => { dirty = true; },
    changed: () => { dirty = true; renderer.dirtyShadows(); },
  });
  bench.space.position.copy(BENCH_SPOT); bench.space.scale.setScalar(0.001); scene.add(bench.space);

  const ui = new UI(document.getElementById('ui')!, cfg, {
    tool: id => setTool(id), pace: setPace, test: runTest, stand: () => goto('walk'), close: closeUp,
    resume, newGame: () => { fresh(); begin(); void save('auto'); },
    load: slot => void load(slot), save: slot => save(slot, true), quit,
    freshUnit: () => { newUnit(); ui.hide(); resume(); ui.say('A fresh Orion X1 is on the intake shelf by the door.'); },
    settings: s => { storeSettings(s); renderer.apply(s); audio.apply(s); bench.applySettings(s); rig.fov = s.fov; },
    info: slot => store.info(slot), click: () => { audio.unlock(); audio.click(); }, overlayClosed: () => { ui.hide(); resume(); },
  });

  // --- state ---

  /** Charges, closed up, and the bench test has shown it. */
  const works = () => M.testPhone(bench.state).charge === 'steady' && !M.isOpen(bench.state);
  const finished = () => passed && works();

  function newUnit() {
    passed = false;
    bench.load(M.newPhone());
    const keep = items.list.filter(i => i.kind === 'mug' || i.kind === 'box');
    items.load([startItems()[0], ...keep]);
    stock = 3; shop.setStock(stock); started = clock.day * 1440 + clock.minutes; shop.setMeter('--', '--'); dirty = true; renderer.dirtyShadows();
  }
  function fresh() {
    clock.day = 1; clock.minutes = 480; clock.pace = 1;
    Object.assign(player, { x: 0.35, z: 0.55, px: 0.35, pz: 0.55, yaw: 0.08, pitch: -0.2 });
    items.load(startItems()); newUnit(); lights(true, true);
  }
  function lights(lamp: boolean, tube: boolean) { lampOn = lamp; tubeOn = tube; shop.setLamp(lamp); shop.setTube(tube); }

  function snapshot(): SaveData {
    return {
      phone: M.settle(bench.state), items: items.list.map(i => i.where === 'hand' ? { ...i, where: 'world', x: player.x, y: 0, z: player.z } : { ...i }),
      player: { x: player.x, z: player.z, yaw: player.yaw, pitch: player.pitch }, clock: { day: clock.day, minutes: clock.minutes }, stock, lamp: lampOn, tube: tubeOn, started, passed,
    };
  }
  async function save(slot: string, loud = false) {
    dirty = false; sinceSave = 0;
    try { await store.save(slot, snapshot(), { day: clock.day, minutes: Math.floor(clock.minutes) }); if (!loud) ui.flashSaved('Autosaved'); }
    catch (e) { if (loud) throw e; dirty = true; ui.say('Autosave failed. Your last good save is untouched.', true); }
  }
  async function load(slot: string) {
    const r = await store.load(slot);
    if (!r) { ui.say('That save can\'t be read.', true); return; }
    const d = r.data as SaveData;
    Object.assign(player, d.player, { px: d.player.x, pz: d.player.z }); Object.assign(clock, d.clock);
    bench.load(d.phone); items.load(d.items); stock = d.stock; started = d.started; passed = d.passed ?? works(); shop.setStock(stock); lights(d.lamp, d.tube);
    begin();
    if (r.fromBackup) ui.say('The latest save was damaged, so this is the one before it.', true);
  }

  function begin() { rig.to('walk'); bench.leave(); ui.setView('walk'); ui.setTool(bench.tool); ui.hide(); phase = 'play'; audio.unlock(); renderer.dirtyShadows(); grabMouse(); dirty = false; }
  function grabMouse() { if (rig.view === 'walk') { wantLock = true; void input.lock().then(ok => { if (!ok) looking = false; }); } }
  function resume() { ui.hide(); phase = 'play'; audio.unlock(); grabMouse(); }
  function pause() { if (phase !== 'play') return; bench.up(); phase = 'paused'; wantLock = false; input.unlock(); ui.pause(); if (dirty) void save('auto'); }
  function quit() { void save('auto').then(() => ui.title(true)); phase = 'title'; if (rig.view === 'walk') rig.to('bench'); bench.leave(); }

  function setTool(id: ToolId) { bench.pick(id); ui.setTool(bench.tool); }
  function setPace(p: Pace) { clock.pace = p; audio.click(); }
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
    test = { t: 0, r: M.testPhone(bench.state) };
    shop.setCable(true); audio.connector(); renderer.dirtyShadows(); ui.say('Plugged into the power meter.');
  }
  function tickTest(dt: number) {
    if (!test) return;
    const was = Math.floor(test.t * 5); test.t += dt; const now = Math.floor(test.t * 5), { r } = test;
    if (now !== was) {
      const j = Math.random(), amps = r.charge === 'steady' ? 1.84 + j * 0.04 : r.charge === 'unstable' && Math.sin(now * 2.3) > 0.1 ? 0.12 + j * 0.31 : 0;
      shop.setMeter((5.06 - amps * 0.03 + j * 0.01).toFixed(2), amps.toFixed(2));
      if (now === 3 && r.boots) audio.buzz();
      if (r.charge === 'unstable' && now % 4 === 1) audio.connector();
    }
    if (test.t < 3.4) return;
    test = null; shop.setCable(false); shop.setMeter('--', '--'); renderer.dirtyShadows(); audio.chime(r.charge === 'steady');
    const s = bench.state, n = new Map<string, number>();
    for (const m of s.mistakes) n.set(M.MISTAKES[m], (n.get(M.MISTAKES[m]) ?? 0) + 1);
    passed = works(); dirty = true;
    phase = 'paused';
    ui.report({ boots: r.boots, charge: { steady: 'Steady, 5.0 V at 1.85 A', unstable: 'Drops in and out, never above 0.45 A', none: 'No current drawn' }[r.charge], issues: M.assemblyIssues(s), slips: [...n], spares: s.sparesUsed, minutes: Math.floor(clock.day * 1440 + clock.minutes - started) });
  }

  // --- first person ---

  const onMat = () => items.phoneItem.where === 'bench';
  const fixtures: Fixture[] = [
    { id: 'bench', box: boxAt(BENCH_SPOT.x, 0.93, -1.5, 0.95, 0.12, 0.66), label: () => onMat() ? 'Work at the bench' : 'The bench needs a phone on the mat' },
    { id: 'lamp', box: boxAt(-0.42, 1.0, -1.78, 0.2, 0.2, 0.2), label: () => `Turn the bench lamp ${lampOn ? 'off' : 'on'}` },
    { id: 'lamp', box: boxAt(0.095, 1.46, -1.575, 0.22, 0.14, 0.22), label: () => `Turn the bench lamp ${lampOn ? 'off' : 'on'}` },
    { id: 'switch', box: boxAt(0.5, 1.2, ROOM.z - 0.03, 0.14, 0.14, 0.08), label: () => `Turn the ceiling light ${tubeOn ? 'off' : 'on'}` },
    { id: 'computer', box: boxAt(-2.0, 0.98, -0.35, 0.3, 0.46, 0.6), label: () => 'Read the service sheet' },
    { id: 'drawer', box: boxAt(ROOM.x - 0.27, 1.16, -0.42, 0.1, 0.1, 0.16), label: () => stock ? `Take a port assembly (${stock} left)` : 'Port assembly drawer is empty' },
    { id: 'cabinet', box: boxAt(ROOM.x - 0.2, 0.99, -0.35, 0.18, 0.6, 0.9), label: () => 'Parts cabinet. Orion X1 ports are in the labelled drawer' },
  ];
  const aim = { o: new THREE.Vector3(), d: new THREE.Vector3() };
  const takeAim = () => { aim.o.copy(rig.cam.position); rig.cam.getWorldDirection(aim.d); };

  function lookAround() {
    takeAim();
    const held = items.held;
    if (held) {
      const { p, surface } = items.dropPoint(aim.o, aim.d), mat = surface && overMat(p);
      ui.setPrompt('E', held.kind === 'phone' && mat ? 'Lay the phone on the bench mat' : held.kind === 'bag' && mat && onMat() ? 'Open the bag on the bench' : surface ? `Put the ${items.name(held)} down` : `Drop the ${items.name(held)}`);
      focus = null; return;
    }
    focus = items.focus(aim.o, aim.d, fixtures);
    if (!focus) ui.setPrompt('', '');
    else if (focus.k === 'item') ui.setPrompt('E', `Pick up the ${items.name(focus.item)}`);
    else { const act = !(focus.f.id === 'cabinet' || (focus.f.id === 'bench' && !onMat()) || (focus.f.id === 'drawer' && !stock)); ui.setPrompt(act ? 'E' : '', focus.f.label()); }
    if (!input.locked && !looking) ui.setPrompt('', 'Click to look around');
    else if (focus?.k === 'fixture' && focus.f.id === 'bench' && onMat() && M.canCarry(bench.state)) ui.setPrompt('E', 'Work at the bench. R picks the phone up');
  }
  const overMat = (p: THREE.Vector3) => Math.abs(p.y - 0.9) < 0.03 && Math.abs(p.x - BENCH_SPOT.x) < 0.4 && Math.abs(p.z - BENCH_SPOT.z) < 0.26;

  function putDown(force: boolean) {
    const i = items.held; if (!i) return;
    takeAim();
    const { p, surface } = items.dropPoint(aim.o, aim.d);
    if (force) p.copy(aim.o).addScaledVector(aim.d.setY(0).normalize(), 0.3).setY(1.2);
    else if (surface && overMat(p)) {
      if (i.kind === 'phone') { i.where = 'bench'; i.yaw = 0; done(); return; }
      if (i.kind === 'bag' && onMat()) { items.remove(i); M.addPort(bench.state, -112, 24 + (bench.state.parts.length - 4) * 26); bench.refresh(); ui.say('New port assembly is on the mat, left of the phone.'); done(); return; }
    }
    items.drop(i, p, aim.o); dirty = true;
    if (i.kind === 'phone' && finished() && onShelf(i)) { audio.chime(true); ui.say('Orion X1 repaired and back on the shelf. Nice work.'); }
    function done() { audio.lay(); dirty = true; items.moved = true; }
  }

  function interact() {
    if (items.held) { putDown(false); return; }
    if (!focus) return;
    if (focus.k === 'item') { focus.item.where = 'hand'; focus.item.yaw = 0; audio.lay(); items.moved = true; return; }
    switch (focus.f.id) {
      case 'bench': if (onMat()) goto('bench'); else ui.say(`The phone is ${items.whereIs(items.phoneItem)}.`); break;
      case 'lamp': lights(!lampOn, tubeOn); audio.toggle(); renderer.dirtyShadows(); break;
      case 'switch': lights(lampOn, !tubeOn); audio.toggle(); renderer.dirtyShadows(); break;
      case 'computer': phase = 'paused'; wantLock = false; input.unlock(); audio.click(); ui.serviceSheet(); break;
      case 'drawer':
        if (!stock) break;
        shop.setStock(--stock); items.add({ id: `bag-${Date.now()}`, kind: 'bag', where: 'hand', x: 0, y: 0, z: 0, yaw: 0 }); audio.lay(); dirty = true; break;
    }
  }

  // --- input ---

  input.onKey = (code, e) => {
    if (code === 'Escape' && ui.open) { if (ui.open === 'sheet') { ui.hide(); resume(); } else if (ui.open === 'pause') resume(); return; }
    if (phase !== 'play' || e.metaKey || e.ctrlKey) return;
    audio.unlock();
    if (code === 'KeyP') { setPace(({ 0: 1, 1: 4, 4: 0 } as const)[clock.pace]); return; }
    if (code === 'KeyH') { cfg.hints = !cfg.hints; storeSettings(cfg); return; }
    if (rig.view === 'walk') {
      if (code === 'KeyE') interact();
      else if (code === 'KeyG') putDown(true);
      else if (code === 'KeyR') {
        const f = focus;
        if (items.held) { items.held.yaw += Math.PI / 8; }
        else if (f?.k === 'fixture' && f.f.id === 'bench' && onMat() && M.canCarry(bench.state)) { items.phoneItem.where = 'hand'; audio.lay(); items.moved = true; dirty = true; }
      } else if (code === 'Escape') pause();
      return;
    }
    const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(code);
    if (n >= 0) setTool(TOOLS[n].id);
    else if (code === 'KeyQ') bench.rotate(1);
    else if (code === 'KeyE') { if (bench.holding) bench.rotate(-1); else goto('walk'); }
    else if (code === 'Space' || code === 'KeyF') closeUp();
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
  input.onLock = on => { if (on) looking = false; else if (wantLock && phase === 'play' && rig.view === 'walk') pause(); };
  addEventListener('resize', () => { renderer.apply(cfg); rig.resize(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && phase === 'play') { if (dirty) void save('auto'); pause(); } });
  player.onStep = () => audio.step();
  items.onLand = () => { audio.thud(); renderer.dirtyShadows(); };

  // --- frame ---

  function step(dt: number) {
    if (phase !== 'play') { player.px = player.x; player.pz = player.z; return; }
    clock.tick(dt); items.step(dt); tickTest(dt);
    const walking = rig.view === 'walk';
    player.step(dt, walking ? input : null, shop.colliders);
    if (!walking) {
      rig.pan(input.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']), input.axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']), dt);
      if (!rig.moving && !test) bench.update(dt);
    }
    sinceSave += dt;
    if (dirty && sinceSave > 20 && !bench.busy) void save('auto');
  }
  let lastMinute = -1;
  function draw(alpha: number, dt: number) {
    rig.update(player, alpha, dt, cfg.headBob);
    items.place(rig.cam);
    if (phase === 'play') {
      if (rig.view === 'walk') lookAround();
      else {
        ui.cursor(bench.anchor.x, bench.anchor.y, rig.moving || test ? '' : bench.caption(), bench.gauge());
        renderer.dirtyShadows(); // the tool is always moving under the lamp
      }
      if (items.held || items.moved) { renderer.dirtyShadows(); items.moved = false; }
      ui.setHint(cfg.hints && phase === 'play' ? hint() : '');
    }
    const m = Math.floor(clock.minutes);
    if (m !== lastMinute) { lastMinute = m; shop.setTime(clock.minutes); }
    ui.setClock(clock.day, clock.text, clock.pace);
    renderer.render(scene, rig.cam);
  }
  function hint() {
    if (items.held?.kind === 'phone') return finished() ? 'Fixed. Put it back on the intake shelf by the door.' : 'Take it to the green mat on the workbench.';
    if (items.held?.kind === 'bag') return 'Open it on the bench mat, next to the phone.';
    const phone = items.phoneItem;
    if (finished()) {
      if (onMat()) return rig.view === 'walk' ? 'It works. Look at the bench, press R to pick the phone up and take it back to the intake shelf.' : 'It works. Stand up and take the phone back to the intake shelf.';
      return onShelf(phone) ? 'That one is done. For another, get a fresh practice unit from the computer.' : `The finished Orion X1 is ${items.whereIs(phone)}. Take it back to the intake shelf by the door.`;
    }
    if (!onMat()) return onShelf(phone) ? 'There\'s an Orion X1 on the intake shelf by the door. It charges on and off.' : `The Orion X1 is ${items.whereIs(phone)}. Take it to the green mat on the workbench.`;
    const next = M.nextHint(bench.state);
    return rig.view === 'walk' ? 'Sit down at the bench to work on the phone.' : next;
  }

  store = await openStore();
  fresh();
  renderer.apply(cfg); audio.apply(cfg); rig.fov = cfg.fov; rig.resize();
  // Title backdrop: the bench with the phone laid out on it.
  items.phoneItem.where = 'bench'; rig.to('bench'); rig.update(player, 1, 10, false); bench.leave(); dirty = false;
  const loop = new Loop(step, draw);
  const touchOnly = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  document.getElementById('boot')?.remove();
  if (touchOnly) { document.getElementById('ui')!.innerHTML = '<div id="nope"><h1>REFIX</h1><p>This one needs a mouse and keyboard. Open it on a computer.</p></div>'; draw(1, 0); return; }
  await ui.title(!!(await store.info('auto')));
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { refix: { THREE, bench, rig, player, items, clock, store, shop, loop, renderer, scene, cfg, M, ui, input, get phase() { return phase; }, save, load, goto, get dirty() { return dirty; } } });
  loop.start();
}

start().catch(e => {
  console.error(e);
  const b = document.getElementById('boot');
  if (b) b.textContent = 'REFIX could not start. It needs a browser with WebGL 2 turned on.';
});
