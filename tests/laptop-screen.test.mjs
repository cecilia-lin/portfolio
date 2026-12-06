import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.module.min.js';
import { createLaptopScreen } from '../mascot/laptop-screen.mjs';

test('laptop display animates at a limited rate and restores the render target', t => {
  const originalDocument = globalThis.document;
  const originalImage = globalThis.Image;
  const images = [];
  globalThis.document = {
    createElement() {
      return {
        getContext() {
          return {
            drawImage() {}, fillRect() {}, putImageData() {},
            createImageData(width, height) { return { data: new Uint8ClampedArray(width * height * 4) }; },
          };
        },
      };
    },
  };
  globalThis.Image = class { constructor() { images.push(this); } };
  t.after(() => { globalThis.document = originalDocument; globalThis.Image = originalImage; });

  const parent = new THREE.Group();
  const screen = new THREE.Object3D();
  parent.add(screen);
  const model = { scene: new THREE.Scene(), camera: new THREE.OrthographicCamera(), workspace: { screen } };
  model.camera.position.z = -10;
  model.camera.updateMatrixWorld();
  let currentTarget = null;
  let reads = 0;
  const renderer = {
    getRenderTarget: () => currentTarget,
    setRenderTarget(value) { currentTarget = value; },
    clear() {},
    render() {},
    readRenderTargetPixels() { reads++; },
  };
  const display = createLaptopScreen(model, renderer);
  t.after(() => display.dispose());
  display.update(0);
  assert.equal(reads, 0, 'wait for the screenshot');
  images[0].onload();
  display.update(0);
  display.update(0.1);
  assert.equal(reads, 1);
  assert.equal(currentTarget, null);
  display.update(0.21);
  assert.equal(reads, 2);
  model.camera.position.z = 10;
  model.camera.updateMatrixWorld();
  display.update(1);
  assert.equal(reads, 2, 'skip the miniature when the display faces away');
});
