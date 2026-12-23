import * as THREE from 'three';
import { boxAt, type Box } from '../engine/collision.ts';
import { MAT, TIN, SCREW_LENGTHS } from '../repair/layout.ts';
import type { GearId } from '../sim/life.ts';
import { dayK, type Lights } from './lights.ts';
import { StaticBuilder } from './builder.ts';
import type { SpareKind } from '../repair/model.ts';
import type { Materials } from './materials.ts';
import { canvasTexture, type LiveTexture } from './textures.ts';

/** Inside of the workshop. The east wall moves out when the shop is upgraded. */
export const ROOM = { x0: -2.3, x1: 2.3, z: 1.95, h: 2.6 };
const EAST = [2.3, 5.5, 8.7];
/** Where technicians stand, one per extra bench. */
export const STATIONS = [{ x: 4.15, z: -0.86 }, { x: 6.1, z: -0.86 }, { x: 7.75, z: -0.86 }];
/** World position of the spot where a phone sits on the bench mat. */
export const BENCH_SPOT = new THREE.Vector3(0.25, 0.905, -1.5);
const FONT = '"Geist Mono", ui-monospace, monospace';

export interface Workshop {
  group: THREE.Group;
  colliders: Box[];
  setLamp(on: boolean): void;
  setTube(on: boolean): void;
  setTime(minutes: number): void;
  /** Point the shared lights at this room. */
  light(minutes: number): void;
  setGear(own: GearId[]): void;
  kit: Kit;
  setStock(s: Record<SpareKind, number>): void;
  /** 0 shut, 1 wide open. */
  setDoor(k: number): void;
}

/** What lies on a bench for phones: magnetic mat, screw tin, USB power meter, driver block. Origin at the phone's spot. */
export interface Kit { group: THREE.Group; setMeter(volts: string, amps: string): void; setCable(plugged: boolean): void }
export function buildKit(m: Materials): Kit {
  const group = new THREE.Group(), b = new StaticBuilder(), s = 0.001, o = { x: 0, y: 0, z: 0 };
  const matTex = canvasTexture(880, 800, drawMat);
  const matMesh = new THREE.Mesh(new THREE.BoxGeometry(MAT.w * s, 0.002, MAT.l * s), [m.black, m.black, new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.85 }), m.black, m.black, m.black]);
  matMesh.position.set(o.x + MAT.x * s, o.y + 0.001, o.z + MAT.z * s); matMesh.receiveShadow = true; group.add(matMesh);
  b.box(m.steel, [TIN.w * s, 0.003, TIN.l * s], [o.x + TIN.x * s, o.y + 0.0015, o.z + TIN.z * s], { r: 0.001 });
  const cell = TIN.w / 4;
  for (let i = 0; i <= 4; i++) b.box(m.steel, [0.0012, 0.009, TIN.l * s], [o.x + (TIN.x - TIN.w / 2 + i * cell) * s, o.y + 0.0045, o.z + TIN.z * s]);
  for (const k of [-1, 1]) b.box(m.steel, [TIN.w * s, 0.009, 0.0012], [o.x + TIN.x * s, o.y + 0.0045, o.z + (TIN.z + k * TIN.l / 2) * s]);
  SCREW_LENGTHS.forEach((len, i) => { // spare screws lying in each compartment
    for (let j = 0; j < 14; j++) {
      const r = (n: number) => { const v = Math.sin((i * 31 + j * 7 + n) * 91.7) * 4375.5; return v - Math.floor(v); };
      b.cyl(m.steel, 0.0005, len * s, [o.x + (TIN.x - TIN.w / 2 + (i + 0.2 + r(1) * 0.6) * cell) * s, o.y + 0.0038 + r(4) * 0.001, o.z + (TIN.z + (r(2) - 0.5) * 24) * s], { rot: [Math.PI / 2, 0, r(3) * 6.3], r2: 0.0011, seg: 10 });
    }
  });
  const tinTex = canvasTexture(768, 80, g => {
    g.fillStyle = '#14191a'; g.fillRect(0, 0, 768, 80); g.fillStyle = '#cfd8d9'; g.font = `500 46px ${FONT}`; g.textAlign = 'center';
    SCREW_LENGTHS.forEach((l, i) => g.fillText(l.toFixed(1), 96 + i * 192, 56));
  });
  const tinTag = new THREE.Mesh(new THREE.PlaneGeometry(TIN.w * s, 0.01).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tinTex, roughness: 0.8 }));
  tinTag.position.set(o.x + TIN.x * s, o.y + 0.0006, o.z + (TIN.z + TIN.l / 2 + 7) * s); group.add(tinTag);

  const mz = o.z - 0.135, mx = o.x - 0.03;
  b.box(m.black, [0.074, 0.026, 0.05], [mx, o.y + 0.013, mz], { r: 0.004 });
  const lcd = canvasTexture(384, 192, g => drawMeter(g, '--', '--'));
  const lcdM = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.03).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xffffff, emissiveMap: lcd, emissiveIntensity: 0.8, roughness: 0.3 }));
  lcdM.position.set(mx, o.y + 0.0263, mz); group.add(lcdM);
  const cableMat = m.black;
  const cable = (pts: number[][]) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(o.x + p[0] * s, o.y + p[1] * s, o.z + p[2] * s))), 60, 0.0018, 10), cableMat);
  const idle = cable([[-68, 12, -135], [-95, 6, -134], [-150, 2.5, -128], [-205, 2.5, -138], [-215, 2.5, -168], [-180, 4, -176]]);
  const plugged = cable([[-68, 12, -135], [-95, 6, -134], [-112, 2.5, -90], [-108, 2.5, 20], [-90, 2.5, 100], [-35, 3, 122], [0, 4.2, 108], [0, 4.4, 92]]);
  const plug = (x: number, y: number, z: number, ry: number) => { const g = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.0055, 0.018), m.black); g.position.set(o.x + x * s, o.y + y * s, o.z + z * s); g.rotation.y = ry; return g; };
  idle.add(plug(-171, 4.5, -177, 1.5)); plugged.add(plug(0, 4.4, 87, 0));
  idle.castShadow = plugged.castShadow = true; plugged.visible = false;
  group.add(idle, plugged);
  b.rod(m.black, 0.002, [mx, o.y + 0.012, mz - 0.024], [mx, 0, -0.42]);
  b.box(m.wood, [0.17, 0.035, 0.05], [o.x + 0.27, o.y + 0.0175, o.z - 0.17], { r: 0.003, tile: 0.3 });
  for (let i = 0; i < 5; i++) { const x = o.x + 0.2 + i * 0.034; b.cyl(m.steel, 0.0016, 0.03, [x, o.y + 0.048, o.z - 0.17]); b.cyl([m.teal, m.black, m.black, m.teal, m.cabinet][i], 0.0045, 0.075, [x, o.y + 0.096, o.z - 0.17], { r2: 0.0052 }); }
  b.flush(group);
  return { group, setMeter(v, a) { lcd.redraw(g => drawMeter(g, v, a)); }, setCable(on) { plugged.visible = on; idle.visible = !on; } };
}

export interface Seat { x: number; y: number; z: number; yaw: number }
/** Where you work. The first player has the big bench, friends get a folding one each. */
export const seats = (tier: number): Seat[] => [{ x: 0.25, y: 0.905, z: -1.5, yaw: 0 }, { x: -1.5, y: 0.905, z: -1.59, yaw: 0 }, { x: -1.3, y: 0.905, z: 1.59, yaw: Math.PI }, { x: EAST[tier] - 0.36, y: 0.905, z: 0.78, yaw: -Math.PI / 2 }];
/** Your own bench. Camera, tools and items all follow it. */
export const SEAT: Seat = { ...seats(0)[0] };
/** Bench millimetres of a point in the room, for whoever sits at `at`. */
export const onBench = (at: Seat, x: number, z: number) => { const dx = x - at.x, dz = z - at.z, c = Math.cos(at.yaw), s = Math.sin(at.yaw); return { x: dx * c - dz * s, z: dx * s + dz * c }; };
/** And back: a spot next to a bench, in room coordinates. */
export const beside = (at: Seat, x: number, z: number) => { const c = Math.cos(at.yaw), s = Math.sin(at.yaw); return { x: at.x + x * c + z * s, z: at.z - x * s + z * c }; };

/** A folding bench for a friend. */
export function buildFolding(m: Materials, at: Seat, wide: number): { group: THREE.Group; box: Box; kit: Kit } {
  const group = new THREE.Group(), b = new StaticBuilder(), w = wide, d = 0.6, z = -0.04;
  b.box(m.wood, [w, 0.03, d], [0, -0.02, z], { r: 0.005, tile: 0.5 }); b.box(m.steel, [w + 0.006, 0.026, 0.01], [0, -0.02, z + d / 2 + 0.004], { tile: 0.16 }); b.box(m.esd, [0.74, 0.004, 0.42], [0.02, -0.0025, z + 0.02], { r: 0.002, tile: 0.07 });
  for (const s of [-1, 1]) { b.rod(m.steel, 0.012, [s * (w / 2 - 0.1), -0.04, z - d / 2 + 0.05], [s * (w / 2 - 0.1), -0.9, z + d / 2 - 0.05]); b.rod(m.steel, 0.012, [s * (w / 2 - 0.13), -0.04, z + d / 2 - 0.05], [s * (w / 2 - 0.13), -0.9, z - d / 2 + 0.05]); }
  b.rod(m.steel, 0.009, [-(w / 2 - 0.1), -0.45, z], [w / 2 - 0.1, -0.45, z]);
  b.cyl(m.black, 0.05, 0.02, [-w / 2 + 0.1, 0.005, z - 0.2], { seg: 28 }); b.rod(m.steel, 0.006, [-w / 2 + 0.1, 0.01, z - 0.2], [-w / 2 + 0.13, 0.46, z - 0.2]); b.rod(m.steel, 0.006, [-w / 2 + 0.13, 0.46, z - 0.2], [-0.16, 0.54, z - 0.1]); b.box(m.black, [0.24, 0.022, 0.07], [-0.12, 0.54, z - 0.08], { r: 0.008 }); b.box(m.tube, [0.2, 0.004, 0.045], [-0.12, 0.527, z - 0.08]);
  b.flush(group);
  const kit = buildKit(m); group.add(kit.group); group.position.set(at.x, at.y, at.z); group.rotation.y = at.yaw;
  const c = beside(at, 0, z), side = Math.abs(Math.sin(at.yaw)) > 0.5;
  return { group, kit, box: boxAt(c.x, 0.5, c.z, side ? d : w, 0.8, side ? w : d) };
}

export function buildWorkshop(m: Materials, L: Lights, tier = 0): Workshop {
  ROOM.x1 = EAST[tier];
  const group = new THREE.Group(), b = new StaticBuilder(), colliders: Box[] = [];
  const solid = (x: number, y: number, z: number, w: number, h: number, d: number) => colliders.push(boxAt(x, y, z, w, h, d));
  const { x1: E, z: Z, h: H } = ROOM, X = -ROOM.x0, W = E + X, MX = (E - X) / 2;

  // Shell
  b.box(m.floor, [W, 0.1, Z * 2], [MX, -0.05, 0], { tile: 2.4 });
  b.box(m.ceiling, [W, 0.1, Z * 2], [MX, H + 0.05, 0]);
  b.box(m.wall, [W + 0.4, H, 0.2], [MX, H / 2, -Z - 0.1], { tile: 1.9 });
  b.box(m.wall, [0.2, H, Z * 2], [E + 0.1, H / 2, 0], { tile: 1.9 });
  // West wall, with the opening for the high window
  b.box(m.wall, [0.2, 1.75, Z * 2], [-X - 0.1, 0.875, 0], { tile: 1.9 });
  b.box(m.wall, [0.2, 0.3, Z * 2], [-X - 0.1, H - 0.15, 0], { tile: 1.9 });
  b.box(m.wall, [0.2, 0.55, 1.35], [-X - 0.1, 2.025, -Z + 0.675], { tile: 1.9 });
  b.box(m.wall, [0.2, 0.55, 1.15], [-X - 0.1, 2.025, Z - 0.575], { tile: 1.9 });
  for (const z of [-0.6, 0.1, 0.8]) b.box(m.paint, [0.05, 0.55, 0.035], [-X - 0.06, 2.025, z]);
  for (const y of [1.765, 2.285]) b.box(m.paint, [0.05, 0.035, 1.4], [-X - 0.06, y, 0.1]);
  // South wall with the street door
  b.box(m.wall, [2.95, H, 0.2], [-X + 1.475, H / 2, Z + 0.1], { tile: 1.9 });
  b.box(m.wall, [E - 1.65, H, 0.2], [(E + 1.65) / 2, H / 2, Z + 0.1], { tile: 1.9 });
  b.box(m.wall, [1, H - 2.08, 0.2], [1.15, (H + 2.08) / 2, Z + 0.1], { tile: 1.9 });
  const leaf = new StaticBuilder(), door = new THREE.Group(); // hinged on the right, seen from inside
  leaf.box(m.paint, [0.94, 2.05, 0.05], [0.47, 1.025, 0]); leaf.box(m.steel, [0.94, 0.26, 0.01], [0.47, 0.15, -0.028], { tile: 0.16 });
  leaf.rod(m.steel, 0.011, [0.1, 1.02, -0.09], [0.24, 1.02, -0.09]); leaf.rod(m.steel, 0.011, [0.1, 1.02, -0.09], [0.1, 1.02, 0]); leaf.cyl(m.steel, 0.026, 0.012, [0.1, 1.02, -0.032], { rot: [Math.PI / 2, 0, 0] });
  const swing = new THREE.Group(); leaf.flush(swing); for (const o of swing.children) o.position.x = -0.94; for (const o of swing.children) o.updateMatrix();
  door.add(swing); door.position.set(1.62, 0, Z + 0.06); group.add(door);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ color: 0xffffff })); outside.position.set(1.15, 1.1, Z + 1); outside.rotation.y = Math.PI; group.add(outside);
  for (const x of [0.655, 1.645]) b.box(m.cabinet, [0.05, 2.1, 0.12], [x, 1.05, Z + 0.02]);
  b.box(m.cabinet, [1.04, 0.05, 0.12], [1.15, 2.1, Z + 0.02]);
  // Form-tie holes and pour lines on the concrete
  for (const x of [-1.75, -0.6, 0.6, 1.75]) for (const y of [0.45, 2.2]) b.cyl(m.black, 0.014, 0.004, [x, y, -Z + 0.001], { rot: [Math.PI / 2, 0, 0], seg: 12 });
  for (const z of [-1.2, 0, 1.2]) for (const y of [0.45, 1.45]) b.cyl(m.black, 0.014, 0.004, [E - 0.001, y, z], { rot: [0, 0, Math.PI / 2], seg: 12 });
  b.box(m.black, [W, 0.006, 0.003], [MX, 1.3, -Z]);
  b.box(m.black, [0.003, 0.006, Z * 2], [E, 1.3, 0]);
  colliders.push(
    { x0: -X - 1, x1: E + 1, y0: 0, y1: H, z0: -Z - 1, z1: -Z }, { x0: -X - 1, x1: E + 1, y0: 0, y1: H, z0: Z, z1: Z + 1 },
    { x0: -X - 1, x1: -X, y0: 0, y1: H, z0: -Z, z1: Z }, { x0: E, x1: E + 1, y0: 0, y1: H, z0: -Z, z1: Z },
  );

  // Workbench
  const bx = 0.25, bz = -1.56, bw = 1.9, bd = 0.76;
  b.box(m.wood, [bw, 0.04, bd], [bx, 0.88, bz], { r: 0.006, tile: 0.5 });
  b.box(m.steel, [bw + 0.006, 0.03, 0.012], [bx, 0.878, bz + bd / 2 + 0.004], { tile: 0.16 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(m.paint, [0.05, 0.84, 0.05], [bx + sx * (bw / 2 - 0.06), 0.44, bz + sz * (bd / 2 - 0.06)]);
    b.cyl(m.rubber, 0.032, 0.02, [bx + sx * (bw / 2 - 0.06), 0.01, bz + sz * (bd / 2 - 0.06)]);
  }
  for (const sz of [-1, 1]) b.box(m.paint, [bw - 0.12, 0.07, 0.03], [bx, 0.82, bz + sz * (bd / 2 - 0.06)]);
  b.box(m.steel, [bw - 0.1, 0.018, 0.5], [bx, 0.24, bz], { tile: 0.16 });
  b.box(m.esd, [0.78, 0.005, 0.44], [BENCH_SPOT.x + 0.02, 0.9025, BENCH_SPOT.z - 0.03], { r: 0.002, tile: 0.07 });
  solid(bx, 0.86, bz, bw, 0.08, bd); solid(bx, 0.35, bz - 0.02, bw - 0.1, 0.24, 0.5);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) solid(bx + sx * (bw / 2 - 0.06), 0.41, bz + sz * (bd / 2 - 0.06), 0.05, 0.82, 0.05);
  // Under the bench: a parts crate and an old power supply
  b.box(m.card, [0.42, 0.26, 0.34], [-0.25, 0.38, -1.58], { rot: [0, 0.06, 0] });
  b.box(m.cabinet, [0.3, 0.2, 0.3], [0.85, 0.35, -1.58], { r: 0.006 });
  b.box(m.black, [0.26, 0.15, 0.005], [0.85, 0.35, -1.428]);

  // Pegboard with hand tools
  b.box(m.paint, [1.5, 0.62, 0.018], [bx, 1.5, -Z + 0.03]);
  const pegs = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0032, 8), new THREE.MeshBasicMaterial({ color: 0x0b0c0d }), 35 * 14);
  const mt = new THREE.Matrix4();
  for (let i = 0; i < 35; i++) for (let j = 0; j < 14; j++) pegs.setMatrixAt(i * 14 + j, mt.makeTranslation(bx - 0.714 + i * 0.042, 1.227 + j * 0.042, -Z + 0.0395));
  group.add(pegs);
  const wz = -Z + 0.06;
  for (const [i, x] of [-0.36, -0.29, -0.22, -0.15].entries()) { // drivers, shortest last
    b.cyl(i % 2 ? m.teal : m.black, 0.012, 0.09, [x, 1.66, wz], { r2: 0.0135 });
    b.cyl(m.steel, 0.003, 0.11 - i * 0.012, [x, 1.565 + i * 0.006, wz]);
  }
  for (const x of [0, 0.09]) { // pliers
    for (const s of [-1, 1]) b.box(x ? m.teal : m.black, [0.014, 0.12, 0.012], [x + s * 0.017, 1.55, wz], { r: 0.004, rot: [0, 0, s * 0.14] });
    b.cyl(m.steel, 0.014, 0.014, [x, 1.625, wz], { rot: [Math.PI / 2, 0, 0] });
    b.box(m.steel, [0.017, 0.055, 0.01], [x, 1.655, wz], { r: 0.003 });
  }
  b.add(m.black, new THREE.TorusGeometry(0.075, 0.011, 8, 36), [0.78, 1.52, wz]); // coiled lead
  b.add(m.black, new THREE.TorusGeometry(0.066, 0.009, 8, 36), [0.782, 1.516, wz + 0.016]);
  b.box(m.steel, [0.3, 0.018, 0.004], [0.42, 1.67, wz - 0.012]); // rule
  b.box(m.black, [0.055, 0.11, 0.028], [0.36, 1.5, wz], { r: 0.006 }); // meter
  b.box(m.white, [0.041, 0.028, 0.002], [0.36, 1.53, wz + 0.0145]);
  b.cyl(m.cabinet, 0.013, 0.006, [0.36, 1.487, wz + 0.015], { rot: [Math.PI / 2, 0, 0] });

  // Lamp: weighted base, two arms, head over the mat
  const elbow: [number, number, number] = [-0.42, 1.36, -1.8], head: [number, number, number] = [0.08, 1.5, -1.58];
  b.cyl(m.black, 0.085, 0.03, [-0.42, 0.915, -1.78], { r2: 0.078, seg: 36 });
  b.rod(m.steel, 0.008, [-0.42, 0.93, -1.78], elbow);
  b.cyl(m.black, 0.018, 0.034, elbow, { rot: [Math.PI / 2, 0, 0] });
  b.rod(m.steel, 0.008, elbow, head);
  b.cyl(m.black, 0.018, 0.034, head, { rot: [Math.PI / 2, 0, 0] });
  const tilt: [number, number, number] = [0.12, 0, 0.24];
  b.add(m.black, new THREE.CylinderGeometry(0.035, 0.092, 0.085, 40, 1, true), [0.095, 1.455, -1.575], tilt);
  b.add(m.black, new THREE.CylinderGeometry(0.0345, 0.0345, 0.01, 30), [0.085, 1.497, -1.58], tilt);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 12), m.bulb);
  bulb.position.set(0.097, 1.447, -1.574); group.add(bulb);

  // Ceiling tube
  for (const x of [-0.45, 0.45]) b.rod(m.steel, 0.004, [x, H, 0.25], [x, 2.36, 0.25]);
  b.box(m.paint, [1.25, 0.05, 0.12], [0, 2.345, 0.25], { r: 0.008 });
  const tubeMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.16, 14).rotateZ(Math.PI / 2), m.tube);
  tubeMesh.position.set(0, 2.312, 0.25); group.add(tubeMesh);

  // Computer desk, west wall
  const dx = -1.93, dz = -0.35;
  b.box(m.wood, [0.62, 0.03, 1.15], [dx - 0.04, 0.735, dz], { r: 0.005, tile: 0.5 });
  for (const sz of [-1, 1]) { b.box(m.paint, [0.5, 0.035, 0.04], [dx - 0.05, 0.7, dz + sz * 0.5]); for (const x of [-0.27, 0.19]) b.box(m.paint, [0.04, 0.7, 0.04], [dx + x, 0.35, dz + sz * 0.5]); }
  solid(dx - 0.04, 0.72, dz, 0.62, 0.06, 1.15); solid(dx - 0.05, 0.2, dz + 0.3, 0.42, 0.4, 0.19); for (const sz of [-1, 1]) solid(dx - 0.05, 0.35, dz + sz * 0.5, 0.5, 0.7, 0.04);
  b.box(m.black, [0.05, 0.36, 0.57], [dx - 0.13, 1.03, dz], { r: 0.008 });
  b.box(m.black, [0.03, 0.14, 0.06], [dx - 0.17, 0.83, dz]);
  b.box(m.black, [0.18, 0.012, 0.24], [dx - 0.15, 0.757, dz], { r: 0.004 });
  solid(dx - 0.13, 0.98, dz, 0.07, 0.46, 0.57);
  b.box(m.cabinet, [0.15, 0.018, 0.4], [dx + 0.1, 0.76, dz], { r: 0.004 });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 13; c++) b.box(m.black, [0.026, 0.007, 0.0245], [dx + 0.053 + r * 0.0305, 0.771, dz - 0.176 + c * 0.0293]);
  b.box(m.black, [0.1, 0.028, 0.06], [dx + 0.1, 0.764, dz - 0.29], { r: 0.012 });
  b.box(m.paint, [0.42, 0.4, 0.19], [dx - 0.05, 0.2, dz + 0.3], { r: 0.006 });
  for (let i = 0; i < 6; i++) b.box(m.black, [0.003, 0.006, 0.13], [dx + 0.161, 0.1 + i * 0.016, dz + 0.3]);
  const screen = canvasTexture(1024, 640, drawServiceScreen);
  const mon = new THREE.Mesh(new THREE.PlaneGeometry(0.535, 0.325), new THREE.MeshStandardMaterial({ color: 0, roughness: 0.75, emissive: 0xffffff, emissiveMap: screen, emissiveIntensity: 1 }));
  mon.position.set(dx - 0.104, 1.032, dz); mon.rotation.y = Math.PI / 2; group.add(mon);
  // Parts cabinet, east wall
  const px = E - 0.17, pz = -0.35;
  b.box(m.cabinet, [0.3, 0.72, 0.92], [px, 0.36, pz], { r: 0.006 });
  for (const s of [-1, 1]) { b.box(m.paint, [0.012, 0.64, 0.43], [px - 0.153, 0.37, pz + s * 0.225]); b.box(m.steel, [0.02, 0.1, 0.012], [px - 0.17, 0.42, pz + s * 0.035]); }
  b.box(m.paint, [0.22, 0.56, 0.86], [px + 0.03, 1.0, pz], { r: 0.004 });
  const labels = new Map<string, LiveTexture>();
  const faces = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.074, 0.13), m.drawer, 42);
  for (let r = 0; r < 7; r++) for (let c = 0; c < 6; c++) {
    const y = 0.76 + r * 0.08, z = pz - 0.35 + c * 0.14;
    faces.setMatrixAt(r * 6 + c, mt.makeTranslation(px - 0.083, y, z));
    b.box(m.white, [0.006, 0.016, 0.05], [px - 0.092, y - 0.021, z]);
    b.box(m.black, [0.004, 0.062, 0.118], [px - 0.0795, y, z]);
  }
  group.add(faces);
  DRAWERS.forEach((k, i) => {
    const t = canvasTexture(256, 64, g => drawLabel(g, k, 0)); labels.set(k, t);
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.03), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
    tag.position.set(px - 0.0965, 1.139, pz - 0.35 + i * 0.14); tag.rotation.y = -Math.PI / 2; group.add(tag);
  });
  solid(px, 0.36, pz, 0.32, 0.72, 0.92); solid(px + 0.03, 1, pz, 0.24, 0.56, 0.86);

  // Intake shelf by the door
  b.box(m.steel, [0.62, 0.025, 0.32], [-0.35, 1.0, Z - 0.17], { r: 0.004, tile: 0.16 });
  for (const x of [-0.58, -0.12]) { b.box(m.paint, [0.025, 0.2, 0.025], [x, 0.9, Z - 0.02]); b.rod(m.paint, 0.009, [x, 0.99, Z - 0.28], [x, 0.81, Z - 0.02]); }
  solid(-0.35, 1.0, Z - 0.17, 0.62, 0.025, 0.32);
  const sign = canvasTexture(512, 128, g => {
    g.fillStyle = '#d3dadb'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#20272a'; g.font = `500 62px ${FONT}`; g.fillText('Intake', 34, 86);
  });
  const signM = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.07), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.7 }));
  signM.position.set(-0.35, 1.45, Z - 0.004); signM.rotation.y = Math.PI; group.add(signM);

  // Open shelving in the south-west corner
  for (const y of [0.18, 0.7, 1.22, 1.74]) { b.box(m.steel, [0.36, 0.02, 0.8], [-X + 0.2, y, Z - 0.45], { tile: 0.16 }); solid(-X + 0.2, y, Z - 0.45, 0.36, 0.02, 0.8); }
  for (const x of [-X + 0.035, -X + 0.365]) for (const z of [Z - 0.83, Z - 0.07]) b.box(m.paint, [0.025, 1.84, 0.025], [x, 0.92, z]);
  colliders.push({ x0: -X, x1: -X + 0.38, y0: 0.13, y1: 1.7, z0: Z - 0.86, z1: Z });
  for (const [y, z, w, h, mat] of [[0.19, 0.62, 0.3, 0.26, m.card], [0.19, 0.26, 0.28, 0.2, m.teal], [0.71, 0.6, 0.34, 0.3, m.black], [0.71, 0.22, 0.2, 0.34, m.card], [1.23, 0.66, 0.24, 0.16, m.cabinet], [1.23, 0.32, 0.32, 0.22, m.card]] as const)
    b.box(mat, [0.27, h, w], [-X + 0.2, y + h / 2, Z - z], { r: 0.004 });

  // Services: conduit, sockets, light switch, bin, extinguisher
  b.rod(m.steel, 0.011, [1.42, H, -Z + 0.02], [1.42, 1.12, -Z + 0.02]);
  b.rod(m.steel, 0.011, [-1.2, H - 0.12, -Z + 0.02], [1.42, H - 0.12, -Z + 0.02]);
  b.rod(m.steel, 0.011, [-1.2, H - 0.12, -Z + 0.02], [-1.2, 0.4, -Z + 0.02]);
  for (const [x, y] of [[1.42, 1.07], [-1.2, 0.36]]) { b.box(m.white, [0.15, 0.085, 0.03], [x, y, -Z + 0.016], { r: 0.005 }); for (const s of [-1, 1]) b.cyl(m.black, 0.02, 0.003, [x + s * 0.036, y, -Z + 0.0315], { rot: [Math.PI / 2, 0, 0] }); }
  b.box(m.white, [0.08, 0.08, 0.012], [0.5, 1.2, Z - 0.006], { r: 0.004 }); b.box(m.cabinet, [0.03, 0.045, 0.01], [0.5, 1.2, Z - 0.015]);
  b.cyl(m.black, 0.12, 0.34, [1.62, 0.17, -1.6], { r2: 0.15, seg: 28 }); solid(1.62, 0.17, -1.6, 0.28, 0.34, 0.28);

  // Wall clock
  b.cyl(m.black, 0.135, 0.03, [1.5, 1.95, -Z + 0.015], { rot: [Math.PI / 2, 0, 0], seg: 40 });
  const dial = canvasTexture(256, 256, g => {
    g.fillStyle = '#d9dfe0'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); g.strokeStyle = '#1b2022';
    for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, k = i % 5 ? 114 : 100; g.lineWidth = i % 5 ? 2 : 7; g.beginPath(); g.moveTo(128 + Math.sin(a) * k, 128 - Math.cos(a) * k); g.lineTo(128 + Math.sin(a) * 119, 128 - Math.cos(a) * 119); g.stroke(); }
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.124, 40), new THREE.MeshStandardMaterial({ map: dial, roughness: 0.5 }));
  face.position.set(1.5, 1.95, -Z + 0.0305); group.add(face);
  const hand = (w: number, l: number, o: number, mat: THREE.Material) => { const h = new THREE.Mesh(new THREE.BoxGeometry(w, l, 0.002).translate(0, l / 2 - 0.012, 0), mat); h.position.set(1.5, 1.95, -Z + o); group.add(h); return h; };
  const hourHand = hand(0.009, 0.075, 0.033, m.black), minHand = hand(0.006, 0.108, 0.036, m.teal);

  const kit = buildKit(m); kit.group.position.copy(BENCH_SPOT); group.add(kit.group);

  // Upgraded shop: the old east wall is knocked through, more benches go in behind it
  const extra: THREE.Material[] = [];
  if (tier > 0) {
    b.box(m.wall, [0.2, H, 0.42], [2.4, H / 2, -Z + 0.21], { tile: 1.9 }); b.box(m.wall, [0.2, H, 0.42], [2.4, H / 2, Z - 0.21], { tile: 1.9 }); b.box(m.steel, [0.2, 0.24, Z * 2], [2.4, H - 0.12, 0], { tile: 0.3 });
    solid(2.4, H / 2, -Z + 0.21, 0.2, H, 0.42); solid(2.4, H / 2, Z - 0.21, 0.2, H, 0.42);
    b.box(m.teal, [E - 2.5, 0.09, 0.004], [(E + 2.5) / 2, 1.42, -Z + 0.002]); b.box(m.teal, [0.004, 0.09, Z * 2], [E - 0.002, 1.42, 0]);
    for (const [i, s] of STATIONS.slice(0, tier === 1 ? 1 : 3).entries()) {
      const w = 1.4, z = -1.56;
      b.box(m.steel, [w, 0.035, 0.72], [s.x, 0.885, z], { r: 0.004, tile: 0.2 }); b.box(m.esd, [0.72, 0.005, 0.42], [s.x, 0.905, z + 0.04], { r: 0.002, tile: 0.07 }); solid(s.x, 0.86, z, w, 0.08, 0.72);
      for (const a of [-1, 1]) for (const c of [-1, 1]) { b.box(m.paint, [0.05, 0.87, 0.05], [s.x + a * (w / 2 - 0.05), 0.435, z + c * 0.3]); solid(s.x + a * (w / 2 - 0.05), 0.42, z + c * 0.3, 0.05, 0.84, 0.05); }
      b.box(m.cabinet, [0.4, 0.5, 0.5], [s.x + 0.4, 0.58, z], { r: 0.006 }); for (const y of [0.42, 0.58, 0.74]) b.box(m.black, [0.36, 0.004, 0.002], [s.x + 0.4, y, z + 0.251]);
      b.box(m.paint, [1.2, 0.5, 0.018], [s.x, 1.68, -Z + 0.03]); for (let k = 0; k < 5; k++) { b.cyl(k % 2 ? m.black : m.teal, 0.012, 0.09, [s.x - 0.4 + k * 0.07, 1.78, -Z + 0.06]); b.cyl(m.steel, 0.003, 0.1, [s.x - 0.4 + k * 0.07, 1.69, -Z + 0.06]); }
      b.box(m.black, [0.34, 0.22, 0.02], [s.x + 0.32, 1.68, -Z + 0.05], { r: 0.006 }); b.box(m.cabinet, [0.13, 0.07, 0.11], [s.x - 0.48, 0.94, z - 0.18], { r: 0.008 });
      b.cyl(m.black, 0.06, 0.025, [s.x + 0.5, 0.915, z - 0.22], { seg: 28 }); b.rod(m.steel, 0.007, [s.x + 0.5, 0.92, z - 0.22], [s.x + 0.44, 1.32, z - 0.2]); b.rod(m.steel, 0.007, [s.x + 0.44, 1.32, z - 0.2], [s.x + 0.16, 1.38, z - 0.04]); b.box(m.black, [0.22, 0.022, 0.06], [s.x + 0.1, 1.38, z - 0.01], { r: 0.006 }); b.box(m.tube, [0.19, 0.004, 0.04], [s.x + 0.1, 1.368, z - 0.01]);
      b.box(m.glass, [0.073, 0.008, 0.154], [s.x - 0.04, 0.912, z + 0.06], { r: 0.003, rot: [0, 0.12, 0] }); b.box(m.black, [0.1, 0.002, 0.09], [s.x + 0.17, 0.909, z + 0.06]);
      void i;
    }
    // Waiting area along the street side
    for (const x of tier === 1 ? [3.9] : [3.9, 5.7]) { b.box(m.black, [1.4, 0.06, 0.42], [x, 0.43, Z - 0.3], { r: 0.02 }); b.box(m.black, [1.4, 0.34, 0.05], [x, 0.72, Z - 0.1], { r: 0.02 }); for (const a of [-0.6, 0.6]) b.box(m.steel, [0.04, 0.42, 0.4], [x + a, 0.21, Z - 0.3], { tile: 0.2 }); solid(x, 0.45, Z - 0.28, 1.4, 0.9, 0.5); }
    b.cyl(m.wood, 0.24, 0.025, [4.9, 0.42, Z - 0.75], { seg: 36 }); b.cyl(m.black, 0.02, 0.4, [4.9, 0.21, Z - 0.75]); solid(4.9, 0.22, Z - 0.75, 0.36, 0.44, 0.36);
    for (const x of tier === 1 ? [3.9] : [3.9, 7]) { for (const a of [-0.45, 0.45]) b.rod(m.steel, 0.004, [x + a, H, 0.1], [x + a, 2.36, 0.1]); b.box(m.paint, [1.25, 0.05, 0.12], [x, 2.345, 0.1], { r: 0.008 }); const t = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.16, 14).rotateZ(Math.PI / 2), m.tube); t.position.set(x, 2.312, 0.1); group.add(t); }
    // Shelving for phones waiting their turn
    for (const y of [0.9, 1.25, 1.6]) { b.box(m.steel, [0.9, 0.02, 0.24], [E - 0.75, y, Z - 0.13], { tile: 0.2 }); for (let k = 0; k < 6; k++) if ((k * 7 + Math.round(y * 10)) % 3) b.box([m.black, m.teal, m.cabinet][k % 3], [0.075, 0.009, 0.15], [E - 1.12 + k * 0.145, y + 0.015, Z - 0.13], { r: 0.003 }); }
  }
  void extra;

  // Window: overcast sky behind frosted panes
  const sky = new THREE.MeshBasicMaterial({ color: 0x8fa3ad });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.55), sky);
  pane.position.set(-X - 0.09, 2.025, 0.1); pane.rotation.y = Math.PI / 2; group.add(pane);
  

  b.flush(group);
  let lampOn = true, tubeOn = true;
  // Things that turn up once they are bought
  const gear = new Map<GearId, THREE.Group>();
  const extraKit = (id: GearId, f: (g: StaticBuilder, own: THREE.Group) => void) => { const own = new THREE.Group(), k = new StaticBuilder(); f(k, own); k.flush(own); own.visible = false; group.add(own); gear.set(id, own); };
  extraKit('panel', k => { k.box(m.paint, [0.64, 0.03, 0.64], [0.7, H - 0.02, -0.5], { r: 0.006 }); k.box(m.tube, [0.6, 0.004, 0.6], [0.7, H - 0.037, -0.5]); });
  extraKit('coffee', k => {
    k.box(m.steel, [0.22, 0.02, 0.34], [-X + 0.12, 1.42, -1.25], { r: 0.003, tile: 0.2 }); k.box(m.black, [0.19, 0.3, 0.2], [-X + 0.12, 1.58, -1.25], { r: 0.012 });
    k.box(m.steel, [0.02, 0.1, 0.15], [-X + 0.222, 1.65, -1.25], { r: 0.004 }); k.cyl(m.white, 0.032, 0.07, [-X + 0.19, 1.47, -1.25]); k.cyl(m.teal, 0.012, 0.012, [-X + 0.236, 1.66, -1.29], { rot: [0, 0, Math.PI / 2] });
  });
  extraKit('plant', (k, own) => {
    k.cyl(m.white, 0.13, 0.26, [E - 0.24, 0.13, 0.42], { r2: 0.16, seg: 32 }); k.cyl(m.card, 0.012, 0.75, [E - 0.24, 0.55, 0.42]);
    const leaf = new THREE.SphereGeometry(0.1, 10, 6).scale(1, 0.06, 0.5).translate(0.11, 0, 0), green = new THREE.MeshStandardMaterial({ color: 0x2f5138, roughness: 0.35 });
    for (let i = 0; i < 17; i++) { const l = new THREE.Mesh(leaf, green); l.position.set(E - 0.24, 0.42 + i * 0.034, 0.42); l.rotation.set(0, i * 2.4, 0.5 - i * 0.012, 'YXZ'); l.castShadow = true; own.add(l); }
  });
  extraKit('poster', (k, own) => {
    k.box(m.black, [0.46, 0.62, 0.02], [-1.15, 1.6, Z - 0.012]);
    const art = canvasTexture(400, 560, g => { g.fillStyle = '#d9d2c0'; g.fillRect(0, 0, 400, 560); for (const [x, y, r, c] of [[200, 210, 128, '#3f6d6a'], [140, 300, 84, '#b7664a'], [268, 318, 62, '#d0a052']] as const) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.fillStyle = '#262a2b'; for (let i = 0; i < 5; i++) g.fillRect(60, 440 + i * 16, 280 - i * 34, 4); });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.58), new THREE.MeshStandardMaterial({ map: art, roughness: 0.7 })); p.position.set(-1.15, 1.6, Z - 0.0235); p.rotation.y = Math.PI; own.add(p);
  });
  extraKit('rug', (k, own) => {
    const t = canvasTexture(512, 340, g => { g.fillStyle = '#38484b'; g.fillRect(0, 0, 512, 340); g.strokeStyle = '#a7a08c'; g.lineWidth = 8; g.strokeRect(24, 24, 464, 292); g.fillStyle = '#7d5a48'; for (let i = 0; i < 9; i++) { g.save(); g.translate(64 + i * 48, 170); g.rotate(Math.PI / 4); g.fillRect(-22, -22, 44, 44); g.restore(); } for (let i = 0; i < 9000; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.07)'; g.fillRect(Math.random() * 512, Math.random() * 340, 2, 1); } });
    const r = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.012, 1.1), new THREE.MeshStandardMaterial({ map: t, roughness: 1 })); r.position.set(0.3, 0.006, -0.1); r.receiveShadow = true; own.add(r);
  });
  let bright = false;
  const live: Workshop = {
    group, colliders,
    light(min) {
      const k = dayK(min);
      L.reset();
      L.lamp.intensity = lampOn ? 1.05 : 0;
      L.key.position.set(0, 2.3, 0.25); L.key.target.position.set(0, 0, 0.2); L.key.color.setHex(0xe8edec); L.key.intensity = (tubeOn ? 15 : 0) + (bright ? 9 : 0);
      if (tier) { L.a.position.set(tier === 1 ? 3.9 : 5.6, 1.75, 0.1); L.a.color.setHex(0xe8edec); L.a.intensity = tubeOn ? (tier === 1 ? 6.5 : 13) : 0; }
      else { L.a.position.set(-1.78, 1.05, -0.35); L.a.color.setHex(0x9fc4c2); L.a.intensity = 0.16; }
      L.b.position.set(-X + 0.12, 2, 0.1); L.b.color.setHex(0xb4c8d2); L.b.intensity = 0.05 + 1.8 * k;
      L.hemi.color.setHex(0xc2c9c9); L.hemi.groundColor.setHex(0x6a6660); L.hemi.intensity = 0.4 + 0.5 * k + (bright ? 0.35 : 0) + (tubeOn ? 0.5 : 0);
    },
    setGear(own) { for (const [id, g] of gear) g.visible = own.includes(id); bright = own.includes('panel'); },
    setLamp(on) { lampOn = on; m.bulb.emissiveIntensity = on ? 5 : 0.02; },
    setTube(on) { tubeOn = on; m.tube.emissiveIntensity = on ? 1.6 : 0.03; },
    setTime(min) {
      hourHand.rotation.z = -(min / 720) * Math.PI * 2; minHand.rotation.z = -((min % 60) / 60) * Math.PI * 2;
      const k = dayK(min);
      sky.color.setRGB(0.012 + 0.3 * k, 0.018 + 0.38 * k, 0.03 + 0.43 * k); (outside.material as THREE.MeshBasicMaterial).color.setRGB(0.02 + 0.62 * k, 0.025 + 0.68 * k, 0.04 + 0.72 * k);
    },
    kit,
    setDoor(k) { door.rotation.y = k * 1.45; },
    setStock(s) { for (const k of DRAWERS) labels.get(k)!.redraw(g => drawLabel(g, k, s[k])); },
  };
  live.setLamp(lampOn); live.setTube(tubeOn);
  return live;
}

export const DRAWERS: SpareKind[] = ['port', 'battery', 'cover', 'speaker'];
function drawLabel(g: CanvasRenderingContext2D, k: string, n: number) {
  g.fillStyle = '#d9dfdf'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#172022'; g.font = `500 30px ${FONT}`;
  g.fillText(k, 12, 42); g.textAlign = 'right'; g.fillText(`x${n}`, 244, 42); g.textAlign = 'left';
}
function drawMeter(g: CanvasRenderingContext2D, v: string, a: string) {
  g.fillStyle = '#081213'; g.fillRect(0, 0, 384, 192); g.fillStyle = '#8fd0ca'; g.textAlign = 'right';
  g.font = `500 74px ${FONT}`; g.fillText(v, 300, 84); g.fillText(a, 300, 166);
  g.font = `400 40px ${FONT}`; g.fillStyle = '#4f7c79'; g.fillText('V', 352, 84); g.fillText('A', 352, 166);
}
function drawMat(g: CanvasRenderingContext2D) {
  g.fillStyle = '#1b2425'; g.fillRect(0, 0, 880, 800); g.lineWidth = 1.5;
  for (let i = 1; i < 11; i++) { g.strokeStyle = '#33484a'; g.beginPath(); g.moveTo(i * 80, 26); g.lineTo(i * 80, 774); g.stroke(); }
  for (let i = 1; i < 10; i++) { g.beginPath(); g.moveTo(26, i * 80); g.lineTo(854, i * 80); g.stroke(); }
  g.strokeStyle = '#56797a'; g.lineWidth = 3; g.strokeRect(26, 26, 828, 748);
}
/** What the workshop monitor shows from across the room. */
function drawServiceScreen(g: CanvasRenderingContext2D) {
  g.fillStyle = '#0f1516'; g.fillRect(0, 0, 1024, 640); g.fillStyle = '#1a2324'; g.fillRect(0, 0, 1024, 54);
  g.fillStyle = '#c9d4d5'; g.font = `500 25px ${FONT}`; g.fillText('Fieldnote', 28, 36); g.fillStyle = '#6f8586'; g.fillText('ORION X1 service sheet', 190, 36);
  g.strokeStyle = '#4f8f8b'; g.lineWidth = 3; g.strokeRect(70, 100, 230, 485); g.strokeRect(92, 330, 165, 170); g.strokeRect(92, 130, 186, 150);
  g.fillStyle = '#7fbdb8'; for (const [x, y] of [[88, 118], [282, 118], [88, 566], [282, 566], [170, 300], [235, 300], [110, 515], [240, 515], [110, 560]]) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
  g.fillStyle = '#2c3a3b'; for (let i = 0; i < 12; i++) g.fillRect(370, 112 + i * 40, [520, 470, 560, 300, 540, 500, 420, 570, 350, 510, 460, 240][i], 13);
}
