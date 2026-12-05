import * as THREE from '../vendor/three/three.module.min.js';
import { config } from './config.mjs';

export function createWorkspace(parent, kit) {
  const c = config.colors;
  const desk = new THREE.Group(); desk.name = 'Workspace'; parent.add(desk);
  const wood = kit.material('#ffffff'); wood.map = kit.texture('wood');
  if (!wood.map) wood.color.set(c.wood);
  kit.box(desk, [6, 0.20, 1.80], 0.09, wood, [0, 1.84, 0.45]);
  for (const x of [-2.60, 2.60]) for (const z of [-0.17, 1.07]) {
    kit.cylinder(desk, 0.12, 0.14, 1.69, '#c89d75', [x, 0.895, z]);
  }
  const rugMaterial = kit.material(c.rug); rugMaterial.map = kit.texture('rug');
  const rug = kit.cylinder(desk, 3.20, 3.20, 0.055, rugMaterial, [0, 0.045, 0.30]); rug.scale.z = 0.65;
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
  const laptop = new THREE.Group(); laptop.name = 'Laptop'; laptop.position.set(0.10, 1.98, 0.45); desk.add(laptop);
  kit.box(laptop, [1.50, 0.065, 0.94], 0.03, c.silver);
  kit.box(laptop, [1.26, 0.012, 0.45], 0.005, '#727774', [0, 0.04, -0.11]);
  // A single grooved keyboard avoids dozens of per-key draw calls.
  for (let row = 0; row < 4; row++) kit.box(laptop, [1.17, 0.008, 0.017], 0.003, '#abb0a9', [0, 0.05, -0.27 + row * 0.105]);
  kit.box(laptop, [0.43, 0.009, 0.21], 0.004, '#999d98', [0, 0.04, 0.27]);
  const lid = new THREE.Group(); lid.position.set(0, 0.04, 0.44); lid.rotation.x = 0.17; laptop.add(lid);
  kit.box(lid, [1.50, 0.94, 0.055], 0.025, c.silver, [0, 0.47, 0]);
  kit.box(lid, [1.34, 0.77, 0.012], 0.005, '#343e43', [0, 0.48, -0.035]);

  const lamp = new THREE.Group(); lamp.name = 'DeskLamp'; lamp.position.set(2.35, 1.94, -0.05); desk.add(lamp);
  kit.cylinder(lamp, 0.20, 0.25, 0.07, c.ivory, [0, 0.035, 0]);
  kit.cylinder(lamp, 0.07, 0.10, 0.81, c.ivory, [0, 0.43, 0]);
  const shadeMaterial = kit.material('#f9dfac', { emissive: '#f5ca76', emissiveIntensity: 0.24 });
  kit.mesh(lamp, kit.geometry('lamp-shade', () => new THREE.SphereGeometry(0.43, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)), shadeMaterial, [0, 0.85, 0]);
  const glow = new THREE.PointLight('#ffdca7', 1.2, 2.4, 2); glow.position.set(0, 0.76, 0); lamp.add(glow);
  for (let i = 0; i < 3; i++) {
    const book = new THREE.Group(); book.name = `Book${i + 1}`; book.position.set(2.35, 2.04 + i * 0.15, 0.89); book.rotation.y = (i - 1) * 0.05; desk.add(book);
    kit.box(book, [0.66, 0.14, 0.43], 0.035, ['#dcae9b', '#a7b7c7', '#e6c36d'][i]);
    kit.box(book, [0.48, 0.075, 0.012], 0.005, c.ivory, [0.03, 0, 0.218]);
  }
  const mug = new THREE.Group(); mug.name = 'Coffee'; mug.position.set(-2.40, 1.94, 0.16); desk.add(mug);
  kit.cylinder(mug, 0.16, 0.14, 0.34, c.ivory, [0, 0.17, 0]);
  kit.cylinder(mug, 0.135, 0.135, 0.008, '#694836', [0, 0.342, 0]);
  const handle = kit.mesh(mug, kit.geometry('mug-handle', () => new THREE.TorusGeometry(0.12, 0.035, 8, 18)), c.ivory, [-0.18, 0.18, 0]);
  handle.scale.x = 0.8;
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
  return { steam, bubble, bubblePaint, dotPaint, dots };
}
