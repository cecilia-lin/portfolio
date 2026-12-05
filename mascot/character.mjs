import * as THREE from '../vendor/three/three.module.min.js';
import { config } from './config.mjs';
import { blinkAt } from './animation.mjs';

const down = new THREE.Vector3(0, -1, 0);
export function createCharacter(parent, kit) {
  const c = config.colors;
  const person = new THREE.Group(); person.name = 'Developer'; parent.add(person);
  const torso = kit.box(person, [1, 0.86, 0.68], 0.19, c.plum, [-0.65, 2.21, -0.91]);
  kit.ball(person, [0.48, 0.32, 0.22], '#3b2c3d', [-0.65, 2.57, -1.05]);
  kit.box(person, [0.57, 0.24, 0.06], 0.025, '#574156', [-0.65, 2.01, -0.55]);
  for (const x of [-0.84, -0.48]) {
    kit.curve(person, [[x, 2.61, -0.54], [x - 0.01, 2.39, -0.53], [x + 0.015, 2.28, -0.52]], 0.021, c.ivory);
  }
  const head = new THREE.Group(); head.name = 'HeadPivot'; head.position.set(-0.65, 2.63, -0.85); person.add(head);
  kit.box(head, [1.08, 0.98, 0.9], 0.18, c.yellow, [0, 0.52, 0]);
  const eyes = [-0.21, 0.21].map((x, i) => {
    const eye = kit.ball(head, [0.057, 0.10, 0.024], c.black, [x, 0.55, 0.456]);
    eye.name = i ? 'EyeRight' : 'EyeLeft';
    return eye;
  });
  const headphones = new THREE.Group(); headphones.name = 'Headphones'; head.add(headphones);
  const band = kit.mesh(headphones, kit.geometry('headband', () => new THREE.TorusGeometry(0.59, 0.065, 9, 32, Math.PI)), c.ivory, [0, 0.56, 0]);
  band.scale.z = 1.5;
  for (const sign of [-1, 1]) {
    kit.ball(headphones, [0.13, 0.28, 0.26], '#817f7c', [sign * 0.52, 0.58, 0]);
    kit.box(headphones, [0.18, 0.52, 0.46], 0.085, kit.material(c.silver, { metalness: 0.24, roughness: 0.52 }), [sign * 0.61, 0.58, 0]);
  }
  // Hierarchical joints retain independent shoulder, elbow, and wrist transforms.
  function arm(side, x) {
    const shoulder = new THREE.Group(); shoulder.name = `Shoulder${side}`; shoulder.position.set(x, 2.52, -0.72); person.add(shoulder);
    const upper = kit.mesh(shoulder, kit.geometry('sleeve', () => new THREE.CapsuleGeometry(0.14, 0.72, 4, 12)), c.plum);
    const elbow = new THREE.Group(); elbow.name = `Elbow${side}`; shoulder.add(elbow);
    kit.ball(elbow, [0.13, 0.13, 0.13], c.plum);
    const forearm = kit.mesh(elbow, upper.geometry, c.plum);
    const hand = new THREE.Group(); hand.name = `Hand${side}`; elbow.add(hand);
    kit.box(hand, [0.24, 0.18, 0.23], 0.075, c.yellow);
    const direction = new THREE.Vector3();
    const localDirection = new THREE.Vector3();
    const inverse = new THREE.Quaternion();
    function position(elbowPosition, handPosition) {
      direction.set(...elbowPosition).sub(shoulder.position);
      const upperLength = direction.length();
      shoulder.quaternion.setFromUnitVectors(down, direction.normalize());
      upper.position.y = -upperLength / 2; upper.scale.y = upperLength;
      elbow.position.set(0, -upperLength, 0);
      inverse.copy(shoulder.quaternion).invert();
      localDirection.set(...handPosition);
      direction.set(...elbowPosition);
      localDirection.sub(direction);
      const lowerLength = localDirection.length();
      localDirection.normalize().applyQuaternion(inverse);
      elbow.quaternion.setFromUnitVectors(down, localDirection);
      forearm.position.y = -lowerLength / 2; forearm.scale.y = lowerLength;
      hand.position.set(0, -lowerLength, 0);
      hand.quaternion.copy(shoulder.quaternion).multiply(elbow.quaternion).invert();
    }
    return { shoulder, elbow, hand, position };
  }
  const left = arm('Left', -1.15);
  const right = arm('Right', -0.15);
  kit.box(person, [0.90, 0.32, 0.55], 0.13, c.cream, [-0.65, 1.62, -0.80]);
  for (const x of [-0.90, -0.39]) {
    const thigh = kit.box(person, [0.39, 0.95, 0.43], 0.16, c.cream, [x, 1.23, -0.55]); thigh.rotation.x = -0.65;
    const shin = kit.box(person, [0.36, 0.92, 0.39], 0.14, c.cream, [x, 0.64, 0.06]); shin.rotation.x = -0.48;
    kit.box(person, [0.40, 0.27, 0.62], 0.10, c.yellow, [x, 0.25, 0.43]);
  }
  return {
    head, eyes, right,
    update(time, pose, eyeOffset) {
      const w = pose.thinking;
      const table = config.tabletop;
      head.rotation.set(pose.headX, 0, pose.headZ);
      torso.scale.y = 1 + Math.sin(time * 1.5) * 0.006;
      eyes.forEach((eye, i) => { eye.position.x = (i ? 0.21 : -0.21) + eyeOffset; eye.scale.y = 0.10 * blinkAt(time); });
      left.position([-0.98, table + 0.18, -0.20], [-0.48, table + 0.16 + pose.typing, 0.35]);
      right.position(
        [-0.16 + w * 0.11, table + 0.18 - w * 0.05, -0.25 + w * 0.12],
        [0.10 - w * 0.53, table + 0.16 - pose.typing + w * 0.50, 0.35 - w * 0.75],
      );
    },
  };
}
