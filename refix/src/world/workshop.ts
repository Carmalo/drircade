import * as THREE from 'three';
import { boxAt, type Box } from '../engine/collision.ts';
import { MAT, TIN, SCREW_LENGTHS } from '../repair/layout.ts';
import { StaticBuilder } from './builder.ts';
import type { Materials } from './materials.ts';
import { canvasTexture, type LiveTexture } from './textures.ts';

export const ROOM = { x: 2.3, z: 1.95, h: 2.6 };
/** World position of the spot where a phone sits on the bench mat. */
export const BENCH_SPOT = new THREE.Vector3(0.25, 0.905, -1.5);
const FONT = '"Geist Mono", ui-monospace, monospace';

export interface Workshop {
  group: THREE.Group;
  colliders: Box[];
  lamp: THREE.SpotLight;
  tube: THREE.SpotLight;
  setLamp(on: boolean): void;
  setTube(on: boolean): void;
  setTime(minutes: number): void;
  setMeter(volts: string, amps: string): void;
  setCable(plugged: boolean): void;
  setStock(n: number): void;
}

export function buildWorkshop(m: Materials): Workshop {
  const group = new THREE.Group(), b = new StaticBuilder(), colliders: Box[] = [];
  const solid = (x: number, y: number, z: number, w: number, h: number, d: number) => colliders.push(boxAt(x, y, z, w, h, d));
  const { x: X, z: Z, h: H } = ROOM;

  // Shell
  b.box(m.floor, [X * 2, 0.1, Z * 2], [0, -0.05, 0], { tile: 2.4 });
  b.box(m.ceiling, [X * 2, 0.1, Z * 2], [0, H + 0.05, 0]);
  b.box(m.wall, [X * 2 + 0.4, H, 0.2], [0, H / 2, -Z - 0.1], { tile: 1.9 });
  b.box(m.wall, [0.2, H, Z * 2], [X + 0.1, H / 2, 0], { tile: 1.9 });
  // West wall, with the opening for the high window
  b.box(m.wall, [0.2, 1.75, Z * 2], [-X - 0.1, 0.875, 0], { tile: 1.9 });
  b.box(m.wall, [0.2, 0.3, Z * 2], [-X - 0.1, H - 0.15, 0], { tile: 1.9 });
  b.box(m.wall, [0.2, 0.55, 1.35], [-X - 0.1, 2.025, -Z + 0.675], { tile: 1.9 });
  b.box(m.wall, [0.2, 0.55, 1.15], [-X - 0.1, 2.025, Z - 0.575], { tile: 1.9 });
  for (const z of [-0.6, 0.1, 0.8]) b.box(m.paint, [0.05, 0.55, 0.035], [-X - 0.06, 2.025, z]);
  for (const y of [1.765, 2.285]) b.box(m.paint, [0.05, 0.035, 1.4], [-X - 0.06, y, 0.1]);
  // South wall with the street door
  b.box(m.wall, [2.95, H, 0.2], [-X + 1.475, H / 2, Z + 0.1], { tile: 1.9 });
  b.box(m.wall, [0.65, H, 0.2], [X - 0.325, H / 2, Z + 0.1], { tile: 1.9 });
  b.box(m.wall, [1, H - 2.08, 0.2], [1.15, (H + 2.08) / 2, Z + 0.1], { tile: 1.9 });
  b.box(m.paint, [0.94, 2.05, 0.05], [1.15, 1.025, Z + 0.06]);
  b.box(m.steel, [0.94, 0.26, 0.01], [1.15, 0.15, Z + 0.032]);
  for (const x of [0.655, 1.645]) b.box(m.cabinet, [0.05, 2.1, 0.12], [x, 1.05, Z + 0.02]);
  b.box(m.cabinet, [1.04, 0.05, 0.12], [1.15, 2.1, Z + 0.02]);
  b.rod(m.steel, 0.011, [0.78, 1.02, Z - 0.03], [0.92, 1.02, Z - 0.03]);
  b.rod(m.steel, 0.011, [0.78, 1.02, Z - 0.03], [0.78, 1.02, Z + 0.04]);
  b.cyl(m.steel, 0.026, 0.012, [0.78, 1.02, Z + 0.028], { rot: [Math.PI / 2, 0, 0] });
  // Form-tie holes and pour lines on the concrete
  for (const x of [-1.75, -0.6, 0.6, 1.75]) for (const y of [0.45, 2.2]) b.cyl(m.black, 0.014, 0.004, [x, y, -Z + 0.001], { rot: [Math.PI / 2, 0, 0], seg: 12 });
  for (const z of [-1.2, 0, 1.2]) for (const y of [0.45, 1.45]) b.cyl(m.black, 0.014, 0.004, [X - 0.001, y, z], { rot: [0, 0, Math.PI / 2], seg: 12 });
  b.box(m.black, [X * 2, 0.006, 0.003], [0, 1.3, -Z]);
  b.box(m.black, [0.003, 0.006, Z * 2], [X, 1.3, 0]);
  colliders.push(
    { x0: -X - 1, x1: X + 1, y0: 0, y1: H, z0: -Z - 1, z1: -Z }, { x0: -X - 1, x1: X + 1, y0: 0, y1: H, z0: Z, z1: Z + 1 },
    { x0: -X - 1, x1: -X, y0: 0, y1: H, z0: -Z, z1: Z }, { x0: X, x1: X + 1, y0: 0, y1: H, z0: -Z, z1: Z },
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
  solid(bx, 0.45, bz, bw, 0.9, bd);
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
  const lamp = new THREE.SpotLight(0xfff3e4, 1.05, 4, 0.98, 0.55, 2);
  lamp.position.set(0.105, 1.43, -1.57);
  lamp.target.position.set(0.255, 0.9, -1.48);
  lamp.shadow.camera.near = 0.08; lamp.shadow.camera.far = 1.6;
  lamp.shadow.bias = -0.00012; lamp.shadow.normalBias = 0.0006; lamp.shadow.radius = 2.5;
  group.add(lamp, lamp.target);

  // Ceiling tube
  for (const x of [-0.45, 0.45]) b.rod(m.steel, 0.004, [x, H, 0.25], [x, 2.36, 0.25]);
  b.box(m.paint, [1.25, 0.05, 0.12], [0, 2.345, 0.25], { r: 0.008 });
  const tubeMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.16, 14).rotateZ(Math.PI / 2), m.tube);
  tubeMesh.position.set(0, 2.312, 0.25); group.add(tubeMesh);
  const tube = new THREE.SpotLight(0xe8edec, 15, 9, 1.32, 1, 1.7);
  tube.position.set(0, 2.3, 0.25); tube.target.position.set(0, 0, 0.2);
  tube.shadow.camera.near = 0.3; tube.shadow.camera.far = 4; tube.shadow.bias = -0.0006; tube.shadow.normalBias = 0.02; tube.shadow.radius = 5;
  group.add(tube, tube.target);
  const hemi = new THREE.HemisphereLight(0xc2c9c9, 0x6a6660, 1.1);
  group.add(hemi);

  // Computer desk, west wall
  const dx = -1.93, dz = -0.35;
  b.box(m.wood, [0.62, 0.03, 1.15], [dx - 0.04, 0.735, dz], { r: 0.005, tile: 0.5 });
  for (const sz of [-1, 1]) { b.box(m.paint, [0.5, 0.035, 0.04], [dx - 0.05, 0.7, dz + sz * 0.5]); for (const x of [-0.27, 0.19]) b.box(m.paint, [0.04, 0.7, 0.04], [dx + x, 0.35, dz + sz * 0.5]); }
  solid(dx - 0.04, 0.375, dz, 0.62, 0.75, 1.15);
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
  const glow = new THREE.PointLight(0x9fc4c2, 0.16, 2, 2); glow.position.set(dx + 0.15, 1.05, dz); group.add(glow);
  // Chair
  const cx = -1.3, cz = -0.3;
  b.cyl(m.black, 0.2, 0.05, [cx, 0.47, cz], { r2: 0.19, seg: 32 }); b.cyl(m.steel, 0.022, 0.4, [cx, 0.25, cz]);
  for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.3; b.rod(m.black, 0.014, [cx, 0.08, cz], [cx + Math.cos(a) * 0.23, 0.045, cz + Math.sin(a) * 0.23]); b.cyl(m.rubber, 0.025, 0.02, [cx + Math.cos(a) * 0.23, 0.025, cz + Math.sin(a) * 0.23], { rot: [Math.PI / 2, 0, a] }); }
  solid(cx, 0.25, cz, 0.38, 0.5, 0.38);

  // Parts cabinet, east wall
  const px = X - 0.17, pz = -0.35;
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
  const stock = canvasTexture(256, 64, g => drawLabel(g, 3));
  labels.set('port', stock);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.025), new THREE.MeshStandardMaterial({ map: stock, roughness: 0.8 }));
  tag.position.set(px - 0.0965, 1.139, pz - 0.07); tag.rotation.y = -Math.PI / 2; group.add(tag);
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

  // Bench kit: magnetic mat, screw tin, USB power meter, driver block
  const s = 0.001, o = BENCH_SPOT;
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
  b.rod(m.black, 0.002, [mx, o.y + 0.012, mz - 0.024], [mx, 0.905, -1.93]);
  b.box(m.wood, [0.17, 0.035, 0.05], [o.x + 0.27, o.y + 0.0175, o.z - 0.17], { r: 0.003, tile: 0.3 });
  for (let i = 0; i < 5; i++) { const x = o.x + 0.2 + i * 0.034; b.cyl(m.steel, 0.0016, 0.03, [x, o.y + 0.048, o.z - 0.17]); b.cyl([m.teal, m.black, m.black, m.teal, m.cabinet][i], 0.0045, 0.075, [x, o.y + 0.096, o.z - 0.17], { r2: 0.0052 }); }

  // Window: overcast sky behind frosted panes
  const sky = new THREE.MeshBasicMaterial({ color: 0x8fa3ad });
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.55), sky);
  pane.position.set(-X - 0.09, 2.025, 0.1); pane.rotation.y = Math.PI / 2; group.add(pane);
  const day = new THREE.PointLight(0xb4c8d2, 0.8, 5, 1.6); day.position.set(-X + 0.12, 2.0, 0.1); group.add(day);

  b.flush(group);
  let lampOn = true, tubeOn = true;
  const live: Workshop = {
    group, colliders, lamp, tube,
    setLamp(on) { lampOn = on; lamp.intensity = on ? 1.05 : 0; m.bulb.emissiveIntensity = on ? 5 : 0.02; },
    setTube(on) { tubeOn = on; tube.intensity = on ? 15 : 0; m.tube.emissiveIntensity = on ? 1.6 : 0.03; },
    setTime(min) {
      hourHand.rotation.z = -(min / 720) * Math.PI * 2; minHand.rotation.z = -((min % 60) / 60) * Math.PI * 2;
      const h = min / 60, k = Math.max(0, Math.min(1, Math.min((h - 6.5) / 2, (19.5 - h) / 2)));
      sky.color.setRGB(0.012 + 0.3 * k, 0.018 + 0.38 * k, 0.03 + 0.43 * k); day.intensity = 0.05 + 1.8 * k; hemi.intensity = 0.5 + 0.65 * k;
    },
    setMeter(v, a) { lcd.redraw(g => drawMeter(g, v, a)); },
    setCable(on) { plugged.visible = on; idle.visible = !on; },
    setStock(n) { stock.redraw(g => drawLabel(g, n)); },
  };
  live.setLamp(lampOn); live.setTube(tubeOn);
  return live;
}

function drawLabel(g: CanvasRenderingContext2D, n: number) {
  g.fillStyle = '#d9dfdf'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#172022'; g.font = `500 30px ${FONT}`;
  g.fillText('X1 port', 12, 42); g.textAlign = 'right'; g.fillText(`x${n}`, 244, 42); g.textAlign = 'left';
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
