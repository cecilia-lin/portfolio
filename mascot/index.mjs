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
