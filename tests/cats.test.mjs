import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Vector3 } from '../vendor/three/three.module.min.js';
import { createKit } from '../mascot/geometry.mjs';
import { createCats, updateCats } from '../mascot/cats.mjs';

function isolate() {
  const root = new Group();
  const kit = createKit({ textures: false });
  const cats = createCats(root, kit);
  for (const { cat } of cats) {
    cat.position.set(0, 0, 0);
    cat.rotation.set(0, 0, 0);
    cat.scale.setScalar(1);
  }
  root.updateMatrixWorld(true);
  return { root, kit, cats };
}
const bounds = object => new Box3().setFromObject(object, true);
const paws = cat => [1, 2].map(i => cat.getObjectByName(cat.name + 'Paw' + i));

test('each resting cat has a grounded body, curled tail, planted paws, and proportional head', t => {
  const { kit, cats } = isolate();
  t.after(() => kit.dispose());
  for (const { cat, body, tail } of cats) {
    for (const support of [body, tail]) {
      assert.ok(Math.abs(bounds(support).min.y) < 0.02, cat.name + ' should rest on the support plane');
    }
    for (const paw of paws(cat)) {
      assert.ok(paw, cat.name + ' must have both forepaws');
      const bottom = bounds(paw).min.y;
      assert.ok(Math.abs(bottom) < 0.02, `${paw.name} sole is ${bottom} from the support plane`);
    }
    const head = cat.getObjectByName(cat.name + 'HeadSurface');
    assert.ok(head, 'measure the head without including the whiskers');
    const ratio = bounds(head).getSize(new Vector3()).x / bounds(cat).getSize(new Vector3()).x;
    assert.ok(ratio >= 0.49 && ratio <= 0.61, `${cat.name} skull width / curled silhouette length: ${ratio}`);
  }
});

test('sleeping animations preserve contact, move gently and reproduce a sampled pose after seeking', t => {
  const { root, kit, cats } = isolate();
  t.after(() => kit.dispose());
  const markers = cats.map(({ cat, body, ears, tail }) => ({
    anchors: paws(cat).map(paw => ({ paw, world: paw.matrixWorld.clone() })),
    restHeight: body.scale.y,
    initialEar: ears[0].quaternion.clone(),
    initialTail: tail.quaternion.clone(),
    lastEar: ears[0].quaternion.clone(), lastTail: tail.quaternion.clone(), quietFrames: 0,
    maxBreath: 0, maxEar: 0, maxTail: 0,
  }));
  for (let frame = 0; frame <= 480; frame++) {
    updateCats(cats, frame / 20);
    root.updateMatrixWorld(true);
    cats.forEach(({ body, ears, tail }, i) => {
      const m = markers[i];
      m.maxBreath = Math.max(m.maxBreath, Math.abs(body.scale.y / m.restHeight - 1));
      m.maxEar = Math.max(m.maxEar, m.initialEar.angleTo(ears[0].quaternion));
      m.maxTail = Math.max(m.maxTail, m.initialTail.angleTo(tail.quaternion));
      if (m.lastEar.equals(ears[0].quaternion) && m.lastTail.equals(tail.quaternion)) m.quietFrames++;
      m.lastEar.copy(ears[0].quaternion);
      m.lastTail.copy(tail.quaternion);
      for (const { paw, world } of m.anchors) assert.ok(paw.matrixWorld.equals(world), 'a resting paw moved');
    });
  }
  for (const m of markers) {
    assert.ok(m.maxBreath > 0.001 && m.maxBreath < 0.04, 'subtle breathing relative to the sculpted rest shape');
    assert.ok(m.maxEar > 0.01 && m.maxEar < 0.20, 'small ear twitch');
    assert.ok(m.maxTail > 0.004 && m.maxTail < 0.12, 'small tail motion');
    assert.ok(m.quietFrames > 240, 'the ears and tail should spend most of the resting pose still');
  }
  function pose(seconds) {
    updateCats(cats, seconds);
    root.updateMatrixWorld(true);
    return cats.flatMap(({ body, ears, tail }) => [body, ...ears, tail].map(node => node.matrixWorld.toArray()));
  }
  const still = pose(4.5);
  pose(21);
  assert.deepEqual(pose(4.5), still, 'before/after captures must be repeatable at the same time');
});

test('every procedural coat texture is released once when the cat scene is disposed', () => {
  const { root, kit } = isolate();
  const disposals = new Map();
  root.traverse(node => {
    if (!node.isMesh) return;
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      for (const slot of ['map', 'normalMap', 'roughnessMap', 'bumpMap']) {
        const map = material[slot];
        if (!map || disposals.has(map)) continue;
        disposals.set(map, 0);
        map.addEventListener('dispose', () => disposals.set(map, disposals.get(map) + 1));
      }
    }
  });
  kit.dispose();
  assert.ok(disposals.size > 0, 'the rendered cats use textured coats');
  for (const count of disposals.values()) assert.equal(count, 1);
});
