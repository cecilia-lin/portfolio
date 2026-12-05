import { mountMascot } from './controller.mjs';

const host = document.querySelector('[data-mascot]');
if (host) mountMascot(host, async () => {
  // Three.js and all procedural geometry wait until this hero is visible.
  const [{ createScene }, THREE, { config }, { damp, eyeTarget }] = await Promise.all([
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
    let elapsed = 0, previous = null, pointer = null, offset = 0, active = false;
    const render = () => renderer.render(model.scene, model.camera);
    const frame = now => {
      const delta = previous === null ? 0 : Math.min((now - previous) / 1000, 0.06);
      previous = now; elapsed += delta;
      model.update(elapsed, offset);
      const rect = canvas.getBoundingClientRect();
      const target = pointer === null ? 0 : eyeTarget(pointer, rect.left + (model.projectEyes().x + 1) * rect.width / 2, window.innerWidth);
      offset = damp(offset, target, delta);
      model.character.eyes.forEach((eye, i) => { eye.position.x = (i ? 0.21 : -0.21) + offset; });
      render();
    };
    return {
      render,
      resize() {
        const { width, height } = host.getBoundingClientRect();
        renderer.setSize(Math.max(1, width), Math.max(1, height), false);
        model.resize(Math.max(1, width) / Math.max(1, height)); render();
      },
      pointer(value) { pointer = value; },
      setActive(value) {
        if (active === value) return;
        active = value; previous = null;
        renderer.setAnimationLoop(value ? frame : null);
      },
      dispose() { active = false; renderer.setAnimationLoop(null); model.dispose(); renderer.dispose(); },
    };
  };
});
