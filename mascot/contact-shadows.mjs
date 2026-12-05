import * as THREE from '../vendor/three/three.module.min.js';
import { config } from './config.mjs';

/** Feather small contact patches into the receiving surface in one draw call. */
export function addContactShadows(root) {
  const side = 64;
  const pixels = new Uint8Array(side * side * 4).fill(255);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const u = (x + 0.5) * 2 / side - 1;
      const v = (y + 0.5) * 2 / side - 1;
      const coverage = Math.max(0, 1 - u * u - v * v);
      pixels[(y * side + x) * 4 + 3] = Math.round(255 * coverage * coverage);
    }
  }
  const falloff = new THREE.DataTexture(pixels, side, side, THREE.RGBAFormat);
  falloff.magFilter = THREE.LinearFilter;
  falloff.minFilter = THREE.LinearMipmapLinearFilter;
  falloff.generateMipmaps = true;
  falloff.needsUpdate = true;

  const tabletop = config.tabletop + 0.003;
  const rugTop = 0.076;
  // Each footprint supplies its center and the full width/depth of the soft ellipse.
  const footprints = [
    { x: 0.04, y: 0.002, z: 0.36, width: 7.55, depth: 4.93 }, // rug on the floor
    { x: -0.65, y: rugTop, z: -0.72, width: 1.70, depth: 1.46 }, // chair base
  ];
  for (const x of [-2.60, 2.60]) {
    for (const z of [-0.17, 1.07]) {
      footprints.push({ x, y: rugTop, z, width: 0.59, depth: 0.53 });
    }
  }
  for (const name of ['CatGray', 'CatTabby', 'CatGolden']) {
    const cat = root.getObjectByName(name);
    const { x, z } = cat.position;
    const scale = cat.scale.x;
    footprints.push({
      x, z: z + 0.05 * scale, y: name === 'CatGolden' ? rugTop : tabletop,
      width: 1.58 * scale, depth: 1.16 * scale,
    });
  }
  const mug = root.getObjectByName('Coffee').position;
  footprints.push({ x: mug.x, y: tabletop, z: mug.z, width: 0.57, depth: 0.48 });

  const material = new THREE.MeshBasicMaterial({
    color: '#4c3c34', map: falloff, transparent: true, opacity: 0.27,
    depthWrite: false, toneMapped: false,
  });
  const geometry = new THREE.PlaneGeometry(1, 1);
  const decals = new THREE.InstancedMesh(geometry, material, footprints.length);
  decals.name = 'ContactShadows';
  const placement = new THREE.Object3D();
  placement.rotation.x = -Math.PI / 2;
  footprints.forEach(({ x, y, z, width, depth }, i) => {
    placement.position.set(x, y, z);
    placement.scale.set(width, depth, 1);
    placement.updateMatrix();
    decals.setMatrixAt(i, placement.matrix);
  });
  decals.instanceMatrix.needsUpdate = true;
  root.add(decals);
  return () => {
    decals.removeFromParent();
    decals.dispose();
    geometry.dispose();
    material.dispose();
    falloff.dispose();
  };
}
