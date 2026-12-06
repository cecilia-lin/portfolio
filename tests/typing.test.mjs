import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.module.min.js';
import { createScene } from '../mascot/scene.mjs';
import { keySurface, keyTrio, keyTravel } from '../mascot/keyboard.mjs';

test('the left elbow stays in line with the shoulder and wrist while typing', () => {
  const model = createScene({ textures: false });
  const shoulder = new THREE.Vector3(), elbow = new THREE.Vector3(), hand = new THREE.Vector3();
  try {
    for (let time = 0; time < 6; time += 0.1) {
      model.update(time);
      const arm = model.character.left;
      arm.shoulder.getWorldPosition(shoulder);
      arm.elbow.getWorldPosition(elbow);
      arm.hand.getWorldPosition(hand);
      const cross = (elbow.x - shoulder.x) * (hand.z - shoulder.z)
        - (elbow.z - shoulder.z) * (hand.x - shoulder.x);
      assert.ok(Math.abs(cross) < 1e-8, 'the arm should not kink sideways');
    }
  } finally { model.dispose(); }
});

test('alternating index pads touch the physical moving keycaps, release and change keys', () => {
  const model = createScene({ textures: false });
  const caps = model.scene.getObjectByName('Keycaps');
  caps.geometry.computeBoundingBox();
  const capTopY = caps.geometry.boundingBox.max.y;
  const matrix = new THREE.Matrix4();
  const pad = new THREE.Vector3();
  const capCenter = new THREE.Vector3();
  const hits = { left: new Set(), right: new Set() };
  const maxRelease = { left: 0, right: 0 };
  function readCap(index, result) {
    caps.getMatrixAt(index, matrix);
    return result.set(0, capTopY, 0).applyMatrix4(matrix).applyMatrix4(caps.matrixWorld);
  }

  try {
    model.update(8);
    const rest = Array.from({ length: caps.count }, (_, i) => readCap(i, new THREE.Vector3()));
    const played = new Map();
    for (const side of ['left', 'right']) {
      for (const name of keyTrio[side]) {
        const key = keySurface(name);
        const index = rest.findIndex(position => position.distanceTo(key) < 1e-5);
        assert.ok(index >= 0, `missing physical key ${name}`);
        played.set(index, { side, name });
      }
    }
    let lastPress;
    for (let frame = 0; frame < 720; frame++) {
      const time = frame / 60;
      const pose = model.update(time);
      let down = 0;
      for (let i = 0; i < caps.count; i++) {
        readCap(i, capCenter);
        const travel = rest[i].y - capCenter.y;
        if (travel <= 1e-5) continue;
        assert.equal(pose.state, 'CODING', 'keys should release outside the coding pose');
        const key = played.get(i);
        assert.ok(key, 'only the targeted keys should move');
        down++;
        model.character[key.side].contact.getWorldPosition(pad);
        assert.ok(capCenter.distanceTo(pad) < 1e-5, `index pad missed the moving ${key.name} key`);
        if (travel >= keyTravel * 0.95) {
          hits[key.side].add(key.name);
          lastPress = { time, index: i };
        }
      }
      assert.ok(down <= 1, 'hands should take turns depressing the keys');
      if (pose.state === 'CODING') {
        for (const side of ['left', 'right']) {
          model.character[side].contact.getWorldPosition(pad);
          maxRelease[side] = Math.max(maxRelease[side], pad.y - rest[0].y);
        }
      }
    }
    for (const side of ['left', 'right']) {
      assert.deepEqual([...hits[side]].sort(), [...keyTrio[side]].sort());
      assert.ok(maxRelease[side] > 0.05, 'lift visibly between presses');
    }
    model.update(lastPress.time);
    assert.ok(rest[lastPress.index].y - readCap(lastPress.index, capCenter).y >= keyTravel * 0.95);
    model.update(8);
    assert.ok(rest.every((point, i) => point.distanceTo(readCap(i, capCenter)) < 1e-5),
      'jumping straight from a keystroke to thinking should release every cap');
  } finally { model.dispose(); }
});

test('the audience camera can see both hands throughout a coding sequence', () => {
  const model = createScene({ textures: false });
  const ray = new THREE.Raycaster();
  const point = new THREE.Vector3();
  try {
    model.resize(1.2);
    for (let frame = 0; frame < 90; frame++) {
      model.update(frame / 15);
      for (const arm of [model.character.left, model.character.right]) {
        ray.setFromCamera(arm.hand.getWorldPosition(point).project(model.camera), model.camera);
        const [firstHit] = ray.intersectObjects(model.scene.children, true);
        let hit = firstHit?.object;
        while (hit && hit !== arm.hand) hit = hit.parent;
        assert.equal(hit, arm.hand, 'the laptop lid or a desk accessory obscures a typing hand');
      }
    }
  } finally { model.dispose(); }
});
