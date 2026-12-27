// The petrol station. The menus are set here and it is also on the coast map, just after the start.
// Local space: the wall faces -Z and runs from x = 0 to x = 15. Ground at y = 0.
import * as THREE from 'three';
import { mat4, join } from './props.js';
import { signQuad } from './signs.js';

const LIME = '#f3eee2';
const BLUE = '#1b4c9c';
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);

function building(p) {
  p.push(
    [box(15, 4.5, 5), LIME, mat4(7.5, 2.25, 2.5)],
    [box(15.06, 0.78, 5.06), BLUE, mat4(7.5, 0.39, 2.5)],
    [box(0.42, 3.75, 0.05), BLUE, mat4(0.19, 2.6, -0.02)],
    [box(0.05, 3.75, 0.42), BLUE, mat4(-0.02, 2.6, 0.19)],
    [box(15.3, 0.12, 5.3), '#e4dccb', mat4(7.5, 4.5, 2.5)],
    // rainwater pipe
    [cyl(0.05, 0.05, 4.3, 8), '#9a9c96', mat4(0.62, 2.2, -0.07, 0, 0, 0.012)],
    [cyl(0.07, 0.07, 0.06, 8), '#7d7f79', mat4(0.61, 1.4, -0.07)],
    [cyl(0.07, 0.07, 0.06, 8), '#7d7f79', mat4(0.63, 3.2, -0.07)],
  );
  // a row of roof tiles along the front and the side
  p.push([box(15.5, 0.09, 0.7), '#e4dccb', mat4(7.5, 4.6, -0.2)]);
  const tile = new THREE.CylinderGeometry(0.1, 0.115, 0.66, 8, 1);
  tile.rotateX(-Math.PI / 2 - 0.16);
  const tones = ['#b0603c', '#a4552f', '#bd7049', '#9c5232'];
  for (let i = 0; i < 74; i++)
    p.push([tile, tones[(i * 7) % 4], mat4(-0.2 + i * 0.212, 4.7 + ((i * 13) % 5) * 0.006, -0.28)]);
  // door with a fly curtain, window with blue shutters
  p.push(
    [box(1.15, 2.25, 0.06), '#17130f', mat4(8.1, 1.13, -0.02)],
    [box(1.4, 0.14, 0.1), BLUE, mat4(8.1, 2.32, -0.04)],
  );
  const strips = ['#c2402a', '#f0efe8', '#e0a11b', '#3f7a4c', '#1b4c9c'];
  for (let i = 0; i < 17; i++)
    p.push([
      box(0.045, 2.1, 0.012),
      strips[(i * 3) % 5],
      mat4(7.6 + i * 0.063, 1.19, -0.07 - (i % 3) * 0.012, 0, 0, ((i % 5) - 2) * 0.008),
    ]);
  p.push(
    [box(1.9, 1.3, 0.05), '#22303a', mat4(11, 1.85, -0.02)],
    [box(2.1, 0.12, 0.14), LIME, mat4(11, 1.16, -0.06)],
    [box(0.07, 1.3, 0.08), BLUE, mat4(11, 1.85, -0.03)],
    [box(0.5, 1.36, 0.06), BLUE, mat4(9.76, 1.85, -0.05, 0, 0.16)],
    [box(0.5, 1.36, 0.06), BLUE, mat4(12.24, 1.85, -0.05, 0, -0.1)],
    [cyl(0.02, 0.02, 0.5, 6), '#3a3d3c', mat4(8.1, 3.65, -0.25, 1.2)],
    [cyl(0.2, 0.06, 0.16, 12), '#e8ab1c', mat4(8.1, 3.68, -0.5)],
  );
}
function chair(p, x, z, ry) {
  const m = mat4(x, 0, z, 0, ry),
    w = '#eeede6',
    at = (g, ...a) => p.push([g, w, m.clone().multiply(mat4(...a))]);
  at(box(0.46, 0.04, 0.44), 0, 0.44, 0);
  at(box(0.44, 0.46, 0.035), 0, 0.68, -0.22, -0.16);
  for (const s of [-1, 1]) {
    at(box(0.045, 0.45, 0.05), s * 0.21, 0.22, 0.19, 0.06);
    at(box(0.045, 0.45, 0.05), s * 0.21, 0.22, -0.2, -0.1);
    at(box(0.05, 0.03, 0.42), s * 0.25, 0.64, 0);
    at(box(0.04, 0.2, 0.05), s * 0.25, 0.54, 0.18);
  }
}
function clutter(p) {
  // ice cream freezer, gas bottles, café table, tyres, a crate
  p.push(
    [box(1.3, 0.8, 0.68), '#eff0ec', mat4(13.4, 0.42, -0.6)],
    [box(1.32, 0.07, 0.7), BLUE, mat4(13.4, 0.85, -0.6)],
    [box(0.6, 0.02, 0.6), '#9fb6bf', mat4(13.1, 0.89, -0.6)],
  );
  for (const [i, j] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [2, 0],
  ]) {
    const x = 7.3 + i * 0.36,
      y = j * 0.66;
    p.push(
      [cyl(0.155, 0.155, 0.48, 12), '#d9701f', mat4(x, 0.29 + y, -0.32)],
      [
        new THREE.SphereGeometry(0.155, 12, 6, 0, 6.3, 0, 1.57),
        '#d9701f',
        mat4(x, 0.53 + y, -0.32, 0, 0, 0, 1, 0.5, 1),
      ],
      [cyl(0.09, 0.09, 0.07, 10, true), '#b4581a', mat4(x, 0.63 + y, -0.32)],
    );
  }
  p.push(
    [cyl(0.4, 0.4, 0.03, 20), '#eeede6', mat4(10.6, 0.72, -1.5)],
    [cyl(0.03, 0.03, 0.7, 6), '#cfcfc6', mat4(10.6, 0.36, -1.5)],
    [cyl(0.24, 0.26, 0.03, 14), '#cfcfc6', mat4(10.6, 0.02, -1.5)],
  );
  chair(p, 9.75, -1.55, 1.5);
  chair(p, 11.4, -1.35, -1.9);
  chair(p, 11.9, -2.7, 2.6);
  const tyre = new THREE.TorusGeometry(0.25, 0.11, 8, 18);
  tyre.rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) p.push([tyre, '#1b1c1d', mat4(5.9 + (i % 2) * 0.03, 0.11 + i * 0.2, -0.42)]);
  // cat, asleep
  p.push(
    [new THREE.SphereGeometry(0.17, 14, 9), '#2b2623', mat4(3.86, 0.12, -0.36, 0, 0.1, 0, 1.25, 0.74, 0.95)],
    [new THREE.SphereGeometry(0.1, 12, 8), '#2b2623', mat4(3.67, 0.15, -0.5)],
    [new THREE.SphereGeometry(0.05, 8, 6), '#e8e2d4', mat4(3.66, 0.125, -0.575)],
    [new THREE.ConeGeometry(0.036, 0.075, 4), '#2b2623', mat4(3.61, 0.25, -0.49, 0, 0.78, 0.16)],
    [new THREE.ConeGeometry(0.036, 0.075, 4), '#2b2623', mat4(3.73, 0.25, -0.49, 0, 0.78, -0.16)],
    [
      new THREE.TorusGeometry(0.17, 0.026, 6, 14, 2.6),
      '#2b2623',
      mat4(3.9, 0.035, -0.42, Math.PI / 2, 0, 3.4),
    ],
  );
}
function pump(p, x, z) {
  p.push(
    [box(0.72, 1.32, 0.46), '#f0efe8', mat4(x, 0.84, z)],
    [box(0.74, 0.42, 0.48), BLUE, mat4(x, 0.4, z)],
    [box(0.74, 0.26, 0.48), '#e8ab1c', mat4(x, 1.58, z)],
    [box(0.5, 0.3, 0.48), '#26302f', mat4(x, 1.2, z)],
    [box(0.34, 0.07, 0.485), '#7f9184', mat4(x, 1.27, z)],
    [box(0.34, 0.07, 0.485), '#7f9184', mat4(x, 1.15, z)],
    [box(0.1, 0.26, 0.12), '#1b1c1d', mat4(x + 0.42, 0.98, z)],
  );
  const hose = new THREE.TorusGeometry(0.34, 0.022, 6, 18, Math.PI);
  p.push([hose, '#1b1c1d', mat4(x + 0.4, 0.72, z + 0.02, 0, 1.2, Math.PI)]);
}

let cache = null;
// { body: geometry for the plain material, signs: [[geometry, matrix]] for the sign material }
export function station() {
  if (cache) return cache;
  const p = [];
  building(p);
  clutter(p);
  p.push(
    [box(4.4, 0.18, 1.2), '#c9c3b5', mat4(-6.5, 0.08, 4)],
    [box(4.44, 0.1, 1.24), '#e8ab1c', mat4(-6.5, 0.09, 4)],
  );
  pump(p, -7.5, 4);
  pump(p, -5.5, 4);
  p.push(
    [cyl(0.09, 0.09, 5.2, 10), '#c9cdcb', mat4(-11, 2.6, 6)],
    [box(1.9, 2.5, 0.16), '#c9cdcb', mat4(-11, 4.6, 6)],
  );
  const face = Math.PI;
  return (cache = {
    body: join(p),
    signs: [
      [signQuad('cafeDoor', 2.4, 0.66), mat4(8.1, 2.95, -0.03, 0, face)],
      [signQuad('open', 0.42, 0.23), mat4(8.15, 1.62, -0.13, 0, face, 0.06)],
      [signQuad('gelados', 1.1, 0.44), mat4(13.4, 0.42, -0.945, 0, face)],
      [signQuad('bifanas', 5.6, 2.24), mat4(4.4, 2.75, 5.04)],
      [signQuad('fuel', 1.8, 2.36), mat4(-11, 4.6, 5.9, 0, face)],
      [signQuad('fuel', 1.8, 2.36), mat4(-11, 4.6, 6.1)],
    ],
  });
}
