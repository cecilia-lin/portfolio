import * as THREE from '../vendor/three/three.module.min.js';
import { config } from './config.mjs';
import { buildKeyboard, laptopPosition, laptopYaw } from './keyboard.mjs';

function lathe(kit, parent, name, profile, material, position) {
  const shape = kit.geometry(name, () => new THREE.LatheGeometry(profile.map(([radius, height]) => new THREE.Vector2(radius, height)), 48));
  const object = kit.mesh(parent, shape, material, position);
  object.name = name;
  return object;
}

function tableSlab(kit) {
  return kit.geometry('maple-slab', () => {
    const shape = new THREE.Shape();
    const w = 2.94, d = 0.84, r = 0.34;
    shape.moveTo(-w + r, -d);
    shape.lineTo(w - r, -d); shape.absarc(w - r, -d + r, r, -Math.PI / 2, 0);
    shape.lineTo(w, d - r); shape.absarc(w - r, d - r, r, 0, Math.PI / 2);
    shape.lineTo(-w + r, d); shape.absarc(-w + r, d - r, r, Math.PI / 2, Math.PI);
    shape.lineTo(-w, -d + r); shape.absarc(-w + r, -d + r, r, Math.PI, Math.PI * 1.5);
    const slab = new THREE.ExtrudeGeometry(shape, {depth: 0.10, bevelThickness: 0.05, bevelSize: 0.055, bevelSegments: 4, curveSegments: 5});
    return slab.rotateX(-Math.PI / 2).translate(0, -0.05, 0);
  });
}

export function createWorkspace(parent, kit) {
  const c = config.colors;
  const desk = new THREE.Group(); desk.name = 'Workspace'; parent.add(desk);
  const wood = kit.material('#ffffff'); wood.map = kit.texture('wood');
  if (!wood.map) wood.color.set(c.wood);
  kit.mesh(desk, tableSlab(kit), wood, [0, 1.84, 0.45]);
  for (const x of [-2.60, 2.60]) for (const z of [-0.17, 1.07]) {
    kit.cylinder(desk, 0.12, 0.14, 1.69, '#c89d75', [x, 0.895, z]);
  }
  const rugMaterial = kit.material(c.rug); rugMaterial.map = kit.texture('rug');
  const rug = lathe(kit, desk, 'BoundRug', [[0, 0], [3.10, 0], [3.19, 0.012],
    [3.21, 0.027], [3.19, 0.044], [3.12, 0.055], [0, 0.055]], rugMaterial, [0, 0.018, 0.30]);
  rug.scale.z = 0.65;
  const binding = kit.mesh(rug, kit.geometry('rug-stitch', () => new THREE.TorusGeometry(3.15, 0.014, 6, 96)), '#d9c4a7', [0, 0.046, 0]);
  binding.rotation.x = Math.PI / 2;
  const chair = new THREE.Group(); chair.name = 'Chair'; desk.add(chair);
  kit.box(chair, [1.15, 0.18, 0.97], 0.08, c.sage, [-0.65, 1.28, -0.70]);
  const back = kit.box(chair, [1.16, 1.35, 0.22], 0.10, c.sage, [-0.65, 1.98, -1.35]); back.rotation.x = -0.12;
  kit.cylinder(chair, 0.08, 0.10, 0.95, '#787975', [-0.65, 0.72, -0.72]);
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * 0.4;
    const x = -0.65 + Math.cos(angle) * 0.53, z = -0.72 + Math.sin(angle) * 0.53;
    kit.curve(chair, [[-0.65, 0.25, -0.72], [x, 0.15, z]], 0.045, '#777671');
    kit.ball(chair, [0.09, 0.09, 0.08], '#514e4b', [x, 0.12, z]);
  }
  const laptop = new THREE.Group();
  laptop.name = 'Laptop';
  laptop.position.set(...laptopPosition);
  laptop.rotation.y = laptopYaw;
  desk.add(laptop);
  const aluminum = kit.material('#bcbaba', { roughness: 0.48, metalness: 0.23 });
  kit.box(laptop, [1.50, 0.065, 0.94], 0.03, aluminum);
  kit.box(laptop, [1.34, 0.003, 0.477], 0.001, '#888887', [0, 0.0325, 0.056]);
  const updateKeys = buildKeyboard(laptop, kit);
  kit.box(laptop, [0.46, 0.010, 0.215], 0.004, '#959596', [0, 0.032, -0.306]);
  kit.box(laptop, [0.445, 0.011, 0.199], 0.004, '#b9b8b7', [0, 0.033, -0.306]);
  const hinge = kit.cylinder(laptop, 0.030, 0.030, 0.95, '#777574', [0, 0.045, 0.416]);
  hinge.rotation.z = Math.PI / 2;
  const lid = new THREE.Group();
  lid.position.set(0, 0.04, 0.44);
  lid.rotation.x = 0.31;
  laptop.add(lid);
  kit.box(lid, [1.50, 0.94, 0.055], 0.025, aluminum, [0, 0.47, 0]);
  kit.box(lid, [1.40, 0.84, 0.014], 0.006, '#454547', [0, 0.48, -0.031]);
  const screen = kit.box(lid, [1.34, 0.76, 0.008], 0.003, '#424c52', [0, 0.48, -0.04]);
  screen.name = 'LaptopScreen';

  const lamp = new THREE.Group();
  lamp.name = 'DeskLamp';
  lamp.position.set(2.35, config.tabletop, -0.05);
  desk.add(lamp);
  lathe(kit, lamp, 'LampFoot', [[0, 0], [0.23, 0], [0.25, 0.015], [0.24, 0.035],
    [0.17, 0.052], [0.145, 0.09], [0.11, 0.33], [0.067, 0.83]], '#f1d6aa', [0, 0, 0]);
  const shade = kit.material('#ffdfa0', { emissive: '#ffd088', emissiveIntensity: 0.30, roughness: 0.82 });
  lathe(kit, lamp, 'MushroomShade', [[0, 0], [0.37, 0], [0.438, 0.010], [0.449, 0.026],
    [0.443, 0.094], [0.419, 0.176], [0.365, 0.256], [0.295, 0.324],
    [0.212, 0.375], [0.109, 0.410], [0, 0.420]], shade, [0, 0.83, 0]);
  const glow = new THREE.PointLight('#ffdca7', 1.2, 2.4, 2);
  glow.position.set(0, 0.76, 0);
  lamp.add(glow);
  for (let i = 0; i < 3; i++) {
    const book = new THREE.Group();
    book.name = `Book${i + 1}`;
    book.position.set(2.50, 2.02 + i * 0.143, 0.89);
    book.rotation.y = (i - 1) * 0.045;
    desk.add(book);
    const cover = ['#d9987e', '#94a7ba', '#e7bb56'][i];
    kit.box(book, [0.64, 0.102, 0.405], 0.032, '#e9dcc8');
    for (const y of [-0.055, 0.055]) {
      kit.box(book, [0.67, 0.028, 0.435], 0.012, cover, [0, y, 0]);
    }
    kit.box(book, [0.067, 0.13, 0.43], 0.028, cover, [-0.30, 0, 0]);
  }

  const mug = new THREE.Group();
  mug.name = 'Coffee';
  mug.position.set(-2.57, config.tabletop, 0.12);
  desk.add(mug);
  const ceramic = kit.material('#f6e4cc', { roughness: 0.52 });
  lathe(kit, mug, 'CeramicCup', [[0, 0], [0.098, 0], [0.133, 0.012], [0.148, 0.048],
    [0.160, 0.300], [0.162, 0.340], [0.157, 0.350], [0.146, 0.351],
    [0.139, 0.344], [0.133, 0.285], [0, 0.280]], ceramic, [0, 0, 0]);
  kit.cylinder(mug, 0.140, 0.136, 0.009, '#614630', [0, 0.323, 0]);
  kit.curve(mug, [[-0.129, 0.295, 0.022], [-0.231, 0.300, 0.04],
    [-0.285, 0.235, 0.05], [-0.275, 0.156, 0.05], [-0.224, 0.100, 0.039],
    [-0.127, 0.100, 0.02]], 0.034, ceramic);
  const steam = Array.from({ length: 3 }, (_, i) => {
    const paint = kit.material(['#fff7e6', '#fdf1df', '#f8ecd7'][i], { transparent: true, opacity: 0.3, depthWrite: false });
    const wisp = kit.curve(mug, [[-0.07 + i * 0.07, 0.40, 0], [-0.10 + i * 0.07, 0.53, 0], [-0.03 + i * 0.07, 0.67, 0], [-0.06 + i * 0.07, 0.77, 0]], 0.012, paint);
    wisp.castShadow = false;
    return wisp;
  });
  const bubble = new THREE.Group(); bubble.name = 'ThoughtBubble'; bubble.position.set(0.55, 3.83, -0.75); desk.add(bubble);
  const bubblePaint = kit.material('#f8dfc6', { transparent: true, opacity: 0, depthWrite: false });
  const dotPaint = kit.material('#58414a', { transparent: true, opacity: 0, depthWrite: false });
  kit.ball(bubble, [0.50, 0.29, 0.15], bubblePaint);
  kit.ball(bubble, [0.24, 0.27, 0.14], bubblePaint, [-0.31, -0.01, 0]);
  kit.ball(bubble, [0.24, 0.27, 0.14], bubblePaint, [0.31, -0.01, 0]);
  kit.ball(bubble, [0.09, 0.09, 0.08], bubblePaint, [-0.35, -0.45, 0]);
  kit.ball(bubble, [0.055, 0.055, 0.05], bubblePaint, [-0.46, -0.63, 0]);
  const dots = [-0.20, 0, 0.20].map(x => kit.ball(bubble, [0.044, 0.044, 0.035], dotPaint, [x, 0, 0.155]));
  bubble.traverse(object => { if (object.isMesh) object.castShadow = false; });
  return { steam, bubble, bubblePaint, dotPaint, dots, updateKeys, screen };
}
