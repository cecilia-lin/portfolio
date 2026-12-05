import { mountMascot } from './controller.mjs';

const host = document.querySelector('[data-mascot]');
if (host) mountMascot(host, async () => {
  // Three.js and all procedural geometry wait until this hero is visible.
  const [{ createScene }, THREE, { config }, { createCursorAttention, damp, eyeTarget }] = await Promise.all([
    import('./scene.mjs'), import('../vendor/three/three.module.min.js'),
    import('./config.mjs'), import('./animation.mjs'),
  ]);
  return canvas => {
    const model = createScene();
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, config.maxPixelRatio));
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    } catch (error) { model.dispose(); renderer?.dispose(); throw error; }
    const attention = createCursorAttention();
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let elapsed = 0, previous = null, offset = 0, active = false;
    const render = () => renderer.render(model.scene, model.camera);
    const frame = now => {
      const delta = previous === null ? 0 : Math.min((now - previous) / 1000, 0.06);
      previous = now; elapsed += delta;
      let target = 0;
      const cursorX = attention.targetX(now);
      if (cursorX !== null) {
        const rect = canvas.getBoundingClientRect();
        const eyeX = rect.left + (model.projectEyes().x + 1) * rect.width / 2;
        target = eyeTarget(cursorX, eyeX, window.innerWidth);
      }
      offset = damp(offset, target, delta);
      model.update(elapsed, offset);
      render();
    };
    return {
      render,
      resize() {
        const { width, height } = host.getBoundingClientRect();
        renderer.setSize(Math.max(1, width), Math.max(1, height), false);
        model.resize(Math.max(1, width) / Math.max(1, height)); render();
      },
      pointer(x, y) {
        if (x === null) attention.reset();
        else attention.move(x, y, performance.now());
      },
      pet(index) { model.pet(index, elapsed); },
      petAt(x, y) {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        pointer.set((x - rect.left) / rect.width * 2 - 1, 1 - (y - rect.top) / rect.height * 2);
        raycaster.setFromCamera(pointer, model.camera);
        const hit = raycaster.intersectObjects(model.scene.children, true)[0]?.object;
        let object = hit;
        while (object) {
          const index = model.cats.findIndex(({ cat }) => cat === object);
          if (index !== -1) { model.pet(index, elapsed); return; }
          object = object.parent;
        }
      },
      setActive(value) {
        if (active === value) return;
        active = value; previous = null;
        if (!active) { attention.reset(); offset = 0; }
        renderer.setAnimationLoop(value ? frame : null);
      },
      dispose() { active = false; renderer.setAnimationLoop(null); model.dispose(); renderer.dispose(); },
    };
  };
});
