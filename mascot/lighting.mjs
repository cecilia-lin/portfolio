import * as THREE from '../vendor/three/three.module.min.js';

// A small equirectangular light probe gives the headphones, eyes, and laptop
// broad studio reflections. The world behind the model stays transparent.
function studioReflections() {
  const width = 128, height = 64;
  const pixels = new Uint16Array(width * height * 4);
  const panels = [
    { direction: new THREE.Vector3(-2, 3, 2).normalize(), tint: [5.0, 4.3, 3.8], spread: 13 },
    { direction: new THREE.Vector3(3, 1, -2).normalize(), tint: [2.4, 2.5, 2.8], spread: 24 },
  ];
  const direction = new THREE.Vector3();
  for (let y = 0; y < height; y++) {
    const latitude = ((y + 0.5) / height - 0.5) * Math.PI;
    for (let x = 0; x < width; x++) {
      const longitude = ((x + 0.5) / width - 0.5) * 2 * Math.PI;
      direction.set(Math.cos(latitude) * Math.cos(longitude), Math.sin(latitude), Math.cos(latitude) * Math.sin(longitude));
      const index = 4 * (y * width + x);
      const ambient = 0.10 + 0.20 * Math.max(0, direction.y);
      const light = [ambient, ambient, ambient];
      for (const panel of panels) {
        const falloff = Math.exp((direction.dot(panel.direction) - 1) * panel.spread);
        panel.tint.forEach((tint, channel) => { light[channel] += tint * falloff; });
      }
      light.forEach((value, channel) => { pixels[index + channel] = THREE.DataUtils.toHalfFloat(value); });
      pixels[index + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  const texture = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function lightStudio(scene) {
  scene.environment = studioReflections();
  scene.environmentIntensity = 0.68;
  scene.add(new THREE.HemisphereLight('#ffeedb', '#a59a96', 0.97));
  const key = new THREE.DirectionalLight('#fff0d9', 2.65);
  key.position.set(-3, 7, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -4, right: 4, bottom: -4, top: 4, near: 0.1, far: 18 });
  key.shadow.normalBias = 0.013;
  key.shadow.bias = -0.00012;
  key.shadow.radius = 4;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#ffd6a8', 1.85);
  rim.position.set(2, 4, -3);
  scene.add(rim);
  const fill = new THREE.DirectionalLight('#d8e1fa', 0.66);
  fill.position.set(4, 2, 3);
  scene.add(fill);
  return () => {
    scene.environment.dispose();
    key.shadow.dispose();
  };
}
