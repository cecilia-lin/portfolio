import * as THREE from '../../vendor/three/three.module.min.js';
import { createKit } from '../../mascot/geometry.mjs';
import * as catModels from '../../mascot/cats.mjs';
import { lightStudio } from '../../mascot/lighting.mjs';

// Fixed resolution, lighting, camera and model origins make captures comparable
// when this preview is run against different versions of the cat meshes.
const views = {
  'three-quarter': [-0.62, 0.37, 1],
  front: [0, 0.075, 1],
  side: [-1, 0.075, 0],
  right: [1, 0.075, 0],
  rear: [0, 0.075, -1],
};
const order = ['CatGolden', 'CatGray', 'CatTabby'];
const form = document.querySelector('#controls');
const { cat, view, time, zoom, rotation, lighting, wireframe } = form.elements;
const play = document.querySelector('#play');
const canvas = document.querySelector('#cat-canvas');
const status = document.querySelector('#status');
const params = new URLSearchParams(location.search);
function restoreSelect(control) {
  const saved = params.get(control.name);
  if ([...control.options].some(option => option.value === saved)) control.value = saved;
}
restoreSelect(cat);
restoreSelect(view);
restoreSelect(lighting);
const savedZoom = Number(params.get('zoom'));
if (savedZoom >= 0.5 && savedZoom <= 3) zoom.value = String(savedZoom);
const savedRotation = Number(params.get('rotation'));
if (savedRotation >= -180 && savedRotation <= 180) rotation.value = String(savedRotation);
wireframe.checked = params.has('wireframe');
const startTime = Number(params.get('time'));
if (Number.isFinite(startTime) && startTime >= 0) time.value = String(startTime);

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(960, 600, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#ece7e1');
  const kit = createKit();
  const cats = catModels.createCats(scene, kit);
  const hemisphere = new THREE.HemisphereLight('#fff6ed', '#c5b9b1', 1.6);
  const key = new THREE.DirectionalLight('#fff1df', 2.7);
  key.position.set(-3, 5, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 14 });
  key.shadow.normalBias = 0.004;
  const rim = new THREE.DirectionalLight('#fff4e8', 1.2);
  rim.position.set(3, 3, -3);
  scene.add(hemisphere, key, rim);
  const studioLights = [hemisphere, key, rim];
  const portfolioLights = new THREE.Group();
  scene.add(portfolioLights);
  const disposePortfolioLights = lightStudio(portfolioLights);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.ShadowMaterial({ opacity: 0.16 }));
  floor.receiveShadow = true;
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.004;
  scene.add(floor);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
  const screenRight = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const focus = new THREE.Vector3(0, 0.42, 0);
  function compose() {
    const all = cat.value === 'all';
    direction.fromArray(views[view.value]).normalize()
      .applyAxisAngle(camera.up, THREE.MathUtils.degToRad(rotation.valueAsNumber));
    screenRight.crossVectors(camera.up, direction).normalize();
    for (const { cat: model } of cats) {
      const index = order.indexOf(model.name);
      model.visible = all || model.name.toLowerCase() === 'cat' + cat.value;
      model.rotation.set(0, 0, 0);
      model.scale.setScalar(1);
      model.position.copy(screenRight).multiplyScalar(all ? (index - 1) * 1.54 : 0);
    }
    camera.position.copy(focus).addScaledVector(direction, 6);
    camera.lookAt(focus);
    const halfWidth = (all ? 2.46 : 0.98) / zoom.valueAsNumber;
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfWidth * canvas.height / canvas.width;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    canvas.setAttribute('aria-label', cat.selectedOptions[0].text + ', ' + view.selectedOptions[0].text + ' view');
  }

  let playing = false;
  let frame = 0;
  let clockStart = 0;
  let poseStart = 0;
  function draw(seconds) {
    // Earlier revisions only expose their rest pose.
    catModels.updateCats?.(cats, seconds);
    renderer.render(scene, camera);
    canvas.dataset.ready = 'true';
  }
  function save() {
    const query = new URLSearchParams(new FormData(form));
    history.replaceState(null, '', '?' + query);
  }
  function pause() {
    cancelAnimationFrame(frame);
    playing = false;
    play.textContent = 'Play';
    play.setAttribute('aria-pressed', 'false');
  }
  function refresh() {
    if (!form.reportValidity()) return;
    pause();
    studioLights.forEach(light => { light.visible = lighting.value === 'studio'; });
    portfolioLights.visible = lighting.value === 'portfolio';
    scene.environment = portfolioLights.visible ? portfolioLights.environment : null;
    scene.environmentIntensity = portfolioLights.environmentIntensity;
    cats.forEach(({ cat: model }) => model.traverse(object => {
      if (!object.isMesh) return;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach(material => { material.wireframe = wireframe.checked; });
    }));
    compose();
    draw(time.valueAsNumber);
    status.textContent = catModels.updateCats ? '' : 'Rest pose from this model revision.';
  }
  function tick(now) {
    const seconds = poseStart + (now - clockStart) / 1000;
    draw(seconds);
    time.value = seconds.toFixed(3);
    frame = requestAnimationFrame(tick);
  }
  play.disabled = !catModels.updateCats;
  play.addEventListener('click', () => {
    if (playing) { pause(); save(); return; }
    if (!form.reportValidity()) return;
    poseStart = time.valueAsNumber;
    clockStart = performance.now();
    playing = true;
    play.textContent = 'Pause';
    play.setAttribute('aria-pressed', 'true');
    frame = requestAnimationFrame(tick);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    refresh();
    save();
  });
  form.addEventListener('change', () => {
    if (form.checkValidity()) { refresh(); save(); }
  });
  let drag = null;
  canvas.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, rotation: rotation.valueAsNumber };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const angle = drag.rotation + (event.clientX - drag.x) * 0.5;
    rotation.value = String(THREE.MathUtils.euclideanModulo(angle + 180, 360) - 180);
    refresh();
  });
  function finishDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    drag = null;
    save();
  }
  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);
  canvas.addEventListener('lostpointercapture', finishDrag);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) { pause(); save(); }
  });
  window.addEventListener('pagehide', event => {
    pause();
    if (event.persisted) return;
    floor.geometry.dispose();
    floor.material.dispose();
    key.shadow.dispose();
    disposePortfolioLights();
    kit.dispose();
    renderer.dispose();
  });
  refresh();
}

const reference = document.querySelector('#reference');
const referenceImage = document.querySelector('#reference-image');
let referenceUrl;
reference.addEventListener('change', () => {
  if (referenceUrl) URL.revokeObjectURL(referenceUrl);
  const file = reference.files[0];
  referenceUrl = file ? URL.createObjectURL(file) : undefined;
  referenceImage.hidden = !referenceUrl;
  if (referenceUrl) referenceImage.src = referenceUrl;
  else referenceImage.removeAttribute('src');
});
window.addEventListener('pagehide', event => {
  if (!event.persisted && referenceUrl) URL.revokeObjectURL(referenceUrl);
});

try {
  start();
} catch (error) {
  status.textContent = 'Unable to render the cat preview. ' + error.message;
}
