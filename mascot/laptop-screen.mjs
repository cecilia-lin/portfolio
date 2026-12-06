import * as THREE from '../vendor/three/three.module.min.js';

// Composite the supplied homepage with a small live view of this scene. The
// nested display is hidden in the offscreen pass to avoid recursive rendering.
export function createLaptopScreen(model, renderer) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 432;
  const context = canvas.getContext('2d');
  const miniature = document.createElement('canvas');
  miniature.width = 240;
  miniature.height = 200;
  const miniatureContext = miniature.getContext('2d');
  if (!context || !miniatureContext) return { update() {}, dispose() {} };

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
  const geometry = new THREE.PlaneGeometry(1.34, 0.76);
  const display = new THREE.Mesh(geometry, material);
  display.position.set(0, 0.48, -0.045);
  display.rotation.y = Math.PI;
  display.visible = false;
  model.workspace.screen.parent.add(display);

  const target = new THREE.WebGLRenderTarget(miniature.width, miniature.height, {
    depthBuffer: true,
    stencilBuffer: false,
  });
  const pixels = new Uint8Array(miniature.width * miniature.height * 4);
  const imageData = miniatureContext.createImageData(miniature.width, miniature.height);
  const screenPosition = new THREE.Vector3();
  const viewDirection = new THREE.Vector3();
  const screenNormal = new THREE.Vector3();
  const screenRotation = new THREE.Quaternion();
  const camera = model.camera.clone();
  camera.left = -3.36;
  camera.right = 3.36;
  camera.top = 2.8;
  camera.bottom = -2.8;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  const screenshot = new Image();
  let ready = false;
  let disposed = false;
  let animationAvailable = true;
  let lastUpdate = -Infinity;
  function softenColors() {
    context.fillStyle = 'rgba(253, 249, 244, 0.22)';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  screenshot.onload = () => {
    if (disposed) return;
    context.drawImage(screenshot, 0, 0, canvas.width, canvas.height);
    softenColors();
    texture.needsUpdate = true;
    display.visible = true;
    ready = true;
  };
  screenshot.src = new URL('../images/screenshot.png', import.meta.url).href;

  function update(time) {
    if (!ready || !animationAvailable || time - lastUpdate < 0.2) return;
    display.updateWorldMatrix(true, false);
    display.getWorldPosition(screenPosition);
    display.getWorldQuaternion(screenRotation);
    screenNormal.set(0, 0, 1).applyQuaternion(screenRotation);
    viewDirection.setFromMatrixPosition(model.camera.matrixWorld).sub(screenPosition);
    if (screenNormal.dot(viewDirection) <= 0) return;
    lastUpdate = time;
    const previousTarget = renderer.getRenderTarget();
    display.visible = false;
    try {
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(model.scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, miniature.width, miniature.height, pixels);
    } catch {
      // Keep the screenshot visible if an offscreen render is unavailable.
      animationAvailable = false;
      return;
    } finally {
      renderer.setRenderTarget(previousTarget);
      display.visible = true;
    }
    const rowLength = miniature.width * 4;
    for (let row = 0; row < miniature.height; row++) {
      const source = (miniature.height - row - 1) * rowLength;
      imageData.data.set(pixels.subarray(source, source + rowLength), row * rowLength);
    }
    miniatureContext.putImageData(imageData, 0, 0);
    context.drawImage(screenshot, 0, 0, canvas.width, canvas.height);
    // The screenshot's hero art has a solid paper background.
    const x = 1515 / 2704 * canvas.width, y = 345 / 1442 * canvas.height;
    const width = 950 / 2704 * canvas.width, height = 780 / 1442 * canvas.height;
    context.fillStyle = '#fdf9f4';
    context.fillRect(x, y, width, height);
    context.drawImage(miniature, x, y, width, height);
    softenColors();
    texture.needsUpdate = true;
  }

  return {
    update,
    dispose() {
      disposed = true;
      screenshot.onload = null;
      display.removeFromParent();
      geometry.dispose();
      material.dispose();
      texture.dispose();
      target.dispose();
    },
  };
}
