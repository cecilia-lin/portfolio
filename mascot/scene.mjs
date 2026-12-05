import * as THREE from '../vendor/three/three.module.min.js';
import { createKit } from './geometry.mjs';
import { createCharacter } from './character.mjs';
import { createCats } from './cats.mjs';
import { createWorkspace } from './workspace.mjs';
import { poseAt } from './animation.mjs';

export function createScene(options) {
  const kit = createKit(options);
  const scene = new THREE.Scene();
  const root = new THREE.Group(); root.name = 'PortfolioMascot'; scene.add(root);
  const workspace = createWorkspace(root, kit);
  const character = createCharacter(root, kit);
  const cats = createCats(root, kit);
  scene.add(new THREE.HemisphereLight('#fff5e6', '#a8b5ba', 2.5));
  const key = new THREE.DirectionalLight('#fff2db', 3.5); key.position.set(-3, 7, 5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = key.shadow.camera.bottom = -4.5; key.shadow.camera.right = key.shadow.camera.top = 4.5;
  key.shadow.camera.near = 0.1; key.shadow.camera.far = 18; key.shadow.normalBias = 0.025; key.shadow.bias = -0.0001; scene.add(key);
  const fill = new THREE.DirectionalLight('#e6e7ff', 1.1); fill.position.set(4, 4, -3); scene.add(fill);
  const camera = new THREE.OrthographicCamera(-4, 4, 3, -3, 0.1, 40);
  camera.zoom = 1.15;
  camera.position.set(5.7, 4.4, 9); camera.lookAt(0, 1.9, 0); camera.updateMatrixWorld();
  const eyeCenter = new THREE.Vector3();
  function resize(aspect) {
    const halfHeight = Math.max(2.8, 4.15 / aspect);
    camera.left = -halfHeight * aspect; camera.right = halfHeight * aspect;
    camera.top = halfHeight; camera.bottom = -halfHeight; camera.updateProjectionMatrix();
  }
  function update(time, offset = 0) {
    const pose = poseAt(time);
    character.update(time, pose, offset);
    cats.forEach(({ body, ears, tail }, i) => {
      body.scale.y = 0.28 * (1 + Math.sin(time * 1.7 + i) * 0.018);
      ears[0].rotation.x = Math.sin(time * 0.71 + i * 2) ** 18 * 0.08;
      tail.rotation.y = Math.sin(time * 0.45 + i) * 0.018;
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
    scene, camera, character, workspace, cats, update, resize,
    projectEyes() { return eyeCenter.set(0, 0.55, 0.456).applyMatrix4(character.head.matrixWorld).project(camera); },
    dispose() { key.shadow.dispose(); kit.dispose(); },
  };
}
