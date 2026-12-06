/** DOM lifecycle stays separate from Three.js so fallbacks can be tested without a GPU. */
export function mountMascot(host, loadScene, environment = window) {
  const doc = environment.document;
  const canvas = host.querySelector('canvas');
  const button = host.querySelector('.mascot-toggle');
  if (!canvas || !button) return () => {};
  const motion = environment.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = environment.matchMedia('(hover: hover) and (pointer: fine)');
  let visible = false;
  let paused = false;
  let disposed = false;
  let generation = 0;
  let engine;
  let loading = false;
  let failed = false;
  let loadingTimer;
  let drag = null;
  const sync = () => engine?.setActive(visible && !doc.hidden && !paused && !motion.matches);
  const updateButton = () => {
    const label = `${paused ? 'Resume' : 'Pause'} mascot animation`;
    button.dataset.state = paused ? 'paused' : 'playing';
    button.setAttribute('aria-label', label); button.title = label;
  };
  function stop() {
    generation++;
    clearTimeout(loadingTimer);
    loadingTimer = undefined;
    engine?.dispose(); engine = undefined;
    loading = false; button.hidden = true; canvas.hidden = true;
    host.classList.remove('is-ready');
    host.classList.remove('is-loading');
    drag = null;
  }
  async function start() {
    if (disposed || loading || engine || failed || !visible || doc.hidden || motion.matches) return;
    const token = ++generation;
    loading = true;
    host.classList.add('is-loading');
    loadingTimer = setTimeout(() => host.classList.remove('is-loading'), 2500);
    let created;
    try {
      const createEngine = await loadScene();
      if (disposed || token !== generation || motion.matches || doc.hidden || !visible) return;
      created = createEngine(canvas);
      if (disposed || token !== generation) { created.dispose(); return; }
      engine = created;
      engine.resize(); engine.render();
      canvas.hidden = false; button.hidden = false;
      host.classList.add('is-ready');
      host.classList.remove('is-loading');
      updateButton(); sync();
    } catch {
      if (!disposed && token === generation) { failed = true; stop(); }
      else created?.dispose();
    } finally {
      if (token === generation) {
        clearTimeout(loadingTimer);
        loadingTimer = undefined;
        loading = false;
        host.classList.remove('is-loading');
      }
    }
  }
  const onMotion = () => { if (motion.matches) stop(); else { failed = false; start(); } };
  const onVisibility = () => { if (doc.hidden) engine?.pointer(null); else start(); sync(); };
  const onToggle = () => { paused = !paused; updateButton(); sync(); };
  const onPointer = event => {
    if (!drag && visible && !paused && !doc.hidden && finePointer.matches && !motion.matches && event.pointerType !== 'touch') {
      engine?.pointer(event.clientX, event.clientY);
    }
  };
  const onDragStart = event => {
    if (!engine || (event.pointerType === 'mouse' && event.button !== 0)) return;
    drag = { id: event.pointerId, x: event.clientX };
    engine.pointer(null);
    canvas.setPointerCapture(event.pointerId);
  };
  const onDragMove = event => {
    if (!drag || drag.id !== event.pointerId) return;
    engine?.rotate((drag.x - event.clientX) * 0.008);
    drag.x = event.clientX;
  };
  const onDragEnd = event => {
    if (drag?.id === event.pointerId) drag = null;
  };
  const onCanvasKey = event => {
    if (!engine || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    event.preventDefault();
    engine.rotate(event.key === 'ArrowLeft' ? -0.15 : 0.15);
  };
  const neutral = () => engine?.pointer(null);
  const onPointerOut = event => { if (!event.relatedTarget) neutral(); };
  const onContextLost = event => { event.preventDefault(); failed = true; stop(); };
  const onContextRestored = () => { failed = false; start(); };
  const onResize = () => engine?.resize();
  const onPageHide = event => { if (event.persisted) engine?.setActive(false); else dispose(); };
  const onPageShow = () => { start(); sync(); };
  const observer = environment.IntersectionObserver ? new environment.IntersectionObserver(entries => {
    visible = entries.some(entry => entry.isIntersecting); start(); sync();
  }, { threshold: 0.05 }) : null;
  const resize = environment.ResizeObserver ? new environment.ResizeObserver(onResize) : null;
  observer?.observe(host); resize?.observe(host);
  button.addEventListener('click', onToggle);
  canvas.addEventListener('pointerdown', onDragStart);
  canvas.addEventListener('pointermove', onDragMove);
  canvas.addEventListener('pointerup', onDragEnd);
  canvas.addEventListener('pointercancel', onDragEnd);
  canvas.addEventListener('lostpointercapture', onDragEnd);
  canvas.addEventListener('keydown', onCanvasKey);
  motion.addEventListener('change', onMotion);
  finePointer.addEventListener('change', neutral);
  doc.addEventListener('visibilitychange', onVisibility);
  environment.addEventListener('pointermove', onPointer, { passive: true });
  environment.addEventListener('pointerout', onPointerOut);
  environment.addEventListener('blur', neutral);
  environment.addEventListener('resize', onResize, { passive: true });
  environment.addEventListener('pagehide', onPageHide);
  environment.addEventListener('pageshow', onPageShow);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  function dispose() {
    disposed = true; stop(); observer?.disconnect(); resize?.disconnect();
    button.removeEventListener('click', onToggle); motion.removeEventListener('change', onMotion);
    canvas.removeEventListener('pointerdown', onDragStart);
    canvas.removeEventListener('pointermove', onDragMove);
    canvas.removeEventListener('pointerup', onDragEnd);
    canvas.removeEventListener('pointercancel', onDragEnd);
    canvas.removeEventListener('lostpointercapture', onDragEnd);
    canvas.removeEventListener('keydown', onCanvasKey);
    finePointer.removeEventListener('change', neutral); doc.removeEventListener('visibilitychange', onVisibility);
    environment.removeEventListener('pointermove', onPointer); environment.removeEventListener('pointerout', onPointerOut);
    environment.removeEventListener('blur', neutral); environment.removeEventListener('resize', onResize);
    environment.removeEventListener('pagehide', onPageHide); environment.removeEventListener('pageshow', onPageShow);
    canvas.removeEventListener('webglcontextlost', onContextLost); canvas.removeEventListener('webglcontextrestored', onContextRestored);
  }
  if (!observer) { visible = true; start(); }
  return dispose;
}
