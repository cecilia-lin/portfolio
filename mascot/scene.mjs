import * as THREE from '../vendor/three/three.module.min.js';
import { createKit } from './geometry.mjs';
import { createCharacter } from './character.mjs';
import { createCats, updateCats } from './cats.mjs';
import { createWorkspace } from './workspace.mjs';
import { lightStudio } from './lighting.mjs';
import { addContactShadows } from './contact-shadows.mjs';
import { poseAt } from './animation.mjs';

export function createScene(options) {
  const kit = createKit(options);
  const scene = new THREE.Scene();
  const root = new THREE.Group(); root.name = 'PortfolioMascot'; scene.add(root);
  const workspace = createWorkspace(root, kit);
  const character = createCharacter(root, kit);
  const cats = createCats(root, kit);
  const pettedAt = cats.map(() => -Infinity);
  const disposeLights = lightStudio(scene);
  const disposeShadows = addContactShadows(root);
  const camera = new THREE.OrthographicCamera(-4, 4, 3, -3, 0.1, 40);
  camera.zoom = 1.26;
  const cameraTarget = new THREE.Vector3(0, 1.99, 0.22);
  const cameraOffset = new THREE.Vector3(-3.9, 5.15, 8.1).sub(cameraTarget);
  let cameraAngle = 0;
  function rotate(delta) {
    cameraAngle = (cameraAngle + delta) % (2 * Math.PI);
    camera.position.copy(cameraOffset).applyAxisAngle(THREE.Object3D.DEFAULT_UP, cameraAngle).add(cameraTarget);
    camera.lookAt(cameraTarget);
    camera.updateMatrixWorld();
  }
  rotate(0);
  const eyeCenter = new THREE.Vector3();
  function resize(aspect) {
    const halfHeight = Math.max(2.8, 4.15 / aspect);
    camera.left = -halfHeight * aspect; camera.right = halfHeight * aspect;
    camera.top = halfHeight; camera.bottom = -halfHeight; camera.updateProjectionMatrix();
  }
  function update(time, offset = 0) {
    const pose = poseAt(time);
    const { left, right } = character.update(time, pose, offset);
    workspace.updateKeys(left, right);
    updateCats(cats, time);
    cats.forEach(({ ears }, index) => {
      const age = time - pettedAt[index];
      if (age >= 0 && age < 0.8) {
        ears[1].rotation.x = Math.sin(age * Math.PI / 0.8) * Math.sin(age * 24) * 0.22;
      } else {
        ears[1].rotation.x = 0;
      }
    });
    workspace.steam.forEach((wisp, i) => {
      const phase = (time * 0.24 + i / 3) % 1;
      wisp.position.y = phase * 0.15; wisp.position.x = Math.sin(time * 0.7 + i) * 0.014;
      wisp.material.opacity = Math.sin(phase * Math.PI) * 0.35;
    });
    workspace.bubble.visible = pose.bubble > 0.001;
    workspace.bubble.scale.setScalar(0.82 + pose.bubble * 0.18);
    workspace.bubble.position.y = 3.83 + Math.sin(time * 1.5) * 0.035;
    workspace.bubblePaint.opacity = workspace.dotPaint.opacity = pose.bubble;
    workspace.dots.forEach((dot, i) => { dot.position.y = Math.sin(time * 3.2 - i * 0.8) * 0.028; });
    scene.updateMatrixWorld(true);
    return pose;
  }
  update(0);
  return {
    scene, camera, character, workspace, cats, update, resize, rotate,
    pet(index, time) {
      if (Number.isInteger(index) && index >= 0 && index < cats.length) pettedAt[index] = time;
    },
    projectEyes() { return eyeCenter.set(0, 0.645, 0.535).applyMatrix4(character.head.matrixWorld).project(camera); },
    dispose() { disposeShadows(); disposeLights(); kit.dispose(); },
  };
}
