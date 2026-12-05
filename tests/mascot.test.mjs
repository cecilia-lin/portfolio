import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { Vector3, Box3 } from '../vendor/three/three.module.min.js';
import { config } from '../mascot/config.mjs';
import { poseAt, blinkAt, createCursorAttention, eyeTarget, damp } from '../mascot/animation.mjs';
import { createScene } from '../mascot/scene.mjs';
import { mountMascot } from '../mascot/controller.mjs';

test('petting one cat briefly twitches its ear and then returns it to rest', () => {
  const model = createScene({ textures: false });
  try {
    model.pet(1, 1);
    model.update(1.12);
    assert.notEqual(model.cats[1].ears[1].rotation.x, 0);
    assert.equal(model.cats[0].ears[1].rotation.x, 0);
    model.update(1.81);
    assert.equal(model.cats[1].ears[1].rotation.x, 0);
    assert.doesNotThrow(() => model.pet(99, 2));
  } finally { model.dispose(); }
});

test('coding/thinking cycle holds for three seconds and blends continuously', () => {
  assert.equal(poseAt(2).state, 'CODING');
  assert.equal(poseAt(6.5).state, 'TRANSITION_TO_THINKING');
  assert.equal(poseAt(8).state, 'THINKING');
  assert.equal(poseAt(10.5).state, 'TRANSITION_TO_CODING');
  assert.equal(config.thinkingEnd - config.thinkingHold, 3);
  assert.equal(poseAt(2).bubble, 0);
  assert.equal(poseAt(8).bubble, 1);
  assert.equal(poseAt(8).typing, 0);
  for (const boundary of [6, 7, 10, 11.2, 12]) {
    const before = poseAt(boundary - 1e-5), after = poseAt(boundary + 1e-5);
    for (const key of ['thinking', 'headX', 'headZ', 'bubble', 'typing']) assert.ok(Math.abs(before[key] - after[key]) < 0.001, `${boundary}: ${key}`);
  }
});

test('eyes track both viewport directions independently, stay bounded, and damp consistently', () => {
  assert.ok(eyeTarget(0, 700, 1200) < 0);
  assert.ok(eyeTarget(1200, 700, 1200) > 0);
  assert.equal(eyeTarget(710, 700, 1200), 0);
  assert.equal(eyeTarget(-1e6, 700, 1200), -config.eyeTravel);
  assert.equal(eyeTarget(1e6, 700, 1200), config.eyeTravel);
  let sixty = 0, highRefresh = 0;
  for (let i = 0; i < 60; i++) sixty = damp(sixty, config.eyeTravel, 1 / 60);
  for (let i = 0; i < 144; i++) highRefresh = damp(highRefresh, config.eyeTravel, 1 / 144);
  assert.ok(Math.abs(sixty - highRefresh) < 1e-10);
  assert.ok(damp(sixty, 0, 0.2) < sixty);
  assert.ok(blinkAt(2.3) < 0.1);
  assert.ok(blinkAt(4) > 0.99);
});

test('quick cursor movement captures attention briefly before the gaze returns to work', () => {
  const gaze = createCursorAttention();
  gaze.move(100, 200, 0);
  gaze.move(103, 202, 20);
  assert.equal(gaze.targetX(20), null, 'ordinary movement does not distract');
  gaze.move(380, 200, 800);
  assert.equal(gaze.targetX(800), null, 'a stale sample cannot trigger a glance');
  gaze.move(380, 260, 824);
  assert.equal(gaze.targetX(824), 380, 'a vertical flick attracts a horizontal glance toward the cursor');
  gaze.move(383, 260, 850);
  assert.equal(gaze.targetX(850), 383, 'the gaze stays on the cursor during a glance');
  assert.equal(gaze.targetX(824 + config.glanceHoldMs), null, 'slow movement does not keep attention');
  gaze.move(310, 260, 1500);
  gaze.move(270, 260, 1520);
  assert.equal(gaze.targetX(1520), 270);
  gaze.reset();
  gaze.move(5, 10, 1536);
  assert.equal(gaze.targetX(1536), null, 'returning after pointer exit starts a fresh sample');
});

test('high-frequency pointer samples detect a flick without reacting to small jitter', () => {
  const gaze = createCursorAttention();
  for (let t = 0; t <= 64; t += 2) gaze.move(100 + t % 3, 10, t);
  assert.equal(gaze.targetX(64), null);
  for (let t = 66; t <= 96; t += 2) gaze.move(100 + (t - 64) * 2, 10, t);
  assert.equal(gaze.targetX(96), 164);
});

test('modular scene has all named joints, three cats, finite geometry, and a modest mesh budget', t => {
  // Include the keyboard legend mesh, which is normally created only with a canvas.
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillText() {} }) }) };
  t.after(() => { delete globalThis.document; });
  const model = createScene({ textures: false });
  try {
    for (const name of ['HeadPivot', 'EyeLeft', 'EyeRight', 'ShoulderLeft', 'ElbowLeft', 'HandLeft', 'ShoulderRight', 'ElbowRight', 'HandRight', 'Headphones', 'ThoughtBubble', 'CatGray', 'CatTabby', 'CatGolden', 'Laptop', 'DeskLamp']) assert.ok(model.scene.getObjectByName(name), name);
    assert.equal(model.character.eyes[0].parent, model.character.head);
    assert.equal(model.scene.getObjectByName('Headphones').parent, model.character.head);
    assert.equal(model.scene.background, null);
    assert.equal(model.cats.length, 3);
    let meshes = 0, triangles = 0;
    model.scene.traverse(object => {
      if (!object.isMesh) return;
      meshes++;
      const positions = object.geometry.attributes.position;
      const instanceCount = object.isInstancedMesh ? object.count : 1;
      triangles += (object.geometry.index?.count ?? positions.count) / 3 * instanceCount;
      for (const value of positions.array) assert.ok(Number.isFinite(value));
    });
    assert.ok(meshes < 180, `mesh budget: ${meshes}`);
    assert.ok(triangles < 85000, `triangle budget: ${triangles}`);
    const bounds = new Box3().setFromObject(model.scene.getObjectByName('PortfolioMascot'));
    assert.ok(bounds.min.y > -0.1 && bounds.max.y < 4.6);
    const tabbyBounds = new Box3().setFromObject(model.scene.getObjectByName('CatTabby'));
    for (const name of ['Book1', 'Book2', 'Book3']) {
      assert.ok(tabbyBounds.max.x < new Box3().setFromObject(model.scene.getObjectByName(name)).min.x, 'Books must not intersect the tabby.');
    }
  } finally { model.dispose(); }
});

test('thinking elbow stays on the desk, hand supports chin, and eye tracking survives head animation', () => {
  const model = createScene({ textures: false });
  try {
    for (let time = 7; time < 10; time += 0.25) {
      model.update(time, config.eyeTravel);
      const elbow = model.character.right.elbow.getWorldPosition(new Vector3());
      const hand = model.character.right.hand.getWorldPosition(new Vector3());
      assert.ok(Math.abs(elbow.y - 0.13 - config.tabletop) < 1e-8);
      assert.ok(hand.y > 2.5 && hand.y < 2.7);
      assert.ok(model.workspace.bubble.visible);
      assert.equal(model.character.eyes[0].position.x, -0.21 + config.eyeTravel);
      assert.equal(model.character.eyes[1].position.x, 0.21 + config.eyeTravel);
    }
    for (const aspect of [0.8, 1.2, 1.8]) {
      model.resize(aspect); model.update(0);
      const point = model.projectEyes();
      assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1);
      assert.equal(model.workspace.bubble.visible, false);
    }
  } finally { model.dispose(); }
});

function target() {
  const events = new Map();
  return {
    hidden: true, dataset: {}, attributes: new Map(), events,
    addEventListener(type, handler) { events.set(type, handler); },
    removeEventListener(type, handler) { if (events.get(type) === handler) events.delete(type); },
    emit(type, event = {}) { events.get(type)?.(event); },
    setAttribute(name, value) { this.attributes.set(name, value); },
  };
}
const settle = () => new Promise(resolve => setImmediate(resolve));
function harness({ reduced = false, fine = true, fail = false, pending = false } = {}) {
  const environment = target();
  const document = target(); document.hidden = false;
  const motion = target(); motion.matches = reduced;
  const pointer = target(); pointer.matches = fine;
  environment.document = document;
  environment.matchMedia = query => query.includes('reduced') ? motion : pointer;
  const observers = [];
  environment.IntersectionObserver = class {
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe() {} disconnect() { this.disconnected = true; }
  };
  const canvas = target(), button = target(), host = target();
  const classes = new Set();
  host.classList = { add: value => classes.add(value), remove: value => classes.delete(value) };
  host.querySelector = selector => selector === 'canvas' ? canvas : button;
  let loads = 0, release;
  const engines = [];
  const factory = () => {
    if (fail) throw Error('No WebGL');
    const engine = { calls: [], render() {}, resize() {}, setActive(value) { this.active = value; }, pointer(value) { this.calls.push(value); }, dispose() { this.disposed = true; } };
    engines.push(engine); return engine;
  };
  const dispose = mountMascot(host, () => {
    loads++;
    return pending ? new Promise(resolve => { release = () => resolve(factory); }) : Promise.resolve(factory);
  }, environment);
  return { environment, document, motion, pointer, canvas, button, host, classes, engines, dispose,
    visible(value) { observers[0].callback([{ isIntersecting: value }]); },
    get loads() { return loads; }, release() { release(); },
  };
}

test('mascot loads lazily, pauses offscreen/hidden, preserves explicit pause, and cleans up', async () => {
  const ui = harness();
  assert.equal(ui.loads, 0);
  ui.visible(true); await settle();
  const engine = ui.engines[0];
  assert.equal(engine.active, true);
  assert.equal(ui.button.hidden, false);
  ui.environment.emit('pointermove', { pointerType: 'mouse', clientX: 0 });
  assert.equal(engine.calls.at(-1), 0);
  ui.environment.emit('pointerout', { relatedTarget: null });
  assert.equal(engine.calls.at(-1), null);
  ui.visible(false); assert.equal(engine.active, false);
  ui.environment.emit('pointermove', { pointerType: 'mouse', clientX: 300 });
  assert.equal(engine.calls.at(-1), null, 'offscreen samples are ignored');
  ui.visible(true); ui.button.emit('click');
  assert.equal(engine.active, false);
  ui.environment.emit('pointermove', { pointerType: 'mouse', clientX: 200 });
  assert.equal(engine.calls.at(-1), null, 'explicit pause ignores movement');
  assert.equal(ui.button.attributes.get('aria-label'), 'Resume mascot animation');
  assert.equal(ui.button.dataset.state, 'paused');
  ui.document.hidden = true; ui.document.emit('visibilitychange');
  ui.document.hidden = false; ui.document.emit('visibilitychange');
  assert.equal(engine.active, false);
  ui.button.emit('click'); assert.equal(engine.active, true);
  assert.equal(ui.button.title, 'Pause mascot animation');
  ui.dispose();
  assert.equal(engine.disposed, true);
  assert.equal(ui.button.hidden, true);
  assert.equal(ui.classes.has('is-ready'), false);
  assert.equal(ui.environment.events.size, 0);
  assert.equal(ui.canvas.events.size, 0);
});

test('reduced motion and touch keep safe defaults; preference changes dispose the scene', async () => {
  const reduced = harness({ reduced: true }); reduced.visible(true); await settle();
  assert.equal(reduced.loads, 0);
  assert.equal(reduced.button.hidden, true);
  reduced.dispose();
  const ui = harness({ fine: false }); ui.visible(true); await settle();
  ui.environment.emit('pointermove', { pointerType: 'touch', clientX: 300 });
  assert.deepEqual(ui.engines[0].calls, []);
  ui.motion.matches = true; ui.motion.emit('change');
  assert.equal(ui.engines[0].disposed, true);
  assert.equal(ui.canvas.hidden, true);
  ui.dispose();
});

test('failed WebGL and cancelled async initialization leave the fallback visible', async () => {
  const failed = harness({ fail: true }); failed.visible(true); await settle();
  assert.equal(failed.button.hidden, true);
  assert.equal(failed.canvas.hidden, true);
  assert.equal(failed.classes.has('is-ready'), false);
  failed.dispose();
  const pending = harness({ pending: true }); pending.visible(true); pending.dispose(); pending.release(); await settle();
  assert.equal(pending.engines.length, 0);
  assert.equal(pending.button.hidden, true);
});

test('context loss restores fallback and recovery can initialize again', async () => {
  const ui = harness(); ui.visible(true); await settle();
  let prevented = false;
  ui.canvas.emit('webglcontextlost', { preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(ui.engines[0].disposed, true);
  assert.equal(ui.classes.has('is-ready'), false);
  ui.canvas.emit('webglcontextrestored'); await settle();
  assert.equal(ui.engines.length, 2);
  assert.equal(ui.engines[1].active, true);
  ui.dispose();
});

test('fallback, runtime, and mascot modules together fit the compressed transfer budget', async () => {
  const assets = ['images/mascot-fallback.png', 'vendor/three/three.module.min.js', 'vendor/three/three.core.min.js'];
  const modules = await readdir(new URL('../mascot/', import.meta.url));
  assets.push(...modules.filter(name => name.endsWith('.mjs')).map(name => `mascot/${name}`));
  const sizes = await Promise.all(assets.map(async path => gzipSync(await readFile(new URL(`../${path}`, import.meta.url))).length));
  const bytes = sizes.reduce((sum, value) => sum + value, 0);
  assert.ok(bytes < 3_000_000, `compressed mascot assets: ${bytes} bytes`);
});
